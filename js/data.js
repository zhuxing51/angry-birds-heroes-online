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
      desc: "1×3/2；每损失 1 点生命，追加值 -1（最低为 0，不降低基础伤害）。",
        targetSteps: ["enemy"],
        execute: [{ type: "attack", target: "t0", hits: 1, profile: [3, 2], perMissingHpBonus: -1 }]
      },
      charge: {
        name: "彻底粉碎·蓄力",
      desc: "1×7/2；每损失 1 点生命，追加值 -2（最低为 0，不降低基础伤害）。",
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
      "双方各有3只小鸟和1面60血的旗帜。每只鸟从随机2个职业中选择1个，组成3对3阵容；先击破对方旗帜的一方获胜。",
      "小鸟基础生命：怒鸟红12、飞镖黄8、白公主11、炸弹黑10、蓝弟弟9。",
      "双方轮流行动；每只存活且未受控的鸟每回合通常可行动1次，可选择普通攻击、技能、蓄力或消耗30怒气使用终极技。先手方第一回合只能行动1只鸟；也可提前结束回合。",
      "攻击记为“段数×基础/追加”（如 1×1/4、3×1/0）。每段各掷1枚d6，点数≤追加值时该段伤害+1。N×B/C 要选择N个不同敌方目标各结算1段；敌方目标不足N个时，选现有目标照常行动。牌面写明“主目标”的附加效果只作用于第1个目标，其余“使目标……”效果分别作用于被选中的每个目标。",
      "伤害结算：先把“/”后的追加值按1–3舍去、4–5进1换算成整数攻击量；攻↑/攻↓按净百分比乘该整数、四舍五入后修正基础值，并保留原追加值；再掷d6得到具体伤害。目标有易伤/免伤时，用具体伤害乘净倍率，换算成新的骰子公式后再掷一次。治疗与持续伤害也使用同一套追加判定。",
      "状态的持续回合：未注明时默认2回合；(N)与[N]都表示N回合，方括号[N]还表示不可驱散（不能被驱散或净化提前移除，可被牌面写明的转移效果移动）。眩晕、冰冻使鸟无法行动。",
      "状态叠加：同一来源对同一目标重复施加同类型状态时，只刷新该份并重置持续时间；不同来源的同类状态可共存叠加；控制状态始终只保留最新一份。不同种类的状态可共存。",
      "持续伤害与吸血挂在目标身上，在目标所属阵营的回合开始时结算；吸血造成实际伤害时，施加者回复等量生命。",
      "满血单位也可以成为治疗目标：实际回复0，但仍算“被治疗”，可以触发受到治疗时的效果。治疗不会超过生命上限。",
      "旗帜可被己方技能选为目标并获得状态，但需要目标亲自攻击的技能不能选旗帜。旗帜每次受到治疗（包括精灵锁链传导）时，将治疗量按一半的骰子公式掷d6：3点→1/3，1点→0/3（掷出1–3回较多点，否则回较少点）。旗帜不产生怒气。",
      "精灵锁链：相连一方受到治疗时，其他相连的存活单位也会分享该治疗量；每个单位在一次分享中只接受一次，不会循环传递。传向旗帜的分享仍按旗帜治疗规则减半。",
      "嘲讽有两类：己方给友方的嘲讽是保护性增益，使对手若选择攻击时优先攻击该目标；敌方给小鸟的嘲讽是胁迫性减益，使该鸟若选择攻击时优先攻击施加者。两者都只限制攻击目标，不限制技能、蓄力等其他行动；来源不在场或状态被移除后失效。",
      "反击、反伤等受击触发效果只会在对应单位受到攻击时结算；对手可以用技能、蓄力等非攻击行动回避。",
      "鸟阵亡后休整2个己方回合，于之后自己的回合开始时以满血归队，并清空蓄力与状态；休整期间不能行动。只有旗帜降到0才结束对局。"
    ],
    expansion: [
      "蓄力：消耗这只鸟本回合的行动，使其下一次普通攻击自动改用蓄力版；使用后消耗蓄力。鸟阵亡时失去蓄力。持有「焦躁」时不能使用蓄力行动；已经蓄好的力不会因此取消。",
      "怒气与辣椒：对敌方小鸟造成或受到伤害时，双方各获得等量怒气，上限30；伤害或受击旗帜不产生怒气。消耗30怒气可使用一个终极技：角色大招或本职业怒气技二选一，使用后该鸟完成本回合行动。鸟阵亡时，其队伍减少该鸟基础生命等量的怒气。",
      "每一只鸟有一个角色大招；每个职业另有自己的职业怒气技。具体效果见卡牌图鉴。",
      "本网页版默认采用3对3、60血旗帜，未实现装备与2v2。"
    ]
  };

  return { COLORS, BIRDS, CLASSES, RULE_NOTES, byId, birdsById };
});
