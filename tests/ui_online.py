"""Browser regression: real two-person MQTT online room, draft, alternating actions, end turn, reconnect, and result.

Set ABH_ONLINE_URL=https://<owner>.github.io/<repo>/ to run the same test against the public GitHub Pages site.
"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "preview"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
URL = os.environ.get("ABH_ONLINE_URL", "http://127.0.0.1:8765/")


def state_json(page):
    return page.evaluate("JSON.stringify(window.__ABH_DEBUG__.UI.state)")


def wait_state_match(host, guest, timeout=25000):
    guest.wait_for_function(
        "(expected) => { const s = window.__ABH_DEBUG__.UI.state; return !!s && JSON.stringify(s) === expected; }",
        arg=state_json(host),
        timeout=timeout,
    )


def basic_attack(page, unit_id=None, preferred_target=None):
    """Click an attack and complete every target step (some classes need 2–3 different targets)."""
    if unit_id is None:
        unit_id = page.locator("#player-units .unit-card.is-selectable").first.get_attribute("data-unit-id")
    page.locator(f'#player-units .unit-card[data-unit-id="{unit_id}"]').click()
    page.locator(".action-attack").click()
    page.wait_for_selector(".targeting-box")
    if preferred_target:
        target = page.locator(preferred_target)
        if target.count() and target.first.is_visible() and "is-targetable" in (target.first.get_attribute("class") or ""):
            target.first.click()
            page.wait_for_timeout(80)
    guard = 0
    while page.evaluate("!!window.__ABH_DEBUG__.UI.pending") and guard < 7:
        target = page.locator(".is-targetable").first
        if target.count() == 0:
            break
        target.click()
        page.wait_for_timeout(80)
        guard += 1
    assert not page.evaluate("!!window.__ABH_DEBUG__.UI.pending"), "攻击的每个目标步骤都应完成"
    return unit_id


def main() -> None:
    errors = []
    def is_problem_console(message):
        if message.type != "error":
            return False
        text = message.text
        # One of the redundant public relays can be down without affecting the room:
        # the browser logs its failed WebSocket handshake, while another relay carries the game.
        redundant_relays = ("test.mosquitto.org", "broker.hivemq.com", "mqtt.eclipseprojects.io", "broker-cn.emqx.io")
        if text.startswith("WebSocket connection to 'wss://") and any(host in text for host in redundant_relays):
            return False
        return True

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=EDGE, headless=True, args=["--no-sandbox"])
        host_ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="zh-CN")
        guest_ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="zh-CN", is_mobile=True)
        host = host_ctx.new_page()
        guest = guest_ctx.new_page()
        for name, page in (("host", host), ("guest", guest)):
            page.on("pageerror", lambda error, name=name: errors.append(f"{name} pageerror: {error}"))
            page.on(
                "console",
                lambda msg, name=name: errors.append(f"{name} console.{msg.type}: {msg.text}")
                if is_problem_console(msg)
                else None,
            )

        # Host opens the online lobby and creates a room.
        host.goto(URL, wait_until="networkidle")
        host.locator("#btn-start-online").click()
        host.wait_for_selector(".online-modal")
        modal_text = host.locator(".online-modal").inner_text()
        assert "创建房间" in modal_text and "公共 MQTT" in modal_text and "GitHub Pages" in modal_text, modal_text
        host.locator("[data-online-create]").click()
        host.wait_for_selector(".online-room-code")
        room = host.locator(".online-room-code").inner_text().strip()
        link = host.locator("#online-link-input").input_value()
        assert len(room) == 12 and f"?room={room}" in link, (room, link)
        host.wait_for_function("() => window.HeroesOnline.snapshot().status === 'online'", timeout=35000)
        assert "联机整备 · 房主" in host.locator("#draft-eyebrow").inner_text()
        assert "公共 MQTT" in host.locator("#online-panel").inner_text()
        host.screenshot(path=str(OUT / "online-room.png"))

        # Friend opens the invite link on a phone-sized browser; it auto-joins the same room and gets their own draft.
        guest.goto(link, wait_until="networkidle")
        guest.wait_for_selector(".draft-card", timeout=35000)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.mode") == "online"
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.role") == "guest"
        assert guest.locator(".online-room-code").inner_text().strip() == room
        assert guest.locator(".draft-card").count() == 5
        assert "挑战者" in guest.locator("#draft-eyebrow").inner_text()
        assert guest.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "手机联机整备页不应横向溢出"
        host.wait_for_function("() => !!window.__ABH_DEBUG__.UI.online.guestId", timeout=15000)

        # Both players choose three birds / classes from their own five dealt cards.
        for index in range(3):
            host.locator(".draft-card").nth(index).locator(".draft-class-btn").first.click()
            guest.locator(".draft-card").nth(index).locator(".draft-class-btn").first.click()
        assert host.locator("#btn-draft-confirm").is_enabled() and guest.locator("#btn-draft-confirm").is_enabled()
        host.locator("#btn-draft-confirm").click()
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.online.waiting === true")
        assert "等待挑战者" in host.locator("#draft-title").inner_text()
        assert host.locator(".draft-card").count() == 0
        guest.locator("#btn-draft-confirm").click()
        host.wait_for_selector("#screen-battle.is-active", timeout=25000)
        guest.wait_for_selector("#screen-battle.is-active", timeout=30000)
        wait_state_match(host, guest)
        assert host.evaluate("window.__ABH_DEBUG__.UI.online.role") == "host"
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.role") == "guest"
        assert host.evaluate("window.__ABH_DEBUG__.UI.state.activeSide") == 0
        # Guest sees own side at the bottom and opponent at the top (mobile perspective swap).
        assert guest.locator("#player-units .unit-card").first.get_attribute("data-unit-id") == "u1_0"
        assert guest.locator("#enemy-units .unit-card").first.get_attribute("data-unit-id") == "u0_0"
        assert room in guest.locator("#online-status").inner_text()
        assert "我方" in guest.locator("#hud-player").inner_text()
        assert "对手" in guest.locator("#hud-enemy").inner_text()
        guest.screenshot(path=str(OUT / "online-guest-mobile.png"))
        # Rotate the challenge phone: compact landscape shows all six birds and keeps the guest's bottom perspective.
        guest.set_viewport_size({"width": 844, "height": 390})
        guest.wait_for_timeout(280)
        landscape = guest.evaluate(
            """() => {
                const cards = [...document.querySelectorAll('.unit-card')].map(el => el.getBoundingClientRect());
                return {
                    cards: cards.length,
                    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
                    viewport: [innerWidth, innerHeight],
                    rows: [...document.querySelectorAll('.unit-row')].map(el => [el.clientWidth, el.scrollWidth]),
                    inside: cards.every(r => r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1),
                    bottomOwn: document.querySelector('#player-units .unit-card').dataset.unitId,
                    side: [document.querySelector('.battle-side').clientHeight, document.querySelector('.battle-side').scrollHeight],
                    actionBottom: document.querySelector('.action-panel').getBoundingClientRect().bottom,
                    tip: getComputedStyle(document.querySelector('#landscape-tip')).display
                };
            }"""
        )
        assert landscape["cards"] == 6 and landscape["inside"], landscape
        assert landscape["scroll"][0] <= landscape["viewport"][0] and landscape["scroll"][1] <= landscape["viewport"][1] + 1, landscape
        assert all(client == scroll for client, scroll in landscape["rows"]), landscape
        assert landscape["bottomOwn"] == "u1_0" and landscape["actionBottom"] <= 390, landscape
        assert landscape["side"][1] <= landscape["side"][0] + 1 and landscape["tip"] == "none", landscape
        guest.screenshot(path=str(OUT / "online-guest-landscape.png"))
        guest.set_viewport_size({"width": 390, "height": 844})
        guest.wait_for_timeout(250)

        # Host makes a real attack; the complete authoritative engine state arrives on the guest.
        basic_attack(host, "u0_0", '#enemy-units .unit-card[data-unit-id="u1_0"]')
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.state.activeSide === 1", timeout=20000)
        wait_state_match(host, guest)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.state.turn") == 2
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.busy") is False
        host.screenshot(path=str(OUT / "online-host.png"))

        # Refresh the phone tab at the invite URL: it auto-rejoins and the host resends the authoritative snapshot.
        guest.reload(wait_until="networkidle")
        guest.wait_for_selector("#screen-battle.is-active", timeout=35000)
        wait_state_match(host, guest)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.role") == "guest"
        assert host.evaluate("window.__ABH_DEBUG__.UI.online.guestId") == guest.evaluate("window.HeroesOnline.snapshot().selfId")
        assert guest.locator("#player-units .unit-card").first.get_attribute("data-unit-id") == "u1_0"

        # Guest acts from the bottom own units on mobile; its intent is validated and resolved by the host.
        before_guest = state_json(host)
        basic_attack(guest, "u1_0", '#enemy-units .unit-card[data-unit-id="u0_0"]')
        host.wait_for_function(
            "(before) => JSON.stringify(window.__ABH_DEBUG__.UI.state) !== before",
            arg=before_guest,
            timeout=20000,
        )
        wait_state_match(host, guest)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.busy") is False
        assert state_json(host) != before_guest, "房主应收到并结算挑战者的攻击"

        # After acting, the guest still owns this turn's remaining birds; its end-turn intent flows through the host.
        assert host.evaluate("window.__ABH_DEBUG__.UI.state.activeSide") == 1
        guest.locator("#btn-end-turn").click()
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.state.activeSide === 0", timeout=20000)
        wait_state_match(host, guest)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.busy") is False

        # Host end-turn is local-authoritative and syncs to the guest; guest end-turn then returns control to the host.
        host.locator("#btn-end-turn").click()
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.state.activeSide === 1", timeout=20000)
        wait_state_match(host, guest)
        assert guest.locator("#btn-end-turn").is_enabled()
        guest.locator("#btn-end-turn").click()
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.state.activeSide === 0", timeout=20000)
        wait_state_match(host, guest)
        assert guest.evaluate("window.__ABH_DEBUG__.UI.online.busy") is False

        # Force a near-dead enemy flag only on the host; the real winning attack must synchronize the result modal.
        host.evaluate(
            """() => {
                const d = window.__ABH_DEBUG__; d.UI.state.flags[1].hp = 1;
                d.UI.rng = () => 0.001; d.renderBattle();
            }"""
        )
        basic_attack(host, None, '#hud-enemy [data-target-id="flag_1"]')
        host.wait_for_selector("#result-modal:not([hidden])", timeout=20000)
        guest.wait_for_selector("#result-modal:not([hidden])", timeout=20000)
        assert host.locator("#result-title").inner_text() == "凯旋！"
        assert guest.locator("#result-title").inner_text() == "惜败"
        assert host.locator("[data-result-replay]").count() == 0
        assert guest.locator("[data-result-home]").count() == 1
        assert host.evaluate("window.__ABH_DEBUG__.UI.state.over && window.__ABH_DEBUG__.UI.state.winner === 0")
        host.screenshot(path=str(OUT / "online-result-host.png"))

        # Returning home disconnects the relay and removes the invite query from the address bar.
        host.locator("[data-result-home]").click()
        host.wait_for_function("() => window.__ABH_DEBUG__.UI.screen === 'home'")
        assert host.evaluate("window.__ABH_DEBUG__.UI.online === null")
        assert host.evaluate("window.HeroesOnline.snapshot().status === 'idle'")
        assert "room=" not in host.url
        assert not errors, errors[:10]
        print(f"online MQTT room {room}: host/guest draft, alternating real actions, end-turn intents, synced result, cleanup OK")
        print("mobile guest perspective swap + no horizontal overflow OK; console errors: 0")
        browser.close()


if __name__ == "__main__":
    main()
