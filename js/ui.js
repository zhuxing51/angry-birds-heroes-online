/* 怒鸟英雄传 · 桌游网页版 — 界面与交互 */
(function () {
  "use strict";

  const D = window.HeroesData;
  const E = window.HeroesEngine;
  const AI = window.HeroesAI;
  const Art = window.HeroesArt;

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const PHOTO_DATA = window.__ABH_PHOTO_DATA__ || {};
  const PREFS_KEY = "angry-birds-heroes-prefs-v1";

  const IMPL_NOTES = [
    "视频只明确了基础流程、伤害掷骰换算、蓄力、职业大招、怒气与 2v2 调整；部分职业牌只写了关键词和持续时间。网页版将这些效果整理成了可执行规则，卡牌弹层中同时保留了完整手写原文。",
    "手写牌上未注明持续时间的状态（如「献身」「皇家法令的嘲讽」等），网页版统一按 2 回合处理。牌面效果后的圆括号 (N) 与方括号 [N] 都表示持续 N 回合；方括号 [N]（手写牌里形似〈N〉）表示该效果到期前不可驱散：既不能被「驱散增益」，也不能被「净化减益」提前移除（仍可被按牌面写明的「转移所有减益」移动）。带 [N] 的效果目前都来自各职业的怒气版本，例如雷鸟·蓄力的易伤[3]、诗人·怒的持续回复与免疫减益[3]。",
    "持续伤害：牌面攻击后跟的 -0/4、-1/2、-1/0 是「持续伤害」，不是攻击力下降。目标获得对应的持续伤害状态；在目标所属阵营的回合开始时掷骰，按 B/C 的掷骰公式受到伤害（例如 -0/4 掷 d6≤4 受 1 点、否则 0 点；-1/2 掷 d6≤2 受 2 点、否则 1 点；-1/0 固定受 1 点），持续括号/方括号内的回合数。报雨鸟、德鲁伊、无赖都按此结算；德鲁伊蓄力版还会令持有该持续伤害的目标无法使用普通攻击。",
    "女巫「吸血」：不详之击及其蓄力版把「吸血」持续伤害挂到目标身上（-0/2 或 -1/0），不是给女巫自己挂自疗。目标每个己方回合开始时受到该持续伤害，同时女巫回复等量实际伤害的生命；女巫不在场时不回复。",
    "旗帜：可作为己方技能目标（包括需要选择友方或己方全体的治疗、净化、状态效果），也可被附加任何状态；但需要目标亲自执行攻击的技能（如「快如闪电」）只能选择小鸟。旗帜每次受到治疗（包括精灵锁链传导来的治疗）都把治疗量按骰子公式减半并掷 d6：例如 3 点→1/3（掷 1–3 回 2 点，掷 4–6 回 1 点），1 点→0/3（掷 1–3 回 1 点，掷 4–6 回 0 点）；即使只有 1 点治疗也要掷骰，不是先判定通过再固定减半。持续伤害等状态同样在旗帜所属阵营的回合开始时结算；旗帜仍不产生怒气。",
    "状态叠加：同一只鸟对同一目标重复施加同类型状态时，只替换旧的那一份并刷新持续时间（先移除旧效果，再按新状态计算；例如生命上限提升会先还原旧的增幅再应用新增幅）；不同鸟施加的同类状态可以叠加、各自独立保留（控制类除外）。不同种类的状态可以共存。女巫「巨大增长」和「巨大增长·怒」只能选择己方小鸟，不能对旗帜使用。",
    "鸟类基础大招：飞镖黄「迅雷打击」让己方所有存活小鸟按站位顺序各进行一次普攻；每只友方分开选择自己的目标（不同友方可以选同一个目标；多段普攻按其段数为该友方分别选择目标），不消耗行动、不触发镜子影像复制。蓝弟弟「蛋蛋惊喜」依次选择至多 3 个不同敌方目标（不足时选现有目标）：第 1 个受到 3/0 固定伤害，第 2 个眩晕 1 回合，第 3 个被驱散增益。",
    "牌面的 N×B/C 是非单体攻击：出手前要先选好最多 N 个不同的敌方目标，每个目标各结算 1 次，而不是对同一目标打 N 次；同一段内不能重复选择同一目标。若对面不足 N 个目标，就选择现有目标（例如 3×0/4 对面只有 2 个目标时，就对这 2 个目标各结算 1 次），不会空放也不会禁用。攻击后跟的「使目标……」状态也分别作用于该次攻击的每个目标（明确写「主目标」的只作用于第 1 个目标）。神射手蓄力「齐射·蓄力」是例外：5 次各 1×0/4 可在分配面板自由分给敌方小鸟或旗帜，同一目标可分配 1–5 次（4+1、5+0，甚至 5 次全打同一目标），不足 5 个目标也仍打满 5 次；每次命中独立结算并在带 0/3 追击标记的目标上分别触发一次 0/3 追击。闪电鸟「快如闪电」等让友方执行攻击的技能，会先选友方，再按该友方当前攻击的段数展开多个不同目标。",
    "伤害结算顺序：/ 后的阈值 1–3 舍去、4–5 进 1，得到整数攻击量（2/4 按 3）。先算攻击方攻↑／攻↓：用净百分比乘整数攻击量并四舍五入为整数增减量，只修正基础值、保留原阈值（2/4 攻↑1/3 → 3/4）。修正后先掷 d6 得到具体伤害；若目标有易伤／免伤，再把具体伤害乘净倍率（1+易伤−免伤）换算成新的骰子公式并再掷一次。例：2/4 +攻↑1/3 +易伤1/6 → 3/4；首掷2得4；4×7/6=4.666…→4/4；第二掷4得5。没有目标易伤/免伤时只有第一掷。",
    "每只鸟造成或受到 1 点伤害，对应队伍各获得 1 点怒气；攻击旗帜或旗帜受到伤害都不增加任何一方的怒气（旗帜/辣椒不参与怒气）。怒气上限 30，辣椒技消耗 30 点；鸟阵亡时其队伍失去该鸟基础生命上限的怒气。",
    "鸟阵亡后休整 2 个己方回合，于之后的己方回合开始时满血归队；死亡会清空蓄力与所有状态。击杀鸟不会直接获胜，只有旗帜归零才结束对局。",
    "先手固定为玩家一。先手第一回合只能行动 1 只鸟，随后每只未受控的存活鸟每回合各有 1 次行动；可以任意顺序行动或主动结束回合。",
    "两类嘲讽：①单位给自己或友方上的嘲讽是增益（保护性嘲讽）：对方必须优先攻击带此嘲讽的目标，单目标只能指向它们，多目标每个目标组先安排全部保护性目标，剩余目标位才可选其他敌人（目标位不足时只能从保护性目标中选）；它按增益处理，会被驱散增益移除、不会被净化减益移除、也不会被免疫减益挡下。②敌方给目标上的嘲讽是减益（胁迫性嘲讽）：被嘲讽者必须优先攻击给它挂嘲讽的来源，单目标只能打来源，多目标每组先安排全部来源。来源倒下后那一份失效；不同鸟的嘲讽可叠加。同时存在两类时先安排保护性目标，再安排胁迫性来源。群体攻击（「敌全」）不受嘲讽限制。",
    "状态界面：每个状态都有专属矢量图标，显示在状态芯片、状态详情弹层和上状态提示胶囊里；状态芯片同时显示剩余回合倒计时，并用锁形图标标出不可驱散状态。退场小鸟显示还需休整几个己方回合（归队时满血）。点击任意状态芯片可查看具体效果、来源、剩余回合与是否可驱散。附加状态时会出现增益/减益/控制/不可驱散对应的光环与提示特效。",
    "查看蓄力普攻：选中己方小鸟后，行动面板有「查看蓄力普攻」按钮，随时打开普通攻击与蓄力版的对照说明（名称、完整效果、蓄力消耗与当前是否已蓄力）；单位情报也有「蓄力普攻」栏目。",
    "受击特效分级：伤害数字字号按等级为 21.6、30.2、38.8、47.4、56 px；受击震动的幅度、动画时长（0.305s→0.525s）、命中星爆整体尺寸和星标直径（23、28、33、38、43 px）也都随伤害 1–5 级明显递增，伤害达到 5 点或更高时统一使用第 5 级最大档，不再继续增大。0 点伤害不显示伤害数字，闪避显示单独的闪避飘字。",
    "五只鸟基础大招各有专属特效：使用角色大招时出现对应颜色的小鸟立绘与技能名大招横幅，并播放各自演出：红有烈焰斜斩、交叉巨剑与火星；黄有金色天雷与速度线；白有治疗光幕、生命光环与逐个友方祝福；黑有火球、双重冲击波与烟雾；蓝有三枚分别对应伤害、眩晕、驱散的不同颜色彩蛋与弧光。普通攻击、技能、蓄力和职业怒气技不触发这套特效。",
    "雷鸟雷神之怒·怒：只给己方全体反伤1×0/4（3回合）；携带反伤的单位受到攻击并触发反伤后，对攻击者追加1×1/0伤害，再使其获得易伤1/6（1回合）。不会再立即对单个敌人造成伤害。",
    "巫师连环闪电·怒：释放蓄力连环闪电，三个受击目标各自独立判定眩晕1回合，概率按伤害顺序递减：主目标1/2、第二个1/3、第三个1/6；未命中的目标不判定。",
    "牧师治愈之盾/治愈光环：1/6不向上取整，而是把实际失血/伤害×1/6换算成骰子公式后逐人掷骰（失血1点→0/1，掷出1才回1点）。治愈之盾只由持有者受到攻击伤害触发，且只有其他持盾者各自参与；未持盾者不参与，未持盾者受伤也不触发。治愈光环在任意友方造成伤害时让己方全体各掷一次骰回复伤害的1/6。",
    "女巫巨大增长·怒：选择友方（不能选旗帜），再依次选择至多3个不同敌方目标；巨大增长效果翻倍后，由该友方对选中的每个目标各附加「吸血 -1/0」，持续2回合（未注明持续时间按默认2回合）。目标每个己方回合开始时受1点持续伤害，同时该友方回复等量实际伤害的生命；不再立即造成3点范围伤害。",
    "女巫巨大增长（含怒气版）：生命上限提高量=基础生命×1/6（怒为1/3）换算成骰子公式后掷骰判定，不再自动回复当前生命；回血量=施放时的当前生命值×1/6（怒为1/3）换算成骰子公式后掷骰判定，不按最大生命值计算。",
    "祭司精灵锁链：对局中会在相连的双方小鸟/旗帜卡片上显示金色「精灵锁链」徽记和剩余回合，战斗盘面用金色虚线弧光连接相连的卡牌，行动提示会汇总当前生效的连接条数；锁链的效果仍是任意一方受治疗时，另一方也回复等量生命并沿链传递。传导到旗帜时同样把该次传导治疗量按骰子公式减半并掷 d6：3 点→1/3、1 点→0/3。",
    "密探欢乐：3回合共鸣，每回合按敌方全体鸟已损生命总和的1/6换算骰子公式后掷骰判定回复，不向上取整、不保底、不计旗帜。",
    "骗子欢呼·怒：净化己方全体，己方全体获得攻↑1/3持续3回合，并各回复1点生命；不需要选择主目标。",
    "触发伤害特效：反击（橙红交叉双刃＋方盾震波）、反伤（冰蓝六边形镜盾＋反向涟漪，雷鸟余威沿用）、追击（黄绿锁定准星＋下坠箭，神射手受击追加与海狗结伙追击共用）各有独立轮廓、图标、徽章、源头光痕与配色伤害数字，不再使用普通攻击的飞行弹道或星级命中，也不会与普通攻击伤害合并显示。",
    "30个职业怒气技专属特效：每个职业释放rage-class时显示该职业配色的大横幅（小鸟立绘、职业名、怒气技名、专属副标题和徽记），并按其技能名与作用播放专属图形：石卫双盾、圣骑士庇佑穹顶、武士盾阵、守卫者压地攻↓、复仇者嘲讽反击、骑士三击与防卫盾；闪电鸟双重迅雷驱散、法师震荡法盾、幻术师镜影残像、雷鸟全体雷盾、报雨鸟双色雨、巫师三角雷链与1/2·1/3·1/6眩晕概率牌；德鲁伊藤蔓、牧师圣盾日轮、女巫血月吸血藤蔓、贵妇皇家光柱+8、诗人五线谱音符、祭司精灵星链；队长战鼓攻↑100%、野人暴雪冰冻、海盗啊！炮弹、狂暴者烈焰巨斧、海狗结伙号令、炮手重炮反击齿轮；躲藏者诡计烟幕、骗子欢呼彩带、宝藏猎手转移宝珠、密探烟雾飞镖、无赖蛋糕陷阱、神射手双翼伏击准星。",
    "跨设备联机：首页「联机对战」创建随机12位房间码并复制邀请链接，朋友点开后自动以挑战者身份加入同一个页面；双方各自选三鸟阵容，由房主建立唯一权威战局，挑战者的攻击/技能/蓄力/怒气/结束回合都以意图发送，由房主用同一引擎校验结算，随后把完整状态和事件广播回来（两端同步生命、状态、骰子、日志、特效与结算）。传输使用浏览器直连多个公共 MQTT WSS 中继并去重，无需自建服务器，网页本体托管在 GitHub Pages；房间消息不是私密内容。手机挑战者视角把自身队伍显示在底部、对手在顶部，按座位处理我方/对手和结算输赢。断线自动重连，邀请链接刷新后自动重新加入并请求房主快照；房主关闭页面则房间消失，不提供跨天存档或观战。离线单文件无法生成可分享的在线邀请链接。",
    "手机横屏紧凑牌桌：横屏且高≤650、宽≤1100的触屏手机进入对战会隐藏页头与战报侧栏，采用左牌桌右行动的整屏双栏；上下两行三鸟强制三列网格、不横向滚动，六只鸟、HUD、骰子、结束回合与行动按钮同屏。竖屏对战顶部出现「横屏全屏」提示条，点击会先尝试 requestFullscreen + screen.orientation.lock('landscape')；若应用内浏览器拒绝方向锁或不跟随物理旋转，就添加 html.force-landscape 把 body 顺时针旋转90°、宽高换成物理视口的高/宽，作为网页内强制横屏兜底（右下角「退出网页横屏」可还原）。getUiRect 会把旋转后的物理坐标转回逻辑横屏坐标，点选、伤害飘字、连线与特效坐标仍对齐；横屏的辣椒技弹层把角色大招与职业怒气技两个选项并排缩小，两个都完整位于390高逻辑视口内可直接点击。首页与选秀在横屏下仍可正常上下滚动。",
    "海狗结伙：结伙是绿色增益状态，记录施加它的炸弹黑（海狗）。携带者每次完成攻击后，由炸弹黑追击该次攻击的主目标一次普通攻击；不要求目标颜色，不追击副目标，一次攻击只触发一次，追击不会递归触发结伙；来源倒下或不在场时不触发。",
    "「命中↓x」与「闪避↑x」按命中判定处理：每次攻击前掷 d6，若点数 ≤（攻击者命中↓＋目标闪避↑）×6（四舍五入，合计上限 90%），整次攻击被闪避，不造成伤害，也不触发受击类效果；多目标攻击的每个目标分别判定一次命中。",
    "部分长描述按最贴近字面的方式实现：密探「欢乐」是 3 回合共鸣，每回合按敌方全体鸟已损生命总和的 1/6 换算骰子公式后掷骰判定回复，不向上取整、不保底、不计旗帜；祭司「天使的触摸」普通攻击使目标每次受击时让攻击者掷 0/4 回复（蓄力版仍让攻击者回复 1 点）；神射手「伏击」选中的友方只要受到直接攻击命中（溅射与传导伤害不算）就触发神射手半伤普通反击，替神射手承伤仍有效且不要求必须正在承伤。",
    "本轮三条规则澄清：红石头卫兵技能与怒气技正名为「先祖保佑」「先祖保佑·怒」，其状态及怒气技附带的反伤均持续3回合；神射手伏击在选中的友方受到直接攻击时即反击（溅射、连环闪电传导不算，致死攻击仍触发），不再只限替神射手承受伤害；满血也能被治疗，实际回血为0时不显示+0飘字但仍发出治疗事件并触发精灵锁链，按本次治疗量（有实际回血时按实际值）向相连的受伤目标传导，且不会二次递归。",
    "最新两条修正：① 旗帜每次受到治疗（包括精灵锁链传导，哪怕只有 1 点）都把治疗量按骰子公式减半并掷 d6：3 点→1/3（掷 1–3 回 2 点，掷 4–6 回 1 点），1 点→0/3（掷 1–3 回 1 点，掷 4–6 回 0 点）；不是先判定通过再固定减半。② 狂暴者「狂暴·怒」改为：自身受到 5 点伤害（最多扣到剩余 1 点生命，1 点生命时不自伤），敌方全体（含旗帜）各受到 2 点伤害，然后选择一个敌人立即进行蓄力普攻；自伤与全体伤害照常累计怒气，蓄力普攻按此时队伍怒气的每 2 点 +0/1 加成结算。",
    "2026-12正式平衡调整：①红系：武士怒气主/其余免伤2回合；守卫者蓄力1×3/0，怒气三目标1×1/2并新增全队免伤1/6(4回合、不可驱散)，复仇者蓄力1×2/5、怒气不可驱散嘲讽+1/3免伤改2回合(反击1回合)，骑士蓄力1×3/1、怒气三目标1×1/2。②幻术大师普攻火花传递1/6，蓄力火花仍1/3。③女巫蓄力2×1/0，吸血改为2次0/4。④贵妇蓄力1×2/4并先给最高生命友方回1血再施加不可驱散嘲讽；⑤诗人怒气新增净化己方全体；⑥祭司普攻受击回血1/0→0/4(蓄力仍1/0)。⑦宝藏猎手回退蓄力判定成功或必定回退时，如果目标没有蓄力则获得「焦躁」（无法蓄力，仍可普攻/用技能）：普攻2回合、蓄力3回合；若目标已有蓄力则只取消蓄力，不施加焦躁。⑧神射手普攻追击标记0/3，蓄力齐射改为5次各1×0/4、标记与追击均为0/3。",
    "视频第二期中的装备系统需要额外的装备牌，而用户提供的 7 张照片只有小鸟面板与 30 张职业牌；按用户最新说明，本阶段暂不实现装备。2v2（双人各控 2 鸟、旗帜 80 血）也未纳入默认对局。",
    "本作是非商业同人改编。规则、职业名称与手写卡面归原视频作者与用户所有；网页中的鸟、旗帜、骰子及界面插画为本页原创 SVG。"
  ];

  const UI = {
    screen: "home",
    mode: "ai",
    state: null,
    rng: null,
    draft: null,
    draftRng: null,
    selectedUnitId: null,
    pending: null,
    allocation: null,
    ultUnitId: null,
    aiThinking: false,
    aiRunId: 0,
    lastDice: null,
    logRendered: -1,
    resultShown: false,
    online: null,
    passAction: null,
    confirmAction: null,
    codex: { tab: "classes", color: "all", detailId: null, photo: null },
    rulesTab: "base",
    prefs: { sound: true }
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function photoUrl(rel) {
    return (PHOTO_DATA && PHOTO_DATA[rel]) || "assets/" + rel;
  }

  function newSeed() {
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        const buf = new Uint32Array(1);
        window.crypto.getRandomValues(buf);
        return (buf[0] ^ (Date.now() & 0xffffffff)) >>> 0 || 1;
      }
    } catch (error) {
      /* ignore */
    }
    return ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ───────────────────────────── 音效（WebAudio 合成） ───────────────────────────── */
  let audioContext = null;

  function audioTone(freq, duration, type, delay, volume, endFreq) {
    if (!audioContext) return;
    const start = audioContext.currentTime + (delay || 0);
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume || 0.05), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function playSound(kind) {
    if (!UI.prefs.sound) return;
    try {
      if (!audioContext) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioContext = new Ctx();
      }
      if (audioContext.state === "suspended") audioContext.resume();
    } catch (error) {
      return;
    }
    if (kind === "click") {
      audioTone(390, 0.04, "sine", 0, 0.025, 310);
    } else if (kind === "dice") {
      audioTone(740, 0.045, "square", 0, 0.018, 520);
      audioTone(610, 0.05, "square", 0.07, 0.016, 430);
    } else if (kind === "hit") {
      audioTone(155, 0.16, "sawtooth", 0, 0.06, 72);
      audioTone(86, 0.19, "square", 0.01, 0.028, 48);
    } else if (kind === "heal") {
      audioTone(480, 0.18, "sine", 0, 0.04, 760);
      audioTone(650, 0.2, "sine", 0.1, 0.03, 920);
    } else if (kind === "win") {
      [523, 659, 784, 1046].forEach((freq, index) => audioTone(freq, 0.22, "triangle", index * 0.12, 0.055));
    } else if (kind === "lose") {
      [330, 277, 220, 165].forEach((freq, index) => audioTone(freq, 0.28, "triangle", index * 0.14, 0.045));
    }
  }

  function loadPrefs() {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) Object.assign(UI.prefs, JSON.parse(raw));
    } catch (error) {
      /* file:// storage may be unavailable */
    }
  }

  function savePrefs() {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(UI.prefs));
    } catch (error) {
      /* ignore */
    }
  }

  function updateSoundButton() {
    const button = $("#btn-sound");
    if (!button) return;
    button.innerHTML = Art.icon(UI.prefs.sound ? "sound" : "sound-off", 18);
    const title = UI.prefs.sound ? "关闭音效" : "开启音效";
    button.title = title;
    button.setAttribute("aria-label", title);
  }

  /* ───────────────────────────── 页面与通用弹层 ───────────────────────────── */

  function setScreen(name) {
    UI.screen = name;
    document.body.dataset.screen = name;
    if (name !== "battle") document.documentElement.classList.remove("force-landscape");
    $$(".screen").forEach((section) => section.classList.toggle("is-active", section.id === `screen-${name}`));
  }

  function exitForcedLandscape() {
    const rootElement = document.documentElement;
    if (!rootElement.classList.contains("force-landscape")) return;
    rootElement.classList.remove("force-landscape");
    if (document.fullscreenElement && document.exitFullscreen) {
      try { document.exitFullscreen().catch(() => {}); } catch (error) { /* ignore */ }
    }
    if (UI.state) renderBattle();
    toast("已退出网页横屏。");
  }

  function handleViewportChange() {
    const rootElement = document.documentElement;
    if (rootElement.classList.contains("force-landscape") && window.innerWidth > window.innerHeight && window.innerHeight <= 650) {
      rootElement.classList.remove("force-landscape");
      if (UI.state) renderBattle();
      return;
    }
    if (UI.state) renderLinkOverlay();
  }

  async function enterLandscapeMode() {
    const rootElement = document.documentElement;
    if (rootElement.classList.contains("force-landscape")) return;
    let nativeLocked = false;
    try {
      if (rootElement.requestFullscreen && !document.fullscreenElement) await rootElement.requestFullscreen();
    } catch (error) { /* fullscreen may be blocked in an in-app browser */ }
    try {
      if (window.screen && screen.orientation && typeof screen.orientation.lock === "function") {
        await screen.orientation.lock("landscape");
        nativeLocked = true;
      }
    } catch (error) { /* iOS / in-app browsers: fall through to in-page rotation */ }
    if (nativeLocked) {
      toast("已切换到横屏全屏，三只鸟会同时显示。");
      return;
    }
    // 应用内浏览器常见：系统禁止物理旋转或全屏方向锁。直接把整个页面顺时针旋转成横屏。
    rootElement.classList.add("force-landscape");
    if (UI.state) renderBattle();
    toast("已切换为网页横屏：请横置手机查看（若方向相反，换另一侧即可）。");
  }

  function anyModalOpen() {
    return $$(".modal-root").some((modal) => !modal.hidden);
  }

  function syncBodyLock() {
    document.body.classList.toggle("modal-open", anyModalOpen());
  }

  function showModalRoot(html, size) {
    const panel = $("#modal-panel");
    $("#modal-content").innerHTML = html;
    if (size) panel.dataset.size = size;
    else delete panel.dataset.size;
    $("#modal-root").hidden = false;
    syncBodyLock();
  }

  function closeModalRoot() {
    $("#modal-root").hidden = true;
    $("#modal-content").innerHTML = "";
    delete $("#modal-panel").dataset.size;
    UI.confirmAction = null;
    syncBodyLock();
  }

  function hideTopModal(id) {
    const modal = $(id);
    if (!modal) return;
    modal.hidden = true;
    syncBodyLock();
  }

  function closeAllTopModals() {
    ["#ult-modal", "#allocation-modal", "#pass-modal", "#result-modal"].forEach((id) => {
      const modal = $(id);
      if (modal) modal.hidden = true;
    });
    UI.allocation = null;
    UI.ultUnitId = null;
    UI.passAction = null;
    syncBodyLock();
  }

  function closeEverythingModal() {
    closeModalRoot();
    closeAllTopModals();
  }

  function toast(text) {
    const root = $("#toast-root");
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = text;
    root.appendChild(node);
    setTimeout(() => node.remove(), 3000);
  }

  function shakeElement(element) {
    if (!element) return;
    element.classList.remove("is-shake");
    void element.offsetWidth;
    element.classList.add("is-shake");
    setTimeout(() => element.classList.remove("is-shake"), 350);
  }

  function hydrateStaticIcons() {
    $$("[data-icon]").forEach((el) => {
      el.innerHTML = Art.icon(el.dataset.icon, Number(el.dataset.size) || 20);
    });
  }

  /* ───────────────────────────── 首页 / 模式启动 ───────────────────────────── */

  function goHome() {
    const wasOnline = !!UI.online;
    if (UI.online) cleanupOnline(true);
    closeEverythingModal();
    UI.aiRunId += 1;
    UI.state = null;
    UI.rng = null;
    UI.draft = null;
    UI.selectedUnitId = null;
    UI.pending = null;
    UI.aiThinking = false;
    UI.lastDice = null;
    UI.resultShown = false;
    if (wasOnline) UI.mode = "ai";
    setScreen("home");
    refreshOnlineUi();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function requestGoHome() {
    if (UI.screen === "battle" && UI.state && !UI.state.over) {
      const online = UI.mode === "online" && UI.online;
      showModalRoot(
        `<div class="modal-content"><div class="modal-title-row"><div><span class="eyebrow">离开牌桌</span><h2>要放弃这局对战吗？</h2><p>${online ? "离开会断开联机房间，对手会收到你已离开的提示；当前战局不会保存。" : "当前战局不会保存；已选的阵容和已经掷出的骰子都会消失。"}</p></div></div><div class="modal-actions"><button class="btn btn-ghost" type="button" data-confirm-no>继续对战</button><button class="btn btn-primary" type="button" data-confirm-yes>离开并返回首页</button></div></div>`
      );
      UI.confirmAction = goHome;
      return;
    }
    goHome();
  }

  function startMode(mode) {
    playSound("click");
    UI.aiRunId += 1;
    UI.mode = mode;
    UI.state = null;
    UI.resultShown = false;
    UI.lastDice = null;
    UI.aiThinking = false;
    UI.draftRng = E.createRng(newSeed());
    UI.draft = {
      stage: 0,
      options: AI.dealDraftOptions(UI.draftRng),
      selection: {},
      teams: []
    };
    closeEverythingModal();
    setScreen("draft");
    renderDraft();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* ───────────────────────────── 联机：公共 MQTT 中继 + 房主权威状态 ───────────────────────────── */

  function onlineTransport() {
    return window.HeroesOnline ? window.HeroesOnline.snapshot() : { status: "error", connected: false, room: "", selfId: "", broker: "" };
  }

  function onlineRoomLink(room) {
    return window.HeroesOnline ? window.HeroesOnline.inviteUrl(room) : "";
  }

  function onlineStatusLabel() {
    const o = UI.online;
    const transport = onlineTransport();
    if (!o) return "";
    if (transport.status === "connecting") return "正在连接公共中继…";
    if (transport.status === "reconnecting") return "网络波动 · 正在自动重连…";
    if (transport.status === "error") return "联机组件未能加载";
    if (transport.status !== "online") return "联机已断开";
    if (o.role === "host") {
      if (!o.guestId) return "等待朋友打开邀请链接…";
      return UI.state ? "联机对局中 · 好友已连接" : "好友已加入 · 等待对方提交阵容";
    }
    if (!o.paired) return "正在联系房主…";
    return UI.state ? "联机对局中 · 房主出牌后自动同步" : "已连接房主 · 请选择阵容";
  }

  function updateOnlineBadge() {
    const badge = $("#online-status");
    if (!badge) return;
    if (UI.mode !== "online" || !UI.online) {
      badge.hidden = true;
      badge.innerHTML = "";
      return;
    }
    const o = UI.online;
    const transport = onlineTransport();
    badge.hidden = false;
    badge.innerHTML =
      `<span class="online-badge-dot ${transport.connected ? "is-online" : "is-offline"}"></span>` +
      `<strong>联机</strong><span>${esc(o.room)}</span><span class="online-badge-sep">·</span>` +
      `<span>${o.role === "host" ? "房主" : "挑战者"}</span><span class="online-badge-sep">·</span>` +
      `<span>${esc(onlineStatusLabel())}</span>`;
  }

  function renderOnlinePanel() {
    const panel = $("#online-panel");
    if (!panel) return;
    const o = UI.online;
    if (UI.mode !== "online" || !o || UI.screen !== "draft") {
      panel.hidden = true;
      panel.innerHTML = "";
      return;
    }
    const link = onlineRoomLink(o.room);
    const transport = onlineTransport();
    panel.hidden = false;
    panel.innerHTML =
      `<div class="online-panel-head"><div><span class="eyebrow">联机房间 · ${o.role === "host" ? "房主" : "挑战者"}</span><strong class="online-room-code">${esc(o.room)}</strong></div><span class="online-panel-state"><span class="online-badge-dot ${transport.connected ? "is-online" : "is-offline"}"></span>${esc(onlineStatusLabel())}</span></div>` +
      (o.role === "host"
        ? `<div class="online-invite-row"><input id="online-link-input" class="online-link-input" type="text" readonly value="${esc(link)}" aria-label="邀请链接"><button class="btn btn-primary btn-sm" type="button" data-copy-online-link>${Art.icon("link", 14)} 复制邀请链接</button></div>` +
          `<p class="online-panel-note">把邀请链接发给朋友；对方在手机或电脑上点开后会自动进入本房间。网页在 GitHub Pages，房间消息经公共 MQTT 中继转发。</p>`
        : `<p class="online-panel-note">你通过邀请链接加入了房间。选好三只鸟并提交后，等待房主开始对战；房主每次操作会自动同步到本页。网页在 GitHub Pages，房间消息经公共 MQTT 中继转发。</p>`);
    updateOnlineBadge();
  }

  function refreshOnlineUi() {
    renderOnlinePanel();
    updateOnlineBadge();
  }

  function stopGuestPing() {
    if (UI.online && UI.online.pingTimer) {
      clearInterval(UI.online.pingTimer);
      UI.online.pingTimer = null;
    }
  }

  function clearGuestReliability(o) {
    if (!o) return;
    if (o.intentTimer) clearInterval(o.intentTimer);
    if (o.teamTimer) clearInterval(o.teamTimer);
    o.intentTimer = null;
    o.teamTimer = null;
    o.pendingIntent = null;
  }

  function startGuestPing() {
    const o = UI.online;
    if (!o || o.role !== "guest") return;
    stopGuestPing();
    const hello = () => {
      if (UI.online !== o || o.paired) return;
      const transport = onlineTransport();
      if (transport.status === "online") window.HeroesOnline.send({ type: "guest_hello", room: o.room });
    };
    hello();
    o.pingTimer = setInterval(hello, 2100);
  }

  function cleanupOnline(notify) {
    if (UI.online) {
      if (UI.online.ackTimer) clearTimeout(UI.online.ackTimer);
      clearGuestReliability(UI.online);
    }
    stopGuestPing();
    if (UI.online && window.HeroesOnline) {
      try { window.HeroesOnline.leave({ notify: !!notify }); } catch (error) { /* ignore */ }
    }
    UI.online = null;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("room")) {
        url.searchParams.delete("room");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch (error) { /* ignore */ }
    refreshOnlineUi();
  }

  function handleOnlineStatus(snapshot) {
    const o = UI.online;
    if (!o) return;
    o.transportStatus = snapshot.status;
    if (UI.screen === "draft" && (!UI.draft || !UI.draft.options || o.waiting)) renderDraft();
    else refreshOnlineUi();
  }

  function handleOnlineOpen() {
    const o = UI.online;
    if (!o) return;
    if (o.role === "host") {
      if (UI.state) broadcastOnlineState([], "sync");
      else if (o.guestId && o.guestOptions) {
        window.HeroesOnline.send({ type: "draft", to: o.guestId, options: o.guestOptions, rev: o.draftRev });
      }
    } else {
      o.paired = false;
      startGuestPing();
    }
    refreshOnlineUi();
  }

  function makeOnlineDraft(options, stage) {
    return { stage: stage == null ? 0 : stage, options, selection: {}, teams: [] };
  }

  function startOnlineHost() {
    if (window.__ABH_OFFLINE_FILE__) {
      toast("离线单文件无法联机；请打开 GitHub Pages 在线版。");
      return;
    }
    if (!window.HeroesOnline) {
      toast("联机组件未能加载，请刷新页面重试。");
      return;
    }
    UI.aiRunId += 1;
    UI.mode = "online";
    UI.state = null;
    UI.rng = null;
    UI.draftRng = null;
    UI.resultShown = false;
    UI.lastDice = null;
    UI.aiThinking = false;
    UI.online = {
      role: "host",
      room: window.HeroesOnline.makeRoomCode(),
      hostOptions: AI.dealDraftOptions(E.createRng(newSeed())),
      guestOptions: AI.dealDraftOptions(E.createRng(newSeed())),
      guestId: null,
      localTeam: null,
      remoteTeam: null,
      waiting: false,
      busy: false,
      paired: true,
      rev: 0,
      draftRev: 1,
      stateToken: "",
      pingTimer: null,
      ackTimer: null,
      ackAttempts: 0,
      lastStatePacket: null,
      lastGuestOpId: null
    };
    UI.draft = makeOnlineDraft(UI.online.hostOptions, 0);
    closeEverythingModal();
    setScreen("draft");
    renderDraft();
    window.scrollTo({ top: 0, behavior: "auto" });
    try {
      window.HeroesOnline.connect({
        room: UI.online.room,
        onOpen: handleOnlineOpen,
        onMessage: handleOnlineMessage,
        onStatus: handleOnlineStatus
      });
    } catch (error) {
      toast(error.message || "无法连接联机房间。");
      cleanupOnline(false);
      UI.mode = "ai";
      setScreen("home");
      return;
    }
    refreshOnlineUi();
  }

  function joinOnlineRoom(value) {
    if (window.__ABH_OFFLINE_FILE__) {
      toast("离线单文件无法联机；请打开 GitHub Pages 在线版。");
      return false;
    }
    if (!window.HeroesOnline) {
      toast("联机组件未能加载，请刷新页面重试。");
      return false;
    }
    const room = window.HeroesOnline.normalizeRoom(value);
    if (!window.HeroesOnline.validRoom(room)) {
      toast("房间号或邀请链接无效。请粘贴完整的邀请链接。");
      return false;
    }
    UI.aiRunId += 1;
    UI.mode = "online";
    UI.state = null;
    UI.rng = null;
    UI.draftRng = null;
    UI.resultShown = false;
    UI.lastDice = null;
    UI.aiThinking = false;
    UI.draft = null;
    UI.online = {
      role: "guest",
      room,
      hostOptions: null,
      guestOptions: null,
      hostId: null,
      guestId: null,
      localTeam: null,
      remoteTeam: null,
      waiting: false,
      busy: false,
      paired: false,
      rev: 0,
      draftRev: 0,
      stateToken: "",
      pingTimer: null,
      pendingIntent: null,
      intentTimer: null,
      teamTimer: null,
      opSeq: 0
    };
    closeEverythingModal();
    setScreen("draft");
    renderDraft();
    window.scrollTo({ top: 0, behavior: "auto" });
    try {
      window.HeroesOnline.connect({
        room,
        onOpen: handleOnlineOpen,
        onMessage: handleOnlineMessage,
        onStatus: handleOnlineStatus
      });
    } catch (error) {
      toast(error.message || "无法加入联机房间。");
      cleanupOnline(false);
      UI.mode = "ai";
      setScreen("home");
      return false;
    }
    refreshOnlineUi();
    return true;
  }

  function acceptOnlineGuest(guestId) {
    const o = UI.online;
    if (!o || o.role !== "host") return;
    if (o.guestId !== guestId) {
      o.guestId = guestId;
      if (!UI.state) {
        o.remoteTeam = null;
      }
    }
    if (UI.state) {
      broadcastOnlineState([], "sync", guestId);
    } else if (o.guestOptions) {
      window.HeroesOnline.send({ type: "draft", to: guestId, options: o.guestOptions, rev: o.draftRev });
    }
    if (UI.screen === "draft") renderDraft();
    refreshOnlineUi();
  }

  function sendOnlineError(message, to) {
    if (!window.HeroesOnline) return;
    window.HeroesOnline.send({ type: "error", to, message });
  }

  function broadcastOnlineState(events, reason, target) {
    const o = UI.online;
    if (!o || o.role !== "host" || !UI.state || !window.HeroesOnline) return false;
    o.rev = (o.rev || 0) + 1;
    const packet = {
      type: "state",
      token: o.stateToken,
      rev: o.rev,
      reason: reason || "state",
      state: UI.state,
      events: events || [],
      to: target || undefined
    };
    o.lastStatePacket = packet;
    o.ackAttempts = 0;
    if (o.ackTimer) clearTimeout(o.ackTimer);
    o.ackTimer = null;
    const sent = window.HeroesOnline.send(packet);
    scheduleStateAckRetry(o, packet);
    return sent;
  }

  function scheduleStateAckRetry(o, packet) {
    if (o.ackTimer) clearTimeout(o.ackTimer);
    o.ackTimer = setTimeout(() => {
      o.ackTimer = null;
      if (UI.online !== o || o.role !== "host" || !o.lastStatePacket) return;
      if (o.lastStatePacket.token !== packet.token || o.lastStatePacket.rev !== packet.rev) return;
      if ((o.ackAttempts || 0) >= 10) return;
      o.ackAttempts = (o.ackAttempts || 0) + 1;
      window.HeroesOnline.send(packet);
      scheduleStateAckRetry(o, packet);
    }, 2000);
  }

  function sendGuestIntent(intent) {
    const o = UI.online;
    if (!o || o.role !== "guest") return false;
    if (onlineTransport().status !== "online" || !window.HeroesOnline) return false;
    o.opSeq = (o.opSeq || 0) + 1;
    const opId = `${o.room}-${window.HeroesOnline.snapshot().selfId}-${o.opSeq}`;
    const pending = { type: "intent", opId, intent };
    if (!window.HeroesOnline.send(pending)) return false;
    o.pendingIntent = pending;
    if (o.intentTimer) clearInterval(o.intentTimer);
    o.intentTimer = setInterval(() => {
      if (UI.online !== o || !o.pendingIntent || o.pendingIntent.opId !== opId) return;
      if (onlineTransport().status === "online") window.HeroesOnline.send(o.pendingIntent);
    }, 2400);
    return true;
  }

  function applyOnlineSnapshot(state, events) {
    if (!state) return;
    UI.state = state;
    UI.rng = null;
    UI.selectedUnitId = null;
    UI.pending = null;
    UI.allocation = null;
    UI.ultUnitId = null;
    UI.aiThinking = false;
    UI.lastDice = null;
    if (!state.over) UI.resultShown = false;
    closeAllTopModals();
    setScreen("battle");
    window.scrollTo({ top: 0, behavior: "auto" });
    updateLastDice(events || []);
    renderBattle();
    spawnFx(events || []);
    playEventsSound(events || []);
    refreshOnlineUi();
    if (state.over && !UI.resultShown) setTimeout(showResult, 650);
  }

  function hostTryStartOnlineBattle() {
    const o = UI.online;
    if (!o || o.role !== "host" || !o.localTeam || !o.remoteTeam || UI.state) return;
    if (!Array.isArray(o.remoteTeam) || o.remoteTeam.length !== 3) return;
    o.waiting = true;
    UI.draft.teams = [o.localTeam, o.remoteTeam];
    startBattle();
  }

  function hostHandleOnlineIntent(message) {
    const o = UI.online;
    const state = UI.state;
    if (!o || o.role !== "host" || !state || state.over || !message || !message.intent) return;
    if (message.from !== o.guestId) return;
    const intent = message.intent;
    if (message.opId && o.lastGuestOpId === message.opId) {
      // The guest did not see our acknowledgment yet: resend the current authoritative state, never re-apply the intent.
      broadcastOnlineState([], "resync", message.from);
      return;
    }
    if (state.activeSide !== 1) {
      sendOnlineError("还没轮到挑战者行动，已重新同步最新战局。", message.from);
      broadcastOnlineState([], "resync", message.from);
      return;
    }
    if (intent.kind === "endTurn") {
      E.endTurn(state, UI.rng);
      if (message.opId) o.lastGuestOpId = message.opId;
      finishHostAction(state.events.slice(), "end-turn");
      return;
    }
    const unit = state.units.find((item) => item.id === intent.unitId);
    if (!unit || unit.side !== 1) {
      sendOnlineError("无效的行动单位。", message.from);
      broadcastOnlineState([], "resync", message.from);
      return;
    }
    const action = { kind: intent.kind, unitId: intent.unitId, targets: Array.isArray(intent.targets) ? intent.targets.slice() : [] };
    if (intent.allocation) action.allocation = intent.allocation;
    try {
      E.performAction(state, action, UI.rng);
    } catch (error) {
      sendOnlineError(error.message || "行动不合法，请重试。", message.from);
      broadcastOnlineState([], "resync", message.from);
      return;
    }
    if (message.opId) o.lastGuestOpId = message.opId;
    finishHostAction(state.events.slice(), "guest-action");
  }

  function finishHostAction(events, reason) {
    UI.selectedUnitId = null;
    UI.pending = null;
    UI.allocation = null;
    UI.ultUnitId = null;
    hideTopModal("#ult-modal");
    hideTopModal("#allocation-modal");
    updateLastDice(events.slice());
    renderBattle();
    spawnFx(events.slice());
    playEventsSound(events.slice());
    broadcastOnlineState(events.slice(), reason);
    refreshOnlineUi();
    if (UI.state && UI.state.over && !UI.resultShown) setTimeout(showResult, 650);
  }

  function handleOnlineMessage(message) {
    const o = UI.online;
    if (!o || !message || typeof message !== "object") return;
    const transport = onlineTransport();
    if (message.to && message.to !== transport.selfId) return;
    if (message.type === "guest_hello" && o.role === "host") {
      if (message.room && message.room !== o.room) return;
      acceptOnlineGuest(message.from);
      return;
    }
    if (message.type === "draft" && o.role === "guest") {
      o.hostId = message.from;
      o.paired = true;
      stopGuestPing();
      if (!UI.draft || (message.rev != null && message.rev !== o.draftRev)) {
        o.draftRev = message.rev == null ? 1 : message.rev;
        o.localTeam = null;
        o.waiting = false;
        UI.draft = makeOnlineDraft(message.options, 1);
      } else if (message.rev != null) {
        o.draftRev = message.rev;
      }
      renderDraft();
      refreshOnlineUi();
      return;
    }
    if (message.type === "team" && o.role === "host") {
      if (message.from !== o.guestId) return;
      if (!Array.isArray(message.team) || message.team.length !== 3) {
        sendOnlineError("阵容无效，请重新提交。", message.from);
        return;
      }
      o.remoteTeam = message.team;
      hostTryStartOnlineBattle();
      if (UI.screen === "draft") renderDraft();
      refreshOnlineUi();
      return;
    }
    if (message.type === "state_ack" && o.role === "host") {
      if (message.from !== o.guestId) return;
      const packet = o.lastStatePacket;
      if (packet && message.token === packet.token && Number(message.rev) === Number(packet.rev)) {
        if (o.ackTimer) clearTimeout(o.ackTimer);
        o.ackTimer = null;
      }
      return;
    }
    if (message.type === "state" && o.role === "guest") {
      const token = message.token || "legacy";
      const rev = Number(message.rev) || 0;
      if (token === o.stateToken && rev <= (o.rev || 0) && UI.state) {
        window.HeroesOnline.send({ type: "state_ack", token, rev });
        clearGuestReliability(o);
        o.busy = false;
        return;
      }
      if (token !== o.stateToken) {
        o.stateToken = token;
        o.rev = 0;
      }
      o.rev = rev;
      o.hostId = message.from;
      o.paired = true;
      o.busy = false;
      stopGuestPing();
      clearGuestReliability(o);
      applyOnlineSnapshot(message.state, message.events || []);
      window.HeroesOnline.send({ type: "state_ack", token, rev });
      return;
    }
    if (message.type === "intent" && o.role === "host") {
      hostHandleOnlineIntent(message);
      return;
    }
    if (message.type === "error" && o.role === "guest") {
      if (o.hostId && message.from !== o.hostId) return;
      clearGuestReliability(o);
      o.busy = false;
      toast(message.message || "房主没有接受这个行动，请重试。");
      renderBattle();
      refreshOnlineUi();
      return;
    }
    if (message.type === "bye") {
      if (o.role === "host" && message.from === o.guestId) {
        o.guestId = null;
        o.remoteTeam = null;
        o.paired = true;
        if (o.ackTimer) clearTimeout(o.ackTimer);
        o.ackTimer = null;
        o.lastStatePacket = null;
        if (!UI.state) {
          renderDraft();
        }
        toast("对手已离开房间。房主仍可保留房间，等待新的挑战者。");
        refreshOnlineUi();
      } else if (o.role === "guest" && message.from === o.hostId) {
        o.paired = false;
        o.busy = false;
        stopGuestPing();
        clearGuestReliability(o);
        toast("房主已离开，联机房间已关闭。");
        refreshOnlineUi();
        if (UI.screen === "battle") renderBattle();
      }
    }
  }

  function openOnlineModal() {
    if (window.__ABH_OFFLINE_FILE__) {
      toast("离线单文件没有可分享的邀请链接；联机请打开 GitHub Pages 在线版。");
      return;
    }
    showModalRoot(
      `<div class="modal-content online-modal">` +
        `<span class="eyebrow">跨设备联机 · 无需自建服务器</span>` +
        `<h2>和朋友远程开一桌</h2>` +
        `<p class="modal-lead">创建房间后把邀请链接发给朋友，对方在手机或电脑上点开就会进入同一个房间。网页本体由 GitHub Pages 托管；房间消息经公共 MQTT 中继转发，不需要你运行任何服务器。</p>` +
        `<div class="online-modal-grid">` +
          `<button class="btn btn-primary btn-lg online-create-btn" type="button" data-online-create>${Art.icon("users", 18)} 创建房间</button>` +
          `<div class="online-join-box"><label for="online-room-input">已有邀请链接或房间号？</label><div class="online-join-row"><input id="online-room-input" type="text" inputmode="text" autocomplete="off" placeholder="粘贴邀请链接或 12 位房间号"><button class="btn btn-paper" type="button" data-online-join>加入房间</button></div></div>` +
        `</div>` +
        `<p class="online-modal-note">建议双方使用同一版本并保持本页面在前台；手机息屏或切到后台可能会暂停连接，返回页面后会自动重连并同步最新战局。</p>` +
      `</div>`,
      "wide"
    );
    const input = $("#online-room-input");
    if (input) input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        joinOnlineRoom(input.value);
      }
    });
  }

  function renderDraft() {
    const draft = UI.draft;
    const online = UI.mode === "online";
    const o = UI.online;
    if (online) {
      refreshOnlineUi();
      if (!o) return;
      if (!draft || !draft.options) {
        $("#draft-eyebrow").textContent = "联机整备 · 正在连接";
        $("#draft-title").innerHTML = "正在连接房主…<br>连接成功后会自动出现职业牌。";
        $("#draft-grid").innerHTML =
          `<div class="online-wait-card"><span class="online-spinner"></span><strong>等待房主回应</strong>` +
          `<p>房间 ${esc(o.room)} · 请保持本页面打开</p><p class="online-wait-sub">${esc(onlineStatusLabel())}</p></div>`;
        $("#draft-count").innerHTML = "联机房间准备中";
        $("#btn-draft-confirm").disabled = true;
        return;
      }
      if (o.waiting) {
        const waitingTitle = o.role === "host"
          ? (o.guestId ? "阵容已提交，等待挑战者选阵。" : "等待朋友打开邀请链接。")
          : "阵容已提交，等待房主开始对战。";
        $("#draft-eyebrow").textContent = "联机整备 · 阵容已提交";
        $("#draft-title").innerHTML = `${waitingTitle}<br><small>不用关闭页面，开战会自动进入牌桌。</small>`;
        $("#draft-grid").innerHTML =
          `<div class="online-wait-card"><span class="online-spinner"></span><strong>${esc(waitingTitle)}</strong>` +
          `<p>房间 ${esc(o.room)} · ${esc(onlineStatusLabel())}</p><p class="online-wait-sub">双方都提交三鸟阵容后，房主会自动开始对战。</p></div>`;
        $("#draft-count").innerHTML = "已提交 <strong>3</strong> / 3";
        $("#btn-draft-confirm").disabled = true;
        return;
      }
    }
    if (!draft) return;
    const stage = online ? (o && o.role === "guest" ? 1 : 0) : draft.stage;
    $("#draft-eyebrow").textContent = online
      ? `联机整备 · ${o.role === "host" ? "房主" : "挑战者"}`
      : stage === 0 ? "整备阶段 · 玩家一" : "整备阶段 · 玩家二";
    $("#draft-title").innerHTML = online
      ? "联机选阵：<br>选出你的三鸟小队。"
      : stage === 0 ? "每只鸟抽到两个职业，<br>选出你的三鸟小队。" : "轮到玩家二：<br>也选三只鸟，准备开打。";
    const selected = draft.selection;
    const selectedCount = Object.keys(selected).length;
    const html = draft.options
      .map((entry) => {
        const bird = D.birdsById[entry.birdId];
        const color = D.COLORS[bird.color];
        const current = selected[bird.id] || null;
        const buttons = entry.classIds
          .map((classId) => {
            const cls = D.byId[classId];
            const active = current === classId;
            return (
              `<button class="draft-class-btn${active ? " is-active" : ""}" type="button" data-draft-bird="${bird.id}" data-draft-class="${cls.id}" aria-pressed="${active}" title="${esc(cls.raw)}">` +
              `<span class="cls-top"><span class="cls-name">${esc(cls.name)}</span><span class="cls-color">${color.name}</span></span>` +
              `<span class="cls-role">${esc(cls.role)}</span>` +
              `<span class="cls-moves">${esc(cls.attack.name)} · ${esc(cls.skill.name)}</span>` +
              `</button>`
            );
          })
          .join("");
        return (
          `<article class="draft-card color-${bird.color}${current ? " is-selected" : ""}" style="--c-ink:${color.ink};--c-bright:${color.bright};--c-soft:${color.soft};--c-bg:${color.bg}">` +
          `<span class="draft-check" aria-hidden="true">✓</span>` +
          `<div class="draft-bird-head"><div class="draft-avatar">${Art.birdSvg(bird.id)}</div><div class="draft-bird-name"><h3>${esc(bird.name)}</h3><p>${esc(bird.title)}</p><span class="draft-hp">${Art.icon("heart", 13)} ${bird.hp} 点生命</span></div></div>` +
          `<p class="draft-quote">「${esc(bird.motto)}」</p>` +
          `<div class="draft-class-options">${buttons}</div>` +
          `</article>`
        );
      })
      .join("");
    $("#draft-grid").innerHTML = html;
    $("#draft-count").innerHTML = `已选 <strong>${selectedCount}</strong> / 3`;
    $("#btn-draft-confirm").disabled = selectedCount !== 3 || (online && (!o || o.waiting));
  }

  function handleDraftChoice(button) {
    const birdId = button.dataset.draftBird;
    const classId = button.dataset.draftClass;
    const selection = UI.draft.selection;
    const current = selection[birdId];
    if (current === classId) {
      delete selection[birdId];
    } else if (!current && Object.keys(selection).length >= 3) {
      toast("队伍最多 3 只鸟，先取消一只再换。");
      playSound("click");
      return;
    } else {
      selection[birdId] = classId;
    }
    playSound("click");
    renderDraft();
  }

  function chosenTeam() {
    const selection = UI.draft.selection;
    return UI.draft.options
      .filter((entry) => selection[entry.birdId])
      .map((entry) => ({ birdId: entry.birdId, classId: selection[entry.birdId] }));
  }

  function confirmDraft() {
    if (Object.keys(UI.draft.selection).length !== 3) {
      toast("还差一点：恰好选满 3 只鸟才能出发。");
      return;
    }
    const team = chosenTeam();
    playSound("click");
    if (UI.mode === "online") {
      const o = UI.online;
      if (!o || o.waiting) return;
      if (onlineTransport().status !== "online") {
        toast("网络还没有连上，请稍等片刻再提交阵容。");
        return;
      }
      if (!window.HeroesOnline.send({ type: "team", team })) {
        toast("网络正在重连，请稍后再提交阵容。");
        return;
      }
      o.localTeam = team;
      o.waiting = true;
      if (o.role === "guest") {
        if (o.teamTimer) clearInterval(o.teamTimer);
        o.teamTimer = setInterval(() => {
          if (UI.online !== o || !o.waiting || UI.state) return;
          if (onlineTransport().status === "online") window.HeroesOnline.send({ type: "team", team: o.localTeam });
        }, 2500);
      }
      refreshOnlineUi();
      if (o.role === "host") hostTryStartOnlineBattle();
      if (UI.screen === "draft") renderDraft();
      return;
    }
    UI.draft.teams[UI.draft.stage] = team;
    if (UI.draft.stage === 0) {
      if (UI.mode === "ai") {
        UI.draft.teams[1] = AI.autoDraft(UI.draftRng);
        startBattle();
      } else {
        UI.passAction = () => {
          hideTopModal("#pass-modal");
          UI.draft.stage = 1;
          UI.draft.options = AI.dealDraftOptions(UI.draftRng);
          UI.draft.selection = {};
          renderDraft();
          window.scrollTo({ top: 0, behavior: "auto" });
        };
        showPassModal();
      }
    } else {
      startBattle();
    }
  }

  function showPassModal() {
    $("#pass-content").innerHTML =
      `<div class="pass-art">${Art.birdSvg("blue")}</div>` +
      `<div class="pass-body"><span class="eyebrow">双人同屏 · 轮流整备</span><h2 id="pass-title">把屏幕交给玩家二</h2>` +
      `<p>玩家一已经藏好了自己的三鸟阵容。请玩家二接手，抽职业牌、选三只鸟，然后由玩家一先手开打。</p>` +
      `<button class="btn btn-primary btn-lg" type="button" data-pass-next>玩家二准备好了 <span>→</span></button></div>`;
    $("#pass-modal").hidden = false;
    syncBodyLock();
  }

  function startBattle() {
    const teams = UI.draft.teams;
    if (!teams[0] || !teams[1]) return;
    const onlineHost = UI.mode === "online" && UI.online && UI.online.role === "host";
    UI.aiRunId += 1;
    UI.state = E.createGame({
      playerTeam: teams[0],
      enemyTeam: teams[1],
      mode: UI.mode,
      seed: newSeed()
    });
    UI.rng = E.createRng(newSeed());
    UI.selectedUnitId = null;
    UI.pending = null;
    UI.allocation = null;
    UI.ultUnitId = null;
    UI.aiThinking = false;
    UI.lastDice = null;
    UI.logRendered = -1;
    UI.resultShown = false;
    closeAllTopModals();
    if (onlineHost) {
      UI.online.stateToken = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      UI.online.rev = 0;
      UI.online.busy = false;
      UI.online.waiting = true;
    }
    E.autoAdvanceIfNeeded(UI.state, UI.rng);
    setScreen("battle");
    window.scrollTo({ top: 0, behavior: "auto" });
    renderBattle();
    if (onlineHost) {
      broadcastOnlineState(UI.state.events.slice(), "start");
      refreshOnlineUi();
    }
    toast(onlineHost ? "联机对战开始：房主先手，第一回合只能行动 1 只鸟。" : "你先手！第一回合只能先行动 1 只鸟。");
    maybeScheduleAI();
  }

  /* ───────────────────────────── 选秀后的提示 ───────────────────────────── */

  function sideTitle(side) {
    if (UI.mode === "hotseat") return side === 0 ? "玩家一" : "玩家二";
    if (UI.mode === "online") return UI.online && side === (UI.online.role === "guest" ? 1 : 0) ? "我方" : "对手";
    return side === 0 ? "我方" : "电脑";
  }

  function shortSide(side) {
    if (UI.mode === "online") return UI.online && side === (UI.online.role === "guest" ? 1 : 0) ? "我方" : "对手";
    return side === 0 ? "我方" : UI.mode === "hotseat" ? "玩家二" : "对手";
  }

  function isHumanSide(side) {
    if (UI.mode === "hotseat") return true;
    if (UI.mode === "online") return !!UI.online && side === (UI.online.role === "guest" ? 1 : 0);
    return side === 0;
  }

  /* ───────────────────────────── 对战渲染 ───────────────────────────── */

  function renderBattle() {
    if (!UI.state) return;
    ensureSelection();
    const guestView = UI.mode === "online" && UI.online && UI.online.role === "guest";
    const bottomSide = guestView ? 1 : 0;
    const topSide = 1 - bottomSide;
    renderHud(bottomSide, 0);
    renderHud(topSide, 1);
    renderUnits(bottomSide, 0);
    renderUnits(topSide, 1);
    renderArenaMeta();
    renderDiceStage();
    renderActionPanel();
    renderLog(false);
    renderLinkOverlay();
    updateOnlineBadge();
  }

  function ensureSelection() {
    const state = UI.state;
    if (!state || state.over) {
      UI.selectedUnitId = null;
      return;
    }
    if (!isHumanSide(state.activeSide)) {
      UI.selectedUnitId = null;
      return;
    }
    if (UI.pending) {
      const actor = state.units.find((u) => u.id === UI.pending.unitId);
      if (actor && E.canUnitAct(state, actor) && actor.side === state.activeSide) return;
      UI.pending = null;
      UI.allocation = null;
    }
    let selected = state.units.find((u) => u.id === UI.selectedUnitId);
    if (!selected || selected.side !== state.activeSide || !E.canUnitAct(state, selected)) {
      const eligible = E.eligibleUnits(state);
      UI.selectedUnitId = eligible.length ? eligible[0].id : null;
    }
  }

  function getPendingPrompt() {
    if (!UI.pending || !UI.state) return [];
    const state = UI.state;
    const actor = state.units.find((u) => u.id === UI.pending.unitId);
    if (!actor) return { done: true, step: null, validTargets: [], total: UI.pending.chosen.length, groupStart: 0, multiAttack: false };
    return E.getTargetPrompt(state, actor, UI.pending.spec, UI.pending.kind, UI.pending.chosen);
  }

  function getPendingValidTargets() {
    const prompt = getPendingPrompt();
    return ((prompt && prompt.validTargets) || []).map((t) => t.id);
  }

  function linkTurnsLeft(link) {
    const state = UI.state;
    if (!state || !link) return 0;
    return Math.max(1, Math.floor((Number(link.expiresAfter || 0) - state.turn + 1) / 2));
  }

  function linkChipMarkup(unit) {
    const state = UI.state;
    if (!state || !state.links || !state.links.length) return "";
    const links = state.links.filter((link) => link.a === unit.id || link.b === unit.id);
    if (!links.length) return "";
    const others = [];
    links.forEach((link) => {
      const otherId = link.a === unit.id ? link.b : link.a;
      if (otherId === unit.id) return;
      const other = E.getTarget(state, otherId);
      if (other && !others.some((item) => item.id === other.id)) others.push(other);
    });
    const turns = Math.max(...links.map(linkTurnsLeft));
    const names = others.map((other) => other.name).join("、");
    const tip = `精灵锁链：与${names || "友方"}相连。任意一方被治疗时，另一方也会回复等量生命（并沿锁链继续传递）。剩余约 ${turns} 回合。`;
    const label = links.length === 1
      ? `精灵锁链 · ${others[0] ? others[0].name : "友方"} · ${turns}回合`
      : `精灵锁链 · 连接 ${links.length} 条 · ${turns}回合`;
    return `<span class="link-chip" data-link-chip="${esc(unit.id)}" data-link-turns="${turns}" title="${esc(tip)}">${Art.icon("link", 11)}<span>${esc(label)}</span></span>`;
  }

  /**
   * 有些手机应用内浏览器不接受全屏/方向锁，也不跟随物理横屏旋转页面。
   * 这时给 <html> 加 force-landscape，用 CSS 把整个 body 顺时针旋转 90°。
   * getBoundingClientRect() 在旋转后返回的是物理视口坐标，而 fx-layer / link-overlay
   * 位于旋转后的 body 坐标系里，所以动画坐标要先转回逻辑横屏坐标。
   */
  function isForcedLandscape() {
    return document.documentElement.classList.contains("force-landscape");
  }

  function getUiRect(element) {
    const rect = element.getBoundingClientRect();
    if (!isForcedLandscape()) return rect;
    const width = rect.height;
    const height = rect.width;
    const left = rect.top;
    const top = window.innerWidth - rect.right;
    return { left, top, width, height, right: left + width, bottom: top + height };
  }

  function getFxViewport() {
    return isForcedLandscape()
      ? { width: window.innerHeight, height: window.innerWidth }
      : { width: window.innerWidth, height: window.innerHeight };
  }

  function renderLinkOverlay() {
    const overlay = $("#link-overlay");
    if (!overlay) return;
    overlay.innerHTML = "";
    const state = UI.state;
    if (!state || !state.links || !state.links.length) return;
    const box = getUiRect(overlay);
    if (!box.width || !box.height) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "link-lines");
    svg.setAttribute("width", String(box.width));
    svg.setAttribute("height", String(box.height));
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const anchors = new Map();
    const anchorFor = (id) => {
      if (anchors.has(id)) return anchors.get(id);
      const el = elementForTarget(id);
      if (!el) return null;
      const rect = getUiRect(el);
      const flag = id.startsWith("flag_");
      const point = {
        x: rect.left + rect.width / 2 - box.left,
        y: (flag ? rect.top + Math.min(30, rect.height * 0.38) : rect.bottom - Math.min(22, rect.height * 0.16)) - box.top
      };
      anchors.set(id, point);
      return point;
    };
    state.links.forEach((link, index) => {
      const a = anchorFor(link.a);
      const b = anchorFor(link.b);
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const bend = Math.min(80, Math.max(26, length * 0.1)) * (index % 2 ? 1 : -1);
      const cx = (a.x + b.x) / 2 - (dy / length) * bend;
      const cy = (a.y + b.y) / 2 + (dx / length) * bend;
      const path = document.createElementNS(ns, "path");
      path.setAttribute("class", "link-line");
      path.setAttribute("d", `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      path.style.setProperty("--link-delay", `${(index % 6) * -110}ms`);
      path.dataset.linkA = link.a;
      path.dataset.linkB = link.b;
      svg.appendChild(path);
      [a, b].forEach((point) => {
        const dot = document.createElementNS(ns, "circle");
        dot.setAttribute("class", "link-node");
        dot.setAttribute("cx", point.x.toFixed(1));
        dot.setAttribute("cy", point.y.toFixed(1));
        dot.setAttribute("r", "4.5");
        svg.appendChild(dot);
      });
    });
    overlay.appendChild(svg);
  }

  function renderHud(side, slot) {
    const state = UI.state;
    const target = $(slot === 0 ? "#hud-player" : "#hud-enemy");
    const flag = state.flags[side];
    const valid = getPendingValidTargets();
    const isChosen = UI.pending && UI.pending.chosen.includes(flag.id);
    const targetable = valid.includes(flag.id);
    const hpPct = Math.max(0, Math.min(100, (flag.hp / flag.maxHp) * 100));
    const rage = state.rage[side];
    const flagStatuses = flag.statuses || [];
    const flagShown = flagStatuses.slice(0, 4);
    const flagStatusHtml =
      flagShown.map((status, index) => statusChip(status, flag, index)).join("") +
      (flagStatuses.length > flagShown.length
        ? `<span class="status-chip more" title="${esc(flagStatuses.slice(4).map((status) => `${E.statusLabel(status)}（剩余 ${E.statusTurnsLeft(state, flag, status)} 回合）`).join("、"))}">+${flagStatuses.length - flagShown.length}</span>`
        : "");
    const flagLinkHtml = linkChipMarkup(flag);
    target.innerHTML =
      `<div class="team-hud-side">` +
      `<button class="flag-hud${targetable ? " is-targetable" : ""}${isChosen ? " is-chosen" : ""}" type="button" data-target-id="${flag.id}" aria-label="${esc(shortSide(side))}旗帜，生命 ${flag.hp}/${flag.maxHp}${targetable ? "，可设为当前目标" : ""}">` +
      `${Art.flagSvg(side)}` +
      `<span class="flag-info"><span class="flag-name-row"><span>${esc(shortSide(side))}旗帜</span><strong>${flag.hp}<small>/${flag.maxHp}</small></strong></span><span class="flag-bar"><i style="width:${hpPct}%"></i></span>${flagLinkHtml || flagStatusHtml ? `<span class="flag-statuses">${flagLinkHtml}${flagStatusHtml}</span>` : ""}</span>` +
      `</button>` +
      `<div class="rage-hud${rage >= E.RAGE_MAX ? " is-ready" : ""}" title="造成或受到伤害都会获得怒气；满 30 可消耗整管使用一次辣椒技。">` +
      `<span class="rage-chili">${Art.icon("flame", 15)}</span>` +
      `<div class="rage-body"><div class="rage-row"><span>怒气${rage >= E.RAGE_MAX ? " · 辣椒成熟" : ""}</span><strong>${rage}/${E.RAGE_MAX}</strong></div><div class="rage-bar"><i style="width:${Math.max(0, Math.min(100, (rage / E.RAGE_MAX) * 100))}%"></i></div></div>` +
      `</div>` +
      `</div>`;
  }

  function statusChip(status, target, index) {
    const isControl = status.type === "stun" || status.type === "freeze";
    const isBuff = E.isBuffStatus(status, target);
    const cls = isControl ? "control" : isBuff ? "buff" : "debuff";
    const label = E.statusLabel(status);
    const turns = target && UI.state ? E.statusTurnsLeft(UI.state, target, status) : null;
    const tip = `${label.replace("·固", "")}${status.undispellable ? "（不可驱散）" : ""}${turns ? ` · 剩余 ${turns} 回合` : ""} · 点击查看具体效果`;
    const lock = status.undispellable ? `<span class="status-chip-lock" aria-hidden="true">${Art.icon("lock", 11)}</span>` : "";
    const count = turns ? `<span class="status-count">${turns}回合</span>` : "";
    const attrs = target && index != null ? ` role="button" tabindex="0" data-status-unit="${esc(target.id)}" data-status-index="${index}" aria-label="${esc(`${label}，${tip}`)}"` : "";
    return `<span class="status-chip ${cls}${status.undispellable ? " is-fixed" : ""}" title="${esc(tip)}"${attrs}><span class="status-chip-icon" aria-hidden="true">${Art.statusIcon(status.type, 12)}</span>${lock}${esc(label)}${count}</span>`;
  }

  function unitCardHtml(unit) {
    const state = UI.state;
    const color = D.COLORS[unit.color];
    const cls = D.byId[unit.classId];
    const valid = getPendingValidTargets();
    const targetable = valid.includes(unit.id);
    const selected = UI.selectedUnitId === unit.id;
    const canSelect = !UI.pending && isHumanSide(state.activeSide) && unit.side === state.activeSide && E.canUnitAct(state, unit);
    const controlled = E.isControlled(unit);
    const classes = [
      "unit-card",
      `color-${unit.color}`,
      unit.side === 0 ? "is-ally" : "is-enemy",
      selected ? "is-selected" : "",
      targetable ? "is-targetable" : "",
      canSelect ? "is-selectable" : "",
      unit.down ? "is-down" : "",
      controlled && !unit.down ? "is-stunned" : ""
    ]
      .filter(Boolean)
      .join(" ");
    const style = `--c-ink:${color.ink};--c-bright:${color.bright};--c-soft:${color.soft};--card-bg:${color.bg}`;
    if (unit.down) {
      const reviveLeft = E.reviveTurnsLeft(state, unit);
      const reviveText = reviveLeft > 0 ? `还需 ${reviveLeft} 个己方回合` : "下个己方回合开始时归队";
      return (
        `<button class="${classes}" type="button" data-unit-id="${unit.id}" style="${style}" aria-label="${esc(unit.name)}正在休整，${esc(reviveText)}归队">` +
        `<div class="unit-top"><div class="unit-avatar">${Art.birdSvg(unit.birdId)}</div><div class="unit-ident"><span class="unit-color">${color.name}</span><h3>${esc(unit.name)}</h3><p>${esc(cls.name)}</p></div><div class="unit-pills"><span class="unit-pill down">休整</span></div></div>` +
        `<div class="unit-down-cover"><strong>暂时退场 · 复活倒计时</strong><span class="revive-count">${reviveLeft > 0 ? `还需 <b>${reviveLeft}</b> 个己方回合` : reviveText}</span><span class="revive-sub">每经过一个己方回合倒计时 −1；归队时满血</span></div>` +
        `</button>`
      );
    }
    const pips = [];
    for (let i = 0; i < unit.maxHp; i += 1) pips.push(`<span class="pip${i < unit.hp ? " is-full" : ""}"></span>`);
    const shown = unit.statuses.slice(0, 4);
    const more = unit.statuses.length - shown.length;
    const statusHtml =
      shown.map((status, index) => statusChip(status, unit, index)).join("") +
      (more > 0
        ? `<span class="status-chip more" title="${esc(unit.statuses.slice(4).map((status) => `${E.statusLabel(status)}（剩余 ${E.statusTurnsLeft(state, unit, status)} 回合）`).join("、"))}">+${more}</span>`
        : "");
    const linkHtml = linkChipMarkup(unit);
    const pills = [];
    if (unit.charged) pills.push('<span class="unit-pill charged">⚡ 已蓄力</span>');
    if (controlled) pills.push(`<span class="unit-pill control">${esc(unit.statuses.find((s) => s.type === "stun" || s.type === "freeze").type === "stun" ? "眩晕" : "冰冻")}</span>`);
    if (unit.acted && unit.side === state.activeSide && !state.over) pills.push('<span class="unit-pill acted">已行动</span>');
    if (!unit.acted && unit.side === state.activeSide && !controlled && !state.over) pills.push('<span class="unit-pill ready">可行动</span>');
    let footLeft = `${color.name}色 · ${esc(cls.role)}`;
    let footRight = "";
    if (UI.pending && targetable) {
      footRight = '<span class="foot-ready">点击选为目标</span>';
    } else if (canSelect) {
      footRight = '<span class="foot-ready">点击选择行动</span>';
    } else if (controlled) {
      footRight = '<span class="foot-warn">控制中，本回合无法行动</span>';
    } else if (unit.side === state.activeSide && unit.acted) {
      footRight = '<span>本回合行动完毕</span>';
    } else if (unit.side !== state.activeSide && !UI.pending) {
      footRight = '<span class="foot-inspect">点击查看技能</span>';
    }
    return (
      `<button class="${classes}" type="button" data-unit-id="${unit.id}" style="${style}" title="${unit.side !== state.activeSide && !UI.pending ? "点击查看技能" : ""}" aria-label="${esc(unit.name)}，${esc(cls.name)}，生命 ${unit.hp}/${unit.maxHp}${targetable ? "，可设为当前目标" : ""}${selected ? "，当前选中" : ""}${unit.side !== state.activeSide && !UI.pending ? "，点击查看技能" : ""}">` +
      `<div class="unit-top"><div class="unit-avatar">${Art.birdSvg(unit.birdId)}</div>` +
      `<div class="unit-ident"><span class="unit-color">${color.name}</span><h3>${esc(unit.name)}</h3><p>${esc(cls.name)} · ${esc(cls.role)}</p></div>` +
      `<div class="unit-pills">${pills.join("")}</div></div>` +
      `<div class="unit-hp"><div class="unit-hp-row"><span>生命 <strong>${unit.hp}<small>/${unit.maxHp}</small></strong></span><span>${unit.charged ? "下一次普攻将强化" : `普攻 · ${esc(cls.attack.name)}`}</span></div><div class="hp-pips">${pips.join("")}</div></div>` +
      `<div class="unit-statuses">${linkHtml}${statusHtml}</div>` +
      `<div class="unit-foot"><span>${footLeft}</span>${footRight}</div>` +
      `</button>`
    );
  }

  function renderUnits(side, slot) {
    const target = $(slot === 0 ? "#player-units" : "#enemy-units");
    const units = UI.state.units.filter((u) => u.side === side).sort((a, b) => a.slot - b.slot);
    target.innerHTML = units.map(unitCardHtml).join("");
  }

  function renderArenaMeta() {
    const state = UI.state;
    const round = Math.ceil(state.turn / 2);
    const isHuman = isHumanSide(state.activeSide);
    $("#turn-round").textContent = `第 ${round} 轮 · ${sideTitle(state.activeSide)}行动`;
    let hint = "";
    if (state.over) hint = "对局结束，旗帜已经分出胜负。";
    else if (UI.mode === "online" && UI.online && UI.online.busy) hint = "已发送操作，等待房主结算并同步最新战局…";
    else if (UI.pending) {
      const prompt = getPendingPrompt();
      hint = prompt.done
        ? `「${UI.pending.spec.name}」：确认后释放`
        : `「${UI.pending.spec.name}」：选择目标（已选 ${UI.pending.chosen.length}${prompt.total != null ? ` / ${prompt.total}` : ""}）`;
    }
    else if (!isHuman) hint = UI.mode === "online" ? "等待对手行动…" : "电脑正在观察牌面，准备行动…";
    else if (UI.selectedUnitId) hint = "选择行动：普攻、技能、蓄力，或攒满怒气放辣椒。";
    else hint = "选择一只亮起的鸟开始行动。";
    if (state.links && state.links.length && !state.over) {
      const longest = Math.max(...state.links.map(linkTurnsLeft));
      hint += ` · 精灵锁链生效中：${state.links.length} 条连接（最长还剩 ${longest} 回合）`;
    }
    $("#turn-hint").textContent = hint;
    const strip = $("#arena-strip");
    strip.classList.remove("side-0", "side-1");
    strip.classList.add(`side-${state.activeSide}`);
    const endBtn = $("#btn-end-turn");
    endBtn.disabled = state.over || !isHuman || !!UI.pending || UI.aiThinking || !!(UI.mode === "online" && UI.online && UI.online.busy);
    endBtn.innerHTML = `结束回合 ${Art.icon("arrow-right", 16)}`;
  }

  function renderDiceStage() {
    const stage = $("#dice-stage");
    if (!UI.lastDice) {
      stage.innerHTML = `<div class="dice-idle">${Art.icon("dice", 27)}<span>掷骰结果会出现在这里</span></div>`;
      return;
    }
    const dice = UI.lastDice.dice.slice(0, 9);
    stage.innerHTML =
      `<div class="dice-set">${dice.map((value) => Art.diceFace(value)).join("")}</div>` +
      `<div class="dice-info"><strong>${esc(UI.lastDice.label)}</strong><span>${esc(UI.lastDice.detail)}</span><span><span class="dice-result">${esc(UI.lastDice.result)}</span></span></div>`;
  }

  function renderLog(force) {
    const state = UI.state;
    if (!state) return;
    const logEl = $("#battle-log");
    const count = state.log.length;
    $("#log-count").textContent = `${count} 条`;
    if (!force && UI.logRendered === count) return;
    const entries = state.log.slice(-95);
    logEl.innerHTML = entries.map((entry) => `<div class="log-line ${esc(entry.tone || "info")}">${esc(entry.text)}</div>`).join("");
    UI.logRendered = count;
    logEl.scrollTop = logEl.scrollHeight;
  }

  function targetStepLabel(step, index) {
    const base = step.replace(/Distinct$/, "");
    if (base === "enemy") return index === 0 ? "选攻击目标（敌人或旗帜）" : "再选一个敌人";
    if (base === "ally") return index === 0 ? "选己方目标（小鸟或旗帜）" : "再选一个己方目标";
    if (base === "allyOther") return index === 0 ? "选另一个友方（可为己方旗帜）" : "再选另一个不同的友方";
    return "选择目标";
  }

  function renderTargeting(pending) {
    const state = UI.state;
    const actor = state.units.find((u) => u.id === pending.unitId);
    const idx = pending.chosen.length;
    const prompt = getPendingPrompt();
    const step = prompt.step;
    const chosenHtml = pending.chosen
      .map((id) => {
        const target = E.getTarget(state, id);
        return target ? `<span class="chosen-chip">${esc(target.name)}</span>` : "";
      })
      .join("");
    const isAllAlliesAttack = ((pending.spec.execute) || []).some((item) => item.type === "allAlliesAttack");
    let stepText = step ? targetStepLabel(step, idx) : "";
    if (prompt.actorName && prompt.groupIndex != null) {
      const within = pending.chosen.length - prompt.groupStart + 1;
      stepText = `${prompt.actorName} ${isAllAlliesAttack ? "的普攻" : "的攻击"} · ${prompt.groupSize > 1 ? `第 ${within}/${prompt.groupSize} 个目标` : "选择目标"}`;
    }
    const chips = step ? `<span class="target-step-chip is-current">${idx + 1}. ${esc(stepText)}</span>` : "";
    const tauntActor = prompt.actorId ? state.units.find((u) => u.id === prompt.actorId) || actor : actor;
    const taunters = E.getTaunters(state, tauntActor);
    const protectedTargets = E.getProtectedTauntTargets(state, tauntActor);
    let hint = "点击桌面上带金色高亮描边的小鸟或旗帜。";
    if (step && step.startsWith("ally")) {
      const ownFlag = state.flags[actor.side];
      const flagAlive = ownFlag && ownFlag.hp > 0;
      const flagOffered = prompt.validTargets.some((target) => target.kind === "flag");
      const flagAlreadyChosen = ownFlag && pending.chosen.includes(ownFlag.id);
      hint =
        flagAlive && !flagOffered && !flagAlreadyChosen
          ? "这次技能只能选择己方小鸟，不能选择旗帜。点击己方高亮的小鸟；标有“其他友方”的牌不能指向施放者自己。"
          : "点击己方高亮的小鸟或己方旗帜。标有“其他友方”的牌不能指向施放者自己；旗帜每次受到治疗（含精灵锁链传导）都把治疗量按骰子公式减半并掷 d6（3点→1/3，1点→0/3）。";
    }
    if (step && step.startsWith("enemy")) {
      if (pending.spec.distribute) {
        hint = "先选齐射主目标；选完后会打开齐射选择面板。";
        if (protectedTargets.length) hint += ` 对方 ${protectedTargets.map((u) => u.name).join("、")} 带有「嘲讽」增益：齐射目标中必须优先包含这些目标（主目标可以不是它）。`;
        if (taunters.length) hint += ` 你被 ${taunters.map((u) => u.name).join("、")} 嘲讽：齐射目标中必须优先包含这些来源（主目标可以不是它）。`;
      } else {
        const tauntParts = [];
        if (protectedTargets.length) {
          const names = protectedTargets.map((u) => u.name).join("、");
          tauntParts.push(
            prompt.groupSize > 1
              ? `对方 ${names} 带有「嘲讽」增益：本次多目标攻击的每个目标组必须优先包含这些嘲讽目标；剩余目标位才可选择其他敌人。`
              : `对方 ${names} 带有「嘲讽」增益：本次攻击必须优先指向这些目标。`
          );
        }
        if (taunters.length) {
          const names = taunters.map((u) => u.name).join("、");
          tauntParts.push(
            prompt.groupSize > 1
              ? `你被 ${names} 嘲讽：本次多目标攻击必须优先选择这些来源；只有剩余目标位才可以选择其他敌人。`
              : `你被 ${names} 嘲讽：本次攻击必须优先指向这些来源。`
          );
        }
        if (tauntParts.length) hint = tauntParts.join(" ");
      }
    }
    if (isAllAlliesAttack) hint += " 迅雷打击：依次为每只友方单独选择它这次普攻的目标；不同友方的选择互不影响，可以选同一个目标。";
    if (prompt.multiAttack) {
      hint += " 这张牌是非单体攻击：按顺序提前选好目标（同一段内不能重复；可选目标不足时只选现有目标），全部选完后统一掷骰，每个目标各结算一次。";
    }
    const totalText = prompt.total == null ? "…" : prompt.total;
    return (
      `<div class="targeting-box">` +
      `<span class="eyebrow">${esc(actor.name)} · ${esc(actor.className)}</span>` +
      `<h2>${esc(pending.spec.name)}<span>${idx}/${totalText}</span></h2>` +
      `<p class="target-desc">${esc(pending.spec.desc)}</p>` +
      `<div class="target-steps">${chips}</div>` +
      `<div class="target-chosen">${chosenHtml || '<span class="targeting-hint">还没有选中目标</span>'}</div>` +
      `<p class="targeting-hint">${esc(hint)}</p>` +
      `<button class="btn btn-ghost btn-sm" type="button" data-cancel-target>← 取消选择 <span style="opacity:.55">Esc</span></button>` +
      `</div>`
    );
  }

  function renderConfirmBox(pending) {
    const state = UI.state;
    const actor = state.units.find((u) => u.id === pending.unitId);
    if (!actor) return "";
    return (
      `<div class="targeting-box confirm-box">` +
      `<span class="eyebrow">${esc(actor.name)} · ${esc(actor.className)}</span>` +
      `<h2>${esc(pending.spec.name)}<span>确认</span></h2>` +
      `<p class="target-desc">${esc(pending.spec.desc)}</p>` +
      `<p class="targeting-hint">这个行动不需要选择目标。确认后会消耗 ${esc(actor.name)} 本回合的行动${pending.kind === "ultimate-bird" || pending.kind === "rage-class" ? "与全部 30 点怒气" : ""}。</p>` +
      `<div style="display:flex;flex-wrap:wrap;gap:8px"><button class="btn btn-primary btn-sm" type="button" data-confirm-action>确认释放 <span>→</span></button><button class="btn btn-ghost btn-sm" type="button" data-cancel-target>取消 <span style="opacity:.55">Esc</span></button></div>` +
      `</div>`
    );
  }

  function renderActionPanel() {
    const panel = $("#action-panel");
    const state = UI.state;
    if (!state) {
      panel.innerHTML = "";
      return;
    }
    if (UI.pending) {
      panel.innerHTML = getPendingPrompt().done ? renderConfirmBox(UI.pending) : renderTargeting(UI.pending);
      return;
    }
    if (state.over) {
      panel.innerHTML =
        `<div class="action-idle"><div class="idle-birds">${Art.birdSvg("red")}${Art.birdSvg("yellow")}</div><span class="eyebrow">对局结束</span><h2>旗帜已经倒下</h2><p>看看结算，再换一套阵容打回来。</p></div>`;
      return;
    }
    if (!isHumanSide(state.activeSide)) {
      const alive = E.getAliveBirds(state, state.activeSide).slice(0, 2);
      panel.innerHTML =
        `<div class="ai-thinking-panel"><div class="idle-birds">${(alive.length ? alive : [state.units[0]]).map((u) => Art.birdSvg(u.birdId)).join("")}</div>` +
        `<span class="eyebrow">${esc(sideTitle(state.activeSide))}回合</span><h2>对手正在想下一步…</h2>` +
        `<p>它正在衡量旗帜伤害、补刀机会，以及要不要把这管辣椒留到更值钱的时候。</p><div class="thinking-dots"><i></i><i></i><i></i></div></div>`;
      return;
    }
    const unit = state.units.find((u) => u.id === UI.selectedUnitId);
    if (!unit || unit.side !== state.activeSide || !E.canUnitAct(state, unit)) {
      panel.innerHTML =
        `<div class="action-idle"><div class="idle-birds">${Art.birdSvg("yellow")}${Art.birdSvg("blue")}</div><span class="eyebrow">轮到你了</span><h2>选一只亮起的鸟</h2><p>点击场上的小鸟查看它的职业行动。每只鸟本回合各有一次行动机会；先手首回合只能行动一只鸟。</p></div>`;
      return;
    }
    const bird = D.birdsById[unit.birdId];
    const cls = D.byId[unit.classId];
    const color = D.COLORS[unit.color];
    const actions = E.getAvailableActions(state, unit.id);
    const attack = actions.find((a) => a.kind === "attack");
    const skill = actions.find((a) => a.kind === "skill");
    const chargeUp = actions.find((a) => a.kind === "chargeUp");
    const rage = state.rage[unit.side];
    const canUlt = rage >= E.RAGE_MAX;
    const bodyAttrs = (item) => {
      const desc = esc(item.desc);
      return `data-action-kind="${item.kind}" data-desc="${desc}" title="${desc}"`;
    };
    let buttons = "";
    if (attack) {
      const attackTargetText = attack.targetSteps.length > 1 ? `多目标 · 依次选 ${attack.targetSteps.length} 个敌人` : "选择敌人或旗帜";
      buttons +=
        `<button class="action-btn action-attack" type="button" ${bodyAttrs(attack)} ${attack.enabled ? "" : "disabled"}>` +
        `<span class="action-ico">${Art.icon("sword", 16)}</span><span class="action-text"><strong>${esc(attack.name)}</strong><small>${attack.charged ? "蓄力版 · " : ""}${attackTargetText}</small></span></button>`;
    }
    if (skill) {
      buttons +=
        `<button class="action-btn action-skill" type="button" ${bodyAttrs(skill)} ${skill.enabled ? "" : "disabled"}>` +
        `<span class="action-ico">${Art.icon("sparkles", 16)}</span><span class="action-text"><strong>${esc(skill.name)}</strong><small>${skill.targetSteps.length ? "只对己方 · 选择目标" : "无需目标 · 点击确认"}</small></span></button>`;
    }
    if (chargeUp) {
      buttons +=
        `<button class="action-btn action-charge" type="button" ${bodyAttrs(chargeUp)} ${chargeUp.enabled ? "" : "disabled"}>` +
        `<span class="action-ico">${Art.icon("bolt", 16)}</span><span class="action-text"><strong>${chargeUp.enabled ? "蓄力" : "已蓄力"}</strong><small>${chargeUp.enabled ? "花一回合，强化下次普攻" : "下次普攻自动释放"}</small></span></button>`;
    }
    buttons +=
      `<button class="action-btn action-ult" type="button" data-action-kind="ultimate" data-desc="${canUlt ? "消耗当前全部 30 点怒气，选择这只鸟的角色大招或职业怒气技。两者二选一，均消耗本鸟本次行动。" : "怒气满 30 才能使用辣椒技。造成或受到伤害都会积攒怒气。"}" ${canUlt ? "" : "disabled"}>` +
      `<span class="action-ico">${Art.icon("flame", 17)}</span><span class="action-text"><strong>辣椒技 · ${canUlt ? "二选一" : "尚未成熟"}</strong><small>${canUlt ? "30 怒气 · 角色大招 / 职业怒气技" : `还差 ${E.RAGE_MAX - rage} 点怒气`}</small></span></button>`;
    const vitals = [];
    vitals.push(`<span class="vital-pill">${Art.icon("heart", 13)} ${unit.hp}/${unit.maxHp}</span>`);
    vitals.push(`<span class="vital-pill">${esc(bird.name)} · ${esc(cls.name)}</span>`);
    if (unit.charged) vitals.push('<span class="vital-pill is-charged">⚡ 已蓄力</span>');
    vitals.push(`<button class="vital-pill charge-preview-btn" type="button" data-charge-preview="${esc(unit.id)}">${Art.icon("bolt", 12)} 查看蓄力普攻</button>`);
    if (state.turn === 1) vitals.push('<span class="vital-pill">先手首回合限动 1 鸟</span>');
    panel.innerHTML =
      `<div class="action-panel-head" style="--c-soft:${color.soft};--c-bright:${color.bright}">` +
      `<div class="action-big-art">${Art.birdSvg(unit.birdId)}</div>` +
      `<div><span class="eyebrow">当前行动 · 点另一只亮起的鸟可换</span><h2>${esc(unit.name)}</h2><p>${esc(cls.name)} · ${esc(cls.role)}</p></div>` +
      `</div>` +
      `<div class="action-vitals">${vitals.join("")}</div>` +
      `<div class="action-buttons">${buttons}</div>` +
      `<div class="action-help" id="action-help">先选行动，再看提示选目标。<strong>普攻</strong>可以打鸟或旗帜；<strong>技能</strong>只帮己方；蓄力和辣椒技都会消耗这只鸟本回合的行动。牌面的 <strong>N×B/C</strong> 是非单体攻击：要提前依次选择 N 个不同目标，再逐个结算。</div>`;
  }

  /* ───────────────────────────── 骰子、战报、飘字 ───────────────────────────── */

  function updateLastDice(events) {
    const rolls = events.filter((event) => event.type === "roll" && event.rollKind === "attack");
    if (rolls.length) {
      const dice = [];
      rolls.forEach((roll) => dice.push(...roll.dice));
      const last = rolls[rolls.length - 1];
      const totalDamage = events.filter((event) => event.type === "damage").reduce((sum, event) => sum + event.amount, 0);
      const detail = rolls.length > 1 ? `${rolls.length} 组骰子 · 共 ${dice.length} 颗` : `${last.hits} 段 · 每段 ${last.base}/${last.bonus}`;
      UI.lastDice = {
        dice: dice.slice(0, 9),
        label: last.label || "攻击",
        detail,
        result: totalDamage > 0 ? `造成 ${totalDamage} 点伤害` : "这次没有造成伤害"
      };
      return;
    }
    const chance = events.filter((event) => event.type === "roll" && event.rollKind === "chance");
    if (chance.length) {
      const last = chance[chance.length - 1];
      UI.lastDice = {
        dice: last.dice.slice(0, 3),
        label: last.label || "概率判定",
        detail: last.missCheck ? `需要 d6 > ${last.threshold} 才能命中` : `需要 d6 ≤ ${last.threshold}`,
        result: last.missCheck ? (last.missed ? "被闪避了！" : "命中！") : (last.success ? "成功触发！" : "没有触发")
      };
    }
  }

  function playEventsSound(events) {
    if (events.some((event) => event.type === "gameover")) {
      if (UI.mode === "hotseat") playSound("win");
      else if (UI.mode === "online" && UI.online) playSound(UI.state.winner === (UI.online.role === "guest" ? 1 : 0) ? "win" : "lose");
      else playSound(UI.state.winner === 0 ? "win" : "lose");
      return;
    }
    if (events.some((event) => event.type === "damage")) playSound("hit");
    else if (events.some((event) => event.type === "heal" || event.type === "healRoll")) playSound("heal");
    else if (events.some((event) => event.type === "roll")) playSound("dice");
    else if (events.some((event) => event.type === "down")) playSound("hit");
  }

  function elementForTarget(id) {
    return document.querySelector(`[data-unit-id="${id}"]`) || document.querySelector(`[data-target-id="${id}"]`);
  }

  function spawnFloatingText(element, text, kind, delay, level) {
    if (!element) return;
    const wait = Math.max(0, delay || 0);
    const rect = getUiRect(element);
    const node = document.createElement("div");
    node.className = `float-number ${kind || "dmg"}`;
    node.textContent = text;
    if (level != null) {
      node.style.setProperty("--dmg-level", String(level));
      node.dataset.dmgLevel = String(level);
      node.classList.add(`dmg-tier-${level}`);
    }
    node.style.left = `${rect.left + rect.width / 2}px`;
    node.style.top = `${rect.top + Math.min(42, rect.height * 0.28)}px`;
    node.style.animationDelay = `${wait}ms`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), wait + 1250);
  }

  /**
   * 反击 / 反伤 / 追击是三类“触发伤害”，不复用普通攻击的飞行弹道与星级命中。
   * 每类都有独立的轮廓、颜色、图标和字形，数值飘字也使用各自的配色。
   */
  const SPECIAL_DAMAGE_THEMES = {
    counter: { theme: "counter", label: "反击", icon: "counter", tipIcon: "counter" },
    reflect: { theme: "reflect", label: "反伤", icon: "reflect", tipIcon: "reflect" },
    reflectExtra: { theme: "reflect", label: "反伤", icon: "reflect", tipIcon: "reflect" },
    followUp: { theme: "followup", label: "追击", icon: "follow-up", tipIcon: "follow-up" },
    pursuit: { theme: "followup", label: "追击", icon: "pursuit", tipIcon: "pursuit" }
  };

  function isSpecialDamageKind(kind) {
    return Object.prototype.hasOwnProperty.call(SPECIAL_DAMAGE_THEMES, kind);
  }

  function spawnSpecialNumberFx(targetEl, amount, kind, delay) {
    if (!targetEl || !isSpecialDamageKind(kind)) return;
    const meta = SPECIAL_DAMAGE_THEMES[kind];
    const wait = Math.max(0, delay || 0);
    const level = Math.max(1, Math.min(5, Math.round(Number(amount) || 0)));
    const rect = getUiRect(targetEl);
    const node = document.createElement("div");
    node.className = `float-number special-dmg special-${meta.theme}`;
    node.dataset.specialKind = kind;
    node.dataset.specialTheme = meta.theme;
    node.dataset.dmgLevel = String(level);
    node.textContent = `-${amount}`;
    node.style.setProperty("--dmg-level", String(level));
    node.style.left = `${rect.left + rect.width / 2}px`;
    node.style.top = `${rect.top + Math.min(70, rect.height * 0.36)}px`;
    node.style.animationDelay = `${wait}ms`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), wait + 1300);
  }

  function spawnSpecialTrailFx(sourceEl, targetEl, kind, delay) {
    if (!sourceEl || !targetEl || !isSpecialDamageKind(kind)) return;
    const meta = SPECIAL_DAMAGE_THEMES[kind];
    const from = fxCenter(sourceEl);
    const to = fxCenter(targetEl);
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance < 8) return;
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    const node = document.createElement("div");
    node.className = `fx-special-trail fx-special-trail-${meta.theme}`;
    node.dataset.specialKind = kind;
    node.style.left = `${from.x}px`;
    node.style.top = `${from.y}px`;
    node.style.setProperty("--trail-angle", `${angle}deg`);
    node.style.setProperty("--trail-distance", `${Math.max(40, distance - 20)}px`);
    node.style.animationDelay = `${Math.max(0, delay)}ms`;
    node.innerHTML =
      `<span class="fx-special-trail-beam"></span>` +
      `<span class="fx-special-trail-tip">${Art.icon(meta.tipIcon, 25)}</span>`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), Math.max(0, delay) + 900);
  }

  function spawnSpecialDamageFx(kind, targetEl, amount, delay, index) {
    if (!targetEl || !isSpecialDamageKind(kind)) return;
    const meta = SPECIAL_DAMAGE_THEMES[kind];
    const center = fxCenter(targetEl);
    const wait = Math.max(0, delay || 0);
    const level = Math.max(1, Math.min(5, Math.round(Number(amount) || 0)));
    let mark = "";
    if (meta.theme === "counter") {
      mark =
        `<span class="fx-counter-x"></span>` +
        `<span class="fx-counter-blade b1"></span>` +
        `<span class="fx-counter-blade b2"></span>`;
    } else if (meta.theme === "reflect") {
      mark =
        `<span class="fx-reflect-hex"></span>` +
        `<span class="fx-reflect-hex second"></span>` +
        `<span class="fx-reflect-ripple"></span>`;
    } else {
      mark =
        `<span class="fx-follow-reticle"><i></i><i></i><i></i><i></i></span>` +
        `<span class="fx-follow-arrow a1"></span>` +
        `<span class="fx-follow-arrow a2"></span>` +
        `<span class="fx-follow-arrow a3"></span>`;
    }
    const node = document.createElement("div");
    node.className = `fx-special fx-special-${meta.theme}`;
    node.dataset.specialKind = kind;
    node.dataset.specialTheme = meta.theme;
    node.dataset.specialAmount = String(amount);
    node.dataset.specialLevel = String(level);
    node.style.left = `${center.x}px`;
    node.style.top = `${center.y}px`;
    node.style.setProperty("--fx-delay", `${wait}ms`);
    node.style.setProperty("--special-level", String(level));
    node.innerHTML =
      `<span class="fx-special-ring"></span>` +
      mark +
      `<span class="fx-special-icon">${Art.icon(meta.icon, 46)}</span>` +
      `<span class="fx-special-badge">${esc(meta.label)}</span>`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), wait + 1500);
  }

  function fxCenter(element) {
    const rect = getUiRect(element);
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function fxColorFor(id) {
    const state = UI.state;
    if (!state) return "white";
    const unit = state.units.find((u) => u.id === id);
    if (unit) return unit.color;
    const flag = state.flags.find((f) => f.id === id);
    if (flag) return flag.side === 0 ? "red" : "blue";
    return "white";
  }

  function spawnProjectileFx(attackerEl, targetEl, color, delay) {
    const fxIcons = { red: "sword", yellow: "bolt", blue: "feather", white: "sparkles", black: "flame" };
    const from = fxCenter(attackerEl);
    const to = fxCenter(targetEl);
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    const node = document.createElement("div");
    node.className = `fx-attack fx-attack-${color}`;
    node.style.setProperty("--fx-x0", `${from.x}px`);
    node.style.setProperty("--fx-y0", `${from.y}px`);
    node.style.setProperty("--fx-x1", `${to.x}px`);
    node.style.setProperty("--fx-y1", `${to.y}px`);
    node.style.setProperty("--fx-angle", `${angle}deg`);
    node.style.animationDelay = `${delay}ms`;
    node.innerHTML =
      `<span class="fx-attack-trail"></span>` +
      `<span class="fx-attack-mark">${Art.icon(fxIcons[color] || "star", 32)}</span>`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), delay + 760);
  }

  function animateAttackerFx(element, firstDelay, lastDelay) {
    if (!element) return;
    element.classList.remove("is-attacking");
    void element.offsetWidth;
    element.style.setProperty("--fx-delay", `${firstDelay}ms`);
    element.classList.add("is-attacking");
    setTimeout(() => {
      element.classList.remove("is-attacking");
      element.style.removeProperty("--fx-delay");
    }, lastDelay + 440);
  }

  function spawnHitFx(targetEl, color, delay, amount) {
    if (!targetEl) return;
    const level = Math.max(1, Math.min(5, Math.round(Number(amount) || 0)));
    const center = fxCenter(targetEl);
    const node = document.createElement("div");
    node.className = `fx-hit fx-hit-${color}${level >= 5 ? " is-crit" : ""}`;
    node.dataset.hitLevel = String(level);
    node.style.setProperty("--hit-level", String(level));
    node.style.left = `${center.x}px`;
    node.style.top = `${center.y}px`;
    node.style.setProperty("--fx-delay", `${delay}ms`);
    node.innerHTML =
      `<span class="fx-hit-rays"></span><span class="fx-hit-ring"></span>` +
      `<span class="fx-hit-core">${Art.icon("star", 18 + level * 5)}</span>` +
      `<span class="fx-hit-slash"></span>`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), delay + 760 + level * 60);
    targetEl.classList.remove("is-hit");
    void targetEl.offsetWidth;
    targetEl.style.setProperty("--fx-delay", `${delay}ms`);
    targetEl.style.setProperty("--hit-level", String(level));
    targetEl.dataset.hitLevel = String(level);
    targetEl.classList.add("is-hit");
    const hitDuration = 250 + level * 55;
    setTimeout(() => {
      targetEl.classList.remove("is-hit");
      targetEl.style.removeProperty("--fx-delay");
      targetEl.style.removeProperty("--hit-level");
      delete targetEl.dataset.hitLevel;
    }, delay + hitDuration + 70);
  }

  function spawnStatusFx(targetEl, event, delay) {
    if (!targetEl || !event) return;
    const center = fxCenter(targetEl);
    let kind = "debuff";
    if (event.undispellable) kind = "fixed";
    else if (event.statusType === "stun" || event.statusType === "freeze") kind = "control";
    else if (event.isBuff) kind = "buff";
    const node = document.createElement("div");
    node.className = `fx-status fx-status-${kind}`;
    node.style.left = `${center.x}px`;
    node.style.top = `${center.y}px`;
    node.style.setProperty("--fx-delay", `${delay}ms`);
    node.innerHTML =
      `<span class="fx-status-aura"></span>` +
      `<span class="fx-status-pill">${Art.statusIcon(event.statusType, 13)}<span>${esc(event.label)}</span></span>`;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), delay + 1100);
  }

  const ULTIMATE_FX = {
    red: { subtitle: "烈焰突击", symbol: "sword", mark: "cross" },
    yellow: { subtitle: "闪电连击", symbol: "bolt", mark: "storm" },
    white: { subtitle: "生命守护", symbol: "heart", mark: "blessing" },
    black: { subtitle: "爆破专家", symbol: "flame", mark: "explosion" },
    blue: { subtitle: "捣蛋三兄弟", symbol: "star", mark: "trio" }
  };

  function spawnUltimateFx(events) {
    const classRage = events.find((event) => event.type === "classRageUltimate");
    if (classRage && window.ClassRageFx) {
      const viewport = getFxViewport();
      window.ClassRageFx.spawn(classRage, {
        state: UI.state,
        layer: $("#fx-layer"),
        elementForTarget,
        fxCenter,
        center: { x: viewport.width / 2, y: viewport.height / 2 },
        width: viewport.width,
        height: viewport.height
      });
    }
    const ultimate = events.find((event) => event.type === "birdUltimate");
    if (!ultimate) return;
    const birdId = ULTIMATE_FX[ultimate.birdId] ? ultimate.birdId : "red";
    const info = ULTIMATE_FX[birdId];
    const state = UI.state;
    const side = ultimate.side != null ? ultimate.side : 0;
    const viewport = getFxViewport();
    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    const positionsFor = (ids) =>
      [...new Set(ids.filter(Boolean))]
        .map((id) => elementForTarget(id))
        .filter(Boolean)
        .map(fxCenter);
    let enemyIds = state ? E.getAllEnemyTargets(state, side).map((u) => u.id) : [];
    let allyIds = state ? E.getAliveSideUnits(state, side).map((u) => u.id) : [];
    if (!allyIds.length) allyIds = state ? state.units.filter((u) => u.side === side && E.isAlive(u)).map((u) => u.id) : [];
    let targetPositions = [];
    if (birdId === "red") {
      const hitIds = events.filter((event) => event.type === "damage" && event.targetId).map((event) => event.targetId);
      targetPositions = positionsFor(hitIds.length ? hitIds : enemyIds.slice(0, 1));
    } else if (birdId === "yellow") {
      const hitIds = events.filter((event) => event.type === "roll" && event.rollKind === "attack" && event.targetId && !event.secondStage).map((event) => event.targetId);
      targetPositions = positionsFor(hitIds.length ? hitIds : enemyIds);
    } else if (birdId === "white") {
      const healedIds = events.filter((event) => (event.type === "heal" || event.type === "healRoll") && event.targetId).map((event) => event.targetId);
      targetPositions = positionsFor(allyIds.length ? allyIds : healedIds);
    } else if (birdId === "blue") {
      const effectIds = events.filter((event) => (event.type === "damage" || (event.type === "status" && event.statusType === "stun")) && event.targetId).map((event) => event.targetId);
      targetPositions = positionsFor([...effectIds, ...enemyIds]).slice(0, 3);
    } else {
      targetPositions = positionsFor(enemyIds);
    }
    if (!targetPositions.length) targetPositions = [center];
    const avg = targetPositions.reduce((acc, point) => ({ x: acc.x + point.x / targetPositions.length, y: acc.y + point.y / targetPositions.length }), { x: 0, y: 0 });
    const pointStyle = (point, index) => `left:${Math.round(point.x)}px;top:${Math.round(point.y)}px;--ult-i:${index}`;
    let special = "";
    if (birdId === "red") {
      const p = targetPositions[0] || center;
      special =
        `<span class="fx-ult-red-aura"></span>` +
        `<span class="fx-ult-red-slash s1" style="${pointStyle(p, 0)}"></span>` +
        `<span class="fx-ult-red-slash s2" style="${pointStyle(p, 1)}"></span>` +
        `<span class="fx-ult-red-impact" style="${pointStyle(p, 0)}">${Art.icon("sword", 128)}</span>` +
        `<span class="fx-ult-red-sparks" style="${pointStyle(p, 0)}">${[0, 1, 2, 3, 4, 5].map((i) =>
          `<i style="--dx:${Math.round(Math.cos((i * Math.PI) / 3) * 160)}px;--dy:${Math.round(Math.sin((i * Math.PI) / 3) * 160)}px"></i>`
        ).join("")}</span>`;
    } else if (birdId === "yellow") {
      special =
        `<span class="fx-ult-yellow-veil"></span>` +
        targetPositions.slice(0, 4).map((p, i) =>
          `<span class="fx-ult-yellow-bolt b${i % 3}" style="${pointStyle(p, i)}">${Art.icon("bolt", 118)}</span>`
        ).join("") +
        `<span class="fx-ult-yellow-streaks">${[0, 1, 2, 3].map((i) => `<i style="--ult-i:${i}"></i>`).join("")}</span>`;
    } else if (birdId === "white") {
      special =
        `<span class="fx-ult-white-veil"></span>` +
        `<span class="fx-ult-white-halo" style="${pointStyle(avg, 0)}"></span>` +
        targetPositions.map((p, i) =>
          `<span class="fx-ult-white-blessing" style="${pointStyle(p, i)}">${Art.icon(i % 2 ? "heart" : "sparkles", 34)}</span>`
        ).join("") +
        `<span class="fx-ult-white-rings"><i></i><i></i></span>`;
    } else if (birdId === "black") {
      special =
        `<span class="fx-ult-black-veil"></span>` +
        `<span class="fx-ult-black-mushroom" style="${pointStyle(avg, 0)}">${Art.icon("flame", 170)}</span>` +
        `<span class="fx-ult-black-shock" style="${pointStyle(avg, 1)}"></span>` +
        `<span class="fx-ult-black-shock second" style="${pointStyle(avg, 2)}"></span>` +
        `<span class="fx-ult-black-smoke s1" style="${pointStyle(avg, 3)}"></span>` +
        `<span class="fx-ult-black-smoke s2" style="${pointStyle(avg, 4)}"></span>` +
        `<span class="fx-ult-black-smoke s3" style="${pointStyle(avg, 5)}"></span>`;
    } else {
      special =
        `<span class="fx-ult-blue-veil"></span>` +
        targetPositions.slice(0, 3).map((p, i) =>
          `<span class="fx-ult-blue-orb o${i}" style="${pointStyle(p, i)}" data-ult-effect="${["damage", "stun", "dispel"][i]}">${Art.icon(["sword", "bolt", "sparkles"][i], 42)}</span>`
        ).join("") +
        `<span class="fx-ult-blue-arcs"><i></i><i></i><i></i></span>`;
    }
    const node = document.createElement("div");
    node.className = `fx-ultimate fx-ultimate-${birdId}`;
    node.dataset.ultimateBird = birdId;
    node.dataset.ultimateName = ultimate.name || (D.birdsById[birdId] && D.birdsById[birdId].ultimate.name) || "";
    node.innerHTML =
      `<span class="fx-ult-backdrop"></span>` +
      `<span class="fx-ult-banner"><span class="fx-ult-portrait">${Art.birdSvg(birdId)}</span>` +
      `<span class="fx-ult-copy"><small>角色大招 · ${esc(info.subtitle)}</small><strong>${esc(node.dataset.ultimateName)}</strong></span></span>` +
      special;
    $("#fx-layer").appendChild(node);
    setTimeout(() => node.remove(), 3000);
  }

  function spawnFx(events) {
    spawnUltimateFx(events);
    const damageByTarget = {};
    const specialDamages = [];
    const healByTarget = {};
    const downTargets = [];
    const attackPlans = [];
    const impactByTarget = {};
    const colorByTarget = {};
    const actorLunges = {};
    events.forEach((event) => {
      if (event.type === "damage" && event.amount > 0) {
        if (isSpecialDamageKind(event.kind)) {
          specialDamages.push({ kind: event.kind, targetId: event.targetId, sourceId: event.sourceId, amount: event.amount });
        } else {
          damageByTarget[event.targetId] = (damageByTarget[event.targetId] || 0) + event.amount;
        }
      }
      if (event.type === "heal" && event.amount > 0) {
        healByTarget[event.targetId] = (healByTarget[event.targetId] || 0) + event.amount;
      }
      if (event.type === "down") downTargets.push(event.unitId);
    });
    let attackIndex = 0;
    events.forEach((event) => {
      if (event.type !== "roll" || event.rollKind !== "attack" || event.secondStage || !event.actorId || !event.targetId) return;
      if (isSpecialDamageKind(event.fxKind)) return;
      const delay = 40 + attackIndex * 95;
      const impact = delay + 300;
      attackIndex += 1;
      attackPlans.push({ event, delay, impact });
      impactByTarget[event.targetId] = Math.max(impactByTarget[event.targetId] || 0, impact);
      if (!colorByTarget[event.targetId]) colorByTarget[event.targetId] = fxColorFor(event.actorId);
      if (!actorLunges[event.actorId]) actorLunges[event.actorId] = { first: delay, last: delay };
      else actorLunges[event.actorId].last = delay;
    });
    events.forEach((event) => {
      if (event.type === "damage" && event.amount > 0 && !colorByTarget[event.targetId]) {
        colorByTarget[event.targetId] = fxColorFor(event.sourceId || event.targetId);
      }
    });
    const lastNormalImpact = attackPlans.reduce((max, plan) => Math.max(max, plan.impact), 0);
    const specialPlan = specialDamages.map((event, index) => ({
      ...event,
      delay: lastNormalImpact + 170 + index * 250
    }));
    const specialImpactByTarget = {};
    specialPlan.forEach((event) => {
      specialImpactByTarget[event.targetId] = Math.max(specialImpactByTarget[event.targetId] || 0, event.delay);
    });
    requestAnimationFrame(() => {
      attackPlans.forEach((plan) => {
        const attackerEl = elementForTarget(plan.event.actorId);
        const targetEl = elementForTarget(plan.event.targetId);
        if (attackerEl && targetEl) {
          spawnProjectileFx(attackerEl, targetEl, fxColorFor(plan.event.actorId), plan.delay);
        }
      });
      Object.keys(actorLunges).forEach((id) => {
        const actorEl = elementForTarget(id);
        if (actorEl) animateAttackerFx(actorEl, actorLunges[id].first, actorLunges[id].last);
      });
      specialPlan.forEach((event, index) => {
        const targetEl = elementForTarget(event.targetId);
        if (!targetEl) return;
        const sourceEl = elementForTarget(event.sourceId);
        spawnSpecialTrailFx(sourceEl, targetEl, event.kind, event.delay - 140);
        spawnSpecialDamageFx(event.kind, targetEl, event.amount, event.delay, index);
        spawnSpecialNumberFx(targetEl, event.amount, event.kind, event.delay + 20);
      });
      const hitIds = new Set(Object.keys(damageByTarget).concat(attackPlans.map((plan) => plan.event.targetId)));
      hitIds.forEach((id) => {
        const el = elementForTarget(id);
        if (!el) return;
        const amount = damageByTarget[id] || 0;
        const delay = impactByTarget[id] || 0;
        spawnHitFx(el, colorByTarget[id] || fxColorFor(id), delay, amount);
        if (amount > 0) {
          const level = Math.max(1, Math.min(5, Math.round(amount)));
          spawnFloatingText(el, `-${amount}`, level >= 5 ? "crit" : "dmg", delay, level);
        }
      });
      events.filter((event) => event.type === "miss").forEach((event, index) => {
        const el = elementForTarget(event.targetId);
        if (el) spawnFloatingText(el, "闪避!", "dodge", 180 + index * 95);
      });
      Object.keys(healByTarget).forEach((id) => {
        spawnFloatingText(elementForTarget(id), `+${healByTarget[id]}`, "heal", impactByTarget[id] || 0);
      });
      downTargets.forEach((id) => {
        const el = elementForTarget(id);
        if (el) spawnFloatingText(el, "退场!", "crit", Math.max(impactByTarget[id] || 0, specialImpactByTarget[id] || 0) + 150);
      });
      const statusOrder = {};
      events.forEach((event) => {
        if (event.type !== "status" || !event.targetId) return;
        const index = statusOrder[event.targetId] || 0;
        statusOrder[event.targetId] = index + 1;
        spawnStatusFx(elementForTarget(event.targetId), event, Math.max(impactByTarget[event.targetId] || 0, specialImpactByTarget[event.targetId] || 0) + 70 + index * 140);
      });
    });
  }

  function launchConfetti() {
    const colors = ["#dd4937", "#f2ba31", "#7aa64b", "#3e9ed3", "#fff4d8", "#f08c2e"];
    for (let i = 0; i < 36; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti";
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 260)}px`);
      piece.style.setProperty("--rot", `${Math.round(Math.random() * 900 - 450)}deg`);
      piece.style.animationDelay = `${Math.random() * 0.28}s`;
      piece.style.width = `${6 + Math.random() * 6}px`;
      piece.style.height = `${10 + Math.random() * 11}px`;
      $("#fx-layer").appendChild(piece);
      setTimeout(() => piece.remove(), 3000);
    }
  }

  /* ───────────────────────────── 目标选择与玩家行动 ───────────────────────────── */

  function openStatusDetail(unitId, index) {
    const state = UI.state;
    if (!state) return;
    const unit = state.units.find((u) => u.id === unitId) || state.flags.find((f) => f.id === unitId);
    const status = unit && unit.statuses[index];
    if (!unit || !status) return;
    const turns = E.statusTurnsLeft(state, unit, status);
    const icon = Art.statusIcon(status.type, 30);
    const content =
      `<div class="status-detail-sheet">` +
      `<div class="status-detail-head">` +
      `<span class="status-detail-icon${status.undispellable ? " is-fixed" : ""}">${icon}</span>` +
      `<div><span class="eyebrow">${esc(unit.name)} · 状态效果</span><h2 id="modal-title">${esc(E.statusLabel(status))}</h2></div>` +
      `</div>` +
      `<div class="status-detail-meta"><span class="vital-pill">剩余 ${turns} 回合</span>${status.undispellable ? '<span class="vital-pill is-fixed">不可驱散</span>' : '<span class="vital-pill">可驱散</span>'}</div>` +
      `<p class="status-detail-text">${esc(E.statusDescription(status, state, unit))}</p>` +
      `<p class="status-detail-foot">倒计时按该单位还未经历的回合数显示；状态到期后自然消失。不可驱散只表示不能被驱散/净化提前移除。</p>` +
      `<button class="btn btn-primary btn-sm" type="button" data-close-modal>知道了</button>` +
      `</div>`;
    playSound("click");
    showModalRoot(content);
    $("#modal-panel").scrollTop = 0;
  }

  function openUnitInspect(unitId) {
    const state = UI.state;
    if (!state) return;
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return;
    const cls = D.byId[unit.classId];
    const bird = D.birdsById[unit.birdId];
    if (!cls || !bird) return;
    const color = D.COLORS[unit.color];
    const sideName = unit.side === state.activeSide
      ? (UI.mode === "hotseat" ? (unit.side === 0 ? "玩家一" : "玩家二") : "我方")
      : (UI.mode === "hotseat" ? (unit.side === 0 ? "玩家一" : "玩家二") : "敌方");
    const statuses = unit.statuses.length
      ? unit.statuses.map((status, index) => statusChip(status, unit, index)).join("")
      : '<span class="inspect-empty">暂无状态</span>';
    const actionCard = (tag, spec, note) =>
      `<div class="inspect-action">` +
      `<span class="eyebrow">${esc(tag)}${note ? ` · ${esc(note)}` : ""}</span>` +
      `<h3>${esc(spec.name)}</h3>` +
      `<p>${esc(spec.desc)}</p>` +
      `</div>`;
    const content =
      `<div class="inspect-sheet" style="--c-ink:${color.ink};--c-bright:${color.bright};--c-soft:${color.soft};--card-bg:${color.bg}">` +
      `<div class="inspect-head">` +
      `<div class="inspect-art">${Art.birdSvg(unit.birdId)}</div>` +
      `<div class="inspect-ident"><span class="eyebrow">${esc(sideName)} · 单位情报</span><h2 id="modal-title">${esc(unit.name)} <span class="inspect-class">${esc(cls.name)}</span></h2>` +
      `<p>${esc(cls.role)} · ${esc(bird.name)}</p>` +
      `<div class="inspect-vitals"><span class="vital-pill">生命 ${unit.hp}/${unit.maxHp}</span><span class="vital-pill">怒气 ${state.rage[unit.side]}/${E.RAGE_MAX}</span>${unit.charged ? '<span class="vital-pill is-charged">⚡ 已蓄力</span>' : ""}${unit.down ? '<span class="vital-pill">休整中</span>' : ""}</div>` +
      `<div class="inspect-statuses">${statuses}</div></div>` +
      `</div>` +
      `<p class="inspect-lead">点开对手的小鸟即可查看它接下来能做什么；这只是情报，不会改变当前目标选择或消耗行动。</p>` +
      `<div class="inspect-actions">` +
      actionCard("普通攻击", cls.attack) +
      actionCard("蓄力普攻", cls.charge, "先蓄力一回合") +
      actionCard("技能", cls.skill) +
      actionCard("职业怒气技", cls.rage, "30 怒气") +
      actionCard("角色大招", bird.ultimate, "30 怒气") +
      `</div>` +
      `<p class="inspect-foot">手写原牌与完整说明也可在「卡牌图鉴」中查看。按 Esc 或点击空白处关闭。</p>` +
      `</div>`;
    playSound("click");
    showModalRoot(content, "wide");
    $("#modal-panel").scrollTop = 0;
  }

  function openChargePreview(unitId) {
    const state = UI.state;
    if (!state) return;
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return;
    const cls = D.byId[unit.classId];
    const bird = D.birdsById[unit.birdId];
    if (!cls || !bird) return;
    const color = D.COLORS[unit.color];
    const content =
      `<div class="inspect-sheet charge-preview-sheet" style="--c-ink:${color.ink};--c-bright:${color.bright};--c-soft:${color.soft};--card-bg:${color.bg}">` +
      `<span class="eyebrow">${esc(unit.name)} · ${esc(cls.name)} · 蓄力普攻</span>` +
      `<h2 id="modal-title">${esc(cls.charge.name)}</h2>` +
      `<p class="inspect-lead">${unit.charged ? "这只鸟已经蓄力：下一次普通攻击会自动改用下面这个蓄力版。" : "先花一回合使用「蓄力」，下一次普通攻击就会自动改用下面这个蓄力版。"}</p>` +
      `<div class="inspect-actions">` +
      `<div class="inspect-action"><span class="eyebrow">普通攻击</span><h3>${esc(cls.attack.name)}</h3><p>${esc(cls.attack.desc)}</p></div>` +
      `<div class="inspect-action is-charge"><span class="eyebrow">蓄力普攻 · 先蓄力一回合</span><h3>${esc(cls.charge.name)}</h3><p>${esc(cls.charge.desc)}</p></div>` +
      `</div>` +
      `<p class="inspect-foot">蓄力本身会消耗一次行动，不会立刻攻击；下一次普通攻击会显示“蓄力版”，使用后消耗蓄力。阵亡时蓄力会清空。</p>` +
      `<button class="btn btn-primary btn-sm" type="button" data-close-modal>知道了</button>` +
      `</div>`;
    playSound("click");
    showModalRoot(content, "wide");
    $("#modal-panel").scrollTop = 0;
  }

  function selectUnit(unitId) {
    const state = UI.state;
    if (!state || state.over) return;
    if (UI.mode === "online" && UI.online && UI.online.busy) {
      toast("已发送操作，等待房主结算并同步最新战局…");
      return;
    }
    if (UI.pending) {
      if (getPendingValidTargets().includes(unitId)) chooseTarget(unitId);
      else toast("请先完成当前目标选择，或按 Esc / 点“取消选择”后再换鸟。");
      return;
    }
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return;
    if (!isHumanSide(state.activeSide) || UI.aiThinking || unit.side !== state.activeSide) {
      openUnitInspect(unit.id);
      return;
    }
    if (!E.canUnitAct(state, unit)) {
      openUnitInspect(unit.id);
      return;
    }
    if (UI.selectedUnitId !== unit.id) {
      UI.selectedUnitId = unit.id;
      playSound("click");
      renderBattle();
    }
  }

  function beginAction(kind) {
    const state = UI.state;
    if (!state || state.over || !UI.selectedUnitId || UI.aiThinking || !isHumanSide(state.activeSide)) return;
    if (UI.mode === "online" && UI.online && UI.online.busy) {
      toast("已发送操作，等待房主结算并同步最新战局…");
      return;
    }
    const unitId = UI.selectedUnitId;
    if (kind === "ultimate") {
      const unit = state.units.find((u) => u.id === unitId);
      if (!unit || !E.canUnitAct(state, unit)) {
        toast("这只鸟本回合无法再行动。");
        return;
      }
      if (state.rage[unit.side] < E.RAGE_MAX) {
        toast(`怒气还差 ${E.RAGE_MAX - state.rage[unit.side]} 点，辣椒尚未成熟。`);
        playSound("click");
        return;
      }
      openUltModal(unitId);
      return;
    }
    const available = E.getAvailableActions(state, unitId);
    const item = available.find((a) => a.kind === kind);
    if (!item) return;
    if (!item.enabled) {
      toast(item.reason || "现在无法使用这个行动。");
      playSound("click");
      return;
    }
    playSound("click");
    if (kind === "chargeUp") {
      executeAction({ kind: "chargeUp", unitId, targets: [] });
      return;
    }
    UI.pending = {
      unitId,
      kind,
      spec: item.spec,
      chosen: [],
      sourceLabel: item.sourceLabel || ""
    };
    renderBattle();
  }

  function chooseTarget(targetId) {
    const pending = UI.pending;
    if (!pending) return;
    const valid = getPendingValidTargets();
    if (!valid.includes(targetId)) {
      const el = elementForTarget(targetId);
      shakeElement(el);
      toast("这个目标现在不可选：注意嘲讽、敌我和目标是否重复。");
      return;
    }
    pending.chosen.push(targetId);
    playSound("click");
    const prompt = getPendingPrompt();
    if (!prompt.done) {
      if (prompt.validTargets.length === 0) {
        pending.chosen.pop();
        toast("这个选择之后没有可选的下一目标，请换一个目标，或取消这次行动。");
        renderBattle();
        return;
      }
      renderBattle();
      return;
    }
    if (pending.spec.distribute) {
      openAllocationModal();
      return;
    }
    executeAction({ kind: pending.kind, unitId: pending.unitId, targets: pending.chosen.slice() });
  }

  function executeAction(action) {
    if (!UI.state || UI.state.over) return;
    if (UI.mode === "online" && UI.online && UI.online.role === "guest") {
      if (UI.online.busy) {
        toast("已发送操作，等待房主结算并同步最新战局…");
        return;
      }
      if (!sendGuestIntent(action)) {
        toast("网络正在重连，请稍后再试。");
        return;
      }
      UI.online.busy = true;
      UI.pending = null;
      UI.allocation = null;
      UI.ultUnitId = null;
      UI.selectedUnitId = null;
      hideTopModal("#ult-modal");
      hideTopModal("#allocation-modal");
      renderBattle();
      refreshOnlineUi();
      toast("已发送操作，等待房主结算并同步最新战局…");
      return;
    }
    UI.pending = null;
    UI.allocation = null;
    UI.ultUnitId = null;
    hideTopModal("#ult-modal");
    hideTopModal("#allocation-modal");
    let events;
    try {
      E.performAction(UI.state, action, UI.rng);
      events = UI.state.events.slice();
    } catch (error) {
      console.error(error);
      toast(error.message || "这个行动没有成功。");
      renderBattle();
      return;
    }
    UI.selectedUnitId = null;
    updateLastDice(events);
    renderBattle();
    spawnFx(events);
    playEventsSound(events);
    if (UI.mode === "online" && UI.online && UI.online.role === "host") {
      broadcastOnlineState(events, "action");
      refreshOnlineUi();
    }
    if (UI.state.over) {
      setTimeout(showResult, 750);
      return;
    }
    maybeScheduleAI();
  }

  function openUltModal(unitId) {
    const state = UI.state;
    const unit = state.units.find((u) => u.id === unitId);
    if (!unit) return;
    const actions = E.getAvailableActions(state, unitId);
    const birdUlt = actions.find((a) => a.kind === "ultimate-bird");
    const classRage = actions.find((a) => a.kind === "rage-class");
    if (!birdUlt || !classRage || !birdUlt.enabled || !classRage.enabled) {
      toast("怒气不足 30，或这只鸟本回合无法行动。");
      return;
    }
    UI.ultUnitId = unitId;
    $("#ult-content").innerHTML =
      `<div class="ult-top"><span class="eyebrow">消耗 30 点怒气 · 辣椒成熟</span><h2 id="ult-title">选一种辣椒技，<br>把怒气一次烧完。</h2><p>${esc(unit.name)} · ${esc(unit.className)}。下面两个选择二选一，使用后都会消耗这只鸟本回合的行动与全部 30 点怒气。</p></div>` +
      `<div class="ult-options">` +
      `<button class="ult-option" type="button" data-ult-kind="ultimate-bird"><span class="ult-tag">${Art.icon("crown", 13)} 角色大招 · ${esc(D.birdsById[unit.birdId].name)}</span><h3>${esc(birdUlt.name)}</h3><p>${esc(birdUlt.desc)}</p><span class="ult-pick">选择这个辣椒技 →</span></button>` +
      `<button class="ult-option class-rage" type="button" data-ult-kind="rage-class"><span class="ult-tag">${Art.icon("flame", 13)} 职业怒气技 · ${esc(unit.className)}</span><h3>${esc(classRage.name)}</h3><p>${esc(classRage.desc)}</p><span class="ult-pick">选择这个辣椒技 →</span></button>` +
      `</div>`;
    $("#ult-modal").hidden = false;
    syncBodyLock();
    playSound("click");
  }

  function chooseUltKind(kind) {
    const unitId = UI.ultUnitId;
    hideTopModal("#ult-modal");
    UI.ultUnitId = null;
    if (!unitId || !UI.state) return;
    const state = UI.state;
    const item = E.getAvailableActions(state, unitId).find((a) => a.kind === kind);
    if (!item || !item.enabled) {
      toast("这个辣椒技现在无法使用。");
      return;
    }
    UI.pending = { unitId, kind, spec: item.spec, chosen: [], sourceLabel: item.sourceLabel || "" };
    renderBattle();
  }

  function cancelPending() {
    if (!UI.pending) return;
    UI.pending = null;
    UI.allocation = null;
    hideTopModal("#allocation-modal");
    playSound("click");
    renderBattle();
  }

  function openAllocationModal() {
    const pending = UI.pending;
    if (!pending) return;
    const state = UI.state;
    const actor = state.units.find((u) => u.id === pending.unitId);
    const spec = pending.spec;
    const valid = E.getEnemyTargets(state, actor.side);
    if (!valid.length) {
      toast("当前没有可选的齐射目标。");
      UI.pending = null;
      renderBattle();
      return;
    }
    const required = Math.max(0, spec.distribute.hits || 0);
    const counts = {};
    valid.forEach((target) => (counts[target.id] = 0));
    const mainId = pending.chosen[0];
    const pool = [];
    const addPool = (id) => {
      if (id && counts[id] === 0 && pool.length < required && !pool.includes(id)) pool.push(id);
    };
    // 被嘲讽时先勾选对方带保护性嘲讽的目标，再勾选胁迫性嘲讽来源；其余按主目标、敌方顺序补足。
    E.getProtectedTauntTargets(state, actor).forEach((target) => addPool(target.id));
    E.getTaunters(state, actor).forEach((target) => addPool(target.id));
    addPool(mainId);
    valid.forEach((target) => addPool(target.id));
    pool.forEach((id) => {
      counts[id] = 1;
    });
    const remaining = required - pool.length;
    if (remaining > 0) counts[mainId] = (counts[mainId] || 0) + remaining;
    UI.allocation = {
      unitId: pending.unitId,
      kind: pending.kind,
      mainId,
      counts,
      validIds: valid.map((t) => t.id),
      hits: spec.distribute.hits,
      required
    };
    renderAllocationModal();
    $("#allocation-modal").hidden = false;
    syncBodyLock();
  }

  function allocationTotal() {
    if (!UI.allocation) return 0;
    return Object.values(UI.allocation.counts).reduce((sum, count) => sum + count, 0);
  }

  function renderAllocationModal() {
    const alloc = UI.allocation;
    if (!alloc || !UI.state) return;
    const state = UI.state;
    const actor = state.units.find((u) => u.id === alloc.unitId);
    const spec = UI.pending ? UI.pending.spec : null;
    const distributeSpec = spec && spec.distribute ? spec.distribute : null;
    const volleyText = distributeSpec ? E.profileText(distributeSpec.profile) : "0/4";
    const markText = distributeSpec && distributeSpec.mark ? E.profileText(distributeSpec.mark.profile) : "0/3";
    const total = allocationTotal();
    const required = alloc.required;
    const protectedTargets = E.getProtectedTauntTargets(state, actor);
    const sources = E.getTaunters(state, actor);
    const selectedSlots = [];
    alloc.validIds.forEach((id) => {
      for (let i = 0; i < (alloc.counts[id] || 0); i += 1) selectedSlots.push(id);
    });
    const tauntOk = E.isTauntGroupValid(state, actor, selectedSlots, required);
    const tauntWarn = [];
    if (protectedTargets.length) {
      tauntWarn.push(`对方 ${protectedTargets.map((target) => target.name).join("、")} 带有「嘲讽」增益：齐射目标中必须优先包含这些目标`);
    }
    if (sources.length) {
      tauntWarn.push(`你被 ${sources.map((target) => target.name).join("、")} 嘲讽：齐射目标中还必须优先包含这些来源`);
    }
    const rows = alloc.validIds
      .map((id) => {
        const target = E.getTarget(state, id);
        if (!target) return "";
        const hpText = target.kind === "flag" ? `旗帜 ${target.hp}/${target.maxHp}` : `生命 ${target.hp}/${target.maxHp} · ${target.className || ""}`;
        const count = alloc.counts[id] || 0;
        return (
          `<div class="alloc-row${id === alloc.mainId ? " is-main" : ""}">` +
          `<div class="alloc-who"><div><strong>${esc(target.name)} ${id === alloc.mainId ? '<span class="alloc-main-badge">主目标 · 先挂追击标记</span>' : ""}</strong><small>${esc(hpText)}</small></div></div>` +
          `<div class="alloc-stepper"><button class="stepper-btn" type="button" data-alloc-id="${id}" data-alloc-step="-1" ${count <= 0 ? "disabled" : ""} aria-label="减少一次齐射">−</button><span class="alloc-count">${count}</span><button class="stepper-btn" type="button" data-alloc-id="${id}" data-alloc-step="1" ${total >= required ? "disabled" : ""} aria-label="给这个目标分配一次齐射">+</button></div>` +
          `</div>`
        );
      })
      .join("");
    $("#allocation-content").innerHTML =
      `<span class="eyebrow">${esc(actor.name)} · ${esc(spec ? spec.name : "齐射")}</span>` +
      `<h2 id="allocation-title">为 ${alloc.hits} 次齐射，<br>自由分配目标。</h2>` +
      `<p class="alloc-lead">主目标会先获得「受击追加 ${markText}」标记；随后把 ${alloc.hits} 次各 ${volleyText} 的齐射自由分给敌方小鸟或旗帜——同一目标可承受 1–${alloc.hits} 次，甚至 ${alloc.hits} 次都打同一个目标。每次命中独立结算，并可分别触发该目标身上的追击标记。</p>` +
      `<div class="alloc-list">${rows}</div>` +
      `${tauntOk || !tauntWarn.length ? "" : `<p class="alloc-warn">${esc(tauntWarn.join("；"))}（本次共 ${required} 次齐射）。</p>`}` +
      `<div class="alloc-footer"><div class="alloc-total${total === required ? " is-complete" : ""}">已选 <strong>${total}</strong> / ${required} 次齐射</div><button class="btn btn-primary" type="button" data-alloc-confirm ${total !== required || !tauntOk ? "disabled" : ""}>确认齐射 <span>→</span></button></div>`;
  }

  function changeAllocation(id, delta) {
    const alloc = UI.allocation;
    if (!alloc || !(id in alloc.counts)) return;
    const current = alloc.counts[id] || 0;
    const total = allocationTotal();
    if (delta > 0 && total >= alloc.required) return;
    if (delta < 0 && current <= 0) return;
    alloc.counts[id] = Math.max(0, Math.min(alloc.required, current + delta));
    playSound("click");
    renderAllocationModal();
  }

  function closeAllocationModal(cancel) {
    hideTopModal("#allocation-modal");
    UI.allocation = null;
    if (cancel) {
      UI.pending = null;
      renderBattle();
    }
  }

  function confirmAllocation() {
    const alloc = UI.allocation;
    if (!alloc || allocationTotal() !== alloc.required) {
      toast(`请把齐射的 ${alloc ? alloc.required : 5} 次攻击全部分配完（可重复选择同一目标）。`);
      return;
    }
    const actor = UI.state.units.find((u) => u.id === alloc.unitId);
    const selectedSlots = [];
    alloc.validIds.forEach((id) => {
      for (let i = 0; i < (alloc.counts[id] || 0); i += 1) selectedSlots.push(id);
    });
    if (!E.isTauntGroupValid(UI.state, actor, selectedSlots, alloc.required)) {
      toast("齐射目标没有满足嘲讽要求：请优先勾选带保护性嘲讽的目标和胁迫性嘲讽来源。");
      return;
    }
    const allocation = {};
    Object.keys(alloc.counts).forEach((id) => {
      if (alloc.counts[id] > 0) allocation[id] = alloc.counts[id];
    });
    const action = { kind: alloc.kind, unitId: alloc.unitId, targets: [alloc.mainId], allocation };
    playSound("click");
    executeAction(action);
  }

  function manualEndTurn() {
    const state = UI.state;
    if (!state || state.over || !isHumanSide(state.activeSide) || UI.pending || UI.aiThinking) return;
    if (UI.mode === "online" && UI.online && UI.online.role === "guest") {
      if (UI.online.busy) return;
      if (!sendGuestIntent({ kind: "endTurn" })) {
        toast("网络正在重连，请稍后再结束回合。");
        return;
      }
      UI.online.busy = true;
      UI.selectedUnitId = null;
      UI.pending = null;
      renderBattle();
      refreshOnlineUi();
      toast("已发送“结束回合”，等待房主结算…");
      return;
    }
    UI.selectedUnitId = null;
    UI.lastDice = null;
    E.endTurn(state, UI.rng);
    const events = state.events.slice();
    UI.selectedUnitId = null;
    renderBattle();
    spawnFx(events);
    if (UI.mode === "online" && UI.online && UI.online.role === "host") {
      broadcastOnlineState(events, "end-turn");
      refreshOnlineUi();
    }
    if (state.over) {
      setTimeout(showResult, 500);
      return;
    }
    playSound("click");
    maybeScheduleAI();
  }

  /* ───────────────────────────── 电脑回合 ───────────────────────────── */

  function maybeScheduleAI() {
    const state = UI.state;
    if (UI.mode !== "ai" || !state || state.over || state.activeSide !== 1 || UI.aiThinking) return;
    UI.aiThinking = true;
    const runId = UI.aiRunId;
    renderBattle();
    window.setTimeout(() => runAITurn(runId), 680);
  }

  async function runAITurn(runId) {
    let guard = 0;
    try {
      while (runId === UI.aiRunId && UI.state && !UI.state.over && UI.mode === "ai" && UI.state.activeSide === 1 && guard < 12) {
        await sleep(guard === 0 ? 420 : 720);
        if (runId !== UI.aiRunId || !UI.state || UI.state.over || UI.state.activeSide !== 1) break;
        let action = null;
        try {
          action = AI.chooseAction(UI.state, 1);
        } catch (error) {
          console.error("AI choose failed", error);
        }
        if (action) {
          try {
            E.performAction(UI.state, action, UI.rng);
          } catch (error) {
            console.error("AI action failed", error, action);
            action = null;
          }
        }
        if (!action) {
          try {
            E.endTurn(UI.state, UI.rng);
          } catch (error) {
            console.error(error);
            break;
          }
        }
        const events = UI.state.events.slice();
        UI.selectedUnitId = null;
        UI.pending = null;
        updateLastDice(events);
        renderBattle();
        spawnFx(events);
        playEventsSound(events);
        guard += 1;
        if (UI.state.over) break;
        if (UI.state.activeSide !== 1) break;
      }
    } finally {
      if (runId !== UI.aiRunId) return;
      UI.aiThinking = false;
      if (UI.state && !UI.state.over) {
        if (UI.state.activeSide === 0) {
          UI.selectedUnitId = null;
          renderBattle();
        } else if (UI.mode === "ai" && UI.state.activeSide === 1) {
          renderBattle();
          maybeScheduleAI();
        } else {
          renderBattle();
        }
      } else if (UI.state && UI.state.over) {
        renderBattle();
        setTimeout(showResult, 700);
      }
    }
  }

  /* ───────────────────────────── 结算 ───────────────────────────── */

  function showResult() {
    const state = UI.state;
    if (!state || !state.over || UI.resultShown) return;
    UI.resultShown = true;
    UI.aiThinking = false;
    const winner = state.winner;
    const online = UI.mode === "online" && UI.online;
    const localSide = online && UI.online.role === "guest" ? 1 : 0;
    const localWin = winner === localSide;
    const lost = UI.mode === "ai" ? winner !== 0 : online ? !localWin : false;
    let title;
    let subtitle;
    if (UI.mode === "ai") {
      title = winner === 0 ? "凯旋！" : "惜败";
      subtitle = winner === 0 ? "旗帜突破！你的三鸟小队守住了阵地，也轰开了对手的旗。" : "旗帜倒下了。换一套阵容，或者把某次蓄力留到更值钱的回合。";
    } else if (online) {
      title = localWin ? "凯旋！" : "惜败";
      subtitle = localWin ? "你攻破了对手的旗帜，赢下这场远程联机对局。" : "对手攻破了你的旗帜。返回首页可以创建新房间再战。";
    } else {
      title = winner === 0 ? "玩家一获胜" : "玩家二获胜";
      subtitle = `${sideTitle(winner)} 攻破了对手的旗帜，赢下这场同屏对决。`;
    }
    const lineup = (side) =>
      state.units
        .filter((u) => u.side === side)
        .sort((a, b) => a.slot - b.slot)
        .map((unit) => `<span class="result-bird" title="${esc(unit.name)} · ${esc(unit.className)}">${Art.birdSvg(unit.birdId)}<span>${esc(unit.name)} · ${esc(unit.className)}</span></span>`)
        .join("");
    $("#result-content").innerHTML =
      `<div class="result-top"><span class="eyebrow">${lost ? "对局结束" : "旗帜突破"}</span><h2 id="result-title">${esc(title)}</h2><p>${esc(subtitle)}</p></div>` +
      `<div class="result-body">` +
      `<div class="result-score"><div><span>${esc(shortSide(0))}旗帜</span><strong>${state.flags[0].hp} / ${state.flags[0].maxHp}</strong></div><div class="vs">VS</div><div><span>${esc(shortSide(1))}旗帜</span><strong>${state.flags[1].hp} / ${state.flags[1].maxHp}</strong></div></div>` +
      `<p class="modal-lead" style="text-align:center;margin-bottom:6px">${esc(sideTitle(0))}阵容</p><div class="result-lineup">${lineup(0)}</div>` +
      `<p class="modal-lead" style="text-align:center;margin-bottom:6px">${esc(sideTitle(1))}阵容</p><div class="result-lineup">${lineup(1)}</div>` +
      (online
        ? `<div class="modal-actions" style="justify-content:center"><button class="btn btn-primary btn-lg" type="button" data-result-home>离开房间并返回首页</button></div><p class="result-online-note">本房间对局已结束；再约一局请回到首页创建新房间。</p>`
        : `<div class="modal-actions" style="justify-content:center"><button class="btn btn-ghost" type="button" data-result-home>返回首页</button><button class="btn btn-primary btn-lg" type="button" data-result-replay>再战一局 <span>→</span></button></div>`) +
      `</div>`;
    const panel = $("#result-modal .result-panel");
    panel.classList.toggle("is-lose", lost);
    $("#result-modal").hidden = false;
    syncBodyLock();
    playSound(lost ? "lose" : "win");
    if (!lost) launchConfetti();
  }

  /* ───────────────────────────── 规则与图鉴 ───────────────────────────── */

  function openRules(tab) {
    UI.rulesTab = tab || "base";
    renderRules();
  }

  function renderRules() {
    const tab = UI.rulesTab || "base";
    const notes = D.RULE_NOTES;
    const sources = notes.sources
      .map((source) => `<a href="${esc(source.url)}" target="_blank" rel="noreferrer">▶ ${esc(source.title)} <span>↗</span></a>`)
      .join("");
    const baseLi = notes.base.map((item) => `<li>${esc(item)}</li>`).join("");
    const expLi = notes.expansion.map((item) => `<li>${esc(item)}</li>`).join("");
    const noteLi = IMPL_NOTES.map((item) => `<li>${esc(item)}</li>`).join("");
    const body = tab === "base" ? `<ol class="rule-list">${baseLi}</ol>` : tab === "expansion" ? `<ol class="rule-list">${expLi}</ol>` : `<ol class="rule-list rule-note-list">${noteLi}</ol>`;
    showModalRoot(
      `<div class="modal-content">` +
      `<div class="rule-hero"><span class="eyebrow">${Art.icon("book", 14)} 规则速查 · 视频与手写牌整理</span><h2 id="modal-title">三分钟看懂，然后上桌。</h2><p>先选三只鸟，再让每只鸟每回合动一次。普攻打敌人或旗帜，技能帮己方；先敲掉对方旗帜的获胜。</p><div class="rule-source-row">${sources}</div></div>` +
      `<div class="tab-row" role="tablist" aria-label="规则分类"><button class="tab-btn${tab === "base" ? " is-active" : ""}" type="button" role="tab" aria-selected="${tab === "base"}" data-rules-tab="base">基础规则</button><button class="tab-btn${tab === "expansion" ? " is-active" : ""}" type="button" role="tab" aria-selected="${tab === "expansion"}" data-rules-tab="expansion">扩展：蓄力 / 怒气 / 2v2</button><button class="tab-btn${tab === "notes" ? " is-active" : ""}" type="button" role="tab" aria-selected="${tab === "notes"}" data-rules-tab="notes">网页版口径</button></div>` +
      `${body}` +
      `<p class="rule-footnote">基础规则来自视频内嵌字幕逐句核对；词条换算与未明确之处见「网页版口径」。游戏中的卡牌说明优先于本速查表里的概括。</p>` +
      `</div>`,
      "wide"
    );
  }

  function openCodex(tab) {
    UI.codex = { tab: tab || "classes", color: "all", detailId: null, photo: null };
    renderCodex();
  }

  function renderCodex() {
    const codex = UI.codex;
    let content = "";
    if (codex.photo) {
      content =
        `<button class="back-link" type="button" data-codex-back>← 返回${codex.photo.from === "birds" ? "小鸟与旗帜" : "手写原牌"}</button>` +
        `<div class="photo-view"><h2 id="modal-title" style="margin-top:0">${esc(codex.photo.title)}</h2><p class="modal-lead" style="margin-bottom:15px">用户提供的手写原牌照片，供对照原件与转录内容。</p><img src="${photoUrl(codex.photo.rel)}" alt="${esc(codex.photo.title)}"></div>`;
      showModalRoot(content, "wide");
      return;
    }
    if (codex.detailId) {
      const cls = D.byId[codex.detailId];
      const color = D.COLORS[cls.color];
      const bird = D.birdsById[cls.birdId];
      const moves = [
        ["普攻", "attack", cls.attack],
        ["蓄力", "charge", cls.charge],
        ["技能", "skill", cls.skill],
        ["怒气技", "rage", cls.rage]
      ]
        .map(([label, key, move]) => `<div class="move-row"><h4><span>${label}</span>${esc(move.name)}</h4><p>${esc(move.desc)}</p></div>`)
        .join("");
      content =
        `<button class="back-link" type="button" data-codex-back>← 返回职业牌图鉴</button>` +
        `<div class="detail-layout" style="--c-ink:${color.ink};--c-soft:${color.soft};--c-bright:${color.bright}">` +
        `<figure class="detail-photo" style="margin:0"><img src="${photoUrl(`photos/${cls.id}.jpg`)}" alt="${esc(cls.name)}手写原牌" loading="lazy"><figcaption>手写原牌照片 · 用户提供<br>下面同时保留转录原文与网页版可执行说明</figcaption></figure>` +
        `<div class="detail-info"><div class="detail-title"><h2 id="modal-title">${esc(cls.name)}</h2><span class="detail-bird-badge">${esc(color.name)} · ${esc(bird.name)}</span></div>` +
        `<p class="detail-role">${esc(cls.role)}　·　所属小鸟：${esc(bird.name)}（${bird.hp} 血）</p>` +
        `<div class="move-list">${moves}</div>` +
        `<details class="raw-details"><summary>查看完整手写原文转录</summary><pre>${esc(cls.raw)}</pre></details>` +
        `<p class="rule-footnote" style="margin-top:11px">手写牌中未注明持续时间的状态在本网页版默认按 2 回合处理。<code>(N)</code> 与 <code>[N]</code> 都表示持续 N 回合；<code>[N]</code>（手写牌里形似〈N〉）表示该效果到期前<strong>不可驱散</strong>，对驱散与净化均生效。数字与斜杠的换算见「规则速查 → 网页版口径」。</p>` +
        `</div></div>`;
      showModalRoot(content, "wide");
      return;
    }

    const tabs = [
      ["classes", "职业牌", "30"],
      ["birds", "小鸟与旗帜", "5"],
      ["photos", "手写原牌", "6"]
    ]
      .map(([key, label, count]) => `<button class="tab-btn${codex.tab === key ? " is-active" : ""}" type="button" role="tab" aria-selected="${codex.tab === key}" data-codex-tab="${key}">${label} ${count}</button>`)
      .join("");
    content =
      `<div class="codex-topbar"><div><span class="eyebrow">${Art.icon("cards", 14)} 卡牌图鉴 · 手写原牌数字化</span><h2 id="modal-title">30 张职业牌，5 只小鸟。</h2><p>每只鸟有 6 个职业。点任意职业牌查看它的骰子公式、蓄力、技能、怒气技，以及用户提供的原牌照片。</p></div><span class="codex-count">${codex.tab === "classes" ? "30 CLASSES" : codex.tab === "birds" ? "5 BIRDS" : "6 SHEETS"}</span></div>` +
      `<div class="tab-row" role="tablist" aria-label="图鉴分类">${tabs}</div>`;

    if (codex.tab === "classes") {
      const filters = [["all", "全部"]].concat(Object.keys(D.COLORS).map((key) => [key, D.COLORS[key].name + "色"]));
      const filterHtml = filters
        .map(([key, label]) => {
          const count = key === "all" ? D.CLASSES.length : D.CLASSES.filter((c) => c.color === key).length;
          const dot = key === "all" ? "" : `<span class="filter-dot color-${key}"></span>`;
          return `<button class="filter-chip${codex.color === key ? " is-active" : ""}" type="button" data-codex-color="${key}">${dot}${label} <span style="opacity:.65">${count}</span></button>`;
        })
        .join("");
      const classes = D.CLASSES.filter((c) => codex.color === "all" || c.color === codex.color);
      const grid = classes
        .map((cls) => {
          const color = D.COLORS[cls.color];
          const bird = D.birdsById[cls.birdId];
          return (
            `<button class="codex-card color-${cls.color}" type="button" data-codex-class="${cls.id}" style="--c-ink:${color.ink};--c-bright:${color.bright};--c-soft:${color.soft}">` +
            `<span class="codex-bird-line"><span>${color.name} · ${esc(bird.name)}</span><span>${esc(cls.role.split(" / ")[0])}</span></span>` +
            `<h3>${esc(cls.name)}</h3><p class="codex-role">${esc(cls.role)}</p>` +
            `<p class="codex-peek">${esc(cls.attack.name)}：${esc(cls.attack.desc)}</p><span class="codex-link">查看卡面与全部效果 →</span></button>`
          );
        })
        .join("");
      content += `<div class="filter-row" aria-label="按颜色筛选">${filterHtml}</div><div class="codex-grid">${grid}</div>`;
    } else if (codex.tab === "birds") {
      content +=
        `<p class="modal-lead" style="margin-bottom:12px">每只鸟有不同生命值与一个角色大招；消耗整管 30 点怒气可使用。手写面板左侧数字即生命值，面板上方的文字是角色大招，点开原牌可放大查看。</p>` +
        `<div class="bird-codex-grid">` +
        D.BIRDS.map((bird) => {
          const color = D.COLORS[bird.color];
          const ratings = Object.entries(bird.rating)
            .map(([label, value]) => `<span>${label} ${value}/5</span>`)
            .join("");
          return (
            `<article class="bird-codex-card color-${bird.color}" style="--c-ink:${color.ink};--c-soft:${color.soft}">` +
            `<div class="bc-art">${Art.birdSvg(bird.id)}</div><h3>${esc(bird.name)}</h3><p class="bc-title">${esc(bird.title)} · ${bird.hp} 点生命</p>` +
            `<div class="bc-stats">${ratings}</div>` +
            `<p class="bc-ult"><strong>${Art.icon("crown", 13)} 角色大招：${esc(bird.ultimate.name)}</strong>${esc(bird.ultimate.desc)}</p>` +
            `<img class="bird-codex-photo" src="${photoUrl(`photos/boards/${bird.id}.jpg`)}" alt="${esc(bird.name)}手写角色面板" loading="lazy" data-photo-board="${bird.id}">` +
            `<p class="bc-title" style="margin:6px 0 0">点面板看手写原牌 ↗</p></article>`
          );
        }).join("") +
        `</div>`;
    } else {
      const sheets = [
        ["red", "红色职业牌 · 怒鸟红"],
        ["yellow", "黄色职业牌 · 飞镖黄"],
        ["white", "白色职业牌 · 白公主"],
        ["black", "黑色职业牌 · 炸弹黑"],
        ["blue", "蓝色职业牌 · 蓝弟弟"],
        ["boards", "小鸟面板、弹弓与计数板"]
      ];
      content +=
        `<p class="modal-lead" style="margin-bottom:14px">这 6 张照片是用户提供的完整原牌：5 种颜色各 6 张职业牌，以及 6 张面板照片。点击任意一张可放大对照。</p>` +
        `<div class="sheet-grid">${sheets
          .map(([key, title]) => `<button class="sheet-card" type="button" data-photo-sheet="${key}" data-photo-title="${esc(title)}"><img src="${photoUrl(`photos/sheets/${key}.jpg`)}" alt="${esc(title)}" loading="lazy"><span>${esc(title)}</span></button>`)
          .join("")}</div>`;
    }
    showModalRoot(content, "wide");
  }

  function openPhoto(rel, title, from) {
    UI.codex.photo = { rel, title, from: from || "photos" };
    renderCodex();
  }

  /* ───────────────────────────── 事件绑定 ───────────────────────────── */

  function handleDocumentClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const closeGeneric = target.closest("[data-close-modal]");
    if (closeGeneric) {
      closeModalRoot();
      return;
    }
    const closeUlt = target.closest("[data-close-ult]");
    if (closeUlt) {
      hideTopModal("#ult-modal");
      UI.ultUnitId = null;
      return;
    }
    const closeAlloc = target.closest("[data-close-allocation]");
    if (closeAlloc) {
      closeAllocationModal(true);
      return;
    }
    if (target.closest("[data-confirm-yes]")) {
      const action = UI.confirmAction;
      closeModalRoot();
      if (typeof action === "function") action();
      return;
    }
    if (target.closest("[data-confirm-no]")) {
      closeModalRoot();
      return;
    }
    if (target.closest("[data-online-create]")) {
      startOnlineHost();
      return;
    }
    if (target.closest("[data-online-join]")) {
      const input = $("#online-room-input");
      joinOnlineRoom(input ? input.value : "");
      return;
    }
    if (target.closest("[data-copy-online-link]")) {
      const input = $("#online-link-input");
      if (!input) return;
      input.focus();
      input.select();
      const value = input.value;
      const fallback = () => {
        try { return document.execCommand("copy"); } catch (error) { return false; }
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(value).then(
          () => toast("邀请链接已复制，发给朋友就能加入房间。"),
          () => toast(fallback() ? "邀请链接已复制，发给朋友就能加入房间。" : "复制失败：请长按输入框里的链接手动复制。")
        );
      } else {
        toast(fallback() ? "邀请链接已复制，发给朋友就能加入房间。" : "复制失败：请长按输入框里的链接手动复制。");
      }
      return;
    }
    if (target.closest("[data-go-home]")) {
      requestGoHome();
      return;
    }
    if (target.closest("[data-open-rules]")) {
      openRules("base");
      return;
    }
    if (target.closest("[data-open-codex]")) {
      openCodex("classes");
      return;
    }
    const rulesTab = target.closest("[data-rules-tab]");
    if (rulesTab) {
      UI.rulesTab = rulesTab.dataset.rulesTab;
      playSound("click");
      renderRules();
      return;
    }
    const codexTab = target.closest("[data-codex-tab]");
    if (codexTab) {
      UI.codex.tab = codexTab.dataset.codexTab;
      UI.codex.detailId = null;
      UI.codex.photo = null;
      playSound("click");
      renderCodex();
      return;
    }
    const codexColor = target.closest("[data-codex-color]");
    if (codexColor) {
      UI.codex.color = codexColor.dataset.codexColor;
      playSound("click");
      renderCodex();
      return;
    }
    const codexClass = target.closest("[data-codex-class]");
    if (codexClass) {
      UI.codex.detailId = codexClass.dataset.codexClass;
      UI.codex.photo = null;
      playSound("click");
      renderCodex();
      $("#modal-panel").scrollTop = 0;
      return;
    }
    if (target.closest("[data-codex-back]")) {
      UI.codex.detailId = null;
      UI.codex.photo = null;
      playSound("click");
      renderCodex();
      return;
    }
    const sheet = target.closest("[data-photo-sheet]");
    if (sheet) {
      openPhoto(`photos/sheets/${sheet.dataset.photoSheet}.jpg`, sheet.dataset.photoTitle || "手写原牌", "photos");
      playSound("click");
      return;
    }
    const boardPhoto = target.closest("[data-photo-board]");
    if (boardPhoto) {
      const bird = D.birdsById[boardPhoto.dataset.photoBoard];
      openPhoto(`photos/boards/${bird.id}.jpg`, `${bird.name} · 手写角色面板`, "birds");
      playSound("click");
      return;
    }
    const passNext = target.closest("[data-pass-next]");
    if (passNext) {
      playSound("click");
      const action = UI.passAction;
      UI.passAction = null;
      if (typeof action === "function") action();
      return;
    }
    if (target.closest("[data-result-home]")) {
      hideTopModal("#result-modal");
      goHome();
      return;
    }
    if (target.closest("[data-result-replay]")) {
      const mode = UI.mode;
      hideTopModal("#result-modal");
      startMode(mode);
      return;
    }
    const draftButton = target.closest("[data-draft-class]");
    if (draftButton) {
      handleDraftChoice(draftButton);
      return;
    }
    const allocButton = target.closest("[data-alloc-id]");
    if (allocButton) {
      changeAllocation(allocButton.dataset.allocId, Number(allocButton.dataset.allocStep));
      return;
    }
    if (target.closest("[data-alloc-confirm]")) {
      confirmAllocation();
      return;
    }
    const ultOption = target.closest("[data-ult-kind]");
    if (ultOption) {
      chooseUltKind(ultOption.dataset.ultKind);
      return;
    }
    const cancelTarget = target.closest("[data-cancel-target]");
    if (cancelTarget) {
      cancelPending();
      return;
    }
    if (target.closest("[data-confirm-action]")) {
      const pending = UI.pending;
      if (pending) executeAction({ kind: pending.kind, unitId: pending.unitId, targets: [] });
      return;
    }
    const actionButton = target.closest("[data-action-kind]");
    const chargePreviewButton = target.closest("[data-charge-preview]");
    if (chargePreviewButton) {
      openChargePreview(chargePreviewButton.dataset.chargePreview);
      return;
    }
    if (actionButton) {
      beginAction(actionButton.dataset.actionKind);
      return;
    }
    const statusButton = target.closest("[data-status-unit]");
    if (statusButton) {
      openStatusDetail(statusButton.dataset.statusUnit, Number(statusButton.dataset.statusIndex));
      return;
    }
    const unitButton = target.closest("[data-unit-id]");
    if (unitButton) {
      selectUnit(unitButton.dataset.unitId);
      return;
    }
    const flagButton = target.closest("[data-target-id]");
    if (flagButton) {
      if (UI.pending) chooseTarget(flagButton.dataset.targetId);
      return;
    }
  }

  function handleEscape() {
    if (!$("#allocation-modal").hidden) {
      closeAllocationModal(true);
      return;
    }
    if (!$("#ult-modal").hidden) {
      hideTopModal("#ult-modal");
      UI.ultUnitId = null;
      return;
    }
    if (!$("#modal-root").hidden) {
      closeModalRoot();
      return;
    }
    if (UI.pending) cancelPending();
  }

  function handleActionHelp(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const button = target.closest(".action-btn[data-desc]");
    if (!button) return;
    const help = $("#action-help");
    if (help) help.textContent = button.dataset.desc || "";
  }

  function bindEvents() {
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") handleEscape();
    });
    document.addEventListener("mouseover", handleActionHelp);
    document.addEventListener("focusin", handleActionHelp);
    window.addEventListener("resize", handleViewportChange);
    $("#btn-start-ai").addEventListener("click", () => startMode("ai"));
    $("#btn-start-hotseat").addEventListener("click", () => startMode("hotseat"));
    $("#btn-start-online").addEventListener("click", openOnlineModal);
    const landscapeButton = $("#btn-landscape");
    if (landscapeButton) landscapeButton.addEventListener("click", enterLandscapeMode);
    const exitLandscapeButton = $("#btn-exit-force-landscape");
    if (exitLandscapeButton) exitLandscapeButton.addEventListener("click", exitForcedLandscape);
    $("#btn-draft-back").addEventListener("click", () => goHome());
    $("#btn-draft-confirm").addEventListener("click", confirmDraft);
    $("#btn-end-turn").addEventListener("click", manualEndTurn);
    $("#btn-sound").addEventListener("click", () => {
      UI.prefs.sound = !UI.prefs.sound;
      savePrefs();
      updateSoundButton();
      if (UI.prefs.sound) playSound("click");
    });
  }

  function init() {
    loadPrefs();
    hydrateStaticIcons();
    $("#hero-visual").innerHTML = Art.heroVisualMarkup();
    bindEvents();
    updateSoundButton();
    if (window.__ABH_OFFLINE_FILE__ && $("#btn-start-online")) {
      $("#btn-start-online").title = "联机对战请打开 GitHub Pages 在线版";
    }
    setScreen("home");
    const invitedRoom = window.HeroesOnline ? window.HeroesOnline.roomFromUrl() : "";
    if (invitedRoom) joinOnlineRoom(invitedRoom);
  }

  // Small debugging / automated-test surface. Gameplay itself never depends on it.
  window.__ABH_DEBUG__ = {
    UI,
    renderBattle,
    showResult,
    openChargePreview,
    spawnFx,
    openUltModal,
    openAllocationModal,
    showPassModal,
    startBattle,
    startMode,
    startOnlineHost,
    joinOnlineRoom,
    openOnlineModal,
    goHome,
    closeModalRoot,
    renderCodex,
    renderRules
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
