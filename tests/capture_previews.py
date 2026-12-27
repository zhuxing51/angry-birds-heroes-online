"""Capture a clean, curated set of preview screenshots for the README."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
OUT.mkdir(exist_ok=True)
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"

TEAMS = [
    [
        {"birdId": "blue", "classId": "blue_sharpshooter"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_lady"},
    ],
    [
        {"birdId": "white", "classId": "white_priest"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]


def fresh_battle(page, mode="ai"):
    page.evaluate(
        """([mode, teams]) => {
            const d = window.__ABH_DEBUG__;
            d.goHome();
            d.startMode(mode);
            d.UI.draft.teams = teams;
            d.startBattle();
            const s = d.UI.state;
            s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            d.UI.selectedUnitId = s.units[0].id;
            d.renderBattle();
        }""",
        [mode, TEAMS],
    )
    page.wait_for_timeout(250)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page = ctx.new_page()
        page.goto(URL, wait_until="networkidle")
        page.wait_for_selector("#hero-visual .hero-bird-main svg")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "home.png"))
        page.screenshot(path=str(OUT / "home-full.png"), full_page=True)

        page.locator("[data-open-rules]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .rule-hero")
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT / "rules.png"))
        page.locator("#modal-root .modal-close").click()

        page.locator("[data-open-codex]").first.click()
        page.wait_for_selector(".codex-grid")
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT / "codex.png"))
        page.locator(".codex-card").first.click()
        page.wait_for_selector(".detail-layout")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "card-detail.png"))
        page.locator("[data-codex-back]").click()
        page.locator("[data-codex-tab='birds']").click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "birds.png"))
        page.locator("#modal-root .modal-close").click()

        page.locator("#btn-start-ai").click()
        page.wait_for_selector("#screen-draft.is-active")
        page.wait_for_timeout(450)
        cards = page.locator(".draft-card")
        for index in range(3):
            cards.nth(index).locator(".draft-class-btn").first.click()
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT / "draft.png"))
        page.locator("#btn-draft-confirm").click()
        page.wait_for_selector("#screen-battle.is-active")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "battle.png"))

        # Ultimate choice modal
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
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT / "ult.png"))
        page.locator("#ult-modal .modal-close").click()

        # Sharpshooter free-allocation modal
        page.evaluate(
            """([teams]) => {
                const d = window.__ABH_DEBUG__;
                d.goHome(); d.startMode('ai'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.units[0].charged = true;
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            [TEAMS],
        )
        page.wait_for_timeout(200)
        page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")
        page.locator(".action-btn.action-attack").click()
        page.locator(".unit-card.is-targetable").first.click()
        page.wait_for_selector("#allocation-modal:not([hidden])")
        page.wait_for_timeout(450)
        page.screenshot(path=str(OUT / "allocation.png"))
        page.locator("#allocation-modal .modal-close").click()

        # Winning result with confetti
        fresh_battle(page)
        page.evaluate("window.__ABH_DEBUG__.UI.state.flags[1].hp = 1; window.__ABH_DEBUG__.renderBattle();")
        page.locator(".action-btn.action-attack").click()
        page.locator(".enemy-hud .flag-hud.is-targetable").click()
        # 蓝弟弟「齐射」是 2×1/0：第一名目标（旗帜）之后还要选第二名不同目标
        page.locator(".enemy-units .unit-card.is-targetable").first.click()
        page.wait_for_selector("#result-modal:not([hidden])")
        page.wait_for_timeout(800)
        page.screenshot(path=str(OUT / "result.png"))

        # Mobile views
        mobile = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", is_mobile=True)
        mp = mobile.new_page()
        mp.goto(URL, wait_until="networkidle")
        mp.wait_for_selector("#hero-visual .hero-bird-main svg")
        mp.wait_for_timeout(550)
        mp.screenshot(path=str(OUT / "mobile-home.png"))
        mp.locator("#btn-start-ai").click()
        mp.wait_for_selector("#screen-draft.is-active")
        mp.wait_for_timeout(450)
        mc = mp.locator(".draft-card")
        for index in range(3):
            mc.nth(index).locator(".draft-class-btn").first.click()
        mp.wait_for_timeout(350)
        mp.screenshot(path=str(OUT / "mobile-draft.png"))
        mp.locator("#btn-draft-confirm").click()
        mp.wait_for_selector("#screen-battle.is-active")
        mp.wait_for_timeout(550)
        mp.screenshot(path=str(OUT / "mobile-battle.png"), full_page=True)
        mobile.close()
        ctx.close()
        browser.close()
    print("previews saved to", OUT)


if __name__ == "__main__":
    main()
