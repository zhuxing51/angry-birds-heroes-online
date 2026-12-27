"""Browser regression: corrected thunder/wizard/priest/witch card text and the new thunder/witch action flows."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"

CODEX_CASES = [
    ("yellow_raptor", ["触发反伤后", "追加 1×1/0 伤害", "易伤 1/6"]),
    ("yellow_wizard", ["主目标 1/2、第二个 1/3、第三个 1/6"]),
    ("white_priest", ["各自投骰判定", "不向上取整", "没有治愈之盾的友方不参与", "未持有者的受伤也不会触发"]),
    ("white_witch", ["再选择至多 3 个不同敌方目标", "吸血 -1/0", "持续 2 回合", "当前生命值的 1/6", "基础生命的 1/6"]),
    ("blue_spy", ["敌方全体鸟已损生命总和", "1/6 换算成骰子公式", "不向上取整"]),
    ("blue_liar", ["己方全体获得攻↑1/3", "各回复 1 点生命"]),
]
WITCH_TEAMS = [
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
THUNDER_TEAMS = [
    [
        {"birdId": "yellow", "classId": "yellow_raptor"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]
LIAR_TEAMS = [
    [
        {"birdId": "blue", "classId": "blue_liar"},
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
            s.rage[0] = 30;
            d.UI.selectedUnitId = s.units[0].id;
            d.renderBattle();
        }""",
        teams,
    )
    page.wait_for_timeout(160)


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

        # The codex must show the corrected descriptions that match the supplied card photos.
        for class_id, expected_parts in CODEX_CASES:
            page.goto(URL, wait_until="networkidle")
            page.locator("[data-open-codex]").first.click()
            page.wait_for_selector(".codex-grid")
            page.locator(f"[data-codex-class='{class_id}']").click()
            page.wait_for_selector(".detail-layout")
            page.wait_for_timeout(160)
            detail = page.locator(".detail-info").inner_text()
            for part in expected_parts:
                assert part in detail, (class_id, part, detail[:1200])
            if class_id == "white_priest":
                assert detail.count("不向上取整") >= 2, "治愈之盾与治愈光环都应写明不向上取整"
            if class_id == "blue_liar":
                assert "主目标" not in detail and "其他友方" not in detail, "欢呼·怒已是己方全体攻↑1/3，不应再区分主目标"

        # Witch rage: choose an ally first, then three distinct enemy targets; each gets leech 1/0 from that ally.
        page.goto(URL, wait_until="networkidle")
        fresh(page, WITCH_TEAMS)
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".targeting-box")
        assert "0/4" in page.locator(".targeting-box h2").inner_text()
        assert "不能选择旗帜" in page.locator(".targeting-box").inner_text()
        page.locator('.player-units .unit-card[data-unit-id="u0_1"]').click()
        page.wait_for_timeout(100)
        assert page.locator(".enemy-units .unit-card.is-targetable").count() == 3
        assert page.locator(".enemy-hud .flag-hud.is-targetable").count() == 1
        page.screenshot(path=str(OUT / "witch-rage-leech.png"))
        page.locator('.enemy-units .unit-card[data-unit-id="u1_0"]').click()
        page.wait_for_timeout(70)
        page.locator('.enemy-units .unit-card[data-unit-id="u1_1"]').click()
        page.wait_for_timeout(70)
        page.locator('.enemy-units .unit-card[data-unit-id="u1_2"]').click()
        page.wait_for_timeout(260)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return {
                    pending: !!window.__ABH_DEBUG__.UI.pending,
                    a: s.units[1].statuses.map(x => x.type),
                    leeches: s.units.slice(3,6).map(u => u.statuses.filter(x => x.type === 'leech').map(x => ({ source:x.sourceId, profile:x.profile }))),
                    enemyHp: s.units.slice(3,6).map(u => u.hp)
                }; }"""
        )
        assert result["pending"] is False
        assert "atkUp" in result["a"] and "maxHpBoost" in result["a"]
        assert all(len(x) == 1 and x[0]["source"] == "u0_1" and x[0]["profile"] == [1, 0] for x in result["leeches"]), result
        assert result["enemyHp"] == [10, 8, 9], result

        # Thunder rage: no target prompt, only all-allies reflect with a follow-up payload on each reflect.
        fresh(page, THUNDER_TEAMS)
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".confirm-box")
        assert "不需要选择目标" in page.locator(".confirm-box").inner_text()
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(260)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return { alliedReflect: s.units.slice(0,3).map(u => { const r=u.statuses.find(x => x.type==='reflect'); return !!r && !!r.afterReflect; }),
                         enemyHp: s.units.slice(3,6).map(u => u.hp), enemyVuln: s.units.slice(3,6).some(u => u.statuses.some(x => x.type==='vuln')) }; }"""
        )
        assert result["alliedReflect"] == [True, True, True], result
        assert result["enemyHp"] == [10, 8, 9] and result["enemyVuln"] is False, result

        # Liar rage: no target selection, all 3 birds and the friendly flag get atkUp 1/3.
        fresh(page, LIAR_TEAMS)
        page.locator(".action-btn.action-ult").click()
        page.wait_for_selector("#ult-modal:not([hidden])")
        page.locator("[data-ult-kind='rage-class']").click()
        page.wait_for_selector(".confirm-box")
        assert "不需要选择目标" in page.locator(".confirm-box").inner_text()
        page.locator("[data-confirm-action]").click()
        page.wait_for_timeout(260)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return [...s.units.slice(0,3), s.flags[0]].map(u => u.statuses.filter(x => x.type==='atkUp').map(x => x.pct)); }"""
        )
        assert len(result) == 4 and all(len(x) == 1 and abs(x[0] - 1 / 3) < 1e-9 for x in result), result

        print("four class codex text + thunder/witch/liar rage UI flows: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
