"""Browser regression: Yellow's separate per-ally attack picks and Blue's three distinct ultimate effects."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
YELLOW_TEAMS = [
    [
        {"birdId": "yellow", "classId": "yellow_illusionist"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]
BLUE_TEAMS = [
    [
        {"birdId": "blue", "classId": "blue_liar"},
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "white", "classId": "white_lady"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
    ],
]


def fresh(page, teams, rage=30):
    page.evaluate(
        """([teams, rage]) => {
            const d = window.__ABH_DEBUG__;
            d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            const s = d.UI.state;
            s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            s.rage[0] = rage;
            d.UI.selectedUnitId = s.units[0].id;
            d.renderBattle();
        }""",
        [teams, rage],
    )
    page.wait_for_timeout(180)
    page.evaluate("document.querySelectorAll('.toast').forEach(n => n.remove())")


def open_bird_ultimate(page):
    page.locator(".action-btn.action-ult").click()
    page.wait_for_selector("#ult-modal:not([hidden])")
    page.locator("[data-ult-kind='ultimate-bird']").click()
    page.wait_for_selector(".targeting-box")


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

        # Yellow: each living ally picks its own target in order; allies may choose the same target.
        fresh(page, YELLOW_TEAMS)
        open_bird_ultimate(page)
        assert "飞镖黄 的普攻" in page.locator(".targeting-box .target-step-chip").inner_text()
        assert "依次为每只友方单独选择" in page.locator(".targeting-box").inner_text()
        enemies = page.locator(".enemy-units .unit-card")
        enemies.nth(0).click()  # 飞镖黄 → 炸弹黑
        page.wait_for_timeout(100)
        chip = page.locator(".targeting-box .target-step-chip").inner_text()
        assert "怒鸟红 的普攻" in chip, chip
        assert page.locator(".enemy-units .unit-card.is-targetable").count() == 3, "第二只友方仍可独立选择同一目标"
        page.screenshot(path=str(OUT / "yellow-ult-targets.png"))
        enemies.nth(0).click()  # 怒鸟红也选炸弹黑
        page.wait_for_timeout(100)
        chip = page.locator(".targeting-box .target-step-chip").inner_text()
        assert "白公主 的普攻" in chip, chip
        enemies.nth(2).click()  # 白公主 → 蓝弟弟
        page.wait_for_timeout(240)
        assert page.locator(".targeting-box").count() == 0
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                const allyIds = s.units.slice(0,3).map(u => u.id);
                return { actorIds: s.units.slice(0,3).map(u=>u.id),
                         rolls: s.events.filter(e => e.type === 'roll' && e.rollKind === 'attack' && allyIds.includes(e.actorId)).map(e => ({actor:e.actorId,target:e.targetId})),
                         logs: s.log.map(x => x.text).filter(x => x.includes('迅雷打击：') && x.includes('立即攻击')) }; }"""
        )
        assert [r["actor"] for r in result["rolls"]] == result["actorIds"], result
        assert [r["target"] for r in result["rolls"]] == ["u1_0", "u1_0", "u1_2"], result
        assert len(result["logs"]) == 3, result["logs"]
        assert any("飞镖黄" in line and "炸弹黑" in line for line in result["logs"])
        assert any("怒鸟红" in line and "炸弹黑" in line for line in result["logs"])
        assert any("白公主" in line and "蓝弟弟" in line for line in result["logs"])

        # Blue: first target takes 3/0 damage, second is stunned 1 turn, third is dispelled.
        fresh(page, BLUE_TEAMS)
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state;
                s.units.slice(3,6).forEach(u => E.addStatus(s, u, { type: 'atkUp', pct: 1 / 6 }, 2, { actor: u, rng: d.UI.rng }));
                d.renderBattle(); }"""
        )
        page.wait_for_timeout(100)
        open_bird_ultimate(page)
        box_text = page.locator(".targeting-box").inner_text()
        assert "第 1 个目标受到 3/0 伤害" in box_text
        assert "第 2 个目标眩晕 1 回合" in box_text
        assert "第 3 个目标被驱散增益" in box_text
        page.screenshot(path=str(OUT / "blue-ult-targets.png"))
        enemies = page.locator(".enemy-units .unit-card")
        enemies.nth(0).click()
        page.wait_for_timeout(80)
        assert "/3" in page.locator(".targeting-box h2").inner_text()
        enemies.nth(1).click()
        page.wait_for_timeout(80)
        enemies.nth(2).click()
        page.wait_for_timeout(240)
        result = page.evaluate(
            """() => { const s = window.__ABH_DEBUG__.UI.state;
                return s.units.slice(3,6).map(u => ({ id:u.id, hp:u.hp, statuses:u.statuses.map(x=>x.type) })); }"""
        )
        assert result[0]["hp"] == 7 and "atkUp" in result[0]["statuses"] and "stun" not in result[0]["statuses"], result
        assert result[1]["hp"] == 11 and "stun" in result[1]["statuses"] and "atkUp" in result[1]["statuses"], result
        assert result[2]["hp"] == 8 and "stun" not in result[2]["statuses"] and "atkUp" not in result[2]["statuses"], result
        assert page.locator(".targeting-box").count() == 0

        print("yellow per-ally target picks + blue three-effect ultimate: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
