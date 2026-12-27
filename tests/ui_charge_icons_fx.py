"""Browser regression: charge-attack preview, per-status icons, and damage-scaled number/shake effects."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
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

        # The action panel has a direct way to view the charged basic attack at any time.
        assert page.locator(".charge-preview-btn").count() == 1
        assert "查看蓄力普攻" in page.locator(".charge-preview-btn").inner_text()
        expected = page.evaluate(
            """() => { const cls = window.HeroesData.byId['red_knight'];
                return { attack: cls.attack.name, charge: cls.charge.name, desc: cls.charge.desc }; }"""
        )
        page.locator(".charge-preview-btn").click()
        page.wait_for_selector(".charge-preview-sheet")
        sheet = page.locator(".charge-preview-sheet")
        text = sheet.inner_text()
        assert expected["charge"] in text and expected["desc"] in text and expected["attack"] in text, text
        assert "普通攻击" in text and "蓄力普攻" in text and "先蓄力一回合" in text, text
        page.screenshot(path=str(OUT / "charge-preview.png"))
        page.locator("#modal-root .modal-close").click()
        page.wait_for_timeout(120)

        # Every status chip shows its own dedicated icon.
        page.evaluate(
            """() => { const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state, u = s.units[0];
                const ctx = { actor: u, rng: d.UI.rng };
                E.addStatus(s, u, { type: 'atkUp', pct: 1/6 }, 2, ctx);
                E.addStatus(s, u, { type: 'mitigation', pct: 1/3 }, 2, ctx);
                E.addStatus(s, u, { type: 'reflect', hits: 1, profile: [1, 2] }, 2, ctx);
                E.addStatus(s, u, { type: 'stun' }, 1, { actor: s.units[3], rng: d.UI.rng });
                d.renderBattle(); }"""
        )
        page.wait_for_timeout(160)
        chips = page.locator('.player-units .unit-card[data-unit-id="u0_0"] .status-chip')
        assert chips.count() == 4, chips.all_inner_texts()
        assert page.locator('.player-units .unit-card[data-unit-id="u0_0"] .status-chip .status-chip-icon svg').count() == 4
        icon_markups = chips.evaluate_all("(nodes) => nodes.map(n => n.querySelector('.status-chip-icon').innerHTML)")
        assert len(set(icon_markups)) == 4, icon_markups
        assert page.locator(".player-units .status-chip.control .status-chip-icon svg").count() == 1
        assert page.locator(".player-units .status-chip.buff .status-chip-icon svg").count() == 3
        page.screenshot(path=str(OUT / "status-icons.png"))

        # Synthetic hit events isolate the visual layer: 1–5 scale up, and 5+ clamps to the level-5 maximum.
        records = {}
        for amount in [1, 2, 3, 4, 5, 7]:
            page.evaluate(
                """(amount) => { const d = window.__ABH_DEBUG__;
                    document.querySelectorAll('.fx-hit, .float-number').forEach(n => n.remove());
                    document.querySelectorAll('.is-hit').forEach(el => el.classList.remove('is-hit'));
                    d.renderBattle();
                    d.spawnFx([
                        { type: 'roll', rollKind: 'attack', actorId: 'u0_0', targetId: 'u1_0', secondStage: false,
                          label: '测试命中', dice: [1], hits: 1, base: amount, bonus: 0, damage: amount },
                        { type: 'damage', targetId: 'u1_0', amount, sourceId: 'u0_0' }
                    ]);
                }""",
                amount,
            )
            page.wait_for_selector(f'.fx-hit[data-hit-level="{min(amount, 5)}"]', state="attached", timeout=3000)
            page.wait_for_timeout(40)
            record = page.evaluate(
                """() => { const target = document.querySelector('.unit-card[data-unit-id="u1_0"]');
                    const fx = [...document.querySelectorAll('.fx-hit')].at(-1);
                    const float = [...document.querySelectorAll('.float-number')].at(-1);
                    return {
                        targetLevel: target && target.dataset.hitLevel,
                        targetClass: target && target.className,
                        fxLevel: fx && fx.dataset.hitLevel,
                        dmgLevel: float && float.dataset.dmgLevel,
                        floatClass: float && float.className,
                        fontSize: float ? parseFloat(getComputedStyle(float).fontSize) : 0,
                        animName: target ? getComputedStyle(target).animationName : '',
                        animDuration: target ? parseFloat(getComputedStyle(target).animationDuration) : 0,
                        fxStarWidth: fx ? Number(fx.querySelector('.fx-hit-core .ui-icon').getAttribute('width')) : 0
                    }; }"""
            )
            records[amount] = record
            assert str(min(amount, 5)) == record["targetLevel"] == record["fxLevel"] == record["dmgLevel"], (amount, record)
            assert record["animName"] == "cardHit" and "is-hit" in record["targetClass"], (amount, record)
            if amount == 5:
                page.screenshot(path=str(OUT / "damage-scale.png"))
        for amount in range(1, 5):
            assert records[amount]["fontSize"] < records[amount + 1]["fontSize"], records
            assert records[amount]["animDuration"] < records[amount + 1]["animDuration"], records
            assert records[amount]["fxStarWidth"] < records[amount + 1]["fxStarWidth"], records
            assert records[amount + 1]["fontSize"] - records[amount]["fontSize"] >= 8.5, records
            assert records[amount + 1]["animDuration"] - records[amount]["animDuration"] >= 0.05, records
            assert records[amount + 1]["fxStarWidth"] - records[amount]["fxStarWidth"] >= 5, records
        assert records[5]["fontSize"] - records[1]["fontSize"] >= 34, records
        assert records[5]["animDuration"] - records[1]["animDuration"] >= 0.21, records
        assert records[5]["fxStarWidth"] - records[1]["fxStarWidth"] >= 20, records
        assert records[5]["fontSize"] == records[7]["fontSize"]
        assert records[5]["animDuration"] == records[7]["animDuration"]
        assert records[5]["fxStarWidth"] == records[7]["fxStarWidth"]
        assert "crit" in records[5]["floatClass"] and "crit" in records[7]["floatClass"]
        assert "dmg-tier-5" in records[5]["floatClass"] and "dmg-tier-5" in records[7]["floatClass"]

        print("charge preview + per-status icons + damage-scaled number/shake (cap at 5): OK")
        print("font sizes:", {k: v["fontSize"] for k, v in records.items()})
        print("shake durations:", {k: v["animDuration"] for k, v in records.items()})
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
