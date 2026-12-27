/* 30 个职业的怒气技专属特效：每个职业拥有独立的主题画面、徽记、图形与技能关键词。 */
(function () {
  "use strict";
  const Art = window.HeroesArt;
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const ORDER = [
    "red_stone", "red_paladin", "red_samurai", "red_guardian", "red_avenger", "red_knight",
    "yellow_thunder", "yellow_mage", "yellow_illusionist", "yellow_raptor", "yellow_rain", "yellow_wizard",
    "white_druid", "white_priest", "white_witch", "white_lady", "white_poet", "white_oracle",
    "black_captain", "black_yeti", "black_pirate", "black_berserker", "black_seadog", "black_gunner",
    "blue_hider", "blue_liar", "blue_treasure", "blue_spy", "blue_rogue", "blue_sharpshooter"
  ];
  const META = {
    red_stone: { subtitle: "先祖庇佑 · 石盾回响", glyph: "shield", main: "#b83b2c", soft: "#ffe0a3", glow: "rgba(240,120,58,.72)" },
    red_paladin: { subtitle: "圣光誓约 · 舍身庇护", glyph: "heart", main: "#cf9830", soft: "#fff5c5", glow: "rgba(255,215,100,.82)" },
    red_samurai: { subtitle: "刃盾成阵 · 铁壁不移", glyph: "sword", main: "#b5302d", soft: "#ffd9a1", glow: "rgba(255,105,70,.74)" },
    red_guardian: { subtitle: "山岳威压 · 连击破势", glyph: "atk-down", main: "#a64a33", soft: "#ffd59a", glow: "rgba(245,140,75,.72)" },
    red_avenger: { subtitle: "逆鳞之怒 · 嘲讽回击", glyph: "counter", main: "#d23a27", soft: "#ffe4a6", glow: "rgba(255,90,55,.82)" },
    red_knight: { subtitle: "三连剑击 · 铁卫回阵", glyph: "sword", main: "#d25032", soft: "#ffdf9b", glow: "rgba(255,125,60,.8)" },
    yellow_thunder: { subtitle: "双重迅雷 · 破法连袭", glyph: "bolt", main: "#d59a16", soft: "#fff4a6", glow: "rgba(255,222,70,.86)" },
    yellow_mage: { subtitle: "奥术震荡 · 法盾回响", glyph: "shield", main: "#c99a1c", soft: "#e0fff1", glow: "rgba(255,213,80,.82)" },
    yellow_illusionist: { subtitle: "镜影成刃 · 幻身突袭", glyph: "mirror", main: "#c9971c", soft: "#bff6ff", glow: "rgba(255,214,85,.8)" },
    yellow_raptor: { subtitle: "雷神震怒 · 全体雷盾", glyph: "reflect", main: "#d8a01a", soft: "#c3f4f5", glow: "rgba(255,214,70,.86)" },
    yellow_rain: { subtitle: "甘霖济世 · 暴雨摧敌", glyph: "regen", main: "#4e9d6d", soft: "#fff3a1", glow: "rgba(140,230,160,.76)" },
    yellow_wizard: { subtitle: "三角雷链 · 电弧眩晕", glyph: "bolt", main: "#d5a019", soft: "#d9efff", glow: "rgba(255,208,64,.86)" },
    white_druid: { subtitle: "万物萌发 · 愈合生息", glyph: "regen", main: "#5d9d71", soft: "#d9ffd3", glow: "rgba(126,225,147,.78)" },
    white_priest: { subtitle: "圣盾日轮 · 恩泽同袍", glyph: "martyr", main: "#d1b266", soft: "#fffce0", glow: "rgba(255,244,185,.86)" },
    white_witch: { subtitle: "血月滋长 · 猩红汲取", glyph: "lifesteal", main: "#b85371", soft: "#ffd9e8", glow: "rgba(255,110,150,.8)" },
    white_lady: { subtitle: "皇家恩典 · 圣徽涤荡", glyph: "crown", main: "#c7a34f", soft: "#fff4d5", glow: "rgba(255,227,155,.84)" },
    white_poet: { subtitle: "天籁诗篇 · 安魂守心", glyph: "resonance", main: "#a582bf", soft: "#fff0db", glow: "rgba(210,170,255,.8)" },
    white_oracle: { subtitle: "精灵星链 · 万心相连", glyph: "link", main: "#68b6b6", soft: "#e5fffb", glow: "rgba(128,240,230,.82)" },
    black_captain: { subtitle: "战鼓催锋 · 背水狂攻", glyph: "atk-up", main: "#a85b2e", soft: "#ffe2a1", glow: "rgba(255,155,70,.8)" },
    black_yeti: { subtitle: "极寒暴雪 · 冰棱冻魂", glyph: "freeze", main: "#4b8e9e", soft: "#d8f8ff", glow: "rgba(100,215,255,.82)" },
    black_pirate: { subtitle: "掠夺号令 · 黑帆炮袭", glyph: "flame", main: "#9e5b27", soft: "#ffd685", glow: "rgba(255,157,56,.82)" },
    black_berserker: { subtitle: "狂暴觉醒 · 巨斧蓄势", glyph: "flame", main: "#b63d1c", soft: "#ffd489", glow: "rgba(255,99,40,.86)" },
    black_seadog: { subtitle: "海雾号令 · 群袭目标", glyph: "pursuit", main: "#486b55", soft: "#f4ffa1", glow: "rgba(185,230,100,.82)" },
    black_gunner: { subtitle: "重炮反制 · 蓄势还击", glyph: "counter", main: "#aa5924", soft: "#ffd696", glow: "rgba(255,156,64,.84)" },
    blue_hider: { subtitle: "暗影伪装的奇袭", glyph: "dodge-up", main: "#2f7093", soft: "#b3e3ff", glow: "rgba(72,170,255,.8)" },
    blue_liar: { subtitle: "欢呼雷动 · 全员振奋", glyph: "atk-up", main: "#248cc3", soft: "#ffe58a", glow: "rgba(86,200,255,.82)" },
    blue_treasure: { subtitle: "宝物镇邪 · 减益反弹", glyph: "reflect-debuff", main: "#3a8c98", soft: "#ffe09b", glow: "rgba(255,205,86,.8)" },
    blue_spy: { subtitle: "烟幕弥漫 · 幻影闪避", glyph: "dodge-up", main: "#357b9c", soft: "#d4f1ff", glow: "rgba(100,185,255,.8)" },
    blue_rogue: { subtitle: "蛋糕陷阱 · 糖霜反噬", glyph: "reflect", main: "#4e87b0", soft: "#ffd8e7", glow: "rgba(255,155,190,.8)" },
    blue_sharpshooter: { subtitle: "双翼伏击 · 精准齐袭", glyph: "follow-up", main: "#2b86b5", soft: "#d9fff0", glow: "rgba(95,220,255,.82)" }
  };

  function build(event, env) {
    const meta = META[event.classId];
    if (!meta) return "";
    const E = window.HeroesEngine;
    const state = env.state;
    const side = event.side != null ? event.side : 0;
    const center = env.center || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const pointFor = (id) => {
      const el = env.elementForTarget(id);
      if (!el) return null;
      const p = env.fxCenter(el);
      return { id, x: p.x, y: p.y };
    };
    const pointsFor = (ids) => [...new Set((ids || []).filter(Boolean))].map(pointFor).filter(Boolean);
    const allAllies = state ? E.getAliveSideUnits(state, side).map((unit) => unit.id) : [];
    const allEnemies = state ? E.getAllEnemyTargets(state, side).map((unit) => unit.id) : [];
    const allies = pointsFor(allAllies);
    const enemies = pointsFor(allEnemies);
    const chosen = pointsFor(event.targets || []);
    const allyIds = new Set(allies.map((p) => p.id));
    const enemyIds = new Set(enemies.map((p) => p.id));
    const pickedAllies = chosen.filter((p) => allyIds.has(p.id));
    const pickedEnemies = chosen.filter((p) => enemyIds.has(p.id));
    const allyTargets = pickedAllies.length ? pickedAllies : allies;
    const enemyTargets = pickedEnemies.length ? pickedEnemies : enemies;
    const actor = pointFor(event.unitId) || { id: event.unitId, x: center.x, y: center.y };
    const avg = (points) => {
      if (!points.length) return center;
      return points.reduce((acc, p) => ({ x: acc.x + p.x / points.length, y: acc.y + p.y / points.length }), { x: 0, y: 0 });
    };
    const styleAt = (p, extra) => `style="left:${Math.round(p.x)}px;top:${Math.round(p.y)}px;${extra || ""}"`;
    const markAt = (p, text, cls, i, dx, dy) => `<span class="fx-rage-mark ${cls || ""}" style="left:${Math.round(p.x + (dx || 0))}px;top:${Math.round(p.y + (dy == null ? -92 : dy))}px;--rage-i:${i || 0}">${esc(text)}</span>`;
    const ring = (p, cls, i, size, extra) => `<span class="fx-rage-ring ${cls ? `fx-rage-${cls}` : ""}" ${styleAt(p, `--rage-i:${i || 0};${size ? `--ring-size:${size}px;` : ""}${extra || ""}`)}></span>`;
    const icon = (p, name, cls, i, size, extra) => `<span class="fx-rage-icon ${cls ? `fx-rage-${cls}` : ""}" ${styleAt(p, `--rage-i:${i || 0};${extra || ""}`)}>${Art.icon(name, size || 48)}</span>`;
    const sparks = (p, count, radius, cls, phase) => `<span class="fx-rage-sparks ${cls || ""}" ${styleAt(p, "")}>${Array.from({ length: count || 6 }, (_, i) => {
      const angle = (phase || 0) + (i * Math.PI * 2) / (count || 6);
      const r = (radius || 90) * (i % 2 ? 0.72 : 1);
      return `<i style="--dx:${Math.round(Math.cos(angle) * r)}px;--dy:${Math.round(Math.sin(angle) * r)}px;--rage-i:${i}"></i>`;
    }).join("")}</span>`;
    const svg = (inner, cls) => `<svg class="fx-rage-svg ${cls || ""}" viewBox="0 0 ${Math.round(env.width || window.innerWidth)} ${Math.round(env.height || window.innerHeight)}" preserveAspectRatio="none">${inner}</svg>`;
    const trailVars = (from, to) => `--rage-dx:${Math.round(to.x - from.x)}px;--rage-dy:${Math.round(to.y - from.y)}px;`;

    let special = "";
    switch (event.classId) {
      case "red_stone": {
        const pts = allyTargets.slice(0, 2);
        special = pts.map((p, i) =>
          `<span class="fx-rage-stone-rune" ${styleAt(p, `--rage-i:${i};`)}></span>` +
          `<span class="fx-rage-stone-totem" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("shield", 66)}</span>` +
          markAt(p, "先祖母庇佑", "stone-tag", i, 0, -108) +
          markAt(p, "反伤 1/0", "stone-sub", i, 0, 96) +
          sparks(p, 5, 78, "stone-dust", 0.4)
        ).join("") + icon(actor, "sparkles", "stone-echo", 0, 40);
        break;
      }
      case "red_paladin": {
        const lines = allies.map((p, i) => `<line x1="${actor.x}" y1="${actor.y}" x2="${p.x}" y2="${p.y}" class="fx-rage-line paladin-link" style="--rage-i:${i}"/>`).join("");
        special =
          `<span class="fx-rage-paladin-dome"></span>` +
          svg(lines, "paladin-svg") +
          icon(actor, "heart", "paladin-crest", 0, 78) +
          allies.map((p, i) => `<span class="fx-rage-paladin-bless" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("shield", 36)}</span>` + markAt(p, "免伤·献身", "paladin-tag", i, 0, -84)).join("") +
          sparks(actor, 9, 172, "paladin-rays", 0.2);
        break;
      }
      case "red_samurai": {
        const main = allyTargets[0] || actor;
        const rest = allies.filter((p) => p.id !== main.id);
        special =
          `<span class="fx-rage-samurai-stroke s1"></span><span class="fx-rage-samurai-stroke s2"></span>` +
          icon(main, "shield", "samurai-main", 0, 82) + ring(main, "samurai-ring", 0, 152) +
          markAt(main, "主盾 · 免伤 2/3", "samurai-tag", 0, 0, -104) +
          rest.map((p, i) => `<span class="fx-rage-samurai-shield" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("shield", 40)}</span>` + markAt(p, "免伤 1/2", "samurai-sub", i + 1, 0, -82)).join("");
        break;
      }
      case "red_guardian": {
        const pts = enemyTargets.slice(0, 3);
        special = pts.map((p, i) =>
          ring(p, "guardian-ring", i, 120) +
          `<span class="fx-rage-guardian-impact" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("atk-down", 48)}</span>` +
          `<span class="fx-rage-guardian-crack" ${styleAt(p, `--rage-i:${i};`)}></span>` +
          markAt(p, "坚硬意志 · 攻↓", "guardian-tag", i, 0, -96) +
          sparks(p, 5, 74, "guardian-crumbs", 1.1)
        ).join("") + `<span class="fx-rage-guardian-quake" style="left:50%;top:50%"></span>`;
        break;
      }
      case "red_avenger": {
        const p = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-avenger-shout s1" ${styleAt(p)}></span><span class="fx-rage-avenger-shout s2" ${styleAt(p, "--rage-i:1;")}></span>` +
          icon(p, "taunt", "avenger-taunt", 0, 64) + icon(p, "counter", "avenger-counter", 1, 68) +
          markAt(p, "量你不敢 · 反击", "avenger-tag", 0, 0, -110) +
          sparks(p, 8, 112, "avenger-flames", 0.3);
        break;
      }
      case "red_knight": {
        special = enemyTargets.slice(0, 3).map((p, i) =>
          `<span class="fx-rage-knight-slash" ${styleAt(p, `--rage-i:${i};`)}></span>` +
          icon(p, "sword", "knight-blade", i, 60) +
          ring(p, "knight-ring", i, 118) +
          markAt(p, "剑击 · 嘲讽", "knight-tag", i, 0, -92)
        ).join("") +
          icon(actor, "shield", "knight-crest", 0, 60) +
          markAt(actor, "防卫", "knight-sub", 0, 0, -82);
        break;
      }
      case "yellow_thunder": {
        const ally = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-thunder-wing" ${styleAt(ally)}>${Art.icon("bolt", 92)}</span>` +
          markAt(ally, "两次迅雷 · 驱散", "thunder-tag", 0, 0, -102) +
          enemyTargets.slice(0, 6).map((p, i) =>
            icon(p, "bolt", "thunder-bolt", i, 66) +
            ring(p, "thunder-ring", i, 116) +
            `<span class="fx-rage-thunder-dispel" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("sparkles", 27)}</span>`
          ).join("");
        break;
      }
      case "yellow_mage": {
        special = allyTargets.slice(0, 2).map((p, i) =>
          `<span class="fx-rage-mage-wave w1" ${styleAt(p, `--rage-i:${i};`)}></span>` +
          `<span class="fx-rage-mage-wave w2" ${styleAt(p, `--rage-i:${i};`)}></span>` +
          icon(p, "reflect", "mage-shield", i, 60) +
          ring(p, "mage-ring", i, 134) +
          markAt(p, "震荡之盾 · 反伤", "mage-tag", i, 0, -102) +
          sparks(p, 6, 104, "mage-stars", 0.4)
        ).join("");
        break;
      }
      case "yellow_illusionist": {
        const ally = allyTargets[0] || actor;
        const unit = state && state.units.find((u) => u.id === ally.id);
        const bird = unit ? unit.birdId : event.birdId;
        special =
          [0, 1, 2].map((k) => `<span class="fx-rage-mirror-echo echo${k}" style="left:${Math.round(ally.x + (k - 1) * 44)}px;top:${Math.round(ally.y + (k === 1 ? -20 : 14))}px">${Art.birdSvg(bird)}</span>`).join("") +
          icon(ally, "mirror", "mirror-crest", 0, 68) +
          markAt(ally, "镜子影像 · 立即突袭", "mirror-tag", 0, 0, -112) +
          enemyTargets.slice(0, 4).map((p, i) => `<span class="fx-rage-mirror-shard" ${styleAt(p, `--rage-i:${i};`)}></span>` + `<span class="fx-rage-mirror-slash" ${styleAt(p, `--rage-i:${i};`)}></span>` + markAt(p, "镜影斩", "mirror-sub", i, 0, -78)).join("");
        break;
      }
      case "yellow_raptor": {
        const c = avg(allies);
        special =
          `<span class="fx-rage-raptor-storm" ${styleAt(c)}>${Art.icon("bolt", 112)}</span>` +
          allies.map((p, i) =>
            ring(p, "raptor-halo", i, 120) +
            icon(p, "reflect", "raptor-shield", i, 46) +
            `<span class="fx-rage-raptor-fork" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("bolt", 34)}</span>` +
            markAt(p, "雷神之怒", "raptor-tag", i, 0, -90)
          ).join("") + sparks(c, 8, 150, "raptor-sparks", 0.2);
        break;
      }
      case "yellow_rain": {
        special =
          `<span class="fx-rage-rain-cloud"><i></i><i></i><i></i></span>` +
          allyTargets.map((p, i) =>
            `<span class="fx-rage-rain-ally" ${styleAt(p, `--rage-i:${i};`)}><i></i><i></i><i></i></span>` +
            icon(p, "heart", "rain-heal", i, 36) +
            markAt(p, "回复 1/2", "rain-tag", i, 0, -96)
          ).join("") +
          enemyTargets.map((p, i) =>
            `<span class="fx-rage-rain-enemy" ${styleAt(p, `--rage-i:${i};`)}><i></i><i></i><i></i></span>` +
            icon(p, "bolt", "rain-hurt", i, 38) +
            markAt(p, "伤害 1/2", "rain-enemy-tag", i, 0, -96)
          ).join("");
        break;
      }
      case "yellow_wizard": {
        const pts = enemyTargets.slice(0, 3);
        const poly = pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(" ");
        special =
          (pts.length > 1 ? svg(`<polyline points="${poly}" class="fx-rage-wizard-chain"/>`, "wizard-svg") : "") +
          pts.map((p, i) =>
            ring(p, "wizard-ring", i, 128) +
            icon(p, "bolt", "wizard-orb", i, 58) +
            `<span class="fx-rage-wizard-odds" ${styleAt(p, `--rage-i:${i};`)}>${["1/2", "1/3", "1/6"][i] || "连锁"}</span>` +
            `<span class="fx-rage-wizard-chance-label" ${styleAt(p, `--rage-i:${i};`)}>眩晕概率</span>`
          ).join("") + sparks(pts[0] || actor, 7, 110, "wizard-sparks", 0.6);
        break;
      }
      case "white_druid": {
        special =
          icon(actor, "sparkles", "druid-bloom", 0, 64) +
          markAt(actor, "愈合术", "druid-tag", 0, 0, -86) +
          allies.map((p, i) =>
            `<span class="fx-rage-druid-vine" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            `<span class="fx-rage-druid-leaf" ${styleAt(p, `--rage-i:${i};`)}><i></i><i></i></span>` +
            icon(p, "heart", "druid-heart", i, 36)
          ).join("") + sparks(actor, 8, 120, "druid-leaves", 0.2);
        break;
      }
      case "white_priest": {
        special =
          `<span class="fx-rage-priest-aura" ${styleAt(avg(allies))}></span>` +
          allies.map((p, i) =>
            `<span class="fx-rage-priest-halo" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            icon(p, "shield", "priest-shield", i, 54) +
            `<span class="fx-rage-priest-heart" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("heart", 25)}</span>` +
            markAt(p, "治愈之盾 · 治愈光环", "priest-tag", i, 0, -106)
          ).join("") + sparks(actor, 9, 138, "priest-rays", 0.1);
        break;
      }
      case "white_witch": {
        const ally = allyTargets[0] || actor;
        const pts = enemyTargets.slice(0, 3);
        const tendrils = pts.map((p, i) => `<path d="M ${ally.x} ${ally.y} Q ${(ally.x + p.x) / 2 + (i - 1) * 30} ${(ally.y + p.y) / 2 - 100} ${p.x} ${p.y}" class="fx-rage-witch-tendril" style="--rage-i:${i}"/>`).join("");
        special =
          `<span class="fx-rage-witch-moon" ${styleAt(ally)}>${Art.icon("heart", 70)}</span>` +
          `<span class="fx-rage-witch-grow a1" ${styleAt(ally)}>${Art.icon("atk-up", 42)}</span>` +
          `<span class="fx-rage-witch-grow a2" ${styleAt(ally)}>${Art.icon("max-hp-up", 42)}</span>` +
          markAt(ally, "巨大增长 · 攻↑1/3 · 上限↑1/3", "witch-tag", 0, 0, -112) +
          svg(tendrils, "witch-svg") +
          pts.map((p, i) => icon(p, "lifesteal", "witch-leech", i, 42) + ring(p, "witch-ring", i, 98) + markAt(p, "吸血 -1/0", "witch-sub", i, 0, -80)).join("") +
          sparks(ally, 8, 120, "witch-sparks", 0.3);
        break;
      }
      case "white_lady": {
        const p = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-lady-column" ${styleAt(p)}></span>` +
          icon(p, "crown", "lady-crown", 0, 66) +
          `<span class="fx-rage-lady-plus" ${styleAt(p, "--rage-i:0;")}>+8</span>` +
          markAt(p, "皇家援助 · 净化 & 回复", "lady-tag", 0, 0, -110) +
          sparks(p, 10, 140, "lady-petals", 0.3);
        break;
      }
      case "white_poet": {
        special =
          icon(actor, "feather", "poet-feather", 0, 62) +
          markAt(actor, "抚慰之歌", "poet-tag", 0, 0, -88) +
          allies.map((p, i) =>
            `<span class="fx-rage-poet-staff" ${styleAt(p, `--rage-i:${i};`)}><i></i><i></i><i></i><i></i><i></i></span>` +
            icon(p, "regen", "poet-note", i, 32) +
            `<span class="fx-rage-poet-immune" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("debuff-immune", 29)}</span>` +
            `<span class="fx-rage-poet-glyph" ${styleAt(p, `--rage-i:${i};`)}>${i % 2 ? "♫" : "♪"}</span>`
          ).join("");
        break;
      }
      case "white_oracle": {
        const pts = allies;
        let lines = "";
        for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) {
          lines += `<line x1="${pts[i].x}" y1="${pts[i].y}" x2="${pts[j].x}" y2="${pts[j].y}" class="fx-rage-oracle-chain" style="--rage-i:${i + j}"/>`;
        }
        special = svg(lines, "oracle-svg") +
          pts.map((p, i) =>
            `<span class="fx-rage-oracle-star" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("link", 30)}</span>` +
            ring(p, "oracle-ring", i, 104) +
            `<span class="fx-rage-oracle-heal" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("sparkles", 28)}</span>` +
            markAt(p, "精灵锁链 · 回复 0/2", "oracle-tag", i, 0, -98)
          ).join("") + sparks(avg(pts), 10, 160, "oracle-stars", 0.1);
        break;
      }
      case "black_captain": {
        const ally = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-captain-drum" ${styleAt(actor)}></span>` +
          icon(ally, "atk-up", "captain-buff", 0, 68) +
          markAt(ally, "鼓动 · 攻↑100% · -1生命", "captain-tag", 0, 0, -108) +
          enemyTargets.slice(0, 6).map((p, i) =>
            icon(p, "sword", "captain-smash", i, 46) +
            ring(p, "captain-ring", i, 102)
          ).join("") + sparks(actor, 8, 122, "captain-sparks", 0.4);
        break;
      }
      case "black_yeti": {
        special =
          `<span class="fx-rage-yeti-blizzard"></span>` +
          allies.map((p, i) =>
            icon(p, "frost-thorns", "yeti-thorn", i, 42) +
            ring(p, "yeti-ring", i, 110) +
            markAt(p, "严寒障碍", "yeti-tag", i, 0, -88)
          ).join("") +
          enemyTargets.map((p, i) =>
            icon(p, "freeze", "yeti-freeze", i, 44) +
            `<span class="fx-rage-yeti-chance" ${styleAt(p, `--rage-i:${i};`)}>1/3 冰冻</span>`
          ).join("") + sparks(avg(allies), 10, 155, "yeti-snow", 0.3);
        break;
      }
      case "black_pirate": {
        const target = enemyTargets[0] || actor;
        special =
          `<span class="fx-rage-pirate-shout" ${styleAt(actor)}>啊！</span>` +
          `<span class="fx-rage-pirate-cannonball" ${styleAt(actor, trailVars(actor, target))}></span>` +
          `<span class="fx-rage-pirate-burst" ${styleAt(target)}>${Art.icon("flame", 88)}</span>` +
          icon(actor, "flag", "pirate-crest", 0, 48) +
          allies.map((p, i) => icon(p, "atk-up", "pirate-buff", i, 30) + markAt(p, "攻↑1/2", "pirate-tag", i, 0, -72)).join("") +
          sparks(target, 9, 126, "pirate-coins", 0.2);
        break;
      }
      case "black_berserker": {
        const target = enemyTargets[0] || actor;
        special =
          icon(actor, "flame", "berserker-flame", 0, 92) +
          markAt(actor, "狂暴", "berserker-tag", 0, 0, -102) +
          `<span class="fx-rage-berserker-axe" ${styleAt(target)}>${Art.icon("sword", 106)}</span>` +
          `<span class="fx-rage-berserker-crack" ${styleAt(target)}></span>` +
          ring(target, "berserker-ring", 0, 148) +
          markAt(target, "蓄力攻击", "berserker-sub", 0, 0, -104) +
          sparks(target, 8, 138, "berserker-sparks", 0.4);
        break;
      }
      case "black_seadog": {
        special =
          `<span class="fx-rage-seadog-mist"></span>` +
          icon(actor, "pursuit", "seadog-horn", 0, 62) +
          markAt(actor, "结伙号令", "seadog-tag", 0, 0, -94) +
          allies.map((p, i) =>
            `<span class="fx-rage-seadog-pact" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("pursuit", 38)}</span>` +
            ring(p, "seadog-ring", i, 108) +
            markAt(p, "结伙 · 主目标追击", "seadog-sub", i, 0, -88)
          ).join("") + sparks(actor, 8, 125, "seadog-sparks", 0.3);
        break;
      }
      case "black_gunner": {
        special =
          allies.map((p, i) =>
            `<span class="fx-rage-gunner-gear" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            icon(p, "counter", "gunner-crest", i, 42) +
            ring(p, "gunner-ring", i, 110) +
            markAt(p, "反击 · 蓄力还击", "gunner-tag", i, 0, -90)
          ).join("") + icon(actor, "bolt", "gunner-muzzle", 0, 48) + sparks(actor, 9, 130, "gunner-sparks", 0.1);
        break;
      }
      case "blue_hider": {
        const ally = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-hider-cloak" ${styleAt(ally)}>${Art.icon("eye", 68)}</span>` +
          markAt(ally, "狡猾的诡计", "hider-tag", 0, 0, -100) +
          enemyTargets.map((p, i) =>
            `<span class="fx-rage-hider-smoke" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            icon(p, "vuln", "hider-debuff", i, 34) +
            markAt(p, "减益遍及敌全", "hider-sub", i, 0, -78)
          ).join("") + sparks(ally, 8, 108, "hider-sparks", 0.2);
        break;
      }
      case "blue_liar": {
        special =
          `<span class="fx-rage-liar-ribbon r1"></span><span class="fx-rage-liar-ribbon r2"></span>` +
          `<span class="fx-rage-liar-confetti">${Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--dx:${(i % 2 ? 1 : -1) * (40 + (i * 19) % 90)}px;--rot:${(i * 83) % 520 - 260}deg;--rage-i:${i % 5}"></i>`).join("")}</span>` +
          allies.map((p, i) =>
            `<span class="fx-rage-liar-cheer" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("atk-up", 34)}${Art.icon("heart", 22)}</span>` +
            ring(p, "liar-ring", i, 104) +
            markAt(p, "欢呼 · 攻↑1/3 · +1", "liar-tag", i, 0, -92)
          ).join("") + sparks(avg(allies), 8, 150, "liar-sparks", 0.2);
        break;
      }
      case "blue_treasure": {
        const ally = allyTargets[0] || actor;
        const target = enemyTargets[0] || actor;
        special =
          icon(ally, "reflect-debuff", "treasure-amulet", 0, 66) +
          markAt(ally, "碰不得", "treasure-tag", 0, 0, -96) +
          [0, 1, 2].map((i) => `<span class="fx-rage-treasure-orb orb${i}" ${styleAt(ally, `${trailVars(ally, target)}--rage-i:${i};`)}>${Art.icon(["vuln", "atk-down", "taunt"][i], 24)}</span>`).join("") +
          icon(target, "undo", "treasure-break", 0, 48) + icon(target, "vuln", "treasure-curse", 1, 42) +
          ring(target, "treasure-ring", 0, 122) +
          markAt(target, "减益转移 · 蓄力取消", "treasure-sub", 0, 0, -96) +
          sparks(target, 7, 108, "treasure-sparks", 0.3);
        break;
      }
      case "blue_spy": {
        special =
          `<span class="fx-rage-spy-veil"></span>` +
          enemyTargets.slice(0, 3).map((p, i) =>
            `<span class="fx-rage-spy-cloud" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            icon(p, "feather", "spy-dart", i, 56) +
            markAt(p, "烟雾弹 · -2", "spy-tag", i, 0, -100)
          ).join("") +
          allies.map((p, i) =>
            `<span class="fx-rage-spy-echo" ${styleAt(p, `--rage-i:${i};`)}>${Art.icon("dodge-up", 32)}</span>` +
            markAt(p, "闪避↑1/3", "spy-sub", i, 0, -80)
          ).join("");
        break;
      }
      case "blue_rogue": {
        const ally = allyTargets[0] || actor;
        special =
          `<span class="fx-rage-rogue-cake" ${styleAt(ally)}></span>` +
          icon(ally, "heart", "rogue-heal", 0, 34) +
          icon(ally, "reflect", "rogue-reflect", 1, 48) +
          `<span class="fx-rage-rogue-taunt" ${styleAt(ally)}>${Art.icon("taunt", 34)}</span>` +
          `<span class="fx-rage-rogue-plus" ${styleAt(ally)}>+3</span>` +
          markAt(ally, "蛋糕陷阱 · 反伤附持续伤害", "rogue-tag", 0, 0, -108) +
          `<span class="fx-rage-rogue-drip" ${styleAt(ally, "--rage-i:0;")}></span><span class="fx-rage-rogue-drip d2" ${styleAt(ally, "--rage-i:1;")}></span>` +
          sparks(ally, 8, 116, "rogue-sprinkles", 0.4);
        break;
      }
      case "blue_sharpshooter": {
        const cover = allyTargets.slice(0, 2);
        special =
          icon(actor, "follow-up", "sniper-caster", 0, 50) +
          markAt(actor, "伏击·怒", "sniper-tag", 0, 0, -86) +
          cover.map((p, i) =>
            `<span class="fx-rage-sniper-scope" ${styleAt(p, `--rage-i:${i};`)}><i></i><i></i></span>` +
            icon(p, "counter", "sniper-crest", i, 48) +
            `<span class="fx-rage-sniper-wing w1" ${styleAt(p, `--rage-i:${i};`)}></span><span class="fx-rage-sniper-wing w2" ${styleAt(p, `--rage-i:${i};`)}></span>` +
            ring(p, "sniper-ring", i, 132) +
            markAt(p, "伏击保护 · 半伤反击", "sniper-sub", i, 0, -102)
          ).join("") + sparks(actor, 7, 108, "sniper-sparks", 0.3);
        break;
      }
      default:
        break;
    }

    return (
      `<span class="fx-rage-veil"></span>` +
      `<span class="fx-rage-banner">` +
        `<span class="fx-rage-portrait">${Art.birdSvg(event.birdId)}<span class="fx-rage-mini-glyph">${Art.icon(meta.glyph, 21)}</span></span>` +
        `<span class="fx-rage-copy"><small>${esc(event.className)} · 职业怒气技</small><strong>${esc(event.name)}</strong><span class="fx-rage-subtitle">${esc(meta.subtitle)}</span></span>` +
        `<span class="fx-rage-emblem">${Art.icon(meta.glyph, 36)}</span>` +
      `</span>` +
      `<span class="fx-rage-motif" data-rage-motif="${esc(event.classId)}">${special}</span>` +
      `<span class="fx-rage-vignette"></span>`
    );
  }

  function spawn(event, env) {
    const meta = META[event.classId];
    if (!meta) return;
    const html = build(event, env);
    if (!html) return;
    const node = document.createElement("div");
    node.className = `fx-ultimate fx-rage-ultimate fx-rage-${event.classId}`;
    node.dataset.classRage = event.classId;
    node.dataset.classRageName = event.name || "";
    node.dataset.rageTheme = meta.subtitle;
    node.style.setProperty("--rage-main", meta.main);
    node.style.setProperty("--rage-soft", meta.soft);
    node.style.setProperty("--rage-glow", meta.glow);
    node.innerHTML = html;
    env.layer.appendChild(node);
    setTimeout(() => node.remove(), 3500);
  }

  window.ClassRageFx = { ORDER, META, build, spawn };
})();
