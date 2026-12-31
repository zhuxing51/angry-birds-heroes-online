"""Browser regression: concise rules, no video portals, diary split, and synced codex descriptions."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
BASE = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/").rstrip("/") + "/"


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1280, "height": 1000}, locale="zh-CN")
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on(
            "console",
            lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None,
        )
        page.goto(BASE, wait_until="networkidle")
        page.locator("[data-open-rules]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .rule-hero")

        base_text = page.locator("#modal-content").inner_text()
        assert len(base_text) < 1900, len(base_text)
        assert "视频" not in base_text and "特效" not in base_text and "例如" not in base_text, base_text
        assert page.locator("#modal-root .rule-source-row").count() == 0
        assert page.locator('#modal-root a[href*="bilibili"], #modal-root a[href*="b23.tv"]').count() == 0
        assert page.locator("#modal-root a[data-open-dev-diary]").get_attribute("href") == "dev-diary.html"
        assert page.locator("#modal-root a[data-open-balance-diary]").get_attribute("href") == "dev-diary-balance.html"
        page.screenshot(path=str(OUT / "rules-concise.png"))

        page.locator("[data-rules-tab='expansion']").click()
        expansion_text = page.locator("#modal-content").inner_text()
        assert len(expansion_text) < 700 and "蓄力" in expansion_text and "怒气" in expansion_text and "装备" in expansion_text
        page.locator("[data-rules-tab='notes']").click()
        notes_text = page.locator("#modal-content").inner_text()
        assert len(notes_text) < 900, len(notes_text)
        assert all(word not in notes_text for word in ("视频", "特效", "例如", "本轮", "2026-12"))

        page.goto(BASE + "dev-diary.html", wait_until="networkidle")
        diary = page.locator("body").inner_text()
        assert "开发日记" in diary and "界面与表现" in diary and "跨设备联机对战" in diary
        assert "2026-12 正式平衡调整" not in diary
        page.screenshot(path=str(OUT / "dev-diary.png"))

        page.goto(BASE + "dev-diary-balance.html", wait_until="networkidle")
        balance_diary = page.locator("body").inner_text()
        assert "平衡性调整日记" in balance_diary and "海狗" in balance_diary
        assert "本期最新正式数值平衡调整不收录在本页" in balance_diary
        assert "2026-12 正式平衡调整" not in balance_diary
        assert "武士「防御队行·怒」" not in balance_diary, "本期最新平衡调整不应写进日记"
        page.screenshot(path=str(OUT / "balance-diary.png"))

        # Codex detail against the real rendered page: the old 3-volley description must be gone.
        page.goto(BASE, wait_until="networkidle")
        page.locator("[data-open-codex]").first.click()
        page.wait_for_selector("#modal-root:not([hidden]) .codex-grid")
        page.locator('[data-codex-class="blue_sharpshooter"]').click()
        page.wait_for_selector(".detail-layout")
        detail = page.locator(".move-list").inner_text()
        assert "5 次各 1×0/4" in detail and "0/3" in detail
        assert "3 次各 1×1/0" not in detail
        page.screenshot(path=str(OUT / "codex-sharpshooter-synced.png"))

        assert not errors, errors[:5]
        print("concise rules: no video portals, base/expansion/notes short; dev diary + balance diary separate; shooter description synced")
        print("console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
