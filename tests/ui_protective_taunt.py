"""Browser regression: taunt placed on self/allies is a buff; enemies must prioritize the taunted target."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "red", "classId": "red_avenger"},
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "blue", "classId": "blue_liar"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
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

        # Red Avenger uses "How Dare You" on White Lady (ally): the taunt is a protective buff.
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(240)
        state = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state, E = window.HeroesEngine;
                const lady = s.units[1], taunt = lady.statuses.find(x => x.type === 'taunt');
                return { hasTaunt: !!taunt, protective: !!taunt && E.isProtectiveTaunt(taunt, lady),
                         buff: !!taunt && E.isBuffStatus(taunt, lady), sourceId: taunt && taunt.sourceId,
                         eventBuff: s.events.filter(e => e.type === 'status' && e.statusType === 'taunt').map(e => e.isBuff) }; }"""
        )
        assert state["hasTaunt"] and state["protective"] and state["buff"], state
        assert state["sourceId"] == "u0_0" and True in state["eventBuff"], state
        assert page.locator('.player-units .unit-card[data-unit-id="u0_1"] .status-chip.buff').count() >= 1
        chip = page.locator('.player-units .unit-card[data-unit-id="u0_1"] .status-chip', has_text="嘲讽").first
        assert "buff" in (chip.get_attribute("class") or "")
        chip.click()
        page.wait_for_selector(".status-detail-sheet")
        detail = page.locator(".status-detail-sheet").inner_text()
        assert "保护性嘲讽（增益）" in detail and "必须优先选择带有此嘲讽的目标" in detail, detail
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(100)

        # White Lady's own "Royal Aid" cleanses debuffs, but must not remove the protective taunt buff.
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(100)
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(220)
        assert page.evaluate("window.__ABH_DEBUG__.UI.state.units[1].statuses.some(s => s.type === 'taunt')")

        # Enemy's single-target attack can only target the taunted ally.
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__, s = d.UI.state;
                s.turn = 4; s.activeSide = 1; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.pending = null; d.UI.selectedUnitId = s.units[3].id; d.renderBattle(); }"""
        )
        page.wait_for_timeout(150)
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        assert page.locator(".player-units .unit-card.is-targetable").count() == 1
        assert page.locator('.player-units .unit-card.is-targetable').get_attribute("data-unit-id") == "u0_1"
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 0
        hint = page.locator(".targeting-box").inner_text()
        assert "白公主" in hint and "「嘲讽」增益" in hint and "必须优先指向" in hint, hint
        page.screenshot(path=str(OUT / "protective-taunt.png"))
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(260)
        # Blue Liar's attack includes "dispel buffs": the protective taunt is removed as a buff.
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { taunt: s.units[1].statuses.some(x => x.type === 'taunt'),
                         hp: s.units[1].hp, log: s.log.slice(-4).map(x => x.text) }; }"""
        )
        assert result["taunt"] is False, result
        assert any("驱散" in line for line in result["log"]), result["log"]

        print("protective taunt buff + forced enemy target + cleanse/dispel behavior: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
