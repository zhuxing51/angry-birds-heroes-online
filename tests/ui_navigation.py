"""Check leave-battle confirmation and cancellation of a pending AI timer."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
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

        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('ai'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(200)
        # End the turn -> AI scheduled; leave immediately, start a new battle, then wait past the old timer.
        page.locator("#btn-end-turn").click()
        page.wait_for_timeout(80)
        page.locator("[data-go-home]").click()
        page.wait_for_selector("#modal-root:not([hidden])")
        assert "放弃" in page.locator("#modal-content").inner_text()
        page.locator("[data-confirm-yes]").click()
        page.wait_for_selector("#screen-home.is-active")
        assert page.evaluate("window.__ABH_DEBUG__.UI.state === null")

        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('ai'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(1700)
        info = page.evaluate(
            """() => { const d=window.__ABH_DEBUG__,s=d.UI.state; return {
                side:s.activeSide, mode:d.UI.mode, thinking:d.UI.aiThinking,
                hp:s.units.map(u=>u.hp), log:s.log.length, queue:document.querySelectorAll('#allocation-modal:not([hidden]), #result-modal:not([hidden]), #ult-modal:not([hidden])').length
            }; }"""
        )
        assert info["side"] == 0 and info["mode"] == "ai", info
        assert info["hp"] == [12, 8, 11, 10, 8, 9], info
        assert info["log"] <= 3, info
        print("leave confirmation + stale AI timer cancellation: OK", info)
        print("console errors:", len(errors))
        for error in errors[:20]:
            print(" ", error)
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
