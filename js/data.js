/* 愤怒的小鸟英雄传 · 桌游网页版 — 规则数据
 * 卡面文字据用户提供的 7 张手写卡牌照片整理。
 * 视频只明确了基础流程和部分关键词，未口述的细节在 README 的“规则口径”中说明。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HeroesData = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const COLORS = {
    red: {
      name: "红",
      birdName: "怒鸟红",
      ink: "#b73328",
      bright: "#ee5a43",
      soft: "#ffe1d9",
      dark: "#6f1e19",
      bg: "linear-gradient(145deg, #ffe9df 0%, #ffd1c4 100%)",
      blurb: "正面压制与反击，越受伤越危险。"
    },
    yellow: {
      name: "黄",
      birdName: "飞镖黄",
      ink: "#9a6410",
      bright: "#f5ba24",
      soft: "#fff0bd",
      dark: "#5f3d08",
      bg: "linear-gradient(145deg, #fff5ca 0%, #ffe193 100%)",
      blurb: "多段攻击与连携，用节奏拖垮对手。"
    },
    white: {
      name: "白",
      birdName: "白公主",
      ink: "#4f6e69",
      bright: "#e8f2ec",
      soft: "#f1f7f1",
      dark: "#2f4a45",
      bg: "linear-gradient(145deg, #fbfff9 0%, #dcece5 100%)",
      blurb: "治疗、净化与成长，让队伍越打越稳。"
    },
    black: {
      name: "黑",
      birdName: "炸弹黑",
      ink: "#34383d",
      bright: "#50565d",
      soft: "#dfe3e5",
      dark: "#17191c",
      bg: "linear-gradient(145deg, #edf0ef 0%, #c7cdce 100%)",
      blurb: "群体伤害与减益，把战场搅个天翻地覆。"
    },
    blue: {
      name: "蓝",
      birdName: "蓝弟弟",
      ink: "#236b9b",
      bright: "#3d9ed6",
      soft: "#d9f1ff",
      dark: "#123d5c",
      bg: "linear-gradient(145deg, #e5f6ff 0%, #b9e4fb 100%)",
      blurb: "闪避、干扰与控制，专治各种不服。"
    }
  };

  const BIRDS = [
    {
      id: "red",
      color: "red",
      name: "怒鸟红",
      title: "烈焰突击手",
      hp: 12,
      rating: { 攻击: 5, 防御: 4, 辅助: 2 },
      motto: "越挨打，越要冲在最前面。",
      ultimate: {
        name: "英雄突击",
        desc: "对单个敌人造成 1×8/0 伤害（可以直接击倒 8 血的飞镖黄）。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [8, 0] }]
      }
    },
    {
      id: "yellow",
      color: "yellow",
      name: "飞镖黄",
      title: "闪电连击手",
      hp: 8,
      rating: { 攻击: 4, 防御: 2, 辅助: 4 },
      motto: "天下武功，唯快不破。",
      ultimate: {
        name: "迅雷打击",
        desc: "己方全体存活的小鸟依次各进行一次普通攻击（不触发复制、不消耗行动）；每只友方分开选择自己的目标，其他友方的选择互不影响；若该友方的普攻是多段攻击，则按它的段数分别为其选择目标。",
        targetSteps: ["enemy"],
        execute: [{ type: "allAlliesAttack", target: "t0" }]
      }
    },
    {
      id: "white",
      color: "white",
      name: "白公主",
      title: "生命守护者",
      hp: 11,
      rating: { 攻击: 2, 防御: 4, 辅助: 5 },
      motto: "只要还能站起来，就还有解药。",
      ultimate: {
        name: "白公主的解药",
        desc: "己方全体净化，并各回复 2 点生命。",
        targetSteps: ["none"],
        execute: [
          { type: "cleanse", target: "allAllies" },
          { type: "heal", target: "allAllies", profile: [2, 0] }
        ]
      }
    },
    {
      id: "black",
      color: "black",
      name: "炸弹黑",
      title: "爆破专家",
      hp: 10,
      rating: { 攻击: 5, 防御: 3, 辅助: 2 },
      motto: "倒计时结束之前，先别眨眼。",
      ultimate: {
        name: "爆炸",
        desc: "对敌方全体（所有鸟与旗帜）各造成 1 次 2/3 伤害。",
        targetSteps: ["none"],
        execute: [{ type: "attack", target: "allEnemies", hits: 1, profile: [2, 3] }]
      }
    },
    {
      id: "blue",
      color: "blue",
      name: "蓝弟弟",
      title: "捣蛋三兄弟",
      hp: 9,
      rating: { 攻击: 3, 防御: 3, 辅助: 4 },
      motto: "一只不够，那就三只一起上。",
      ultimate: {
        name: "蛋蛋惊喜",
        desc: "依次选择 3 个不同敌方目标（不足 3 个时选现有目标）：第 1 个目标受到 3/0 伤害，第 2 个目标眩晕 1 回合，第 3 个目标被驱散增益。",
        targetSteps: ["enemy", "enemyDistinct", "enemyDistinct"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 0] },
          { type: "status", target: "t1", status: { type: "stun" }, turns: 1 },
          { type: "dispel", target: "t2" }
        ]
      }
    }
  ];

  const CLASSES = [
    /* ───────────────────────────── 红 · 怒鸟红 ───────────────────────────── */
    {
      id: "red_stone",
      color: "red",
      birdId: "red",
      name: "石头卫兵",
      role: "减益追击 / 眩晕",
      raw:
        "石头卫兵·红\n凶猛突袭：2×1/0，目标有减益则→1/3\n蓄力：2×1/2 → 2/0，1/2附加眩晕(1)\n先祖保佑：目标受击时使攻击者攻↓1/3(3)\n怒：释放[先祖保佑]目标为2且拥有1/0反伤",
      attack: {
        name: "凶猛突袭",
        desc: "依次选择 2 个不同敌方目标，各造成 1×1/0；若该目标原本带有减益，则那一次攻击改为 1/3。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 2, profile: [1, 0], profileIfDebuffed: [1, 3] }]
      },
      charge: {
        name: "凶猛突袭·蓄力",
        desc: "依次选择 2 个不同敌方目标，各造成 1×1/2；若该目标原本带有减益，则那次攻击改为 1×2/0，并有 1/2 概率对其追加眩晕(1)。",
        targetSteps: ["enemy"],
        execute: [
          {
            type: "attack",
            target: "t0",
            hits: 2,
            profile: [1, 2],
            profileIfDebuffed: [2, 0],
            debuffStunChance: 3
          }
        ]
      },
      skill: {
        name: "先祖保佑",
        desc: "选择一个友方，使其获得「先祖保佑」3 回合：其每次受击时使攻击者攻↓1/3，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "ward", pct: 1 / 3, turns: 3 }, turns: 3 }]
      },
      rage: {
        name: "先祖保佑·怒",
        desc: "选择 2 个友方，各获得「先祖保佑」3 回合，并拥有反伤 1/0（3 回合）。",
        targetSteps: ["ally", "allyDistinct"],
        execute: [
          { type: "status", target: "t0", status: { type: "ward", pct: 1 / 3, turns: 3 }, turns: 3 },
          { type: "status", target: "t0", status: { type: "reflect", hits: 1, profile: [1, 0] }, turns: 3 },
          { type: "status", target: "t1", status: { type: "ward", pct: 1 / 3, turns: 3 }, turns: 3 },
          { type: "status", target: "t1", status: { type: "reflect", hits: 1, profile: [1, 0] }, turns: 3 }
        ]
      }
    },
    {
      id: "red_paladin",
      color: "red",
      birdId: "red",
      name: "圣骑士",
      role: "承担伤害 / 保护",
      raw:
        "圣骑士·红\n神圣一击：1×2/0，己❤最低+0/3\n蓄力：1×3/0，+2/0\n献身：单体免伤1/3且由(红)来承担\n怒：[献身]全体并回复自身1/2已损❤",
      attack: {
        name: "神圣一击",
        desc: "1×2/0，并为当前生命最低的友方回复 0/3。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 0] },
          { type: "heal", target: "lowestAlly", profile: [0, 3] }
        ]
      },
      charge: {
        name: "神圣一击·蓄力",
        desc: "1×3/0，并为当前生命最低的友方回复 2 点生命。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 0] },
          { type: "heal", target: "lowestAlly", profile: [2, 0] }
        ]
      },
      skill: {
        name: "献身",
        desc: "选择一个友方；其获得免伤 1/3，受到的攻击伤害由圣骑士承担，持续 2 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "mitigation", pct: 1 / 3 }, turns: 2 },
          { type: "status", target: "t0", status: { type: "sacrifice" }, turns: 2 }
        ]
      },
      rage: {
        name: "献身·怒",
        desc: "己方全体获得免伤 1/3 与献身（由圣骑士承担伤害），圣骑士回复 1/2 已损生命。",
        targetSteps: ["none"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "mitigation", pct: 1 / 3 }, turns: 2 },
          { type: "status", target: "allAllies", status: { type: "sacrifice" }, turns: 2 },
          { type: "special", name: "healHalfMissingSelf" }
        ]
      }
    },
    {
      id: "red_samurai",
      color: "red",
      birdId: "red",
      name: "武士",
      role: "多段爆发 / 群体减伤",
      raw:
        "武士·红\n神龙击：3×0/5\n蓄力：主目标额外2/1\n防御队行：主免伤2/3，其余免伤1/3(1)\n怒：释放[防御队行]，其余免伤提升至1/2且[1]",
      attack: {
        name: "神龙击",
        desc: "依次选择 3 个不同敌方目标，各进行一次 0/5 攻击。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 3, profile: [0, 5] }]
      },
      charge: {
        name: "神龙击·蓄力",
        desc: "依次选择 3 个不同敌方目标，各进行一次 0/5 攻击；再对第 1 个（主）目标额外追加 1 次 2/1。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [0, 5] },
          { type: "attack", target: "t0", hits: 1, profile: [2, 1] }
        ]
      },
      skill: {
        name: "防御队行",
        desc: "选择 1 个主目标；主目标免伤 2/3，其余友方免伤 1/3，持续 1 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "mitigation", pct: 2 / 3 }, turns: 1 },
          { type: "status", target: "allOtherAllies", status: { type: "mitigation", pct: 1 / 3 }, turns: 1 }
        ]
      },
      rage: {
        name: "防御队行·怒",
        desc: "释放防御队行：主目标免伤 2/3，其余友方免伤 1/2，均持续 2 回合；其余友方的免伤不可驱散。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "mitigation", pct: 0.66666666666667 }, turns: 2 },
          { type: "status", target: "allOtherAllies", status: { type: "mitigation", pct: 1 / 2 }, turns: 2, undispellable: true }
        ]
      }
    },
    {
      id: "red_guardian",
      color: "red",
      birdId: "red",
      name: "守卫者",
      role: "削弱攻击 / 团队减伤",
      raw:
        "守卫者·红\n制服：1×1/4，攻↓1/6(2)\n蓄力：1×2/2，攻↓1/3(3)\n坚毅之气：全体免伤1/6(4)\n怒：3×0/5，攻↓1/3(1)",
      attack: {
        name: "制服",
        desc: "1×1/4，并使目标攻↓1/6，持续 2 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 4] },
          { type: "status", target: "t0", status: { type: "atkDown", pct: 1 / 6 }, turns: 2 }
        ]
      },
      charge: {
        name: "制服·蓄力",
        desc: "1×3/0，并使目标攻↓1/3，持续 3 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 0] },
          { type: "status", target: "t0", status: { type: "atkDown", pct: 1 / 3 }, turns: 3 }
        ]
      },
      skill: {
        name: "坚毅之气",
        desc: "己方全体获得免伤 1/6，持续 4 回合。",
        targetSteps: ["none"],
        execute: [{ type: "status", target: "allAllies", status: { type: "mitigation", pct: 1 / 6 }, turns: 4 }]
      },
      rage: {
        name: "坚毅之气·怒",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/2；每个目标各获得攻↓1/3，持续 1 回合。己方全体获得免伤 1/6，持续 4 回合（不可驱散）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [1, 2] },
          { type: "status", target: "attackTargets", status: { type: "atkDown", pct: 1 / 3 }, turns: 1 },
          { type: "status", target: "allAllies", status: { type: "mitigation", pct: 1 / 6 }, turns: 4, undispellable: true }
        ]
      }
    },
    {
      id: "red_avenger",
      color: "red",
      birdId: "red",
      name: "复仇者",
      role: "残血爆发 / 嘲讽",
      raw:
        "复仇者·红\n报仇：1×1/4，每损失1❤↑0/1\n蓄力：1×2/3，每损失1❤↑0/2\n量你不敢：目标嘲讽敌方全队(1)并免伤1/3(2)\n怒：[量你不敢]且[1]，目标获得反击(1)",
      attack: {
        name: "报仇",
        desc: "1×1/4；每损失 1 点生命，额外 +0/1。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [1, 4], perMissingHpBonus: 1 }]
      },
      charge: {
        name: "报仇·蓄力",
        desc: "1×2/5；每损失 1 点生命，额外 +0/2。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [2, 5], perMissingHpBonus: 2 }]
      },
      skill: {
        name: "量你不敢",
        desc: "选择一个友方；其嘲讽敌方全体 1 回合，并获得免伤 1/3，持续 2 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 1 },
          { type: "status", target: "t0", status: { type: "mitigation", pct: 1 / 3 }, turns: 2 }
        ]
      },
      rage: {
        name: "量你不敢·怒",
        desc: "选择一个友方；其嘲讽敌方全体并免伤 1/3，二者均持续 2 回合且不可驱散；随后获得反击（普通攻击），持续 1 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 2, undispellable: true },
          { type: "status", target: "t0", status: { type: "mitigation", pct: 1 / 3 }, turns: 2, undispellable: true },
          { type: "status", target: "t0", status: { type: "counter", mode: "basic" }, turns: 1 }
        ]
      }
    },
    {
      id: "red_knight",
      color: "red",
      birdId: "red",
      name: "骑士",
      role: "嘲讽 / 反击核心",
      raw:
        "骑士·红\n剑击：1×1/5，嘲讽(1)\n蓄力：1×2/4，嘲讽(3)\n防卫：单体免伤1/2(3)\n怒：3×1/0，嘲讽(1)，自身[防卫]",
      attack: {
        name: "剑击",
        desc: "1×1/5，并使目标嘲讽 1 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 5] },
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 1 }
        ]
      },
      charge: {
        name: "剑击·蓄力",
        desc: "1×3/1，并使目标嘲讽 3 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 1] },
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 3 }
        ]
      },
      skill: {
        name: "防卫",
        desc: "选择一个友方；其获得免伤 1/2，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "mitigation", pct: 1 / 2 }, turns: 3 }]
      },
      rage: {
        name: "剑击·怒",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/2，并使这些目标各嘲讽 1 回合；自身获得防卫（免伤 1/2，3 回合）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [1, 2] },
          { type: "status", target: "attackTargets", status: { type: "taunt" }, turns: 1 },
          { type: "status", target: "self", status: { type: "mitigation", pct: 1 / 2 }, turns: 3 }
        ]
      }
    },

    /* ───────────────────────────── 黄 · 飞镖黄 ───────────────────────────── */
    {
      id: "yellow_thunder",
      color: "yellow",
      birdId: "yellow",
      name: "闪电鸟",
      role: "驱散 / 连携攻击",
      raw:
        "闪电鸟·黄\n能量耗尽：3×0/5，攻击前1/2驱散\n蓄力：3×1/3，攻击前驱散\n快如闪电：目标执行一次攻击行动\n怒：目标执行2次攻击行动，攻击前驱散",
      attack: {
        name: "能量耗尽",
        desc: "依次选择 3 个不同敌方目标：对每个目标先各有 1/2 概率驱散其增益，再各造成 1×0/5。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "attackTargets", chance: 3 },
          { type: "attack", target: "t0", hits: 3, profile: [0, 5] }
        ]
      },
      charge: {
        name: "能量耗尽·蓄力",
        desc: "依次选择 3 个不同敌方目标：先驱散每个目标的增益，再各造成 1×1/3。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "attackTargets" },
          { type: "attack", target: "t0", hits: 3, profile: [1, 3] }
        ]
      },
      skill: {
        name: "快如闪电",
        desc: "选择一个友方，再按其普通攻击的段数依次选择不同敌人；该友方立即执行一次普通攻击（每段各对一个目标）。",
        targetSteps: ["ally", "enemy"],
        execute: [{ type: "allyAttack", ally: "t0", target: "t1", factor: 1 }]
      },
      rage: {
        name: "快如闪电·怒",
        desc: "选择一个友方，再为两次攻击分别提前选好目标（每次按该友方攻击段数选择不同敌人）；该友方立即执行两次普通攻击，每次攻击前驱散该次所有目标的增益。",
        targetSteps: ["ally", "enemy", "enemy"],
        execute: [
          { type: "allyAttack", ally: "t0", target: "autoGroup", factor: 1, preDispel: true },
          { type: "allyAttack", ally: "t0", target: "autoGroup", factor: 1, preDispel: true }
        ]
      }
    },
    {
      id: "yellow_mage",
      color: "yellow",
      birdId: "yellow",
      name: "法师",
      role: "反伤护盾 / 眩晕",
      raw:
        "法师·黄\n雷电召唤：3×1/2\n蓄力：3×1/5，1/6眩晕(1)\n震荡之盾：目标获得反伤2/0(3)\n怒：[震荡之盾]目标为2，且反伤改为3×1/2",
      attack: {
        name: "雷电召唤",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/2。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 3, profile: [1, 2] }]
      },
      charge: {
        name: "雷电召唤·蓄力",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/5；每个目标分别有 1/6 概率眩晕(1)。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [1, 5] },
          { type: "status", target: "attackTargets", status: { type: "stun" }, turns: 1, chance: 1 }
        ]
      },
      skill: {
        name: "震荡之盾",
        desc: "选择一个友方；其获得反伤 2/0，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "reflect", hits: 1, profile: [2, 0] }, turns: 3 }]
      },
      rage: {
        name: "震荡之盾·怒",
        desc: "选择 2 个友方；各获得反伤 3×1/2，持续 3 回合。",
        targetSteps: ["ally", "allyDistinct"],
        execute: [
          { type: "status", target: "t0", status: { type: "reflect", hits: 3, profile: [1, 2] }, turns: 3 },
          { type: "status", target: "t1", status: { type: "reflect", hits: 3, profile: [1, 2] }, turns: 3 }
        ]
      }
    },
    {
      id: "yellow_illusionist",
      color: "yellow",
      birdId: "yellow",
      name: "幻术大师",
      role: "伤害传递 / 复制普攻",
      raw:
        "幻术大师·黄\n跳跃的火花：1×2/4，目标受到伤害会传递1/3至全体(3)\n蓄力：先附加状态，后1×3/3\n镜子影像：目标的普通攻击会被复制(伤害减半)(3)\n怒：目标获得[镜子影像]并立即进行1次攻击，本次伤害不减半",
      attack: {
        name: "跳跃的火花",
        desc: "1×2/4；使目标获得火花 3 回合：其受到伤害时，将 1/6 伤害传递给它所在阵营的全体其他目标。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 4] },
          { type: "status", target: "t0", status: { type: "spread", fraction: 0.16666666667 }, turns: 3 }
        ]
      },
      charge: {
        name: "跳跃的火花·蓄力",
        desc: "先使目标获得火花(3)，再造成 1×3/3。",
        targetSteps: ["enemy"],
        execute: [
          { type: "status", target: "t0", status: { type: "spread", fraction: 1 / 3 }, turns: 3 },
          { type: "attack", target: "t0", hits: 1, profile: [3, 3] }
        ]
      },
      skill: {
        name: "镜子影像",
        desc: "选择一个友方；其普通攻击会被复制一次（复制伤害减半），持续 3 回合。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "mirror", factor: 1 / 2 }, turns: 3 }]
      },
      rage: {
        name: "镜子影像·怒",
        desc: "选择 1 个友方，再按其攻击段数提前选择不同敌人；该友方获得镜子影像(3)，并立即对这些敌人各进行一次普通攻击，本次伤害不减半。",
        targetSteps: ["ally", "enemy"],
        execute: [
          { type: "status", target: "t0", status: { type: "mirror", factor: 1 / 2 }, turns: 3 },
          { type: "allyAttack", ally: "t0", target: "t1", factor: 1, skipMirrorTrigger: true }
        ]
      }
    },
    {
      id: "yellow_raptor",
      color: "yellow",
      birdId: "yellow",
      name: "雷鸟",
      role: "易伤 / 全体反伤",
      raw:
        "雷鸟·黄\n霹雳：3×1/0，易伤1/6(3)\n蓄力：3×2/0，易伤1/6[3]\n雷神之怒：全体反伤0/4(3)\n怒：[雷神之怒]额外附加1×1/0，易伤1/6(1)",
      attack: {
        name: "霹雳",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/0；每个目标各获得易伤 1/6，持续 3 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [1, 0] },
          { type: "status", target: "attackTargets", status: { type: "vuln", pct: 1 / 6 }, turns: 3 }
        ]
      },
      charge: {
        name: "霹雳·蓄力",
        desc: "依次选择 3 个不同敌方目标，各造成 1×2/0；每个目标各获得易伤 1/6，持续 3 回合且不可驱散。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [2, 0] },
          { type: "status", target: "attackTargets", status: { type: "vuln", pct: 1 / 6 }, turns: 3, undispellable: true }
        ]
      },
      skill: {
        name: "雷神之怒",
        desc: "己方全体获得反伤 1×0/4，持续 3 回合。",
        targetSteps: ["none"],
        execute: [{ type: "status", target: "allAllies", status: { type: "reflect", hits: 1, profile: [0, 4] }, turns: 3 }]
      },
      rage: {
        name: "雷神之怒·怒",
        desc: "己方全体获得反伤 1×0/4，持续 3 回合。带有此反伤的单位受到攻击并触发反伤后，对攻击者追加 1×1/0 伤害，并使其获得易伤 1/6，持续 1 回合。",
        targetSteps: ["none"],
        execute: [
          {
            type: "status",
            target: "allAllies",
            status: {
              type: "reflect",
              hits: 1,
              profile: [0, 4],
              afterReflect: { hits: 1, profile: [1, 0], status: { type: "vuln", pct: 1 / 6 }, turns: 1 }
            },
            turns: 3
          }
        ]
      }
    },
    {
      id: "yellow_rain",
      color: "yellow",
      birdId: "yellow",
      name: "报雨鸟",
      role: "持续伤害 / 范围治疗",
      raw:
        "报雨鸟·黄\n酸雨：3×0/3，-0/4(3)\n蓄力：3×1/0，-0/4[3]\n疗伤雨：净化主目标，全体+1/0\n怒：己全+1/2，敌全-1/2",
      attack: {
        name: "酸雨",
        desc: "依次选择 3 个不同敌方目标，各造成 1×0/3；每个目标各获得持续伤害 -0/4，持续 3 回合（目标每个己方回合开始时受到 0/4 伤害）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [0, 3] },
          { type: "status", target: "attackTargets", status: { type: "dot", hits: 1, profile: [0, 4] }, turns: 3 }
        ]
      },
      charge: {
        name: "酸雨·蓄力",
        desc: "依次选择 3 个不同敌方目标，各造成 1×1/0；每个目标各获得持续伤害 -0/4，持续 3 回合且不可驱散（目标每个己方回合开始时受到 0/4 伤害）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [1, 0] },
          { type: "status", target: "attackTargets", status: { type: "dot", hits: 1, profile: [0, 4] }, turns: 3, undispellable: true }
        ]
      },
      skill: {
        name: "疗伤雨",
        desc: "净化一个友方，然后己方全体回复 1 点生命。",
        targetSteps: ["ally"],
        execute: [
          { type: "cleanse", target: "t0" },
          { type: "heal", target: "allAllies", profile: [1, 0] }
        ]
      },
      rage: {
        name: "疗伤雨·怒",
        desc: "己方全体回复 1/2；对敌方全体（含旗帜）造成 1/2 伤害。",
        targetSteps: ["none"],
        execute: [
          { type: "heal", target: "allAllies", profile: [1, 2] },
          { type: "attack", target: "allEnemies", hits: 1, profile: [1, 2] }
        ]
      }
    },
    {
      id: "yellow_wizard",
      color: "yellow",
      birdId: "yellow",
      name: "巫师",
      role: "连锁闪电 / 怒气引擎",
      raw:
        "巫师·黄\n连环闪电：1×2/0，伤害会跳转2次，每次减半\n蓄力：1×4/0 → 2/4 → 1/2\n补充能量：目标每命中一个目标+1怒气且攻击1/6眩晕(1)\n怒：释放[蓄力连环闪电]，攻击1/6眩晕",
      attack: {
        name: "连环闪电",
        desc: "1×2/0；伤害依次跳转 2 次，后续弹跳伤害减半（2/0 → 1/0 → 0/3）。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [2, 0], chainProfiles: [[1, 0], [0, 3]] }]
      },
      charge: {
        name: "连环闪电·蓄力",
        desc: "1×4/0；伤害依次跳转 2 次，后续为 2/4 → 1/2。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [4, 0], chainProfiles: [[2, 4], [1, 2]] }]
      },
      skill: {
        name: "补充能量",
        desc: "选择一个友方；其 2 回合内每次命中敌人都会为队伍 +1 怒气，且攻击有 1/6 概率使目标眩晕(1)。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "energize" }, turns: 2 }]
      },
      rage: {
        name: "连环闪电·怒",
        desc: "释放蓄力连环闪电（4/0 → 2/4 → 1/2）；三个受击目标分别独立判定眩晕(1)，概率按伤害顺序递减：主目标 1/2、第二个 1/3、第三个 1/6。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [4, 0], chainProfiles: [[2, 4], [1, 2]], chainStunChances: [3, 2, 1] }
        ]
      }
    },

    /* ───────────────────────────── 白 · 白公主 ───────────────────────────── */
    {
      id: "white_druid",
      color: "white",
      birdId: "white",
      name: "德鲁伊",
      role: "持续伤害 / 群体治疗",
      raw:
        "德鲁伊·白\n荆棘术：1×0/4，-1/0(3)\n蓄力：持有-1/0(3)时无法普通攻击\n愈合术：主目标+1/2，其余+0/4\n怒：[愈合术]且己全每损失2❤，回1❤",
      attack: {
        name: "荆棘术",
        desc: "1×0/4，并使目标获得持续伤害 -1/0，持续 3 回合（目标每个己方回合开始时受到 1 点伤害）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [0, 4] },
          { type: "status", target: "t0", status: { type: "dot", hits: 1, profile: [1, 0] }, turns: 3 }
        ]
      },
      charge: {
        name: "荆棘术·蓄力",
        desc: "1×0/4，并使目标获得持续伤害 -1/0，持续 3 回合；目标每个己方回合开始时受到 1 点持续伤害，且持有此持续伤害期间无法进行普通攻击。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [0, 4] },
          { type: "status", target: "t0", status: { type: "dot", hits: 1, profile: [1, 0], blockBasic: true }, turns: 3 }
        ]
      },
      skill: {
        name: "愈合术",
        desc: "选择一个主目标，其回复 1/2；其余友方各回复 0/4。",
        targetSteps: ["ally"],
        execute: [
          { type: "heal", target: "t0", profile: [1, 2] },
          { type: "heal", target: "allOtherAllies", profile: [0, 4] }
        ]
      },
      rage: {
        name: "愈合术·怒",
        desc: "释放愈合术；随后己方全体每损失 2 点生命回复 1 点（向下取整）。",
        targetSteps: ["ally"],
        execute: [
          { type: "heal", target: "t0", profile: [1, 2] },
          { type: "heal", target: "allOtherAllies", profile: [0, 4] },
          { type: "special", name: "healMissingPerTwo" }
        ]
      }
    },
    {
      id: "white_priest",
      color: "white",
      birdId: "white",
      name: "牧师",
      role: "治疗攻击 / 受伤回复",
      raw:
        "牧师·白\n治愈一击：1×1/3，己全+0/2\n蓄力：1×2/0，己全+1/0\n治愈之盾：己全中任意目标扣血，其余回1/6失血量(3)\n怒：[治愈之盾]目标造成伤害也可回血且[2]",
      attack: {
        name: "治愈一击",
        desc: "1×1/3，然后己方全体各回复 0/2。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 3] },
          { type: "heal", target: "allAllies", profile: [0, 2] }
        ]
      },
      charge: {
        name: "治愈一击·蓄力",
        desc: "1×2/0，然后己方全体各回复 1 点生命。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 0] },
          { type: "heal", target: "allAllies", profile: [1, 0] }
        ]
      },
      skill: {
        name: "治愈之盾",
        desc: "己方全体获得 3 回合的治愈之盾：持有者受到攻击伤害时，其他持有治愈之盾的友方各自投骰判定，回复失血量的 1/6（按骰子公式，不向上取整）；没有治愈之盾的友方不参与，未持有者的受伤也不会触发。",
        targetSteps: ["none"],
        execute: [{ type: "status", target: "allAllies", status: { type: "martyr" }, turns: 3 }]
      },
      rage: {
        name: "治愈之盾·怒",
        desc: "己方全体获得持续 2 回合且不可驱散的治愈之盾与治愈光环：持有治愈之盾的友方受到攻击伤害时，其他持有者各自投骰判定回复失血量 1/6；任意友方造成伤害时，己方全体各投骰判定回复伤害 1/6。两者均按骰子公式，不向上取整；治愈之盾只让持盾者参与，治愈光环治疗己方全体。",
        targetSteps: ["none"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "martyr" }, turns: 2, undispellable: true },
          { type: "status", target: "allAllies", status: { type: "damageAura" }, turns: 2, undispellable: true }
        ]
      }
    },
    {
      id: "white_witch",
      color: "white",
      birdId: "white",
      name: "女巫",
      role: "吸血 / 全面成长",
      raw:
        "女巫·白\n不详之击：1×1/4，吸血0/2(3)\n蓄力：1×2/0，吸血1/0(3)\n巨大增长：目标攻↑1/6，❤上限↑1/6，❤↑1/6(3)\n怒：[巨大增长]效果翻倍，且目标立即对敌3吸血1/0",
      attack: {
        name: "不详之击",
        desc: "1×1/4，并使目标获得吸血 -0/2，持续 3 回合：目标每个己方回合开始时受到 0/2 持续伤害，同时女巫回复等量实际伤害的生命。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 4] },
          { type: "status", target: "t0", status: { type: "leech", hits: 1, profile: [0, 2] }, turns: 3 }
        ]
      },
      charge: {
        name: "不详之击·蓄力",
        desc: "2×1/0，并使目标获得吸血 -0/4（2 次），持续 3 回合：目标每个己方回合开始时受到 2 次 0/4 持续伤害，同时女巫回复等量实际伤害的生命。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 2, profile: [1, 0] },
          { type: "status", target: "t0", status: { type: "leech", hits: 2, profile: [0, 4] }, turns: 3 }
        ]
      },
      skill: {
        name: "巨大增长",
        desc: "选择己方一名小鸟（不能选择旗帜）；其获得攻↑1/6，生命上限按基础生命的 1/6 换算骰子后掷骰提高，并立即回复当前生命值的 1/6（同样掷骰判定）；攻↑与生命上限提升持续 3 回合。",
        targetSteps: ["ally"],
        noFlagTarget: true,
        execute: [
          { type: "status", target: "t0", status: { type: "atkUp", pct: 1 / 6 }, turns: 3 },
          { type: "status", target: "t0", status: { type: "maxHpBoost", pct: 1 / 6 }, turns: 3 },
          { type: "heal", target: "t0", currentHpPct: 1 / 6, label: "巨大增长·回血" }
        ]
      },
      rage: {
        name: "巨大增长·怒",
        desc: "选择己方一名小鸟（不能选择旗帜），再选择至多 3 个不同敌方目标；巨大增长效果翻倍（攻↑1/3，生命上限按基础生命的 1/3 换算骰子后掷骰提高，并回复当前生命值的 1/3，同样掷骰判定）；随后由该友方对选中的敌方目标各附加「吸血 -1/0」，持续 2 回合（每个目标己方回合开始时受 1 点持续伤害，同时施加减益的该友方回复等量实际伤害的生命）。",
        targetSteps: ["ally", "enemy", "enemyDistinct", "enemyDistinct"],
        noFlagTarget: true,
        execute: [
          { type: "status", target: "t0", status: { type: "atkUp", pct: 1 / 3 }, turns: 3 },
          { type: "status", target: "t0", status: { type: "maxHpBoost", pct: 1 / 3 }, turns: 3 },
          { type: "heal", target: "t0", currentHpPct: 1 / 3, label: "巨大增长·回血" },
          { type: "special", name: "growthRageLeech", status: { type: "leech", hits: 1, profile: [1, 0] }, turns: 2 }
        ]
      }
    },
    {
      id: "white_lady",
      color: "white",
      birdId: "white",
      name: "贵妇",
      role: "嘲讽法令 / 净化大治疗",
      raw:
        "贵妇·白\n皇家法令：1×1/3 使己❤最多者嘲讽敌方全体(1)\n蓄力：1×2/0，嘲讽[1]\n皇家援助：单体净化并+2/0\n怒：[皇家援助]额外+6/0",
      attack: {
        name: "皇家法令",
        desc: "1×1/3，然后使当前生命最高的友方嘲讽敌方全体 1 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 3] },
          { type: "status", target: "highestAlly", status: { type: "taunt" }, turns: 1 }
        ]
      },
      charge: {
        name: "皇家法令·蓄力",
        desc: "1×2/4，然后使当前生命最高的友方回复 1 点生命并嘲讽敌方全体 1 回合，且该嘲讽不可驱散。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 4] },
          { type: "heal", target: "highestAlly", profile: [1, 0] },
          { type: "status", target: "highestAlly", status: { type: "taunt" }, turns: 1, undispellable: true }
        ]
      },
      skill: {
        name: "皇家援助",
        desc: "净化一个友方并回复 2 点生命。",
        targetSteps: ["ally"],
        execute: [
          { type: "cleanse", target: "t0" },
          { type: "heal", target: "t0", profile: [2, 0] }
        ]
      },
      rage: {
        name: "皇家援助·怒",
        desc: "净化一个友方并回复 8 点生命。",
        targetSteps: ["ally"],
        execute: [
          { type: "cleanse", target: "t0" },
          { type: "heal", target: "t0", profile: [8, 0] }
        ]
      }
    },
    {
      id: "white_poet",
      color: "white",
      birdId: "white",
      name: "诗人",
      role: "眩晕 / 持续回复",
      raw:
        "诗人·白\n重金属：1×2/0，1/6眩晕(1)\n蓄力：1×3/0，2/3眩晕(1)\n抚慰之歌：己全+0/3，且+0/2(3)\n怒：[抚慰之歌]且持续回血期间免疫减益且[3]",
      attack: {
        name: "重金属",
        desc: "1×2/0，并有 1/6 概率使目标眩晕(1)。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 0] },
          { type: "status", target: "t0", status: { type: "stun" }, turns: 1, chance: 1 }
        ]
      },
      charge: {
        name: "重金属·蓄力",
        desc: "1×3/0，并有 2/3 概率使目标眩晕(1)。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 0] },
          { type: "status", target: "t0", status: { type: "stun" }, turns: 1, chance: 4 }
        ]
      },
      skill: {
        name: "抚慰之歌",
        desc: "己方全体回复 0/3，并获得持续回复 0/2，持续 3 回合。",
        targetSteps: ["none"],
        execute: [
          { type: "heal", target: "allAllies", profile: [0, 3] },
          { type: "status", target: "allAllies", status: { type: "regen", hits: 1, profile: [0, 2] }, turns: 3 }
        ]
      },
      rage: {
        name: "抚慰之歌·怒",
        desc: "释放抚慰之歌；净化己方全体，并使己方全体获得的持续回复与免疫减益均持续 3 回合，且不可驱散。",
        targetSteps: ["none"],
        execute: [
          { type: "cleanse", target: "allAllies" },
          { type: "heal", target: "allAllies", profile: [0, 3] },
          { type: "status", target: "allAllies", status: { type: "regen", hits: 1, profile: [0, 2] }, turns: 3, undispellable: true },
          { type: "status", target: "allAllies", status: { type: "debuffImmune" }, turns: 3, undispellable: true }
        ]
      }
    },
    {
      id: "white_oracle",
      color: "white",
      birdId: "white",
      name: "祭司",
      role: "受击祝福 / 治疗链接",
      raw:
        "祭司·白\n天使的触摸：2×1/0，主目标受击，攻击者+1/0(3)\n蓄力：状态会附加在两个目标上且在攻击前附加\n精灵锁链：连接目标，所有连接的目标会分享回血(3)\n怒：连接己全并+0/2",
      attack: {
        name: "天使的触摸",
        desc: "依次选择 2 个不同敌方目标，各造成 1×1/0；这些目标各获得标记 3 回合：其每次受击时，攻击者回复 0/4 点生命。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 2, profile: [1, 0] },
          { type: "status", target: "attackTargets", status: { type: "hitHeal", hits: 1, profile: [0, 4] }, turns: 3 }
        ]
      },
      charge: {
        name: "天使的触摸·蓄力",
        desc: "选择 2 个不同敌人；先分别附加受击治疗标记(3)，再各对其造成 1×1/0。",
        targetSteps: ["enemy", "enemyDistinct"],
        execute: [
          { type: "status", target: "t0", status: { type: "hitHeal", hits: 1, profile: [1, 0] }, turns: 3 },
          { type: "status", target: "t1", status: { type: "hitHeal", hits: 1, profile: [1, 0] }, turns: 3 },
          { type: "attack", target: "t0", hits: 2, profile: [1, 0] }
        ]
      },
      skill: {
        name: "精灵锁链",
        desc: "选择另一个友方；祭司与其连接 3 回合：任意一方被治疗时，另一方也回复等量生命。",
        targetSteps: ["allyOther"],
        execute: [{ type: "link", a: "self", b: "t0", turns: 3 }]
      },
      rage: {
        name: "精灵锁链·怒",
        desc: "连接己方全体 3 回合，然后己方全体各回复 0/2。",
        targetSteps: ["none"],
        execute: [
          { type: "linkAll", turns: 3 },
          { type: "heal", target: "allAllies", profile: [0, 2] }
        ]
      }
    },

    /* ───────────────────────────── 黑 · 炸弹黑 ───────────────────────────── */
    {
      id: "black_captain",
      color: "black",
      birdId: "black",
      name: "队长",
      role: "驱散袭击 / 攻击指挥",
      raw:
        "队长·黑\n袭击：驱散，1×1/4\n蓄力：驱散，3×1/0\n鼓动：目标-1/0，攻↑2/3(3)\n怒：目标[鼓动]攻↑改为1，且立即执行一次攻击",
      attack: {
        name: "袭击",
        desc: "攻击前驱散目标增益，再造成 1×1/4。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "t0" },
          { type: "attack", target: "t0", hits: 1, profile: [1, 4] }
        ]
      },
      charge: {
        name: "袭击·蓄力",
        desc: "依次选择 3 个不同敌方目标：先驱散每个目标的增益，再各造成 1×1/0。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "attackTargets" },
          { type: "attack", target: "t0", hits: 3, profile: [1, 0] }
        ]
      },
      skill: {
        name: "鼓动",
        desc: "选择一个友方；令其失去 1 点生命（代价），并获得攻↑2/3，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "raw", target: "t0", amount: 1 },
          { type: "status", target: "t0", status: { type: "atkUp", pct: 2 / 3 }, turns: 3 }
        ]
      },
      rage: {
        name: "鼓动·怒",
        desc: "选择一个友方，再按其攻击段数提前选择不同敌人；友方失去 1 点生命，获得攻↑1（+100%）3 回合，然后立即对这些敌人各进行一次普通攻击。",
        targetSteps: ["ally", "enemy"],
        execute: [
          { type: "raw", target: "t0", amount: 1 },
          { type: "status", target: "t0", status: { type: "atkUp", pct: 1 }, turns: 3 },
          { type: "allyAttack", ally: "t0", target: "t1", factor: 1 }
        ]
      }
    },
    {
      id: "black_yeti",
      color: "black",
      birdId: "black",
      name: "寒霜野人",
      role: "冰冻控制 / 受击反制",
      raw:
        "寒霜野人·黑\n寒霜攻击：1×2/2，目标受控则3/3\n蓄力：1/2冰冻(1)，1×2/4，目标受控则4/0\n严寒障碍：己全受击1/6冰冻(1)攻击者(3)\n怒：释放[严寒障碍]并对敌全造成1/0，1/3冰冻",
      attack: {
        name: "寒霜攻击",
        desc: "1×2/2；若目标已受控（眩晕或冰冻），改为 1×3/3。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 2], profileIfControlled: [3, 3] }
        ]
      },
      charge: {
        name: "寒霜攻击·蓄力",
        desc: "攻击前有 1/2 概率冰冻目标(1)；造成 1×2/4，若目标已受控则改为 1×4/0。",
        targetSteps: ["enemy"],
        execute: [
          { type: "status", target: "t0", status: { type: "freeze" }, turns: 1, chance: 3 },
          { type: "attack", target: "t0", hits: 1, profile: [2, 4], profileIfControlled: [4, 0] }
        ]
      },
      skill: {
        name: "严寒障碍",
        desc: "己方全体获得 3 回合严寒障碍：受击时有 1/6 概率冰冻攻击者(1)。",
        targetSteps: ["none"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "frostThorns", chance: 1 }, turns: 3 }
        ]
      },
      rage: {
        name: "严寒障碍·怒",
        desc: "己方全体获得严寒障碍(3)；对敌方全体（含旗帜）造成 1 点伤害，每个敌方鸟各有 1/3 概率冰冻(1)。",
        targetSteps: ["none"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "frostThorns", chance: 1 }, turns: 3 },
          { type: "attack", target: "allEnemies", hits: 1, profile: [1, 0], postFreezeAllChance: 2 }
        ]
      }
    },
    {
      id: "black_pirate",
      color: "black",
      birdId: "black",
      name: "海盗",
      role: "单体重击 / 团队攻击号令",
      raw:
        "海盗·黑\n连击：1×2/4\n蓄力：1×5/4\n啊！：己全攻↑1/3(2)\n怒：[啊！]提升为攻↑1/2且自身立即攻击一次",
      attack: {
        name: "连击",
        desc: "1×2/4。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [2, 4] }]
      },
      charge: {
        name: "连击·蓄力",
        desc: "1×5/4。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [5, 4] }]
      },
      skill: {
        name: "啊！",
        desc: "己方全体获得攻↑1/3，持续 2 回合。",
        targetSteps: ["none"],
        execute: [{ type: "status", target: "allAllies", status: { type: "atkUp", pct: 1 / 3 }, turns: 2 }]
      },
      rage: {
        name: "啊！·怒",
        desc: "己方全体获得攻↑1/2，持续 2 回合；然后选择一个敌人，自身立即对其发动普通攻击。",
        targetSteps: ["enemy"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "atkUp", pct: 1 / 2 }, turns: 2 },
          { type: "allyAttack", ally: "self", target: "t0", factor: 1, skipMirrorTrigger: true }
        ]
      }
    },
    {
      id: "black_berserker",
      color: "black",
      birdId: "black",
      name: "狂暴者",
      role: "怒气增伤 / 范围自伤",
      raw:
        "狂暴者（黑）\n激怒：1×2/0，怒气每有4，↑0/1\n蓄力：怒气+4，1×2/0，怒气每有2，攻击↑0/1\n狂暴：自身-1/0，敌全-1/0\n怒：[狂暴]后进行1次蓄力攻击",
      attack: {
        name: "激怒",
        desc: "1×2/0；队伍每有 4 点怒气，额外 +0/1。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [2, 0], perRage: { every: 4, bonus: 1 } }]
      },
      charge: {
        name: "激怒·蓄力",
        desc: "先获得 4 点怒气，再造成 1×2/0；队伍每有 2 点怒气，额外 +0/1。",
        targetSteps: ["enemy"],
        execute: [
          { type: "gainRage", amount: 4 },
          { type: "attack", target: "t0", hits: 1, profile: [2, 0], perRage: { every: 2, bonus: 1 } }
        ]
      },
      skill: {
        name: "狂暴",
        desc: "自身失去 1 点生命，敌方全体（含旗帜）各受到 1 点伤害。",
        targetSteps: ["none"],
        execute: [
          { type: "raw", target: "self", amount: 1 },
          { type: "raw", target: "allEnemies", amount: 1 }
        ]
      },
      rage: {
        name: "狂暴·怒",
        desc: "自身受到 5 点伤害（至少保留 1 点生命），敌方全体（含旗帜）各受到 2 点伤害；然后选择一个敌人，自身立即以蓄力攻击的招式对其攻击（不消耗蓄力状态）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "raw", target: "self", amount: 5, minHp: 1 },
          { type: "raw", target: "allEnemies", amount: 2 },
          { type: "allyAttack", ally: "self", target: "t0", factor: 1, mode: "charge", skipMirrorTrigger: true }
        ]
      }
    },
    {
      id: "black_seadog",
      color: "black",
      birdId: "black",
      name: "海狗",
      role: "残血重炮 / 黑色追击",
      raw:
        "海狗·黑\n彻底粉碎：1×3/2，每损失1❤，↓0/1\n蓄力：1×7/2，每损失1❤，↓0/2\n结伙：目标攻击(黑)会追击(2)\n怒：[结伙]目标会追击[黑]且[2]",
      attack: {
        name: "彻底粉碎",
        desc: "1×3/2；每损失 1 点生命，攻击 -0/1（最低降至 0）。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [3, 2], perMissingHpBonus: -1 }]
      },
      charge: {
        name: "彻底粉碎·蓄力",
        desc: "1×7/2；每损失 1 点生命，攻击 -0/2（最低降至 0）。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [7, 2], perMissingHpBonus: -2 }]
      },
      skill: {
        name: "结伙",
        desc: "选择一个友方（增益）；其 2 回合内每次完成攻击后，施加结伙的炸弹黑会追击该次攻击的主目标一次普通攻击。不要求目标颜色，每次攻击只追击一次。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "pursuit" }, turns: 2 }]
      },
      rage: {
        name: "结伙·怒",
        desc: "己方全体获得结伙（增益），持续 2 回合且不可驱散：携带者每次完成攻击后，炸弹黑会追击该次攻击的主目标一次普通攻击。不要求目标颜色，每次攻击只追击一次。",
        targetSteps: ["none"],
        execute: [
          { type: "status", target: "allAllies", status: { type: "pursuit" }, turns: 2, undispellable: true }
        ]
      }
    },
    {
      id: "black_gunner",
      color: "black",
      birdId: "black",
      name: "炮手",
      role: "火力压制 / 反击",
      raw:
        "炮手·黑\n火力掩护：3×0/4，攻↓1/6(1)\n蓄力：敌方攻↓期间攻击会受到1/0，攻↓1/6(1)，本次效果持续一轮\n反击：目标受击会反击(3)\n怒：己方全体[反击]；注目标会以蓄力攻击反击(2)",
      attack: {
        name: "火力掩护",
        desc: "依次选择 3 个不同敌方目标，各造成 1×0/4；无论是否造成伤害，每个目标各获得攻↓1/6，持续 1 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [0, 4] },
          { type: "status", target: "attackTargets", status: { type: "atkDown", pct: 1 / 6 }, turns: 1 }
        ]
      },
      charge: {
        name: "火力掩护·蓄力",
        desc: "依次选择 3 个不同敌方目标，各造成 1×0/4；每个目标各获得攻↓1/6(1)。自身获得压制 1 回合：带有攻↓的敌人攻击后受到 1 点伤害。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 3, profile: [0, 4] },
          { type: "status", target: "attackTargets", status: { type: "atkDown", pct: 1 / 6 }, turns: 1 },
          { type: "status", target: "self", status: { type: "suppress" }, turns: 1 }
        ]
      },
      skill: {
        name: "反击",
        desc: "选择一个友方；其受击后会用普通攻击反击，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "counter", mode: "basic" }, turns: 3 }]
      },
      rage: {
        name: "反击·怒",
        desc: "己方全体获得反击，持续 2 回合；期间反击使用蓄力攻击的招式。",
        targetSteps: ["none"],
        execute: [{ type: "status", target: "allAllies", status: { type: "counter", mode: "charged" }, turns: 2 }]
      }
    },

    /* ───────────────────────────── 蓝 · 蓝弟弟 ───────────────────────────── */
    {
      id: "blue_hider",
      color: "blue",
      birdId: "blue",
      name: "躲藏者",
      role: "易伤标记 / 减益扩散",
      raw:
        "躲藏者·蓝\n弱点：1×2/0，易伤1/3(2)\n蓄力：易伤1/2(2)，1×2/2\n狡猾的诡计：目标执行一次攻击，只有1/2伤害但减益作用于敌全\n怒：[狡猾的诡计]攻击不降低且减益拥有[3]",
      attack: {
        name: "弱点",
        desc: "1×2/0，并使目标易伤 1/3，持续 2 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 0] },
          { type: "status", target: "t0", status: { type: "vuln", pct: 1 / 3 }, turns: 2 }
        ]
      },
      charge: {
        name: "弱点·蓄力",
        desc: "先使目标易伤 1/2(2)，再造成 1×2/2。",
        targetSteps: ["enemy"],
        execute: [
          { type: "status", target: "t0", status: { type: "vuln", pct: 1 / 2 }, turns: 2 },
          { type: "attack", target: "t0", hits: 1, profile: [2, 2] }
        ]
      },
      skill: {
        name: "狡猾的诡计",
        desc: "选择一个友方，再按其攻击段数提前选择不同敌人；该友方立即执行一次普通攻击（各段分别对其目标），伤害减半，但普通攻击附带的所有减益改为作用于敌方全体。",
        targetSteps: ["ally", "enemy"],
        execute: [{ type: "allyAttack", ally: "t0", target: "t1", factor: 1 / 2, debuffsAll: true }]
      },
      rage: {
        name: "狡猾的诡计·怒",
        desc: "选择一个友方，再按其攻击段数提前选择不同敌人；该友方立即执行一次不减伤的普通攻击（各段分别对其目标），其减益作用于敌方全体，持续至少 3 回合且不可驱散。",
        targetSteps: ["ally", "enemy"],
        execute: [{ type: "allyAttack", ally: "t0", target: "t1", factor: 1, debuffsAll: true, minTurns: 3, undispellable: true }]
      }
    },
    {
      id: "blue_liar",
      color: "blue",
      birdId: "blue",
      name: "骗子",
      role: "驱散 / 净化与鼓舞",
      raw:
        "骗子·蓝\n痒痒粉：驱散，1×2/2\n蓄力：驱散，2×2/3\n欢呼：净化己全，主目标攻↑1/6(3)\n怒：[欢呼]己全攻↑1/6(3)，己全+1/0",
      attack: {
        name: "痒痒粉",
        desc: "攻击前驱散目标增益，再造成 1×2/2。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "t0" },
          { type: "attack", target: "t0", hits: 1, profile: [2, 2] }
        ]
      },
      charge: {
        name: "痒痒粉·蓄力",
        desc: "依次选择 2 个不同敌方目标：先驱散每个目标的增益，再各造成 1×2/3。",
        targetSteps: ["enemy"],
        execute: [
          { type: "dispel", target: "attackTargets" },
          { type: "attack", target: "t0", hits: 2, profile: [2, 3] }
        ]
      },
      skill: {
        name: "欢呼",
        desc: "净化己方全体，并使一个友方获得攻↑1/6，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "cleanse", target: "allAllies" },
          { type: "status", target: "t0", status: { type: "atkUp", pct: 1 / 6 }, turns: 3 }
        ]
      },
      rage: {
        name: "欢呼·怒",
        desc: "净化己方全体；己方全体获得攻↑1/3，持续 3 回合，并各回复 1 点生命。",
        targetSteps: ["none"],
        execute: [
          { type: "cleanse", target: "allAllies" },
          { type: "status", target: "allAllies", status: { type: "atkUp", pct: 1 / 3 }, turns: 3 },
          { type: "heal", target: "allAllies", profile: [1, 0] }
        ]
      }
    },
    {
      id: "blue_treasure",
      color: "blue",
      birdId: "blue",
      name: "宝藏猎手",
      role: "回退蓄力 / 减益反弹",
      raw:
        "宝藏猎手·蓝\n购买一点时间：1×2/0，1/3回退对方蓄力一格\n蓄力：1×3/0，必回退一格\n碰不得：目标会反弹减益(3)\n怒：[碰不得]并立即将目标所有减益转移至敌单且该敌单蓄力-1",
      attack: {
        name: "购买一点时间",
        desc: "1×2/0；有 1/3 概率回退目标的蓄力（取消其蓄力状态）。若判定成功但目标并未蓄力，则获得「焦躁」（无法蓄力），持续 2 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [2, 0] },
          { type: "removeCharge", target: "t0", chance: 2, ifNoCharge: { status: { type: "impatient" }, turns: 2 } }
        ]
      },
      charge: {
        name: "购买一点时间·蓄力",
        desc: "1×3/0，并必定回退目标的蓄力（取消其蓄力状态）。若目标并未蓄力，则获得「焦躁」（无法蓄力），持续 3 回合。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [3, 0] },
          { type: "removeCharge", target: "t0", ifNoCharge: { status: { type: "impatient" }, turns: 3 } }
        ]
      },
      skill: {
        name: "碰不得",
        desc: "选择一个友方；其获得减益反弹，持续 3 回合：即将受到的减益会反弹给施加减益的敌人。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "reflectDebuff" }, turns: 3 }]
      },
      rage: {
        name: "碰不得·怒",
        desc: "选择一个友方，再选择一个敌人；友方获得减益反弹(3)，立即将其所有减益转移给所选敌人，并取消该敌人的蓄力。",
        targetSteps: ["ally", "enemy"],
        execute: [
          { type: "status", target: "t0", status: { type: "reflectDebuff" }, turns: 3 },
          { type: "transferDebuffs", from: "t0", to: "t1" },
          { type: "removeCharge", target: "t1" }
        ]
      }
    },
    {
      id: "blue_spy",
      color: "blue",
      birdId: "blue",
      name: "密探",
      role: "烟雾连击 / 闪避",
      raw:
        "密探·蓝\n烟雾弹：1×2/0 + 2×0/4\n蓄力：附加命中↓1/3(2)\n欢乐：目标会复1/6敌全已损❤(3)（旗帜不算）\n怒：3×2/0，己全闪避↑1/3(2)",
      attack: {
        name: "烟雾弹",
        desc: "依次选择 3 个不同敌方目标：第 1 个目标受到 1×2/0，其余 2 个目标各受到 1×0/4。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", groups: [{ hits: 1, profile: [2, 0] }, { hits: 2, profile: [0, 4] }] }
        ]
      },
      charge: {
        name: "烟雾弹·蓄力",
        desc: "依次选择 3 个不同敌方目标：第 1 个目标受到 1×2/0，其余各受到 1×0/4；这 3 个目标各获得命中↓1/3，持续 2 回合（攻击前掷 d6，点数≤2 时攻击被闪避）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", groups: [{ hits: 1, profile: [2, 0] }, { hits: 2, profile: [0, 4] }] },
          { type: "status", target: "attackTargets", status: { type: "accuracyDown", pct: 1 / 3 }, turns: 2 }
        ]
      },
      skill: {
        name: "欢乐",
        desc: "选择一个友方；其获得共鸣 3 回合：每个己方回合开始时，把“敌方全体鸟已损生命总和”的 1/6 换算成骰子公式后掷骰判定回复（不向上取整，不计旗帜）。例如已损合计 6 点掷 1/0，固定回复 1 点；已损合计 1 点掷 0/1，掷出 1 才回复 1 点。",
        targetSteps: ["ally"],
        execute: [{ type: "status", target: "t0", status: { type: "resonance", fraction: 1 / 6 }, turns: 3 }]
      },
      rage: {
        name: "烟雾弹·怒",
        desc: "依次选择 3 个不同敌方目标，各造成 1×2/0，然后己方全体获得闪避↑1/3，持续 2 回合（被攻击时掷 d6，点数≤2 时攻击被闪避）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", groups: [{ hits: 3, profile: [2, 0] }] },
          { type: "status", target: "allAllies", status: { type: "dodgeUp", pct: 1 / 3 }, turns: 2 }
        ]
      }
    },
    {
      id: "blue_rogue",
      color: "blue",
      birdId: "blue",
      name: "无赖",
      role: "嘲讽反伤 / 持续伤害",
      raw:
        "无赖·蓝\n粘乎乎的东西：1×1/0，-1/2(3)\n蓄力：-1/2(3)改为对敌全\n蛋糕陷阱：令目标嘲讽敌全且拥有1/2反伤(1)\n怒：[蛋糕陷阱]目标+3/0且反伤时附加-1/2(3)且[1]",
      attack: {
        name: "粘乎乎的东西",
        desc: "1×1/0，并使目标获得持续伤害 -1/2，持续 3 回合（目标每个己方回合开始时受到 1/2 伤害）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 0] },
          { type: "status", target: "t0", status: { type: "dot", hits: 1, profile: [1, 2] }, turns: 3 }
        ]
      },
      charge: {
        name: "粘乎乎的东西·蓄力",
        desc: "1×1/0，并使敌方全体各获得持续伤害 -1/2，持续 3 回合（每个目标各自己方回合开始时受到 1/2 伤害）。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 1, profile: [1, 0] },
          { type: "status", target: "allEnemies", status: { type: "dot", hits: 1, profile: [1, 2] }, turns: 3 }
        ]
      },
      skill: {
        name: "蛋糕陷阱",
        desc: "选择一个友方；其嘲讽敌方全体 1 回合，并拥有反伤 1×1/2，持续 1 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 1 },
          { type: "status", target: "t0", status: { type: "reflect", hits: 1, profile: [1, 2] }, turns: 1 }
        ]
      },
      rage: {
        name: "蛋糕陷阱·怒",
        desc: "选择一个友方；其回复 3 点生命，获得持续 1 回合且不可驱散的嘲讽与反伤 1×1/2；反伤时使攻击者获得持续伤害 -1/2，持续 3 回合。",
        targetSteps: ["ally"],
        execute: [
          { type: "heal", target: "t0", profile: [3, 0] },
          { type: "status", target: "t0", status: { type: "taunt" }, turns: 1, undispellable: true },
          { type: "status", target: "t0", status: { type: "reflect", hits: 1, profile: [1, 2], weakenOnReflect: true }, turns: 1, undispellable: true }
        ]
      }
    },
    {
      id: "blue_sharpshooter",
      color: "blue",
      birdId: "blue",
      name: "神射手",
      role: "受击追击 / 保护伏击",
      raw:
        "神射手·蓝\n齐射：2×1/0，受击追加0/4(2)\n蓄力：主目标先附加状态，3×1/0（可自由分配）\n伏击：目标替自己承伤；目标受击后(蓝)会反击(1/2伤害)(2)\n怒：[伏击]额外选定一个目标且[2]",
      attack: {
        name: "齐射",
        desc: "依次选择 2 个不同敌方目标，各造成 1×1/0；这些目标各获得追击标记 2 回合，其每次受击额外受到 0/3 伤害。",
        targetSteps: ["enemy"],
        execute: [
          { type: "attack", target: "t0", hits: 2, profile: [1, 0] },
          { type: "status", target: "attackTargets", status: { type: "followUp", hits: 1, profile: [0, 3] }, turns: 2 }
        ]
      },
      charge: {
        name: "齐射·蓄力",
        desc: "选择一个主目标，先对其附加追击标记 0/3(2)；随后把 5 次各 1×0/4 的齐射自由分配给敌方小鸟或旗帜（可重复选择同一目标：4+1、5+0，甚至 5 次都打同一个目标）。每次命中独立结算；每次命中带有追击标记的目标，都会分别触发一次受击追加 0/3。",
        targetSteps: ["enemy"],
        distribute: { hits: 5, profile: [0, 4], mark: { type: "followUp", hits: 1, profile: [0, 3], turns: 2 } },
        execute: [/* 由引擎的 distribute 规则处理 */]
      },
      skill: {
        name: "伏击",
        desc: "选择一个其他友方，使其获得「伏击」2 回合：其代替神射手承受攻击伤害；同时只要其受到直接攻击命中（溅射、传导等伤害传递不算），神射手就以普通攻击反击攻击者（伤害减半）。",
        targetSteps: ["allyOther"],
        execute: [{ type: "status", target: "t0", status: { type: "cover", factor: 1 / 2, counterFactor: 1 / 2 }, turns: 2 }]
      },
      rage: {
        name: "伏击·怒",
        desc: "选择 2 个其他友方；两者都获得「伏击」2 回合且不可驱散：代替神射手承伤，同时只要其受到直接攻击命中（溅射、传导等伤害传递不算），神射手就以半伤害的普通攻击反击攻击者。",
        targetSteps: ["allyOther", "allyOtherDistinct"],
        execute: [
          { type: "status", target: "t0", status: { type: "cover", factor: 1 / 2, counterFactor: 1 / 2 }, turns: 2, undispellable: true },
          { type: "status", target: "t1", status: { type: "cover", factor: 1 / 2, counterFactor: 1 / 2 }, turns: 2, undispellable: true }
        ]
      }
    }
  ];

  const byId = {};
  CLASSES.forEach((item) => (byId[item.id] = item));
  const birdsById = {};
  BIRDS.forEach((item) => (birdsById[item.id] = item));

  const RULE_NOTES = {
    sources: [
      {
        title: "愤怒的小鸟英雄传自制桌游第二期！（扩展玩法）",
        author: "赊来一岁欢",
        url: "https://www.bilibili.com/video/BV1DaU8zkEoK",
        short: "https://b23.tv/WZ5jEGJ"
      },
      {
        title: "童年神作爆改桌游？！（基础规则）",
        author: "赊来一岁欢",
        url: "https://www.bilibili.com/video/BV1iiCtzeEJu",
        short: "https://b23.tv/VZIaSEN"
      }
    ],
    base: [
      "双方各有 5 只鸟、每只鸟 6 个职业。开局每只鸟随机发 2 个职业，选出 3 只鸟并各定 1 个职业，展开 3 对 3。",
      "先击破对方旗帜（基础 60 血）的一方获胜。每只鸟的生命：怒鸟红 12、炸弹黑 10、白公主 11、飞镖黄 8、蓝弟弟 9。",
      "攻击记为“段数×基础/追加”：每段掷 1 个 d6，点数≤追加值时伤害＋1。例如 1×1/4 掷出 1–4 造成 2 点，掷出 5–6 造成 1 点。N×B/C 是非单体攻击：出手前要先选好最多 N 个不同的敌方目标（每个目标各结算 1 次，不是对同一目标打 N 次）；若对面不足 N 个目标，就选择现有目标，每个仍只结算 1 次。牌面后续的“使目标…”效果也分别作用于选中的每个目标（写明“主目标”的只作用于第 1 个目标）。",
      "伤害结算顺序：/ 后的追加阈值 1–3 舍去、4–5 进 1，得到整数攻击量（如 2/4 按 3）。先算攻击方攻↑/攻↓：把净百分比乘整数攻击量后四舍五入为整数增减量，只修正基础值、保留原阈值（2/4 攻↑1/3 → 3/4）。修正后先掷 d6 得具体伤害；再按具体伤害算目标易伤/免伤：净倍率=1+易伤−免伤，把具体伤害乘倍率换算成新骰子公式并再掷一次 d6。例：2/4 +攻↑1/3 +易伤1/6 → 先变3/4；首掷2得4；4×7/6=4.666…→4/4；二掷4得5。没有目标易伤/免伤时只有第一掷。",
      "普攻与技能都消耗该鸟本回合的一次行动。控制（眩晕、冰冻）会令鸟无法行动。蓄力会消耗一个回合，使下一次普通攻击改用蓄力版本；鸟阵亡时失去蓄力。",
      "持续伤害：牌面攻击后跟的 -0/4、-1/2、-1/0 是持续伤害，不是攻击力下降。目标获得「持续伤害 -B/C」状态，在其所属阵营的回合开始时掷骰受到相应伤害（B/C 的掷骰规则与攻击相同）；括号或方括号数字仍是持续回合数。德鲁伊的蓄力版额外令持有该持续伤害的目标无法使用普通攻击。",
      "女巫吸血：普通攻击使目标获得「吸血 -0/2」持续伤害；2026-12起蓄力版改为2×1/0攻击，并使目标获得2次「0/4」吸血（每回合掷两次0/4）；目标每个己方回合开始时受到该持续伤害，同时施加者回复等量实际伤害的生命（普通/蓄力由女巫施加，所以女巫回复；巨大增长·怒由被选中的友方施加，所以该友方回复）；女巫不会给自己挂自疗状态。",
      "旗帜：可以被己方技能选中为目标、也可以被附加状态；但在需要目标亲自执行攻击（如「快如闪电」）时只能选小鸟。旗帜每次受到治疗（包括精灵锁链传导来的治疗）都把治疗量按骰子公式减半并掷 d6：例如 3 点→1/3（掷 1–3 回 2 点，掷 4–6 回 1 点），1 点→0/3（掷 1–3 回 1 点，掷 4–6 回 0 点）；即使只有 1 点治疗也要掷骰，不是先判定通过再固定减半。持续伤害等状态在旗帜所属阵营的回合开始时同样结算；旗帜仍不产生怒气。",
      "状态叠加：同一只鸟对同一目标重复施加同类型状态时只替换旧的一份并刷新持续时间（先移除旧效果，再按新状态计算）；不同鸟施加的同类状态可以叠加、各自独立保留。控制类（眩晕、冰冻）即使来自不同鸟也不能叠加，只保留最新施加的一个控制状态。不同状态类型可共存。女巫「巨大增长」与「巨大增长·怒」只能选择己方小鸟，不能选择旗帜；其他允许选择友方的技能可以选旗帜。",
      "鸟类基础大招：飞镖黄「迅雷打击」让己方所有存活小鸟按顺序各进行一次普通攻击；每只友方分别选择自己的目标（可与其他友方选同一个目标；多段普攻按段数分别选），不消耗行动、不触发镜子影像复制。蓝弟弟「蛋蛋惊喜」依次选择至多 3 个不同敌方目标：第 1 个受到 3/0 的固定 3 点伤害，第 2 个眩晕 1 回合，第 3 个被驱散增益；目标不足 3 个时按选择顺序只结算现有目标对应的效果。",
      "两类嘲讽：①单位给自己或友方上的嘲讽是增益（保护性嘲讽）：对方必须优先攻击带此嘲讽的目标，单目标只能指向它们，多目标每个目标组必须先安排全部保护性目标，剩余目标位才可选其他敌人（目标位不足时只能从保护性目标中选）；它会被驱散增益移除，不会被净化减益移除，也不会被免疫减益挡下。②敌方给目标上的嘲讽是减益（胁迫性嘲讽）：被嘲讽者必须优先攻击给它挂嘲讽的来源，单目标只能打来源，多目标每组先安排全部来源，剩余目标位才可选其他敌人；来源倒下后那一份失效。不同鸟的嘲讽可叠加。同时存在两类时先安排保护性目标，再安排胁迫性来源。群攻（敌全）不受嘲讽限制。",
      "查看蓄力普攻：选中己方小鸟后，行动面板的「查看蓄力普攻」按钮会打开对照弹层，显示该职业普通攻击与蓄力版的名称、完整效果和蓄力说明，并提示当前是否已经蓄力。单位情报里的对应栏目也叫「蓄力普攻」。",
      "状态专属图标：每个状态都有独立的矢量图标，状态芯片、状态详情弹层和上状态提示胶囊都会显示；图标颜色仍用绿（增益）、红（减益）、蓝（控制）、金色双线（不可驱散）区分。已覆盖全部 34 个状态类型（含旧保留状态名），例如攻↑/攻↓是剑配上下箭头、易伤是裂盾、免伤是盾勾、持续伤害是滴漏、吸血是滴血箭头、眩晕是螺旋、冰冻是雪花、嘲讽是喇叭、反伤是盾弹箭头、反击是双剑、回复是心+、生命上限↑是心↗、共鸣是音符。",
      "受击反馈按伤害分级（1–5 级，5 级封顶）：伤害数字字号按等级为 21.6、30.2、38.8、47.4、56 px；受击震动幅度、动画时长（0.305s→0.525s）和命中星标尺寸（23、28、33、38、43 px）也逐级明显增大。伤害为 5 点或更高时使用最大档，不再继续变大；0 点伤害不显示伤害数字，闪避有单独的闪避飘字。",
      "五只鸟基础大招的专属特效：使用角色大招时显示对应颜色的小鸟立绘与技能名大招横幅。红「英雄突击」有烈焰斜斩、交叉巨剑与火星；黄「迅雷打击」有金色天雷与速度线；白「白公主的解药」有治疗光幕、生命光环与逐个友方祝福；黑「爆炸」有火球、双重冲击波与烟雾；蓝「蛋蛋惊喜」有三枚分别对应伤害、眩晕、驱散的不同颜色彩蛋与弧光。普通攻击、技能、蓄力和职业怒气技不触发这套特效。",
      "雷鸟雷神之怒·怒：己方全体获得反伤1×0/4（3回合）；携带反伤的单位受到攻击并触发反伤后，对攻击者追加1×1/0伤害，再使其获得易伤1/6（1回合）。怒气技本身不再立即攻击敌人。",
      "巫师连环闪电·怒：释放蓄力连环闪电（4/0→2/4→1/2），三个受击目标各自独立判定眩晕1回合，概率随伤害顺序递减：主目标1/2、第二个1/3、第三个1/6；未命中的目标不判定。",
      "牧师治愈之盾/治愈光环：1/6不向上取整，而是把实际失血/伤害×1/6换算成骰子公式后逐人掷骰（失血1点→0/1，掷出1才回1点）。治愈之盾只由持有者受到攻击伤害触发，且只有其他持盾者各自参与；未持盾者不参与，未持盾者受伤也不触发。治愈光环在任意友方造成伤害时让己方全体各掷一次骰回复伤害的1/6。",
      "女巫巨大增长·怒：选择友方（不能选旗帜），再依次选择至多3个不同敌方目标；巨大增长效果翻倍后，由该友方对选中的每个目标各附加「吸血 -1/0」，持续2回合（未注明持续时间按默认2回合）。目标每个己方回合开始时受1点持续伤害，同时该友方回复等量实际伤害的生命；不再立即造成3点范围伤害。",
      "女巫巨大增长回血与上限：生命上限提高量按基础生命×1/6（巨大增长·怒为1/3）换算成骰子公式后掷骰判定，不会自动把当前生命一起加高；回血量按施放时的当前生命值×1/6（怒为1/3）换算成骰子公式后掷骰判定，不按最大生命值计算，不向上取整。",
      "密探欢乐：3回合共鸣，每个己方回合开始按敌方全体鸟已损生命总和的1/6换算成骰子公式后掷骰判定回复，不向上取整、不保底，只计敌方小鸟、不计旗帜。",
      "骗子欢呼·怒：净化己方全体，己方全体获得攻↑1/3持续3回合，并各回复1点生命；不再只给主目标更高的攻击提升，也不再区分主目标与其他友方。",
      "祭司精灵锁链显示：相连的双方小鸟/旗帜卡片显示金色「精灵锁链」徽记与剩余回合，战斗盘面用金色虚线弧光连接相连卡牌，行动提示汇总当前连接条数；锁链分享治疗与沿链传递的结算不变。",
      "反击/反伤/追击特效：三者是触发伤害，不使用普通攻击的彩色飞行图标、星级命中星环与黄色普通伤害数字。反击为橙红交叉双刃＋方盾震波与「反击」徽章；反伤为冰蓝六边形镜盾＋反向涟漪与「反伤」徽章（雷鸟余威沿用）；追击为黄绿锁定准星＋下坠箭与「追击」徽章（神射手追击标记追加、海狗结伙追击共用）。各有从触发源飞出的光痕和专属配色的负伤数字，并单独播放伤害，不并入普通攻击伤害数字。",
      "30个职业怒气技专属特效：释放rage-class时发出classRageUltimate事件，显示该职业配色的怒气技大横幅（小鸟立绘、职业名、怒气技全名、专属副标题与徽记），并按技能名和具体作用播放独立图形演出：石卫双石盾、圣骑士黄金穹顶、武士盾阵、守卫者压地攻↓、复仇者嘲讽反击、骑士三连剑击回盾；闪电鸟双迅雷驱散、法师震荡法盾、幻术师镜影残像、雷鸟全体雷盾、报雨鸟双色疗伤雨、巫师三角雷链与1/2·1/3·1/6概率牌；德鲁伊愈合藤蔓、牧师圣盾日轮、女巫血月吸血藤蔓、贵妇皇家光柱+8、诗人五线谱音符、祭司精灵星链；队长战鼓攻↑100%、野人暴雪冰冻、海盗啊！炮弹、狂暴者烈焰巨斧、海狗结伙号令、炮手重炮反击齿轮；躲藏者诡计烟幕、骗子欢呼彩带、宝藏猎手转移宝珠、密探烟雾飞镖、无赖蛋糕陷阱、神射手双翼伏击准星。普通攻击、技能、蓄力及基础鸟大招不会误触发。",
      "跨设备联机对战：首页「联机对战」可创建房间，把链接发给朋友后对方用手机或电脑点开即自动加入；双方各自从随机发出的职业选项中选三只鸟，提交后由房主开始同一局对战。网页是 GitHub Pages 上的纯静态站点，不需要玩家开服务器；实时消息经公共 MQTT WSS 中继（多个公共中继并发连接），房主保存权威战局、掷骰与随机数，挑战者的操作以意图发给房主结算后广播完整状态。挑战者手机端自动把自己的三只鸟显示在下方、对手在上方；每次行动、结束回合和结算都会同步，断线或刷新后自动重连并请求最新快照。联机房间不持久保存：房主关闭页面或双方离开后房间失效；公共中继是公开的传话通道，不是私密聊天室，请只把邀请链接分享给对手。离线单文件不能生成可分享的在线邀请链接。",
      "神射手齐射·蓄力（2026-12）：先选一个敌方主目标附加追击标记0/3(2)，再把5次各1×0/4的齐射自由分配给敌方小鸟或旗帜；同一目标可分配1–5次（4+1、5+0，甚至5次全打同一目标），目标不足5个时仍打满5次。每次齐射独立结算，目标每被命中一次就单独触发一次追击标记的0/3受击追加。普通攻击齐射的追击标记也改为0/3。",
      "海狗结伙：结伙是增益（绿色状态，可被驱散增益移除）。选择一个友方；其2回合内每次完成攻击后，由施加结伙的炸弹黑（海狗）追击该次攻击的主目标一次普通攻击（不追其余副目标，不要求目标颜色，每次攻击只触发一次，追击不会递归触发结伙）。来源倒下或不在场时不触发。",
      "手机横屏紧凑牌桌：宽≤1100、高≤650 的横屏手机会铺满一整屏双栏布局，隐藏站点头部与战报侧栏，把双方HUD、三鸟×2行、行动面板压进同一屏；两张三鸟行改为固定三列网格（不再左右滑动），所有6只鸟、结束回合、骰子与四个行动按钮均同屏可见，选目标时目标卡与提示也保持在屏内。竖屏手机会出现「横屏全屏」提示条，点击会先请求全屏并尝试锁定横屏；若手机或应用内浏览器不支持方向锁/不跟随物理旋转，则自动进入网页内强制横屏兜底（把对战页顺时针旋转90°并铺满竖屏物理视口，逻辑上仍为横屏双栏；右下角「退出网页横屏」可还原）。横屏点满怒气的「辣椒技」时，角色大招与职业怒气技两个选项并排紧凑显示，均同屏可见可点，不再被截在下面。首页、选秀与弹层仍可正常滚动。",
      "本轮三条规则澄清：红石头卫兵技能与怒气技正名为「先祖保佑」「先祖保佑·怒」；友方获得的先祖保佑状态（以及怒气技同时附带的1/0反伤、受击触发的攻↓1/3）均持续3回合。蓝神射手「伏击」选中的友方只要受到直接攻击命中（普攻、蓄力普攻、技能攻击、反击/追击等）就触发神射手以普通攻击反击攻击者（伤害减半），不需要它正在替神射手承伤，原代承伤仍保留；溅射（火花传递）、连环闪电传导等伤害传递不算，即使被选中友方被这次攻击击倒仍视为受到攻击（攻击者未被反伤等先行击倒且游戏未结束）。满血单位也能被治疗：实际回血为0时不显示+0飘字，但仍算受到治疗，满血来源按本次治疗量触发精灵锁链向相连的受伤目标传导；有实际回血量时沿用实际回复量，锁链不会二次递归扩散。",
      "最新两条修正：① 旗帜每次受到治疗（包括精灵锁链传导来的治疗，哪怕只有1点）都把治疗量按骰子公式减半并掷d6：3点→1/3（掷1–3回2点，掷4–6回1点），1点→0/3（掷1–3回1点，掷4–6回0点）；不是先判定通过再固定减半。② 狂暴者「狂暴·怒」改为：自身受到5点伤害（最多扣到剩1点生命，1点生命时不自伤），敌方全体（含旗帜）各受到2点伤害，然后选择一个敌人立即进行一次蓄力普攻；自伤与全体伤害照常累计怒气，蓄力普攻按此时队伍怒气的每2点+0/1加成结算（不消耗蓄力状态）。",
      "2026-12正式平衡调整：①红系：武士怒气主目标2/3、其余1/2免伤均2回合；守卫者蓄力1×3/0，怒气三目标1×1/2并新增己方全体1/6免伤(4回合、不可驱散)，攻↓不变；复仇者蓄力1×2/5，怒气不可驱散嘲讽+1/3免伤改2回合(反击1回合不变)；骑士蓄力1×3/1、怒气三目标1×1/2。②幻术大师普攻火花传递1/3→1/6，蓄力火花仍1/3。③女巫蓄力2×1/0，吸血由1次1/0改为2次0/4。④贵妇蓄力1×2/4，最高生命友方先回1血再获得不可驱散嘲讽；⑤诗人怒气净化己方全体；⑥祭司普攻受击回血1/0→0/4(蓄力仍1/0)。⑦宝藏猎手普攻回退蓄力判定成功或蓄力版必定回退时，若目标没有蓄力，则施加「焦躁」（无法使用蓄力行动，仍可行动）：普攻2回合、蓄力3回合；判定失败不施加，目标已有蓄力则只取消不施加。⑧神射手普攻追击0/3，蓄力齐射改为5次各1×0/4、标记与追击均0/3。",
      "每只鸟阵亡后暂时退场，休整 2 个己方回合，于之后的己方回合满血归来；旗帜归零则立刻结束游戏。",
      "每只鸟造成或受到 1 点伤害，对应队伍各获得 1 点怒气（上限 30）；攻击旗帜或旗帜受到伤害不增加任何一方的怒气。怒气达到 30 可消耗整管怒气使用一次“辣椒”终极技；己方一只鸟阵亡时，怒气减少其生命上限。",
      "双方轮流行动。通常一回合每只存活且未受控的鸟各有一次行动机会；先手玩家的第一回合只能行动 1 只鸟。",
      "视频基准视频未配字幕，本页按画面内嵌字幕逐句核对。手写卡中未注明持续时间的状态，本网页版默认按 2 回合处理，并在卡牌说明中写明；圆括号 (N) 与方括号 [N] 都是持续回合，方括号 [N] 还表示不可驱散，游戏内用锁形图标与“·固”标记。状态芯片和退场小鸟都带剩余回合倒计时，点击状态可查看具体效果；附加状态时会出现锁形/增益/减益/控制对应的动画与提示。"
    ],
    expansion: [
      "第二期扩展加入每只鸟 6 件装备（被动∞、循环冷却、一次性闪电），开局发 2 选 1；按用户最新说明，本阶段暂不实现装备系统。",
      "视频说明蓄力与职业怒气：蓄力消耗一回合，令下一次普攻获得强化；职业怒气技是消耗 30 怒气后的第二种选择，可与鸟的角色大招二选一。",
      "2v2：每人操控 2 只鸟，1 号位与 4 号位一队、2 号位与 3 号位一队；1 号位首回合只能行动 1 只鸟，旗帜血量由 60 上调为 80。本网页版默认侧重 1v1 各控 3 鸟的 3v3 规则。"
    ]
  };

  return { COLORS, BIRDS, CLASSES, RULE_NOTES, byId, birdsById };
});
