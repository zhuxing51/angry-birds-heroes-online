"""Mobile regression: result and pass modal actions must stay fully visible and tappable on short screens."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/").rstrip("/") + "/"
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

SETUP_RESULT = """([teams, force]) => {
  const d = window.__ABH_DEBUG__;
  d.startMode('ai');
  d.UI.draft.teams = teams;
  d.startBattle();
  const s = d.UI.state;
  s.flags[1].hp = 0;
  s.over = true;
  s.winner = 0;
  document.documentElement.classList.toggle('force-landscape', !!force);
  d.showResult();
}"""

TAP_INFO = """(selector) => {
  const el = document.querySelector(selector);
  if (!el) return { missing: true };
  const r = el.getBoundingClientRect();
  const x = r.x + r.width / 2;
  const y = r.y + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return {
    rect: [r.x, r.y, r.width, r.height],
    inViewport: r.x >= -0.5 && r.y >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
    hitSelf: !!hit && (hit === el || el.contains(hit)),
    viewport: [innerWidth, innerHeight]
  };
}"""


def assert_tappable(page, selector):
    info = page.evaluate(TAP_INFO, selector)
    assert info.get("inViewport") and info.get("hitSelf"), f"{selector} is not fully visible/tappable: {info}"
    return info


def open_page(browser, viewport):
    context = browser.new_context(viewport=viewport, is_mobile=True, has_touch=True, locale="zh-CN")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
    page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)
    page.goto(URL, wait_until="networkidle")
    return context, page, errors


def main() -> None:
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        for name, force, viewport in [
            ("landscape", False, {"width": 844, "height": 390}),
            ("forced-landscape", True, {"width": 390, "height": 844}),
        ]:
            context, page, errors = open_page(browser, viewport)
            page.evaluate(SETUP_RESULT, [TEAMS, force])
            page.wait_for_selector("#result-modal:not([hidden])")
            page.wait_for_timeout(300)

            # Both actions are inside the viewport and receive the tap; they are not hidden behind a clipped panel.
            for selector in ("[data-result-home]", "[data-result-replay]"):
                assert_tappable(page, selector)
            page.screenshot(path=str(OUT / f"mobile-result-{name}.png"))

            # "再战一局" goes back to a fresh draft instead of leaving the player stuck on the result.
            page.locator("[data-result-replay]").click()
            page.wait_for_selector("#screen-draft.is-active")
            assert page.locator("#result-modal").is_hidden()
            results.append(f"{name}: replay button returned to draft")

            # Show the result again; "返回首页" must return to the home screen.
            page.evaluate(SETUP_RESULT, [TEAMS, force])
            page.wait_for_selector("#result-modal:not([hidden])")
            page.wait_for_timeout(200)
            page.locator("[data-result-home]").click()
            page.wait_for_selector("#screen-home.is-active")
            assert page.locator("#result-modal").is_hidden()
            results.append(f"{name}: result home button returned to home")

            # The hotseat hand-off modal had the same clipped overflow; its only button must now be visible/tappable too.
            page.evaluate("window.__ABH_DEBUG__.showPassModal()")
            page.wait_for_selector("#pass-modal:not([hidden])")
            assert_tappable(page, "[data-pass-next]")
            pass_shot = "mobile-pass-landscape.png" if name == "landscape" else "mobile-pass-portrait.png"
            page.screenshot(path=str(OUT / pass_shot))
            results.append(f"{name}: pass button visible/tappable")

            assert not errors, errors[:5]
            context.close()
        browser.close()

    for line in results:
        print(line)
    print("console errors: 0")


if __name__ == "__main__":
    main()
