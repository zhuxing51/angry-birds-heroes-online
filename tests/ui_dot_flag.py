"""Browser regression: DOT/leech semantics, flag status chips, flag as ally-skill target and flag-heal d6 check."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS_RAIN = [
    [
        {"birdId": "yellow", "classId": "yellow_rain"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]
TEAMS_LADY = [
    [
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]
TEAMS_WITCH = [
    [
        {"birdId": "white", "classId": "white_witch"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]


def fresh(page, teams):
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
        teams,
    )
    page.wait_for_timeout(180)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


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

        # Rainbird's 3×0/3, -0/4(3): put the DOT on two birds and on the enemy flag.
        fresh(page, TEAMS_RAIN)
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        page.locator(".enemy-units .unit-card.is-targetable").nth(0).click()
        page.wait_for_timeout(70)
        page.locator(".enemy-units .unit-card.is-targetable").nth(0).click()
        page.wait_for_timeout(70)
        assert page.locator(".enemy-hud .flag-hud.is-targetable").count() == 1
        page.locator(".enemy-hud .flag-hud").click()
        page.wait_for_timeout(160)
        state = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { unitTypes:s.units[3].statuses.map(x=>x.type), flagTypes:s.flags[1].statuses.map(x=>x.type),
                         unitHasAtkMinus:s.units[3].statuses.some(x=>x.type==='atkMinus'),
                         flagHasAtkMinus:s.flags[1].statuses.some(x=>x.type==='atkMinus') }; }"""
        )
        assert "dot" in state["unitTypes"] and "dot" in state["flagTypes"], state
        assert state["unitHasAtkMinus"] is False and state["flagHasAtkMinus"] is False
        texts = page.locator(".enemy-hud .flag-hud .status-chip").all_inner_texts()
        assert any("持续伤害-0/4" in text for text in texts), texts
        assert any("3回合" in text for text in texts), texts
        flag_counts = page.locator(".enemy-hud .flag-hud .status-chip .status-count").all_inner_texts()
        assert flag_counts and all("3回合" in text for text in flag_counts), flag_counts
        page.screenshot(path=str(OUT / "dot-flag.png"))
        # Clicking the status chip attached to the flag must open the status explanation, not select the flag.
        page.locator(".enemy-hud .flag-hud .status-chip").first.click()
        page.wait_for_selector(".status-detail-sheet")
        detail = page.locator(".status-detail-sheet").inner_text()
        assert "持续伤害" in detail and "每个己方回合开始时" in detail
        assert "攻击公式降低" not in detail
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(120)

        # Ending the turn runs DOT at the start of the enemy side's turn; the log records it.
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state;
                E.endTurn(s, d.UI.rng); d.UI.selectedUnitId = null; d.renderBattle(); }"""
        )
        page.wait_for_timeout(150)
        tick = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { active:s.activeSide, dotEvents:s.events.filter(e=>e.type==='dot').length,
                         log:s.log.some(x=>x.text.includes('持续伤害')), flagTypes:s.flags[1].statuses.map(x=>x.type) }; }"""
        )
        assert tick["active"] == 1 and tick["dotEvents"] == 3, tick
        assert tick["log"] is True
        assert "dot" in tick["flagTypes"]

        # Royal Aid may target the caster's own flag: it is cleansed and only receives half of the 2-point heal.
        fresh(page, TEAMS_LADY)
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state;
                s.flags[0].hp = 50;
                E.addStatus(s, s.flags[0], { type: 'atkDown', pct: 1 / 6 }, 2, { actor: s.units[3], rng: d.UI.rng });
                // Royal Aid rolls its 2-point heal first (6), then the flag's halved heal (2→1/0) rolls its extra d6 (1, still 1 point).
                d.UI.rng = (() => { const seq = [6, 1]; let i = 0; return () => (seq[Math.min(i++, seq.length - 1)] - 1) / 6 + 0.0001; })();
                d.renderBattle(); }"""
        )
        page.wait_for_timeout(100)
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 1
        assert "旗帜" in page.locator(".targeting-box").inner_text()
        page.screenshot(path=str(OUT / "flag-target.png"))
        page.locator(".player-hud .flag-hud").click()
        page.wait_for_timeout(250)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { hp:s.flags[0].hp, debuffed:s.flags[0].statuses.some(x=>x.type==='atkDown'), acted:s.units[0].acted }; }"""
        )
        assert result == {"hp": 51, "debuffed": False, "acted": True}, result

        # White Witch's Growth (and its rage version) may not target the flag, while other ally skills can.
        fresh(page, TEAMS_WITCH)
        page.locator(".action-btn.action-skill").click()
        page.wait_for_selector(".targeting-box")
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 0
        assert page.locator(".player-units .unit-card.is-targetable").count() == 3
        hint = page.locator(".targeting-box").inner_text()
        assert "只能选择己方小鸟" in hint and "不能选择旗帜" in hint, hint
        page.keyboard.press("Escape")
        page.wait_for_timeout(100)
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__;
                d.UI.state.rage[0] = 30; d.UI.selectedUnitId = d.UI.state.units[0].id; d.renderBattle(); }"""
        )
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".targeting-box")
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 0
        assert page.locator(".player-units .unit-card.is-targetable").count() == 3
        assert "只能选择己方小鸟" in page.locator(".targeting-box").inner_text()
        page.keyboard.press("Escape")

        print("DOT/leech UI, flag status + flag as ally target + d6-formula halved healing: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
