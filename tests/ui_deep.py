"""Browser interaction checks + visual captures for key pages and overlays."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
OUT.mkdir(exist_ok=True)
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"

PLAYER_TEAM = [
    {"birdId": "blue", "classId": "blue_sharpshooter"},
    {"birdId": "red", "classId": "red_knight"},
    {"birdId": "white", "classId": "white_lady"},
]
ENEMY_TEAM = [
    {"birdId": "white", "classId": "white_priest"},
    {"birdId": "black", "classId": "black_pirate"},
    {"birdId": "yellow", "classId": "yellow_thunder"},
]


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on(
            "console",
            lambda msg: errors.append(f"console.{msg.type}: {msg.text}")
            if msg.type == "error"
            else None,
        )
        page.goto(URL, wait_until="networkidle")
        page.wait_for_selector("#hero-visual .hero-bird-main svg")
        width_info = page.evaluate("({innerWidth, scrollWidth: document.documentElement.scrollWidth})")
        print("desktop width", width_info)
        assert width_info["scrollWidth"] <= width_info["innerWidth"] + 1, width_info

        # Rules modal
        page.locator("[data-open-rules]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .rule-hero")
        page.screenshot(path=str(OUT / "10-rules.png"))
        assert "怒鸟" in page.locator("#modal-content").inner_text()
        page.locator("[data-rules-tab='notes']").click()
        assert "装备" in page.locator("#modal-content").inner_text()
        page.locator("#modal-root .modal-close").click()
        page.wait_for_selector("#modal-root", state="hidden")

        # Codex: classes -> detail -> birds -> photos -> full photo
        page.locator("[data-open-codex]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .codex-grid")
        assert page.locator(".codex-card").count() == 30
        page.screenshot(path=str(OUT / "11-codex-classes.png"))
        page.locator(".codex-card").first.click()
        page.wait_for_selector(".detail-layout")
        page.wait_for_timeout(350)
        assert page.locator(".detail-photo img").evaluate("img => img.complete && img.naturalWidth > 100")
        page.screenshot(path=str(OUT / "12-codex-detail.png"))
        page.locator("[data-codex-back]").click()
        page.locator("[data-codex-tab='birds']").click()
        page.wait_for_selector(".bird-codex-grid")
        assert page.locator(".bird-codex-card").count() == 5
        page.screenshot(path=str(OUT / "13-codex-birds.png"))
        page.locator("[data-codex-tab='photos']").click()
        page.wait_for_selector(".sheet-grid")
        assert page.locator(".sheet-card").count() == 6
        page.screenshot(path=str(OUT / "14-codex-photos.png"))
        page.locator("[data-photo-sheet='red']").click()
        page.wait_for_selector(".photo-view img")
        page.screenshot(path=str(OUT / "15-codex-photo-view.png"))
        page.locator("#modal-root .modal-close").click()

        # Hotseat draft + pass screen
        page.locator("#btn-start-hotseat").click()
        page.wait_for_selector("#screen-draft.is-active")
        cards = page.locator(".draft-card")
        for index in range(3):
            cards.nth(index).locator(".draft-class-btn").first.click()
        page.locator("#btn-draft-confirm").click()
        page.wait_for_selector("#pass-modal:not([hidden])")
        assert "玩家二" in page.locator("#pass-content").inner_text()
        page.screenshot(path=str(OUT / "16-hotseat-pass.png"))
        page.locator("[data-pass-next]").click()
        page.wait_for_timeout(250)
        assert "玩家二" in page.locator("#draft-eyebrow").inner_text()
        cards = page.locator(".draft-card")
        for index in range(2, 5):
            cards.nth(index).locator(".draft-class-btn").first.click()
        page.locator("#btn-draft-confirm").click()
        page.wait_for_selector("#screen-battle.is-active")
        page.wait_for_timeout(500)
        assert page.locator(".unit-card").count() == 6
        assert "玩家一" in page.locator("#turn-round").inner_text()
        page.screenshot(path=str(OUT / "17-hotseat-battle.png"))

        # Deterministic custom AI-mode battle via debug surface: ult modal + allocation modal
        page.evaluate(
            """([playerTeam, enemyTeam]) => {
                const d = window.__ABH_DEBUG__;
                d.goHome();
                d.startMode('ai');
                d.UI.draft.teams = [playerTeam, enemyTeam];
                d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.rage[0] = 30;
                d.renderBattle();
            }""",
            [PLAYER_TEAM, ENEMY_TEAM],
        )
        page.wait_for_timeout(250)
        assert page.locator("#screen-battle.is-active").count() == 1
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        assert page.locator(".ult-option").count() == 2
        page.screenshot(path=str(OUT / "18-ult-modal.png"))
        # choose bird ult -> target picking; cancel
        page.locator("[data-ult-kind='ultimate-bird']").click()
        page.wait_for_selector(".targeting-box")
        page.keyboard.press("Escape")
        page.wait_for_timeout(150)
        assert page.locator(".targeting-box").count() == 0

        # Force a charged sharpshooter and exercise the allocation modal
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__; const s = d.UI.state;
                s.units[0].charged = true; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.UI.rng = () => 0; // deterministic d6=1 for 0/4 volleys and 0/3 follow-ups
                d.renderBattle();
            }"""
        )
        page.locator(".unit-card[data-unit-id='u0_0']").click()
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        page.locator(".unit-card.is-targetable").first.click()
        page.wait_for_selector("#allocation-modal:not([hidden])")
        assert page.locator(".alloc-row").count() == 4
        page.screenshot(path=str(OUT / "19-allocation-modal.png"))
        # Move one hit from the main target to the enemy flag
        main_id = page.evaluate("window.__ABH_DEBUG__.UI.allocation.mainId")
        page.locator(f"[data-alloc-id='{main_id}'][data-alloc-step='-1']").click()
        page.locator("[data-alloc-id='flag_1'][data-alloc-step='1']").click()
        assert "5" in page.locator(".alloc-total").inner_text()
        page.locator("[data-alloc-confirm]").click()
        page.wait_for_selector("#allocation-modal", state="hidden")
        page.wait_for_timeout(400)
        flag_hp = page.evaluate("window.__ABH_DEBUG__.UI.state.flags[1].hp")
        assert flag_hp == 58, flag_hp
        page.screenshot(path=str(OUT / "20-after-allocation.png"))

        # Mobile layout checks
        mobile = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", is_mobile=True)
        mp = mobile.new_page()
        mp.on("pageerror", lambda error: errors.append(f"mobile pageerror: {error}"))
        mp.on(
            "console",
            lambda msg: errors.append(f"mobile console.{msg.type}: {msg.text}")
            if msg.type == "error"
            else None,
        )
        mp.goto(URL, wait_until="networkidle")
        mp.wait_for_selector("#hero-visual .hero-bird-main svg")
        mwidth = mp.evaluate("({innerWidth, scrollWidth: document.documentElement.scrollWidth})")
        print("mobile width", mwidth)
        assert mwidth["scrollWidth"] <= mwidth["innerWidth"] + 1, mwidth
        mp.screenshot(path=str(OUT / "30-mobile-home.png"), full_page=True)
        mp.locator("#btn-start-ai").click()
        mp.wait_for_selector("#screen-draft.is-active")
        mp.screenshot(path=str(OUT / "31-mobile-draft.png"), full_page=False)
        mcards = mp.locator(".draft-card")
        for index in range(3):
            mcards.nth(index).locator(".draft-class-btn").first.click()
        mp.locator("#btn-draft-confirm").click()
        mp.wait_for_selector("#screen-battle.is-active")
        mp.wait_for_timeout(450)
        mp.screenshot(path=str(OUT / "32-mobile-battle.png"), full_page=True)
        mwidth2 = mp.evaluate("({innerWidth, scrollWidth: document.documentElement.scrollWidth})")
        print("mobile battle width", mwidth2)
        assert mwidth2["scrollWidth"] <= mwidth2["innerWidth"] + 1, mwidth2
        mobile.close()

        print("console errors:", len(errors))
        for error in errors[:30]:
            print(" ", error)
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
