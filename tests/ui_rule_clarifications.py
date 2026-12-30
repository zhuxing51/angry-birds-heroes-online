"""Browser regression for the three latest rule clarifications shown through the real UI."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/")

TEAMS_STONE = [
    [
        {"birdId": "red", "classId": "red_stone"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "blue", "classId": "blue_sharpshooter"},
    ],
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]

TEAMS_HEAL = [
    [
        {"birdId": "white", "classId": "white_oracle"},
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "black", "classId": "black_pirate"},
    ],
]

TEAMS_BERSERK = [
    [
        {"birdId": "black", "classId": "black_berserker"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]


def fresh(page, teams, side=0, turn=3):
    page.evaluate(
        """({teams, side, turn}) => {
            const d = window.__ABH_DEBUG__;
            d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            const s = d.UI.state;
            s.turn = turn; s.activeSide = side; s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            d.UI.selectedUnitId = s.units[0].id;
            d.renderBattle();
        }""",
        {"teams": teams, "side": side, "turn": turn},
    )
    page.wait_for_timeout(160)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
        page.on(
            "console",
            lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None,
        )
        page.goto(URL, wait_until="networkidle")

        # 1. Stone guard: live UI status chip shows the corrected name and 3-round countdown.
        fresh(page, TEAMS_STONE)
        page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state, E = window.HeroesEngine;
                E.performAction(s, {kind:'skill', unitId:'u0_0', targets:['u0_1']}, () => 0.0001);
                d.renderBattle();
            }"""
        )
        stone_chip = page.locator('#player-units .unit-card[data-unit-id="u0_1"] .status-chip').filter(has_text="先祖保佑")
        assert stone_chip.count() == 1
        chip_text = stone_chip.first.inner_text()
        assert "先祖保佑" in chip_text and "3回合" in chip_text, chip_text
        assert "先祖母" not in chip_text
        stone_chip.first.click()
        page.wait_for_selector(".status-detail-sheet")
        detail = page.locator(".status-detail-sheet").inner_text()
        assert "先祖保佑" in detail and "攻↓1/3" in detail and "持续 3 回合" in detail, detail
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(100)

        # Codex detail adopts the corrected class skill name and description from the same data source.
        codex_text = page.evaluate(
            """() => {
                const c = window.HeroesData.byId.red_stone;
                return {skill:c.skill.name, rage:c.rage.name, desc:c.skill.desc, ward:window.HeroesEngine.statusLabel({type:'ward', pct:1/3, turns:3})};
            }"""
        )
        assert codex_text == {
            "skill": "先祖保佑",
            "rage": "先祖保佑·怒",
            "desc": "选择一个友方，使其获得「先祖保佑」3 回合：其每次受击时使攻击者攻↓1/3，持续 3 回合。",
            "ward": "先祖保佑",
        }, codex_text

        # 2. Sharpshooter: the enemy directly attacks the ally bearing 伏击; a counter attack appears in the UI state.
        fresh(page, TEAMS_STONE)
        overlap = page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state, E = window.HeroesEngine;
                const roll = () => 0.0001;
                E.performAction(s, {kind:'skill', unitId:'u0_2', targets:['u0_1']}, roll);
                s.turn = 4; s.activeSide = 1; s.actionsThisTurn = 0; s.units.forEach(u => { u.acted = false; });
                E.performAction(s, {kind:'attack', unitId:'u1_0', targets:['u0_1']}, roll);
                d.renderBattle();
                return {
                    hp: s.units.map(u => u.hp),
                    counter: s.events.filter(e => e.type === 'damage' && e.kind === 'counter').map(e => ({from:e.sourceId,to:e.targetId,amount:e.amount})),
                    log: s.log.slice(-20).map(e => e.text).join('\\n')
                };
            }"""
        )
        assert overlap["hp"][1] == 10, overlap
        assert len(overlap["counter"]) == 2 and overlap["counter"][0] == {"from": "u0_2", "to": "u1_0", "amount": 1}, overlap
        assert "触发伏击" in overlap["log"] and "伤害减半" in overlap["log"]

        # 3. Full-health heal: +0 is not drawn, but the linked injured unit receives the actual +2 float.
        fresh(page, TEAMS_HEAL)
        heal = page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state, E = window.HeroesEngine;
                const roll = () => 0.0001;
                E.performAction(s, {kind:'skill', unitId:'u0_0', targets:['u0_1']}, roll);
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0; s.units.forEach(u => { u.acted = false; });
                s.units[1].hp = 5; s.units[0].hp = s.units[0].maxHp;
                E.performAction(s, {kind:'skill', unitId:'u0_1', targets:['u0_0']}, roll);
                d.renderBattle();
                d.spawnFx(s.events.slice());
                return {
                    hp: [s.units[0].hp, s.units[1].hp],
                    heals: s.events.filter(e => e.type === 'heal').map(e => ({target:e.targetId, amount:e.amount, attempted:e.attempted}))
                };
            }"""
        )
        assert heal["hp"] == [11, 7], heal
        assert {"target": "u0_0", "amount": 0, "attempted": 2} in heal["heals"], heal
        assert {"target": "u0_1", "amount": 2, "attempted": 2} in heal["heals"], heal
        page.wait_for_timeout(80)
        floats = page.locator(".float-number.heal").all_inner_texts()
        assert "+2" in floats and "+0" not in floats, floats

        # 4. Flag healing halves via dice formulas: 3→1/3 (1 or2), 1→0/3 (0 or1), and both roll a d6.
        fresh(page, TEAMS_HEAL)
        flag_heal = page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state, E = window.HeroesEngine;
                const die = (n) => () => (n - 1) / 6 + 0.0001;
                s.flags[0].hp = 50;
                const before = s.flags[0].hp;
                const threeLow = E.healUnitFlat(s, s.flags[0], 3, s.units[1], '三点治疗', {rng: die(4)});
                const afterThreeLow = s.flags[0].hp;
                const oneLow = E.healUnitFlat(s, s.flags[0], 1, s.units[1], '一点治疗', {rng: die(4)});
                const afterOneLow = s.flags[0].hp;
                const oneHigh = E.healUnitFlat(s, s.flags[0], 1, s.units[1], '一点治疗', {rng: die(3)});
                const afterOneHigh = s.flags[0].hp;
                const threeHigh = E.healUnitFlat(s, s.flags[0], 3, s.units[1], '三点治疗', {rng: die(1)});
                const afterThreeHigh = s.flags[0].hp;
                d.renderBattle();
                return {before, threeLow, afterThreeLow, oneLow, afterOneLow, oneHigh, afterOneHigh, threeHigh, afterThreeHigh, log: s.log.slice(-12).map(e => e.text).join('\\n')};
            }"""
        )
        assert [flag_heal[k] for k in ("before","threeLow","afterThreeLow","oneLow","afterOneLow","oneHigh","afterOneHigh","threeHigh","afterThreeHigh")] == [50, 1, 51, 0, 51, 1, 52, 2, 54], flag_heal
        assert "1/3 → 结果 1 点" in flag_heal["log"] and "d6=[4]" in flag_heal["log"], flag_heal
        assert "0/3 → 结果 0 点" in flag_heal["log"], flag_heal
        assert "0/3 → 结果 1 点" in flag_heal["log"] and "d6=[3]" in flag_heal["log"], flag_heal
        assert "1/3 → 结果 2 点" in flag_heal["log"], flag_heal

        # 5. Berserker rage: self -5 (not lethal), all enemies incl. flag -2, then one charged basic attack.
        fresh(page, TEAMS_BERSERK)
        burst = page.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__, s = d.UI.state, E = window.HeroesEngine;
                s.rage[0] = 30;
                E.performAction(s, {kind:'rage-class', unitId:'u0_0', targets:['u1_0']}, () => 0.0001);
                d.renderBattle();
                return {
                    hp: s.units.map(u => u.hp), flag: s.flags[1].hp, rage: s.rage[0],
                    raw: s.events.filter(e => e.type === 'damage' && e.kind === 'raw').map(e => [e.targetId, e.amount]),
                    roll: s.events.find(e => e.type === 'roll' && e.rollKind === 'attack' && e.actorId === 'u0_0'),
                    desc: window.HeroesData.byId.black_berserker.rage.desc,
                    log: s.log.slice(-20).map(e => e.text).join('\\n')
                };
            }"""
        )
        assert burst["hp"] == [5, 12, 11, 6, 8, 6], burst
        assert burst["flag"] == 58 and burst["rage"] == 19, burst
        assert burst["raw"] == [["u0_0", 5], ["u1_0", 2], ["u1_1", 2], ["u1_2", 2], ["flag_1", 2]], burst
        assert burst["roll"]["label"] == "激怒·蓄力" and [burst["roll"]["base"], burst["roll"]["bonus"]] == [3, 1], burst["roll"]
        assert "自身受到 5 点伤害" in burst["desc"] and "2 点伤害" in burst["desc"], burst["desc"]
        assert "狂暴·怒" in burst["log"] and "消耗 30 怒气" in burst["log"], burst["log"]

        assert not errors, errors[:5]
        print("rule clarifications UI: 先祖保佑 name + 3回合 chip/detail, 伏击 direct-hit counter, full-health heal +2 link float, no +0; flag heal dice halving 3→1/3 & 1→0/3; berserker rage 5/2/charged attack")
        print("console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
