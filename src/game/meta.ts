import {
  ACHIEVEMENTS,
  CODEX,
  type AchievementId,
  type EnemyKind,
  type ShopItemId,
  SHOP_ITEMS,
  type DifficultyId,
} from "./content";

const KEY = "stardust-circuit-meta-v2";

export type RunRecord = {
  at: string;
  score: number;
  wave: number;
  kills: number;
  maxCombo: number;
  mode: string;
  difficulty: DifficultyId;
  duration: number;
};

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
  codex: EnemyKind[];
  history: RunRecord[];
  prestige: number;
  prestigeDustMul: number;
  preferredDifficulty: DifficultyId;
  totalDashes: number;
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
  codex: [],
  history: [],
  prestige: 0,
  prestigeDustMul: 1,
  preferredDifficulty: "normal",
  totalDashes: 0,
});

export function loadMeta(): MetaState {
  if (typeof window === "undefined") return defaultMeta();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      // migrate v1
      const old = localStorage.getItem("stardust-circuit-meta-v1");
      if (old) {
        const parsed = { ...defaultMeta(), ...JSON.parse(old) };
        saveMeta(parsed);
        return parsed;
      }
      return defaultMeta();
    }
    return { ...defaultMeta(), ...JSON.parse(raw) };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(m: MetaState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch { /* */ }
}

export function shopLevel(m: MetaState, id: ShopItemId) {
  return m.shop[id] ?? 0;
}

export function buyShopItem(m: MetaState, id: ShopItemId): MetaState | null {
  const item = SHOP_ITEMS.find((s) => s.id === id);
  if (!item) return null;
  const lv = shopLevel(m, id);
  if (lv >= item.max || m.dust < item.cost) return null;
  return { ...m, dust: m.dust - item.cost, shop: { ...m.shop, [id]: lv + 1 } };
}

export function unlockAchievement(m: MetaState, id: AchievementId): MetaState | null {
  if (m.achievements.includes(id)) return null;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return null;
  return { ...m, dust: m.dust + def.dust, achievements: [...m.achievements, id] };
}

export function unlockCodex(m: MetaState, kind: EnemyKind): MetaState {
  if (m.codex.includes(kind)) return m;
  return { ...m, codex: [...m.codex, kind] };
}

export function doPrestige(m: MetaState): MetaState | null {
  if (m.bestWave < 10 && m.prestige === 0) return null;
  if (m.bestWave < 8 + m.prestige * 2) return null;
  return {
    ...m,
    prestige: m.prestige + 1,
    prestigeDustMul: 1 + (m.prestige + 1) * 0.15,
    shop: {},
    dust: m.dust + 100 + m.prestige * 50,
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
    mode: string;
    difficulty: DifficultyId;
    duration: number;
    codexKinds: EnemyKind[];
    dashes: number;
  },
): MetaState {
  let next: MetaState = {
    ...m,
    dust: m.dust + run.dustEarned,
    totalKills: m.totalKills + run.kills,
    totalRuns: m.totalRuns + 1,
    bestScore: Math.max(m.bestScore, run.score),
    bestWave: Math.max(m.bestWave, run.wave),
    bestCombo: Math.max(m.bestCombo, run.maxCombo),
    totalDashes: m.totalDashes + run.dashes,
    dailyBest: run.daily
      ? {
          date: new Date().toISOString().slice(0, 10),
          score: Math.max(
            m.dailyBest.date === new Date().toISOString().slice(0, 10) ? m.dailyBest.score : 0,
            run.score,
          ),
        }
      : m.dailyBest,
    history: [
      {
        at: new Date().toISOString(),
        score: run.score,
        wave: run.wave,
        kills: run.kills,
        maxCombo: run.maxCombo,
        mode: run.mode,
        difficulty: run.difficulty,
        duration: run.duration,
      },
      ...m.history,
    ].slice(0, 20),
  };
  for (const k of run.codexKinds) next = unlockCodex(next, k);
  return next;
}

export function dustFromRun(
  score: number,
  wave: number,
  kills: number,
  mult: number,
  prestigeMul: number,
) {
  const base = Math.floor(score / 120 + wave * 3 + kills * 0.15);
  return Math.max(1, Math.floor(base * mult * prestigeMul));
}

export function codexProgress(m: MetaState) {
  return { unlocked: m.codex.length, total: CODEX.length };
}
