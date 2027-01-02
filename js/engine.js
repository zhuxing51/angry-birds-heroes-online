/* 愤怒的小鸟英雄传 · 桌游网页版 — 规则引擎
 * 纯逻辑、无 DOM 依赖；浏览器挂到 window.HeroesEngine，Node 可直接 require 做测试。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./data.js"));
  else root.HeroesEngine = factory(root.HeroesData);
})(typeof globalThis !== "undefined" ? globalThis : this, function (DATA) {
  "use strict";

  const RAGE_MAX = 30;
  const FLAG_HP = 60;
  const BUFF_TYPES = new Set([
    "atkUp",
    "mitigation",
    "dodgeUp",
    "reflect",
    "counter",
    "ward",
    "regen",
    "lifesteal",
    "debuffImmune",
    "mirror",
    "energize",
    "frostThorns",
    "sacrifice",
    "cover",
    "reflectDebuff",
    "suppress",
    "maxHpBoost",
    "damageAura",
    "martyr",
    "resonance",
    "pursuit"
  ]);
  const DEBUFF_TYPES = new Set([
    "atkDown",
    "atkMinus",
    "vuln",
    "stun",
    "freeze",
    "accuracyDown",
    "impatient",
    "spread",
    "followUp",
    "hitHeal",
    "taunt",
    "dot",
    "leech"
  ]);
  const FLAG_STATUS_TYPES = new Set(["vuln", "mitigation", "spread", "followUp", "hitHeal"]);
  const CONTROL_TYPES = new Set(["stun", "freeze"]);

  const STATUS_NAMES = {
    atkUp: "攻击提升",
    atkDown: "攻击下降",
    atkMinus: "虚弱",
    dot: "持续伤害",
    leech: "吸血",
    vuln: "易伤",
    mitigation: "免伤",
    stun: "眩晕",
    freeze: "冰冻",
    taunt: "嘲讽",
    reflect: "反伤",
    counter: "反击",
    regen: "持续回复",
    lifesteal: "吸血",
    hitHeal: "受击回血",
    followUp: "追击标记",
    spread: "火花传递",
    accuracyDown: "命中下降",
    dodgeUp: "闪避提升",
    debuffImmune: "免疫减益",
    ward: "先祖保佑",
    frostThorns: "严寒障碍",
    sacrifice: "献身",
    cover: "伏击保护",
    pursuit: "结伙",
    mirror: "镜子影像",
    energize: "充能",
    reflectDebuff: "碰不得",
    suppress: "火力压制",
    impatient: "焦躁",
    maxHpBoost: "生命上限提升",
    resonance: "欢乐共鸣",
    damageAura: "治愈光环",
    martyr: "治愈之盾"
  };

  function createRng(seed) {
    let t = (Number(seed) || 1) >>> 0;
    return function rng() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function d6(rng) {
    return Math.min(6, Math.max(1, Math.floor((rng ? rng() : Math.random()) * 6) + 1));
  }

  function pctText(value) {
    const map = { [1 / 6]: "1/6", [1 / 4]: "1/4", [1 / 3]: "1/3", [1 / 2]: "1/2", [2 / 3]: "2/3", [3 / 4]: "3/4", [1]: "1" };
    const key = Object.keys(map).find((item) => Math.abs(Number(item) - value) < 0.0001);
    return key ? map[key] : `${Math.round(value * 100)}%`;
  }

  function statusLabel(status) {
    let label;
    switch (status.type) {
      case "atkUp":
        label = `攻↑${pctText(status.pct)}`;
        break;
      case "atkDown":
        label = `攻↓${pctText(status.pct)}`;
        break;
      case "vuln":
        label = `易伤${pctText(status.pct)}`;
        break;
      case "mitigation":
        label = `免伤${pctText(status.pct)}`;
        break;
      case "atkMinus":
        label = `虚弱-${status.base}/${status.bonus}${status.blockBasic ? "·封普攻" : ""}`;
        break;
      case "dot":
        label = `持续伤害-${status.profile ? status.profile[0] : 0}/${status.profile ? status.profile[1] : 0}${status.blockBasic ? "·封普攻" : ""}`;
        break;
      case "leech":
        label = `吸血-${status.profile ? status.profile[0] : 0}/${status.profile ? status.profile[1] : 0}`;
        break;
      case "reflect":
        label = `反伤${status.hits}×${status.profile[0]}/${status.profile[1]}`;
        break;
      case "counter":
        label = status.mode === "charged" ? "反击·蓄力" : "反击";
        break;
      case "regen":
        label = `回复${status.profile[0]}/${status.profile[1]}`;
        break;
      case "lifesteal":
        label = `吸血${status.profile[0]}/${status.profile[1]}`;
        break;
      case "hitHeal":
        label = `受击方回血${status.profile[0]}/${status.profile[1]}`;
        break;
      case "followUp":
        label = `受击追加${status.profile[0]}/${status.profile[1]}`;
        break;
      case "dodgeUp":
        label = `闪避↑${pctText(status.pct)}`;
        break;
      case "accuracyDown":
        label = `命中↓${pctText(status.pct)}`;
        break;
      case "maxHpBoost":
        label = `生命上限+${status.amount}`;
        break;
      case "pursuit":
        label = "结伙";
        break;
      default:
        label = STATUS_NAMES[status.type] || status.type;
    }
    return status.undispellable ? `${label}·固` : label;
  }

  /** 状态还剩几个“该单位回合”才到期（当前回合仍生效时至少显示 1）。 */
  function statusTurnsLeft(state, target, status) {
    if (!state || !target || !status || status.expiresAfter == null) return 0;
    if (status.expiresAfter <= state.turn) return 0;
    let firstTurn = state.turn;
    if ((firstTurn - 1) % 2 !== target.side) firstTurn += 1;
    let count = Math.floor((status.expiresAfter - firstTurn) / 2) + 1;
    // 在目标自己的回合刚挂上的状态：当前回合不额外算进“还剩 N 回合”。
    if (state.activeSide === target.side && status.appliedTurn === state.turn) count -= 1;
    return Math.max(0, count);
  }

  /** 退场复活倒计时：还要经过几个己方回合（0 表示下个己方回合开始时归队）。 */
  function reviveTurnsLeft(state, unit) {
    if (!state || !unit || !unit.down) return 0;
    let firstOwnTurn = state.turn;
    if ((firstOwnTurn - 1) % 2 !== unit.side) firstOwnTurn += 1;
    const ownTurnStartsUntilReturn = Math.max(1, Math.floor((unit.reviveTurn - firstOwnTurn) / 2) + 1);
    return Math.max(0, ownTurnStartsUntilReturn - 1);
  }

  function unitName(state, id) {
    const unit = id && state ? getTarget(state, id) : null;
    return unit ? unit.name : "原来源";
  }

  /** 状态的具体效果说明（供状态芯片点击弹层、图鉴和文档使用）。 */
  function statusDescription(status, state, target) {
    if (!status) return "";
    const pct = pctText(status.pct);
    const profile = status.profile ? `${status.profile[0]}/${status.profile[1]}` : "";
    switch (status.type) {
      case "atkUp":
        return `攻击时把伤害公式的整数攻击量提高 ${pct}：/ 后的阈值 1–3 舍去、4–5 进 1，得到本次攻击量；上升量按四舍五入取整数，加在基础伤害上，/ 后的追加阈值不变。`;
      case "atkDown":
        return `攻击时把伤害公式的整数攻击量降低 ${pct}：/ 后的阈值 1–3 舍去、4–5 进 1，得到本次攻击量；下降量按四舍五入取整数，从基础伤害中减去，/ 后的追加阈值不变。`;
      case "atkMinus":
        return `攻击公式降低 ${status.base || 0}/${status.bonus || 0}（基础减 ${status.base || 0}，追加阈值减 ${status.bonus || 0}）${status.blockBasic ? "；并且无法使用普通攻击。" : "。"}`;
      case "dot": {
        const source = status.sourceId && state ? getTarget(state, status.sourceId) : null;
        return `持续伤害：该鸟每个己方回合开始时掷骰承受 ${status.hits || 1} 次 ${profile} 点伤害${source ? `（施加者：${source.name}）` : ""}${status.blockBasic ? "；持有期间无法使用普通攻击。" : "。"}`;
      }
      case "leech": {
        const source = status.sourceId && state ? getTarget(state, status.sourceId) : null;
        return `目标每个己方回合开始时受到持续伤害：掷骰承受 ${status.hits || 1} 次 ${profile} 点伤害；结算后${source ? ` ${source.name} ` : "状态来源"}回复等量实际伤害的生命。`;
      }
      case "vuln":
        return `受到攻击时，先按攻击公式掷出具体伤害，再把这个具体伤害乘以 ${Number((1 + (status.pct || 0)).toFixed(3))}（易伤 ${pct}）换算成新的骰子公式，并按新公式再掷一次。`;
      case "mitigation":
        return `受到攻击时，先按攻击公式掷出具体伤害，再把这个具体伤害乘以 ${Number((1 - (status.pct || 0)).toFixed(3))}（免伤 ${pct}）换算成新的骰子公式，并按新公式再掷一次。`;
      case "stun":
      case "freeze":
        return "控制状态：不能使用普通攻击、技能、蓄力或辣椒技（无法行动）；被动的反伤、反击仍可能触发。";
      case "taunt": {
        const source = status.sourceId && state ? getTarget(state, status.sourceId) : null;
        const sourceText = source && isAlive(source) ? `「${source.name}」` : "原嘲讽来源（已倒下或不在场时嘲讽不生效）";
        if (isProtectiveTaunt(status, target)) {
          return `保护性嘲讽（增益）：己方单位给自己或友方施加的嘲讽。对方攻击时必须优先选择带有此嘲讽的目标：每个目标组必须优先包含所有带嘲讽的敌方单位，剩余目标位才可选其他单位（目标位不足时只能从带嘲讽的目标中选）。${source ? `施加者：${sourceText}。` : ""}`;
        }
        return `胁迫性嘲讽（减益）：敌方单位给目标施加的嘲讽。来源：${sourceText}。被嘲讽的单位攻击时必须优先攻击给它挂嘲讽的来源：单目标攻击只能攻击来源；多目标攻击的每个目标组必须优先安排所有来源，剩余目标位才可选其他敌人（目标位不足时只能从来源中选）。`;
      }
      case "reflect": {
        let text = `受击后对攻击者造成 ${status.hits || 1} 次 ${profile} 伤害${status.weakenOnReflect ? "；并使攻击者获得持续伤害 -1/2，持续 3 回合" : ""}`;
        if (status.afterReflect) {
          const follow = status.afterReflect;
          const followProfile = follow.profile ? `${follow.profile[0]}/${follow.profile[1]}` : "";
          text += `；触发反伤后还会对攻击者追加 ${follow.hits || 1}×${followProfile} 伤害`;
          if (follow.status && follow.status.type === "vuln") {
            text += `，并使其获得易伤 ${pctText(follow.status.pct)}，持续 ${follow.turns == null ? 1 : follow.turns} 回合`;
          }
        }
        return `${text}。反伤不会继续触发反伤或反击。`;
      }
      case "counter":
        return status.mode === "charged"
          ? "受击后用蓄力攻击回敬攻击者（不会无限连锁）。"
          : "受击后用普通攻击回敬攻击者（不会无限连锁）。";
      case "regen":
        return `己方回合开始时掷骰回复 ${status.hits || 1} 次，每次 ${profile}，回复自身生命。`;
      case "lifesteal":
        return `造成伤害后掷骰 ${status.hits || 1} 次，每次 ${profile}，回复自身等量生命。`;
      case "hitHeal":
        return `该鸟每次受击时，攻击者掷骰回复生命：${profile}。`;
      case "followUp":
        return `该鸟每次因攻击受到伤害后，额外受到 ${status.hits || 1} 次 ${profile} 伤害。`;
      case "spread":
        return `该鸟因攻击受到伤害时，把该次伤害的 ${pctText(status.fraction)} 传给己方全体其他鸟与旗帜。`;
      case "accuracyDown":
        return `攻击前命中判定降低 ${pct}：掷 d6，点数 ≤ 命中↓与对方闪避↑合计×6 时整次攻击被闪避。`;
      case "impatient":
        return "持有期间无法使用「蓄力」行动；已经蓄好的力不会被取消，仍可释放蓄力普攻。";
      case "dodgeUp":
        return `被攻击时闪避率提高 ${pct}：攻击方掷 d6，点数 ≤ 命中↓与闪避↑合计×6 时整次攻击被闪避。`;
      case "debuffImmune":
        return "不会获得新的敌方减益；已经存在的减益不会被这个状态移除。";
      case "ward":
        return `每次受击时使攻击者获得攻↓${pct}，持续 ${status.effectTurns || status.turns || 3} 回合。`;
      case "frostThorns":
        return `每次受击时，按 d6 ≤ ${status.chance || 1} 的概率使攻击者冰冻 1 回合。`;
      case "sacrifice":
        return `该鸟受到攻击时，伤害改由「${unitName(state, status.guardId)}」承担；免伤等防御仍按该鸟的状态计算。`;
      case "cover":
        return `该鸟被神射手「${unitName(state, status.counterId)}」选中：仍代替神射手承受攻击；同时只要该鸟受到直接攻击命中（溅射、传导等伤害传递不算），神射手就以普通攻击反击攻击者（伤害 ×${status.counterFactor == null ? 1 / 2 : status.counterFactor}）。`;
      case "pursuit": {
        const source = status.sourceId && state ? getTarget(state, status.sourceId) : null;
        return `增益「结伙」：${source ? `由「${source.name}」施加` : "由炸弹黑施加"}。携带者每次完成攻击后，${source ? `「${source.name}」` : "炸弹黑"}会追击该次攻击的主目标一次普通攻击；每次攻击只结算一次，不要求目标颜色，也不会由这次追击继续递归触发结伙。来源倒下或不在场时不触发。`;
      }
      case "mirror":
        return `普通攻击被复制一次，复制攻击的伤害 ×${status.factor == null ? 0.5 : status.factor}；复制不会继续触发复制。`;
      case "energize":
        return "攻击命中至少 1 个目标时，己方获得等同于命中目标数的怒气；每个被命中的敌方小鸟各有 1/6 概率眩晕 1 回合。";
      case "reflectDebuff":
        return "受到敌人施加的减益时，把该减益反弹给施加者；反弹不会来回循环。";
      case "suppress":
        return "敌方小鸟带着攻↓发动攻击后，每个火力压制使它受到 1 点伤害。";
      case "maxHpBoost":
        return `最大生命提高 ${status.amount || "一定数值"}（增加量由基础生命×${pctText(status.pct || 0)}换算成骰子公式后掷骰判定）；不会自动回复当前生命，到期后最大生命还原并截断当前生命。`;
      case "resonance":
        return `己方回合开始时，按“敌方全体鸟已损生命总和”（不计旗帜）的 ${pctText(status.fraction || 1 / 6)} 换算成骰子公式后掷骰回复，不向上取整。例：已损合计 6 点→1/0 固定回 1 点；1 点→0/1 掷出 1 才回 1 点。`;
      case "damageAura":
        return "己方任意小鸟造成伤害时，己方全体各掷一次骰子判定回复：把该次伤害的 1/6 换算成骰子公式，不向上取整。例如造成 1 点伤害时每人掷 d6，掷出 1 才回复 1 点。";
      case "martyr":
        return "只有持有治愈之盾的友方受到攻击伤害时才会触发：其他持有治愈之盾的友方各自掷一次骰子，判定回复失血量的 1/6（按骰子公式，不向上取整；如失血 1 点掷出 1 才回复 1 点）。没有治愈之盾的友方不参与回血，未持有治愈之盾的友方受伤也不会触发。";
      default:
        return STATUS_NAMES[status.type] ? `${STATUS_NAMES[status.type]}：按牌面与状态标签结算。` : "暂未收录这个状态的详细说明。";
    }
  }

  function normalizeProfile(profile) {
    if (Array.isArray(profile)) {
      return normalizeProfile({ base: profile[0], bonus: profile[1] });
    }
    let base = Number(profile && profile.base) || 0;
    let bonus = Number(profile && profile.bonus) || 0;
    if (bonus < 0) bonus = 0;
    if (base < 0) base = 0;
    if (bonus > 0) {
      base += Math.floor(bonus / 6);
      bonus %= 6;
      if (bonus === 0) {
        /* deterministic bonus already folded into base */
      }
    }
    return { base, bonus };
  }

  function profilePower(profile) {
    // Nominal maximum of one hit: base, plus 1 when a positive bonus chance exists.
    return profile.base + (profile.bonus > 0 ? 1 : 0);
  }

  function scaleProfile(profile, factor) {
    const p = normalizeProfile(profile);
    if (Math.abs(factor - 1) < 1e-9) return p;
    const scaled = Math.max(0, profilePower(p) * Math.max(0, factor));
    if (scaled <= 0.0001) return { base: 0, bonus: 0 };
    let base = Math.floor(scaled + 1e-9);
    let frac = scaled - base;
    let bonus = Math.round(frac * 6);
    if (bonus >= 6) {
      base += 1;
      bonus = 0;
    }
    return normalizeProfile({ base, bonus });
  }

  function profileText(profile) {
    const p = normalizeProfile(profile);
    if (p.base === 0 && p.bonus === 0) return "0";
    if (p.base === 0) return `0/${p.bonus}`;
    if (p.bonus === 0) return `${p.base}/0`;
    return `${p.base}/${p.bonus}`;
  }

  function createGame(options) {
    const opts = options || {};
    const playerTeam = (opts.playerTeam || []).slice(0, 3);
    const enemyTeam = (opts.enemyTeam || []).slice(0, 3);
    if (playerTeam.length !== 3 || enemyTeam.length !== 3) throw new Error("双方必须各有 3 只出战小鸟");
    const units = [];
    [playerTeam, enemyTeam].forEach((team, side) => {
      team.forEach((entry, slot) => units.push(makeUnit(side, slot, entry)));
    });
    const flagHp = opts.flagHp || FLAG_HP;
    const state = {
      version: 1,
      mode: opts.mode || "ai",
      difficulty: opts.difficulty || "normal",
      seed: opts.seed || Date.now(),
      turn: 1,
      activeSide: 0,
      actionsThisTurn: 0,
      units,
      flags: [makeFlag(0, flagHp), makeFlag(1, flagHp)],
      links: [],
      rage: [0, 0],
      over: false,
      winner: null,
      log: [],
      events: [],
      logSeq: 0
    };
    log(state, "双方亮出阵容，掷骰开始！先手玩家的第一回合只能行动 1 只鸟。带「·固」的状态到期前不可驱散。", "sys");
    emit(state, "turn", { side: 0, turn: 1 });
    return state;
  }

  function makeUnit(side, slot, entry) {
    const bird = DATA.birdsById[entry.birdId];
    const cls = DATA.byId[entry.classId];
    if (!bird || !cls) throw new Error("未知的小鸟或职业");
    return {
      id: `u${side}_${slot}`,
      kind: "bird",
      side,
      slot,
      birdId: bird.id,
      classId: cls.id,
      name: bird.name,
      className: cls.name,
      color: bird.color,
      hp: bird.hp,
      maxHp: bird.hp,
      charged: false,
      acted: false,
      down: false,
      reviveTurn: 0,
      statuses: []
    };
  }

  function makeFlag(side, hp) {
    return {
      id: `flag_${side}`,
      kind: "flag",
      side,
      name: side === 0 ? "我方旗帜" : "敌方旗帜",
      hp,
      maxHp: hp,
      statuses: []
    };
  }

  function emit(state, type, payload) {
    state.events.push(Object.assign({ type }, payload || {}));
  }

  function log(state, text, tone) {
    state.logSeq += 1;
    state.log.push({ id: state.logSeq, text, tone: tone || "info", turn: state.turn });
    if (state.log.length > 180) state.log.splice(0, state.log.length - 180);
  }

  function getTarget(state, id) {
    if (!id) return null;
    return state.units.find((u) => u.id === id) || state.flags.find((f) => f.id === id) || null;
  }

  function isAlive(target) {
    return !!target && target.hp > 0 && !target.down;
  }

  function getAliveBirds(state, side) {
    return state.units
      .filter((u) => u.side === side && !u.down && u.hp > 0)
      .sort((a, b) => a.slot - b.slot);
  }

  /** 己方存活小鸟 + 己方旗帜（旗帜也可被己方技能选中、接收状态与治疗）。 */
  function getAliveSideUnits(state, side) {
    const list = getAliveBirds(state, side);
    const flag = state.flags[side];
    if (flag && flag.hp > 0) list.push(flag);
    return list;
  }

  function hasStatus(target, type) {
    return !!target && target.statuses.some((s) => s.type === type);
  }

  /**
   * 嘲讽有两面：
   * - 自己/友方给自己或友方上的嘲讽是增益（保护性嘲讽）：敌方必须优先攻击带此嘲讽的目标。
   * - 敌方给目标上的嘲讽是减益（胁迫性嘲讽）：被嘲讽者必须优先攻击嘲讽来源。
   * 以施加时来源阵营与目标阵营是否相同区分。
   */
  function isProtectiveTaunt(status, target) {
    if (!status || status.type !== "taunt") return false;
    const targetSide = target && target.side != null ? target.side : status.targetSide;
    return targetSide != null && status.sourceSide != null && status.sourceSide === targetSide;
  }

  function isBuffStatus(status, target) {
    return !!status && (BUFF_TYPES.has(status.type) || isProtectiveTaunt(status, target));
  }

  function isDebuffStatus(status, target) {
    if (!status) return false;
    return status.type === "taunt" ? !isProtectiveTaunt(status, target) : DEBUFF_TYPES.has(status.type);
  }

  function hasDebuff(target) {
    return !!target && target.statuses.some((s) => isDebuffStatus(s, target));
  }

  function isControlled(target) {
    return !!target && target.statuses.some((s) => CONTROL_TYPES.has(s.type));
  }

  /** 胁迫性嘲讽（敌方给目标上的减益）：被嘲讽者必须优先攻击给它挂嘲讽的来源。 */
  function getTaunters(state, attacker) {
    if (!attacker) return [];
    const unit = typeof attacker === "string" ? getTarget(state, attacker) : attacker;
    if (!unit || unit.kind !== "bird" || !isAlive(unit)) return [];
    const sources = [];
    unit.statuses
      .filter((s) => isDebuffStatus(s, unit) && s.type === "taunt")
      .forEach((status) => {
        if (!status.sourceId) return;
        const source = getTarget(state, status.sourceId);
        if (source && source.kind === "bird" && isAlive(source) && source.side !== unit.side && !sources.some((u) => u.id === source.id)) {
          sources.push(source);
        }
      });
    return sources;
  }

  /** 所有存活的敌方目标（不按嘲讽过滤；嘲讽通过“必须包含嘲讽来源”的约束处理）。 */
  function getEnemyTargets(state, attackerSide) {
    return getAllEnemyTargets(state, attackerSide);
  }

  function tauntSourceIds(state, attacker) {
    return getTaunters(state, attacker).map((unit) => unit.id);
  }

  /** 保护性嘲讽（己方给己方上的增益）：攻击方的敌方目标中带嘲讽者，必须优先被攻击。 */
  function getProtectedTauntTargets(state, attacker) {
    if (!attacker) return [];
    return getAllEnemyTargets(state, attacker.side).filter(
      (target) => target && isAlive(target) && target.statuses.some((status) => isProtectiveTaunt(status, target))
    );
  }

  function canCompleteTauntGroup(tankIds, sourceIds, chosenIds, groupSize) {
    if (!groupSize || groupSize <= 0) return true;
    const chosen = chosenIds || [];
    if (chosen.length > groupSize) return false;
    const P = tankIds || [];
    const S = (sourceIds || []).filter((id) => !P.includes(id));
    if (!P.length && !S.length) return true;
    const has = (id) => chosen.includes(id);
    const remaining = groupSize - chosen.length;
    if (P.length >= groupSize) {
      // 保护性嘲讽目标已占满/超过目标位：整组只能从这些保护性目标中选。
      const chosenP = P.filter(has).length;
      return chosenP + remaining >= groupSize;
    }
    // 先保证所有保护性目标都进入目标组；剩余目标位再优先安排胁迫性嘲讽的来源。
    const missingP = P.filter((id) => !has(id)).length;
    const requiredSources = Math.min(S.length, groupSize - P.length);
    const chosenSources = S.filter(has).length;
    const missingSources = Math.max(0, requiredSources - chosenSources);
    return missingP + missingSources <= remaining;
  }

  function isTauntGroupValid(state, attacker, targetIds, groupSize) {
    if (!attacker || !groupSize) return true;
    const chosen = targetIds || [];
    if (chosen.length !== groupSize) return false;
    const tanks = getProtectedTauntTargets(state, attacker).map((u) => u.id);
    const sources = tauntSourceIds(state, attacker);
    return canCompleteTauntGroup(tanks, sources, chosen, groupSize);
  }

  /**
   * 合法目标同时考虑：
   * - 保护性嘲讽目标（对方带嘲讽增益）必须优先进入每个目标组；
   * - 胁迫性嘲讽来源（自己被对方嘲讽）也必须优先进入目标组。
   * 目标位不足时先保证保护性目标，再安排胁迫性来源。
   */
  function filterTargetsForTaunt(state, attacker, targets, step, chosenIds, groupStart, groupSize) {
    if (!attacker || attacker.kind !== "bird" || !step || !step.startsWith("enemy")) return targets;
    const sources = tauntSourceIds(state, attacker);
    const tanks = getProtectedTauntTargets(state, attacker).map((unit) => unit.id);
    if (!sources.length && !tanks.length) return targets;
    const groupChosen = (chosenIds || []).slice(groupStart, groupStart + (groupSize || 0));
    return targets.filter((target) => canCompleteTauntGroup(tanks, sources, groupChosen.concat(target.id), groupSize));
  }

  function getAllEnemyTargets(state, attackerSide) {
    const enemySide = 1 - attackerSide;
    const targets = getAliveBirds(state, enemySide).slice();
    const flag = state.flags[enemySide];
    if (flag && flag.hp > 0) targets.push(flag);
    return targets;
  }

  function getRawTargetSteps(spec) {
    return ((spec && spec.targetSteps) || []).filter((step) => step !== "none");
  }

  function getAttackInstances(step) {
    const groups = step.groups && step.groups.length ? step.groups : [{ hits: step.hits == null ? 1 : step.hits, profile: step.profile }];
    const instances = [];
    groups.forEach((group) => {
      const hits = Math.max(1, group.hits == null ? 1 : group.hits);
      for (let i = 0; i < hits; i += 1) instances.push({ profile: group.profile });
    });
    return instances;
  }

  function attackInstanceCount(step) {
    return getAttackInstances(step).length;
  }

  function getPlanMode(spec) {
    const steps = (spec && spec.execute) || [];
    if (steps.some((step) => step.type === "allAlliesAttack")) return "allAlliesAttack";
    const raw = getRawTargetSteps(spec);
    if (raw.length && raw[0] === "ally" && steps.some((step) => step.type === "allyAttack")) return "allyAttack";
    return "static";
  }

  function maxPrimaryAttackCount(spec) {
    if (getPlanMode(spec) !== "static") return 0;
    let max = 0;
    for (const step of (spec && spec.execute) || []) {
      if (step.type === "attack" && (step.target == null || step.target === "t0")) {
        max = Math.max(max, attackInstanceCount(step));
      }
    }
    return max;
  }

  /**
   * 静态目标流程：把开头的 enemy 目标扩展为 N 个，供 N×B/C（攻击 N 个不同目标）使用。
   * 例如 3×0/4 的目标流程是 [enemy, enemyDistinct, enemyDistinct]。
   */
  function expandStaticTargetSteps(spec) {
    const raw = getRawTargetSteps(spec);
    if (getPlanMode(spec) !== "static") return raw.slice();
    const maxAttacks = maxPrimaryAttackCount(spec);
    if (maxAttacks <= 1 || raw[0] !== "enemy") return raw.slice();
    let leading = 0;
    while (leading < raw.length && raw[leading].startsWith("enemy")) leading += 1;
    if (maxAttacks <= leading) return raw.slice();
    return raw.slice(0, leading).concat(Array(maxAttacks - leading).fill("enemyDistinct"), raw.slice(leading));
  }

  /**
   * 实际可选目标不足时，每组敌方目标只保留现有目标（最多该组原本的数量）。
   * 例如 3×0/4 对面只剩 2 个目标时，展开为 [enemy, enemyDistinct]。
   * 也支持「先选友方、再从敌方最多选 3 个目标」这类分组静态目标。
   */
  function effectiveStaticTargetSteps(state, actor, spec) {
    const raw = getRawTargetSteps(spec);
    if (getPlanMode(spec) !== "static") return raw.slice();
    if (!raw.some((step) => step.startsWith("enemy"))) return raw.slice();
    const maxAttacks = maxPrimaryAttackCount(spec);
    const available = getAllEnemyTargets(state, actor.side).length;
    const result = [];
    let firstEnemyGroup = true;
    for (let index = 0; index < raw.length;) {
      if (!raw[index].startsWith("enemy")) {
        result.push(raw[index]);
        index += 1;
        continue;
      }
      let end = index;
      while (end < raw.length && raw[end].startsWith("enemy")) end += 1;
      const group = raw.slice(index, end);
      let desired = group.length;
      if (firstEnemyGroup) desired = Math.max(desired, maxAttacks);
      firstEnemyGroup = false;
      if (desired <= 1) {
        result.push(...group);
        index = end;
        continue;
      }
      const actualSize = Math.min(desired, available);
      if (actualSize > 0) {
        const kept = group.slice(0, Math.min(group.length, actualSize));
        const extended = Array(Math.max(0, actualSize - kept.length)).fill("enemyDistinct");
        result.push(...kept, ...extended);
      }
      index = end;
    }
    return result;
  }

  function getRequiredTargetSteps(spec) {
    return expandStaticTargetSteps(spec);
  }

  /** 需要目标友方亲自执行攻击，或技能明确限制友方目标的，只能选小鸟、不能选旗帜。 */
  function specRequiresBirdAlly(spec) {
    if (spec && spec.noFlagTarget) return true;
    return ((spec && spec.execute) || []).some(
      (step) => (step.type === "allyAttack" && (step.ally === "t0" || step.ally == null)) || (step.type === "special" && step.name === "growthRageAttack")
    );
  }

  function getValidTargetsForStep(state, actor, stepType, chosenIds, spec) {
    const chosen = chosenIds || [];
    const distinct = /Distinct$/.test(stepType);
    const base = stepType.replace(/Distinct$/, "");
    let list = [];
    if (base === "enemy") {
      list = getEnemyTargets(state, actor.side);
    } else if (base === "ally") {
      list = getAliveSideUnits(state, actor.side);
      if (chosen.length === 0 && specRequiresBirdAlly(spec)) list = list.filter((target) => target.kind === "bird");
    } else if (base === "allyOther") {
      list = getAliveSideUnits(state, actor.side).filter((u) => (actor.kind === "bird" ? u.id !== actor.id : true));
      if (specRequiresBirdAlly(spec)) list = list.filter((target) => target.kind === "bird");
    } else if (base === "enemyBird") {
      list = getAliveBirds(state, 1 - actor.side);
    }
    if (distinct) list = list.filter((target) => !chosen.includes(target.id));
    return list;
  }

  function attackCountForSpec(spec) {
    if (!spec) return 0;
    if (spec.distribute) return spec.distribute.hits;
    let max = 0;
    for (const step of spec.execute || []) {
      if (step.type === "attack" && (step.target == null || step.target === "t0")) {
        max = Math.max(max, attackInstanceCount(step));
      }
    }
    return max;
  }

  function getAllyAttackPlans(state, spec, ally) {
    const cls = classOf(ally);
    let charged = !!ally.charged;
    return (spec.execute || [])
      .filter((step) => step.type === "allyAttack")
      .map((step) => {
        let useCharged = false;
        if (step.mode === "charge") useCharged = true;
        else if (step.mode === "basic" || step.forceBasic) useCharged = false;
        else useCharged = charged;
        const attackSpec = useCharged ? cls.charge : cls.attack;
        const available = getAllEnemyTargets(state, ally.side).length;
        const count = Math.min(attackCountForSpec(attackSpec), available);
        if (useCharged && step.mode !== "charge") charged = false;
        return { actorId: ally.id, count, useCharged };
      });
  }

  function getAllAlliesAttackPlans(state, spec, actor) {
    return getAliveBirds(state, actor.side).map((ally) => {
      const cls = classOf(ally);
      const useCharged = !!ally.charged;
      const attackSpec = useCharged ? cls.charge : cls.attack;
      const available = getAllEnemyTargets(state, ally.side).length;
      return { actorId: ally.id, count: Math.min(attackCountForSpec(attackSpec), available), useCharged };
    });
  }

  /**
   * 返回下一步需要选择的目标；没有更多目标时 done=true。
   * N×B/C 攻击会占用 N 个目标位，且同一段 N× 攻击内部必须是 N 个不同目标。
   * 对“目标执行一次攻击”类技能，会先选友方，再按该友方当前普攻/蓄力普攻的段数动态展开目标位。
   */
  function getTargetPrompt(state, actor, spec, actionKind, chosenIds) {
    const chosen = chosenIds || [];
    const raw = getRawTargetSteps(spec);
    const mode = getPlanMode(spec);
    const empty = (extra) =>
      Object.assign(
        { done: true, step: null, validTargets: [], total: chosen.length, groupStart: 0, groupSize: 0, multiAttack: false, tauntSources: tauntSourceIds(state, actor) },
        extra || {}
      );
    if (mode === "static") {
      const steps = effectiveStaticTargetSteps(state, actor, spec);
      const total = steps.length;
      const multiAttack = maxPrimaryAttackCount(spec) > 1;
      const step = steps[chosen.length] || null;
      if (!step) return empty({ total, multiAttack });
      let groupStart = chosen.length;
      let groupSize = 1;
      if (step.replace(/Distinct$/, "") === "enemy") {
        groupStart = chosen.length;
        while (groupStart > 0 && steps[groupStart - 1].replace(/Distinct$/, "") === "enemy") groupStart -= 1;
        let end = chosen.length;
        while (end < steps.length && steps[end].replace(/Distinct$/, "") === "enemy") end += 1;
        groupSize = Math.max(1, end - groupStart);
      }
      let validTargets = getValidTargetsForStep(state, actor, step, chosen, spec);
      if (step.replace(/Distinct$/, "") === "enemy" && groupSize > 1) {
        const groupChosen = chosen.slice(groupStart, groupStart + groupSize);
        validTargets = validTargets.filter((target) => !groupChosen.includes(target.id));
      }
      // 神射手主目标只是标记目标，真正的齐射目标在分配面板里再选；主目标选择本身不受嘲讽约束。
      const isDistributeMain = !!spec.distribute && chosen.length === 0;
      if (!isDistributeMain) {
        validTargets = filterTargetsForTaunt(state, actor, validTargets, step, chosen, groupStart, groupSize);
      }
      return {
        done: false,
        step,
        validTargets,
        total,
        groupStart,
        groupSize,
        multiAttack,
        tauntSources: tauntSourceIds(state, actor)
      };
    }
    if (mode === "allyAttack") {
      if (chosen.length === 0) {
        const step = raw[0] || "ally";
        return {
          done: false,
          step,
          validTargets: getValidTargetsForStep(state, actor, step, [], spec),
          total: null,
          groupStart: 0,
          multiAttack: false
        };
      }
      const ally = getTarget(state, chosen[0]);
      if (!ally || ally.kind !== "bird") return empty();
      const plans = getAllyAttackPlans(state, spec, ally);
      const total = 1 + plans.reduce((sum, plan) => sum + plan.count, 0);
      const multiAttack = plans.some((plan) => plan.count > 1);
      let offset = chosen.length - 1;
      let groupStart = 1;
      for (let groupIndex = 0; groupIndex < plans.length; groupIndex += 1) {
        const plan = plans[groupIndex];
        if (offset < plan.count) {
          const step = offset === 0 ? raw[1] || "enemy" : "enemyDistinct";
          const groupChosen = chosen.slice(groupStart, groupStart + offset);
          let validTargets = getValidTargetsForStep(state, actor, step, groupChosen, spec);
          validTargets = filterTargetsForTaunt(state, ally, validTargets, step, chosen, groupStart, plan.count);
          return {
            done: false,
            step,
            validTargets,
            total,
            groupStart,
            groupSize: plan.count,
            groupIndex,
            actorId: ally.id,
            actorName: ally.name,
            multiAttack,
            tauntSources: tauntSourceIds(state, ally)
          };
        }
        offset -= plan.count;
        groupStart += plan.count;
      }
      return empty({ total, multiAttack, tauntSources: tauntSourceIds(state, ally) });
    }
    if (mode === "allAlliesAttack") {
      const plans = getAllAlliesAttackPlans(state, spec, actor);
      const total = plans.reduce((sum, plan) => sum + plan.count, 0);
      const multiAttack = plans.some((plan) => plan.count > 1);
      let offset = chosen.length;
      let groupStart = 0;
      for (let groupIndex = 0; groupIndex < plans.length; groupIndex += 1) {
        const plan = plans[groupIndex];
        if (offset < plan.count) {
          const step = offset === 0 ? raw[0] || "enemy" : "enemyDistinct";
          const groupChosen = chosen.slice(groupStart, groupStart + offset);
          const planActor = getTarget(state, plan.actorId);
          let validTargets = getValidTargetsForStep(state, actor, step, groupChosen, spec);
          validTargets = filterTargetsForTaunt(state, planActor, validTargets, step, chosen, groupStart, plan.count);
          return {
            done: false,
            step,
            validTargets,
            total,
            groupStart,
            groupSize: plan.count,
            groupIndex,
            actorId: plan.actorId,
            actorName: planActor ? planActor.name : "",
            multiAttack,
            tauntSources: tauntSourceIds(state, planActor)
          };
        }
        offset -= plan.count;
        groupStart += plan.count;
      }
      return empty({ total, multiAttack });
    }
    return empty();
  }

  function buildDynamicAttackGroups(state, actor, spec, chosen) {
    const mode = getPlanMode(spec);
    if (mode === "allyAttack") {
      const ally = getTarget(state, chosen[0]);
      if (!ally) return [];
      let cursor = 1;
      return getAllyAttackPlans(state, spec, ally).map((plan) => {
        const targetIds = chosen.slice(cursor, cursor + plan.count);
        cursor += plan.count;
        return { actorId: plan.actorId, targetIds };
      });
    }
    if (mode === "allAlliesAttack") {
      let cursor = 0;
      return getAllAlliesAttackPlans(state, spec, actor).map((plan) => {
        const targetIds = chosen.slice(cursor, cursor + plan.count);
        cursor += plan.count;
        return { actorId: plan.actorId, targetIds };
      });
    }
    return null;
  }

  function primaryAttackGroupForSpec(spec, targets) {
    for (const step of (spec && spec.execute) || []) {
      if (step.type !== "attack" || step.target === "allEnemies") continue;
      const match = /^t(\d+)$/.exec(step.target || "t0");
      if (!match) continue;
      const start = Number(match[1]);
      return (targets || []).slice(start, start + attackInstanceCount(step));
    }
    return [];
  }

  function hasCompleteTargetSequence(state, actor, spec, actionKind) {
    const search = (chosen) => {
      const prompt = getTargetPrompt(state, actor, spec, actionKind, chosen);
      if (prompt.done) return true;
      return prompt.validTargets.some((option) => search(chosen.concat(option.id)));
    };
    return search([]);
  }

  function canUnitAct(state, unit) {
    if (!state || state.over || !unit || unit.kind !== "bird") return false;
    if (unit.side !== state.activeSide || unit.down || unit.hp <= 0 || unit.acted) return false;
    if (unit.statuses.some((s) => CONTROL_TYPES.has(s.type))) return false;
    if (state.turn === 1 && state.actionsThisTurn >= 1) return false;
    return true;
  }

  function eligibleUnits(state) {
    return state.units.filter((u) => u.side === state.activeSide && canUnitAct(state, u));
  }

  function classOf(unit) {
    return DATA.byId[unit.classId];
  }

  function getAvailableActions(state, unitId) {
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return [];
    const cls = classOf(unit);
    const bird = DATA.birdsById[unit.birdId];
    const baseOk = canUnitAct(state, unit);
    const reason = baseOk
      ? ""
      : state.over
        ? "对局已结束"
        : unit.side !== state.activeSide
          ? "还没轮到它"
          : unit.down
            ? "正在休整"
            : unit.acted
              ? "本回合已经行动"
              : isControlled(unit)
                ? "处于控制状态，无法行动"
                : state.turn === 1 && state.actionsThisTurn >= 1
                  ? "先手首回合只能行动一只鸟"
                  : "现在无法行动";
    const attackSpec = unit.charged ? cls.charge : cls.attack;
    const basicBlockedBy = unit.statuses.find((status) => status.blockBasic && (status.type === "dot" || status.type === "atkMinus"));
    const list = [
      {
        kind: "attack",
        name: attackSpec.name,
        desc: attackSpec.desc,
        targetSteps: getPlanMode(attackSpec) === "static" ? effectiveStaticTargetSteps(state, unit, attackSpec) : getRawTargetSteps(attackSpec),
        spec: attackSpec,
        enabled: baseOk && !basicBlockedBy,
        reason: !baseOk ? reason : basicBlockedBy ? `持有「${statusLabel(basicBlockedBy)}」：无法使用普通攻击` : "",
        charged: !!unit.charged
      },
      {
        kind: "skill",
        name: cls.skill.name,
        desc: cls.skill.desc,
        targetSteps: getPlanMode(cls.skill) === "static" ? effectiveStaticTargetSteps(state, unit, cls.skill) : getRawTargetSteps(cls.skill),
        spec: cls.skill,
        enabled: baseOk,
        reason: baseOk ? "" : reason
      },
      {
        kind: "chargeUp",
        name: "蓄力",
        desc: "消耗这只鸟本回合的行动。下一次普通攻击自动改用蓄力版本；阵亡时失去蓄力。",
        targetSteps: [],
        spec: null,
        enabled: baseOk && !unit.charged && !hasStatus(unit, "impatient"),
        reason: !baseOk ? reason : unit.charged ? "已经蓄力，下一次普通攻击会自动释放" : hasStatus(unit, "impatient") ? "处于「焦躁」：无法蓄力" : ""
      },
      {
        kind: "ultimate-bird",
        name: bird.ultimate.name,
        desc: bird.ultimate.desc,
        targetSteps: getPlanMode(bird.ultimate) === "static" ? effectiveStaticTargetSteps(state, unit, bird.ultimate) : getRawTargetSteps(bird.ultimate),
        spec: bird.ultimate,
        enabled: baseOk && state.rage[unit.side] >= RAGE_MAX,
        reason: !baseOk ? reason : state.rage[unit.side] < RAGE_MAX ? "需要 30 点怒气（一颗辣椒）" : "",
        cost: RAGE_MAX,
        sourceLabel: "角色大招"
      },
      {
        kind: "rage-class",
        name: cls.rage.name,
        desc: cls.rage.desc,
        targetSteps: getPlanMode(cls.rage) === "static" ? effectiveStaticTargetSteps(state, unit, cls.rage) : getRawTargetSteps(cls.rage),
        spec: cls.rage,
        enabled: baseOk && state.rage[unit.side] >= RAGE_MAX,
        reason: !baseOk ? reason : state.rage[unit.side] < RAGE_MAX ? "需要 30 点怒气（一颗辣椒）" : "",
        cost: RAGE_MAX,
        sourceLabel: "职业怒气技"
      }
    ];
    list.forEach((item) => {
      if (!item.enabled || !item.spec) return;
      const firstPrompt = getTargetPrompt(state, unit, item.spec, item.kind, []);
      if (!firstPrompt.done && !hasCompleteTargetSequence(state, unit, item.spec, item.kind)) {
        item.enabled = false;
        item.reason = "没有足够的目标可选";
        return;
      }
    });
    return list;
  }

  /* ───────────────────────────── 状态与数值 ───────────────────────────── */

  function baseStatusExpiry(state, targetSide, turns) {
    return state.turn + (targetSide === state.activeSide ? 2 * turns : 2 * turns - 1);
  }

  function removeStatusObject(state, target, status) {
    if (status.type === "maxHpBoost" && (target.kind === "bird" || target.kind === "flag")) {
      const baseHp = target.kind === "flag" ? FLAG_HP : DATA.birdsById[target.birdId].hp;
      target.maxHp = Math.max(baseHp, target.maxHp - (status.amount || 0));
      target.hp = Math.min(target.hp, target.maxHp);
    }
  }

  function purgeLinksWith(state, id) {
    state.links = state.links.filter((link) => link.a !== id && link.b !== id);
    state.units.concat(state.flags).forEach((u) => {
      u.statuses = u.statuses.filter((s) => {
        if (s.type === "sacrifice" && s.guardId === id) return false;
        if (s.type === "cover" && (s.coverId === id || s.counterId === id)) return false;
        return true;
      });
    });
  }

  function purgeUnitReferences(state, id) {
    state.units.concat(state.flags).forEach((u) => {
      u.statuses = u.statuses.filter((s) => {
        if (s.type === "sacrifice" && s.guardId === id) return false;
        if (s.type === "cover" && (s.coverId === id || s.counterId === id)) return false;
        return true;
      });
    });
    state.links = state.links.filter((l) => l.a !== id && l.b !== id);
  }

  function addStatus(state, target, rawStatus, turns, ctx, opts) {
    if (!target || !isAlive(target)) return null;
    const options = opts || {};
    const status = Object.assign({}, rawStatus);
    const type = status.type;
    if (!type) return null;
    status.undispellable = !!(options.undispellable || status.undispellable);
    const source = options.source || ctx.actor || null;
    const rng = ctx.rng;
    const sourceSide = source && source.side != null ? source.side : null;
    const targetSide = target.side;
    const incomingIsDebuff = type === "taunt" ? !(sourceSide != null && sourceSide === targetSide) : DEBUFF_TYPES.has(type);
    if (incomingIsDebuff && hasStatus(target, "debuffImmune") && !options.ignoreImmunity) {
      log(state, `${target.name} 处于「免疫减益」中，${STATUS_NAMES[type] || type} 被挡下。`, "info");
      emit(state, "immune", { targetId: target.id, label: STATUS_NAMES[type] || type });
      return null;
    }
    if (
      incomingIsDebuff &&
      hasStatus(target, "reflectDebuff") &&
      !options.noReflect &&
      source &&
      source.kind === "bird" &&
      isAlive(source) &&
      source.side !== target.side
    ) {
      log(state, `${target.name} 的「碰不得」将「${statusLabel(status)}」反弹给 ${source.name}。`, "good");
      emit(state, "bounce", { from: target.id, to: source.id, label: statusLabel(status) });
      return addStatus(state, source, rawStatus, turns, ctx, Object.assign({}, options, { source: target, noReflect: true }));
    }

    const lifeTurns = Math.max(1, turns || 2);
    const incomingSourceId = source ? source.id : null;
    // 同一只来源鸟对同一目标重复施加相同状态：只替换旧的这一份并刷新持续时间。
    // 不同来源鸟的同类状态可以叠加；控制类（眩晕/冰冻）例外，始终只保留一个最新控制。
    const isControl = CONTROL_TYPES.has(type);
    const existing = target.statuses.filter((s) =>
      isControl ? CONTROL_TYPES.has(s.type) : s.type === type && (s.sourceId || null) === incomingSourceId
    );
    existing.forEach((s) => removeStatusObject(state, target, s));
    target.statuses = target.statuses.filter((s) => !existing.includes(s));
    status.expiresAfter = baseStatusExpiry(state, target.side, lifeTurns);
    status.appliedTurn = state.turn;
    status.sourceSide = sourceSide;
    status.targetSide = targetSide;
    status.sourceId = incomingSourceId;
    if (type === "sacrifice") status.guardId = source ? source.id : null;
    if (type === "cover") {
      status.coverId = source ? source.id : null;
      status.counterId = source ? source.id : null;
    }
    if (type === "ward") status.effectTurns = status.effectTurns || status.turns || 3;
    if (type === "maxHpBoost" && (target.kind === "bird" || target.kind === "flag")) {
      const baseHp = target.kind === "flag" ? FLAG_HP : DATA.birdsById[target.birdId].hp;
      const boostProfile = damageProfileFromConcrete(baseHp, status.pct || 0);
      const boostRoll = rollProfile(state, boostProfile, rng, { label: "生命上限提升", targetId: target.id, rollKind: "statusRoll" });
      status.amount = Math.max(1, boostRoll.total);
      status.boostDice = boostRoll.dice.slice();
      status.boostProfile = boostProfile;
      target.maxHp += status.amount;
      target.hp = Math.min(target.maxHp, target.hp);
      log(state, `${target.name}「生命上限提升」判定：${rollText(boostRoll.dice, `增加 ${status.amount} 点上限`)}（${profileText(boostProfile)}）。`, sourceSide === 0 ? "p0" : sourceSide === 1 ? "p1" : "info");
    }
    target.statuses.push(status);
    emit(state, "status", {
      targetId: target.id,
      label: statusLabel(status),
      turns: lifeTurns,
      statusType: type,
      undispellable: !!status.undispellable,
      isBuff: isBuffStatus(status, target)
    });
    log(
      state,
      `${target.name} 获得「${statusLabel(status)}」，持续 ${lifeTurns} 回合${status.undispellable ? "（不可驱散）" : ""}。`,
      sourceSide === 0 ? "p0" : sourceSide === 1 ? "p1" : "info"
    );
    return status;
  }

  function removeStatusesByType(state, target, predicate) {
    const removed = [];
    target.statuses = target.statuses.filter((s) => {
      if (predicate(s)) {
        removeStatusObject(state, target, s);
        removed.push(s);
        return false;
      }
      return true;
    });
    return removed;
  }

  function expireStatuses(state, turnJustEnded) {
    state.units.concat(state.flags).forEach((target) => {
      target.statuses = target.statuses.filter((status) => {
        if (status.expiresAfter <= turnJustEnded) {
          removeStatusObject(state, target, status);
          return false;
        }
        return true;
      });
    });
    state.links = state.links.filter((link) => link.expiresAfter > turnJustEnded);
  }

  /* ───────────────────────────── 伤害、治疗与骰子 ───────────────────────────── */

  function gainRage(state, side, amount) {
    if (!amount || amount <= 0) return;
    const before = state.rage[side];
    state.rage[side] = Math.max(0, Math.min(RAGE_MAX, before + amount));
    if (state.rage[side] !== before) {
      emit(state, "rage", { side, before, after: state.rage[side], delta: state.rage[side] - before });
      if (before < RAGE_MAX && state.rage[side] >= RAGE_MAX) {
        log(state, `${side === 0 ? "我方" : "敌方"}怒气已满 30，辣椒成熟！`, side === sideOfPlayer(state) ? "good" : "bad");
      }
    }
  }

  function sideOfPlayer() {
    return 0;
  }

  function loseHp(state, target, amount, source, opts) {
    if (!target || !(amount > 0) || target.hp <= 0 || target.down) return 0;
    const options = opts || {};
    const actual = Math.min(target.hp, Math.floor(amount));
    if (actual <= 0) return 0;
    target.hp -= actual;
    emit(state, "damage", {
      targetId: target.id,
      amount: actual,
      raw: amount,
      sourceId: source ? source.id : null,
      kind: options.kind || "damage"
    });
    log(
      state,
      `${source ? source.name + " → " : ""}${target.name} 受到 ${actual} 点伤害${target.hp > 0 ? "，剩余 " + target.hp + " 点生命" : ""}。`,
      source && source.side === 0 ? "p0" : source && source.side === 1 ? "p1" : "info"
    );
    // 旗帜（“辣椒”/旗子）不参与怒气：打旗帜或旗帜受到伤害都不产生怒气。
    if (actual > 0 && target.kind !== "flag") {
      const sourceSide = source && source.side != null ? source.side : null;
      if (sourceSide != null && sourceSide !== target.side) {
        gainRage(state, sourceSide, actual);
        gainRage(state, target.side, actual);
      } else {
        gainRage(state, target.side, actual);
      }
    }
    if (target.hp <= 0) {
      target.hp = 0;
      if (target.kind === "flag") {
        state.over = true;
        state.winner = 1 - target.side;
        emit(state, "gameover", { winner: state.winner });
        log(state, `${target.side === 0 ? "我方" : "敌方"}旗帜倒下！${state.winner === 0 ? "你" : "对手"}赢得了对局。`, "win");
      } else {
        birdDown(state, target, source);
      }
    }
    return actual;
  }

  function birdDown(state, unit, source) {
    const bird = DATA.birdsById[unit.birdId];
    unit.statuses.forEach((status) => removeStatusObject(state, unit, status));
    unit.statuses = [];
    unit.charged = false;
    unit.down = true;
    unit.acted = true;
    unit.hp = 0;
    unit.maxHp = bird.hp;
    const nextOwnTurn = state.turn + (unit.side === state.activeSide ? 2 : 1);
    unit.reviveTurn = nextOwnTurn + 4;
    const oldRage = state.rage[unit.side];
    state.rage[unit.side] = Math.max(0, oldRage - bird.hp);
    emit(state, "down", { unitId: unit.id, revertTurn: unit.reviveTurn, rageLost: oldRage - state.rage[unit.side] });
    log(state, `${unit.name} 暂时退场，休整 2 个己方回合；${unit.side === 0 ? "我方" : "敌方"}怒气 -${oldRage - state.rage[unit.side]}。`, "down");
    purgeUnitReferences(state, unit.id);
  }

  function rollProfile(state, profile, rng, meta) {
    const p = normalizeProfile(profile);
    const hits = Math.max(1, meta && meta.hits ? meta.hits : 1);
    const dice = [];
    let total = 0;
    for (let i = 0; i < hits; i += 1) {
      const value = d6(rng);
      dice.push(value);
      total += p.base + (p.bonus > 0 && value <= p.bonus ? 1 : 0);
    }
    emit(state, "roll", {
      rollKind: meta && meta.rollKind ? meta.rollKind : "attack",
      label: meta && meta.label ? meta.label : "",
      actorId: meta && meta.actorId ? meta.actorId : null,
      targetId: meta && meta.targetId ? meta.targetId : null,
      fxKind: meta && meta.fxKind ? meta.fxKind : null,
      dice,
      hits,
      base: p.base,
      bonus: p.bonus,
      damage: total,
      secondStage: !!(meta && meta.secondStage)
    });
    return { dice, total, profile: p };
  }

  function chanceCheck(state, threshold, rng, meta) {
    if (threshold == null) return true;
    const value = d6(rng);
    const ok = value <= threshold;
    emit(state, "roll", {
      rollKind: "chance",
      label: meta && meta.label ? meta.label : "概率判定",
      actorId: meta && meta.actorId ? meta.actorId : null,
      targetId: meta && meta.targetId ? meta.targetId : null,
      dice: [value],
      threshold,
      success: ok
    });
    return ok;
  }

  function rollAttackMiss(state, actor, target, ctx) {
    let chance = 0;
    if (actor) actor.statuses.forEach((s) => { if (s.type === "accuracyDown") chance += s.pct; });
    if (target) target.statuses.forEach((s) => { if (s.type === "dodgeUp") chance += s.pct; });
    if (chance <= 0) return false;
    chance = Math.min(0.9, chance);
    const threshold = Math.max(1, Math.min(6, Math.round(chance * 6)));
    const value = d6(ctx.rng);
    const missed = value <= threshold;
    emit(state, "roll", {
      rollKind: "chance",
      label: `${ctx.name || "攻击"}·命中判定`,
      actorId: actor ? actor.id : null,
      targetId: target ? target.id : null,
      dice: [value],
      threshold,
      success: !missed,
      missCheck: true,
      missed
    });
    log(
      state,
      `${target ? target.name : "目标"} 的命中判定：d6=${value}，${missed ? "攻击被闪避！" : "命中。"}（命中↓ / 闪避↑合计 ${pctText(Math.min(chance, 1))}）`,
      actor && actor.side === 0 ? "p0" : "p1"
    );
    if (missed) emit(state, "miss", { actorId: actor ? actor.id : null, targetId: target ? target.id : null });
    return missed;
  }

  function roundAttackAdjustment(value) {
    return value >= 0 ? Math.floor(value + 0.5) : -Math.floor(-value + 0.5);
  }

  /**
   * 攻击方的加攻/减攻只修正整数“基础攻击量”，保留原公式 / 后面的阈值。
   * 例：2/4 的攻击量按 2+(4→进1)=3 计算；攻击↑1/3 上升 3×1/3=1 → 3/4。
   */
  function modifyAttackProfile(rawProfile, attacker, options) {
    const p = normalizeProfile(rawProfile);
    const opts = options || {};
    let pct = 0;
    if (attacker && !opts.skipAttackerMods) {
      attacker.statuses.forEach((s) => {
        if (s.type === "atkUp") pct += s.pct;
        if (s.type === "atkDown") pct -= s.pct;
      });
    }
    const factor = Math.max(0, 1 + pct) * (opts.factor == null ? 1 : opts.factor);
    if (Math.abs(factor - 1) < 1e-9) return p;
    // / 后的追加阈值 1、2、3 舍去，4、5 进 1，作为这次攻击的整数攻击量。
    const power = p.base + (p.bonus >= 4 ? 1 : 0);
    if (power <= 0) return { base: 0, bonus: 0 };
    const newPower = roundAttackAdjustment(power * factor);
    if (newPower <= 0) return { base: 0, bonus: 0 };
    return normalizeProfile({ base: Math.max(0, p.base + (newPower - power)), bonus: p.bonus });
  }

  function targetDamageFactor(target) {
    let factor = 1;
    if (target) {
      target.statuses.forEach((s) => {
        if (s.type === "vuln") factor += s.pct;
        if (s.type === "mitigation") factor -= s.pct;
      });
    }
    return Math.max(0, factor);
  }

  /** 把投出的具体伤害按易伤/免伤倍率换算回骰子公式（基础取整、小数部分×6 作阈值）。 */
  function damageProfileFromConcrete(damage, factor) {
    const scaled = Math.max(0, damage * Math.max(0, factor));
    if (scaled <= 0.0001) return { base: 0, bonus: 0 };
    let base = Math.floor(scaled + 1e-9);
    let bonus = Math.round((scaled - base) * 6);
    if (bonus >= 6) {
      base += 1;
      bonus = 0;
    }
    return normalizeProfile({ base, bonus });
  }

  /**
   * 第一掷使用已包含加攻/减攻的公式，得到具体伤害；
   * 若目标有易伤/免伤，再用具体伤害换算新公式并第二掷。
   */
  function rollAttackDamage(state, actor, target, baseProfile, rng, meta) {
    const info = meta || {};
    const profile = normalizeProfile(baseProfile);
    const first = rollProfile(state, profile, rng, {
      label: info.label || "攻击",
      actorId: actor ? actor.id : null,
      targetId: target ? target.id : null,
      fxKind: info.fxKind,
      hits: 1
    });
    const factor = target ? targetDamageFactor(target) : 1;
    let total = first.total;
    let converted = null;
    let second = null;
    if (total > 0 && Math.abs(factor - 1) > 1e-9) {
      if (factor <= 0) {
        total = 0;
        converted = { base: 0, bonus: 0 };
      } else {
        converted = damageProfileFromConcrete(total, factor);
        second = rollProfile(state, converted, rng, {
          label: `${info.label || "攻击"}·易伤/免伤`,
          actorId: actor ? actor.id : null,
          targetId: target ? target.id : null,
          fxKind: info.fxKind,
          hits: 1,
          secondStage: true
        });
        total = second.total;
      }
    }
    return { first, second, converted, total, factor, profile };
  }

  function attackProfileFor(state, actor, target, step, rawProfile, ctx) {
    let raw = normalizeProfile(rawProfile);
    if (step.profileIfDebuffed && hasDebuff(target)) raw = normalizeProfile(step.profileIfDebuffed);
    if (step.profileIfControlled && isControlled(target)) raw = normalizeProfile(step.profileIfControlled);
    if (step.perMissingHpBonus) {
      const missingHp = Math.max(0, actor.maxHp - actor.hp);
      const bonusDelta = missingHp * step.perMissingHpBonus;
      // 损血带来的负追加值最多把追加值扣到 0，不能借位降低基础伤害（例如 3/2 损 3 血是 3/0，不是 2/5）。
      raw.bonus = step.perMissingHpBonus < 0
        ? Math.max(0, raw.bonus + bonusDelta)
        : raw.bonus + bonusDelta;
    }
    if (step.perRage) raw.bonus += Math.floor(state.rage[actor.side] / step.perRage.every) * step.perRage.bonus;
    return modifyAttackProfile(raw, actor, { factor: ctx.factor });
  }

  function rollText(dice, text) {
    return `d6=[${dice.join("、")}]${text ? "，" + text : ""}`;
  }

  function healUnitFlat(state, target, amount, source, label, opts) {
    if (!target || (target.kind !== "bird" && target.kind !== "flag") || !isAlive(target) || !(amount > 0)) return 0;
    const options = opts || {};
    let healAmount = Math.floor(amount);
    if (target.kind === "flag") {
      // 旗帜的治疗量减半：把治疗量换算成一半的骰子公式后掷 d6，例如 3→1/3、1→0/3。
      // 1 点治疗也要掷骰（0/3，掷 1–3 才回 1 点）；不是先判定通过再固定减半。
      const flagRng = typeof options.rng === "function" ? options.rng : Math.random;
      const halfProfile = damageProfileFromConcrete(healAmount, 1 / 2);
      const halfRoll = rollProfile(state, halfProfile, flagRng, { label: "旗帜治疗减半", targetId: target.id, rollKind: "statusRoll" });
      healAmount = halfRoll.total;
      log(state, `${target.name} 的旗帜治疗减半：${rollText(halfRoll.dice, `${profileText(halfProfile)} → 结果 ${healAmount} 点`)}。`, "info");
      if (healAmount <= 0) return 0;
    }
    const actual = Math.max(0, Math.min(target.maxHp - target.hp, healAmount));
    const healedAny = actual > 0;
    if (healedAny) target.hp += actual;
    // 满血也属于“被治疗”：发出 amount 为 0 的治疗事件（UI 不显示 +0 飘字），并允许继续触发精灵锁链。
    emit(state, "heal", { targetId: target.id, amount: actual, attempted: healAmount, label: label || "回复" });
    if (healedAny) {
      log(state, `${target.name} 回复 ${actual} 点生命（${target.hp}/${target.maxHp}）${target.kind === "flag" ? "，旗帜受到的治疗减半" : ""}。`, (source && source.side === 0) || target.side === 0 ? "good" : "info");
    }
    // 满血时实际回复为 0，但本次治疗量仍会沿锁链分享给需要治疗的相连目标。
    if (!options.noLinks) propagateLinkedHeal(state, target, healedAny ? actual : healAmount, source, label, options);
    return actual;
  }

  function propagateLinkedHeal(state, origin, rolledAmount, source, label, opts) {
    if (!state.links.length || !(rolledAmount > 0)) return;
    const visited = new Set([origin.id]);
    const queue = [origin.id];
    while (queue.length) {
      const id = queue.shift();
      state.links.forEach((link) => {
        if (link.expiresAfter < state.turn) return;
        let other = null;
        if (link.a === id) other = link.b;
        else if (link.b === id) other = link.a;
        if (!other || visited.has(other)) return;
        visited.add(other);
        const unit = getTarget(state, other);
        if (unit && isAlive(unit)) {
          // 沿链分享到旗帜时仍要经过 healUnitFlat 的骰子公式减半。
          const actual = healUnitFlat(state, unit, rolledAmount, source, label || "链接分享", Object.assign({}, opts || {}, { noLinks: true }));
          if (actual > 0) log(state, `精灵锁链：${unit.name} 分享了 ${actual} 点回复。`, "good");
          queue.push(other);
        }
      });
    }
  }

  function healByProfile(state, target, rawProfile, rng, source, label) {
    if (!target || (target.kind !== "bird" && target.kind !== "flag") || !isAlive(target)) return 0;
    const p = normalizeProfile(rawProfile);
    const res = rollProfile(state, p, rng, { label: label || "治疗", targetId: target.id });
    emit(state, "healRoll", { targetId: target.id, dice: res.dice, amount: res.total, profile: p });
    log(state, `${source ? source.name + " 的" : ""}${label || "治疗"} → ${target.name}：${rollText(res.dice, `回复 ${res.total}`)}`, source && source.side === 0 ? "good" : "info");
    return healUnitFlat(state, target, res.total, source, label, { rng });
  }

  function healSelfOrTargetFlat(state, target, amount, source, label, rng) {
    return healUnitFlat(state, target, amount, source, label, { rng });
  }

  function dealEffectProfile(state, source, target, statusLike, ctx, options) {
    if (!isAlive(target) || !statusLike || !statusLike.profile) return 0;
    const opts = options || {};
    let raw = normalizeProfile(statusLike.profile);
    if (opts.fraction) raw = scaleProfile(raw, opts.fraction);
    const label = opts.label || "追加伤害";
    const res = rollAttackDamage(state, source, target, raw, ctx.rng, { label, fxKind: opts.fxKind || opts.kind });
    if (res.total > 0) {
      let effectLog = `${label} → ${target.name}：${rollText(res.first.dice, `造成 ${res.first.total} 点伤害`)}（${profileText(raw)}）`;
      if (res.second) effectLog += `；易伤/免伤换算为 ${profileText(res.converted)}，再掷 ${rollText(res.second.dice, `造成 ${res.total} 点伤害`)}`;
      log(state, effectLog, source && source.side === 0 ? "p0" : "p1");
    }
    return { total: res.total, actual: loseHp(state, target, res.total, source, { kind: opts.kind || "effect" }) };
  }

  /* ───────────────────────────── 受击触发 ───────────────────────────── */

  function onBirdHit(state, bearer, actor, actual, ctx) {
    if (!bearer || (bearer.kind !== "bird" && bearer.kind !== "flag") || !ctx || ctx.noTriggers) return;
    const depth = ctx.depth || 0;
    if (depth > 4) return;
    const actorAlive = actor && actor.kind === "bird" && isAlive(actor);
    const snapshot = bearer.statuses.slice();

    // 祭司 · 天使的触摸：受击使攻击者回复
    if (ctx.actor && ctx.actor.kind === "bird" && isAlive(ctx.actor)) {
      snapshot.forEach((s) => {
        if (s.type === "hitHeal" && isAlive(ctx.actor)) {
          const res = rollProfile(state, normalizeProfile(s.profile), ctx.rng, { label: "天使的触摸", targetId: ctx.actor.id });
      healUnitFlat(state, ctx.actor, res.total, bearer, "天使的触摸", { rng: ctx.rng });
          log(state, `天使的触摸：攻击者 ${ctx.actor.name} 回复 ${res.total} 点生命。`, ctx.actor.side === 0 ? "good" : "info");
        }
      });
    }

    // 神射手 · 追击标记：受击追加 0/4
    if (actual > 0 && !ctx.noOnHit) {
      snapshot.forEach((s) => {
        if (s.type === "followUp" && isAlive(bearer)) {
          dealEffectProfile(state, actor, bearer, s, ctx, { label: "齐射·受击追加", kind: "followUp" });
        }
      });
    }

    // 幻术大师 · 火花传递：受到伤害后传递 1/3 给全体其他目标
    if (actual > 0 && !ctx.isSpread && !ctx.noOnHit) {
      snapshot.forEach((s) => {
        if (s.type === "spread") {
          const otherTargets = getAliveSideUnits(state, bearer.side).filter((u) => u.id !== bearer.id);
          const scaled = scaleProfile({ base: actual, bonus: 0 }, s.fraction);
          if (scaled.base === 0 && scaled.bonus === 0) return;
          otherTargets.forEach((other) => {
            const res = rollAttackDamage(state, bearer, other, scaled, ctx.rng, { label: "火花传递" });
            if (res.total > 0) {
              let spreadLog = `火花传递 → ${other.name}：${rollText(res.first.dice, `造成 ${res.first.total} 点伤害`)}`;
              if (res.second) spreadLog += `；易伤/免伤换算为 ${profileText(res.converted)}，再掷 ${rollText(res.second.dice, `造成 ${res.total} 点伤害`)}`;
              log(state, spreadLog, bearer.side === 0 ? "p0" : "p1");
              loseHp(state, other, res.total, bearer, { kind: "spread" });
            }
          });
        }
      });
    }

    // 牧师 · 治愈之盾：只有持有者受伤才会触发；其他持有者各自掷骰回复失血量的 1/6。
    if (actual > 0 && snapshot.some((s) => s.type === "martyr")) {
      const martyrs = getAliveSideUnits(state, bearer.side).filter((u) => u.id !== bearer.id && hasStatus(u, "martyr"));
      if (martyrs.length) {
        const healProfile = damageProfileFromConcrete(actual, 1 / 6);
        martyrs.forEach((u) => healByProfile(state, u, healProfile, ctx.rng, bearer, "治愈之盾"));
      }
    }

    // 红 · 先祖保佑：受击时使攻击者攻↓
    if (actorAlive) {
      snapshot.forEach((s) => {
        if (s.type === "ward") {
          addStatus(state, actor, { type: "atkDown", pct: s.pct }, s.effectTurns || 3, ctx, { source: bearer });
        }
      });
    }

    // 黑 · 严寒障碍：受击时概率冰冻攻击者
    if (actorAlive) {
      snapshot.forEach((s) => {
        if (s.type === "frostThorns" && isAlive(actor)) {
          if (chanceCheck(state, s.chance || 1, ctx.rng, { label: "严寒障碍", actorId: bearer.id, targetId: actor.id })) {
            log(state, `严寒障碍触发：${actor.name} 被冰冻 1 回合。`, bearer.side === 0 ? "good" : "info");
            addStatus(state, actor, { type: "freeze" }, 1, ctx, { source: bearer });
          }
        }
      });
    }

    if (!isAlive(bearer)) return;

    // 反伤：受击后对攻击者造成固定公式伤害（不会继续触发反伤/反击）
    if (actorAlive && isAlive(actor)) {
      snapshot.forEach((s) => {
        if (s.type === "reflect" && isAlive(actor)) {
          const result = { total: 0, actual: 0 };
          for (let i = 0; i < (s.hits || 1); i += 1) {
            const res = rollAttackDamage(state, bearer, actor, normalizeProfile(s.profile), ctx.rng, { label: "反伤", fxKind: "reflect" });
            result.total += res.total;
          }
          if (result.total > 0) {
            log(state, `${bearer.name} 的反伤 → ${actor.name}：${result.total} 点伤害。`, bearer.side === 0 ? "p0" : "p1");
            result.actual = loseHp(state, actor, result.total, bearer, { kind: "reflect" });
            emit(state, "reflect", { from: bearer.id, to: actor.id, amount: result.total });
          }
          if (s.afterReflect && isAlive(actor)) {
            const followUp = s.afterReflect;
            const followHits = Math.max(1, followUp.hits || 1);
            let followTotal = 0;
            for (let j = 0; j < followHits; j += 1) {
              if (!isAlive(actor)) break;
              const followRes = rollAttackDamage(state, bearer, actor, normalizeProfile(followUp.profile), ctx.rng, { label: "雷神之怒·余威", fxKind: "reflect" });
              followTotal += followRes.total;
            }
            if (followTotal > 0 && isAlive(actor)) {
              log(state, `${bearer.name} 的反伤附带伤害 → ${actor.name}：${followTotal} 点伤害。`, bearer.side === 0 ? "p0" : "p1");
              loseHp(state, actor, followTotal, bearer, { kind: "reflectExtra" });
            }
            if (followUp.status && isAlive(actor)) {
              addStatus(state, actor, followUp.status, followUp.turns == null ? 1 : followUp.turns, ctx, { source: bearer });
            }
          }
          if (s.weakenOnReflect && isAlive(actor)) {
            addStatus(state, actor, { type: "dot", hits: 1, profile: [1, 2] }, 3, ctx, { source: bearer });
          }
        }
      });
    }

    // 反击：受击后用普通/蓄力攻击回敬
    if (actorAlive && isAlive(actor) && isAlive(bearer) && bearer.kind === "bird" && !ctx.isCounter && depth < 4) {
      const counter = snapshot.find((s) => s.type === "counter");
      if (counter) {
        log(state, `${bearer.name} 触发反击，目标 ${actor.name}！`, bearer.side === 0 ? "good" : "info");
        emit(state, "counter", { unitId: bearer.id, targetId: actor.id });
        const counterCount = attackCountForSpec(counter.mode === "charged" ? classOf(bearer).charge : classOf(bearer).attack);
        const counterIds = autoAttackTargets(state, bearer, actor.id, counterCount);
        if (counterIds.length) performForcedAttack(state, bearer, counterIds, {
          mode: counter.mode === "charged" ? "charge" : "basic",
          factor: counter.factor == null ? 1 : counter.factor,
          isCounter: true,
          skipMirrorTrigger: true,
          skipPursuit: true,
          skipEnergize: true,
          skipSuppress: true,
          rng: ctx.rng,
          depth: depth + 1
        });
      }
    }
  }

  function applyAttackHit(state, originalTarget, damage, actor, ctx) {
    if (!isAlive(originalTarget)) return 0;
    let bearer = originalTarget;
    let redirect = null;
    let coverStatus = null;
    if (!ctx.noRedirect) {
      const sac = originalTarget.statuses.find((s) => s.type === "sacrifice");
      if (sac) {
        const guard = getTarget(state, sac.guardId);
        if (guard && guard.kind === "bird" && guard.id !== originalTarget.id && isAlive(guard)) {
          bearer = guard;
          redirect = "sacrifice";
        }
      }
      if (bearer === originalTarget) {
        for (const ally of getAliveSideUnits(state, originalTarget.side)) {
          if (ally.id === originalTarget.id) continue;
          const cover = ally.statuses.find((s) => s.type === "cover" && s.coverId === originalTarget.id);
          if (cover) {
            bearer = ally;
            coverStatus = cover;
            redirect = "cover";
            break;
          }
        }
      }
    }
    if (redirect) {
      log(
        state,
        `${bearer.name} 代替 ${originalTarget.name} 承受了 ${damage} 点伤害（${redirect === "sacrifice" ? "献身" : "伏击"}）。`,
        bearer.side === 0 ? "good" : "info"
      );
      emit(state, "redirect", { from: originalTarget.id, to: bearer.id, kind: redirect });
    }
    // 神射手「伏击」的触发以实际受击者为判断：除了原本替神射手承伤外，
    // 被伏击选中的友方自己受到任何直接攻击也都成立。先捕获状态：若目标被这次攻击击倒，
    // 阵亡清理会移除状态，但“受到攻击”仍应触发神射手反击。
    const ambushStatuses = (bearer && Array.isArray(bearer.statuses) ? bearer.statuses : [])
      .filter((s) => s.type === "cover" && s.counterId)
      .slice();
    const attackKind = ctx.isCounter ? "counter" : ctx.isPursuit ? "pursuit" : "attack";
    const actual = loseHp(state, bearer, damage, actor, { kind: ctx.damageKind || attackKind });
    if (actual > 0) {
      ctx.damageDealt = (ctx.damageDealt || 0) + actual;
      if (!ctx.hitTargets) ctx.hitTargets = new Set();
      ctx.hitTargets.add(originalTarget.id);
      if (bearer.id !== originalTarget.id) ctx.hitTargets.add(bearer.id);
    }
    // 受击触发即便伤害为 0 也会发生（攻击动作已命中）
    onBirdHit(state, bearer, actor, actual, ctx);

    // 蓝 · 神射手「伏击」：被选中的友方只要被一次直接攻击命中（传导、溅射等伤害传递不算），
    // 就由神射手以普通攻击（伤害减半）反击攻击者；不再要求它正在替神射手承受伤害。
    if (
      !ctx.isChain &&
      !ctx.isSpread &&
      !state.over &&
      (ctx.depth || 0) < 4 &&
      actor &&
      actor.kind === "bird" &&
      isAlive(actor) &&
      actor.side !== bearer.side &&
      ambushStatuses.length
    ) {
      const countered = new Set();
      for (const cover of ambushStatuses) {
        if (!isAlive(actor) || state.over) break;
        if (!cover || !cover.counterId || countered.has(cover.counterId)) continue;
        const counterer = getTarget(state, cover.counterId);
        if (!counterer || counterer.kind !== "bird" || !isAlive(counterer)) continue;
        countered.add(cover.counterId);
        log(state, `${counterer.name} 触发伏击，反击 ${actor.name}（伤害减半）。`, counterer.side === 0 ? "good" : "info");
        emit(state, "counter", { unitId: counterer.id, targetId: actor.id });
        const counterIds = autoAttackTargets(state, counterer, actor.id, attackCountForSpec(classOf(counterer).attack));
        if (counterIds.length) {
          performForcedAttack(state, counterer, counterIds, {
            mode: "basic",
            forceBasic: true,
            factor: cover.counterFactor == null ? 0.5 : cover.counterFactor,
            isCounter: true,
            skipMirrorTrigger: true,
            skipPursuit: true,
            skipEnergize: true,
            skipSuppress: true,
            rng: ctx.rng,
            depth: (ctx.depth || 0) + 1
          });
        }
      }
    }
    return actual;
  }

  /* ───────────────────────────── 攻击步骤 ───────────────────────────── */

  function attackFxKindForCtx(ctx) {
    if (!ctx) return null;
    if (ctx.isCounter) return "counter";
    if (ctx.isPursuit) return "pursuit";
    return null;
  }

  function runAttackInstance(state, actor, target, step, ctx, rawProfile) {
    if (!target || !isAlive(target) || !isAlive(actor)) return { attempted: false, landed: false, actual: 0 };
    if (rollAttackMiss(state, actor, target, ctx)) return { attempted: true, landed: false, actual: 0 };
    const prof = ctx.fixedProfile
      ? modifyAttackProfile(rawProfile, actor, { factor: ctx.factor })
      : attackProfileFor(state, actor, target, step, rawProfile, ctx);
    const res = rollAttackDamage(state, actor, target, prof, ctx.rng, { label: ctx.name || "攻击", fxKind: attackFxKindForCtx(ctx) });
    ctx.anyAttack = true;
    let attackLog = `${actor.name}「${ctx.name || "攻击"}」→ ${target.name}：${rollText(res.first.dice, `${res.first.total} 点伤害`)}（${profileText(prof)}）`;
    if (res.second) {
      attackLog += `；易伤/免伤把具体伤害换算为 ${profileText(res.converted)}，再掷 ${rollText(res.second.dice, `${res.total} 点伤害`)}`;
    } else if (res.factor <= 0 && res.first.total > 0) {
      attackLog += "；易伤/免伤修正后为 0 点伤害";
    }
    log(
      state,
      attackLog,
      actor.side === 0 ? "p0" : "p1"
    );
    const actual = applyAttackHit(state, target, res.total, actor, ctx);
    return { attempted: true, landed: true, actual };
  }

  /** 连锁闪电的每个受击目标独立进行眩晕判定；概率按主目标、第二、第三的顺序递减。 */
  function applyChainStunChance(state, actor, target, step, ctx, hitIndex) {
    if (!step || !Array.isArray(step.chainStunChances)) return;
    const threshold = step.chainStunChances[hitIndex];
    if (threshold == null || !target || !isAlive(target) || !actor || !isAlive(actor)) return;
    const name = ctx.name || "攻击";
    if (chanceCheck(state, threshold, ctx.rng, { label: `${name}·眩晕`, actorId: actor.id, targetId: target.id })) {
      addStatus(state, target, { type: "stun" }, 1, ctx, { source: actor });
    } else {
      log(state, `「${name}」对 ${target.name} 的眩晕判定未通过（需要 d6≤${threshold}）。`, "info");
    }
  }

  function executeChainAttacks(state, actor, baseTarget, step, ctx) {
    if (!step.chainProfiles || !step.chainProfiles.length || !isAlive(actor)) return;
    const hitIds = new Set(baseTarget && baseTarget.kind === "bird" ? [baseTarget.id] : []);
    const candidates = getAliveBirds(state, 1 - actor.side).filter((u) => !hitIds.has(u.id));
    let usedFlag = false;
    for (let chainIndex = 0; chainIndex < step.chainProfiles.length; chainIndex += 1) {
      const chainRaw = step.chainProfiles[chainIndex];
      let next = candidates.shift() || null;
      while (next && !isAlive(next)) next = candidates.shift() || null;
      if (!next && !usedFlag) {
        const flag = state.flags[1 - actor.side];
        if (flag && flag.hp > 0) {
          next = flag;
          usedFlag = true;
        }
      }
      if (!next || !isAlive(actor)) break;
      if (rollAttackMiss(state, actor, next, ctx)) continue;
      const chainProf = modifyAttackProfile(chainRaw, actor, { factor: 1 });
      const chainRes = rollAttackDamage(state, actor, next, chainProf, ctx.rng, { label: `${ctx.name || "连锁闪电"}·连锁`, fxKind: attackFxKindForCtx(ctx) });
      ctx.anyAttack = true;
      let chainLog = `${actor.name}「${ctx.name || "攻击"}」连锁 → ${next.name}：${rollText(chainRes.first.dice, `${chainRes.first.total} 点伤害`)}（${profileText(chainProf)}）`;
      if (chainRes.second) {
        chainLog += `；易伤/免伤换算为 ${profileText(chainRes.converted)}，再掷 ${rollText(chainRes.second.dice, `${chainRes.total} 点伤害`)}`;
      }
      log(
        state,
        chainLog,
        actor.side === 0 ? "p0" : "p1"
      );
      applyAttackHit(state, next, chainRes.total, actor, { ...ctx, isChain: true, noChain: true });
      applyChainStunChance(state, actor, next, step, ctx, chainIndex + 1);
    }
  }

  function executeAttackStep(state, step, ctx) {
    const actor = ctx.actor;
    if (!actor || !isAlive(actor)) return;
    const instances = getAttackInstances(step);
    const targetSpec = step.target || "t0";

    if (targetSpec === "allEnemies") {
      for (const target of getAllEnemyTargets(state, actor.side)) {
        if (!isAlive(target) || !isAlive(actor)) continue;
        for (const instance of instances) {
          if (!isAlive(target) || !isAlive(actor)) break;
          runAttackInstance(state, actor, target, step, ctx, ctx.fixedProfile || instance.profile);
        }
        if (step.postFreezeAllChance && target.kind === "bird" && isAlive(actor)) {
          if (chanceCheck(state, step.postFreezeAllChance, ctx.rng, { label: "严寒障碍·冰冻", actorId: actor.id, targetId: target.id })) {
            addStatus(state, target, { type: "freeze" }, 1, ctx, { source: actor });
          }
        }
      }
      return;
    }

    const match = /^t(\d+)$/.exec(targetSpec);
    if (!match) {
      const targets = resolveTargets(state, targetSpec, ctx).filter(isAlive);
      for (const target of targets) {
        for (const instance of instances) {
          if (!isAlive(target) || !isAlive(actor)) break;
          runAttackInstance(state, actor, target, step, ctx, ctx.fixedProfile || instance.profile);
        }
      }
      return;
    }

    const startIndex = Number(match[1]);
    const targetIds = ctx.targets.slice(startIndex, startIndex + instances.length);
    if ((!ctx.primaryAttackGroup || !ctx.primaryAttackGroup.length) && targetIds.length) {
      ctx.primaryAttackGroup = targetIds.slice();
    }
    const attacked = [];
    for (let index = 0; index < instances.length; index += 1) {
      if (!isAlive(actor)) break;
      const target = getTarget(state, targetIds[index]);
      if (!target || !isAlive(target)) continue;
      const hadDebuff = target.kind === "bird" && hasDebuff(target);
      const result = runAttackInstance(state, actor, target, step, ctx, ctx.fixedProfile || instances[index].profile);
      attacked.push({ target, hadDebuff, landed: result.landed });
      if (index === 0 && result.landed) {
        applyChainStunChance(state, actor, target, step, ctx, 0);
        executeChainAttacks(state, actor, target, step, ctx);
      }
    }

    if (step.debuffStunChance && isAlive(actor)) {
      for (const item of attacked) {
        if (!item.landed || !item.hadDebuff || item.target.kind !== "bird" || !isAlive(item.target)) continue;
        if (chanceCheck(state, step.debuffStunChance, ctx.rng, { label: "凶猛突袭·追加眩晕", actorId: actor.id, targetId: item.target.id })) {
          addStatus(state, item.target, { type: "stun" }, 1, ctx, { source: actor });
        } else {
          log(state, `凶猛突袭对 ${item.target.name} 的追加眩晕没有触发（需要 d6≤${step.debuffStunChance}）。`, "info");
        }
      }
    }
  }

  /* ───────────────────────────── 目标与步骤执行 ───────────────────────────── */

  function resolveTargets(state, targetSpec, ctx) {
    if (!targetSpec) return [];
    const actor = ctx.actor;
    const actorSide = actor.side;
    if (targetSpec === "self") return actor && isAlive(actor) ? [actor] : [];
    if (/^t\d+$/.test(targetSpec)) {
      const index = Number(targetSpec.slice(1));
      const id = ctx.targets ? ctx.targets[index] : null;
      const target = getTarget(state, id);
      return target && isAlive(target) ? [target] : [];
    }
    if (targetSpec === "attackTargets") {
      return (ctx.primaryAttackGroup || [])
        .map((id) => getTarget(state, id))
        .filter((target) => target && isAlive(target));
    }
    if (targetSpec === "allAllies") return getAliveSideUnits(state, actorSide);
    if (targetSpec === "allOtherAllies") {
      const mainId = ctx.targets && ctx.targets.length ? ctx.targets[0] : actor.id;
      return getAliveSideUnits(state, actorSide).filter((u) => u.id !== mainId);
    }
    if (targetSpec === "allEnemies") return getAllEnemyTargets(state, actorSide);
    if (targetSpec === "lowestAlly") {
      const allies = getAliveSideUnits(state, actorSide).slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.hp - b.hp);
      return allies.length ? [allies[0]] : [];
    }
    if (targetSpec === "highestAlly") {
      const allies = getAliveBirds(state, actorSide).slice().sort((a, b) => b.hp - a.hp || b.hp / b.maxHp - a.hp / a.maxHp);
      return allies.length ? [allies[0]] : [];
    }
    if (targetSpec === "enemyFlag") {
      const flag = state.flags[1 - actorSide];
      return flag && flag.hp > 0 ? [flag] : [];
    }
    return [];
  }

  function executeStatusStep(state, step, ctx) {
    let targets = resolveTargets(state, step.target || "t0", ctx).filter(isAlive);
    const status = Object.assign({}, step.status);
    if (ctx.debuffsAll && DEBUFF_TYPES.has(status.type) && (step.target === "t0" || step.target === "t1")) {
      targets = getAllEnemyTargets(state, ctx.actor.side);
    }
    let turns = step.turns == null ? 2 : step.turns;
    if (ctx.minTurns) turns = Math.max(turns, ctx.minTurns);
    const undispellable = !!step.undispellable || (!!ctx.undispellableStatus && DEBUFF_TYPES.has(status.type));
    targets.forEach((target) => {
      if (step.chance != null) {
        const ok = chanceCheck(state, step.chance, ctx.rng, {
          label: `${ctx.name || "效果"}·${STATUS_NAMES[status.type] || status.type}`,
          actorId: ctx.actor ? ctx.actor.id : null,
          targetId: target.id
        });
        if (!ok) {
          log(state, `「${ctx.name || "效果"}」对 ${target.name} 的${STATUS_NAMES[status.type] || status.type}判定未通过（需要 d6≤${step.chance}）。`, "info");
          return;
        }
      }
      addStatus(state, target, status, turns, ctx, { undispellable });
    });
  }

  function executeHealStep(state, step, ctx) {
    const targets = resolveTargets(state, step.target || "t0", ctx).filter(isAlive);
    targets.forEach((target) => {
      const profile = step.currentHpPct != null
        ? damageProfileFromConcrete(Math.max(0, target.hp), step.currentHpPct)
        : step.profile;
      healByProfile(state, target, profile, ctx.rng, ctx.actor, step.label || ctx.name || "治疗");
    });
  }

  function executeRawStep(state, step, ctx) {
    const targets = resolveTargets(state, step.target || "t0", ctx).filter(isAlive);
    targets.forEach((target) => {
      let amount = step.amount == null ? 1 : step.amount;
      // 例如狂暴者的新怒气技：自身受到 5 点伤害，但最多只能扣到还剩 1 点生命。
      if (step.minHp != null) amount = Math.min(amount, Math.max(0, target.hp - step.minHp));
      if (amount > 0) loseHp(state, target, amount, ctx.actor, { kind: "raw" });
    });
  }

  function dispelTarget(state, target, ctx, cleanse) {
    const removed = removeStatusesByType(
      state,
      target,
      (s) => !s.undispellable && (cleanse ? isDebuffStatus(s, target) : isBuffStatus(s, target))
    );
    if (removed.length) {
      emit(state, cleanse ? "cleanse" : "dispel", { targetId: target.id, count: removed.length });
      log(state, `${ctx.actor.name}${cleanse ? "净化" : "驱散"}了 ${target.name} 的 ${removed.length} 个${cleanse ? "减益" : "增益"}。`, ctx.actor.side === 0 ? "good" : "p1");
    } else {
      const blocked = target.statuses.filter(
        (s) => s.undispellable && (cleanse ? isDebuffStatus(s, target) : isBuffStatus(s, target))
      );
      if (blocked.length) {
        emit(state, "dispelBlocked", { targetId: target.id, count: blocked.length });
        log(state, `${target.name} 的「${blocked.map(statusLabel).join("、")}」不可驱散，未被${cleanse ? "净化" : "驱散"}。`, "info");
      }
    }
  }

  function executeDispelStep(state, step, ctx, cleanse) {
    const targets = resolveTargets(state, step.target || "t0", ctx).filter(isAlive);
    targets.forEach((target) => {
      if (step.chance != null) {
        const ok = chanceCheck(state, step.chance, ctx.rng, {
          label: `${ctx.name || "攻击"}·驱散`,
          actorId: ctx.actor ? ctx.actor.id : null,
          targetId: target.id
        });
        if (!ok) {
          log(state, `「${ctx.name || "效果"}」对 ${target.name} 的驱散判定未通过（需要 d6≤${step.chance}）。`, "info");
          return;
        }
      }
      dispelTarget(state, target, ctx, cleanse);
    });
  }

  function executeAllyAttackStep(state, step, ctx) {
    let allyTarget;
    let enemyTargets;
    if (ctx.dynamicAttackGroups) {
      const groupIndex = ctx.nextAllyAttackGroup || 0;
      ctx.nextAllyAttackGroup = groupIndex + 1;
      const group = ctx.dynamicAttackGroups[groupIndex];
      if (!group) return;
      allyTarget = getTarget(state, group.actorId);
      enemyTargets = group.targetIds.map((id) => getTarget(state, id)).filter(Boolean);
    } else {
      allyTarget = resolveTargets(state, step.ally || "t0", ctx)[0];
      enemyTargets = resolveTargets(state, step.target || "t0", ctx).filter(isAlive);
    }
    if (!allyTarget || allyTarget.kind !== "bird" || !isAlive(allyTarget) || !enemyTargets.length) return;
    if (step.preDispel) {
      enemyTargets.forEach((target) => {
        if (isAlive(target)) dispelTarget(state, target, ctx, false);
      });
    }
    performForcedAttack(state, allyTarget, enemyTargets.map((target) => target.id), {
      mode: step.mode === "charge" ? "charge" : step.forceBasic ? "basic" : "auto",
      factor: step.factor == null ? 1 : step.factor,
      debuffsAll: !!step.debuffsAll,
      minTurns: step.minTurns || 0,
      undispellable: !!step.undispellable,
      skipMirrorTrigger: !!step.skipMirrorTrigger,
      skipPursuit: !!step.skipPursuit,
      skipEnergize: !!step.skipEnergize,
      skipSuppress: !!ctx.isCounter,
      isCounter: !!ctx.isCounter,
      rng: ctx.rng,
      depth: (ctx.depth || 0) + 1
    });
  }

  function executeAllAlliesAttackStep(state, step, ctx) {
    if (ctx.dynamicAttackGroups) {
      for (const group of ctx.dynamicAttackGroups) {
        const ally = getTarget(state, group.actorId);
        if (!ally || ally.kind !== "bird" || !isAlive(ally)) continue;
        const targetIds = group.targetIds.filter((id) => isAlive(getTarget(state, id)));
        if (!targetIds.length) continue;
        const names = targetIds.map((id) => {
          const target = getTarget(state, id);
          return target ? target.name : "";
        }).join("、");
        log(state, `迅雷打击：${ally.name} 立即攻击 ${names}！`, ally.side === 0 ? "p0" : "p1");
        performForcedAttack(state, ally, targetIds, {
          mode: "auto",
          factor: 1,
          skipMirrorTrigger: true,
          rng: ctx.rng,
          depth: (ctx.depth || 0) + 1
        });
      }
      return;
    }
    const initial = resolveTargets(state, step.target || "t0", ctx).find(isAlive);
    if (!initial) return;
    const allies = getAliveBirds(state, ctx.actor.side).slice();
    for (const ally of allies) {
      if (!isAlive(ally)) continue;
      let target = getTarget(state, initial.id);
      if (!target || !isAlive(target)) {
        const candidates = getAllEnemyTargets(state, ally.side).filter(isAlive);
        target = candidates.find((t) => t.kind === "bird") || candidates[0] || null;
      }
      if (!target || !isAlive(target)) break;
      log(state, `迅雷打击：${ally.name} 立即攻击 ${target.name}！`, ally.side === 0 ? "p0" : "p1");
      performForcedAttack(state, ally, [target.id], {
        mode: "auto",
        factor: 1,
        skipMirrorTrigger: true,
        rng: ctx.rng,
        depth: (ctx.depth || 0) + 1
      });
    }
  }

  function executeLinkStep(state, step, ctx) {
    const a = resolveTargets(state, step.a || "self", ctx)[0];
    const b = resolveTargets(state, step.b || "t0", ctx)[0];
    if (!a || !b || a.id === b.id || !isAlive(a) || !isAlive(b)) return;
    const turns = step.turns == null ? 3 : step.turns;
    state.links.push({ a: a.id, b: b.id, expiresAfter: state.turn + 2 * turns });
    log(state, `${a.name} 与 ${b.name} 被精灵锁链连接，持续 ${turns} 回合。`, ctx.actor.side === 0 ? "good" : "info");
    emit(state, "link", { a: a.id, b: b.id });
  }

  function executeLinkAllStep(state, step, ctx) {
    const allies = getAliveSideUnits(state, ctx.actor.side);
    const turns = step.turns == null ? 3 : step.turns;
    for (let i = 0; i < allies.length; i += 1) {
      for (let j = i + 1; j < allies.length; j += 1) {
        state.links.push({ a: allies[i].id, b: allies[j].id, expiresAfter: state.turn + 2 * turns });
      }
    }
    log(state, `精灵锁链连接了${ctx.actor.side === 0 ? "我方" : "敌方"}全体，持续 ${turns} 回合。`, ctx.actor.side === 0 ? "good" : "info");
    emit(state, "link", { all: allies.map((u) => u.id) });
  }

  function executeTransferDebuffsStep(state, step, ctx) {
    const from = resolveTargets(state, step.from || "t0", ctx)[0];
    const to = resolveTargets(state, step.to || "t1", ctx)[0];
    if (!from || !to || !isAlive(to)) return;
    const moving = from.statuses.filter((s) => isDebuffStatus(s, from));
    if (!moving.length) return;
    from.statuses = from.statuses.filter((s) => !isDebuffStatus(s, from));
    moving.forEach((status) => {
      const clone = Object.assign({}, status);
      clone.expiresAfter = Math.max(clone.expiresAfter, state.turn + 1);
      clone.sourceSide = ctx.actor.side;
      clone.targetSide = to.side;
      // 被转移的胁迫性嘲讽改为由施法者嘲讽目标，使它必须优先攻击施法者。
      if (clone.type === "taunt") clone.sourceId = ctx.actor.id;
      to.statuses.push(clone);
      emit(state, "status", {
        targetId: to.id,
        label: statusLabel(clone),
        turns: 1,
        statusType: clone.type,
        undispellable: !!clone.undispellable,
        isBuff: isBuffStatus(clone, to)
      });
    });
    log(state, `${ctx.actor.name} 将 ${from.name} 的 ${moving.length} 个减益转移给了 ${to.name}。`, ctx.actor.side === 0 ? "good" : "info");
  }

  function executeSpecialStep(state, step, ctx) {
    const actor = ctx.actor;
    if (step.name === "healHalfMissingSelf") {
      if (isAlive(actor)) {
        const amount = Math.floor((actor.maxHp - actor.hp) / 2);
        if (amount > 0) {
      healUnitFlat(state, actor, amount, actor, "献身·回复", { rng: ctx.rng });
        }
      }
      return;
    }
    if (step.name === "healMissingPerTwo") {
      getAliveSideUnits(state, actor.side).forEach((ally) => {
        const amount = Math.floor((ally.maxHp - ally.hp) / 2);
      if (amount > 0) healUnitFlat(state, ally, amount, actor, "愈合术·额外回复", { rng: ctx.rng });
      });
      return;
    }
    if (step.name === "growthRageAttack") {
      const ally = resolveTargets(state, "t0", ctx)[0];
      if (!ally || ally.kind !== "bird" || !isAlive(ally)) return;
      const targets = getAllEnemyTargets(state, ally.side);
      const subCtx = {
        actor: ally,
        actorSide: ally.side,
        targets: [],
        rng: ctx.rng,
        factor: 1,
        name: "巨大增长·怒",
        actionKind: "special",
        isBasicAttack: false,
        isCounter: false,
        isCopy: false,
        skipMirrorTrigger: true,
        depth: (ctx.depth || 0) + 1
      };
      let hits = 0;
      targets.forEach((target) => {
        if (!isAlive(target) || !isAlive(ally)) return;
        const prof = modifyAttackProfile({ base: 3, bonus: 0 }, ally, { factor: 1 });
        if (rollAttackMiss(state, ally, target, subCtx)) return;
        const res = rollAttackDamage(state, ally, target, prof, ctx.rng, { label: "巨大增长·怒" });
        subCtx.anyAttack = true;
        let growthLog = `${ally.name}「巨大增长·怒」→ ${target.name}：${rollText(res.first.dice, `${res.first.total} 点伤害`)}（${profileText(prof)}）`;
        if (res.second) growthLog += `；易伤/免伤换算为 ${profileText(res.converted)}，再掷 ${rollText(res.second.dice, `${res.total} 点伤害`)}`;
        log(state, growthLog, ally.side === 0 ? "p0" : "p1");
        const actual = applyAttackHit(state, target, res.total, ally, subCtx);
        if (!subCtx.damageDealt) subCtx.damageDealt = 0;
        hits += 1;
        if (actual > 0) healUnitFlat(state, ally, 1, ally, "巨大增长·吸血", { rng: ctx.rng });
      });
      if (hits > 0) finalizeAttackTriggers(state, subCtx, {});
      return;
    }
    if (step.name === "growthRageLeech") {
      const ally = resolveTargets(state, "t0", ctx)[0];
      if (!ally || ally.kind !== "bird" || !isAlive(ally)) return;
      const targets = (ctx.targets || [])
        .slice(1)
        .map((id) => getTarget(state, id))
        .filter((target) => target && isAlive(target));
      if (!targets.length) return;
      const rawStatus = step.status || { type: "leech", hits: 1, profile: [1, 0] };
      const turns = step.turns == null ? 2 : step.turns;
      targets.forEach((target) => addStatus(state, target, rawStatus, turns, ctx, { source: ally }));
      log(state, `${ally.name} 让 ${targets.map((target) => target.name).join("、")} 获得「${statusLabel(rawStatus)}」，持续 ${turns} 回合。`, ally.side === 0 ? "good" : "info");
    }
  }

  function executeSteps(state, steps, ctx) {
    if (!Array.isArray(steps)) return;
    for (const step of steps) {
      if (!step) continue;
      const actor = ctx.actor;
      switch (step.type) {
        case "attack":
          executeAttackStep(state, step, ctx);
          break;
        case "status":
          executeStatusStep(state, step, ctx);
          break;
        case "heal":
          executeHealStep(state, step, ctx);
          break;
        case "raw":
          executeRawStep(state, step, ctx);
          break;
        case "cleanse":
          executeDispelStep(state, step, ctx, true);
          break;
        case "dispel":
          executeDispelStep(state, step, ctx, false);
          break;
        case "gainRage":
          gainRage(state, actor.side, step.amount || 0);
          log(state, `${actor.name} 获得 ${step.amount || 0} 点怒气。`, actor.side === 0 ? "good" : "info");
          break;
        case "removeCharge": {
          const targets = resolveTargets(state, step.target || "t0", ctx).filter((t) => t.kind === "bird" && isAlive(t));
          targets.forEach((target) => {
            if (step.chance != null) {
              const ok = chanceCheck(state, step.chance, ctx.rng, {
                label: `${ctx.name || "效果"}·回退蓄力`,
                actorId: actor ? actor.id : null,
                targetId: target.id
              });
              if (!ok) {
                log(state, `「${ctx.name || "效果"}」对 ${target.name} 的回退蓄力判定未通过（需要 d6≤${step.chance}）。`, "info");
                return;
              }
            }
            if (target.charged) {
              target.charged = false;
              log(state, `${actor.name} 回退了 ${target.name} 的蓄力。`, actor.side === 0 ? "good" : "info");
              emit(state, "uncharge", { targetId: target.id });
            } else if (step.ifNoCharge && step.ifNoCharge.status) {
              const penalty = step.ifNoCharge;
              const added = addStatus(state, target, penalty.status, penalty.turns == null ? 2 : penalty.turns, ctx, { source: actor });
              if (added) {
                log(state, `${target.name} 并未蓄力；${actor.name} 使其获得「${statusLabel(added)}」，持续 ${penalty.turns == null ? 2 : penalty.turns} 回合。`, actor.side === 0 ? "good" : "info");
              }
            }
          });
          break;
        }
        case "allyAttack":
          executeAllyAttackStep(state, step, ctx);
          break;
        case "allAlliesAttack":
          executeAllAlliesAttackStep(state, step, ctx);
          break;
        case "link":
          executeLinkStep(state, step, ctx);
          break;
        case "linkAll":
          executeLinkAllStep(state, step, ctx);
          break;
        case "transferDebuffs":
          executeTransferDebuffsStep(state, step, ctx);
          break;
        case "special":
          executeSpecialStep(state, step, ctx);
          break;
        default:
          log(state, `未知步骤：${step.type}`, "info");
      }
      if (state.over) break;
    }
  }

  /* ───────────────────────────── 强制攻击与触发结算 ───────────────────────────── */

  function autoAttackTargets(state, actor, preferredId, count) {
    const validTargets = getEnemyTargets(state, actor.side);
    const validIds = validTargets.map((target) => target.id);
    const desired = Math.min(Math.max(0, count), validIds.length);
    if (desired <= 0) return [];
    const out = [];
    const add = (id) => {
      if (id && out.length < desired && validIds.includes(id) && !out.includes(id)) out.push(id);
    };
    // 自动选敌同样遵守嘲讽：先选保护性嘲讽目标（对方带嘲讽增益），再安排胁迫性嘲讽来源。
    const tanks = getProtectedTauntTargets(state, actor).map((unit) => unit.id);
    tanks.forEach((id) => add(id));
    const sources = tauntSourceIds(state, actor);
    sources.forEach((id) => add(id));
    add(preferredId);
    for (const id of validIds) {
      if (out.length >= desired) break;
      add(id);
    }
    return out;
  }

  function performForcedAttack(state, actor, targetInput, options) {
    const opts = options || {};
    if (!actor || actor.kind !== "bird" || !isAlive(actor)) return 0;
    if ((opts.depth || 0) > 4) return 0;
    let targetIds = (Array.isArray(targetInput) ? targetInput : [targetInput]).filter(Boolean);
    if (!targetIds.length) return 0;
    const cls = classOf(actor);
    let mode = opts.mode || "auto";
    if (opts.forceBasic) mode = "basic";
    let useCharged = false;
    if (mode === "charge") useCharged = true;
    else if (mode === "basic") useCharged = false;
    else useCharged = !!actor.charged;
    const spec = useCharged ? cls.charge : cls.attack;
    if (useCharged && mode !== "charge" && actor.charged && !opts.preserveCharge) actor.charged = false;
    const required = attackCountForSpec(spec);
    if (opts.autoFill) targetIds = autoAttackTargets(state, actor, targetIds[0], required);
    else if (required > 0) targetIds = targetIds.slice(0, required);
    targetIds = targetIds.filter((id) => {
      const target = getTarget(state, id);
      return target && isAlive(target);
    });
    if (!targetIds.length) return 0;
    const ctx = {
      actor,
      actorSide: actor.side,
      targets: targetIds.slice(),
      rng: opts.rng,
      factor: opts.factor == null ? 1 : opts.factor,
      actionKind: "forced",
      isBasicAttack: !useCharged,
      chargedUsed: useCharged,
      name: spec.name,
      debuffsAll: !!opts.debuffsAll,
      minTurns: opts.minTurns || 0,
      undispellableStatus: !!opts.undispellable,
      isCounter: !!opts.isCounter,
      isPursuit: !!opts.isPursuit,
      isCopy: !!opts.isCopy,
      skipMirrorTrigger: !!opts.skipMirrorTrigger,
      skipPursuit: !!opts.skipPursuit,
      skipEnergize: !!opts.skipEnergize,
      skipSuppress: !!opts.skipSuppress,
      depth: (opts.depth || 0) + 1,
      noRedirect: false,
      primaryAttackGroup: primaryAttackGroupForSpec(spec, targetIds)
    };
    if (opts.isCounter || opts.isCopy) {
      // Still allow the forced attack's own card text effects; only extra trigger chains are suppressed.
    }
    if (spec.distribute) {
      const allocation = {};
      targetIds.forEach((id) => {
        allocation[id] = 1;
      });
      executeDistributedAttack(state, actor, spec, { targets: [targetIds[0]], allocation }, ctx);
    } else {
      executeSteps(state, spec.execute, ctx);
    }
    finalizeAttackTriggers(state, ctx, spec);
    return ctx.damageDealt || 0;
  }

  function finalizeAttackTriggers(state, ctx, spec) {
    if (!ctx || !ctx.anyAttack) return;
    const actor = ctx.actor;
    if (!actor || actor.kind !== "bird" || !isAlive(actor)) return;
    const depth = ctx.depth || 0;
    if (depth > 4) return;
    const damage = ctx.damageDealt || 0;

    // 女巫 · 吸血
    if (damage > 0) {
      actor.statuses.filter((s) => s.type === "lifesteal").forEach((s) => {
        const p = normalizeProfile(s.profile);
        const res = rollProfile(state, p, ctx.rng, { label: "吸血", actorId: actor.id, targetId: actor.id, hits: s.hits || 1 });
        if (res.total > 0) {
      healUnitFlat(state, actor, res.total, actor, "吸血", { rng: ctx.rng });
          log(state, `吸血：${actor.name} 回复 ${res.total} 点生命。`, actor.side === 0 ? "good" : "info");
        }
      });
    }

    // 牧师 · 治愈光环（同一阵营只触发一次）：每位友方分别掷骰回复伤害的 1/6。
    if (damage > 0 && !ctx.isCounter && !ctx.isCopy) {
      const auraHolders = getAliveSideUnits(state, actor.side).filter((u) => hasStatus(u, "damageAura"));
      if (auraHolders.length) {
        const healProfile = damageProfileFromConcrete(damage, 1 / 6);
        getAliveSideUnits(state, actor.side).forEach((u) => healByProfile(state, u, healProfile, ctx.rng, auraHolders[0], "治愈光环"));
        log(state, `治愈光环：${actor.side === 0 ? "我方" : "敌方"}全体各掷 ${profileText(healProfile)} 判定回复。`, actor.side === 0 ? "good" : "info");
      }
    }

    if (ctx.isCounter || ctx.isCopy) return;

    // 幻术大师 · 镜子影像：普通攻击复制（伤害减半）
    const attackGroup = (ctx.primaryAttackGroup && ctx.primaryAttackGroup.length ? ctx.primaryAttackGroup : ctx.targets || []).slice();
    if (ctx.isBasicAttack && !ctx.skipMirrorTrigger && !ctx.isCounter && attackGroup.length) {
      const mirror = actor.statuses.find((s) => s.type === "mirror");
      const copyIds = attackGroup.filter((id) => isAlive(getTarget(state, id)));
      if (mirror && copyIds.length) {
        log(state, `镜子影像触发：${actor.name} 的普通攻击被复制（伤害 ×${mirror.factor}）。`, actor.side === 0 ? "good" : "info");
        emit(state, "mirror", { unitId: actor.id, targetId: copyIds[0], targetIds: copyIds.slice() });
        performForcedAttack(state, actor, copyIds, {
          mode: "basic",
          forceBasic: true,
          factor: mirror.factor == null ? 0.5 : mirror.factor,
          isCopy: true,
          skipMirrorTrigger: true,
          skipPursuit: true,
          skipEnergize: true,
          skipSuppress: true,
          rng: ctx.rng,
          depth: depth + 1
        });
      }
    }

    // 海狗 · 结伙（增益）：结伙携带者完成攻击后，由施加者「炸弹黑」追击该次攻击的主目标一次普通攻击。
    if (!ctx.skipPursuit && !ctx.isPursuit && isAlive(actor)) {
      const pursuits = actor.statuses.filter((status) => status.type === "pursuit");
      if (pursuits.length) {
        const mainId = ctx.mainAttackTargetId || (attackGroup.length ? attackGroup[0] : (ctx.hitTargets && ctx.hitTargets.size ? Array.from(ctx.hitTargets)[0] : null));
        const mainTarget = mainId ? getTarget(state, mainId) : null;
        if (mainTarget && isAlive(mainTarget)) {
          pursuits.forEach((pursuit) => {
            if (state.over || !isAlive(mainTarget)) return;
            const pursuer = pursuit.sourceId ? getTarget(state, pursuit.sourceId) : null;
            if (!pursuer || pursuer.kind !== "bird" || !isAlive(pursuer)) return;
            log(state, `结伙触发：${actor.name} 完成攻击后，${pursuer.name} 追击本次攻击的主目标 ${mainTarget.name} 一次普通攻击！`, pursuer.side === 0 ? "good" : "info");
            emit(state, "pursuit", { unitId: pursuer.id, ownerId: actor.id, targetId: mainTarget.id, targetIds: [mainTarget.id] });
            performForcedAttack(state, pursuer, [mainTarget.id], {
              mode: "basic",
              forceBasic: true,
              factor: 1,
              isPursuit: true,
              skipPursuit: true,
              skipMirrorTrigger: true,
              rng: ctx.rng,
              depth: depth + 1
            });
          });
        }
      }
    }

    // 巫师 · 补充能量
    const energize = actor.statuses.find((s) => s.type === "energize");
    if (energize && ctx.hitTargets && ctx.hitTargets.size > 0 && !ctx.skipEnergize) {
      gainRage(state, actor.side, ctx.hitTargets.size);
      log(state, `补充能量：${actor.name} 命中 ${ctx.hitTargets.size} 个目标，获得 ${ctx.hitTargets.size} 点怒气。`, actor.side === 0 ? "good" : "info");
      Array.from(ctx.hitTargets).forEach((id) => {
        const target = getTarget(state, id);
        if (target && target.kind === "bird" && isAlive(target)) {
          if (chanceCheck(state, 1, ctx.rng, { label: "补充能量·眩晕", actorId: actor.id, targetId: target.id })) {
            addStatus(state, target, { type: "stun" }, 1, ctx, { source: actor });
          }
        }
      });
    }

    // 炮手 · 火力压制：带有攻↓的敌人攻击后受到 1 点伤害
    if (!ctx.skipSuppress && isAlive(actor) && actor.statuses.some((s) => s.type === "atkDown")) {
      const suppressors = getAliveBirds(state, 1 - actor.side).filter((u) => hasStatus(u, "suppress"));
      suppressors.forEach((suppressor) => {
        log(state, `火力压制：${actor.name} 带着攻↓发动攻击，受到 ${suppressor.name} 的 1 点伤害。`, suppressor.side === 0 ? "good" : "info");
        loseHp(state, actor, 1, suppressor, { kind: "suppress" });
      });
    }
  }

  /* ───────────────────────────── 随机分配齐射 ───────────────────────────── */

  function defaultDistributeAllocation(state, actor, mainId, hits) {
    const validTargets = getEnemyTargets(state, actor.side);
    const validIds = new Set(validTargets.map((target) => target.id));
    const desired = Math.max(0, hits || 0);
    if (desired <= 0 || !validTargets.length) return {};
    const order = [];
    const add = (id) => {
      if (id && validIds.has(id) && !order.includes(id)) order.push(id);
    };
    // 若被嘲讽，先放进保护性嘲讽目标，再放进胁迫性嘲讽来源；其余按主目标、敌方顺序补足。
    getProtectedTauntTargets(state, actor).map((unit) => unit.id).forEach(add);
    tauntSourceIds(state, actor).forEach(add);
    add(mainId);
    for (const target of validTargets) add(target.id);
    const slots = [];
    order.forEach((id) => {
      if (slots.length < desired) slots.push(id);
    });
    while (slots.length < desired && order.length) slots.push(order[0]);
    const allocation = {};
    slots.forEach((id) => {
      allocation[id] = (allocation[id] || 0) + 1;
    });
    return allocation;
  }

  function validateDistributeAction(state, actor, spec, action) {
    const dist = spec.distribute;
    const mainId = action.targets && action.targets[0];
    const validMain = getValidTargetsForStep(state, actor, "enemy", []).some((t) => t.id === mainId);
    if (!validMain) throw new Error("请选择一个有效的齐射主目标");
    const validTargets = getEnemyTargets(state, actor.side);
    const validIds = new Set(validTargets.map((t) => t.id));
    const desired = Math.max(0, dist.hits || 0);
    if (desired <= 0 || !validTargets.length) throw new Error("当前没有可供齐射的敌方目标");
    let allocation = action.allocation;
    if (!allocation) allocation = defaultDistributeAllocation(state, actor, mainId, dist.hits);
    let total = 0;
    const chosenSlots = [];
    Object.keys(allocation).forEach((id) => {
      const count = Number(allocation[id]);
      if (!Number.isInteger(count) || count < 0) throw new Error("齐射分配次数必须是非负整数");
      if (count > desired) throw new Error(`齐射每个目标最多分配 ${desired} 次`);
      if (count > 0 && !validIds.has(id)) throw new Error("齐射目标无效");
      total += count;
      for (let i = 0; i < count; i += 1) chosenSlots.push(id);
    });
    if (total !== desired) throw new Error(`齐射必须恰好分配 ${desired} 次攻击（可重复选择同一目标）`);
    const chosenIds = Object.keys(allocation).filter((id) => Number(allocation[id]) > 0);
    if (!isTauntGroupValid(state, actor, chosenSlots, desired)) {
      throw new Error("被嘲讽时，齐射的攻击目标必须优先包含保护性嘲讽目标，并优先安排胁迫性嘲讽来源");
    }
    return allocation;
  }

  function executeDistributedAttack(state, actor, spec, action, ctx) {
    const dist = spec.distribute;
    let allocation = action.allocation;
    if (!allocation) allocation = defaultDistributeAllocation(state, actor, action.targets[0], dist.hits);
    const main = getTarget(state, action.targets[0]);
    if (main && dist.mark) {
      addStatus(state, main, dist.mark, dist.mark.turns == null ? 2 : dist.mark.turns, ctx);
    }
    const orderedIds = [];
    getEnemyTargets(state, actor.side).forEach((t) => orderedIds.push(t.id));
    ctx.mainAttackTargetId = action.targets[0];
    ctx.primaryAttackGroup = orderedIds.filter((id) => Number(allocation[id] || 0) > 0);
    orderedIds.forEach((id) => {
      const count = Number(allocation[id] || 0);
      if (count <= 0) return;
      const target = getTarget(state, id);
      if (!target || !isAlive(target) || !isAlive(actor)) return;
      const prof = modifyAttackProfile(dist.profile, actor, { factor: ctx.factor });
      for (let i = 0; i < count; i += 1) {
        if (!isAlive(target) || !isAlive(actor)) break;
        const res = rollAttackDamage(state, actor, target, prof, ctx.rng, { label: `${spec.name}·齐射`, fxKind: attackFxKindForCtx(ctx) });
        let volleyLog = `${actor.name}「${spec.name}」→ ${target.name}：${rollText(res.first.dice, `${res.first.total} 点伤害`)}（${profileText(prof)}）`;
        if (res.second) volleyLog += `；易伤/免伤换算为 ${profileText(res.converted)}，再掷 ${rollText(res.second.dice, `${res.total} 点伤害`)}`;
        log(state, volleyLog, actor.side === 0 ? "p0" : "p1");
        ctx.anyAttack = true;
        // 每一次齐射都单独命中；同一目标被分配多次时，每次各触发一次追击标记等受击效果。
        applyAttackHit(state, target, res.total, actor, ctx);
      }
    });
  }

  /* ───────────────────────────── 回合流程 ───────────────────────────── */

  /** 持续伤害 / 吸血：在该单位所属阵营的回合开始时结算（旗帜也会受持续伤害）。 */
  function tickDamageOverTime(state, rng, side) {
    const units = getAliveSideUnits(state, side).slice();
    units.forEach((unit) => {
      if (!isAlive(unit)) return;
      const damageStatuses = unit.statuses.filter((status) => status.type === "dot" || status.type === "leech").slice();
      damageStatuses.forEach((status) => {
        if (!isAlive(unit) || !unit.statuses.includes(status) || state.over) return;
        const source = status.sourceId ? getTarget(state, status.sourceId) : null;
        const effectiveSource = source && isAlive(source) ? source : null;
        const label = status.type === "leech" ? "吸血·持续伤害" : "持续伤害";
        const res = rollProfile(state, normalizeProfile(status.profile), rng, {
          label,
          targetId: unit.id,
          hits: status.hits || 1
        });
        log(
          state,
          `${unit.name} 的「${statusLabel(status)}」：${rollText(res.dice, `受到 ${res.total} 点持续伤害`)}。`,
          unit.side === 0 ? "p1" : "p0"
        );
        const actual = loseHp(state, unit, res.total, effectiveSource, { kind: status.type === "leech" ? "leech" : "dot" });
        emit(state, "dot", { targetId: unit.id, amount: actual, statusType: status.type, sourceId: effectiveSource ? effectiveSource.id : null });
        if (status.type === "leech" && actual > 0 && effectiveSource && isAlive(effectiveSource)) {
          const healed = healUnitFlat(state, effectiveSource, actual, effectiveSource, "吸血", { rng });
          if (healed > 0) log(state, `吸血：${effectiveSource.name} 回复 ${healed} 点生命。`, effectiveSource.side === 0 ? "good" : "info");
        }
      });
    });
  }

  function startTurnEffects(state, rng) {
    const side = state.activeSide;
    // 复活
    state.units
      .filter((u) => u.side === side && u.down && u.reviveTurn <= state.turn)
      .sort((a, b) => a.slot - b.slot)
      .forEach((unit) => {
        unit.down = false;
        unit.hp = unit.maxHp;
        unit.charged = false;
        unit.acted = false;
        unit.statuses = [];
        emit(state, "revive", { unitId: unit.id });
        log(state, `${unit.name} 休整结束，以 ${unit.maxHp} 点生命重新加入战场！`, unit.side === 0 ? "good" : "info");
      });
    // 重置行动
    state.units.filter((u) => u.side === side && !u.down && u.hp > 0).forEach((u) => (u.acted = false));
    // 回合开始时先结算持续伤害与吸血（目标可以在自己的回合开始被持续伤害击倒）
    tickDamageOverTime(state, rng, side);
    if (state.over) return;
    // 回合开始时的回复
    getAliveSideUnits(state, side).forEach((unit) => {
      unit.statuses
        .filter((s) => s.type === "regen")
        .forEach((s) => {
          for (let i = 0; i < (s.hits || 1); i += 1) {
            const res = rollProfile(state, normalizeProfile(s.profile), rng, { label: "持续回复", targetId: unit.id, hits: 1 });
            log(state, `${unit.name}「持续回复」：${rollText(res.dice, `回复 ${res.total}`)}`, unit.side === 0 ? "good" : "info");
            healUnitFlat(state, unit, res.total, unit, "持续回复", { rng });
          }
        });
      unit.statuses
        .filter((s) => s.type === "resonance")
        .forEach((s) => {
          const missing = getAliveBirds(state, 1 - unit.side).reduce((sum, enemy) => sum + (enemy.maxHp - enemy.hp), 0);
          if (missing > 0) {
            const healProfile = damageProfileFromConcrete(missing, s.fraction || 1 / 6);
            const healRoll = rollProfile(state, healProfile, rng, { label: "欢乐共鸣", targetId: unit.id });
            log(state, `${unit.name}「欢乐共鸣」：敌方已损生命合计 ${missing}，${rollText(healRoll.dice, `回复 ${healRoll.total} 点`)}（${profileText(healProfile)}，不向上取整）。`, unit.side === 0 ? "good" : "info");
            healUnitFlat(state, unit, healRoll.total, unit, "欢乐共鸣", { rng });
          }
        });
    });
  }

  function endTurnInternal(state, rng) {
    if (state.over) return false;
    const endedTurn = state.turn;
    expireStatuses(state, endedTurn);
    state.turn += 1;
    state.activeSide = (state.turn - 1) % 2;
    state.actionsThisTurn = 0;
    emit(state, "turn", { side: state.activeSide, turn: state.turn });
    log(state, `── 第 ${Math.ceil(state.turn / 2)} 轮 · ${state.activeSide === 0 ? "我方" : "敌方"}回合 ──`, "turn");
    startTurnEffects(state, rng);
    return true;
  }

  function autoAdvanceIfNeeded(state, rng) {
    let guard = 0;
    while (!state.over && eligibleUnits(state).length === 0 && guard < 12) {
      endTurnInternal(state, rng);
      guard += 1;
    }
    return state;
  }

  function endTurn(state, rng) {
    if (state.over) return state;
    state.events = [];
    endTurnInternal(state, rng);
    autoAdvanceIfNeeded(state, rng);
    return state;
  }

  function normalizeAction(action) {
    const out = {
      kind: action.kind,
      unitId: action.unitId,
      targets: (action.targets || []).slice(),
      allocation: action.allocation ? Object.assign({}, action.allocation) : undefined
    };
    return out;
  }

  function performAction(state, rawAction, rng) {
    if (!state || state.over) throw new Error("对局已经结束");
    const action = normalizeAction(rawAction || {});
    const unit = state.units.find((u) => u.id === action.unitId);
    if (!unit) throw new Error("找不到行动的小鸟");
    const available = getAvailableActions(state, unit.id);
    const picked = available.find((item) => item.kind === action.kind);
    if (!picked) throw new Error("未知的行动类型");
    if (!picked.enabled) throw new Error(picked.reason || "这只鸟现在不能行动");
    state.events = [];
    const cls = classOf(unit);
    const bird = DATA.birdsById[unit.birdId];

    if (action.kind === "chargeUp") {
      if (action.targets.length) throw new Error("蓄力不需要目标");
      unit.charged = true;
      unit.acted = true;
      state.actionsThisTurn += 1;
      log(state, `${unit.name} 开始蓄力，下一次普通攻击将自动使用蓄力版本。`, unit.side === 0 ? "p0" : "p1");
      emit(state, "charge", { unitId: unit.id });
      autoAdvanceIfNeeded(state, rng);
      return state;
    }

    let spec = picked.spec;
    let usedCharged = false;
    if (action.kind === "attack") {
      usedCharged = !!unit.charged;
      spec = usedCharged ? cls.charge : cls.attack;
    } else if (action.kind === "skill") {
      spec = cls.skill;
    } else if (action.kind === "ultimate-bird") {
      spec = bird.ultimate;
    } else if (action.kind === "rage-class") {
      spec = cls.rage;
    }
    const chosen = [];
    while (true) {
      const prompt = getTargetPrompt(state, unit, spec, action.kind, chosen);
      if (prompt.done) break;
      const targetId = action.targets[chosen.length];
      const target = prompt.validTargets.find((t) => t.id === targetId);
      if (!target) {
        throw new Error("目标无效：可能已倒下、受嘲讽限制，或多目标攻击需要选择足够的不同目标");
      }
      chosen.push(target.id);
    }
    if (action.targets.length !== chosen.length) {
      throw new Error(`「${spec.name}」需要选择 ${chosen.length} 个目标，实际收到 ${action.targets.length} 个`);
    }
    action.targets = chosen;
    let allocation = null;
    if (spec.distribute) allocation = validateDistributeAction(state, unit, spec, action);

    let label = `${unit.name}·${unit.className} 使用「${spec.name}」`;
    if (picked.cost) {
      state.rage[unit.side] = Math.max(0, state.rage[unit.side] - picked.cost);
      emit(state, "rage", { side: unit.side, before: state.rage[unit.side] + picked.cost, after: state.rage[unit.side], delta: -picked.cost });
      label += `（消耗 30 怒气）`;
    }
    if (usedCharged) unit.charged = false;
    log(state, label + "。", unit.side === 0 ? "p0" : "p1");
    if (action.kind === "ultimate-bird") {
      emit(state, "birdUltimate", {
        actorId: unit.id,
        unitId: unit.id,
        birdId: unit.birdId,
        name: spec.name,
        side: unit.side
      });
    }
    if (action.kind === "rage-class") {
      emit(state, "classRageUltimate", {
        actorId: unit.id,
        unitId: unit.id,
        classId: unit.classId,
        className: unit.className,
        birdId: unit.birdId,
        color: unit.color,
        name: spec.name,
        side: unit.side,
        targets: action.targets.slice()
      });
    }
    const ctx = {
      actor: unit,
      actorSide: unit.side,
      targets: action.targets.slice(),
      rng,
      factor: 1,
      actionKind: action.kind,
      isBasicAttack: action.kind === "attack" && !usedCharged,
      chargedUsed: usedCharged,
      name: spec.name,
      debuffsAll: false,
      minTurns: 0,
      isCounter: false,
      isCopy: false,
      skipMirrorTrigger: false,
      skipPursuit: false,
      skipEnergize: false,
      skipSuppress: false,
      depth: 0,
      dynamicAttackGroups: buildDynamicAttackGroups(state, unit, spec, chosen),
      primaryAttackGroup: primaryAttackGroupForSpec(spec, chosen)
    };
    if (spec.distribute) executeDistributedAttack(state, unit, spec, Object.assign({}, action, { allocation }), ctx);
    else executeSteps(state, spec.execute || [], ctx);
    finalizeAttackTriggers(state, ctx, spec);

    unit.acted = true;
    state.actionsThisTurn += 1;
    if (!state.over) autoAdvanceIfNeeded(state, rng);
    return state;
  }

  return {
    RAGE_MAX,
    FLAG_HP,
    BUFF_TYPES,
    DEBUFF_TYPES,
    STATUS_NAMES,
    createRng,
    createGame,
    getTarget,
    isAlive,
    getAliveBirds,
    getAliveSideUnits,
    hasStatus,
    hasDebuff,
    isControlled,
    getTaunters,
    getProtectedTauntTargets,
    isTauntGroupValid,
    isProtectiveTaunt,
    isBuffStatus,
    isDebuffStatus,
    getEnemyTargets,
    getAllEnemyTargets,
    getRequiredTargetSteps,
    getValidTargetsForStep,
    getTargetPrompt,
    getAttackInstanceCount: attackInstanceCount,
    canUnitAct,
    eligibleUnits,
    getAvailableActions,
    statusLabel,
    statusTurnsLeft,
    reviveTurnsLeft,
    statusDescription,
    pctText,
    normalizeProfile,
    scaleProfile,
    modifyAttackProfile,
    targetDamageFactor,
    damageProfileFromConcrete,
    rollAttackDamage,
    profileText,
    performAction,
    endTurn,
    autoAdvanceIfNeeded,
    startTurnEffects,
    loseHp,
    healUnitFlat,
    addStatus
  };
});
