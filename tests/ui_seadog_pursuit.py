"""Browser regression: 结伙 is a buff on an ally; after that ally attacks, 海狗 attacks only that attack's main target."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "black", "classId": "black_seadog"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on(
            "console",
            lambda msg: errors.append(f"console.{msg.type}: {msg.text}")
            if msg.type == "error"
            else None,
        )
        page.goto(URL, wait_until="networkidle")
        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.UI.rng = () => 0; // deterministic d6 = 1
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(180)
        page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")

        # Sea Dog applies 结伙 to Knight; it must show as a green buff chip on Knight, not a debuff.
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(300)
        buff = page.evaluate(
            """() => {
                const s = window.__ABH_DEBUG__.UI.state;
                const st = s.units[1].statuses.find(x => x.type === 'pursuit');
                const chip = [...document.querySelectorAll('.player-units .unit-card[data-unit-id="u0_1"] .status-chip')].find(el => el.innerText.includes('结伙'));
                return {
                    sourceId: st && st.sourceId,
                    chipClass: chip && chip.className,
                    chipText: chip && chip.innerText,
                    chipTitle: chip && chip.getAttribute('title'),
                    isBuff: chip && chip.classList.contains('buff'),
                    label: st && window.HeroesEngine.statusLabel(st),
                    desc: st && window.HeroesEngine.statusDescription(st, s, s.units[1])
                };
            }"""
        )
        assert buff["sourceId"] == "u0_0", buff
        assert buff["label"] == "结伙" and buff["isBuff"] and "buff" in buff["chipClass"], buff
        assert "每次完成攻击后" in buff["desc"] and "主目标" in buff["desc"], buff
        assert "结伙" in buff["chipText"], buff
        assert "攻击黑色敌人" not in buff["chipTitle"] and "攻击黑色敌人" not in buff["desc"], buff
        page.screenshot(path=str(OUT / "seadog-pursuit-buff.png"))
        page.locator('.player-units .unit-card[data-unit-id="u0_1"] .status-chip.buff').click()
        page.wait_for_selector(".status-detail-sheet")
        detail = page.locator(".status-detail-sheet").inner_text()
        assert "增益" in detail and "每次完成攻击后" in detail and "主目标" in detail, detail
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(100)

        # Knight (buffed) attacks the non-black white main target. Sea Dog, not Knight, performs the pursuit basic attack.
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(70)
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.enemy-units .unit-card[data-unit-id="u1_0"]').click()
        page.wait_for_timeout(520)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return {
                    hp: s.units.slice(0,6).map(u => u.hp),
                    events: s.events.filter(e => e.type === 'pursuit').map(e => ({unit:e.unitId, owner:e.ownerId, target:e.targetId, targets:e.targetIds})),
                    damage: s.events.filter(e => e.type === 'damage').map(e => ({kind:e.kind, source:e.sourceId, target:e.targetId, amount:e.amount})),
                    rolls: s.events.filter(e => e.type === 'roll' && e.rollKind === 'attack').map(e => ({fx:e.fxKind, label:e.label, target:e.targetId}))
                }; }"""
        )
        assert result["hp"] == [10, 12, 11, 5, 10, 8], result
        assert result["events"] == [{"unit": "u0_0", "owner": "u0_1", "target": "u1_0", "targets": ["u1_0"]}], result
        damage = [d for d in result["damage"] if d["kind"] == "pursuit"]
        assert damage == [{"kind": "pursuit", "source": "u0_0", "target": "u1_0", "amount": 4}], result
        assert any(r["fx"] == "pursuit" and r["label"] == "彻底粉碎" for r in result["rolls"]), result
        assert any(d["kind"] == "attack" and d["source"] == "u0_1" and d["target"] == "u1_0" and d["amount"] == 2 for d in result["damage"]), result
        assert not any(d["source"] == "u0_1" and d["kind"] == "pursuit" for d in result["damage"]), "旧规则会让被结伙者自己追击，必须改为炸弹黑追击"
        page.wait_for_selector('.fx-special[data-special-kind="pursuit"]', state="attached", timeout=2500)
        assert page.locator('.fx-special[data-special-kind="pursuit"]').count() == 1
        page.screenshot(path=str(OUT / "seadog-pursuit.png"))

        print("结伙 buff: attacker's ally is marked green; source Sea Dog pursues its attack's main target once: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
