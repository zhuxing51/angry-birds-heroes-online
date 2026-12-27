"""Browser regression: Priest's Spirit Chain is visibly shown as card chips, connecting lines and a turn-hint summary."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "white", "classId": "white_oracle"},
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]


def fresh(page):
    page.evaluate(
        """(teams) => {
            const d = window.__ABH_DEBUG__;
            d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            const s = d.UI.state;
            s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            d.UI.selectedUnitId = s.units[0].id;
            d.renderBattle();
        }""",
        TEAMS,
    )
    page.wait_for_timeout(180)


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

        # Skill: link the priest to one ally; both cards get a visible chain chip and one glowing line connects them.
        fresh(page)
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(280)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { links: s.links.length,
                         chips: [...document.querySelectorAll('.link-chip')].map(n => ({ id:n.dataset.linkChip, turns:n.dataset.linkTurns, text:n.innerText })),
                         lines: document.querySelectorAll('#link-overlay .link-line').length,
                         nodes: document.querySelectorAll('#link-overlay .link-node').length,
                         d: document.querySelector('#link-overlay .link-line')?.getAttribute('d') || '',
                         hint: document.querySelector('#turn-hint').textContent }; }"""
        )
        assert result["links"] == 1, result
        assert len(result["chips"]) == 2 and {c["id"] for c in result["chips"]} == {"u0_0", "u0_1"}, result["chips"]
        assert all("精灵锁链" in c["text"] and "3回合" in c["text"] and c["turns"] == "3" for c in result["chips"]), result["chips"]
        assert result["lines"] == 1 and result["nodes"] == 2 and result["d"].startswith("M "), result
        assert "精灵锁链生效中：1 条连接" in result["hint"], result["hint"]
        page.screenshot(path=str(OUT / "link-visible.png"))

        # Rage: linkAll connects all 4 friendly units (3 birds + flag): 6 pairs, 4 aggregated card chips, 6 lines.
        fresh(page)
        page.evaluate("window.__ABH_DEBUG__.UI.state.rage[0] = 30; window.__ABH_DEBUG__.renderBattle()")
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".confirm-box")
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(420)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { links: s.links.length,
                         chips: [...document.querySelectorAll('.link-chip')].map(n => n.innerText),
                         lines: document.querySelectorAll('#link-overlay .link-line').length }; }"""
        )
        assert result["links"] == 6 and result["lines"] == 6, result
        assert len(result["chips"]) == 4, result["chips"]
        assert all("精灵锁链" in text and "连接 3 条" in text for text in result["chips"]), result["chips"]
        assert page.locator(".player-hud .link-chip").count() == 1, "旗帜也要显示锁链提示"
        assert "精灵锁链生效中：6 条连接" in page.locator("#turn-hint").inner_text()
        page.screenshot(path=str(OUT / "link-network.png"))

        print("spirit chain visibility: card chips + connecting SVG lines + hint summary: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
