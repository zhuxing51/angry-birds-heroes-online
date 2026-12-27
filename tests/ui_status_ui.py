"""Browser regression: status/lock badges + countdowns, clickable status details, revive countdown, status-attach FX."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "white", "classId": "white_poet"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
    [
        {"birdId": "black", "classId": "black_gunner"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
    ],
]


def start_hotseat(page) -> None:
    page.evaluate(
        """(teams) => {
            const d = window.__ABH_DEBUG__;
            d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            d.UI.state.units.forEach(u => { u.acted = false; });
        }""",
        TEAMS,
    )
    page.wait_for_timeout(160)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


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

        # Poet's rage applies two undispellable [3] statuses to every ally.
        start_hotseat(page)
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.rage[0] = 30;
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }"""
        )
        page.wait_for_timeout(150)
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".confirm-box")
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(170)

        assert page.locator(".fx-status").count() >= 1
        assert page.locator(".fx-status-fixed .fx-status-pill").count() >= 1
        fx_text = page.locator("#fx-layer").inner_text()
        assert "回复0/2·固" in fx_text or "免疫减益·固" in fx_text
        assert page.locator(".player-units .status-chip.is-fixed .status-chip-lock svg").count() >= 6
        counts = page.locator(".player-units .status-chip.is-fixed .status-count").all_inner_texts()
        assert counts and all("3回合" in text for text in counts), counts
        page.screenshot(path=str(OUT / "status-fx.png"))
        page.wait_for_timeout(1200)

        # Click the status chip itself to open its rule explanation.
        page.locator(".player-units .status-chip.is-fixed").first.click()
        page.wait_for_selector(".status-detail-sheet")
        detail = page.locator(".status-detail-sheet").inner_text()
        assert "剩余 3 回合" in detail
        assert "不可驱散" in detail
        assert "己方回合开始时掷骰回复" in detail
        page.screenshot(path=str(OUT / "status-detail.png"))
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(100)

        # Three half-turn advances later the duration badge has counted down from 3 to 2.
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state;
                for (let i = 0; i < 3; i += 1) E.endTurn(s, d.UI.rng);
                d.UI.selectedUnitId = null;
                d.renderBattle();
            }"""
        )
        page.wait_for_timeout(130)
        counts = page.locator(".player-units .status-chip.is-fixed .status-count").all_inner_texts()
        assert counts and all("2回合" in text for text in counts), counts

        # Down/revive countdown: immediately after death it needs two own-turn rests.
        start_hotseat(page)
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state;
                s.turn = 2; s.activeSide = 1; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                const down = s.units[3];
                down.down = true; down.hp = 0; down.reviveTurn = 6; down.acted = true;
                d.UI.selectedUnitId = null;
                d.renderBattle();
            }"""
        )
        page.wait_for_timeout(130)
        revive_text = page.locator(".enemy-units .unit-card.is-down .revive-count").inner_text()
        assert "还需 2 个己方回合" in revive_text, revive_text
        assert page.evaluate("window.HeroesEngine.reviveTurnsLeft(window.__ABH_DEBUG__.UI.state, window.__ABH_DEBUG__.UI.state.units[3])") == 2
        page.screenshot(path=str(OUT / "revive-countdown.png"))

        print("status lock/countdown/detail + revive countdown + status FX: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
