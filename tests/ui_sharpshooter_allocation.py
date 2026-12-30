"""Browser regression: charged sharpshooter can put all 5 volley hits on one target; every hit triggers 0/3 follow-up separately."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "blue", "classId": "blue_sharpshooter"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "black", "classId": "black_pirate"},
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
                s.units[3].hp = 50; s.units[3].maxHp = 50;
                s.units[0].charged = true;
                d.UI.selectedUnitId = s.units[0].id;
                d.UI.rng = () => 0; // deterministic d6 = 1 for all rolls in this isolated UI test
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(180)
        page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")

        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.enemy-units .unit-card[data-unit-id="u1_0"]').click()
        page.wait_for_selector("#allocation-modal:not([hidden])")
        modal_text = page.locator("#allocation-content").inner_text()
        assert "自由分配目标" in modal_text and "同一目标可承受 1–5 次" in modal_text and "受击追加 0/3" in modal_text, modal_text
        assert page.locator(".alloc-row").count() == 4
        initial = page.evaluate("Object.assign({}, window.__ABH_DEBUG__.UI.allocation.counts)")
        assert sum(initial.values()) == 5 and initial["u1_0"] == 2, initial

        # Move all 5 attacks onto the marked main target: subtract the other three, then add three to main (2→5).
        page.locator("[data-alloc-id='u1_1'][data-alloc-step='-1']").click()
        page.locator("[data-alloc-id='u1_2'][data-alloc-step='-1']").click()
        page.locator("[data-alloc-id='flag_1'][data-alloc-step='-1']").click()
        page.locator("[data-alloc-id='u1_0'][data-alloc-step='1']").click()
        page.locator("[data-alloc-id='u1_0'][data-alloc-step='1']").click()
        page.locator("[data-alloc-id='u1_0'][data-alloc-step='1']").click()
        counts = page.evaluate("Object.assign({}, window.__ABH_DEBUG__.UI.allocation.counts)")
        assert counts == {"u1_0": 5, "u1_1": 0, "u1_2": 0, "flag_1": 0}, counts
        assert page.locator(".alloc-row:has([data-alloc-id='u1_0']) .alloc-count").inner_text() == "5"
        assert page.locator(".alloc-total strong").inner_text() == "5"
        assert not page.locator("[data-alloc-confirm]").is_disabled()
        page.screenshot(path=str(OUT / "sharpshooter-all-allocation.png"))

        page.locator("[data-alloc-confirm]").click()
        page.wait_for_selector("#allocation-modal", state="hidden")
        page.wait_for_timeout(200)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return {
                    hp: s.units.slice(0, 6).map(u => u.hp),
                    flag: s.flags[1].hp,
                    charged: s.units[0].charged,
                    mark: s.units[3].statuses.some(x => x.type === 'followUp'),
                    attacks: s.events.filter(e => e.type === 'damage' && e.targetId === 'u1_0' && e.kind === 'attack').map(e => e.amount),
                    follows: s.events.filter(e => e.type === 'damage' && e.targetId === 'u1_0' && e.kind === 'followUp').map(e => e.amount)
                }; }"""
        )
        assert result["hp"] == [9, 12, 11, 40, 10, 10], result
        assert result["flag"] == 60 and result["charged"] is False and result["mark"] is True, result
        assert result["attacks"] == [1, 1, 1, 1, 1], result
        assert result["follows"] == [1, 1, 1, 1, 1], result

        # The real UI event stream spawns five separate追击 effects, one per hit.
        page.wait_for_selector('.fx-special[data-special-kind="followUp"]', state="attached", timeout=2500)
        assert page.locator('.fx-special[data-special-kind="followUp"]').count() == 5

        print("charged sharpshooter: all 5 0/4 attacks on one marked target, 5 separate 0/3 follow-ups: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
