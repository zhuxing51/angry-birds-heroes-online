"""Verify the single-file offline build from file:// with no external asset requests."""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "愤怒的小鸟英雄传-离线版.html"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"


def main() -> None:
    errors = []
    external = []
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
        page.on(
            "request",
            lambda request: external.append(request.url)
            if not request.url.startswith(("file:", "data:"))
            else None,
        )
        target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else FILE
        page.goto(target.as_uri(), wait_until="load")
        page.wait_for_selector("#hero-visual .hero-bird-main svg")
        assert page.locator("[data-home-balance-history]").is_hidden(), "offline single-file has no balance-history page; its home entry must stay hidden"
        assert page.locator(".home-footer").is_hidden(), "offline single-file hides the whole history footer when its only link is unavailable"
        page.locator("#btn-start-online").click()
        page.wait_for_selector(".toast")
        assert "离线单文件" in page.locator(".toast").last.inner_text()
        assert page.locator(".online-modal").count() == 0
        page.locator("[data-open-codex]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .codex-grid")
        page.locator(".codex-card").first.click()
        page.wait_for_selector(".detail-layout")
        page.wait_for_timeout(250)
        loaded = page.locator(".detail-photo img").evaluate("img => img.complete && img.naturalWidth > 100")
        assert loaded, "embedded card photo did not load"
        page.locator("#modal-root .modal-close").click()
        page.locator("#btn-start-ai").click()
        page.wait_for_selector("#screen-draft.is-active")
        cards = page.locator(".draft-card")
        for index in range(3):
            cards.nth(index).locator(".draft-class-btn").first.click()
        page.locator("#btn-draft-confirm").click()
        page.wait_for_selector("#screen-battle.is-active")
        page.wait_for_timeout(400)
        assert page.locator(".unit-card").count() == 6
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        # Multi-target attacks (N×B/C) may require up to N target clicks before the action fires.
        for _ in range(5):
            if page.locator(".targeting-box").count() == 0:
                break
            targetable = page.locator(".unit-card.is-targetable, .flag-hud.is-targetable")
            assert targetable.count() > 0
            targetable.first.click()
            page.wait_for_timeout(120)
        assert page.locator(".targeting-box").count() == 0
        page.wait_for_timeout(500)
        assert page.locator(".ai-thinking-panel").count() >= 1 or "电脑" in page.locator("#turn-round").inner_text()
        print("offline file:", target.name, f"{target.stat().st_size / 1024 / 1024:.2f} MB")
        print("external asset requests:", len(external))
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        assert not external, external[:5]
        browser.close()


if __name__ == "__main__":
    main()
