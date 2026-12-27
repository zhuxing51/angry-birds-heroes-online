"""Browser regression for the two-roll damage sequence: attack modifiers -> first roll -> target modifiers -> second roll."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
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
                const d = window.__ABH_DEBUG__, E = window.HeroesEngine;
                d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                const attacker = s.units[0], target = s.units[3];
                E.addStatus(s, attacker, { type: 'atkUp', pct: 1 / 3 }, 2, { actor: attacker, rng: d.UI.rng });
                E.addStatus(s, target, { type: 'vuln', pct: 1 / 6 }, 2, { actor: attacker, rng: d.UI.rng });
                const seq = [2, 4];
                let i = 0;
                d.UI.rng = () => { const v = seq[Math.min(i, seq.length - 1)]; i += 1; return (v - 1) / 6 + 0.0001; };
                d.UI.selectedUnitId = attacker.id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(180)
        page.locator(".action-btn.action-attack").click()
        page.wait_for_selector(".targeting-box")
        page.locator(".enemy-units .unit-card").nth(0).click()
        page.wait_for_timeout(250)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                const rolls = s.events.filter(e => e.type === 'roll' && e.rollKind === 'attack' && e.actorId === s.units[0].id);
                return {
                    hp: s.units[3].hp,
                    rolls: rolls.map(e => ({ base:e.base, bonus:e.bonus, dice:e.dice, damage:e.damage, secondStage:!!e.secondStage })),
                    log: s.log.map(x => x.text).filter(x => x.includes('连击') || x.includes('再掷')),
                    attackerStatus: s.units[0].statuses.map(e => e.type),
                    targetStatus: s.units[3].statuses.map(e => e.type)
                }; }"""
        )
        assert result["hp"] == 5, result
        assert result["rolls"] == [
            {"base": 3, "bonus": 4, "dice": [2], "damage": 4, "secondStage": False},
            {"base": 4, "bonus": 4, "dice": [4], "damage": 5, "secondStage": True},
        ], result["rolls"]
        assert any("3/4" in line for line in result["log"]), result["log"]
        assert any("4/4" in line and "再掷" in line for line in result["log"]), result["log"]
        page.screenshot(path=str(OUT / "damage-order.png"))

        # The status explanations must describe the new integer-adjust / concrete-damage-then-reroll flow.
        page.locator('.player-units .unit-card[data-unit-id="u0_0"] .status-chip').first.click()
        page.wait_for_selector(".status-detail-sheet")
        attack_detail = page.locator(".status-detail-sheet").inner_text()
        assert "整数攻击量" in attack_detail and "四舍五入" in attack_detail and "追加阈值不变" in attack_detail, attack_detail
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(100)
        page.locator('.enemy-units .unit-card[data-unit-id="u1_0"] .status-chip').first.click()
        page.wait_for_selector(".status-detail-sheet")
        vuln_detail = page.locator(".status-detail-sheet").inner_text()
        assert "先按攻击公式掷出具体伤害" in vuln_detail and "再掷一次" in vuln_detail, vuln_detail
        page.locator("#modal-root .modal-close").click()

        print("two-roll damage order UI + status descriptions: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
