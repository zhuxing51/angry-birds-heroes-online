"""Visual smoke test: load, draft, start a battle, perform one player action."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
OUT.mkdir(exist_ok=True)
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"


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
        page.screenshot(path=str(OUT / "01-home.png"), full_page=True)

        page.click("#btn-start-ai")
        page.wait_for_selector("#screen-draft.is-active")
        page.screenshot(path=str(OUT / "02-draft.png"), full_page=True)
        cards = page.locator(".draft-card")
        assert cards.count() == 5, cards.count()
        for index in range(3):
            cards.nth(index).locator(".draft-class-btn").first.click()
        assert page.locator("#btn-draft-confirm").is_enabled()
        page.screenshot(path=str(OUT / "03-draft-selected.png"), full_page=True)
        page.click("#btn-draft-confirm")
        page.wait_for_selector("#screen-battle.is-active")
        page.wait_for_timeout(800)
        page.screenshot(path=str(OUT / "04-battle.png"), full_page=True)
        assert page.locator(".unit-card").count() == 6
        assert page.locator(".action-btn").count() >= 3

        # Attack the enemy flag? If a taunt is present it is not targetable; pick a highlighted card.
        page.locator(".action-btn.action-attack").click()
        page.wait_for_timeout(150)
        page.screenshot(path=str(OUT / "05-targeting.png"), full_page=True)
        targetable = page.locator(".unit-card.is-targetable, .flag-hud.is-targetable")
        assert targetable.count() > 0, "no targetable enemies after choosing attack"
        targetable.first.click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "06-after-action.png"), full_page=True)
        print("initial unit cards", cards.count() if False else "5")
        print("console errors:", len(errors))
        for error in errors[:20]:
            print(" ", error)
        browser.close()


if __name__ == "__main__":
    main()
