"""Browser regression: each of the five bird ultimates gets its own distinct visual effect."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"

BIRDS = [
    ("red", "red_knight", "英雄突击", 600),
    ("yellow", "yellow_thunder", "迅雷打击", 430),
    ("white", "white_priest", "白公主的解药", 420),
    ("black", "black_pirate", "爆炸", 320),
    ("blue", "blue_liar", "蛋蛋惊喜", 620),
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
        for bird_id, class_id, ult_name, wait_ms in BIRDS:
            page.evaluate(
                """([birdId, classId]) => {
                    const d = window.__ABH_DEBUG__;
                    const teams = [
                        [{ birdId, classId }, { birdId: 'red', classId: 'red_knight' }, { birdId: 'white', classId: 'white_priest' }],
                        [{ birdId: 'black', classId: 'black_pirate' }, { birdId: 'yellow', classId: 'yellow_thunder' }, { birdId: 'blue', classId: 'blue_spy' }]
                    ];
                    d.goHome(); d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
                    const s = d.UI.state;
                    s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                    s.units.forEach(u => { u.acted = false; });
                    s.rage[0] = 30;
                    d.UI.selectedUnitId = s.units[0].id;
                    d.renderBattle();
                }""",
                [bird_id, class_id],
            )
            page.wait_for_timeout(120)
            result = page.evaluate(
                """() => {
                    document.querySelectorAll('.fx-ultimate').forEach(n => n.remove());
                    const d = window.__ABH_DEBUG__, E = window.HeroesEngine, s = d.UI.state, u = s.units[0];
                    const spec = window.HeroesData.birdsById[u.birdId].ultimate;
                    const targets = [];
                    for (let guard = 0; guard < 20; guard += 1) {
                        const prompt = E.getTargetPrompt(s, u, spec, 'ultimate-bird', targets);
                        if (prompt.done) break;
                        const pick = prompt.validTargets[0];
                        if (!pick) break;
                        targets.push(pick.id);
                    }
                    E.performAction(s, { kind: 'ultimate-bird', unitId: u.id, targets }, d.UI.rng);
                    const events = s.events.slice();
                    d.renderBattle();
                    d.spawnFx(events);
                    // Force the newly added FX layer to lay out so its CSS animations start immediately in headless tests.
                    document.querySelector('.fx-ultimate')?.getBoundingClientRect();
                    return { events: events.map(e => e.type), targets };
                }"""
            )
            assert "birdUltimate" in result["events"], result
            page.wait_for_timeout(120)
            page.evaluate("getComputedStyle(document.querySelector('.fx-ult-banner')).opacity")
            page.wait_for_timeout(wait_ms)
            assert page.evaluate("parseFloat(getComputedStyle(document.querySelector('.fx-ult-banner')).opacity)") > 0.5, bird_id
            info = page.evaluate(
                """() => {
                    const node = document.querySelector('.fx-ultimate');
                    if (!node) return { missing: true };
                    const count = (selector) => node.querySelectorAll(selector).length;
                    return {
                        bird: node.dataset.ultimateBird,
                        name: node.dataset.ultimateName,
                        bannerName: node.querySelector('.fx-ult-copy strong')?.textContent || '',
                        portrait: count('.fx-ult-portrait .bird-svg'),
                        classes: node.className,
                        redSlash: count('.fx-ult-red-slash'), redImpact: count('.fx-ult-red-impact'), redSparks: count('.fx-ult-red-sparks i'),
                        yellowBolts: count('.fx-ult-yellow-bolt'), yellowStreaks: count('.fx-ult-yellow-streaks i'),
                        whiteBlessings: count('.fx-ult-white-blessing'), whiteHalos: count('.fx-ult-white-halo'), whiteRings: count('.fx-ult-white-rings i'),
                        blackMushroom: count('.fx-ult-black-mushroom'), blackShocks: count('.fx-ult-black-shock'), blackSmokes: count('.fx-ult-black-smoke'),
                        blueOrbs: count('.fx-ult-blue-orb'), blueArcs: count('.fx-ult-blue-arcs i'),
                        blueEffects: [...node.querySelectorAll('.fx-ult-blue-orb')].map(n => n.dataset.ultEffect),
                        blueIconMarkup: [...node.querySelectorAll('.fx-ult-blue-orb')].map(n => n.innerHTML),
                        allSpecial: node.querySelectorAll('[class*="fx-ult-red"],[class*="fx-ult-yellow"],[class*="fx-ult-white"],[class*="fx-ult-black"],[class*="fx-ult-blue"]').length
                    };
                }"""
            )
            assert not info.get("missing"), (bird_id, info)
            assert info["bird"] == bird_id and info["name"] == ult_name and info["bannerName"] == ult_name, (bird_id, info)
            assert info["portrait"] == 1, (bird_id, info)
            if bird_id == "red":
                assert info["redSlash"] == 2 and info["redImpact"] == 1 and info["redSparks"] == 6, info
            elif bird_id == "yellow":
                assert info["yellowBolts"] >= 1 and info["yellowStreaks"] == 4, info
            elif bird_id == "white":
                assert info["whiteBlessings"] >= 1 and info["whiteHalos"] == 1 and info["whiteRings"] == 2, info
            elif bird_id == "black":
                assert info["blackMushroom"] == 1 and info["blackShocks"] == 2 and info["blackSmokes"] == 3, info
            else:
                assert info["blueOrbs"] == 3 and info["blueArcs"] == 3, info
                assert info["blueEffects"] == ["damage", "stun", "dispel"], info
                assert len(set(info["blueIconMarkup"])) == 3, info
            page.screenshot(path=str(OUT / f"ultimate-{bird_id}.png"))
            page.evaluate("document.querySelectorAll('.fx-ultimate').forEach(n => n.remove())")
        print("five bird ultimate special FX: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
