"""End-to-end browser playthrough: real clicks against the built-in AI until the result modal."""
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"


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
        page.locator("#btn-start-ai").click()
        page.wait_for_selector("#screen-draft.is-active")
        cards = page.locator(".draft-card")
        for index in range(3):
            cards.nth(index).locator(".draft-class-btn").first.click()
        page.locator("#btn-draft-confirm").click()
        page.wait_for_selector("#screen-battle.is-active")
        start = time.time()
        result_seen = False
        clicks = 0
        for step in range(1200):
            if page.locator("#result-modal:not([hidden])").count():
                result_seen = True
                break
            if page.locator("#allocation-modal:not([hidden])").count():
                page.locator("[data-alloc-confirm]").click()
                clicks += 1
                page.wait_for_timeout(120)
                continue
            if page.locator("#ult-modal:not([hidden])").count():
                page.locator("#ult-modal [data-close-ult]").first.click()
                page.wait_for_timeout(80)
                continue
            pending = page.locator(".targeting-box").count() > 0
            if pending:
                targetable = page.locator(".unit-card.is-targetable, .flag-hud.is-targetable")
                if targetable.count():
                    # Prefer the enemy flag if allowed, otherwise the first bird
                    flag_target = page.locator(".enemy-hud .flag-hud.is-targetable")
                    target = flag_target.first if flag_target.count() else targetable.first
                    target.click()
                    clicks += 1
                    page.wait_for_timeout(140)
                else:
                    cancel = page.locator("[data-cancel-target]")
                    if cancel.count():
                        cancel.click()
                    page.wait_for_timeout(100)
                continue
            if page.locator(".ai-thinking-panel").count() or "电脑" in page.locator("#turn-round").inner_text():
                page.wait_for_timeout(300)
                continue
            attack = page.locator(".action-btn.action-attack:not([disabled])")
            if attack.count():
                attack.first.click()
                clicks += 1
                page.wait_for_timeout(120)
                continue
            end_turn = page.locator("#btn-end-turn:not([disabled])")
            if end_turn.count():
                end_turn.click()
                clicks += 1
                page.wait_for_timeout(120)
                continue
            page.wait_for_timeout(150)
        elapsed = time.time() - start
        assert result_seen, "result modal did not appear within the loop"
        title = page.locator("#result-title").inner_text()
        scores = page.locator(".result-score").inner_text().replace("\n", " ")
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "40-result.png"))
        print("result title:", title)
        print("scores:", scores)
        print("UI clicks:", clicks, "elapsed: %.1fs" % elapsed)
        print("console errors:", len(errors))
        for error in errors[:20]:
            print(" ", error)
        assert not errors, errors[:5]

        # Replay button must return to a fresh draft
        page.locator("[data-result-replay]").click()
        page.wait_for_selector("#screen-draft.is-active")
        assert page.locator(".draft-card").count() == 5
        assert page.locator("#btn-draft-confirm").is_disabled()
        print("replay draft reset: OK")
        browser.close()


if __name__ == "__main__":
    main()
