/* Engine regression tests — run: node tests/engine.test.js */
const assert = require("node:assert/strict");
const D = require("../js/data.js");
const E = require("../js/engine.js");
const AI = require("../js/ai.js");
require("../js/art.js");
const Art = globalThis.HeroesArt;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("  ✓ " + name);
  } catch (error) {
    failed += 1;
    console.log("  ✗ " + name);
    console.error(error && error.stack ? error.stack : error);
  }
}

/** Deterministic d6 sequence: values 1–6; missing values repeat the last one. */
function dice(...values) {
  let index = 0;
  return () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    return (value - 1) / 6 + 0.0001;
  };
}

function game(playerTeam, enemyTeam, seed = 3) {
  return E.createGame({
    playerTeam: playerTeam || [
      { birdId: "red", classId: "red_knight" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "white", classId: "white_priest" }
    ],
    enemyTeam: enemyTeam || [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "blue", classId: "blue_spy" }
    ],
    seed
  });
}

function action(state, unit, kind, targets, rng, extra) {
  return E.performAction(state, Object.assign({ kind, unitId: unit.id, targets: targets || [] }, extra || {}), rng);
}

/** Build a legal pre-selected target list using preferred ids first (for N× multi-target attacks). */
function completeTargets(state, unit, kind, preferred) {
  const item = E.getAvailableActions(state, unit.id).find((a) => a.kind === kind);
  assert.ok(item, `missing action ${kind}`);
  const chosen = [];
  let guard = 0;
  while (true) {
    const prompt = E.getTargetPrompt(state, unit, item.spec, kind, chosen);
    if (prompt.done) break;
    const groupChosen = chosen.slice(prompt.groupStart);
    const wanted = preferred || [];
    let pick = wanted.find((id) => prompt.validTargets.some((t) => t.id === id) && !groupChosen.includes(id));
    if (!pick) {
      const option = prompt.validTargets.find((t) => !groupChosen.includes(t.id)) || prompt.validTargets[0];
      pick = option ? option.id : null;
    }
    assert.ok(pick, `no valid target at step ${chosen.length}`);
    chosen.push(pick);
    guard += 1;
    assert.ok(guard < 30, "target prompt did not finish");
  }
  return chosen;
}

function setActive(state, side, turn) {
  state.turn = turn;
  state.activeSide = side;
  state.actionsThisTurn = 0;
  state.units.forEach((unit) => {
    unit.acted = false;
  });
}

console.log("\n数据完整性与公式");

test("5 只小鸟、30 个职业，每个颜色 6 个职业，所有行动字段齐全", () => {
  assert.equal(D.BIRDS.length, 5);
  assert.equal(D.CLASSES.length, 30);
  for (const color of Object.keys(D.COLORS)) {
    assert.equal(D.CLASSES.filter((c) => c.color === color).length, 6, color);
  }
  assert.deepEqual(D.BIRDS.map((b) => b.hp), [12, 8, 11, 10, 9]);
  for (const cls of D.CLASSES) {
    assert.ok(cls.attack && cls.charge && cls.skill && cls.rage, cls.id);
    for (const key of ["attack", "charge", "skill", "rage"]) {
      assert.ok(cls[key].name && cls[key].desc && Array.isArray(cls[key].execute), `${cls.id}.${key}`);
    }
  }
});

test("伤害换算工具：阈值 1–3 舍去、4–5 进 1 作整数攻击量；加攻只改基础值，易伤按具体伤害换算", () => {
  assert.deepEqual(E.normalizeProfile([1, 6]), { base: 2, bonus: 0 });
  const up = { statuses: [{ type: "atkUp", pct: 1 / 3 }] };
  const down = { statuses: [{ type: "atkDown", pct: 1 / 3 }] };
  // 2/4 攻击量按 3 算：上升3×1/3=1 → 3/4；下降同样减1 → 1/4。
  assert.equal(E.profileText(E.modifyAttackProfile([2, 4], up)), "3/4");
  assert.equal(E.profileText(E.modifyAttackProfile([2, 4], down)), "1/4");
  // 阈值 1、2、3 不提供整数攻击量；4、5 才进 1。
  for (const [profile, expected] of [
    [[2, 1], "3/1"],
    [[2, 2], "3/2"],
    [[2, 3], "3/3"],
    [[2, 4], "3/4"],
    [[2, 5], "3/5"]
  ]) {
    assert.equal(E.profileText(E.modifyAttackProfile(profile, up)), expected, JSON.stringify(profile));
  }
  assert.equal(E.profileText(E.modifyAttackProfile([1, 5], up)), "2/5", "加攻保留 / 后的阈值");
  assert.deepEqual(E.damageProfileFromConcrete(4, 7 / 6), { base: 4, bonus: 4 });
  assert.deepEqual(E.damageProfileFromConcrete(3, 7 / 6), { base: 3, bonus: 3 });
  assert.ok(Math.abs(E.targetDamageFactor({ statuses: [{ type: "vuln", pct: 1 / 6 }, { type: "mitigation", pct: 1 / 3 }] }) - 5 / 6) < 1e-9);
});

test("每个状态都有专属图标：覆盖数据与旧状态类型，图标名称和 SVG 都不重复", () => {
  const types = new Set(["atkMinus", "lifesteal"]);
  const collect = (value) => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (!value || typeof value !== "object") return;
    Object.entries(value).forEach(([key, child]) => {
      if ((key === "status" || key === "mark") && child && typeof child === "object" && typeof child.type === "string") {
        types.add(child.type);
      }
      collect(child);
    });
  };
  D.CLASSES.forEach((cls) => ["attack", "charge", "skill", "rage"].forEach((key) => collect(cls[key])));
  D.BIRDS.forEach((bird) => collect(bird.ultimate));
  assert.ok(types.size >= 33, `发现 ${types.size} 种状态`);
  const names = [];
  const markups = [];
  [...types].sort().forEach((type) => {
    assert.ok(Art.STATUS_ICONS[type], `${type} 缺少状态图标映射`);
    names.push(Art.STATUS_ICONS[type]);
    const markup = Art.statusIcon(type, 12);
    assert.match(markup, /class="ui-icon"/);
    assert.notEqual(markup, Art.icon("star", 12), `${type} 不能退回到通用星标`);
    markups.push(markup);
  });
  assert.equal(new Set(names).size, names.length, "每个状态必须映射到不同的图标名称");
  assert.equal(new Set(markups).size, markups.length, "每个状态必须渲染出不同的 SVG 图标");
});

console.log("\n回合、骰子与怒气");

test("普通攻击：1/5 掷出 5 造成 2 点；旗血 -2，双方怒气 +2；先手首回合只动 1 鸟后换边", () => {
  const state = game();
  const attacker = state.units[0];
  // 将守方第一只鸟改为高血量的白公主，避免 2 点直接击倒
  const defender = state.units[3];
  defender.birdId = "white";
  defender.maxHp = 11;
  defender.hp = 11;
  action(state, attacker, "attack", [defender.id], dice(5));
  assert.equal(defender.hp, 9);
  assert.equal(state.rage[0], 2);
  assert.equal(state.rage[1], 2);
  assert.equal(state.turn, 2);
  assert.equal(state.activeSide, 1);
  // 第一回合结束后，第二回合（对手）可行动鸟为 3 只
  assert.equal(E.eligibleUnits(state).length, 3);
});

test("辣椒/旗帜不参与怒气：攻击旗帜和旗帜受击都不增加任何一方的怒气", () => {
  const state = game();
  action(state, state.units[0], "attack", ["flag_1"], dice(6));
  // 剑击 1/5，掷 6 -> 1 点
  assert.equal(state.flags[1].hp, 59);
  assert.equal(state.rage[0], 0);
  assert.equal(state.rage[1], 0);
});

test("蓄力消耗本回合行动；下一个己方回合的普攻自动用蓄力版本并消耗蓄力", () => {
  const state = game(
    [
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "blue", classId: "blue_spy" }
    ]
  );
  setActive(state, 0, 3);
  const attacker = state.units[0];
  action(state, attacker, "chargeUp", [], dice(6));
  assert.equal(attacker.charged, true);
  assert.equal(attacker.acted, true);
  assert.equal(state.activeSide, 0);
  E.endTurn(state, dice(6)); // -> 对手
  assert.equal(state.activeSide, 1);
  E.endTurn(state, dice(6)); // -> 回到己方
  assert.equal(state.activeSide, 0);
  assert.equal(attacker.charged, true);
  const available = E.getAvailableActions(state, attacker.id);
  assert.equal(available.find((a) => a.kind === "attack").name, "能量耗尽·蓄力");
  const rng = dice(1, 6, 3);
  const targets = completeTargets(state, attacker, "attack", [state.units[3].id, state.units[4].id, state.units[5].id]);
  action(state, attacker, "attack", targets, rng);
  assert.equal(attacker.charged, false);
  // 3×1/3：三个不同目标分别受到 2、1、2 点伤害
  assert.equal(state.units[3].hp, 8);
  assert.equal(state.units[4].hp, 7);
  assert.equal(state.units[5].hp, 7);
});

test("先手首回合限制只作用于第 1 回合；之后同一回合可依次行动多只鸟", () => {
  const state = game();
  setActive(state, 0, 3);
  action(state, state.units[0], "attack", ["flag_1"], dice(6));
  assert.equal(state.activeSide, 0, "第三回合不应自动换边");
  assert.equal(E.eligibleUnits(state).length, 2);
  action(state, state.units[1], "chargeUp", [], dice(6));
  assert.equal(state.activeSide, 0);
  assert.equal(E.eligibleUnits(state).length, 1);
});

test("阵亡：休整 2 个己方回合后满血归队；阵亡方扣除该鸟生命上限的怒气", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_samurai" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "red", classId: "red_avenger" }
    ],
    [
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "white", classId: "white_priest" }
    ]
  );
  const target = state.units[3];
  target.hp = 1;
  state.rage[1] = 20;
  // 神龙击 3×0/5：三个不同敌人各受到 1 点；被集火的目标只扣到 0 点，其余两人各扣 1 点
  const targets = completeTargets(state, state.units[0], "attack", [target.id, state.units[4].id, state.units[5].id]);
  action(state, state.units[0], "attack", targets, dice(1, 1, 1));
  assert.equal(target.down, true);
  assert.equal(target.hp, 0);
  assert.equal(state.rage[1], 15, "20 + 3(三只鸟各受伤 1 点) - 8(飞镖黄生命上限)");
  assert.equal(target.reviveTurn, 6);
  assert.equal(E.reviveTurnsLeft(state, target), 2, "退场时倒计时为还需休整 2 个己方回合");
  // 回合推进：2、3、4、5、6；第 6 半回合（敌方第 3 次行动）开始时归队
  E.endTurn(state, dice(6));
  assert.equal(E.reviveTurnsLeft(state, target), 1, "错过第一个休整回合（第 2 半回合）后减为 1");
  E.endTurn(state, dice(6));
  assert.equal(E.reviveTurnsLeft(state, target), 1, "第二个休整回合期间保持 1");
  assert.equal(target.down, true);
  E.endTurn(state, dice(6));
  assert.equal(E.reviveTurnsLeft(state, target), 0, "下个己方回合开始时就将归队");
  assert.equal(target.down, true);
  E.endTurn(state, dice(6));
  assert.equal(state.turn, 6);
  assert.equal(state.activeSide, 1);
  assert.equal(target.down, false);
  assert.equal(E.reviveTurnsLeft(state, target), 0);
  assert.equal(target.hp, 8);
  assert.equal(target.acted, false);
});

test("辣椒：30 怒气才可用；用后归零再按造成的伤害重新积攒", () => {
  const state = game();
  setActive(state, 0, 3);
  const unit = state.units[0];
  assert.equal(E.getAvailableActions(state, unit.id).find((a) => a.kind === "ultimate-bird").enabled, false);
  state.rage[0] = 30;
  assert.equal(E.getAvailableActions(state, unit.id).find((a) => a.kind === "ultimate-bird").enabled, true);
  // 英雄突击 1×8/0，打敌方小鸟：造成 8 点伤害，双方各获得 8 点怒气
  const victim = state.units[3];
  const ultTargets = completeTargets(state, unit, "ultimate-bird", [victim.id]);
  action(state, unit, "ultimate-bird", ultTargets, dice(6));
  assert.equal(victim.hp, 2);
  assert.equal(state.flags[1].hp, 60, "打鸟不应误伤旗帜");
  assert.equal(state.rage[0], 8);
  assert.equal(state.rage[1], 8);
});

test("五只鸟角色大招都会发出 birdUltimate 事件供专属特效使用", () => {
  const birds = [
    ["red", "red_knight"],
    ["yellow", "yellow_thunder"],
    ["white", "white_priest"],
    ["black", "black_pirate"],
    ["blue", "blue_liar"]
  ];
  birds.forEach(([birdId, classId]) => {
    const state = game([{ birdId, classId }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
    setActive(state, 0, 3);
    const unit = state.units[0];
    state.rage[0] = 30;
    const targets = completeTargets(state, unit, "ultimate-bird", []);
    action(state, unit, "ultimate-bird", targets, dice(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1));
    const event = state.events.find((e) => e.type === "birdUltimate");
    assert.ok(event, `${birdId} 缺少 birdUltimate 事件`);
    assert.equal(event.birdId, birdId);
    assert.equal(event.name, D.birdsById[birdId].ultimate.name);
    assert.equal(event.actorId, unit.id);
  });
});

test("嘲讽来源：被嘲讽者必须优先攻击挂嘲讽的人；给我方敌人上嘲讽不会限制我方选敌；控制状态无法行动", () => {
  const state = game();
  setActive(state, 0, 3);
  const source = state.units[0];
  const tauntedEnemy = state.units[3];
  const ctx = { actor: source, rng: dice(6) };
  E.addStatus(state, tauntedEnemy, { type: "taunt" }, 1, ctx);
  const taunt = tauntedEnemy.statuses.find((s) => s.type === "taunt");
  assert.equal(taunt.sourceId, source.id, "嘲讽必须记录状态源");
  // 我方给敌方上嘲讽：我方选敌不受限制
  let prompt = E.getTargetPrompt(state, source, D.byId.red_knight.attack, "attack", []);
  assert.ok(prompt.validTargets.length > 1, "我方不应被迫攻击被我们嘲讽的敌人");
  // 敌方被嘲讽者用单目标攻击：只能攻击给它挂嘲讽的来源
  prompt = E.getTargetPrompt(state, tauntedEnemy, D.byId.black_pirate.attack, "attack", []);
  assert.deepEqual(prompt.validTargets.map((t) => t.id), [source.id]);
  assert.equal(E.isControlled(tauntedEnemy), false);
  E.addStatus(state, source, { type: "stun" }, 1, ctx);
  assert.equal(E.canUnitAct(state, source), false);

  // 多目标攻击不必全打嘲讽来源，但每个目标组都必须包含它
  const state2 = game(
    [
      { birdId: "red", classId: "red_knight" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_gunner" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "blue", classId: "blue_spy" }
    ]
  );
  setActive(state2, 1, 4);
  const tauntedGunner = state2.units[3];
  const playerSource = state2.units[0];
  E.addStatus(state2, tauntedGunner, { type: "taunt" }, 2, { actor: playerSource, rng: dice(6) });
  const spec = D.byId.black_gunner.attack;
  let multi = E.getTargetPrompt(state2, tauntedGunner, spec, "attack", []);
  assert.equal(multi.groupSize, 3);
  assert.ok(multi.validTargets.some((t) => t.id === playerSource.id));
  const otherA = state2.units[1];
  const otherB = state2.units[2];
  multi = E.getTargetPrompt(state2, tauntedGunner, spec, "attack", [otherA.id]);
  assert.equal(multi.validTargets.some((t) => t.id === otherA.id), false);
  multi = E.getTargetPrompt(state2, tauntedGunner, spec, "attack", [otherA.id, otherB.id]);
  assert.deepEqual(multi.validTargets.map((t) => t.id), [playerSource.id], "最后一个目标位必须留给嘲讽来源");
  // 先选嘲讽来源后，剩余目标位仍可自由选择其他敌人
  multi = E.getTargetPrompt(state2, tauntedGunner, spec, "attack", [playerSource.id]);
  assert.ok(multi.validTargets.length >= 3);
  // 嘲讽来源倒下后，嘲讽不再生效
  playerSource.down = true;
  playerSource.hp = 0;
  multi = E.getTargetPrompt(state2, tauntedGunner, spec, "attack", []);
  assert.equal(multi.validTargets.length, 3, "来源倒下后可选剩余 2 只鸟与旗帜");
});

console.log("\n状态、反伤、反击与职业特例");

test("免伤按具体伤害结算：剑击 1/5 首掷 3 得 2 点；2×2/3=1.333→1/2，第二掷 3 得 1 点", () => {
  const state = game();
  setActive(state, 0, 3);
  const defender = state.units[3];
  defender.birdId = "white";
  defender.maxHp = 11;
  defender.hp = 11;
  const ctx = { actor: state.units[0], rng: dice(6) };
  E.addStatus(state, defender, { type: "mitigation", pct: 1 / 3 }, 2, ctx);
  // 第一掷 3：1/5 基础1且 ≤5 →2 点；目标免伤1/3 → 具体伤害 2×2/3=1.333 换算为 1/2；第二掷 3 > 2 →1 点。
  action(state, state.units[0], "attack", [defender.id], dice(3, 3));
  assert.equal(defender.hp, 10);
  const rolls = state.events.filter((e) => e.type === "roll" && e.rollKind === "attack" && e.actorId === state.units[0].id);
  assert.equal(rolls.length, 2);
  assert.equal(rolls[0].secondStage, false);
  assert.deepEqual([rolls[0].base, rolls[0].bonus, rolls[0].damage], [1, 5, 2]);
  assert.equal(rolls[1].secondStage, true);
  assert.deepEqual([rolls[1].base, rolls[1].bonus, rolls[1].damage], [1, 2, 1]);
});

test("示例：2/4 加攻1/3按3的1/3=1→3/4；首掷2得4；易伤1/6→4/4；第二掷4得5", () => {
  const state = game([
    { birdId: "black", classId: "black_pirate" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ]);
  setActive(state, 0, 3);
  const attacker = state.units[0];
  const target = state.units[3];
  E.addStatus(state, attacker, { type: "atkUp", pct: 1 / 3 }, 2, { actor: attacker, rng: dice(6) });
  E.addStatus(state, target, { type: "vuln", pct: 1 / 6 }, 2, { actor: attacker, rng: dice(6) });
  action(state, attacker, "attack", [target.id], dice(2, 4));
  assert.equal(target.hp, 5, "10 - 5 = 5");
  const rolls = state.events.filter((e) => e.type === "roll" && e.rollKind === "attack" && e.actorId === attacker.id);
  assert.equal(rolls.length, 2);
  assert.deepEqual([rolls[0].base, rolls[0].bonus, rolls[0].dice, rolls[0].damage, rolls[0].secondStage], [3, 4, [2], 4, false]);
  assert.deepEqual([rolls[1].base, rolls[1].bonus, rolls[1].dice, rolls[1].damage, rolls[1].secondStage], [4, 4, [4], 5, true]);
});

test("反伤：受击后对攻击者造成对应公式伤害", () => {
  const state = game(
    [{ birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }]
  );
  setActive(state, 1, 2);
  const defender = state.units[0];
  const attacker = state.units[3];
  E.addStatus(state, defender, { type: "reflect", hits: 1, profile: [2, 0] }, 3, { actor: defender, rng: dice(6) });
  action(state, attacker, "attack", [defender.id], dice(6));
  // 海盗 1×2/4 掷 6 -> 2 点；反伤 2 点；攻击者 10 -> 8
  assert.equal(attacker.hp, 8);
  assert.equal(defender.hp, 10);
});

test("反击：受击后用普通攻击回敬（不会无限连锁）", () => {
  const state = game(
    [{ birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }]
  );
  setActive(state, 1, 2);
  const defender = state.units[0];
  const attacker = state.units[3];
  E.addStatus(state, defender, { type: "counter", mode: "basic" }, 3, { actor: defender, rng: dice(6) });
  // 敌方攻击骰 6 -> 2 点；防守方反击剑击骰 1 -> 2 点
  action(state, attacker, "attack", [defender.id], dice(6, 1));
  assert.equal(defender.hp, 10);
  assert.equal(attacker.hp, 8);
});

test("献身：友方受到的攻击伤害转移给圣骑士", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_paladin" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "red", classId: "red_knight" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" }
    ]
  );
  setActive(state, 0, 3);
  const paladin = state.units[0];
  const ally = state.units[1];
  action(state, paladin, "skill", [ally.id], dice(6));
  setActive(state, 1, 4);
  const attacker = state.units[3];
  action(state, attacker, "attack", [ally.id], dice(6));
  // 海盗 2/4 首掷 6→2；被转移的目标有免伤1/3：2×(2/3)=1.333→1/2，第二掷6→1，献身转给圣骑士。
  assert.equal(paladin.hp, 11);
  assert.equal(ally.hp, 12);
});

test("精灵锁链：一方被治疗时，另一方分享等量回血", () => {
  const state = game(
    [
      { birdId: "white", classId: "white_oracle" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_poet" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" }
    ]
  );
  setActive(state, 0, 3);
  const oracle = state.units[0];
  const lady = state.units[1];
  oracle.hp = 5;
  lady.hp = 5;
  action(state, oracle, "skill", [lady.id], dice(6));
  assert.equal(state.links.length, 1);
  action(state, lady, "skill", [lady.id], dice(6));
  assert.equal(lady.hp, 7);
  assert.equal(oracle.hp, 7);
});

test("女巫巨大增长：生命上限掷骰提高，回血按当前生命值掷骰判定；到期还原上限", () => {
  const state = game(
    [
      { birdId: "white", classId: "white_witch" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_poet" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" }
    ]
  );
  setActive(state, 0, 3);
  const witch = state.units[0];
  witch.hp = 6;
  // 生命上限：基础生命 11 × 1/6 = 1.833 → 1/5，掷 1 增加 2 → 13。
  // 回血：按当前生命 6 × 1/6 = 1.0 → 1/0，固定回复 1 → 7（不是按上限 11 的 1/6）。
  action(state, witch, "skill", [witch.id], dice(1, 1));
  assert.equal(witch.maxHp, 13);
  assert.equal(witch.hp, 7);
  // 推进 3 个完整轮次，状态在第 9 半回合结束时到期
  E.endTurn(state, dice(6)); // 4
  E.endTurn(state, dice(6)); // 5
  E.endTurn(state, dice(6)); // 6
  E.endTurn(state, dice(6)); // 7
  E.endTurn(state, dice(6)); // 8
  assert.equal(witch.maxHp, 13);
  E.endTurn(state, dice(6)); // 9 -> 到期
  E.endTurn(state, dice(6)); // 第 9 半回合结束时到期，进入第 10 半回合
  assert.equal(witch.maxHp, 11);
  assert.equal(witch.hp, 7);
});

test("神射手蓄力齐射：5 次 0/4 齐射可自由分配并可重复；每次命中都单独触发 0/3 追击", () => {
  const make = () =>
    game(
      [
        { birdId: "blue", classId: "blue_sharpshooter" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" }
      ]
    );
  const state = make();
  setActive(state, 0, 3);
  const shooter = state.units[0];
  shooter.charged = true;
  const main = state.units[3];
  main.hp = 50;
  main.maxHp = 50;
  // 5 次齐射全打带追击标记的主目标：每次 0/4 掷 1 得 1 点，另触发一次 0/3 追击掷 1 得 1 点。
  action(state, shooter, "attack", [main.id], dice(1), { allocation: { [main.id]: 5 } });
  assert.equal(main.hp, 40, "5 次普攻各 1 点 + 5 次追击各 1 点，共从 50 降到 40");
  assert.equal(state.units[4].hp, 10);
  assert.equal(state.units[5].hp, 10);
  assert.equal(state.flags[1].hp, 60);
  const mark = main.statuses.find((s) => s.type === "followUp");
  assert.ok(mark, "主目标获得追击标记");
  assert.deepEqual([mark.hits, mark.profile[0], mark.profile[1]], [1, 0, 3]);
  assert.equal(shooter.charged, false);
  const followDamage = state.events.filter((e) => e.type === "damage" && e.kind === "followUp" && e.targetId === main.id);
  assert.equal(followDamage.length, 5, "同一目标被 5 次齐射命中，应分别触发 5 次追击");
  assert.deepEqual(followDamage.map((e) => e.amount), [1, 1, 1, 1, 1]);
  assert.equal(state.events.filter((e) => e.type === "damage" && e.kind === "attack" && e.targetId === main.id).length, 5, "5 次 0/4 齐射伤害独立结算");

  // 4+1 分配：主目标打 4 次、另一只敌人打 1 次；追击只由带标记的主目标触发 4 次。
  const spread = make();
  setActive(spread, 0, 3);
  const shooter2 = spread.units[0];
  shooter2.charged = true;
  const main2 = spread.units[3];
  const other = spread.units[4];
  main2.hp = 50;
  main2.maxHp = 50;
  action(spread, shooter2, "attack", [main2.id], dice(1), { allocation: { [main2.id]: 4, [other.id]: 1 } });
  assert.equal(main2.hp, 42, "主目标 4 次普攻 + 4 次追击");
  assert.equal(other.hp, 9, "另一个目标只受 1 次普攻，不触发不属于它的追击");
  assert.equal(spread.units[5].hp, 10);
  const spreadFollow = spread.events.filter((e) => e.type === "damage" && e.kind === "followUp");
  assert.equal(spreadFollow.length, 4);
  assert.ok(spreadFollow.every((e) => e.targetId === main2.id));
  assert.equal(spread.events.filter((e) => e.type === "damage" && e.kind === "attack").length, 5, "4+1 共进行 5 次独立齐射");

  // 敌方只剩 2 个目标时默认分配仍会打满 5 次：主目标 4 次、剩余旗帜 1 次。
  const fewer = make();
  setActive(fewer, 0, 3);
  const shooter3 = fewer.units[0];
  shooter3.charged = true;
  const main3 = fewer.units[3];
  main3.hp = 50;
  main3.maxHp = 50;
  fewer.units[4].down = true;
  fewer.units[5].down = true;
  action(fewer, shooter3, "attack", [main3.id], dice(1));
  assert.equal(fewer.events.filter((e) => e.type === "damage" && e.kind === "attack").length, 5, "目标不足 5 个也仍打满 5 次齐射");
  assert.equal(fewer.flags[1].hp, 59, "默认分配把其余 1 次分给另一个现存目标旗帜");
  assert.equal(main3.hp, 42, "主目标受到 4 次普攻和 4 次追击");
  assert.equal(fewer.events.filter((e) => e.type === "damage" && e.kind === "followUp").length, 4);

  // 分配次数必须正好等于 5；旧的“每个目标最多 1 次”限制已取消。
  const badState = make();
  setActive(badState, 0, 3);
  const unit = badState.units[0];
  unit.charged = true;
  assert.throws(
    () => action(badState, unit, "attack", [badState.units[3].id], dice(3), { allocation: { [badState.units[3].id]: 4 } }),
    /恰好分配 5 次/
  );

  // 可重复分配不绕过嘲讽：保护性嘲讽目标必须至少进入一次齐射分配。
  const taunted = make();
  setActive(taunted, 0, 3);
  const unit4 = taunted.units[0];
  unit4.charged = true;
  const protectedTarget = taunted.units[4];
  E.addStatus(taunted, protectedTarget, { type: "taunt" }, 2, { actor: protectedTarget, rng: dice(6) });
  assert.throws(
    () => action(taunted, unit4, "attack", [taunted.units[3].id], dice(1), { allocation: { [taunted.units[3].id]: 5 } }),
    /嘲讽/
  );
  action(taunted, unit4, "attack", [taunted.units[3].id], dice(1), { allocation: { [taunted.units[3].id]: 4, [protectedTarget.id]: 1 } });
  assert.equal(taunted.events.filter((e) => e.type === "damage" && e.kind === "attack").length, 5);
});

test("闪避↑/命中↓：攻击前命中判定失败时整次攻击被闪避，不造成伤害", () => {
  const state = game();
  setActive(state, 0, 3);
  const defender = state.units[3];
  defender.birdId = "white";
  defender.maxHp = 11;
  defender.hp = 11;
  E.addStatus(state, defender, { type: "dodgeUp", pct: 1 / 3 }, 2, { actor: state.units[0], rng: dice(6) });
  // 命中判定 d6=1 ≤ 2，闪避；即便伤害骰随后掷 1 也不应扣血
  action(state, state.units[0], "attack", [defender.id], dice(1, 1));
  assert.equal(defender.hp, 11);
  assert.ok(state.log.some((entry) => entry.text.includes("攻击被闪避")));
});

test("连环闪电：命中后依次跳转两次，分别使用 1/0 与 0/3 的递减伤害", () => {
  const state = game(
    [
      { birdId: "yellow", classId: "yellow_wizard" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]
  );
  setActive(state, 0, 3);
  const caster = state.units[0];
  const main = state.units[3];
  const jump1 = state.units[4];
  const jump2 = state.units[5];
  // 主目标 2/0 固定 2；跳 1 为 1/0 固定 1；跳 2 为 0/3，掷 1 命中 +1
  action(state, caster, "attack", [main.id], dice(6, 6, 1));
  assert.equal(main.hp, 8);
  assert.equal(jump1.hp, 10);
  assert.equal(jump2.hp, 7);
  assert.equal(state.flags[1].hp, 60);
});

test("幻术大师普攻火花：减半后的传递倍率是 1/6，2 点伤害只换算成 0/2", () => {
  const state = game(
    [
      { birdId: "yellow", classId: "yellow_illusionist" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "white", classId: "white_lady" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]
  );
  setActive(state, 0, 3);
  const [illusionist, knight] = state.units;
  const [main, otherA, otherB] = state.units.slice(3);
  // 火花 1×2/4 掷 6 -> 2 点；随后骑士剑击 1×5 掷 1 -> 2 点。
  // 新倍率 1/6：2 点伤害换算为 0/2（d6≤2 才传递 1 点）；后续骰3不通过，其他人不掉血。
  action(state, illusionist, "attack", [main.id], dice(6));
  const spark = main.statuses.find((s) => s.type === "spread");
  assert.ok(spark);
  assert.ok(Math.abs(spark.fraction - 1 / 6) < 1e-9);
  action(state, knight, "attack", [main.id], dice(1, 3));
  assert.equal(main.hp, 7);
  assert.equal(otherA.hp, 10);
  assert.equal(otherB.hp, 8);
  assert.equal(state.flags[1].hp, 60);
});

test("己方旗帜可作为友方技能目标：只剩一只友方鸟时，红石头卫兵的怒技仍可选自己与旗帜两个目标", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_stone" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "blue", classId: "blue_spy" }
    ]
  );
  setActive(state, 0, 5);
  state.rage[0] = 30;
  // 让另外两名友方处于休整状态，只剩施放者自己
  state.units[1].down = true;
  state.units[2].down = true;
  const rage = E.getAvailableActions(state, state.units[0].id).find((a) => a.kind === "rage-class");
  assert.equal(rage.enabled, true);
  const first = E.getTargetPrompt(state, state.units[0], rage.spec, "rage-class", []);
  assert.equal(first.step, "ally");
  assert.deepEqual(first.validTargets.map((t) => t.id), [state.units[0].id, "flag_0"]);
  const second = E.getTargetPrompt(state, state.units[0], rage.spec, "rage-class", [state.units[0].id]);
  assert.deepEqual(second.validTargets.map((t) => t.id), ["flag_0"]);
  const targets = completeTargets(state, state.units[0], "rage-class", [state.units[0].id, "flag_0"]);
  action(state, state.units[0], "rage-class", targets, dice(6));
  assert.ok(state.flags[0].statuses.some((s) => s.type === "ward"), "旗帜可以被附加先祖保佑");
  assert.ok(state.flags[0].statuses.some((s) => s.type === "reflect"), "旗帜可以被附加反伤");
});

test("方括号 [N]：驱散增益不会移除 [3] 的持续回复与免疫减益，但会移除普通增益", () => {
  const state = game(
    [
      { birdId: "white", classId: "white_poet" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ],
    [
      { birdId: "blue", classId: "blue_liar" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "white", classId: "white_lady" }
    ]
  );
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const poet = state.units[0];
  action(state, poet, "rage-class", [], dice(6));
  const regen = poet.statuses.find((s) => s.type === "regen");
  const immune = poet.statuses.find((s) => s.type === "debuffImmune");
  assert.ok(regen && regen.undispellable, "regen should be undispellable");
  assert.ok(immune && immune.undispellable, "debuffImmune should be undispellable");
  assert.match(E.statusLabel(regen), /·固$/);
  // 再加一个普通（圆括号）增益，它应当可以被驱散
  E.addStatus(state, poet, { type: "atkUp", pct: 1 / 6 }, 3, { actor: poet, rng: dice(6) });
  assert.ok(poet.statuses.some((s) => s.type === "atkUp" && !s.undispellable));
  E.endTurn(state, dice(6)); // -> 敌方回合
  assert.equal(state.activeSide, 1);
  const liar = state.units[3];
  // 骗子的痒痒粉在攻击前驱散；只能驱散普通的 atkUp
  action(state, liar, "attack", [poet.id], dice(6));
  assert.equal(poet.statuses.some((s) => s.type === "atkUp"), false, "ordinary buff should be dispelled");
  assert.equal(poet.statuses.some((s) => s.type === "regen"), true, "bracketed regen must survive dispel");
  assert.equal(poet.statuses.some((s) => s.type === "debuffImmune"), true, "bracketed immunity must survive dispel");
  assert.equal(poet.statuses.find((s) => s.type === "regen").expiresAfter, 9, "regen still lasts 3 rounds");
});

test("方括号 [N]：酸雨·蓄力的持续伤害 -0/4[3]不会被净化；普通酸雨的持续伤害(3)可以被净化", () => {
  function trial(charged) {
    const state = game(
      [
        { birdId: "yellow", classId: "yellow_rain" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "white", classId: "white_lady" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "blue", classId: "blue_spy" }
      ]
    );
    setActive(state, 0, 3);
    const rain = state.units[0];
    const target = state.units[3];
    rain.charged = charged;
    const targets = completeTargets(state, rain, "attack", [target.id, state.units[4].id, state.units[5].id]);
    action(state, rain, "attack", targets, dice(1, 1, 1));
    const debuff = target.statuses.find((s) => s.type === "dot");
    assert.ok(debuff, "dot should be applied");
    assert.deepEqual(debuff.profile, [0, 4]);
    assert.equal(target.statuses.some((s) => s.type === "atkMinus"), false, "不应再被当作攻击力下降");
    assert.equal(!!debuff.undispellable, charged);
    E.endTurn(state, dice(6)); // -> 敌方回合，白公主用皇家援助净化自己
    assert.equal(state.activeSide, 1);
    action(state, target, "skill", [target.id], dice(6));
    return target.statuses.some((s) => s.type === "dot");
  }
  assert.equal(trial(true), true, "bracketed [3] DOT must survive cleanse");
  assert.equal(trial(false), false, "ordinary (3) DOT should be cleansed");
});

test("11 张带有方括号回合的牌面都在数据中标记了不可驱散，且手写原文统一记为 [N]", () => {
  const expected = {
    red_samurai: "rage",
    red_avenger: "rage",
    yellow_raptor: "charge",
    yellow_rain: "charge",
    white_priest: "rage",
    white_lady: "charge",
    white_poet: "rage",
    black_seadog: "rage",
    blue_hider: "rage",
    blue_rogue: "rage",
    blue_sharpshooter: "rage"
  };
  let bracketCount = 0;
  for (const [classId, actionKey] of Object.entries(expected)) {
    const cls = D.byId[classId];
    assert.ok(cls, classId);
    const steps = cls[actionKey].execute || [];
    assert.ok(steps.some((step) => step.undispellable), `${classId}.${actionKey} lacks an undispellable step`);
    const matches = cls.raw.match(/\[\d+\]/g) || [];
    assert.ok(matches.length > 0, `${classId}.raw lacks [N]`);
    bracketCount += matches.length;
  }
  assert.equal(bracketCount, 11, "there should be exactly 11 bracketed durations");
  for (const cls of D.CLASSES) {
    assert.equal(/<\d+>/.test(cls.raw), false, `${cls.id}.raw still uses angle brackets`);
  }
});

test("状态倒计时与状态说明：按目标单位回合递减；嘲讽说明标出来源；控制/不可驱散有详细效果", () => {
  const state = game();
  setActive(state, 0, 3);
  const unit = state.units[0];
  E.addStatus(state, unit, { type: "atkUp", pct: 1 / 6 }, 3, { actor: unit, rng: dice(6) });
  const buff = unit.statuses.find((s) => s.type === "atkUp");
  assert.equal(E.statusTurnsLeft(state, unit, buff), 3);
  assert.match(E.statusDescription(buff, state), /提高 1\/6/);
  E.endTurn(state, dice(6)); // 对方回合
  assert.equal(E.statusTurnsLeft(state, unit, buff), 3);
  E.endTurn(state, dice(6)); // 回到己方回合
  assert.equal(E.statusTurnsLeft(state, unit, buff), 3);
  E.endTurn(state, dice(6)); // 对方回合：己方已消耗一个状态回合
  assert.equal(E.statusTurnsLeft(state, unit, buff), 2);
  const source = state.units[3];
  E.addStatus(state, state.units[1], { type: "taunt" }, 2, { actor: source, rng: dice(6) });
  const taunt = state.units[1].statuses.find((s) => s.type === "taunt");
  assert.equal(taunt.sourceId, source.id);
  assert.match(E.statusDescription(taunt, state), new RegExp(source.name));
  assert.match(E.statusDescription({ type: "stun" }, state), /无法行动/);
  assert.match(E.statusDescription({ type: "vuln", pct: 1 / 6, undispellable: true }, state), /易伤 1\/6/);
  assert.match(E.statusDescription({ type: "vuln", pct: 1 / 6 }, state), /先按攻击公式掷出具体伤害/);
  assert.match(E.statusDescription({ type: "mitigation", pct: 1 / 3 }, state), /具体伤害乘以 0\.667/);
  assert.match(E.statusLabel({ type: "vuln", pct: 1 / 6, undispellable: true }), /·固$/);
});

test("非单体攻击 3×0/4：先选 3 个不同目标，每个目标各结算一次，减攻状态也分别作用于各目标", () => {
  const people = [
    { birdId: "black", classId: "black_gunner" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ];
  const enemies = [
    { birdId: "black", classId: "black_pirate" },
    { birdId: "white", classId: "white_lady" },
    { birdId: "yellow", classId: "yellow_thunder" }
  ];
  const state = game(people, enemies);
  setActive(state, 0, 3);
  const unit = state.units[0];
  const item = E.getAvailableActions(state, unit.id).find((a) => a.kind === "attack");
  assert.equal(item.enabled, true);
  const first = E.getTargetPrompt(state, unit, item.spec, "attack", []);
  assert.equal(first.step, "enemy");
  assert.equal(first.total, 3);
  assert.equal(first.multiAttack, true);
  const a = first.validTargets[0];
  const second = E.getTargetPrompt(state, unit, item.spec, "attack", [a.id]);
  assert.equal(second.step, "enemyDistinct");
  assert.equal(second.validTargets.some((t) => t.id === a.id), false, "第二个目标不能重复第一个");
  const b = second.validTargets[0];
  const third = E.getTargetPrompt(state, unit, item.spec, "attack", [a.id, b.id]);
  assert.equal(third.step, "enemyDistinct");
  assert.equal(third.validTargets.some((t) => t.id === a.id || t.id === b.id), false);
  assert.throws(() => action(state, unit, "attack", [a.id, a.id, a.id], dice(1, 5, 6)), /目标无效/);
  // 重新开一局，合法选择三个不同目标：第1个目标受伤，其余两个伤害骰未过阈值；三者中两只鸟各获得攻↓
  const state2 = game(people, enemies);
  setActive(state2, 0, 3);
  const gunner = state2.units[0];
  action(state2, gunner, "attack", [a.id, b.id, "flag_1"], dice(1, 5, 6));
  assert.equal(state2.units[3].hp, 9);
  assert.equal(state2.units[4].hp, 11);
  assert.equal(state2.flags[1].hp, 60);
  assert.ok(state2.units[3].statuses.some((s) => s.type === "atkDown"));
  assert.ok(state2.units[4].statuses.some((s) => s.type === "atkDown"));
  assert.equal(state2.flags[1].statuses.some((s) => s.type === "atkDown"), true, "旗帜也可以被附加状态");
  assert.deepEqual(state2.rage, [1, 1], "只有对小鸟造成的那 1 点伤害产生怒气，旗帜不产生怒气");
  const rolls = state2.events.filter((e) => e.type === "roll" && e.rollKind === "attack");
  assert.equal(rolls.length, 3);
  assert.equal(new Set(rolls.map((r) => r.targetId)).size, 3, "三次攻击应分别打向三个不同目标");
  // 只剩 2 个不同目标时，3× 攻击仍可出手：只选择现有 2 个目标，各结算 1 次
  const state3 = game(people, enemies);
  setActive(state3, 0, 3);
  state3.units[4].down = true;
  state3.units[5].down = true;
  const fewer = E.getAvailableActions(state3, state3.units[0].id).find((x) => x.kind === "attack");
  assert.equal(fewer.enabled, true);
  assert.equal(fewer.targetSteps.length, 2);
  let promptFewer = E.getTargetPrompt(state3, state3.units[0], fewer.spec, "attack", []);
  assert.equal(promptFewer.total, 2);
  assert.equal(promptFewer.validTargets.length, 2);
  promptFewer = E.getTargetPrompt(state3, state3.units[0], fewer.spec, "attack", [state3.units[3].id]);
  assert.deepEqual(promptFewer.validTargets.map((t) => t.id), ["flag_1"]);
  action(state3, state3.units[0], "attack", [state3.units[3].id, "flag_1"], dice(1, 1));
  assert.equal(state3.units[3].hp, 9);
  assert.equal(state3.flags[1].hp, 59);
  const fewerRolls = state3.events.filter((e) => e.type === "roll" && e.rollKind === "attack");
  assert.equal(fewerRolls.length, 2);
  assert.equal(new Set(fewerRolls.map((r) => r.targetId)).size, 2);
  // 只剩 1 个目标（旗帜）时，3× 攻击仍可选择它并结算 1 次
  const state4 = game(people, enemies);
  setActive(state4, 0, 3);
  state4.units[3].down = true;
  state4.units[4].down = true;
  state4.units[5].down = true;
  const oneTarget = E.getAvailableActions(state4, state4.units[0].id).find((x) => x.kind === "attack");
  assert.equal(oneTarget.enabled, true);
  assert.equal(oneTarget.targetSteps.length, 1);
  action(state4, state4.units[0], "attack", ["flag_1"], dice(1));
  assert.equal(state4.flags[1].hp, 59);
  assert.equal(state4.events.filter((e) => e.type === "roll" && e.rollKind === "attack").length, 1);
});

test("目标执行攻击：友方代理攻击按段数动态提前选不同目标（雷鸟3段需选3个敌人）", () => {
  const state = game([
    { birdId: "yellow", classId: "yellow_thunder" },
    { birdId: "yellow", classId: "yellow_thunder" },
    { birdId: "red", classId: "red_knight" }
  ]);
  setActive(state, 0, 3);
  const thunder = state.units[0];
  const raptor = state.units[1];
  const item = E.getAvailableActions(state, thunder.id).find((a) => a.kind === "skill");
  assert.equal(item.enabled, true);
  const allyPrompt = E.getTargetPrompt(state, thunder, item.spec, "skill", []);
  assert.equal(allyPrompt.step, "ally");
  const afterAlly = E.getTargetPrompt(state, thunder, item.spec, "skill", [raptor.id]);
  assert.equal(afterAlly.total, 4, "1 个友方目标 + 雷鸟3段敌人目标");
  assert.equal(afterAlly.multiAttack, true);
  assert.equal(afterAlly.actorId, raptor.id);
  const targets = completeTargets(state, thunder, "skill", [raptor.id, state.units[3].id, state.units[4].id, "flag_1"]);
  assert.equal(targets.length, 4);
  assert.equal(new Set(targets.slice(1)).size, 3, "同一次3段攻击的三个目标必须互不相同");
  action(state, thunder, "skill", targets, dice(1, 1, 1));
  assert.equal(state.units[3].hp, 9);
  assert.equal(state.units[4].hp, 7);
  assert.equal(state.flags[1].hp, 59);
  assert.equal(raptor.acted, false, "被代理攻击不应消耗雷鸟本回合的行动");
});

test("报雨鸟的 -0/4 是持续伤害：目标在自己回合开始时受到 0/4 伤害，不是攻击力下降", () => {
  const state = game([{ birdId: "yellow", classId: "yellow_rain" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const rain = state.units[0];
  const enemies = state.units.slice(3);
  action(state, rain, "attack", completeTargets(state, rain, "attack", enemies.map((t) => t.id)), dice(1, 1, 1));
  enemies.forEach((enemy) => {
    const dot = enemy.statuses.find((s) => s.type === "dot");
    assert.ok(dot, `${enemy.name} should have DOT`);
    assert.deepEqual(dot.profile, [0, 4]);
    assert.equal(enemy.statuses.some((s) => s.type === "atkMinus"), false);
    assert.match(E.statusDescription(dot, state), /己方回合开始时/);
  });
  assert.deepEqual(enemies.map((enemy) => enemy.hp), [9, 7, 8], "攻击本身各造成 1 点伤害");
  E.endTurn(state, dice(1, 5, 6)); // 进入敌方回合：三只敌方小鸟各结算一次 0/4 持续伤害
  assert.deepEqual(enemies.map((enemy) => enemy.hp), [8, 7, 8], "掷出 1/5/6 → 第一只再受 1 点，后两只受 0 点");
});

test("德鲁伊蓄力 -1/0 是带封普攻的持续伤害：目标回合开始受 1 点，期间无法使用普通攻击", () => {
  const state = game([{ birdId: "white", classId: "white_druid" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const druid = state.units[0];
  const target = state.units[3];
  druid.charged = true;
  action(state, druid, "attack", [target.id], dice(6)); // 1×0/4 掷 6 造成 0 点；附加 -1/0(3) 并封普攻
  const dot = target.statuses.find((s) => s.type === "dot");
  assert.ok(dot && dot.blockBasic);
  assert.deepEqual(dot.profile, [1, 0]);
  assert.equal(target.statuses.some((s) => s.type === "atkMinus"), false);
  E.endTurn(state, dice(6)); // 目标所属方回合开始：受到固定 1 点持续伤害
  assert.equal(target.hp, 9);
  const attackItem = E.getAvailableActions(state, target.id).find((a) => a.kind === "attack");
  assert.equal(attackItem.enabled, false);
  assert.match(attackItem.reason, /无法使用普通攻击/);
});

test("无赖的 -1/2 是持续伤害：目标回合开始时按 1/2 掷骰受伤，不是攻击力下降", () => {
  const state = game([{ birdId: "blue", classId: "blue_rogue" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const rogue = state.units[0];
  const target = state.units[3];
  action(state, rogue, "attack", [target.id], dice(6));
  const dot = target.statuses.find((s) => s.type === "dot");
  assert.ok(dot);
  assert.deepEqual(dot.profile, [1, 2]);
  assert.equal(target.statuses.some((s) => s.type === "atkMinus"), false);
  assert.equal(target.hp, 9, "普通攻击 1×1/0 先造成 1 点");
  E.endTurn(state, dice(1)); // 敌方回合开始：1/2 掷出 1 → 受 2 点
  assert.equal(target.hp, 7);
});

test("女巫吸血是目标持续受伤、女巫同时回复：不详之击不给自己挂自疗状态", () => {
  const state = game([{ birdId: "white", classId: "white_witch" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const witch = state.units[0];
  const target = state.units[3];
  witch.hp = 5;
  action(state, witch, "attack", [target.id], dice(6)); // 1×1/4 掷 6 → 1 点伤害
  assert.equal(target.hp, 9);
  const leech = target.statuses.find((s) => s.type === "leech");
  assert.ok(leech, "target receives leech DOT");
  assert.equal(leech.sourceId, witch.id);
  assert.deepEqual(leech.profile, [0, 2]);
  assert.equal(witch.statuses.some((s) => s.type === "lifesteal"), false, "女巫不应给自己挂旧吸血 buff");
  assert.equal(witch.hp, 5);
  E.endTurn(state, dice(1)); // 目标回合开始：0/2 掷出 1 → 受 1 点；女巫回复 1 点
  assert.equal(target.hp, 8);
  assert.equal(witch.hp, 6);
});

test("己方旗帜可作为友方技能目标：治疗量按骰子公式减半（3→1/3、1→0/3），每次回血都要掷 d6", () => {
  const state = game([{ birdId: "white", classId: "white_lady" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const lady = state.units[0];
  const flag = state.flags[0];
  assert.equal(E.profileText(E.damageProfileFromConcrete(3, 1 / 2)), "1/3", "3 点治疗减半后的骰子公式是 1/3");
  assert.equal(E.profileText(E.damageProfileFromConcrete(1, 1 / 2)), "0/3", "1 点治疗减半后的骰子公式是 0/3");
  flag.hp = 50;
  E.addStatus(state, flag, { type: "atkDown", pct: 1 / 6 }, 2, { actor: state.units[3], rng: dice(6) });
  const skill = E.getAvailableActions(state, lady.id).find((a) => a.kind === "skill");
  const prompt = E.getTargetPrompt(state, lady, skill.spec, "skill", []);
  assert.ok(prompt.validTargets.some((t) => t.id === flag.id), "友方技能目标应包含己方旗帜");
  action(state, lady, "skill", [flag.id], dice(6, 1)); // 治疗掷6（2 点）→ 旗帜减半为1/0，仍掷骰1并固定回复1点
  assert.equal(flag.statuses.some((s) => s.type === "atkDown"), false);
  assert.equal(flag.hp, 51);
  assert.equal(flag.statuses.length, 0);
  // 3 点治疗的减半公式是 1/3：掷 1–3 回 2 点，掷 4–6 回 1 点（不是“必定回 1 或 2”）。
  for (const die of [1, 2, 3]) {
    flag.hp = 50;
    assert.equal(E.healUnitFlat(state, flag, 3, lady, "测试治疗", { rng: dice(die) }), 2, `3 点治疗掷 ${die} 按 1/3 减半回 2 点`);
    assert.equal(flag.hp, 52);
  }
  for (const die of [4, 5, 6]) {
    flag.hp = 50;
    assert.equal(E.healUnitFlat(state, flag, 3, lady, "测试治疗", { rng: dice(die) }), 1, `3 点治疗掷 ${die} 按 1/3 减半回 1 点`);
    assert.equal(flag.hp, 51);
  }
  for (const die of [1, 2, 3]) {
    flag.hp = 50;
    assert.equal(E.healUnitFlat(state, flag, 1, lady, "一点治疗", { rng: dice(die) }), 1, `1 点治疗按 0/3 掷 ${die} 回 1 点`);
  }
  for (const die of [4, 5, 6]) {
    flag.hp = 50;
    assert.equal(E.healUnitFlat(state, flag, 1, lady, "一点治疗", { rng: dice(die) }), 0, `1 点治疗按 0/3 掷 ${die} 回 0 点`);
    assert.equal(flag.hp, 50);
  }
});

test("旗帜可被附加持续伤害并在所属方回合开始结算；旗帜上的反伤也会触发", () => {
  const state = game([{ birdId: "yellow", classId: "yellow_rain" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  const rain = state.units[0];
  const flag = state.flags[1];
  action(state, rain, "attack", completeTargets(state, rain, "attack", [flag.id, state.units[3].id, state.units[4].id]), dice(1, 1, 1));
  assert.equal(flag.hp, 59);
  assert.ok(flag.statuses.some((s) => s.type === "dot" && s.expiresAfter > state.turn));
  E.endTurn(state, dice(1, 5, 1)); // 敌方回合开始：小鸟3、小鸟4、旗帜各结算 DOT（只有小鸟3和旗帜的骰子过阈值）
  assert.equal(state.units[3].hp, 8);
  assert.equal(state.units[4].hp, 7);
  assert.equal(flag.hp, 58);
  setActive(state, 0, 5);
  E.addStatus(state, flag, { type: "reflect", hits: 1, profile: [1, 0] }, 2, { actor: flag, rng: dice(6) });
  const attacker = state.units[1];
  const attackerHp = attacker.hp;
  action(state, attacker, "attack", [flag.id], dice(6)); // 骑士 1×1/5 掷 6 → 1 点；旗帜反伤 1 点回敬
  assert.equal(flag.hp, 57);
  assert.equal(attacker.hp, attackerHp - 1);
});

test("状态叠加：同一只鸟重复施加同类型只替换；不同鸟的同类状态可叠加；控制类始终只保留一个", () => {
  const state = game();
  setActive(state, 0, 3);
  const unit = state.units[0];
  const allySource = state.units[1];
  const enemy = state.units[3];
  const ctxA = { actor: unit, rng: dice(6) };
  const ctxB = { actor: allySource, rng: dice(6) };
  // 同一只鸟再次施加同类状态：替换旧状态、刷新持续时间。
  E.addStatus(state, unit, { type: "atkUp", pct: 1 / 6 }, 3, ctxA);
  E.addStatus(state, unit, { type: "atkUp", pct: 1 / 3 }, 1, ctxA);
  let copies = unit.statuses.filter((s) => s.type === "atkUp");
  assert.equal(copies.length, 1, "同一只鸟的 atkUp 不叠加");
  assert.equal(copies[0].pct, 1 / 3, "后施加的同来源状态替换旧数值");
  assert.equal(E.statusTurnsLeft(state, unit, copies[0]), 1, "持续时间按新状态刷新");
  // 不同来源鸟的同类状态可以叠加。
  E.addStatus(state, unit, { type: "atkUp", pct: 1 / 6 }, 2, ctxB);
  copies = unit.statuses.filter((s) => s.type === "atkUp");
  assert.equal(copies.length, 2, "不同鸟施加的 atkUp 可以叠加");
  assert.deepEqual(copies.map((s) => s.pct).sort((a, b) => a - b), [1 / 6, 1 / 3]);
  assert.deepEqual(copies.map((s) => s.sourceId).sort(), [allySource.id, unit.id].sort());
  E.addStatus(state, unit, { type: "mitigation", pct: 1 / 3 }, 2, ctxA);
  assert.equal(unit.statuses.filter((s) => s.type === "mitigation").length, 1, "不同种类状态可共存");
  // 持续伤害：同一只鸟重复施加只替换它的那一份；不同鸟各保留各的。
  E.addStatus(state, enemy, { type: "dot", hits: 1, profile: [0, 4] }, 3, ctxA);
  E.addStatus(state, enemy, { type: "dot", hits: 1, profile: [1, 2] }, 2, ctxB);
  let dots = enemy.statuses.filter((s) => s.type === "dot");
  assert.equal(dots.length, 2, "不同鸟施加的持续伤害可以叠加");
  E.addStatus(state, enemy, { type: "dot", hits: 1, profile: [1, 0] }, 1, ctxA);
  dots = enemy.statuses.filter((s) => s.type === "dot");
  assert.equal(dots.length, 2, "同一只鸟旧的持续伤害被替换，另一只鸟的那份保留");
  assert.deepEqual(dots.find((s) => s.sourceId === unit.id).profile, [1, 0]);
  assert.deepEqual(dots.find((s) => s.sourceId === allySource.id).profile, [1, 2]);
  // 生命上限提升：同一来源替换，不同来源叠加。
  const baseMaxHp = unit.maxHp;
  E.addStatus(state, unit, { type: "maxHpBoost", pct: 1 / 6 }, 3, ctxA);
  assert.equal(unit.maxHp, baseMaxHp + Math.round(baseMaxHp / 6));
  E.addStatus(state, unit, { type: "maxHpBoost", pct: 1 / 3 }, 3, ctxA);
  assert.equal(unit.statuses.filter((s) => s.type === "maxHpBoost").length, 1, "同一只鸟重复 maxHpBoost 只替换");
  assert.equal(unit.maxHp, baseMaxHp + Math.round(baseMaxHp / 3), "同一来源的旧增幅已被移除");
  E.addStatus(state, unit, { type: "maxHpBoost", pct: 1 / 6 }, 3, ctxB);
  assert.equal(unit.statuses.filter((s) => s.type === "maxHpBoost").length, 2, "不同鸟的 maxHpBoost 可叠加");
  assert.equal(unit.maxHp, baseMaxHp + Math.round(baseMaxHp / 3) + Math.round(baseMaxHp / 6));
  // 控制类不能叠加：不同鸟的眩晕/冰冻只保留最新施加的一个。
  E.addStatus(state, enemy, { type: "stun" }, 2, ctxA);
  E.addStatus(state, enemy, { type: "freeze" }, 3, ctxB);
  let controls = enemy.statuses.filter((s) => s.type === "stun" || s.type === "freeze");
  assert.equal(controls.length, 1, "控制类不叠加");
  assert.equal(controls[0].type, "freeze");
  assert.equal(controls[0].sourceId, allySource.id);
  E.addStatus(state, enemy, { type: "stun" }, 1, ctxA);
  controls = enemy.statuses.filter((s) => s.type === "stun" || s.type === "freeze");
  assert.equal(controls.length, 1);
  assert.equal(controls[0].type, "stun");
  assert.equal(controls[0].sourceId, unit.id);
});

test("女巫巨大增长与巨大增长·怒不能选择旗帜；其他友方技能仍可选择旗帜", () => {
  const state = game([{ birdId: "white", classId: "white_witch" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]);
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const witch = state.units[0];
  ["skill", "rage-class"].forEach((kind) => {
    const item = E.getAvailableActions(state, witch.id).find((a) => a.kind === kind);
    assert.ok(item && item.enabled, kind);
    assert.equal(item.spec.noFlagTarget, true);
    const prompt = E.getTargetPrompt(state, witch, item.spec, kind, []);
    assert.equal(prompt.step, "ally");
    assert.ok(prompt.validTargets.length >= 3);
    assert.equal(prompt.validTargets.some((t) => t.kind === "flag"), false, `${kind} 不应把旗帜列为合法目标`);
    assert.ok(prompt.validTargets.every((t) => t.kind === "bird"));
    assert.throws(() => action(state, witch, kind, ["flag_0"], dice(6)), /目标无效/);
  });
});

test("不同鸟的嘲讽可叠加：单目标可选任一来源；多目标先把所有来源安排进目标组", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_knight" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_gunner" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]
  );
  setActive(state, 1, 4);
  const sourceA = state.units[0];
  const sourceB = state.units[1];
  const gunner = state.units[3];
  E.addStatus(state, gunner, { type: "taunt" }, 2, { actor: sourceA, rng: dice(6) });
  E.addStatus(state, gunner, { type: "taunt" }, 2, { actor: sourceB, rng: dice(6) });
  assert.equal(gunner.statuses.filter((s) => s.type === "taunt").length, 2, "不同鸟的嘲讽可叠加");
  assert.deepEqual(E.getTaunters(state, gunner).map((u) => u.id).sort(), [sourceA.id, sourceB.id].sort());
  // 单目标：两个来源都是合法目标，但不能打其他敌人。
  let single = E.getTargetPrompt(state, gunner, D.byId.black_pirate.attack, "attack", []);
  assert.deepEqual(single.validTargets.map((t) => t.id).sort(), [sourceA.id, sourceB.id].sort());
  // 多目标 3 格 / 2 个来源：第一格可选其他敌人，但剩余目标位必须先放完两个来源。
  const multiSpec = D.byId.black_gunner.attack;
  let multi = E.getTargetPrompt(state, gunner, multiSpec, "attack", []);
  assert.equal(multi.groupSize, 3);
  const otherEnemy = state.units[2];
  const flag = state.flags[0];
  assert.ok(multi.validTargets.some((t) => t.id === otherEnemy.id));
  assert.ok(multi.validTargets.some((t) => t.id === flag.id));
  multi = E.getTargetPrompt(state, gunner, multiSpec, "attack", [otherEnemy.id]);
  assert.deepEqual(multi.validTargets.map((t) => t.id).sort(), [sourceA.id, sourceB.id].sort());
  multi = E.getTargetPrompt(state, gunner, multiSpec, "attack", [otherEnemy.id, sourceA.id]);
  assert.deepEqual(multi.validTargets.map((t) => t.id), [sourceB.id]);
});

test("保护性嘲讽是增益：对方必须优先攻击带嘲讽的友方；净化不减益，驱散才移除", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_avenger" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "blue", classId: "blue_liar" },
      { birdId: "black", classId: "black_gunner" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]
  );
  setActive(state, 0, 3);
  const [avenger, lady, priest] = state.units;
  E.addStatus(state, lady, { type: "debuffImmune" }, 2, { actor: lady, rng: dice(6) });
  action(state, avenger, "skill", [lady.id], dice(6));
  let taunt = lady.statuses.find((s) => s.type === "taunt");
  assert.ok(taunt, "免疫减益不能挡下己方给友方的保护性嘲讽");
  assert.equal(taunt.sourceId, avenger.id);
  assert.equal(taunt.sourceSide, 0);
  assert.equal(taunt.targetSide, 0);
  assert.equal(E.isProtectiveTaunt(taunt, lady), true);
  assert.equal(E.isBuffStatus(taunt, lady), true);
  assert.equal(E.isDebuffStatus(taunt, lady), false);
  assert.equal(E.hasDebuff(lady), false, "保护性嘲讽不算减益");
  assert.match(E.statusDescription(taunt, state, lady), /保护性嘲讽（增益）/);
  // 贵妇的净化技能不能把这条嘲讽当成减益移除。
  action(state, lady, "skill", [lady.id], dice(6));
  assert.ok(lady.statuses.some((s) => s.type === "taunt"), "净化减益不会移除保护性嘲讽");
  // 敌方单目标攻击：合法目标只剩带保护性嘲讽的友方。
  setActive(state, 1, 4);
  const enemy = state.units[3];
  const single = E.getTargetPrompt(state, enemy, D.byId.black_pirate.attack, "attack", []);
  assert.equal(single.groupSize, 1);
  assert.deepEqual(single.validTargets.map((t) => t.id), [lady.id]);
  // 敌方多目标攻击：先选其他敌人时，仍必须为保护性嘲讽目标留出目标位。
  const multi = E.getTargetPrompt(state, state.units[4], D.byId.black_gunner.attack, "attack", []);
  assert.equal(multi.total, 3);
  let afterTwo = E.getTargetPrompt(state, state.units[4], D.byId.black_gunner.attack, "attack", [avenger.id, priest.id]);
  assert.deepEqual(afterTwo.validTargets.map((t) => t.id), [lady.id]);
  // 蓝色骗子的攻击附带驱散增益：保护性嘲讽按增益被驱散移除。
  action(state, enemy, "attack", [lady.id], dice(1, 1, 1, 1));
  assert.equal(lady.statuses.some((s) => s.type === "taunt"), false, "敌方驱散增益应移除保护性嘲讽");
});

test("多个保护性嘲讽：敌方单目标可选任一嘲讽目标；多目标组必须把全部嘲讽目标都安排进去", () => {
  const state = game(
    [
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_gunner" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]
  );
  setActive(state, 1, 4);
  const a = state.units[0];
  const b = state.units[1];
  const c = state.units[2];
  const flag = state.flags[0];
  const enemy = state.units[3];
  E.addStatus(state, a, { type: "taunt" }, 2, { actor: b, rng: dice(6) });
  E.addStatus(state, b, { type: "taunt" }, 2, { actor: a, rng: dice(6) });
  assert.equal(E.getProtectedTauntTargets(state, enemy).length, 2);
  const single = E.getTargetPrompt(state, enemy, D.byId.black_pirate.attack, "attack", []);
  assert.deepEqual(single.validTargets.map((t) => t.id).sort(), [a.id, b.id].sort());
  const multi = E.getTargetPrompt(state, enemy, D.byId.black_gunner.attack, "attack", []);
  assert.equal(multi.total, 3);
  assert.ok(multi.validTargets.some((t) => t.id === c.id));
  let next = E.getTargetPrompt(state, enemy, D.byId.black_gunner.attack, "attack", [c.id]);
  assert.deepEqual(next.validTargets.map((t) => t.id).sort(), [a.id, b.id].sort());
  next = E.getTargetPrompt(state, enemy, D.byId.black_gunner.attack, "attack", [c.id, a.id]);
  assert.deepEqual(next.validTargets.map((t) => t.id), [b.id]);
  assert.equal(E.isTauntGroupValid(state, enemy, [c.id, a.id, b.id], 3), true);
  assert.equal(E.isTauntGroupValid(state, enemy, [c.id, a.id, flag.id], 3), false);
});

test("飞镖黄迅雷打击：所有友方依次各自选择目标普攻，不同友方可选同一目标", () => {
  const state = game([
    { birdId: "yellow", classId: "yellow_illusionist" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ]);
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const caster = state.units[0];
  const spec = D.birdsById.yellow.ultimate;
  // 目标由每只友方分别选择：第一、第二只友方都选同一个敌人，第三只选另一个敌人。
  const preferred = [state.units[3].id, state.units[3].id, state.units[5].id];
  const chosen = [];
  const actorIds = [];
  for (let step = 0; step < 3; step += 1) {
    const prompt = E.getTargetPrompt(state, caster, spec, "ultimate-bird", chosen);
    assert.equal(prompt.done, false);
    assert.equal(prompt.groupSize, 1);
    assert.equal(prompt.groupIndex, step);
    assert.equal(prompt.actorId, state.units[step].id, "目标选择按友方依次分开");
    assert.ok(prompt.validTargets.some((t) => t.id === state.units[3].id), "后续友方仍可独立选择前面已选过的敌人");
    actorIds.push(prompt.actorId);
    chosen.push(preferred[step]);
  }
  assert.deepEqual(actorIds, state.units.slice(0, 3).map((u) => u.id));
  assert.ok(E.getTargetPrompt(state, caster, spec, "ultimate-bird", chosen).done);
  action(state, caster, "ultimate-bird", chosen, dice(6, 6, 6));
  // 两只友方都打炸弹黑：1×2/4 掷6 →2 点，1×1/5 掷6 →1 点，合计3点；蓝弟弟只被白公主打1点。
  assert.equal(state.units[3].hp, 7);
  assert.equal(state.units[4].hp, 8);
  assert.equal(state.units[5].hp, 8);
  const allyIds = state.units.slice(0, 3).map((u) => u.id);
  const rolls = state.events.filter((e) => e.type === "roll" && e.rollKind === "attack" && allyIds.includes(e.actorId));
  assert.deepEqual(rolls.map((r) => r.actorId), state.units.slice(0, 3).map((u) => u.id));
  assert.deepEqual(rolls.map((r) => r.targetId), preferred);
  assert.equal(rolls[0].targetId, rolls[1].targetId, "不同友方可以各自选择同一个目标");
});

test("蓝弟弟蛋蛋惊喜：3 个不同目标分别受到 3/0 伤害、眩晕 1 回合、驱散增益", () => {
  const state = game(
    [{ birdId: "blue", classId: "blue_liar" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "white", classId: "white_lady" }, { birdId: "yellow", classId: "yellow_thunder" }]
  );
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const caster = state.units[0];
  const spec = D.birdsById.blue.ultimate;
  const [damageTarget, stunTarget, dispelTarget] = state.units.slice(3);
  E.addStatus(state, damageTarget, { type: "atkUp", pct: 1 / 6 }, 2, { actor: damageTarget, rng: dice(6) });
  E.addStatus(state, stunTarget, { type: "atkUp", pct: 1 / 6 }, 2, { actor: stunTarget, rng: dice(6) });
  E.addStatus(state, dispelTarget, { type: "atkUp", pct: 1 / 6 }, 2, { actor: dispelTarget, rng: dice(6) });
  const chosen = [damageTarget.id, stunTarget.id, dispelTarget.id];
  let prompt = E.getTargetPrompt(state, caster, spec, "ultimate-bird", []);
  assert.equal(prompt.total, 3);
  prompt = E.getTargetPrompt(state, caster, spec, "ultimate-bird", [chosen[0]]);
  assert.equal(prompt.validTargets.some((t) => t.id === chosen[0]), false);
  prompt = E.getTargetPrompt(state, caster, spec, "ultimate-bird", [chosen[0], chosen[1]]);
  assert.equal(prompt.validTargets.some((t) => t.id === chosen[2]), true);
  action(state, caster, "ultimate-bird", chosen, dice(6, 6, 6));
  assert.equal(damageTarget.hp, 7, "第一个目标只受到固定 3/0 伤害");
  assert.equal(damageTarget.statuses.some((s) => s.type === "stun"), false);
  assert.ok(damageTarget.statuses.some((s) => s.type === "atkUp"), "第一个目标的增益不被驱散");
  assert.equal(stunTarget.hp, 11, "第二个目标不受伤");
  assert.ok(stunTarget.statuses.some((s) => s.type === "stun"), "第二个目标眩晕 1 回合");
  assert.ok(stunTarget.statuses.some((s) => s.type === "atkUp"), "第二个目标的增益不被驱散");
  assert.equal(dispelTarget.hp, 8, "第三个目标不受伤");
  assert.equal(dispelTarget.statuses.some((s) => s.type === "stun"), false);
  assert.equal(dispelTarget.statuses.some((s) => s.type === "atkUp"), false, "第三个目标的增益被驱散");
  assert.deepEqual(state.rage, [3, 3], "消耗30怒气后，只按实际造成的3点伤害重新获得怒气");
  // 目标不足 3 个时仍可使用：按顺序只结算前几个效果（先伤害、再眩晕）。
  const fewer = game(
    [{ birdId: "blue", classId: "blue_liar" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "white", classId: "white_lady" }, { birdId: "yellow", classId: "yellow_thunder" }]
  );
  setActive(fewer, 0, 3);
  fewer.rage[0] = 30;
  fewer.units[4].down = true;
  fewer.units[5].down = true;
  const p = E.getTargetPrompt(fewer, fewer.units[0], spec, "ultimate-bird", []);
  assert.equal(p.total, 2, "不足 3 个目标时只选现有目标");
});

test("雷鸟雷神之怒·怒：怒气技不立即攻击；反伤触发后追加 1/0 伤害并使攻击者获得易伤 1/6", () => {
  const state = game([
    { birdId: "yellow", classId: "yellow_raptor" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ]);
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const thunder = state.units[0];
  const enemy = state.units[3];
  const beforeEnemyHp = enemy.hp;
  action(state, thunder, "rage-class", [], dice(6));
  assert.equal(enemy.hp, beforeEnemyHp, "怒气技本身不造成伤害");
  assert.equal(enemy.statuses.some((s) => s.type === "vuln"), false, "怒气技本身不立即上易伤");
  const reflect = thunder.statuses.find((s) => s.type === "reflect");
  assert.ok(reflect && reflect.afterReflect, "雷神之怒·怒的反伤应带有额外效果");
  assert.match(E.statusDescription(reflect, state, thunder), /追加 1×1\/0 伤害/);
  setActive(state, 1, 4);
  // 海盗 2/4 掷 6 → 2 伤害；雷鸟反伤 0/4 掷 4 → 1 伤害；反伤触发后的 1/0 再造成 1 伤害并附加易伤。
  action(state, enemy, "attack", [thunder.id], dice(6, 4, 1));
  assert.equal(thunder.hp, 6, "雷鸟被 2/4 攻击命中后受到 2 点伤害");
  assert.equal(enemy.hp, beforeEnemyHp - 2, "反伤 1 点 + 附带 1/0 的 1 点，共 2 点");
  const vuln = enemy.statuses.find((s) => s.type === "vuln");
  assert.ok(vuln, "反伤触发后攻击者获得易伤");
  assert.ok(Math.abs(vuln.pct - 1 / 6) < 1e-9);
  assert.equal(vuln.sourceId, thunder.id);
});

test("巫师连环闪电·怒：主目标/第二/第三目标眩晕概率为 1/2、1/3、1/6", () => {
  const expectedByDice = {
    1: [true, true, true],
    2: [true, true, false],
    3: [true, false, false],
    4: [false, false, false],
    6: [false, false, false]
  };
  Object.entries(expectedByDice).forEach(([value, expected]) => {
    const state = game(
      [{ birdId: "yellow", classId: "yellow_wizard" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
      [{ birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }]
    );
    setActive(state, 0, 3);
    state.rage[0] = 30;
    action(state, state.units[0], "rage-class", [state.units[3].id], dice(Number(value)));
    const stunned = state.units.slice(3, 6).map((u) => u.statuses.some((s) => s.type === "stun"));
    assert.deepEqual(stunned, expected, `d6 全为 ${value} 时眩晕结果不对`);
  });
});

test("牧师治愈之盾：只由持盾者受伤触发，其他持盾者各自掷骰回复 1/6（不向上取整）", () => {
  const state = game(
    [{ birdId: "white", classId: "white_priest" }, { birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }],
    [{ birdId: "red", classId: "red_knight" }, { birdId: "black", classId: "black_pirate" }, { birdId: "yellow", classId: "yellow_thunder" }]
  );
  setActive(state, 0, 3);
  const priest = state.units[0];
  const holder = state.units[1];
  const nonHolder = state.units[2];
  const flag = state.flags[0];
  action(state, priest, "skill", [], dice(6));
  assert.ok(state.units.slice(0, 3).every((u) => u.statuses.some((s) => s.type === "martyr")));
  assert.ok(flag.statuses.some((s) => s.type === "martyr"));
  // 移除一名友方的治愈之盾，模拟它被驱散；之后该友方不参与治愈之盾的回血。
  nonHolder.statuses = nonHolder.statuses.filter((s) => s.type !== "martyr");
  priest.hp = 6;
  holder.hp = 12;
  nonHolder.hp = 9;
  flag.hp = 50;
  setActive(state, 1, 4);
  // 赤骑士 1/5 掷 6 → 1 点伤害：失血 1 的 1/6 是 0/1，只有掷 1 才回 1 点。
  action(state, state.units[3], "attack", [holder.id], dice(6, 1, 2));
  assert.equal(holder.hp, 11);
  assert.equal(priest.hp, 7, "牧师持盾且掷出 1，回复 1 点");
  assert.equal(flag.hp, 50, "旗帜持盾但掷出 2，不回复");
  assert.equal(nonHolder.hp, 9, "没有治愈之盾的友方不参与回血");
  const healRolls = state.events.filter((e) => e.type === "healRoll");
  assert.equal(healRolls.length, 2, "只有另外两名持盾者各掷一次骰");
  assert.deepEqual(healRolls.map((e) => e.amount).sort((a, b) => a - b), [0, 1]);
  assert.deepEqual(E.damageProfileFromConcrete(1, 1 / 6), { base: 0, bonus: 1 });
  // 没有治愈之盾的友方受伤时，持盾者也不应回血。
  const before = { priest: priest.hp, holder: holder.hp, flag: flag.hp };
  action(state, state.units[4], "attack", [nonHolder.id], dice(6));
  assert.equal(nonHolder.hp, 7, "无盾友方正常受到 2 点伤害");
  assert.deepEqual({ priest: priest.hp, holder: holder.hp, flag: flag.hp }, before, "无盾者受伤不触发治愈之盾");
  assert.equal(state.events.some((e) => e.type === "healRoll"), false, "这次受伤没有触发任何治愈之盾回血判定");
});

test("牧师治愈光环：按具体伤害换算骰子，己方全体各掷一次判定回复 1/6（不向上取整）", () => {
  const state = game([
    { birdId: "white", classId: "white_priest" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "red", classId: "red_knight" }
  ]);
  setActive(state, 0, 3);
  state.rage[0] = 30;
  action(state, state.units[0], "rage-class", [], dice(6));
  assert.ok(state.units.slice(0, 3).every((u) => u.statuses.some((s) => s.type === "damageAura")));
  assert.ok(state.flags[0].statuses.some((s) => s.type === "damageAura"));
  const [priest, attacker, ally] = state.units;
  const flag = state.flags[0];
  priest.hp = 5;
  attacker.hp = 10;
  ally.hp = 6;
  flag.hp = 50;
  // 赤骑士 1/5 掷 6 → 1 伤害；伤害的 1/6 换算为 0/1，4 名友方分别掷 1、2、3、1。
  action(state, attacker, "attack", [state.units[3].id], dice(6, 1, 2, 3, 1));
  assert.equal(priest.hp, 6, "牧师掷 1，回复 1 点");
  assert.equal(attacker.hp, 10, "攻击者掷 2，没有回复");
  assert.equal(ally.hp, 6, "另一名友方掷 3，没有回复");
  assert.equal(flag.hp, 51, "旗帜也参与并掷 1，获得 1 点回复");
  const healRolls = state.events.filter((e) => e.type === "healRoll");
  assert.equal(healRolls.length, 4, "己方全体各进行一次回复掷骰");
  assert.deepEqual(healRolls.map((e) => e.amount), [1, 0, 0, 1]);
});

test("女巫巨大增长·怒：让目标对至多 3 个不同敌方目标各附加吸血 -1/0，持续 2 回合", () => {
  const state = game(
    [{ birdId: "white", classId: "white_witch" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }]
  );
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const witch = state.units[0];
  const ally = state.units[1];
  const targets = completeTargets(state, witch, "rage-class", [ally.id, state.units[3].id, state.units[4].id, state.units[5].id]);
  assert.equal(targets.length, 4, "先选友方，再依次选 3 个不同敌方目标");
  const beforeEnemyHp = state.units.slice(3, 6).map((u) => u.hp);
  ally.hp = 3;
  action(state, witch, "rage-class", targets, dice(6));
  assert.ok(ally.statuses.some((s) => s.type === "atkUp" && Math.abs(s.pct - 1 / 3) < 1e-9));
  assert.ok(ally.statuses.some((s) => s.type === "maxHpBoost"));
  assert.equal(ally.maxHp, 16, "巨大增长翻倍：基础生命 12 × 1/3 = 4/0，上限 +4");
  assert.equal(ally.hp, 4, "回血按当前生命 3 的 1/3 固定回 1，不是按上限 12 的 1/3");
  assert.deepEqual(state.units.slice(3, 6).map((u) => u.hp), beforeEnemyHp, "怒气技后半只附加吸血，不再立即造成 3 点伤害");
  state.units.slice(3, 6).forEach((enemy) => {
    const leech = enemy.statuses.find((s) => s.type === "leech");
    assert.ok(leech, `${enemy.id} 应获得吸血`);
    assert.equal(leech.sourceId, ally.id, "吸血由被巨大增长的友方施加");
    assert.deepEqual(leech.profile, [1, 0]);
    assert.equal(E.statusTurnsLeft(state, enemy, leech), 2, "未注明持续时间按默认 2 回合");
  });
  assert.equal(state.flags[1].statuses.some((s) => s.type === "leech"), false);
  ally.hp = 5;
  witch.hp = 5;
  state.units.slice(3, 6).forEach((enemy) => { enemy.hp = 10; });
  E.endTurn(state, dice(6));
  assert.equal(state.activeSide, 1);
  assert.deepEqual(state.units.slice(3, 6).map((u) => u.hp), [9, 9, 9], "三个目标在各自回合开始时各受 1 点持续伤害");
  assert.equal(ally.hp, 8, "被巨大增长的友方回复等量 3 点生命");
  assert.equal(witch.hp, 5, "女巫不是这次吸血的施加者，不回复");
  // 敌方不足 3 个目标时，只选择现有目标。
  const fewer = game(
    [{ birdId: "white", classId: "white_witch" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }]
  );
  setActive(fewer, 0, 3);
  fewer.rage[0] = 30;
  fewer.units[4].down = true;
  fewer.units[5].down = true;
  const t = completeTargets(fewer, fewer.units[0], "rage-class", [fewer.units[1].id]);
  assert.equal(t.length, 3, "友方 + 现有 2 个敌方目标（小鸟与旗帜）");
  action(fewer, fewer.units[0], "rage-class", t, dice(6));
  assert.deepEqual(fewer.units[3].statuses.filter((s) => s.type === "leech").map((s) => s.sourceId), [fewer.units[1].id]);
  assert.ok(fewer.flags[1].statuses.some((s) => s.type === "leech"));
});

test("女巫巨大增长：生命上限增量按骰子判定，回血量按当前生命值 1/6 判定而非最大生命", () => {
  const state = game([
    { birdId: "white", classId: "white_witch" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ]);
  setActive(state, 0, 3);
  const witch = state.units[0];
  witch.hp = 1;
  // 上限：基础生命 11 × 1/6 = 1.833 → 1/5，掷 6 得 +1 → 12；
  // 回血：当前生命 1 × 1/6 = 0.166 → 0/1，掷 1 才 +1 → 2。
  action(state, witch, "skill", [witch.id], dice(6, 1));
  assert.equal(witch.maxHp, 12);
  assert.equal(witch.hp, 2);
  assert.ok(witch.statuses.some((s) => s.type === "maxHpBoost" && s.amount === 1 && s.boostDice[0] === 6));
  assert.match(E.statusDescription(witch.statuses.find((s) => s.type === "maxHpBoost"), state, witch), /掷骰判定/);
});

test("密探欢乐：按敌方全体鸟已损生命总和的 1/6 掷骰回复，不向上取整，不计旗帜", () => {
  const run = (diceValue, enemyHp, flagHp, expectedHp) => {
    const state = game(
      [{ birdId: "blue", classId: "blue_spy" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
      [{ birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }, { birdId: "black", classId: "black_pirate" }]
    );
    setActive(state, 0, 3);
    const spy = state.units[0];
    const target = state.units[1];
    action(state, spy, "skill", [target.id], dice(6));
    const resonance = target.statuses.find((s) => s.type === "resonance");
    assert.equal(resonance.fraction, 1 / 6);
    assert.match(E.statusDescription(resonance, state, target), /1\/6/);
    assert.match(E.statusDescription(resonance, state, target), /掷骰回复/);
    target.hp = 4;
    enemyHp.forEach((hp, index) => { state.units[3 + index].hp = hp; });
    state.flags[1].hp = flagHp;
    E.endTurn(state, dice(6)); // 到敌方回合
    E.endTurn(state, dice(diceValue)); // 回到目标回合，触发欢乐
    assert.equal(state.activeSide, 0);
    assert.equal(target.hp, expectedHp, `已损 ${30 - enemyHp.reduce((a, b) => a + b, 0)}、骰点 ${diceValue}`);
  };
  // 敌方鸟已损 4+3+1=8，8×1/6=1.333→1/2；掷 6 得 1（旧 1/4 算法会回 2）。
  run(6, [6, 7, 9], 1, 5);
  // 敌方鸟已损 1，1×1/6→0/1；掷 2 失败，不向上取整、不保底回 1。
  run(2, [9, 10, 10], 1, 4);
});

test("骗子欢呼·怒：己方全体攻↑1/3；净化并回复己方全体", () => {
  const state = game(
    [{ birdId: "blue", classId: "blue_liar" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "yellow", classId: "yellow_thunder" }, { birdId: "blue", classId: "blue_spy" }]
  );
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const liar = state.units[0];
  const main = state.units[1];
  const other = state.units[2];
  const flag = state.flags[0];
  E.addStatus(state, main, { type: "atkDown", pct: 1 / 6 }, 2, { actor: state.units[3], rng: dice(6) });
  liar.hp = 5;
  main.hp = 5;
  other.hp = 7;
  flag.hp = 50;
  action(state, liar, "rage-class", [], dice(6, 6, 6, 6, 1)); // 4 次回复掷骰后，旗帜的 1 点治疗按 0/3 减半并掷出 1，回 1 点
  const upsOf = (unit) => unit.statuses.filter((s) => s.type === "atkUp");
  [liar, main, other, flag].forEach((unit) => {
    assert.equal(upsOf(unit).length, 1);
    assert.ok(Math.abs(upsOf(unit)[0].pct - 1 / 3) < 1e-9, `${unit.name} 获得攻↑1/3`);
  });
  assert.equal(main.statuses.some((s) => s.type === "atkDown"), false, "先净化了主目标的减益");
  assert.deepEqual([liar.hp, main.hp, other.hp, flag.hp], [6, 6, 8, 51], "己方全体各回复 1 点（旗帜治疗减半后仍为 1）");
  assert.equal(state.rage[0], 0);
});

test("反击/反伤/追击的伤害与掷骰事件都带专属 kind，区别于普通攻击", () => {
  const redTeam = [{ birdId: "red", classId: "red_knight" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }];
  const blackTeam = [{ birdId: "black", classId: "black_pirate" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }];

  // 反击：受到攻击后用骑士的剑击回敬，伤害事件是 counter，而不是普通 attack。
  const counterState = game(redTeam, blackTeam);
  setActive(counterState, 1, 4);
  const counterAttacker = counterState.units[3];
  const counterDefender = counterState.units[1];
  E.addStatus(counterState, counterDefender, { type: "counter", mode: "basic" }, 1, { actor: counterDefender, rng: dice(6) });
  action(counterState, counterAttacker, "attack", [counterDefender.id], dice(6, 1));
  const counterDamage = counterState.events.find((e) => e.type === "damage" && e.kind === "counter");
  assert.ok(counterDamage, "反击伤害应带 kind=counter");
  assert.equal(counterDamage.sourceId, counterDefender.id);
  assert.equal(counterDamage.targetId, counterAttacker.id);
  assert.equal(counterDamage.amount, 2);
  assert.ok(counterState.events.some((e) => e.type === "roll" && e.rollKind === "attack" && e.fxKind === "counter"), "反击的掷骰应带 fxKind=counter");
  assert.ok(counterState.events.some((e) => e.type === "damage" && e.kind === "attack"), "原本的攻击伤害仍为普通 attack");

  // 反伤：受击后反弹 1 点，roll fxKind 与 damage.kind 都是 reflect。
  const reflectState = game(redTeam, blackTeam);
  setActive(reflectState, 1, 4);
  const reflectAttacker = reflectState.units[3];
  const reflectBearer = reflectState.units[1];
  E.addStatus(reflectState, reflectBearer, { type: "reflect", hits: 1, profile: [1, 0] }, 2, { actor: reflectBearer, rng: dice(6) });
  action(reflectState, reflectAttacker, "attack", [reflectBearer.id], dice(6, 1));
  const reflectDamage = reflectState.events.find((e) => e.type === "damage" && e.kind === "reflect");
  assert.ok(reflectDamage, "反伤伤害应带 kind=reflect");
  assert.equal(reflectDamage.sourceId, reflectBearer.id);
  assert.equal(reflectDamage.targetId, reflectAttacker.id);
  assert.equal(reflectDamage.amount, 1);
  assert.ok(reflectState.events.some((e) => e.type === "roll" && e.rollKind === "attack" && e.fxKind === "reflect" && e.label === "反伤"));

  // 追击标记：神射手的受击追加 0/4 是 followUp，不混进普通攻击伤害。
  const followState = game(redTeam, blackTeam);
  setActive(followState, 1, 4);
  const followAttacker = followState.units[3];
  const followBearer = followState.units[1];
  E.addStatus(followState, followBearer, { type: "followUp", hits: 1, profile: [0, 4] }, 2, { actor: followAttacker, rng: dice(6) });
  action(followState, followAttacker, "attack", [followBearer.id], dice(6, 1));
  const followDamage = followState.events.find((e) => e.type === "damage" && e.kind === "followUp");
  assert.ok(followDamage, "追击追加伤害应带 kind=followUp");
  assert.equal(followDamage.targetId, followBearer.id);
  assert.equal(followDamage.sourceId, followAttacker.id);
  assert.equal(followDamage.amount, 1);
  assert.ok(followState.events.some((e) => e.type === "roll" && e.rollKind === "attack" && e.fxKind === "followUp" && e.label === "齐射·受击追加"));

  // 海狗「结伙」追击的整次追加攻击也带 pursuit，UI 会并入追击特效而不是普通攻击弹道。
  const pursuitState = game(
    [{ birdId: "black", classId: "black_seadog" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "black", classId: "black_pirate" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }]
  );
  setActive(pursuitState, 0, 3);
  const seaDog = pursuitState.units[0];
  const prey = pursuitState.units[3];
  E.addStatus(pursuitState, seaDog, { type: "pursuit" }, 2, { actor: seaDog, rng: dice(6) });
  action(pursuitState, seaDog, "attack", [prey.id], dice(1));
  assert.ok(pursuitState.events.some((e) => e.type === "pursuit"), "应触发结伙追击");
  const pursuitDamage = pursuitState.events.find((e) => e.type === "damage" && e.kind === "pursuit");
  assert.ok(pursuitDamage, "结伙追击的伤害应带 kind=pursuit");
  assert.equal(pursuitDamage.sourceId, seaDog.id);
  assert.equal(pursuitDamage.targetId, prey.id);
  assert.ok(pursuitState.events.some((e) => e.type === "roll" && e.rollKind === "attack" && e.fxKind === "pursuit"));
});

test("结伙是增益：携带者完成攻击后，施加结伙的炸弹黑追击本次攻击的主目标一次普攻", () => {
  const state = game(
    [{ birdId: "black", classId: "black_seadog" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "white", classId: "white_lady" }, { birdId: "black", classId: "black_pirate" }, { birdId: "yellow", classId: "yellow_thunder" }]
  );
  setActive(state, 0, 3);
  const seaDog = state.units[0];
  const knight = state.units[1];
  const main = state.units[3];
  const second = state.units[4];
  const third = state.units[5];
  action(state, seaDog, "skill", [knight.id], dice(6));
  const pursuit = knight.statuses.find((s) => s.type === "pursuit");
  assert.ok(pursuit, "结伙应作为状态挂在被选中的友方身上");
  assert.equal(pursuit.sourceId, seaDog.id, "结伙记录施加者炸弹黑");
  assert.equal(E.statusLabel(pursuit), "结伙");
  assert.equal(E.isBuffStatus(pursuit, knight), true, "结伙是增益");
  assert.equal(E.isDebuffStatus(pursuit, knight), false);
  assert.match(E.statusDescription(pursuit, state, knight), /每次完成攻击后/);
  assert.match(E.statusDescription(pursuit, state, knight), /主目标/);
  assert.ok(state.events.some((e) => e.type === "status" && e.targetId === knight.id && e.statusType === "pursuit" && e.isBuff === true), "状态事件应标为增益");

  // 让带结伙的骑士用怒气技同时攻击 3 个敌人（含非黑色主目标）；只有主目标被海狗追击一次。
  state.rage[0] = 30;
  const mainBefore = main.hp;
  const secondBefore = second.hp;
  const thirdBefore = third.hp;
  action(state, knight, "rage-class", [main.id, second.id, third.id], dice(1));
  assert.equal(main.hp, mainBefore - 2 - 4, "骑士新怒气技的 1×1/2 掷 1 得 2 点，再加海狗 1×3/2 掷 1 的 4 点追击");
  assert.equal(second.hp, secondBefore - 2, "非主目标只受到骑士的 2 点，不被海狗追击");
  assert.equal(third.hp, thirdBefore - 2);
  const pursuitEvents = state.events.filter((e) => e.type === "pursuit");
  assert.equal(pursuitEvents.length, 1, "一次攻击动作只触发一次结伙追击");
  assert.equal(pursuitEvents[0].unitId, seaDog.id, "追击由施加者炸弹黑发动");
  assert.equal(pursuitEvents[0].ownerId, knight.id);
  assert.equal(pursuitEvents[0].targetId, main.id, "只追击本次攻击的主目标");
  assert.deepEqual(pursuitEvents[0].targetIds, [main.id]);
  const pursuitDamage = state.events.filter((e) => e.type === "damage" && e.kind === "pursuit");
  assert.equal(pursuitDamage.length, 1);
  assert.equal(pursuitDamage[0].sourceId, seaDog.id);
  assert.equal(pursuitDamage[0].targetId, main.id);
  assert.equal(pursuitDamage[0].amount, 4);
  assert.ok(state.events.some((e) => e.type === "roll" && e.rollKind === "attack" && e.fxKind === "pursuit"));

  // 主目标是非黑色白鸟也照常触发（旧的“攻击黑色敌人才追击”条件已取消）。
  assert.equal(main.birdId, "white");

  // 施加者（炸弹黑）不在场时不追击。
  const gone = game(
    [{ birdId: "black", classId: "black_seadog" }, { birdId: "red", classId: "red_knight" }, { birdId: "white", classId: "white_priest" }],
    [{ birdId: "white", classId: "white_lady" }, { birdId: "black", classId: "black_pirate" }, { birdId: "yellow", classId: "yellow_thunder" }]
  );
  setActive(gone, 0, 3);
  action(gone, gone.units[0], "skill", [gone.units[1].id], dice(6));
  gone.units[0].down = true;
  gone.units[0].hp = 0;
  action(gone, gone.units[1], "attack", [gone.units[3].id], dice(1));
  assert.equal(gone.events.some((e) => e.type === "pursuit"), false);
  assert.equal(gone.events.some((e) => e.type === "damage" && e.kind === "pursuit"), false);
});

test("30 个职业怒气技都会发出 classRageUltimate 事件，供各自专属特效使用", () => {
  let checked = 0;
  for (const cls of D.CLASSES) {
    const state = game([
      { birdId: cls.birdId, classId: cls.id },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ]);
    setActive(state, 0, 3);
    state.rage[0] = 30;
    const unit = state.units[0];
    const targets = completeTargets(state, unit, "rage-class", []);
    action(state, unit, "rage-class", targets, dice(1));
    const events = state.events.filter((e) => e.type === "classRageUltimate");
    assert.equal(events.length, 1, `${cls.id} 应只发出一个怒气技专属事件`);
    const event = events[0];
    assert.equal(event.classId, cls.id);
    assert.equal(event.name, cls.rage.name);
    assert.equal(event.className, cls.name);
    assert.equal(event.unitId, unit.id);
    assert.equal(event.actorId, unit.id);
    assert.equal(event.birdId, cls.birdId);
    assert.equal(event.color, cls.color);
    assert.equal(event.side, 0);
    assert.deepEqual(event.targets, targets);
    checked += 1;
  }
  assert.equal(checked, 30, "应覆盖全部 30 个职业");

  const plain = game();
  setActive(plain, 0, 3);
  action(plain, plain.units[0], "attack", [plain.units[3].id], dice(1));
  assert.equal(plain.events.some((e) => e.type === "classRageUltimate"), false, "普通攻击不能误触发怒气技特效");
});

test("红石头卫兵：技能改名「先祖保佑」，技能与怒气技状态均持续 3 回合", () => {
  const stoneClass = D.byId.red_stone;
  assert.equal(stoneClass.skill.name, "先祖保佑");
  assert.equal(stoneClass.rage.name, "先祖保佑·怒");
  assert.ok(stoneClass.skill.desc.includes("先祖保佑") && stoneClass.rage.desc.includes("先祖保佑"));
  assert.equal(E.STATUS_NAMES.ward, "先祖保佑");
  assert.ok(!JSON.stringify(stoneClass).includes("先祖母"), "旧名称应全部清理");

  const make = () =>
    game(
      [
        { birdId: "red", classId: "red_stone" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "red", classId: "red_knight" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "yellow", classId: "yellow_thunder" }
      ]
    );
  const state = make();
  setActive(state, 0, 3);
  const stone = state.units[0];
  const ally = state.units[1];
  action(state, stone, "skill", [ally.id], dice(6));
  const ward = ally.statuses.find((s) => s.type === "ward");
  assert.ok(ward, "石头卫兵技能应给友方附加先祖保佑");
  assert.equal(E.statusLabel(ward), "先祖保佑");
  assert.equal(ward.effectTurns, 3);
  assert.equal(E.statusTurnsLeft(state, ally, ward), 3, "先祖保佑状态本身持续 3 回合");
  assert.equal(ward.expiresAfter, state.turn + 6, "在自己回合施加的 3 回合状态应在 3 个己方回合后到期");

  setActive(state, 1, 4);
  const attacker = state.units[3];
  action(state, attacker, "attack", [ally.id], dice(6));
  const atkDown = attacker.statuses.find((s) => s.type === "atkDown");
  assert.ok(atkDown, "先祖保佑受击应让攻击者攻↓");
  assert.equal(atkDown.pct, 1 / 3);
  assert.equal(E.statusTurnsLeft(state, attacker, atkDown), 3, "触发的攻↓也持续 3 回合");

  const rageState = make();
  setActive(rageState, 0, 5);
  rageState.rage[0] = 30;
  const rageStone = rageState.units[0];
  const firstAlly = rageState.units[1];
  const secondAlly = rageState.units[2];
  action(rageState, rageStone, "rage-class", [firstAlly.id, secondAlly.id], dice(6));
  for (const target of [firstAlly, secondAlly]) {
    const rageWard = target.statuses.find((s) => s.type === "ward");
    const rageReflect = target.statuses.find((s) => s.type === "reflect");
    assert.ok(rageWard && rageReflect, "怒气技应同时给予先祖保佑与反伤");
    assert.equal(E.statusTurnsLeft(rageState, target, rageWard), 3, "怒气技的先祖保佑持续 3 回合");
    assert.equal(E.statusTurnsLeft(rageState, target, rageReflect), 3, "怒气技同组的反伤也持续 3 回合");
  }
});

test("蓝神射手「伏击」：选中的友方受到直接攻击即触发半伤反击，溅射与传导不算", () => {
  const make = (enemyTeam) =>
    game(
      [
        { birdId: "blue", classId: "blue_sharpshooter" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      enemyTeam || [
        { birdId: "red", classId: "red_knight" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "yellow", classId: "yellow_thunder" }
      ]
    );
  const setup = (enemyTeam) => {
    const state = make(enemyTeam);
    setActive(state, 0, 3);
    const [shooter, ally, carrier, attacker] = state.units;
    action(state, shooter, "skill", [ally.id], dice(6));
    const cover = ally.statuses.find((s) => s.type === "cover");
    assert.ok(cover && cover.coverId === shooter.id && cover.counterId === shooter.id);
    setActive(state, 1, 4);
    return { state, shooter, ally, carrier, attacker };
  };
  const counterDamages = (state) => state.events.filter((e) => e.type === "damage" && e.kind === "counter");

  // 之前只有在“替神射手承伤”的转移路径上才触发；现在直接打被选中的友方也触发。
  {
    const { state, shooter, ally, attacker } = setup();
    action(state, attacker, "attack", [ally.id], dice(1));
    assert.equal(ally.hp, 10, "直接攻击仍然命中友方本人");
    const counters = counterDamages(state);
    assert.equal(counters.length, 2, "神射手以普通齐射反击（2 段）");
    assert.ok(counters.every((e) => e.sourceId === shooter.id));
    assert.equal(counters[0].targetId, attacker.id);
    assert.equal(counters[1].targetId, state.units[4].id);
    assert.equal(attacker.hp, 11);
    assert.equal(state.units[4].hp, 9);
    assert.ok(state.events.some((e) => e.type === "counter" && e.unitId === shooter.id && e.targetId === attacker.id));
    assert.ok(state.log.some((entry) => entry.text.includes("触发伏击")));
  }

  // 原有的“替神射手承伤”路径依然保留：攻击神射手会转给被伏击友方并触发反击。
  {
    const { state, shooter, ally, attacker } = setup();
    action(state, attacker, "attack", [shooter.id], dice(1));
    assert.equal(ally.hp, 10);
    assert.equal(shooter.hp, 9, "神射手不承受被转移的伤害");
    assert.ok(state.events.some((e) => e.type === "redirect" && e.from === shooter.id && e.to === ally.id && e.kind === "cover"));
    assert.equal(counterDamages(state).length, 2);
  }

  // 被选中的友方受到致命攻击时，“受到攻击”仍然成立，仍能反击攻击者。
  {
    const { state, shooter, ally, attacker } = setup();
    ally.hp = 2;
    action(state, attacker, "attack", [ally.id], dice(1));
    assert.equal(ally.down, true);
    assert.ok(counterDamages(state).some((e) => e.sourceId === shooter.id && e.targetId === attacker.id));
  }

  // 溅射（幻术大师·火花传递）造成的伤害不算受到攻击，不触发伏击反击。
  {
    const { state, shooter, ally, carrier, attacker } = setup([
      { birdId: "black", classId: "black_pirate" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "yellow", classId: "yellow_thunder" }
    ]);
    carrier.hp = 6;
    E.addStatus(state, carrier, { type: "spread", fraction: 1 / 3 }, 3, { actor: shooter, rng: dice(6) });
    action(state, attacker, "attack", [carrier.id], dice(1));
    assert.ok(state.events.some((e) => e.type === "damage" && e.kind === "spread" && e.targetId === ally.id), "火花传递应确实打到被伏击友方");
    assert.equal(counterDamages(state).length, 0, "溅射伤害不算受到攻击");
  }

  // 传导（巫师·连环闪电）造成的伤害不算；即使传导经过了神射手的伏击转移，也不反击。
  {
    const { state, ally, attacker } = setup([
      { birdId: "yellow", classId: "yellow_wizard" },
      { birdId: "red", classId: "red_knight" },
      { birdId: "black", classId: "black_pirate" }
    ]);
    const main = state.units[2];
    action(state, attacker, "attack", [main.id], dice(1));
    assert.ok(state.events.some((e) => e.type === "damage" && e.targetId === ally.id), "连环闪电的传导确实打到被伏击友方");
    assert.equal(counterDamages(state).length, 0, "传导伤害不算受到攻击");
    assert.ok(state.log.some((entry) => entry.text.includes("连锁")));
  }
});

test("满血治疗仍算被治疗：不改变满血者的生命，但能触发精灵锁链给相连目标回血", () => {
  const state = game(
    [
      { birdId: "white", classId: "white_oracle" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_poet" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" }
    ]
  );
  setActive(state, 0, 3);
  const oracle = state.units[0];
  const lady = state.units[1];
  action(state, oracle, "skill", [lady.id], dice(6));
  assert.equal(state.links.length, 1);

  // 贵妇“皇家援助”治疗满血祭司：祭司实际+0，但治疗量 2 仍应传给受伤的贵妇。
  setActive(state, 0, 3);
  lady.hp = 5;
  oracle.hp = oracle.maxHp;
  action(state, lady, "skill", [oracle.id], dice(6));
  assert.equal(oracle.hp, oracle.maxHp, "满血祭司不会超过上限");
  assert.equal(lady.hp, 7, "满血治疗仍触发精灵锁链，伤害的贵妇回复 2");
  const fullHeal = state.events.find((e) => e.type === "heal" && e.targetId === oracle.id);
  assert.ok(fullHeal, "满血也应发出治疗事件");
  assert.equal(fullHeal.amount, 0);
  assert.equal(fullHeal.attempted, 2);
  assert.ok(state.events.some((e) => e.type === "heal" && e.targetId === lady.id && e.amount === 2));

  // 方向反过来同样成立：满血的贵妇被治疗，受伤的祭司通过锁链回复。
  setActive(state, 0, 3);
  oracle.hp = 5;
  lady.hp = lady.maxHp;
  action(state, lady, "skill", [lady.id], dice(6));
  assert.equal(lady.hp, lady.maxHp);
  assert.equal(oracle.hp, 7, "满血贵妇的治疗也沿锁链传给受伤祭司");
});

test("精灵锁链传导到旗帜时也按一半的骰子公式掷 d6：2→1/0、1→0/3", () => {
  const state = game(
    [
      { birdId: "white", classId: "white_oracle" },
      { birdId: "white", classId: "white_lady" },
      { birdId: "white", classId: "white_priest" }
    ],
    [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" },
      { birdId: "black", classId: "black_pirate" }
    ]
  );
  setActive(state, 0, 3);
  const oracle = state.units[0];
  const lady = state.units[1];
  const flag = state.flags[0];
  state.links.push({ a: oracle.id, b: flag.id, expiresAfter: state.turn + 6 });
  flag.hp = 50;
  oracle.hp = oracle.maxHp;
  // 贵妇治疗满血祭司：治疗掷 6 得 2；满血祭司仍将 2 点治疗量传给相连旗帜；
  // 旗帜治疗量按 2→1/0 减半为固定 1 点（仍会掷 d6 并写战报）。
  action(state, lady, "skill", [oracle.id], dice(6, 1));
  assert.equal(oracle.hp, oracle.maxHp);
  assert.equal(flag.hp, 51, "传导给旗帜的 2 点治疗量只回复 1 点");
  assert.ok(state.log.some((entry) => entry.text.includes("旗帜治疗减半") && entry.text.includes("1/0 → 结果 1 点")));

  setActive(state, 0, 3);
  flag.hp = 50;
  oracle.hp = oracle.maxHp - 1;
  // 祭司只缺 1 点：贵妇的 2 点治疗实际只回复 1 点，沿链传导给旗帜的也是 1 点；
  // 旗帜把 1 点治疗减半为 0/3，掷 d6=3 回 1 点。
  action(state, lady, "skill", [oracle.id], dice(6, 3));
  assert.equal(oracle.hp, oracle.maxHp);
  assert.equal(flag.hp, 51, "传导 1 点给旗帜按 0/3 掷 3，旗帜回 1 点");
  assert.ok(state.log.some((entry) => entry.text.includes("旗帜治疗减半") && entry.text.includes("0/3 → 结果 1 点")));

  setActive(state, 0, 3);
  flag.hp = 50;
  oracle.hp = oracle.maxHp - 1;
  // 同样的 1 点传导，旗帜按 0/3 掷 d6=4 得 0：本次旗旗不回血。
  action(state, lady, "skill", [oracle.id], dice(6, 4));
  assert.equal(oracle.hp, oracle.maxHp);
  assert.equal(flag.hp, 50, "旗帜把 1 点治疗减半掷出 0 时不回血");
  assert.ok(state.log.some((entry) => entry.text.includes("旗帜治疗减半") && entry.text.includes("0/3 → 结果 0 点")));
});

test("狂暴者「狂暴·怒」：自伤 5 点但至少保留 1 点生命，敌方全体受到 2 点伤害，再对单体进行蓄力普攻", () => {
  const make = () =>
    game(
      [
        { birdId: "black", classId: "black_berserker" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "red", classId: "red_knight" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "yellow", classId: "yellow_thunder" }
      ]
    );
  const state = make();
  setActive(state, 0, 3);
  state.rage[0] = 30;
  const berserker = state.units[0];
  const target = state.units[3];
  action(state, berserker, "rage-class", [target.id], dice(1));
  assert.equal(berserker.hp, 5, "满血 10 的狂暴者受到 5 点伤害，剩 5 点");
  assert.deepEqual([state.units[3].hp, state.units[4].hp, state.units[5].hp], [6, 8, 6], "敌方三只鸟各受到 2 点全体伤害后再结算单体蓄力攻击");
  assert.equal(state.flags[1].hp, 58, "敌方旗帜也受到 2 点全体伤害");
  assert.deepEqual(
    state.events.filter((e) => e.type === "damage" && e.kind === "raw").map((e) => [e.targetId, e.amount]),
    [["u0_0", 5], ["u1_0", 2], ["u1_1", 2], ["u1_2", 2], ["flag_1", 2]]
  );
  const chargeRoll = state.events.find((e) => e.type === "roll" && e.rollKind === "attack" && e.actorId === berserker.id);
  assert.ok(chargeRoll && chargeRoll.label === "激怒·蓄力", "最后一段是狂暴者的蓄力普攻");
  assert.deepEqual([chargeRoll.base, chargeRoll.bonus, chargeRoll.dice], [3, 1, [1]], "自伤与群伤随后蓄力式先+4怒，按当时怒气的每2点+0/1加成结算");
  assert.deepEqual([target.hp, state.flags[1].hp], [6, 58]);
  assert.equal(state.rage[0], 19, "自伤5、敌方三鸟各2以及蓄力普攻的4点伤害都按正常规则产生怒气");
  assert.ok(state.log.some((entry) => entry.text.includes("狂暴·怒") && entry.text.includes("消耗 30 怒气")));

  // 低血量只扣到剩 1 点，仍然能完成后续全体伤害与蓄力攻击。
  const low = make();
  setActive(low, 0, 3);
  low.rage[0] = 30;
  low.units[0].hp = 3;
  action(low, low.units[0], "rage-class", [low.units[3].id], dice(1));
  assert.equal(low.units[0].hp, 1, "3 点生命的狂暴者只受到 2 点自伤，保留 1 点");
  assert.equal(low.units[0].down, false);
  assert.deepEqual(low.events.filter((e) => e.type === "damage" && e.kind === "raw").map((e) => [e.targetId, e.amount]), [
    ["u0_0", 2],
    ["u1_0", 2],
    ["u1_1", 2],
    ["u1_2", 2],
    ["flag_1", 2]
  ]);

  const one = make();
  setActive(one, 0, 3);
  one.rage[0] = 30;
  one.units[0].hp = 1;
  action(one, one.units[0], "rage-class", [one.units[3].id], dice(1));
  assert.equal(one.units[0].hp, 1, "1 点生命时不自伤，至少保留 1 点");
  assert.equal(one.units[0].down, false);
  assert.equal(one.events.some((e) => e.type === "damage" && e.kind === "raw" && e.targetId === one.units[0].id), false);
  assert.equal(one.events.some((e) => e.type === "damage" && e.kind === "attack" && e.sourceId === one.units[0].id), true);
});

test("红系本轮平衡：怒气守护持续 2 回合，守卫者怒气追加团队免伤，蓄力与群攻公式更新", () => {
  const make = (classId) =>
    game(
      [
        { birdId: "red", classId },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" }
      ]
    );

  const samurai = make("red_samurai");
  setActive(samurai, 0, 3);
  samurai.rage[0] = 30;
  const samuraiUnit = samurai.units[0];
  action(samurai, samuraiUnit, "rage-class", [samuraiUnit.id], dice(6));
  const samuraiMain = samuraiUnit.statuses.find((s) => s.type === "mitigation");
  const samuraiOther = samurai.units[1].statuses.find((s) => s.type === "mitigation");
  assert.ok(samuraiMain && samuraiOther);
  assert.equal(E.statusTurnsLeft(samurai, samuraiUnit, samuraiMain), 2, "武士怒气主目标免伤从 1 回合改为 2 回合");
  assert.equal(E.statusTurnsLeft(samurai, samurai.units[1], samuraiOther), 2, "其余友方的 1/2 免伤也持续 2 回合");
  assert.equal(E.statusTurnsLeft(samurai, samurai.flags[0], samurai.flags[0].statuses.find((s) => s.type === "mitigation")), 2);
  assert.ok(Math.abs(samuraiMain.pct - 2 / 3) < 1e-9);
  assert.ok(Math.abs(samuraiOther.pct - 1 / 2) < 1e-9);
  assert.equal(samuraiOther.undispellable, true);

  const guardian = make("red_guardian");
  setActive(guardian, 0, 3);
  guardian.rage[0] = 30;
  action(guardian, guardian.units[0], "rage-class", ["u1_0", "u1_1", "u1_2"], dice(1));
  assert.deepEqual(guardian.units.slice(3).map((u) => u.hp), [8, 8, 8], "守卫者怒气 1×1/2 掷1，每个海盗从10降到8");
  for (const unit of [...guardian.units.slice(0, 3), guardian.flags[0]]) {
    const buff = unit.statuses.find((s) => s.type === "mitigation");
    assert.ok(buff, `${unit.name} 应获得守卫者怒气新增的团队免伤`);
    assert.ok(Math.abs(buff.pct - 1 / 6) < 1e-9);
    assert.equal(buff.undispellable, true);
    assert.equal(E.statusTurnsLeft(guardian, unit, buff), 4);
  }

  const guardianCharge = make("red_guardian");
  setActive(guardianCharge, 0, 3);
  guardianCharge.units[0].charged = true;
  action(guardianCharge, guardianCharge.units[0], "attack", ["u1_0"], dice(4));
  assert.equal(guardianCharge.units[3].hp, 7, "守卫者蓄力改为 1×3/0，掷4也固定在 3 点");
  const guardianRoll = guardianCharge.events.find((e) => e.type === "roll" && e.rollKind === "attack");
  assert.deepEqual([guardianRoll.base, guardianRoll.bonus], [3, 0]);

  const avenger = make("red_avenger");
  setActive(avenger, 0, 3);
  avenger.units[0].charged = true;
  action(avenger, avenger.units[0], "attack", ["u1_0"], dice(4));
  assert.equal(avenger.units[3].hp, 7, "复仇者蓄力 1×2/5 掷4，3 点伤害");
  const avengerRoll = avenger.events.find((e) => e.type === "roll" && e.rollKind === "attack");
  assert.deepEqual([avengerRoll.base, avengerRoll.bonus, avengerRoll.damage], [2, 5, 3]);
  const avengerRage = make("red_avenger");
  setActive(avengerRage, 0, 3);
  avengerRage.rage[0] = 30;
  action(avengerRage, avengerRage.units[0], "rage-class", [avengerRage.units[1].id], dice(6));
  const protectedAlly = avengerRage.units[1];
  const rageTaunt = protectedAlly.statuses.find((s) => s.type === "taunt");
  const rageMitigation = protectedAlly.statuses.find((s) => s.type === "mitigation");
  const rageCounter = protectedAlly.statuses.find((s) => s.type === "counter");
  assert.equal(E.statusTurnsLeft(avengerRage, protectedAlly, rageTaunt), 2);
  assert.equal(E.statusTurnsLeft(avengerRage, protectedAlly, rageMitigation), 2);
  assert.equal(E.statusTurnsLeft(avengerRage, protectedAlly, rageCounter), 1);
  assert.equal(rageTaunt.undispellable, true);
  assert.equal(rageMitigation.undispellable, true);

  const knight = make("red_knight");
  setActive(knight, 0, 3);
  knight.units[0].charged = true;
  action(knight, knight.units[0], "attack", ["u1_0"], dice(1));
  assert.equal(knight.units[3].hp, 6, "骑士蓄力改为 1×3/1，掷1得 4 点");
  const knightRoll = knight.events.find((e) => e.type === "roll" && e.rollKind === "attack");
  assert.deepEqual([knightRoll.base, knightRoll.bonus, knightRoll.damage], [3, 1, 4]);
  assert.equal(E.statusTurnsLeft(knight, knight.units[3], knight.units[3].statuses.find((s) => s.type === "taunt")), 3);
  assert.deepEqual(D.byId.red_knight.rage.execute[0].profile, [1, 2], "骑士怒气每段从 1×1/0 改为 1×1/2");
});

test("白系本轮平衡：贵妇蓄力附带治疗、诗人怒气净化、女巫吸血改 2×1/0 与 2 次 0/4、祭司受击回血改 0/4", () => {
  const make = (classId) =>
    game(
      [
        { birdId: "white", classId },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "black", classId: "black_pirate" }
      ]
    );

  const lady = make("white_lady");
  setActive(lady, 0, 3);
  lady.units[0].hp = 5;
  lady.units[1].hp = 10;
  lady.units[2].hp = 5;
  lady.units[0].charged = true;
  action(lady, lady.units[0], "attack", ["u1_0"], dice(1, 1));
  assert.equal(lady.units[3].hp, 7, "贵妇蓄力 1×2/4 掷1得 3 点伤害");
  assert.equal(lady.units[1].hp, 11, "最高生命友方（骑士）先获得 1 点治疗");
  assert.ok(lady.units[1].statuses.some((s) => s.type === "taunt" && s.undispellable));
  assert.ok(lady.events.some((e) => e.type === "heal" && e.targetId === "u0_1" && e.amount === 1));

  const poet = make("white_poet");
  setActive(poet, 0, 3);
  E.addStatus(poet, poet.units[1], { type: "atkDown", pct: 1 / 6 }, 2, { actor: poet.units[3], rng: dice(6) });
  E.addStatus(poet, poet.units[2], { type: "dot", hits: 1, profile: [1, 0] }, 2, { actor: poet.units[3], rng: dice(6) });
  poet.rage[0] = 30;
  action(poet, poet.units[0], "rage-class", [], dice(1));
  assert.equal(poet.units[1].statuses.some((s) => s.type === "atkDown"), false, "诗人怒气新增净化应去掉攻↓");
  assert.equal(poet.units[2].statuses.some((s) => s.type === "dot"), false, "诗人怒气新增净化应去掉持续伤害");
  for (const unit of [...poet.units.slice(0, 3), poet.flags[0]]) {
    assert.ok(unit.statuses.some((s) => s.type === "regen" && s.undispellable));
    assert.ok(unit.statuses.some((s) => s.type === "debuffImmune" && s.undispellable));
  }

  const witch = make("white_witch");
  setActive(witch, 0, 3);
  witch.units[0].hp = 5;
  witch.units[0].charged = true;
  action(witch, witch.units[0], "attack", ["u1_0", "u1_1"], dice(1, 1));
  assert.deepEqual([witch.units[3].hp, witch.units[4].hp], [9, 9], "女巫蓄力改 2×1/0：各打 1 点");
  const witchLeech = witch.units[3].statuses.find((s) => s.type === "leech");
  assert.deepEqual([witchLeech.hits, ...witchLeech.profile], [2, 0, 4]);
  assert.equal(witch.units[4].statuses.some((s) => s.type === "leech"), false, "吸血仍只附加给主目标");
  E.endTurn(witch, dice(1, 6));
  assert.equal(witch.units[3].hp, 8, "2 次 0/4 吸血掷 1、6 → 1+0 点伤害");
  assert.equal(witch.units[0].hp, 6, "女巫回复实际 1 点生命");

  const oracle = make("white_oracle");
  setActive(oracle, 0, 3);
  action(oracle, oracle.units[0], "attack", ["u1_0", "u1_1"], dice(6, 6));
  for (const target of [oracle.units[3], oracle.units[4]]) {
    const mark = target.statuses.find((s) => s.type === "hitHeal");
    assert.ok(mark, "祭司攻击应给两个目标挂受击回血标记");
    assert.deepEqual(mark.profile, [0, 4]);
  }
  setActive(oracle, 0, 3);
  oracle.units[1].hp = 5;
  action(oracle, oracle.units[1], "attack", ["u1_0"], dice(1, 1));
  assert.equal(oracle.units[1].hp, 6, "新标记是回复 0/4：攻击者掷1回复 1 点");
});

test("宝藏猎手本轮平衡：回退蓄力成功但目标没有蓄力时施加「焦躁」，目标无法再蓄力", () => {
  const make = () =>
    game(
      [
        { birdId: "blue", classId: "blue_treasure" },
        { birdId: "red", classId: "red_knight" },
        { birdId: "white", classId: "white_priest" }
      ],
      [
        { birdId: "red", classId: "red_knight" },
        { birdId: "black", classId: "black_pirate" },
        { birdId: "yellow", classId: "yellow_thunder" }
      ]
    );

  // 普通攻击的 1/3 概率成功，目标没有蓄力 → 焦躁 2 回合。
  const state = make();
  setActive(state, 0, 3);
  action(state, state.units[0], "attack", ["u1_0"], dice(1));
  const target = state.units[3];
  assert.equal(target.charged, false);
  const impatient = target.statuses.find((s) => s.type === "impatient");
  assert.ok(impatient, "成功回退但未蓄力应获得焦躁");
  assert.equal(E.statusLabel(impatient), "焦躁");
  assert.match(E.statusDescription(impatient, state, target), /无法使用「蓄力」行动/);
  assert.equal(E.statusTurnsLeft(state, target, impatient), 2);
  assert.equal(E.isDebuffStatus(impatient, target), true);
  setActive(state, 1, 4);
  const actions = E.getAvailableActions(state, target.id);
  assert.equal(actions.find((a) => a.kind === "attack").enabled, true, "焦躁不等于眩晕，仍可普攻/用技能");
  const chargeUp = actions.find((a) => a.kind === "chargeUp");
  assert.equal(chargeUp.enabled, false);
  assert.match(chargeUp.reason, /焦躁/);
  assert.throws(() => action(state, target, "chargeUp", [], dice(6)), /焦躁/);

  // 判定失败（掷4）：既不回退蓄力，也不施加焦躁。
  const failed = make();
  setActive(failed, 0, 3);
  failed.units[3].charged = true;
  action(failed, failed.units[0], "attack", ["u1_0"], dice(4));
  assert.equal(failed.units[3].charged, true, "1/3 概率未命中时，目标已有蓄力不被取消");
  assert.equal(failed.units[3].statuses.some((s) => s.type === "impatient"), false);

  // 判定成功且目标已经蓄力：只取消蓄力，不施加焦躁。
  const charged = make();
  setActive(charged, 0, 3);
  charged.units[3].charged = true;
  action(charged, charged.units[0], "attack", ["u1_0"], dice(1));
  assert.equal(charged.units[3].charged, false);
  assert.equal(charged.units[3].statuses.some((s) => s.type === "impatient"), false);

  // 蓄力攻击：必定回退；目标并未蓄力 → 焦躁 3 回合。
  const powered = make();
  setActive(powered, 0, 3);
  powered.units[0].charged = true;
  action(powered, powered.units[0], "attack", ["u1_0"], dice(6));
  const poweredStatus = powered.units[3].statuses.find((s) => s.type === "impatient");
  assert.ok(poweredStatus, "蓄力版对未蓄力目标也应施加焦躁");
  assert.equal(E.statusTurnsLeft(powered, powered.units[3], poweredStatus), 3);
  assert.equal(powered.units[3].hp, 9, "宝藏在蓄力攻击中造成 1×3/0 的 3 点伤害");
});

test("2026-12 正式平衡后的关键职业说明与数值同步", () => {
  const desc = (id, action) => D.byId[id][action].desc;
  assert.match(desc("red_samurai", "rage"), /均持续 2 回合/);
  assert.match(desc("red_guardian", "charge"), /1×3\/0/);
  assert.match(desc("red_guardian", "rage"), /1×1\/2/);
  assert.match(desc("red_guardian", "rage"), /免伤 1\/6.*4 回合.*不可驱散/);
  assert.match(desc("red_avenger", "charge"), /1×2\/5/);
  assert.match(desc("red_avenger", "rage"), /均持续 2 回合/);
  assert.match(desc("red_knight", "charge"), /1×3\/1/);
  assert.match(desc("red_knight", "rage"), /1×1\/2/);
  assert.match(desc("yellow_illusionist", "attack"), /1\/6/);
  assert.match(desc("white_witch", "charge"), /2×1\/0/);
  assert.match(desc("white_witch", "charge"), /2 次 0\/4/);
  assert.match(desc("white_lady", "charge"), /1×2\/4/);
  assert.match(desc("white_lady", "charge"), /回复 1 点生命/);
  assert.match(desc("white_poet", "rage"), /净化己方全体/);
  assert.match(desc("white_oracle", "attack"), /回复 0\/4 点生命/);
  assert.match(desc("blue_treasure", "attack"), /焦躁.*2 回合/);
  assert.match(desc("blue_treasure", "charge"), /焦躁.*3 回合/);
  assert.match(desc("blue_sharpshooter", "attack"), /0\/3/);
  assert.match(desc("blue_sharpshooter", "charge"), /5 次各 1×0\/4/);
  assert.match(desc("blue_sharpshooter", "charge"), /0\/3/);
  assert.ok(!desc("blue_sharpshooter", "charge").includes("3 次各 1×1/0"), "神射手蓄力旧说明不应残留");
  assert.ok(!desc("red_guardian", "charge").includes("1×2/2"), "守卫者蓄力旧说明不应残留");
});

console.log("\n全卡牌烟雾测试与 AI");

test("30 个职业 × 各类行动均能通过引擎结算（含蓄力、怒气技、角色大招）", () => {
  let checked = 0;
  for (const cls of D.CLASSES) {
    const people = [
      { birdId: cls.birdId, classId: cls.id },
      { birdId: "red", classId: "red_knight" },
      { birdId: "white", classId: "white_priest" }
    ];
    const enemies = [
      { birdId: "black", classId: "black_pirate" },
      { birdId: "yellow", classId: "yellow_thunder" },
      { birdId: "blue", classId: "blue_spy" }
    ];
    const base = game(people, enemies, 11);
    for (const kind of ["attack", "skill", "rage-class", "ultimate-bird", "chargeUp"]) {
      for (const charged of [false, true]) {
        const state = JSON.parse(JSON.stringify(base));
        setActive(state, 0, 5);
        state.rage = [30, 30];
        const unit = state.units[0];
        unit.charged = charged;
        if (kind === "chargeUp" && charged) continue;
        const item = E.getAvailableActions(state, unit.id).find((a) => a.kind === kind);
        if (!item || !item.enabled) continue;
        const targets = [];
        let ok = true;
        let guard = 0;
        while (true) {
          const prompt = E.getTargetPrompt(state, unit, item.spec, kind, targets);
          if (prompt.done) break;
          if (!prompt.validTargets.length) {
            ok = false;
            break;
          }
          targets.push(prompt.validTargets[0].id);
          guard += 1;
          if (guard > 30) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        action(state, unit, kind, targets, E.createRng(100 + checked));
        checked += 1;
      }
    }
  }
  console.log("    已跑通行动分支：" + checked);
  assert.ok(checked > 240, `checked ${checked}`);
});

test("AI 自对弈：随机阵容也能在 160 步内正常结束，行动均通过合法性检查", () => {
  for (let seed = 201; seed <= 203; seed += 1) {
    const rng = E.createRng(seed);
    const state = E.createGame({ playerTeam: AI.autoDraft(rng), enemyTeam: AI.autoDraft(rng), seed });
    let steps = 0;
    while (!state.over && steps < 160) {
      const side = state.activeSide;
      const chosen = AI.chooseAction(state, side);
      assert.ok(chosen, `seed ${seed} no action at turn ${state.turn}`);
      const unit = state.units.find((u) => u.id === chosen.unitId);
      const item = E.getAvailableActions(state, unit.id).find((a) => a.kind === chosen.kind);
      assert.ok(item && item.enabled, `seed ${seed} illegal action`);
      const validTargets = [];
      let guard = 0;
      while (true) {
        const prompt = E.getTargetPrompt(state, unit, item.spec, chosen.kind, validTargets);
        if (prompt.done) break;
        const chosenId = chosen.targets[validTargets.length];
        assert.ok(prompt.validTargets.some((t) => t.id === chosenId), `seed ${seed} illegal target at step ${validTargets.length}`);
        validTargets.push(chosenId);
        guard += 1;
        assert.ok(guard < 30, `seed ${seed} target prompt did not finish`);
      }
      assert.equal(validTargets.length, chosen.targets.length, `seed ${seed} extra targets`);
      E.performAction(state, JSON.parse(JSON.stringify(chosen)), E.createRng(seed * 100 + steps));
      steps += 1;
    }
    assert.equal(state.over, true, `seed ${seed} did not finish in 160 steps`);
    assert.ok(state.winner === 0 || state.winner === 1);
    assert.ok(state.turn < 400);
  }
});

test("海狗损血的攻击减益只扣追加值，最低为0，不借位降低基础伤害", () => {
  const teams = [
    { birdId: "black", classId: "black_seadog" },
    { birdId: "red", classId: "red_knight" },
    { birdId: "white", classId: "white_priest" }
  ];
  const cases = [
    { lost: 0, charged: false, expected: [3, 2] },
    { lost: 1, charged: false, expected: [3, 1] },
    { lost: 2, charged: false, expected: [3, 0] },
    { lost: 3, charged: false, expected: [3, 0] },
    { lost: 8, charged: false, expected: [3, 0] },
    { lost: 0, charged: true, expected: [7, 2] },
    { lost: 1, charged: true, expected: [7, 0] },
    { lost: 3, charged: true, expected: [7, 0] }
  ];
  for (const entry of cases) {
    const state = game(teams, teams);
    setActive(state, 0, 3);
    const seaDog = state.units[0];
    seaDog.hp = seaDog.maxHp - entry.lost;
    seaDog.charged = entry.charged;
    action(state, seaDog, "attack", [state.units[3].id], dice(6));
    const roll = state.events.find((event) => event.type === "roll" && event.rollKind === "attack");
    assert.ok(roll, `missing attack roll for lost ${entry.lost}`);
    assert.deepEqual([roll.base, roll.bonus], entry.expected, `lost ${entry.lost} / charged ${entry.charged}`);
  }
  assert.match(D.byId.black_seadog.attack.desc, /最低为 0，不降低基础伤害/);
  assert.match(D.byId.black_seadog.charge.desc, /最低为 0，不降低基础伤害/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
