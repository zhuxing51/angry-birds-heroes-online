/* 怒鸟英雄传 — 选秀与电脑对手（启发式评估 + 小规模前瞻） */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./data.js"), require("./engine.js"));
  else root.HeroesAI = factory(root.HeroesData, root.HeroesEngine);
})(typeof globalThis !== "undefined" ? globalThis : this, function (DATA, E) {
  "use strict";

  const PREFERENCES = {
    red: ["red_knight", "red_samurai", "red_paladin", "red_avenger", "red_guardian", "red_stone"],
    yellow: ["yellow_thunder", "yellow_raptor", "yellow_wizard", "yellow_mage", "yellow_rain", "yellow_illusionist"],
    white: ["white_lady", "white_priest", "white_poet", "white_witch", "white_oracle", "white_druid"],
    black: ["black_captain", "black_pirate", "black_gunner", "black_yeti", "black_berserker", "black_seadog"],
    blue: ["blue_sharpshooter", "blue_spy", "blue_liar", "blue_hider", "blue_rogue", "blue_treasure"]
  };

  function shuffle(list, rng) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** 为一方发牌：每只鸟从 6 个职业中随机获得 2 个。 */
  function dealDraftOptions(rng) {
    return DATA.BIRDS.map((bird) => {
      const pool = DATA.CLASSES.filter((cls) => cls.color === bird.color);
      const picked = shuffle(pool, rng).slice(0, 2);
      return { birdId: bird.id, classIds: picked.map((cls) => cls.id) };
    });
  }

  function preferredClass(birdId, options) {
    const prefs = PREFERENCES[birdId] || [];
    return options.slice().sort((a, b) => prefs.indexOf(a) - prefs.indexOf(b))[0];
  }

  /** 电脑按偏好从两张职业牌里选一张，再选 3 只鸟。 */
  function autoDraft(rng, style) {
    const dealt = dealDraftOptions(rng);
    const chosen = dealt.map((entry) => ({
      birdId: entry.birdId,
      classId: style === "random" ? entry.classIds[Math.floor(rng() * entry.classIds.length)] : preferredClass(entry.birdId, entry.classIds)
    }));
    return shuffle(chosen, rng)
      .slice(0, 3)
      .sort((a, b) => DATA.BIRDS.findIndex((bird) => bird.id === a.birdId) - DATA.BIRDS.findIndex((bird) => bird.id === b.birdId));
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function scoreState(state, side) {
    if (state.over) return (state.winner === side ? 1 : -1) * 200000 + (state.winner === side ? state.flags[1 - side].hp : state.flags[side].hp);
    const opp = 1 - side;
    let score = 0;
    // 胜负只看旗帜：对旗帜的伤害权重远高于对鸟的消耗（鸟会在两回合后归来）。
    score += (state.flags[side].hp - state.flags[opp].hp) * 24;
    // 兵临城下时，旗帜生命比鸟的价值更高
    if (state.flags[opp].hp <= 15) score += (15 - state.flags[opp].hp) * 8;
    if (state.flags[side].hp <= 15) score -= (15 - state.flags[side].hp) * 8;
    state.units.forEach((unit) => {
      const mine = unit.side === side;
      const sign = mine ? 1 : -1;
      if (unit.down) {
        score -= sign * 16;
      } else {
        score += sign * (unit.hp * 2.4 + 4);
        if (unit.charged) score += sign * 3.2;
        unit.statuses.forEach((status) => {
          if (E.isBuffStatus(status, unit)) score += sign * 1.15;
          if (E.isDebuffStatus(status, unit)) score -= sign * 1.15;
          if (status.type === "stun" || status.type === "freeze") score -= sign * 1.8;
          if (status.type === "vuln") score -= sign * 1.2;
        });
      }
    });
    score += (state.rage[side] - state.rage[opp]) * 0.9;
    // 让 AI 对“下回合能否使用大力”有一点耐心：接近 30 的怒气略加分
    score += Math.min(state.rage[side], 30) * 0.2;
    return score;
  }

  function makeActionCandidates(state, side) {
    const candidates = [];
    E.eligibleUnits(state).forEach((unit) => {
      const actions = E.getAvailableActions(state, unit.id).filter((item) => item.enabled);
      actions.forEach((item) => {
        const spec = item.spec;
        if (!spec) {
          candidates.push({ kind: item.kind, unitId: unit.id, targets: [] });
          return;
        }
        if (spec.distribute) {
          const dist = spec.distribute;
          const mainOptions = E.getValidTargetsForStep(state, unit, "enemy", [], spec);
          const targets = E.getEnemyTargets(state, side);
          const hits = Math.max(0, dist.hits || 0);
          const plans = [];
          const allocation = {};
          const choose = (index, remaining) => {
            if (index === targets.length) {
              if (remaining !== 0) return;
              const slots = [];
              targets.forEach((target) => {
                for (let i = 0; i < (allocation[target.id] || 0); i += 1) slots.push(target.id);
              });
              if (E.isTauntGroupValid(state, unit, slots, hits)) plans.push({ ...allocation });
              return;
            }
            const id = targets[index].id;
            for (let count = 0; count <= remaining; count += 1) {
              allocation[id] = count;
              choose(index + 1, remaining - count);
            }
            delete allocation[id];
          };
          if (targets.length && hits > 0) choose(0, hits);
          mainOptions.forEach((main) => {
            plans.forEach((allocation) => {
              candidates.push({ kind: item.kind, unitId: unit.id, targets: [main.id], allocation: Object.assign({}, allocation) });
            });
          });
          return;
        }
        const build = (chosen) => {
          const prompt = E.getTargetPrompt(state, unit, spec, item.kind, chosen);
          if (prompt.done) {
            candidates.push({ kind: item.kind, unitId: unit.id, targets: chosen.slice() });
            return;
          }
          prompt.validTargets.forEach((target) => {
            chosen.push(target.id);
            build(chosen);
            chosen.pop();
          });
        };
        build([]);
      });
    });
    return candidates;
  }

  function candidateScore(baseState, action, side, turnSeed) {
    const seeds = [11, 29, 47];
    let total = 0;
    for (const seed of seeds) {
      const clone = cloneState(baseState);
      const rng = E.createRng(seed + turnSeed * 37 + action.unitId.length * 5);
      try {
        E.performAction(clone, JSON.parse(JSON.stringify(action)), rng);
      } catch (error) {
        return -1e9;
      }
      total += scoreState(clone, side);
    }
    let score = total / seeds.length;
    const unit = baseState.units.find((u) => u.id === action.unitId);
    if (action.kind === "chargeUp" && unit) {
      // 蓄力本身不造成即时收益，给一点前瞻价值，避免 AI 永远不蓄力
      const targetExists = E.getEnemyTargets(baseState, side).length > 0;
      score += targetExists ? 4.5 : 0;
    }
    if (action.kind === "ultimate-bird" || action.kind === "rage-class") {
      // 同等收益下，电脑倾向于把辣椒留到更赚的时机
      score -= 1.5;
    }
    return score;
  }

  /**
   * 选出当前回合电脑要走的一步；若没有可行动单位则返回 null。
   * 返回的是标准 action，可直接交给 engine.performAction。
   */
  function chooseAction(state, side) {
    if (!state || state.over || state.activeSide !== side) return null;
    const base = cloneState(state);
    base.events = [];
    const candidates = makeActionCandidates(base, side);
    if (!candidates.length) return null;
    const baseScore = scoreState(base, side);
    let best = null;
    let bestScore = -Infinity;
    const turnSeed = base.turn * 13 + base.units.filter((u) => u.side === side).reduce((sum, u) => sum + u.hp, 0);
    candidates.forEach((action) => {
      const result = candidateScore(base, action, side, turnSeed);
      const adjusted = result - baseScore * 0.25 + (result > 0 ? 0 : -1000);
      // result 已经包含绝对局面评分；baseScore*0.25 只做轻微的“少冒险”修正
      if (adjusted > bestScore) {
        bestScore = adjusted;
        best = action;
      }
    });
    return best;
  }

  return {
    dealDraftOptions,
    autoDraft,
    preferredClass,
    chooseAction,
    makeActionCandidates,
    scoreState
  };
});
