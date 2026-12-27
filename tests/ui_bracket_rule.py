"""Browser regression test for the clarified [N] rule (duration + undispellable)."""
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
        {"birdId": "blue", "classId": "blue_liar"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
    ],
]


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
        page.evaluate(
            """(teams) => {
                const d = window.__ABH_DEBUG__;
                d.startMode('ai'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.rage[0] = 30;
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(200)
        page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".confirm-box")
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(400)

        fixed = page.locator(".player-units .status-chip.is-fixed")
        assert fixed.count() >= 6, fixed.count()
        labels = fixed.all_inner_texts()
        assert any("·固" in label for label in labels), labels
        assert any("不可驱散" in line for line in page.locator("#battle-log").inner_text().splitlines())
        page.screenshot(path=str(OUT / "bracket-rule.png"))

        # Codex must show the new punctuation/meaning on the affected card.
        page.locator("[data-open-codex]").first.click()
        page.wait_for_selector(".codex-grid")
        page.locator("[data-codex-class='yellow_raptor']").click()
        page.wait_for_selector(".detail-layout")
        page.wait_for_timeout(400)
        detail = page.locator(".detail-info").inner_text()
        assert "持续 3 回合且不可驱散" in detail
        assert "不可驱散" in detail
        page.locator(".raw-details summary").click()
        raw_text = page.locator(".raw-details pre").text_content()
        assert "易伤1/6[3]" in raw_text, raw_text
        assert "<3>" not in raw_text
        page.screenshot(path=str(OUT / "bracket-card.png"))
        print("fixed status labels:", labels[:4])
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
