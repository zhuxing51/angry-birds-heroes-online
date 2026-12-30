"""Browser regression for the local balance workbench."""
import json
import os
import tempfile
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
        page.goto(BASE + "balance.html", wait_until="networkidle")

        assert page.locator(".tune-class").count() == 30
        assert page.locator(".tune-class input[type=number]").count() > 500
        assert page.locator("#saved-count").inner_text() == "当前使用默认数值"

        # The first class (red stone guard) is open; expand its skill and change a duration 3 → 10.
        page.locator('[data-class-card="red_stone"] [data-action-card="skill"] > summary').click()
        page.screenshot(path=str(OUT / "balance-editor.png"))
        turns_input = page.locator(
            'input[data-class="red_stone"][data-action="skill"][data-field="skill.execute[0].turns"]'
        )
        assert turns_input.input_value() == "3", turns_input.input_value()
        turns_input.fill("10")
        desc = page.locator('textarea[data-class="red_stone"][data-action="skill"][data-field="skill.desc"]')
        desc.fill("调校测试：选择一个友方，使其获得「先祖保佑」10 回合。")

        # Export writes exactly the changed paths, not all 531 fields.
        with page.expect_download() as download_info:
            page.click("#tune-export")
        download = download_info.value
        exported = json.loads(Path(download.path()).read_text(encoding="utf-8"))
        assert exported["red_stone"]["skill.execute[0].turns"] == 10, exported
        assert exported["red_stone"]["skill.desc"].startswith("调校测试"), exported
        assert list(exported) == ["red_stone"], exported

        # Save & play: Home reads the local override before engine setup and reports the active count.
        page.click("#tune-save")
        page.wait_for_url("**/index.html", timeout=15000)
        page.wait_for_load_state("networkidle")
        applied = page.evaluate(
            """() => ({
                turns: window.HeroesData.byId.red_stone.skill.execute[0].turns,
                desc: window.HeroesData.byId.red_stone.skill.desc,
                active: window.__ABH_BALANCE_ACTIVE__,
                link: document.querySelector('[data-balance-link]').innerText,
                label: document.querySelector('[data-balance-label]').innerText
            })"""
        )
        assert applied["turns"] == 10 and applied["desc"].startswith("调校测试"), applied
        assert applied["active"] == 2, applied
        assert "已启用 2 项" in applied["label"] and "数值调校" in applied["link"], applied

        # Opening the workbench again makes the applied value visible in the field.
        page.goto(BASE + "balance.html", wait_until="networkidle")
        turns_input = page.locator(
            'input[data-class="red_stone"][data-action="skill"][data-field="skill.execute[0].turns"]'
        )
        assert turns_input.input_value() == "10"
        assert "已保存 2 项" in page.locator("#saved-count").inner_text()

        # Reset all clears localStorage and the field returns to the data.js default 3.
        page.click("#tune-reset")
        page.wait_for_load_state("networkidle")
        turns_input = page.locator(
            'input[data-class="red_stone"][data-action="skill"][data-field="skill.execute[0].turns"]'
        )
        assert turns_input.input_value() == "3"
        assert page.locator("#saved-count").inner_text() == "当前使用默认数值"

        # Import a JSON patch from disk and verify it reaches the page after reload.
        patch = {"red_stone": {"skill.execute[0].status.pct": 0.5}}
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as handle:
            json.dump(patch, handle)
            temp_path = handle.name
        try:
            page.set_input_files("#tune-import-file", temp_path)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(650)
            page.wait_for_load_state("networkidle")
        finally:
            os.unlink(temp_path)
        pct_input = page.locator(
            'input[data-class="red_stone"][data-action="skill"][data-field="skill.execute[0].status.pct"]'
        )
        assert abs(float(pct_input.input_value()) - 0.5) < 1e-9, pct_input.input_value()

        # Search filters class cards to the matching class.
        page.fill("#tune-search", "神射手")
        visible = page.locator(".tune-class:not([hidden])").count()
        assert visible == 1, visible
        page.fill("#tune-search", "")

        assert not errors, errors[:5]
        print("balance editor: 30 classes/531 number fields, 3→10 save/download/import/reset, home link active count, search OK")
        print("console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
