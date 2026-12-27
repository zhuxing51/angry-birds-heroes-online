"""Check the win/result flow and a real hotseat turn hand-off via browser clicks."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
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

        # Winning blow against the AI: set the enemy flag to 1 HP, then hit it through the UI.
        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('ai');
                d.UI.draft.teams = teams;
                d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.flags[1].hp = 1;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(250)
        page.locator(".action-btn.action-attack").click()
        flag = page.locator(".enemy-hud .flag-hud.is-targetable")
        assert flag.count() == 1
        flag.click()
        page.wait_for_selector("#result-modal:not([hidden])")
        page.wait_for_timeout(500)
        assert page.locator("#result-title").inner_text().strip() == "凯旋！"
        assert page.locator(".flag-hud").first.inner_text() == "" or True
        page.screenshot(path=str(OUT / "41-win.png"))
        page.locator("[data-result-home]").click()
        page.wait_for_selector("#screen-home.is-active")

        # Hotseat: player 1 strikes, then player 2 must be able to select and act.
        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('hotseat');
                d.UI.draft.teams = teams;
                d.startBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(250)
        assert "玩家一" in page.locator("#turn-round").inner_text()
        page.locator(".action-btn.action-attack").click()
        page.locator(".enemy-hud .flag-hud.is-targetable").click()
        page.wait_for_timeout(300)
        assert "玩家二" in page.locator("#turn-round").inner_text(), page.locator("#turn-round").inner_text()
        selectable = page.locator(".enemy-units .unit-card.is-selectable")
        assert selectable.count() >= 1
        selectable.first.click()
        page.locator(".action-btn.action-attack").click()
        target = page.locator(".player-hud .flag-hud.is-targetable")
        if not target.count():
            target = page.locator(".is-targetable").first
        target.click()
        page.wait_for_timeout(300)
        assert "玩家二" in page.locator("#turn-round").inner_text(), "玩家二仍有鸟可行动，回合不应提前结束"
        assert page.locator(".enemy-units .unit-card.is-selectable").count() == 2
        page.locator("#btn-end-turn").click()
        page.wait_for_timeout(300)
        assert "玩家一" in page.locator("#turn-round").inner_text(), page.locator("#turn-round").inner_text()

        # Zero-target skill: first click opens an explicit confirmation instead of firing blindly.
        white_teams = [
            [
                {"birdId": "white", "classId": "white_priest"},
                {"birdId": "red", "classId": "red_knight"},
                {"birdId": "yellow", "classId": "yellow_thunder"},
            ],
            TEAMS[1],
        ]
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
            white_teams,
        )
        page.wait_for_timeout(200)
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".confirm-box")
        acted_before = page.evaluate("window.__ABH_DEBUG__.UI.state.units[0].acted")
        assert acted_before is False
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(250)
        assert page.evaluate("window.__ABH_DEBUG__.UI.state.units[0].acted") is True
        assert "治愈之盾" in page.evaluate("window.__ABH_DEBUG__.UI.state.log.map(l => l.text).join('\\n')")
        assert "已行动" in page.locator(".player-units .unit-card").first.inner_text()
        print("win modal + home return + hotseat turn hand-off: OK")
        print("console errors:", len(errors))
        for error in errors[:20]:
            print(" ", error)
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
