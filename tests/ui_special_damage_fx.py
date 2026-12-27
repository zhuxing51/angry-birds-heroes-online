"""Browser regression: counter / reflect / pursuit-hit damage use distinct FX instead of normal attack visuals."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "white", "classId": "white_priest"},
        {"birdId": "yellow", "classId": "yellow_raptor"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]
SPECIALS = [
    ("counter", "反击", "counter", "counter", 4),
    ("reflect", "反伤", "reflect", "reflect", 3),
    ("followUp", "追击", "followup", "follow-up", 2),
    ("pursuit", "追击", "followup", "pursuit", 5),
]


def clean(page):
    page.evaluate(
        """() => {
            const d = window.__ABH_DEBUG__;
            document.querySelectorAll('#fx-layer .fx-special, #fx-layer .fx-special-trail, #fx-layer .fx-hit, #fx-layer .fx-attack, #fx-layer .float-number').forEach(n => n.remove());
            document.querySelectorAll('.is-hit').forEach(el => el.classList.remove('is-hit'));
            d.renderBattle();
        }"""
    )
    page.wait_for_timeout(90)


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
                d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(180)

        # Baseline: ordinary attack damage still uses the normal hit star-ring and .dmg number.
        clean(page)
        page.evaluate(
            """() => window.__ABH_DEBUG__.spawnFx([
                { type: 'damage', targetId: 'u1_0', sourceId: 'u0_0', amount: 3, kind: 'attack' }
            ])"""
        )
        page.wait_for_selector(".fx-hit", state="attached", timeout=2000)
        baseline = page.evaluate(
            """() => ({
                hit: document.querySelectorAll('.fx-hit').length,
                normalNumber: [...document.querySelectorAll('.float-number.dmg')].map(n => n.textContent),
                special: document.querySelectorAll('.fx-special').length
            })"""
        )
        assert baseline["hit"] == 1 and baseline["normalNumber"] == ["-3"] and baseline["special"] == 0, baseline

        for kind, label, theme, screenshot_name, amount in SPECIALS:
            clean(page)
            page.evaluate(
                """({ kind, amount }) => window.__ABH_DEBUG__.spawnFx([
                    { type: 'damage', targetId: 'u1_0', sourceId: 'u0_0', amount, kind }
                ])""",
                {"kind": kind, "amount": amount},
            )
            page.wait_for_selector(f'.fx-special[data-special-kind="{kind}"]', state="attached", timeout=2000)
            page.wait_for_timeout(300)
            record = page.evaluate(
                """(kind) => {
                    const node = document.querySelector(`.fx-special[data-special-kind="${kind}"]`);
                    return {
                        exists: !!node,
                        cls: node && node.className,
                        theme: node && node.dataset.specialTheme,
                        badge: node && node.querySelector('.fx-special-badge')?.textContent,
                        iconPaths: node ? node.querySelectorAll('.fx-special-icon .ui-icon').length : 0,
                        ring: node ? !!node.querySelector('.fx-special-ring') : false,
                        trail: document.querySelectorAll(`.fx-special-trail[data-special-kind="${kind}"]`).length,
                        specialNumber: [...document.querySelectorAll('.float-number.special-dmg')].map(n => ({ text:n.textContent, cls:n.className, kind:n.dataset.specialKind, level:n.dataset.dmgLevel })),
                        normalNumbers: [...document.querySelectorAll('.float-number.dmg, .float-number.crit')].map(n => n.textContent),
                        newNormalHits: [...document.querySelectorAll('.fx-hit')].length
                    };
                }""",
                kind,
            )
            assert record["exists"] and f"fx-special-{theme}" in record["cls"], record
            assert record["theme"] == theme and record["badge"] == label and record["iconPaths"] == 1 and record["ring"], record
            assert record["trail"] == 1, record
            assert record["normalNumbers"] == [] and record["newNormalHits"] == 0, record
            assert len(record["specialNumber"]) == 1, record
            number = record["specialNumber"][0]
            assert number["text"] == f"-{amount}" and number["kind"] == kind and f"special-{theme}" in number["cls"], number
            page.screenshot(path=str(OUT / f"fx-{screenshot_name}.png"))

        # reflectExtra (the lightning after-reflect follow-up) reuses the reflect family, not normal hit effects.
        clean(page)
        page.evaluate(
            """() => window.__ABH_DEBUG__.spawnFx([
                { type: 'damage', targetId: 'u1_0', sourceId: 'u0_0', amount: 1, kind: 'reflectExtra' }
            ])"""
        )
        page.wait_for_selector('.fx-special[data-special-kind="reflectExtra"]', state="attached", timeout=2000)
        assert page.locator('.fx-special[data-special-kind="reflectExtra"].fx-special-reflect .fx-special-badge').inner_text() == "反伤"
        assert page.locator(".fx-hit").count() == 0

        print("special damage FX: counter / reflect / followUp / pursuit + reflectExtra: OK")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
