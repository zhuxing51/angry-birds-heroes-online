"""Browser regression: taunt source priority, multi-target partial selection and fewer targets."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS_TAUNT = [
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
    [
        {"birdId": "black", "classId": "black_gunner"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
    ],
]
TEAMS_FEWER = [
    [
        {"birdId": "black", "classId": "black_gunner"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]


def fresh(page, teams):
    page.evaluate(
        """(teams) => {
            const d = window.__ABH_DEBUG__;
            d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            const s = d.UI.state;
            s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            d.UI.selectedUnitId = null;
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

        # ---- Taunt: the taunted unit must include the source in every multi-target attack. ----
        fresh(page, TEAMS_TAUNT)
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state;
                s.turn = 4; s.activeSide = 1; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                E.addStatus(s, s.units[3], { type: 'taunt' }, 2, { actor: s.units[0], rng: d.UI.rng });
                d.UI.selectedUnitId = s.units[3].id;
                d.renderBattle();
            }"""
        )
        page.wait_for_timeout(180)
        assert page.evaluate("window.__ABH_DEBUG__.UI.state.units[3].statuses.find(s => s.type === 'taunt').sourceId") == "u0_0"
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        hint = page.locator(".targeting-box").inner_text()
        assert "嘲讽" in hint and "怒鸟红" in hint and "必须优先选择" in hint
        # All four enemy targets are still legal as first picks; the source only becomes mandatory at the last slot.
        assert page.locator(".player-units .unit-card.is-targetable").count() == 3
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 1
        page.locator(".player-units .unit-card").nth(1).click()
        page.wait_for_timeout(70)
        page.locator(".player-units .unit-card").nth(2).click()
        page.wait_for_timeout(90)
        # After two non-source targets, the last target slot must be the taunt source.
        assert page.locator(".player-units .unit-card.is-targetable").count() == 1
        assert page.locator(".player-units .unit-card.is-targetable").get_attribute("data-unit-id") == "u0_0"
        assert page.locator(".player-hud .flag-hud.is-targetable").count() == 0
        assert page.evaluate("window.__ABH_DEBUG__.UI.pending.chosen") == ["u0_1", "u0_2"]
        page.locator(".player-units .unit-card[data-unit-id='u0_0']").click()
        page.wait_for_timeout(260)
        assert page.locator(".targeting-box").count() == 0
        targets = page.evaluate("window.__ABH_DEBUG__.UI.state.events.filter(e => e.type === 'roll' && e.rollKind === 'attack').map(e => e.targetId)")
        assert len(targets) == 3 and len(set(targets)) == 3
        assert set(targets) == {"u0_0", "u0_1", "u0_2"}, targets

        # ---- Fewer than N targets: a 3×0/4 attack is still usable on the 2 remaining enemies. ----
        fresh(page, TEAMS_FEWER)
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                s.units[4].down = true; s.units[5].down = true; s.units[4].hp = 0; s.units[5].hp = 0;
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }"""
        )
        page.wait_for_timeout(180)
        item = page.evaluate(
            "window.__ABH_DEBUG__.UI.state && window.HeroesEngine.getAvailableActions(window.__ABH_DEBUG__.UI.state, 'u0_0').find(a => a.kind === 'attack')"
        )
        assert item["enabled"] is True and len(item["targetSteps"]) == 2, item
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        assert "/2" in page.locator(".targeting-box h2").inner_text()
        page.locator(".enemy-units .unit-card.is-targetable").first.click()
        page.wait_for_timeout(70)
        assert "/2" in page.locator(".targeting-box h2").inner_text()
        page.locator(".enemy-hud .flag-hud.is-targetable").click()
        page.wait_for_timeout(220)
        assert page.locator(".targeting-box").count() == 0
        fewer = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { hit: s.events.filter(e => e.type === 'roll' && e.rollKind === 'attack').map(e => e.targetId), flag: s.flags[1].hp }; }"""
        )
        assert len(fewer["hit"]) == 2 and len(set(fewer["hit"])) == 2, fewer

        print("taunt source + fewer-target multi-target UI: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
