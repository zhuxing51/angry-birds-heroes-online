/* 原创矢量插画、骰子与界面图标（无外部图片依赖） */
(function (root) {
  "use strict";

  const ICONS = {
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 6h8M8 10h6"/>',
    cards: '<rect x="4" y="5" width="12" height="16" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v12"/><path d="M8.5 15h4"/>',
    sound: '<path d="M11 5 6.5 9H2v6h4.5L11 19z"/><path d="M15 8.5a5 5 0 0 1 0 7M18 5.5a9 9 0 0 1 0 13"/>',
    "sound-off": '<path d="M11 5 6.5 9H2v6h4.5L11 19z"/><path d="m15.5 9 5 6M20.5 9l-5 6"/>',
    robot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M8 13h.01M16 13h.01M9 17h6M2 12v4M22 12v4"/><circle cx="12" cy="3" r="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    flame: '<path d="M12 22c4.2 0 7-3.1 7-7.2 0-3.7-2.6-5.8-4.1-9.8-2 2-2.6 4.1-1.9 6.8-.9-.8-1.6-1.8-2-3.2-2.8 2.8-5 5.1-5 7.8C6 19 9 22 12 22z"/><path d="M12 18.3c1.4 0 2.4-1 2.4-2.3 0-1.2-.8-2-1.6-3.1-1.3 1.3-2.7 2-2.7 3.4 0 1.2.8 2 1.9 2z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    sword: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="m6 18 3-3M2 22l2-2"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 15v2"/>',
    bolt: '<path d="M13 2 3 14h8l-1 8 11-13h-8z"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.1" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.1" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    flag: '<path d="M5 22V3"/><path d="M5 4c5-3 8 2 14 0v9c-6 2-9-3-14 0"/>',
    crown: '<path d="m3 8 4.2 3.2L12 4l4.8 7.2L21 8l-2 11H5L3 8Z"/><path d="M6 16h12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    bird: '<path d="M4 13a7 7 0 1 1 14 0c0 4-3 7-7 7s-7-3-7-7Z"/><path d="m18 11 4 2-4 2"/><circle cx="10" cy="12" r=".9" fill="currentColor" stroke="none"/><path d="M7 10.5 11 12"/>',
    feather: '<path d="M20 4C11 4 5 9 5 16c0 1 .2 2 .6 3L3 22"/><path d="M5 16c3-5 7-8 12-9M8 14h6M5 19h6"/>',
    sparkles: '<path d="m12 3 1.7 4.6L18 9.3l-4.3 1.7L12 16l-1.7-5L6 9.3l4.3-1.7L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 14l.7 1.8L8 16.5l-2.3.7L5 19l-.7-1.8L2 16.5l2.3-.7L5 14Z"/>',
    banner: '<path d="M5 3h14v18l-7-4-7 4z"/><path d="M9 8h6M9 12h6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    "atk-up": '<path d="m13 16-8-8V5h3l8 8M11 16l5-5M17 3v6M14 6l3-3 3 3"/>',
    "atk-down": '<path d="m13 14-8-8V3h3l8 8M11 14l4-4M17 3v6M14 6l3 3 3-3"/>',
    "atk-broken": '<path d="M13 17 4 8V4h4l8 8M16 5l-3 3M18 8l-2 2M7 16l4 4M14 19l6-6"/><path d="m9 6 3 3-2 3"/>',
    vuln: '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><path d="m12 6-2 4 3 2-2 4"/>',
    mitigation: '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><path d="m8.5 12 2.4 2.4 5-5.2"/>',
    dot: '<path d="M12 3c-3 4-6 7-6 11a6 6 0 0 0 12 0c0-4-3-7-6-11Z"/><path d="M12 10v4l2.5 1.5"/>',
    leech: '<path d="M10 3C7 7 4 10 4 14a6 6 0 0 0 12 0c0-4-3-7-6-11Z"/><path d="M17 9h5M19 6l3 3-3 3M17 16h5M19 13l3 3-3 3"/>',
    lifesteal: '<path d="M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.5C20 15 12 20 12 20Z"/><path d="M8 12h8M9 13v4M15 13v4"/>',
    stun: '<path d="M12 12c0-2 2-2 3-1s0 3-2 3-5-2-5-4 3-4 6-2"/><path d="m4 6 1.5 2M20 6l-1.5 2M12 3v2M5 15l1.8-.8M19 15l-1.8-.8"/>',
    freeze: '<path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 3 3-3M9 20l3-3 3 3"/><path d="m4 11 3 1-1 3M20 11l-3 1 1 3"/>',
    taunt: '<path d="M4 10v4h3l6 4V6l-6 4H4Z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12"/>',
    reflect: '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><path d="M15 9h-5a2 2 0 0 0 0 4h5M13 11l2 2-2 2"/>',
    counter: '<path d="m4 4 12 12M15 19l4-4M6 18l12-12M17 4l3 3"/>',
    regen: '<path d="M12 21s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.2-8 11-8 11Z"/><path d="M12 9v6M9 12h6"/>',
    "hit-heal": '<path d="M12 21s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.2-8 11-8 11Z"/><path d="m8 11 8 6M16 11l-8 6"/>',
    "follow-up": '<circle cx="11" cy="11" r="7"/><circle cx="11" cy="11" r="2.5"/><path d="M15 15l6 6M18 15h3v3"/>',
    spread: '<path d="M12 12 5 5M12 12l7-7M12 12v9M5 19l7-7 7 7"/><circle cx="12" cy="12" r="2"/>',
    "accuracy-down": '<circle cx="10" cy="10" r="6"/><path d="M10 2v4M10 14v4M2 10h4M14 10h4M17 16l4 4M21 16v4h-4"/>',
    "dodge-up": '<path d="M20 4C11 4 6 9 6 15c0 2 .6 3 1.5 4M7 16c3-5 7-8 12-9M9 14h6"/><path d="m4 20 3-1-1-3"/>',
    "debuff-immune": '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><circle cx="12" cy="12" r="3.5"/><path d="m9.5 9.5 5 5"/>',
    ward: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Z"/><circle cx="12" cy="11" r="2.7"/><path d="M7 20c2-3 8-3 10 0"/>',
    "frost-thorns": '<path d="M12 2v20M3 7l18 10M21 7 3 17M8 4l2 3M16 4l-2 3M8 20l2-3M16 20l-2-3"/>',
    sacrifice: '<path d="M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.5C20 15 12 20 12 20Z"/><path d="M8 15c-2 0-4 1-4 3h5M16 15c2 0 4 1 4 3h-5"/>',
    cover: '<path d="M3 12a9 9 0 0 1 18 0Z"/><path d="M12 12v7a2 2 0 0 0 4 0M12 3V2"/>',
    pursuit: '<path d="M4 19c4-1 7-3 9-6l4-1"/><path d="m14 8 4 4-4 4M7 6l3 3M4 9l3 3"/>',
    mirror: '<rect x="4" y="4" width="11" height="14" rx="2"/><rect x="9" y="7" width="11" height="14" rx="2"/><path d="m13 11 3 3-3 3M16 14h-5"/>',
    energize: '<rect x="4" y="7" width="15" height="10" rx="2"/><path d="M19 10h2v4h-2M11 8l-3 5h4l-1 4 4-6h-4l1-3Z"/>',
    "reflect-debuff": '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><path d="M8 13h7a3 3 0 0 0 0-6h-2M11 5l-2 2 2 2"/>',
    suppress: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5M12 16h.01M4 4l16 16"/>',
    impatient: '<path d="M13 2 5 13h6l-1 9 8-12h-6l1-8Z"/><path d="M4 4l16 16"/>',
    "max-hp-up": '<path d="M11 21S3 16.5 3 10.5A4.5 4.5 0 0 1 11 7.7 4.5 4.5 0 0 1 19 10.5c0 2-.7 3.7-1.8 5.2"/><path d="M18 15v6M15 18l3-3 3 3"/>',
    resonance: '<path d="M9 18V5l10-2v12"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="15" r="2.5"/><path d="M3 5c1 2 1 4 0 6M21 7c1 2 1 4 0 6"/>',
    "damage-aura": '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2M12 10v4M10 12h4"/>',
    martyr: '<path d="M12 3 4 6v6c0 4 3.2 7.1 8 9 4.8-1.9 8-5 8-9V6l-8-3Z"/><path d="M12 15s-3-1.8-3-4a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 2.2-3 4-3 4Z"/>'
  };

  const STATUS_ICONS = {
    atkUp: "atk-up",
    atkDown: "atk-down",
    atkMinus: "atk-broken",
    vuln: "vuln",
    mitigation: "mitigation",
    dot: "dot",
    leech: "leech",
    lifesteal: "lifesteal",
    stun: "stun",
    freeze: "freeze",
    taunt: "taunt",
    reflect: "reflect",
    counter: "counter",
    regen: "regen",
    hitHeal: "hit-heal",
    followUp: "follow-up",
    spread: "spread",
    accuracyDown: "accuracy-down",
    dodgeUp: "dodge-up",
    debuffImmune: "debuff-immune",
    ward: "ward",
    frostThorns: "frost-thorns",
    sacrifice: "sacrifice",
    cover: "cover",
    pursuit: "pursuit",
    mirror: "mirror",
    energize: "energize",
    reflectDebuff: "reflect-debuff",
    suppress: "suppress",
    impatient: "impatient",
    maxHpBoost: "max-hp-up",
    resonance: "resonance",
    damageAura: "damage-aura",
    martyr: "martyr"
  };

  function icon(name, size) {
    const markup = ICONS[name] || ICONS.star;
    const dimension = size || 20;
    return (
      `<svg class="ui-icon" xmlns="http://www.w3.org/2000/svg" width="${dimension}" height="${dimension}" ` +
      `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
      `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${markup}</svg>`
    );
  }

  function statusIcon(statusType, size) {
    return icon(STATUS_ICONS[statusType] || "star", size || 12);
  }

  function birdSvg(id) {
    const start = '<svg class="bird-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" aria-hidden="true">';
    const end = "</svg>";
    const line = "#1b1714";
    if (id === "red") {
      return (
        start +
        `<path d="M55 43C48 29 55 19 61 7c9 11 14 19 18 29C86 25 96 20 104 9c3 15-3 26-6 36" fill="#bc352c" stroke="${line}" stroke-width="6" stroke-linejoin="round"/>` +
        `<circle cx="80" cy="93" r="53" fill="#df4738" stroke="${line}" stroke-width="6"/>` +
        `<path d="M38 82C37 59 51 45 68 41" fill="none" stroke="#f48368" stroke-width="9" stroke-linecap="round" opacity=".8"/>` +
        `<ellipse cx="83" cy="121" rx="35" ry="25" fill="#f4e3c1"/>` +
        `<path d="M47 78 76 86" fill="none" stroke="${line}" stroke-width="10" stroke-linecap="round"/>` +
        `<path d="M94 86 121 74" fill="none" stroke="${line}" stroke-width="10" stroke-linecap="round"/>` +
        `<circle cx="63" cy="95" r="14.5" fill="#fffaf0" stroke="${line}" stroke-width="4"/>` +
        `<circle cx="99" cy="94" r="14.5" fill="#fffaf0" stroke="${line}" stroke-width="4"/>` +
        `<circle cx="67" cy="96" r="5.2" fill="${line}"/><circle cx="95" cy="95" r="5.2" fill="${line}"/>` +
        `<circle cx="68.5" cy="94.5" r="1.8" fill="#fff"/><circle cx="96.5" cy="93.5" r="1.8" fill="#fff"/>` +
        `<path d="M67 106c12-5 25-5 37-1l-17 17c-7-2-14-8-20-16Z" fill="#f3ad22" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M68 127c10 8 23 8 34-1" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/>` +
        `<path d="M36 114c-9 4-16 11-19 20 10 1 19-3 27-10" fill="#bc352c" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>` +
        end
      );
    }
    if (id === "yellow") {
      return (
        start +
        `<path d="M80 14C70 27 77 39 70 52M83 13c7 17 5 30 10 43M80 25c27 16 48 55 59 96 6 22-10 30-31 30H49c-22 0-33-10-26-31 14-43 33-74 57-95Z" fill="#f5c12d" stroke="${line}" stroke-width="6" stroke-linejoin="round"/>` +
        `<path d="M88 45c17 15 29 37 36 61" fill="none" stroke="#ffdb66" stroke-width="9" stroke-linecap="round" opacity=".75"/>` +
        `<ellipse cx="83" cy="128" rx="28" ry="18" fill="#f9e3a1" opacity=".7"/>` +
        `<path d="M48 86 78 98M94 97l26-12" fill="none" stroke="${line}" stroke-width="10" stroke-linecap="round"/>` +
        `<circle cx="64" cy="106" r="14.5" fill="#fffaf0" stroke="${line}" stroke-width="4"/>` +
        `<circle cx="101" cy="106" r="14.5" fill="#fffaf0" stroke="${line}" stroke-width="4"/>` +
        `<circle cx="68" cy="108" r="5.2" fill="${line}"/><circle cx="97" cy="108" r="5.2" fill="${line}"/>` +
        `<circle cx="69.5" cy="106.5" r="1.8" fill="#fff"/><circle cx="98.5" cy="106.5" r="1.8" fill="#fff"/>` +
        `<path d="M68 116c10-4 22-4 32 0l-15 17c-7-1-12-7-17-17Z" fill="#f19a22" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M74 137h19" stroke="${line}" stroke-width="3.5" stroke-linecap="round"/>` +
        `<path d="M34 102c-10 4-15 12-16 22 10-1 17-7 22-16" fill="#c39513" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>` +
        end
      );
    }
    if (id === "white") {
      return (
        start +
        `<path d="M67 40C58 24 56 15 58 6c10 7 15 18 17 30M80 34C78 20 80 10 84 2c5 11 5 21 2 34M95 41c7-14 14-19 21-24-2 13-8 22-17 32" fill="#f8f4e8" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>` +
        `<ellipse cx="80" cy="95" rx="50" ry="57" fill="#f7f3e7" stroke="${line}" stroke-width="6"/>` +
        `<path d="M39 121c10 20 25 29 43 29 14 0 26-6 36-18" fill="none" stroke="#d5d0c3" stroke-width="6" stroke-linecap="round" opacity=".85"/>` +
        `<ellipse cx="48" cy="110" rx="11" ry="7" fill="#f4b7ad" opacity=".85"/><ellipse cx="113" cy="110" rx="11" ry="7" fill="#f4b7ad" opacity=".85"/>` +
        `<path d="M50 83c7-7 16-9 26-6M92 77c9-2 17 0 23 6" fill="none" stroke="${line}" stroke-width="4.5" stroke-linecap="round"/>` +
        `<circle cx="65" cy="95" r="12" fill="#fff" stroke="${line}" stroke-width="3.5"/><circle cx="99" cy="95" r="12" fill="#fff" stroke="${line}" stroke-width="3.5"/>` +
        `<circle cx="68" cy="97" r="4.5" fill="${line}"/><circle cx="96" cy="97" r="4.5" fill="${line}"/>` +
        `<path d="M56 83l-5-5M70 80l2-6M90 80l-2-6M108 83l5-5" stroke="${line}" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M72 109c8-3 15-3 23 0l-11 14c-5-1-9-6-12-14Z" fill="#f0ab2b" stroke="${line}" stroke-width="4.5" stroke-linejoin="round"/>` +
        `<path d="M74 133c5 3 11 3 16 0" stroke="${line}" stroke-width="3.5" stroke-linecap="round" fill="none"/>` +
        end
      );
    }
    if (id === "black") {
      return (
        start +
        `<path d="M78 47C75 37 68 29 77 18c8-8 19-2 19 8" fill="none" stroke="${line}" stroke-width="6" stroke-linecap="round"/>` +
        `<path d="M96 8c8 3 13 10 11 19-5-4-10-3-14 1-6-5-5-14 3-20Z" fill="#f5a72b" stroke="${line}" stroke-width="4.5" stroke-linejoin="round"/>` +
        `<circle cx="80" cy="93" r="54" fill="#303437" stroke="#0d0e0f" stroke-width="6"/>` +
        `<path d="M38 81c2-24 20-39 39-42" fill="none" stroke="#5f676d" stroke-width="9" stroke-linecap="round" opacity=".75"/>` +
        `<ellipse cx="82" cy="123" rx="34" ry="22" fill="#939897" opacity=".92"/>` +
        `<path d="M47 80 75 88M95 88l27-11" fill="none" stroke="#090a0a" stroke-width="10" stroke-linecap="round"/>` +
        `<circle cx="63" cy="96" r="15" fill="#fffaf0" stroke="#0d0e0f" stroke-width="4"/><circle cx="100" cy="96" r="15" fill="#fffaf0" stroke="#0d0e0f" stroke-width="4"/>` +
        `<circle cx="67" cy="97" r="5.4" fill="#101111"/><circle cx="96" cy="97" r="5.4" fill="#101111"/>` +
        `<circle cx="68.5" cy="95.5" r="1.9" fill="#fff"/><circle cx="97.5" cy="95.5" r="1.9" fill="#fff"/>` +
        `<path d="M68 108c11-5 23-5 34 0l-16 15c-7-1-13-6-18-15Z" fill="#f2a725" stroke="#0d0e0f" stroke-width="5" stroke-linejoin="round"/>` +
        `<path d="M67 130c10 5 22 5 32-1" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/>` +
        end
      );
    }
    // blue — three little brothers
    function blueBird(cx, cy, r, tilt, shade, eyeOffset) {
      return (
        `<g transform="rotate(${tilt} ${cx} ${cy})">` +
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${shade}" stroke="#123b55" stroke-width="5.5"/>` +
        `<ellipse cx="${cx + 1}" cy="${cy + r * 0.44}" rx="${r * 0.56}" ry="${r * 0.32}" fill="#f4ead0"/>` +
        `<circle cx="${cx - r * 0.35}" cy="${cy - r * 0.07}" r="${r * 0.28}" fill="#fffdf5" stroke="#123b55" stroke-width="3.2"/>` +
        `<circle cx="${cx + r * 0.34}" cy="${cy - r * 0.07}" r="${r * 0.28}" fill="#fffdf5" stroke="#123b55" stroke-width="3.2"/>` +
        `<circle cx="${cx - r * 0.28 + eyeOffset}" cy="${cy - r * 0.04}" r="${r * 0.11}" fill="#16221f"/>` +
        `<circle cx="${cx + r * 0.27 + eyeOffset}" cy="${cy - r * 0.04}" r="${r * 0.11}" fill="#16221f"/>` +
        `<path d="M${cx - r * 0.18} ${cy + r * 0.18} q${r * 0.18} ${-r * 0.13} ${r * 0.37} 0 l${-r * 0.2} ${r * 0.25} Z" fill="#f2a42a" stroke="#123b55" stroke-width="3.4" stroke-linejoin="round"/>` +
        `</g>`
      );
    }
    return (
      start +
      `<path d="M42 40c-4-10-2-18 3-25 5 7 6 14 4 23M82 27c-1-12 2-19 8-24 4 8 3 16-2 25M119 41c5-9 11-13 19-15-3 9-8 15-15 21" fill="#2f89b4" stroke="#123b55" stroke-width="4.5" stroke-linejoin="round"/>` +
      blueBird(43, 76, 33, -12, "#3b97c4", 2) +
      blueBird(117, 76, 33, 12, "#47a5d1", -2) +
      blueBird(80, 106, 37, -2, "#48a9d6", 0) +
      `<path d="M55 104c4-8 11-12 20-13" fill="none" stroke="#85d0ee" stroke-width="5" stroke-linecap="round" opacity=".75"/>` +
      end
    );
  }

  function flagSvg(side, extraClass) {
    const cloth = side === 0 ? "#79a34d" : "#df503d";
    const fold = side === 0 ? "#5f843a" : "#b8372b";
    const emblem = side === 0 ? "#f6d36f" : "#fff2d4";
    return (
      `<svg class="flag-icon ${extraClass || ""}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 94" aria-hidden="true">` +
      `<ellipse cx="30" cy="88" rx="22" ry="5" fill="#1b1714" opacity=".24"/>` +
      `<path d="M20 85V8" fill="none" stroke="#1b1714" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M20 85V8" fill="none" stroke="#8d5d2d" stroke-width="4.5" stroke-linecap="round"/>` +
      `<circle cx="20" cy="7" r="5" fill="#f2ba31" stroke="#1b1714" stroke-width="2.5"/>` +
      `<path d="M23 12c11-5 22-3 42 2l-9 17 10 18c-19-4-31-6-43-1Z" fill="${cloth}" stroke="#1b1714" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M24 42c12-3 22-1 35 3l-3 5c-11-3-21-4-32-1Z" fill="${fold}" opacity=".75"/>` +
      `<path d="m42 18 3.5 7.2 7.9 1.1-5.7 5.6 1.3 8-7-3.7-7 3.7 1.3-8-5.7-5.6 7.9-1.1Z" fill="${emblem}" stroke="#1b1714" stroke-width="2" stroke-linejoin="round"/>` +
      `</svg>`
    );
  }

  const DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  function diceFace(value, extraClass) {
    const pips = DIE_PIPS[value] || [];
    let cells = "";
    for (let i = 0; i < 9; i += 1) cells += `<span class="die-pip${pips.includes(i) ? " on" : ""}"></span>`;
    return `<span class="die ${extraClass || ""}" aria-label="骰子 ${value}">${cells}</span>`;
  }

  function heroDice(value, extraClass) {
    const pips = DIE_PIPS[value] || [];
    let cells = "";
    for (let i = 0; i < 9; i += 1) cells += `<span class="${pips.includes(i) ? "on" : ""}"></span>`;
    return `<span class="hero-dice ${extraClass || ""}" aria-hidden="true">${cells}</span>`;
  }

  function heroVisualMarkup() {
    return (
      `<div class="hero-sun"></div><div class="hero-ring"></div>` +
      `<div class="hero-bird hero-bird-yellow">${birdSvg("yellow")}</div>` +
      `<div class="hero-bird hero-bird-black">${birdSvg("black")}</div>` +
      `<div class="hero-bird hero-bird-white">${birdSvg("white")}</div>` +
      `<div class="hero-bird hero-bird-main">${birdSvg("red")}</div>` +
      `<div class="hero-card hero-card-left"><span class="mini-label">职业牌 · 红</span><strong>圣骑士</strong><p>神圣一击 1×2/0，为生命最低的队友回复。</p><div class="mini-stats"><span>攻击</span><span>保护</span><span>5/5</span></div></div>` +
      `<div class="hero-card hero-card-right"><span class="mini-label" style="color:#8c5c0c">职业牌 · 黄</span><strong>雷鸟</strong><p>霹雳 3×1/0，使目标易伤 1/6，持续 3 回合。</p><div class="mini-stats"><span>多段</span><span>易伤</span><span>4/5</span></div></div>` +
      heroDice(4, "hero-dice-a") +
      heroDice(5, "hero-dice-b") +
      `<span class="hero-sticker hero-sticker-top">30 怒气 = 一颗辣椒</span>` +
      `<span class="hero-sticker hero-sticker-bottom">先手首回合只动 1 只鸟</span>`
    );
  }

  root.HeroesArt = { icon, statusIcon, STATUS_ICONS, birdSvg, flagSvg, diceFace, heroDice, heroVisualMarkup, DIE_PIPS };
})(typeof globalThis !== "undefined" ? globalThis : this);
