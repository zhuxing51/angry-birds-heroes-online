"""Browser regression: phone landscape battle fits all six birds without horizontal or page scrolling."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/")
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
            if label == "landscape-battle":
                # The two chili choices (character ultimate + class rage) must both be visible side by side.
                page.evaluate("window.__ABH_DEBUG__.UI.state.rage[0] = 30; window.__ABH_DEBUG__.renderBattle();")
                page.locator(".action-btn.action-ult").click()
                page.wait_for_selector(".ult-option.class-rage")
                options = page.evaluate(
                    """() => [...document.querySelectorAll('.ult-option')].map(el => {
                        const r = el.getBoundingClientRect();
                        return {text: el.innerText, left:r.left, top:r.top, right:r.right, bottom:r.bottom};
                    })"""
                )
                assert len(options) == 2 and all(o["left"] >= -1 and o["right"] <= width + 1 and o["top"] >= -1 and o["bottom"] <= height + 1 for o in options), options
                assert "角色大招" in options[0]["text"] and "职业怒气技" in options[1]["text"], options
                page.screenshot(path=str(OUT / "landscape-ultimate-choice.png"))
                page.keyboard.press("Escape")
                page.wait_for_function("() => document.querySelector('#ult-modal').hidden")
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

        # Portrait: the tip / button. When an in-app browser refuses real orientation lock,
        # the fallback must rotate the battle page in-page and give a way back.
        portrait_ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", is_mobile=True, has_touch=True)
        portrait = portrait_ctx.new_page()
        portrait.on("pageerror", lambda e: errors.append(f"portrait pageerror: {e}"))
        portrait.goto(URL, wait_until="networkidle")
        start_hotseat(portrait)
        assert portrait.locator("#landscape-tip").is_visible()
        assert "三只鸟同屏" in portrait.locator("#landscape-tip").inner_text()
        assert portrait.locator("#btn-landscape").is_enabled()
        assert portrait.evaluate("document.documentElement.scrollWidth <= innerWidth")
        portrait.screenshot(path=str(OUT / "portrait-landscape-tip.png"))
        portrait.locator("#btn-landscape").click()
        portrait.wait_for_timeout(800)
        assert any("横屏" in text for text in portrait.locator(".toast").all_inner_texts())
        forced = portrait.evaluate("document.documentElement.classList.contains('force-landscape')")
        if forced:
            assert "matrix(0, 1, -1, 0" in portrait.evaluate("getComputedStyle(document.body).transform")
            assert portrait.locator("#btn-exit-force-landscape").is_visible()
            assert not portrait.locator("#landscape-tip").is_visible()
            forced_metrics = portrait.evaluate(
                """() => {
                    const vw = innerWidth;
                    const logical = (r) => ({ left: r.top, top: vw - r.right, right: r.bottom, bottom: vw - r.left });
                    const cards = [...document.querySelectorAll('.unit-card')].map(el => logical(el.getBoundingClientRect()));
                    const buttons = [...document.querySelectorAll('.action-btn')].map(el => logical(el.getBoundingClientRect()));
                    const box = logical(document.querySelector('.action-panel').getBoundingClientRect());
                    const screen = logical(document.querySelector('#screen-battle').getBoundingClientRect());
                    return {
                        logicalViewport: [innerHeight, vw],
                        cards, buttons, box, screen,
                        rows: [...document.querySelectorAll('.unit-row')].map(el => [el.clientWidth, el.scrollWidth])
                    };
                }"""
            )
            lw, lh = forced_metrics["logicalViewport"]
            assert (lw, lh) == (844, 390), forced_metrics
            assert forced_metrics["screen"]["left"] <= 1 and forced_metrics["screen"]["right"] >= 843, forced_metrics["screen"]
            for r in forced_metrics["cards"] + forced_metrics["buttons"] + [forced_metrics["box"]]:
                assert r["left"] >= -1 and r["right"] <= lw + 1 and r["top"] >= -1 and r["bottom"] <= lh + 1, forced_metrics
            assert all(client == scroll for client, scroll in forced_metrics["rows"]), forced_metrics
            # Touches/clicks still map through the rotated CSS transform; test a real attack and its floating number.
            portrait.locator('#player-units .unit-card[data-unit-id="u0_0"]').click()
            portrait.wait_for_timeout(100)
            assert portrait.evaluate("window.__ABH_DEBUG__.UI.selectedUnitId") == "u0_0"
            # The same two-choice modal is aligned after rotation: both options must be visible within 844×390 logical space.
            portrait.evaluate("window.__ABH_DEBUG__.UI.state.rage[0] = 30; window.__ABH_DEBUG__.renderBattle();")
            portrait.locator(".action-btn.action-ult").click()
            portrait.wait_for_selector(".ult-option.class-rage")
            forced_options = portrait.evaluate(
                """() => { const vw = innerWidth; const logical = (r) => ({left:r.top, top:vw-r.right, right:r.bottom, bottom:vw-r.left});
                    return [...document.querySelectorAll('.ult-option')].map(el => ({text:el.innerText, ...logical(el.getBoundingClientRect())})); }"""
            )
            assert len(forced_options) == 2 and all(o["left"] >= -1 and o["right"] <= 844 and o["top"] >= -1 and o["bottom"] <= 390 for o in forced_options), forced_options
            assert "角色大招" in forced_options[0]["text"] and "职业怒气技" in forced_options[1]["text"], forced_options
            portrait.keyboard.press("Escape")
            portrait.wait_for_function("() => document.querySelector('#ult-modal').hidden")
            portrait.evaluate("window.__ABH_DEBUG__.UI.state.rage[0] = 0; window.__ABH_DEBUG__.renderBattle();")
            portrait.locator(".action-btn.action-attack").click()
            portrait.wait_for_selector(".targeting-box")
            portrait.locator(".unit-card.is-targetable").first.click()
            portrait.wait_for_function("() => !window.__ABH_DEBUG__.UI.pending")
            portrait.wait_for_timeout(120)
            assert portrait.locator(".float-number").count() >= 1
            assert portrait.locator("#fx-layer .float-number").first.evaluate("e => { const r=e.getBoundingClientRect(); return r.right>0 && r.left<innerWidth && r.bottom>0 && r.top<innerHeight; }")
            # Exit button restores the portrait page without reloading.
            portrait.locator("#btn-exit-force-landscape").click()
            portrait.wait_for_function("() => !document.documentElement.classList.contains('force-landscape')")
            assert portrait.locator("#landscape-tip").is_visible()
            assert portrait.evaluate("getComputedStyle(document.body).transform") == "none"
        portrait_ctx.close()

        assert not errors, errors[:10]
        print("phone landscape 844x390 / 700x360 / 932x430: all 6 birds fully visible, no row/page horizontal scroll, action + targeting fit")
        print("home/draft remain scrollable in landscape; portrait tip + fallback force-rotation + exit + click/FX coordinates OK; console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
