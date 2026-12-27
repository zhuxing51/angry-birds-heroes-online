"""Browser regression: phone landscape battle fits all six birds without horizontal or page scrolling."""
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = "http://127.0.0.1:8765/"
TEAMS = [
    [
        {"birdId": "red", "classId": "red_knight"},
        {"birdId": "yellow", "classId": "yellow_illusionist"},
        {"birdId": "white", "classId": "white_priest"},
    ],
    [
        {"birdId": "black", "classId": "black_pirate"},
        {"birdId": "yellow", "classId": "yellow_thunder"},
        {"birdId": "blue", "classId": "blue_spy"},
    ],
]


def start_hotseat(page):
    page.evaluate(
        """(teams) => {
            const d = window.__ABH_DEBUG__;
            d.startMode('hotseat'); d.UI.draft.teams = teams; d.startBattle();
            const s = d.UI.state;
            s.turn = 3; s.activeSide = 0; s.actionsThisTurn = 0;
            s.units.forEach(u => { u.acted = false; });
            d.UI.selectedUnitId = s.units[0].id; d.UI.rng = () => 0;
            d.renderBattle();
        }""",
        TEAMS,
    )
    page.wait_for_timeout(3220)


def landscape_metrics(page):
    return page.evaluate(
        """() => {
            const rect = (el) => { const r = el.getBoundingClientRect(); return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
            const cards = [...document.querySelectorAll('.unit-card')].map(el => ({ rect: rect(el), text: el.innerText }));
            const rows = [...document.querySelectorAll('.unit-row')].map(el => ({clientWidth:el.clientWidth, scrollWidth:el.scrollWidth}));
            return {
                innerWidth, innerHeight,
                documentWidth: document.documentElement.scrollWidth,
                documentHeight: document.documentElement.scrollHeight,
                cardCount: cards.length,
                cards,
                rows,
                headerDisplay: getComputedStyle(document.querySelector('.site-header')).display,
                logDisplay: getComputedStyle(document.querySelector('.log-panel')).display,
                actionRect: rect(document.querySelector('.action-panel')),
                actionButtons: [...document.querySelectorAll('.action-btn')].map(e => ({rect:rect(e),text:e.innerText,disabled:e.disabled})),
                side: rect(document.querySelector('.battle-side')),
                sideScroll: [document.querySelector('.battle-side').clientHeight, document.querySelector('.battle-side').scrollHeight]
            };
        }"""
    )


def assert_full_landscape(page, label):
    m = landscape_metrics(page)
    assert m["documentWidth"] <= m["innerWidth"] and m["documentHeight"] <= m["innerHeight"] + 1, (label, m)
    assert m["cardCount"] == 6, (label, m["cardCount"])
    assert m["headerDisplay"] == "none", (label, m["headerDisplay"])
    assert m["logDisplay"] == "none", (label, m["logDisplay"])
    for card in m["cards"]:
        r = card["rect"]
        assert r["width"] > 80 and r["height"] >= 80, (label, r)
        assert r["left"] >= -1 and r["right"] <= m["innerWidth"] + 1, (label, r)
        assert r["top"] >= -1 and r["bottom"] <= m["innerHeight"] + 1, (label, r)
    for row in m["rows"]:
        assert row["scrollWidth"] <= row["clientWidth"] + 1, (label, row)
    assert m["actionRect"]["right"] <= m["innerWidth"] + 1 and m["actionRect"]["bottom"] <= m["innerHeight"] + 1, (label, m["actionRect"])
    assert len(m["actionButtons"]) == 4 and all(b["rect"]["bottom"] <= m["innerHeight"] + 1 for b in m["actionButtons"]), (label, m["actionButtons"])
    return m


def main() -> None:
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])

        # Home and draft must stay scrollable when the phone is held sideways. Only the battle locks the viewport.
        home_ctx = browser.new_context(viewport={"width": 844, "height": 390}, locale="zh-CN", is_mobile=True, has_touch=True)
        home = home_ctx.new_page()
        home.on("pageerror", lambda e: errors.append(f"home pageerror: {e}"))
        home.goto(URL, wait_until="networkidle")
        assert home.evaluate("document.documentElement.scrollHeight > innerHeight")
        assert home.evaluate("getComputedStyle(document.body).overflowY") != "hidden"
        home.locator("#btn-start-hotseat").click()
        home.wait_for_selector("#screen-draft.is-active")
        assert home.evaluate("document.documentElement.scrollHeight > innerHeight")
        assert home.locator(".draft-card").count() == 5
        home_ctx.close()

        for label, width, height in [("landscape-battle", 844, 390), ("landscape-small", 700, 360), ("landscape-larger", 932, 430)]:
            context = browser.new_context(viewport={"width": width, "height": height}, locale="zh-CN", is_mobile=True, has_touch=True)
            page = context.new_page()
            page.on("pageerror", lambda e, label=label: errors.append(f"{label} pageerror: {e}"))
            page.on("console", lambda msg, label=label: errors.append(f"{label} console.{msg.type}: {msg.text}") if msg.type == "error" else None)
            page.goto(URL, wait_until="networkidle")
            start_hotseat(page)
            m = assert_full_landscape(page, label)
            assert m["sideScroll"][1] <= m["sideScroll"][0] + 1, (label, m["sideScroll"])
            if label == "landscape-battle":
                page.screenshot(path=str(OUT / "landscape-battle.png"))
                # Enter targeting state: all cards must remain fully visible, and the action box must fit too.
                page.locator(".action-btn.action-attack").click()
                page.wait_for_selector(".targeting-box")
                target_metrics = page.evaluate(
                    """() => {
                        const cards = [...document.querySelectorAll('.unit-card')];
                        const box = document.querySelector('.targeting-box').getBoundingClientRect();
                        const panel = document.querySelector('.battle-side');
                        return {cards: cards.map(c => { const r=c.getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom]; }),
                            box: [box.top, box.bottom, box.right],
                            scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
                            side: [panel.clientHeight, panel.scrollHeight],
                            pending: !!window.__ABH_DEBUG__.UI.pending};
                    }"""
                )
                assert target_metrics["pending"]
                assert target_metrics["box"][1] <= height, target_metrics
                assert target_metrics["scroll"][0] <= width and target_metrics["scroll"][1] <= height + 1, target_metrics
                for left, top, right, bottom in target_metrics["cards"]:
                    assert left >= -1 and right <= width + 1 and top >= -1 and bottom <= height + 1, target_metrics
                page.screenshot(path=str(OUT / "landscape-targeting.png"))
                # Complete a real attack using a visible target, not a hidden DOM click.
                page.locator(".unit-card.is-targetable").first.click()
                page.wait_for_function("() => !window.__ABH_DEBUG__.UI.pending")
                assert page.locator(".targeting-box").count() == 0
                assert page.evaluate("window.__ABH_DEBUG__.UI.state.log.length > 1")
                assert page.locator("#btn-end-turn").is_visible()
            context.close()

        # Portrait: a gentle tip plus a fullscreen/rotate button; both are hidden once the phone is landscape.
        portrait_ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", is_mobile=True, has_touch=True)
        portrait = portrait_ctx.new_page()
        portrait.on("pageerror", lambda e: errors.append(f"portrait pageerror: {e}"))
        portrait.goto(URL, wait_until="networkidle")
        start_hotseat(portrait)
        assert portrait.locator("#landscape-tip").is_visible()
        assert "三只鸟同屏" in portrait.locator("#landscape-tip").inner_text()
        assert portrait.locator("#btn-landscape").is_enabled()
        assert portrait.evaluate("document.documentElement.scrollWidth <= innerWidth")
        portrait.locator("#btn-landscape").click()
        portrait.wait_for_timeout(500)
        assert any("横屏" in text for text in portrait.locator(".toast").all_inner_texts())
        portrait.screenshot(path=str(OUT / "portrait-landscape-tip.png"))
        portrait_ctx.close()

        assert not errors, errors[:10]
        print("phone landscape 844x390 / 700x360 / 932x430: all 6 birds fully visible, no row/page horizontal scroll, action + targeting fit")
        print("home/draft remain scrollable in landscape; portrait tip + rotate button OK; console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
