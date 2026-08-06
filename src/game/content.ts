/** 星尘回路 — 内容表（第二期 100 轮扩展） */

export type UpgradeId =
  | "damage" | "firerate" | "multishot" | "pierce" | "speed"
  | "vitality" | "magnet" | "regen" | "range" | "armor"
  | "crit" | "lifesteal" | "orbit" | "freeze" | "ricochet"
  | "overclock" | "shield" | "dash" | "xpboost" | "greed"
  | "homing" | "explode" | "chain" | "thorns" | "timeslow"
  | "drone" | "vampnova" | "radar" | "emergency" | "beacon";

export type UpgradeMeta = {
  id: UpgradeId;
  title: string;
  desc: (n: number) => string;
  max: number;
  weight: number;
};

export const UPGRADES: UpgradeMeta[] = [
  { id: "damage", title: "星尘核心", desc: (n) => `子弹伤害 +25%（${n}）`, max: 6, weight: 10 },
  { id: "firerate", title: "脉冲加速", desc: (n) => `射速提升（${n}）`, max: 6, weight: 10 },
  { id: "multishot", title: "分束矩阵", desc: (n) => `额外 ${n} 发子弹`, max: 4, weight: 8 },
  { id: "pierce", title: "相位穿透", desc: (n) => `穿透 ${n} 目标`, max: 4, weight: 8 },
  { id: "speed", title: "滑流推进", desc: (n) => `移速 +12%（${n}）`, max: 5, weight: 9 },
  { id: "vitality", title: "谐振护壳", desc: (n) => `最大生命 +20 并回满（${n}）`, max: 6, weight: 9 },
  { id: "magnet", title: "引力收集", desc: (n) => `拾取范围扩大（${n}）`, max: 4, weight: 7 },
  { id: "regen", title: "纳米修复", desc: (n) => `每秒回复 ${n * 1.5}`, max: 4, weight: 7 },
  { id: "range", title: "远航弹道", desc: (n) => `子弹更快更远（${n}）`, max: 5, weight: 8 },
  { id: "armor", title: "衍射镀层", desc: (n) => `减伤 ${n * 8}%`, max: 5, weight: 8 },
  { id: "crit", title: "临界折射", desc: (n) => `暴击率 ${(12 + n * 8).toFixed(0)}%`, max: 5, weight: 7 },
  { id: "lifesteal", title: "虹吸协议", desc: (n) => `击杀回复 ${2 + n}`, max: 4, weight: 6 },
  { id: "orbit", title: "环轨侍从", desc: (n) => `环绕体 ×${n}`, max: 3, weight: 5 },
  { id: "freeze", title: "冷凝弹头", desc: (n) => `减速 ${15 + n * 10}%`, max: 4, weight: 6 },
  { id: "ricochet", title: "弹射棱镜", desc: (n) => `弹射 ${n} 次`, max: 3, weight: 5 },
  { id: "overclock", title: "过载核心", desc: (n) => `低血伤害 +${n * 20}%`, max: 3, weight: 5 },
  { id: "shield", title: "相位屏障", desc: (n) => `每 ${12 - n}s 抵伤一次`, max: 3, weight: 6 },
  { id: "dash", title: "瞬移脉冲", desc: (n) => `冲刺强化（${n}）`, max: 2, weight: 5 },
  { id: "xpboost", title: "解析增幅", desc: (n) => `经验 +${n * 20}%`, max: 4, weight: 6 },
  { id: "greed", title: "星屑收集", desc: (n) => `得分/星屑 +${n * 15}%`, max: 4, weight: 5 },
  { id: "homing", title: "寻迹协议", desc: (n) => `子弹轻微追踪（${n}）`, max: 3, weight: 5 },
  { id: "explode", title: "裂变弹头", desc: (n) => `击杀掉落小爆炸（${n}）`, max: 3, weight: 5 },
  { id: "chain", title: "链式电弧", desc: (n) => `命中弹射电弧 ${n} 段`, max: 3, weight: 4 },
  { id: "thorns", title: "反伤棘刺", desc: (n) => `接触反伤 ${n * 12}`, max: 4, weight: 5 },
  { id: "timeslow", title: "时域稀释", desc: (n) => `附近敌人再减速 ${n * 8}%`, max: 3, weight: 4 },
  { id: "drone", title: "无人机舱", desc: (n) => `战斗无人机 ×${n}`, max: 3, weight: 4 },
  { id: "vampnova", title: "虹吸新星", desc: (n) => `每 ${10 - n}s 范围吸血`, max: 3, weight: 4 },
  { id: "radar", title: "预警雷达", desc: (n) => `精英/Boss 高亮 + 小地图增强`, max: 1, weight: 3 },
  { id: "emergency", title: "紧急协议", desc: (n) => `首次低于 20% 血回复 ${25 + n * 15}%`, max: 2, weight: 4 },
  { id: "beacon", title: "导航信标", desc: (n) => `拾取经验球额外 +${n * 2}`, max: 3, weight: 5 },
];

export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<
  UpgradeId,
  UpgradeMeta
>;

export type EnemyKind =
  | "drone" | "brute" | "dart" | "orb" | "spitter" | "splitter"
  | "phantom" | "miner" | "healer" | "elite" | "miniboss" | "boss";

export type CodexEntry = {
  kind: EnemyKind;
  name: string;
  blurb: string;
};

export const CODEX: CodexEntry[] = [
  { kind: "drone", name: "巡游噪点", blurb: "最常见的异常信号，群体压迫。" },
  { kind: "dart", name: "疾锋", blurb: "高速突进，脆弱但难躲。" },
  { kind: "brute", name: "重铠体", blurb: "高生命近战，压迫走位。" },
  { kind: "orb", name: "环绕体", blurb: "保持距离并远程射击。" },
  { kind: "spitter", name: "喷吐体", blurb: "扇形弹幕，优先击破。" },
  { kind: "splitter", name: "分裂核", blurb: "死亡分裂为两个小体。" },
  { kind: "phantom", name: "幽影", blurb: "接近时半透明，伤害更高。" },
  { kind: "miner", name: "布雷者", blurb: "留下静止雷区。" },
  { kind: "healer", name: "修复体", blurb: "为附近敌人缓慢回血。" },
  { kind: "miniboss", name: "节点守卫", blurb: "中型精英，每数波出现。" },
  { kind: "boss", name: "核心体", blurb: "主回路干扰源，每 5 波。" },
  { kind: "elite", name: "精英标记", blurb: "任意种类的强化个体。" },
];

export type AchievementId =
  | "first_blood" | "wave_5" | "wave_10" | "wave_15" | "wave_20"
  | "combo_10" | "combo_25" | "combo_40"
  | "boss_kill" | "miniboss_kill" | "boss_3"
  | "score_5k" | "score_20k" | "score_50k"
  | "no_damage_wave" | "level_10" | "level_15"
  | "kills_100" | "kills_500" | "kills_2000"
  | "all_upgrades" | "daily_clear" | "meta_shop"
  | "hard_clear" | "nightmare_clear" | "prestige_1"
  | "codex_half" | "codex_all" | "dash_master" | "perfect_run";

export type AchievementDef = {
  id: AchievementId;
  title: string;
  desc: string;
  dust: number;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_blood", title: "初次接触", desc: "击杀第一个异常信号", dust: 5 },
  { id: "wave_5", title: "第五频段", desc: "抵达第 5 波", dust: 15 },
  { id: "wave_10", title: "深空回路", desc: "抵达第 10 波", dust: 40 },
  { id: "wave_15", title: "深渊航线", desc: "抵达第 15 波", dust: 70 },
  { id: "wave_20", title: "尽头之外", desc: "抵达第 20 波", dust: 120 },
  { id: "combo_10", title: "节奏十连", desc: "达成 10 连击", dust: 15 },
  { id: "combo_25", title: "风暴连段", desc: "达成 25 连击", dust: 35 },
  { id: "combo_40", title: "超频连段", desc: "达成 40 连击", dust: 60 },
  { id: "boss_kill", title: "核心解体", desc: "击破一个核心体", dust: 30 },
  { id: "miniboss_kill", title: "节点拆除", desc: "击破节点守卫", dust: 25 },
  { id: "boss_3", title: "三重坍缩", desc: "单局击破 3 个核心体", dust: 80 },
  { id: "score_5k", title: "五千星屑", desc: "单局 ≥ 5000", dust: 20 },
  { id: "score_20k", title: "两万航迹", desc: "单局 ≥ 20000", dust: 50 },
  { id: "score_50k", title: "五万脉冲", desc: "单局 ≥ 50000", dust: 100 },
  { id: "no_damage_wave", title: "完美频段", desc: "一整波不受伤", dust: 25 },
  { id: "level_10", title: "十重解析", desc: "单局 10 级", dust: 25 },
  { id: "level_15", title: "十五重解析", desc: "单局 15 级", dust: 45 },
  { id: "kills_100", title: "清道夫", desc: "累计击杀 100", dust: 20 },
  { id: "kills_500", title: "回路卫士", desc: "累计击杀 500", dust: 60 },
  { id: "kills_2000", title: "星尘清道", desc: "累计击杀 2000", dust: 150 },
  { id: "all_upgrades", title: "全谱构筑", desc: "单局 8 种不同强化", dust: 40 },
  { id: "daily_clear", title: "每日航线", desc: "完成每日挑战", dust: 45 },
  { id: "meta_shop", title: "补给站访客", desc: "商店购买一次", dust: 10 },
  { id: "hard_clear", title: "高压认证", desc: "困难模式抵达第 8 波", dust: 55 },
  { id: "nightmare_clear", title: "噩梦航员", desc: "噩梦模式抵达第 6 波", dust: 90 },
  { id: "prestige_1", title: "再校准", desc: "进行一次声望重置", dust: 80 },
  { id: "codex_half", title: "半册图鉴", desc: "解锁半数图鉴", dust: 40 },
  { id: "codex_all", title: "全谱图鉴", desc: "解锁全部图鉴", dust: 100 },
  { id: "dash_master", title: "瞬移诗人", desc: "单局冲刺 30 次", dust: 30 },
  { id: "perfect_run", title: "零伤航段", desc: "单局到第 5 波总承伤为 0", dust: 75 },
];

export type ShopItemId =
  | "start_hp" | "start_damage" | "start_speed" | "extra_reroll"
  | "dust_magnet" | "second_wind" | "start_armor" | "lucky"
  | "dash_boot" | "xp_chip";

export type ShopItem = {
  id: ShopItemId;
  title: string;
  desc: string;
  cost: number;
  max: number;
};

export const SHOP_ITEMS: ShopItem[] = [
  { id: "start_hp", title: "启航护盾", desc: "开局最大生命 +15 / 级", cost: 40, max: 5 },
  { id: "start_damage", title: "校准枪芯", desc: "开局伤害 +8% / 级", cost: 50, max: 5 },
  { id: "start_speed", title: "轻质骨架", desc: "开局移速 +5% / 级", cost: 35, max: 4 },
  { id: "extra_reroll", title: "重投协议", desc: "升级重投 +1 / 级", cost: 80, max: 2 },
  { id: "dust_magnet", title: "星屑倍增", desc: "结算星屑 +20% / 级", cost: 60, max: 3 },
  { id: "second_wind", title: "二次点火", desc: "每局首次致死保命", cost: 120, max: 1 },
  { id: "start_armor", title: "镀层预制", desc: "开局减伤 +4% / 级", cost: 55, max: 4 },
  { id: "lucky", title: "幸运解析", desc: "升级稀有选项权重提升", cost: 90, max: 2 },
  { id: "dash_boot", title: "冲刺靴", desc: "开局自带 1 层冲刺", cost: 70, max: 1 },
  { id: "xp_chip", title: "经验芯片", desc: "开局经验获取 +10% / 级", cost: 45, max: 4 },
];

export type DifficultyId = "normal" | "hard" | "nightmare" | "zen";

export type DifficultyDef = {
  id: DifficultyId;
  title: string;
  desc: string;
  enemyHp: number;
  enemySpeed: number;
  spawn: number;
  scoreMul: number;
  dustMul: number;
  playerDmgTaken: number;
};

export const DIFFICULTIES: DifficultyDef[] = [
  { id: "normal", title: "标准", desc: "默认平衡", enemyHp: 1, enemySpeed: 1, spawn: 1, scoreMul: 1, dustMul: 1, playerDmgTaken: 1 },
  { id: "hard", title: "困难", desc: "敌人更硬更快", enemyHp: 1.35, enemySpeed: 1.12, spawn: 1.15, scoreMul: 1.35, dustMul: 1.25, playerDmgTaken: 1.15 },
  { id: "nightmare", title: "噩梦", desc: "高压生存", enemyHp: 1.7, enemySpeed: 1.22, spawn: 1.3, scoreMul: 1.8, dustMul: 1.6, playerDmgTaken: 1.35 },
  { id: "zen", title: "禅意", desc: "更轻松的巡航", enemyHp: 0.75, enemySpeed: 0.9, spawn: 0.8, scoreMul: 0.7, dustMul: 0.85, playerDmgTaken: 0.8 },
];

export const TIPS = [
  "连击越高倍率越高，尽量别断。",
  "环绕体适合清近身小怪。",
  "核心体每 5 波出现，留好走位空间。",
  "冷凝弹头对精英和 Boss 很有用。",
  "低血量时过载核心会大幅提高伤害。",
  "每日挑战使用固定种子，方便比分。",
  "商店强化会带到每一局开局。",
  "完美一波（不受伤）可解锁成就。",
  "手机端右摇杆瞄准并自动开火。",
  "升级卡可用键盘 1 / 2 / 3 快速选择。",
  "噩梦模式敌人更凶，但星屑更丰厚。",
  "图鉴靠击杀解锁，收集有成就奖励。",
  "声望重置会清空商店等级换永久加成。",
  "冲刺可取消部分危险弹幕走位。",
  "修复体要优先击破，否则清不完。",
];

export type WaveEventId = "swarm" | "eclipse" | "meteors" | "elite_raid" | "calm" | "blackout" | "goldrush" | "gravity";

export function waveEventFor(wave: number, rng: () => number): WaveEventId | null {
  if (wave < 3) return null;
  if (wave % 5 === 0) return null;
  const r = rng();
  if (r < 0.1) return "swarm";
  if (r < 0.17) return "eclipse";
  if (r < 0.24) return "meteors";
  if (r < 0.31) return "elite_raid";
  if (r < 0.37) return "calm";
  if (r < 0.43) return "blackout";
  if (r < 0.49) return "goldrush";
  if (r < 0.55) return "gravity";
  return null;
}

export const WAVE_EVENT_LABEL: Record<WaveEventId, string> = {
  swarm: "虫群潮汐",
  eclipse: "蚀暗频段",
  meteors: "流星雨",
  elite_raid: "精英突袭",
  calm: "静默窗口",
  blackout: "信号黑障",
  goldrush: "星屑喷涌",
  gravity: "引力紊乱",
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailySeed(d = new Date()): number {
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
