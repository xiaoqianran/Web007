import {
  ACHIEVEMENTS,
  type AchievementId,
  type ShopItemId,
  SHOP_ITEMS,
} from "./content";

const KEY = "stardust-circuit-meta-v1";

export type MetaState = {
  dust: number;
  totalKills: number;
  totalRuns: number;
  bestScore: number;
  bestWave: number;
  bestCombo: number;
  achievements: AchievementId[];
  shop: Partial<Record<ShopItemId, number>>;
  seenTutorial: boolean;
  dailyBest: { date: string; score: number };
};

const defaultMeta = (): MetaState => ({
  dust: 0,
  totalKills: 0,
  totalRuns: 0,
  bestScore: 0,
  bestWave: 0,
  bestCombo: 0,
  achievements: [],
  shop: {},
  seenTutorial: false,
  dailyBest: { date: "", score: 0 },
});

export function loadMeta(): MetaState {
  if (typeof window === "undefined") return defaultMeta();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultMeta();
    return { ...defaultMeta(), ...JSON.parse(raw) };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(m: MetaState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

export function shopLevel(m: MetaState, id: ShopItemId) {
  return m.shop[id] ?? 0;
}

export function buyShopItem(m: MetaState, id: ShopItemId): MetaState | null {
  const item = SHOP_ITEMS.find((s) => s.id === id);
  if (!item) return null;
  const lv = shopLevel(m, id);
  if (lv >= item.max) return null;
  if (m.dust < item.cost) return null;
  return {
    ...m,
    dust: m.dust - item.cost,
    shop: { ...m.shop, [id]: lv + 1 },
  };
}

export function unlockAchievement(m: MetaState, id: AchievementId): MetaState | null {
  if (m.achievements.includes(id)) return null;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return null;
  return {
    ...m,
    dust: m.dust + def.dust,
    achievements: [...m.achievements, id],
  };
}

export function applyRunToMeta(
  m: MetaState,
  run: {
    score: number;
    wave: number;
    kills: number;
    maxCombo: number;
    dustEarned: number;
    daily?: boolean;
  },
): MetaState {
  return {
    ...m,
    dust: m.dust + run.dustEarned,
    totalKills: m.totalKills + run.kills,
    totalRuns: m.totalRuns + 1,
    bestScore: Math.max(m.bestScore, run.score),
    bestWave: Math.max(m.bestWave, run.wave),
    bestCombo: Math.max(m.bestCombo, run.maxCombo),
    dailyBest:
      run.daily
        ? {
            date: new Date().toISOString().slice(0, 10),
            score: Math.max(
              m.dailyBest.date === new Date().toISOString().slice(0, 10)
                ? m.dailyBest.score
                : 0,
              run.score,
            ),
          }
        : m.dailyBest,
  };
}

export function dustFromRun(score: number, wave: number, kills: number, mult: number) {
  const base = Math.floor(score / 120 + wave * 3 + kills * 0.15);
  return Math.max(1, Math.floor(base * mult));
}
