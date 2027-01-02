"""Browser regression: a low-rage bird can preview both ultimates read-only; normal 30-rage use still works."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/").rstrip("/") + "/"
TEAMS = [
    [
        {"birdId": "red", "classId": "red_guardian"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]

SETUP = """([teams, rage, force]) => {
  const d = window.__ABH_DEBUG__;
  d.startMode('hotseat');
  d.UI.draft.teams = teams;
  d.startBattle();
  const s = d.UI.state;
  s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
  s.units.forEach(u => { u.acted = false; });
  s.rage[0] = rage;
  d.UI.selectedUnitId = s.units[0].id;
  document.documentElement.classList.toggle('force-landscape', !!force);
  d.renderBattle();
}"""

STATE = """() => {
  const u = window.__ABH_DEBUG__.UI;
  const s = u.state;
  return {
    rage: s.rage[0], acted: s.units[0].acted, hp: s.units[0].hp,
    pending: u.pending, selected: u.selectedUnitId, mode: u.mode,
    modalOpen: !document.querySelector('#ult-modal').hidden, screen: u.screen
  };
}"""

TAP_INFO = """(selector) => {
  const el = document.querySelector(selector);
  if (!el) return { missing: true };
  const r = el.getBoundingClientRect();
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return {
    rect: [r.x, r.y, r.width, r.height],
    inViewport: r.x >= -0.5 && r.y >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
    hitSelf: !!hit && (hit === el || el.contains(hit))
  };
}"""


def setup(page, rage, force=False):
    page.evaluate(SETUP, [TEAMS, rage, force])
    page.wait_for_timeout(180)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)
        page.goto(URL, wait_until="networkidle")

        # Low rage: the control is clickable, labelled as a preview, and does not consume action/rage/pending state.
        setup(page, 0)
        button = page.locator(".action-btn.action-ult")
        assert button.is_enabled(), "怒气未满时查看怒气技按钮必须可用"
        assert "查看怒气技" in button.inner_text() and "还差 30 点怒气" in button.inner_text()
        before = page.evaluate(STATE)
        button.click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        modal_text = page.locator("#ult-content").inner_text()
        assert "怒气技预览" in modal_text and "怒气 0/30" in modal_text and "还差 30 点怒气" in modal_text
        assert "英雄突击" in modal_text and "坚毅之气·怒" in modal_text
        assert "不会消耗怒气或本回合行动" in modal_text
        assert page.locator(".ult-option.is-preview").count() == 2
        assert page.locator(".ult-panel.is-preview").count() == 1
        assert page.locator("#ult-content [data-ult-kind]").count() == 0, "预览里的招式不应可被选用"
        after_open = page.evaluate(STATE)
        assert after_open == before | {"modalOpen": True}, (before, after_open)
        page.screenshot(path=str(OUT / "ult-preview-low-rage.png"))
        page.locator(".ult-preview-actions [data-close-ult]").click()
        page.wait_for_selector("#ult-modal", state="hidden")
        after_close = page.evaluate(STATE)
        assert after_close == before | {"modalOpen": False}, (before, after_close)

        # 29 rage: show how much is still missing, still read-only.
        setup(page, 29)
        button = page.locator(".action-btn.action-ult")
        assert "查看怒气技" in button.inner_text() and "还差 1 点怒气" in button.inner_text()
        button.click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        assert "怒气 29/30" in page.locator("#ult-content").inner_text()
        assert "还差 1 点怒气" in page.locator("#ult-content").inner_text()
        page.locator(".ult-preview-actions [data-close-ult]").click()
        page.wait_for_selector("#ult-modal", state="hidden")

        # At full rage the normal choice dialog still opens (no preview flag, both options selectable).
        setup(page, 30)
        button = page.locator(".action-btn.action-ult")
        assert "辣椒技 · 二选一" in button.inner_text()
        button.click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        assert "辣椒成熟" in page.locator("#ult-content").inner_text()
        assert page.locator(".ult-panel.is-preview").count() == 0
        assert page.locator(".ult-option.is-preview").count() == 0
        assert page.locator("#ult-content [data-ult-kind]").count() == 2
        page.locator("#ult-modal button[data-close-ult]").first.click()
        page.wait_for_selector("#ult-modal", state="hidden")
        after_full = page.evaluate(STATE)
        assert after_full["acted"] is False and after_full["pending"] is None and after_full["rage"] == 30
        page.close()

        # Mobile landscape: preview is readable and its "知道了" button is actually visible/tappable.
        context = browser.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, locale="zh-CN")
        mobile = context.new_page()
        mobile.on("pageerror", lambda error: errors.append(f"mobile pageerror: {error}"))
        mobile.on("console", lambda msg: errors.append(f"mobile console.{msg.type}: {msg.text}") if msg.type == "error" else None)
        mobile.goto(URL, wait_until="networkidle")
        setup(mobile, 12)
        mobile.locator(".action-btn.action-ult").click()
        mobile.wait_for_selector("#ult-modal:not([hidden])")
        assert "怒气技预览" in mobile.locator("#ult-content").inner_text()
        close_info = mobile.evaluate(TAP_INFO, ".ult-preview-actions [data-close-ult]")
        assert close_info.get("inViewport") and close_info.get("hitSelf"), close_info
        mobile.screenshot(path=str(OUT / "ult-preview-mobile-landscape.png"))
        mobile.locator(".ult-preview-actions [data-close-ult]").click()
        mobile.wait_for_selector("#ult-modal", state="hidden")
        context.close()

        assert not errors, errors[:5]
        print("low-rage ultimate preview: read-only, both ultimates visible, state/action/rage unchanged; full-rage selection still works; mobile close button tappable")
        print("console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
