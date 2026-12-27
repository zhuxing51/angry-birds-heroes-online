"""Browser regression: every one of the 30 class rage skills gets its own themed ultimate FX banner and motif."""
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw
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
                d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
                const s = d.UI.state;
                s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
                s.units.forEach(u => { u.acted = false; });
                d.UI.selectedUnitId = s.units[0].id;
                d.renderBattle();
            }""",
            TEAMS,
        )
        page.wait_for_timeout(200)
        classes = page.evaluate(
            "Object.keys(window.ClassRageFx.META).map(id => { const c = window.HeroesData.byId[id]; return { id, className:c.name, birdId:c.birdId, color:c.color, rage:c.rage.name, subtitle:window.ClassRageFx.META[id].subtitle }; })"
        )
        assert len(classes) == 30, len(classes)
        assert set(classes[0]) == {"id", "className", "birdId", "color", "rage", "subtitle"}
        assert page.evaluate("window.ClassRageFx.ORDER.length") == 30

        targets = ["u0_1", "u0_2", "u1_0", "u1_1", "u1_2", "flag_1"]
        seen_themes = set()
        seen_motifs = set()
        shots = []
        with tempfile.TemporaryDirectory(prefix="rage-fx-") as temp:
            temp_dir = Path(temp)
            for index, cls in enumerate(classes):
                event = {
                    "type": "classRageUltimate", "classId": cls["id"], "name": cls["rage"],
                    "className": cls["className"], "birdId": cls["birdId"], "color": cls["color"],
                    "unitId": "u0_0", "actorId": "u0_0", "side": 0, "targets": targets,
                }
                page.evaluate("(event) => window.__ABH_DEBUG__.spawnFx([event])", event)
                page.wait_for_selector(f'.fx-rage-ultimate.fx-rage-{cls["id"]}[data-class-rage="{cls["id"]}"]', state="attached", timeout=2000)
                page.wait_for_timeout(820)
                record = page.evaluate(
                    """(id) => {
                        const root = document.querySelector(`.fx-rage-ultimate.fx-rage-${id}`);
                        const motif = root && root.querySelector(`[data-rage-motif="${id}"]`);
                        return {
                            rootClass: root && root.className,
                            name: root && root.dataset.classRageName,
                            theme: root && root.dataset.rageTheme,
                            banner: root && root.querySelector('.fx-rage-banner strong')?.textContent,
                            small: root && root.querySelector('.fx-rage-banner small')?.textContent,
                            subtitle: root && root.querySelector('.fx-rage-subtitle')?.textContent,
                            motifChildren: motif ? [...motif.children].filter(n => !['STYLE','SCRIPT'].includes(n.tagName)).length : 0,
                            hasIcon: motif ? motif.querySelectorAll('.ui-icon').length : 0,
                            motifText: motif ? motif.textContent.trim().length : 0,
                            birdClass: root && [...root.classList].filter(x => /^fx-ultimate-(red|yellow|white|black|blue)$/.test(x)),
                            duplicateBanners: document.querySelectorAll('.fx-rage-banner').length,
                            renderedOpacity: root ? Number(getComputedStyle(root.querySelector('.fx-rage-banner')).opacity) : 0
                        };
                    }""",
                    cls["id"],
                )
                assert record["rootClass"] and f"fx-rage-{cls['id']}" in record["rootClass"], record
                assert record["name"] == cls["rage"] and record["banner"] == cls["rage"], record
                assert cls["className"] in record["small"] and "职业怒气技" in record["small"], record
                assert record["theme"] == cls["subtitle"] == record["subtitle"], record
                assert record["motifChildren"] >= 2 and record["hasIcon"] >= 1, record
                assert record["birdClass"] == [], "职业怒气技不复用基础鸟大招类型特效"
                assert record["duplicateBanners"] == 1, record
                assert record["renderedOpacity"] > 0.4, record
                seen_themes.add(record["theme"])
                seen_motifs.add(cls["id"])
                shot = temp_dir / f"{index:02d}.png"
                page.screenshot(path=str(shot))
                shots.append((shot, cls))
                # Remove only this rage overlay so the next class is isolated; leave normal battle intact.
                page.evaluate("document.querySelectorAll('.fx-rage-ultimate').forEach(n => n.remove())")
                page.wait_for_timeout(40)

            assert len(seen_themes) == 30 and len(seen_motifs) == 30
            # Compose a 5 × 6 contact sheet of all 30 live screenshots (kept as a curated preview).
            thumb_w, thumb_h, cols, rows = 480, 300, 5, 6
            sheet = Image.new("RGB", (thumb_w * cols, thumb_h * rows), (16, 22, 17))
            for index, (shot, _cls) in enumerate(shots):
                image = Image.open(shot).convert("RGB").resize((thumb_w, thumb_h), Image.LANCZOS)
                x = (index % cols) * thumb_w
                y = (index // cols) * thumb_h
                sheet.paste(image, (x, y))
                ImageDraw.Draw(sheet).rectangle([x, y, x + thumb_w - 1, y + thumb_h - 1], outline=(54, 80, 61), width=2)
            sheet.save(OUT / "class-rage-fx-sheet.png", optimize=True)

        # Normal battle FX must not accidentally show a class-rage banner.
        page.evaluate(
            """() => window.__ABH_DEBUG__.spawnFx([
                { type: 'damage', targetId: 'u1_0', sourceId: 'u0_0', amount: 2, kind: 'attack' }
            ])"""
        )
        page.wait_for_timeout(120)
        assert page.locator(".fx-rage-ultimate").count() == 0, "普通攻击伤害不应误触发三十职业怒气技横幅"
        assert page.locator(".fx-rage-banner").count() == 0

        print("30 class rage FX: unique subtitle + motif DOM per class; contact sheet saved")
        print("console errors:", len(errors))
        assert not errors, errors[:5]
        browser.close()


if __name__ == "__main__":
    main()
