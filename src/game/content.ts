/** 星尘回路 — 内容表（升级 / 敌人 / 成就 / 波次事件 / 商店） */

export type UpgradeId =
  | "damage"
  | "firerate"
  | "multishot"
  | "pierce"
  | "speed"
  | "vitality"
  | "magnet"
  | "regen"
  | "range"
  | "armor"
  | "crit"
  | "lifesteal"
  | "orbit"
  | "freeze"
  | "ricochet"
  | "overclock"
  | "shield"
  | "dash"
  | "xpboost"
  | "greed";

export type UpgradeMeta = {
  id: UpgradeId;
  title: string;
  desc: (n: number) => string;
  max: number;
  weight: number;
};

export const UPGRADES: UpgradeMeta[] = [
  { id: "damage", title: "星尘核心", desc: (n) => `子弹伤害 +25%（${n} 层）`, max: 6, weight: 10 },
  { id: "firerate", title: "脉冲加速", desc: (n) => `开火间隔缩短（${n} 层）`, max: 6, weight: 10 },
  { id: "multishot", title: "分束矩阵", desc: (n) => `额外发射 ${n} 发子弹`, max: 4, weight: 8 },
  { id: "pierce", title: "相位穿透", desc: (n) => `穿透 ${n} 个目标`, max: 4, weight: 8 },
  { id: "speed", title: "滑流推进", desc: (n) => `移速 +12%（${n} 层）`, max: 5, weight: 9 },
  { id: "vitality", title: "谐振护壳", desc: (n) => `最大生命 +20 并回满（${n} 层）`, max: 6, weight: 9 },
  { id: "magnet", title: "引力收集", desc: (n) => `拾取范围扩大（${n} 层）`, max: 4, weight: 7 },
  { id: "regen", title: "纳米修复", desc: (n) => `每秒回复 ${n * 1.5} 生命`, max: 4, weight: 7 },
  { id: "range", title: "远航弹道", desc: (n) => `子弹更快更远（${n} 层）`, max: 5, weight: 8 },
  { id: "armor", title: "衍射镀层", desc: (n) => `减伤 ${n * 8}%`, max: 5, weight: 8 },
  { id: "crit", title: "临界折射", desc: (n) => `暴击率 ${(12 + n * 8).toFixed(0)}% · 伤害×2`, max: 5, weight: 7 },
  { id: "lifesteal", title: "虹吸协议", desc: (n) => `击杀回复 ${2 + n} 生命`, max: 4, weight: 6 },
  { id: "orbit", title: "环轨侍从", desc: (n) => `环绕体 ×${n} 自动打击`, max: 3, weight: 5 },
  { id: "freeze", title: "冷凝弹头", desc: (n) => `命中减速 ${15 + n * 10}%`, max: 4, weight: 6 },
  { id: "ricochet", title: "弹射棱镜", desc: (n) => `子弹弹射 ${n} 次`, max: 3, weight: 5 },
  { id: "overclock", title: "过载核心", desc: (n) => `低血量时伤害 +${n * 20}%`, max: 3, weight: 5 },
  { id: "shield", title: "相位屏障", desc: (n) => `每 ${12 - n} 秒抵消一次伤害`, max: 3, weight: 6 },
  { id: "dash", title: "瞬移脉冲", desc: (n) => `Shift/双击方向短距冲刺（${n}）`, max: 2, weight: 5 },
  { id: "xpboost", title: "解析增幅", desc: (n) => `经验获取 +${n * 20}%`, max: 4, weight: 6 },
  { id: "greed", title: "星屑收集", desc: (n) => `得分 +${n * 15}% · 星屑 +${n * 10}%`, max: 4, weight: 5 },
];

export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<
  UpgradeId,
  UpgradeMeta
>;

export type EnemyKind = "drone" | "brute" | "dart" | "orb" | "spitter" | "splitter" | "elite" | "boss";

export type AchievementId =
  | "first_blood"
  | "wave_5"
  | "wave_10"
  | "combo_10"
  | "combo_25"
  | "boss_kill"
  | "score_5k"
  | "score_20k"
  | "no_damage_wave"
  | "level_10"
  | "kills_100"
  | "kills_500"
  | "all_upgrades"
  | "daily_clear"
  | "meta_shop";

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
  { id: "combo_10", title: "节奏十连", desc: "达成 10 连击", dust: 15 },
  { id: "combo_25", title: "风暴连段", desc: "达成 25 连击", dust: 35 },
  { id: "boss_kill", title: "核心解体", desc: "击破一个核心体", dust: 30 },
  { id: "score_5k", title: "五千星屑", desc: "单局得分 ≥ 5000", dust: 20 },
  { id: "score_20k", title: "两万航迹", desc: "单局得分 ≥ 20000", dust: 50 },
  { id: "no_damage_wave", title: "完美频段", desc: "一整波不受伤", dust: 25 },
  { id: "level_10", title: "十重解析", desc: "单局达到 10 级", dust: 25 },
  { id: "kills_100", title: "清道夫", desc: "累计击杀 100", dust: 20 },
  { id: "kills_500", title: "回路卫士", desc: "累计击杀 500", dust: 60 },
  { id: "all_upgrades", title: "全谱构筑", desc: "单局拿满 8 种不同强化", dust: 40 },
  { id: "daily_clear", title: "每日航线", desc: "完成一次每日挑战", dust: 45 },
  { id: "meta_shop", title: "补给站访客", desc: "在星屑商店购买一次", dust: 10 },
];

export type ShopItemId =
  | "start_hp"
  | "start_damage"
  | "start_speed"
  | "extra_reroll"
  | "dust_magnet"
  | "second_wind";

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
  { id: "extra_reroll", title: "重投协议", desc: "升级时可重投次数 +1 / 级", cost: 80, max: 2 },
  { id: "dust_magnet", title: "星屑倍增", desc: "结算星屑 +20% / 级", cost: 60, max: 3 },
  { id: "second_wind", title: "二次点火", desc: "每局首次致死改为 1 血并无敌 2 秒", cost: 120, max: 1 },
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
];

export type WaveEventId = "swarm" | "eclipse" | "meteors" | "elite_raid" | "calm";

export function waveEventFor(wave: number, rng: () => number): WaveEventId | null {
  if (wave < 3) return null;
  if (wave % 5 === 0) return null; // boss wave
  const r = rng();
  if (r < 0.12) return "swarm";
  if (r < 0.2) return "eclipse";
  if (r < 0.28) return "meteors";
  if (r < 0.36) return "elite_raid";
  if (r < 0.42) return "calm";
  return null;
}

export const WAVE_EVENT_LABEL: Record<WaveEventId, string> = {
  swarm: "虫群潮汐",
  eclipse: "蚀暗频段",
  meteors: "流星雨",
  elite_raid: "精英突袭",
  calm: "静默窗口",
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
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return y * 10000 + m * 100 + day;
}
