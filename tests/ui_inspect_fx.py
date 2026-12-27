"""Browser regression for enemy unit inspection, true multi-target attacks and battle FX."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "black", "classId": "black_gunner"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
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
                d.startMode('ai');
                d.UI.draft.teams = teams;
                d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(180)
        before = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return {turn:s.turn, active:s.activeSide, hp:s.units.map(u=>u.hp), flag:s.flags[1].hp}; }"""
        )

        # Clicking an enemy outside target selection opens its skill dossier, without spending anything.
        page.locator(".enemy-units .unit-card").first.click()
        page.wait_for_selector(".inspect-sheet")
        assert page.locator(".inspect-action").count() == 5
        inspect_text = page.locator(".inspect-sheet").inner_text()
        for expected in ("普通攻击", "蓄力普攻", "技能", "职业怒气技", "角色大招", "连击"):
            assert expected in inspect_text, expected
        page.screenshot(path=str(OUT / "inspect.png"))
        page.keyboard.press("Escape")
        page.wait_for_timeout(120)
        assert page.locator("#modal-root").is_hidden()
        after_inspect = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return {turn:s.turn, active:s.activeSide, hp:s.units.map(u=>u.hp), flag:s.flags[1].hp}; }"""
        )
        assert after_inspect == before

        # 火力掩护 3×0/4: choose three distinct targets before any dice are rolled.
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        assert "/3" in page.locator(".targeting-box h2").inner_text()
        assert "非单体攻击" in page.locator(".targeting-box").inner_text()
        enemies = page.locator(".enemy-units .unit-card")
        enemies.nth(0).click()
        page.wait_for_timeout(90)
        assert page.locator(".targeting-box h2").inner_text().endswith("/3")
        # The already chosen bird is no longer offered inside this attack group.
        assert "is-targetable" not in (enemies.nth(0).get_attribute("class") or "")
        assert page.locator(".enemy-units .unit-card.is-targetable").count() == 2
        enemies.nth(1).click()
        page.wait_for_timeout(90)
        assert page.locator(".enemy-hud .flag-hud.is-targetable").count() == 1
        page.locator(".enemy-hud .flag-hud").click()
        page.wait_for_timeout(120)

        fx_state = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { rolls:s.events.filter(e=>e.type==='roll'&&e.rollKind==='attack').map(e=>e.targetId),
                         rage:s.rage.slice(), units:s.units.map(u=>({hp:u.hp,max:u.maxHp,statuses:u.statuses.map(x=>x.type)})),
                         flag:s.flags[1].hp }; }"""
        )
        assert len(fx_state["rolls"]) == 3, fx_state
        assert len(set(fx_state["rolls"])) == 3, fx_state["rolls"]
        assert "atkDown" in fx_state["units"][3]["statuses"]
        assert "atkDown" in fx_state["units"][4]["statuses"]
        bird_damage = (fx_state["units"][3]["max"] - fx_state["units"][3]["hp"]) + (
            fx_state["units"][4]["max"] - fx_state["units"][4]["hp"]
        )
        assert fx_state["rage"] == [bird_damage, bird_damage], (bird_damage, fx_state["rage"])

        # The action must have spawned a flying attack and impact effects.
        assert page.locator(".fx-attack").count() >= 1
        assert page.locator(".fx-hit").count() >= 1
        assert page.locator(".is-attacking").count() >= 1
        page.screenshot(path=str(OUT / "battle-fx.png"))
        page.wait_for_timeout(850)
        assert page.locator(".fx-attack").count() == 0

        print("inspect + 3-target selection + FX: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
