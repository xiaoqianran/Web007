import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Crosshair,
  Map as MapIcon,
  Pause,
  Play,
  Settings,
  ShoppingBag,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Zap,
  Sparkles,
  RotateCcw,
  Calendar,
} from "lucide-react";
import { RiftEngine, type Snapshot, type EngineStartMods } from "@/game/engine";
import { gameAudio } from "@/game/audio";
import {
  ACHIEVEMENTS,
  SHOP_ITEMS,
  TIPS,
  CODEX,
  DIFFICULTIES,
  dailySeed,
  type DifficultyId,
} from "@/game/content";
import {
  applyRunToMeta,
  buyShopItem,
  dustFromRun,
  loadMeta,
  saveMeta,
  shopLevel,
  unlockAchievement,
  doPrestige,
  codexProgress,
  type MetaState,
} from "@/game/meta";
import {
  getLeaderboard,
  submitGuestScore,
  submitScore,
  type LeaderboardEntry,
} from "@/lib/scores";
import { readLocalLeaderboard, writeLocalScore } from "@/lib/local-scores";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";

const SETTINGS_KEY = "stardust-circuit-settings-v2";

type SettingsState = {
  sound: boolean;
  volume: number;
  shake: boolean;
  particles: "low" | "med" | "high";
  showDamage: boolean;
  showMinimap: boolean;
};

const defaultSettings: SettingsState = {
  sound: true,
  volume: 0.55,
  shake: true,
  particles: "med",
  showDamage: true,
  showMinimap: true,
};

function loadSettings(): SettingsState {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...(JSON.parse(raw) as SettingsState) };
  } catch {
    return defaultSettings;
  }
}

const emptySnap: Snapshot = {
  phase: "menu",
  score: 0,
  wave: 1,
  kills: 0,
  hp: 100,
  maxHp: 100,
  xp: 0,
  xpToNext: 34,
  level: 1,
  timeSurvived: 0,
  upgradeChoices: null,
  upgradeStacks: {},
  combo: 0,
  maxCombo: 0,
  multiplier: 1,
  bossAlive: false,
  bossHp: 0,
  bossMaxHp: 0,
  waveProgress: 0,
  eventLabel: null,
  rerollsLeft: 0,
  mode: "normal",
  dustPreview: 1,
  distinctUpgrades: 0,
  perfectWave: true,
  minimap: [],
  stats: { dmgDealt: 0, dmgTaken: 0, crits: 0, bossesKilled: 0, pickups: 0, minibossesKilled: 0, dashes: 0, chains: 0 },
  difficulty: "normal",
  codexSeen: [],
  buildSummary: [],
};

const UPGRADE_LABELS: Record<string, string> = {
  damage: "核心", firerate: "脉冲", multishot: "分束", pierce: "穿透",
  speed: "滑流", vitality: "护壳", magnet: "引力", regen: "修复",
  range: "远航", armor: "镀层", crit: "暴击", lifesteal: "虹吸",
  orbit: "环轨", freeze: "冷凝", ricochet: "弹射", overclock: "过载",
  shield: "屏障", dash: "瞬移", xpboost: "解析", greed: "星屑",
  homing: "寻迹", explode: "裂变", chain: "电弧", thorns: "棘刺",
  timeslow: "时域", drone: "无人机", vampnova: "新星", radar: "雷达",
  emergency: "紧急", beacon: "信标",
};

type StickSide = "left" | "right";

function VirtualStick({
  side,
  onChange,
}: {
  side: StickSide;
  onChange: (v: { x: number; y: number } | null) => void;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const update = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const max = rect.width * 0.38;
      const l = Math.hypot(dx, dy) || 1;
      if (l > max) {
        dx = (dx / l) * max;
        dy = (dy / l) * max;
      }
      setKnob({ x: dx, y: dy });
      onChange({ x: dx / max, y: dy / max });
    },
    [onChange],
  );
  const end = useCallback(() => {
    active.current = false;
    setKnob({ x: 0, y: 0 });
    onChange(null);
  }, [onChange]);
  return (
    <div
      ref={baseRef}
      className="pointer-events-auto relative size-32 touch-none select-none rounded-full border border-border/80 bg-elevated/60 backdrop-blur-md"
      onPointerDown={(e) => {
        e.preventDefault();
        active.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!active.current) return;
        update(e.clientX, e.clientY);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/40 bg-accent/85 shadow-[0_0_18px_rgba(203,166,247,0.35)]"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-1.5 text-center text-[10px] font-medium tracking-wider text-subtle">
        {side === "left" ? "移动" : "瞄准"}
      </span>
    </div>
  );
}

function AuthSlot() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="h-9 w-24 animate-pulse rounded-full bg-elevated" />;
  if (user) return <UserButton />;
  return (
    <Link
      to="/login"
      className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-elevated px-3 text-sm font-medium text-fg hover:bg-surface"
    >
      <User className="size-3.5 text-muted" />
      登录
    </Link>
  );
}

function Minimap({ points }: { points: Snapshot["minimap"] }) {
  return (
    <div className="pointer-events-none relative size-24 overflow-hidden rounded-lg border border-border bg-bg/80 backdrop-blur-sm">
      <MapIcon className="absolute right-1 top-1 size-3 text-subtle opacity-50" />
      {points.map((p, i) => (
        <span
          key={i}
          className={
            "absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full " +
            (p.k === "p" ? "size-2 bg-accent" : p.k === "b" ? "bg-warn" : "bg-danger/80")
          }
          style={{
            left: `${50 + p.x * 42}%`,
            top: `${50 + p.y * 42}%`,
          }}
        />
      ))}
    </div>
  );
}

export function GameApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RiftEngine | null>(null);
  const [snap, setSnap] = useState<Snapshot>(emptySnap);
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [showBoard, setShowBoard] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [settings, setSettings] = useState<SettingsState>(defaultSettings);
  const [meta, setMeta] = useState<MetaState>({
    dust: 0, totalKills: 0, totalRuns: 0, bestScore: 0, bestWave: 0, bestCombo: 0,
    achievements: [], shop: {}, seenTutorial: true, dailyBest: { date: "", score: 0 },
    codex: [], history: [], prestige: 0, prestigeDustMul: 1, preferredDifficulty: "normal", totalDashes: 0,
  });
  const [difficulty, setDifficulty] = useState<DifficultyId>("normal");
  const [showCodex, setShowCodex] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [tip, setTip] = useState(TIPS[0]);
  useEffect(() => {
    setTip(TIPS[Math.floor(Math.random() * TIPS.length)]);
  }, []);
  const [name, setName] = useState("航行者");
  const [submitState, setSubmitState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastRun, setLastRun] = useState<Snapshot | null>(null);
  const [boardSource, setBoardSource] = useState<"server" | "local">("server");
  const [pendingDust, setPendingDust] = useState(0);
  const { user } = useCurrentUserState();
  const metaRef = useRef(meta);
  metaRef.current = meta;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    gameAudio.achievement();
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const persistMeta = useCallback((m: MetaState) => {
    setMeta(m);
    saveMeta(m);
  }, []);

  const checkAchievements = useCallback(
    (s: Snapshot) => {
      let m = metaRef.current;
      const tryUnlock = (id: Parameters<typeof unlockAchievement>[1], cond: boolean) => {
        if (!cond) return;
        const next = unlockAchievement(m, id);
        if (next) {
          m = next;
          const def = ACHIEVEMENTS.find((a) => a.id === id);
          if (def) showToast(`成就 · ${def.title}（+${def.dust} 星屑）`);
        }
      };
      tryUnlock("first_blood", s.kills >= 1);
      tryUnlock("wave_5", s.wave >= 5);
      tryUnlock("wave_10", s.wave >= 10);
      tryUnlock("wave_15", s.wave >= 15);
      tryUnlock("wave_20", s.wave >= 20);
      tryUnlock("combo_10", s.maxCombo >= 10 || s.combo >= 10);
      tryUnlock("combo_25", s.maxCombo >= 25 || s.combo >= 25);
      tryUnlock("combo_40", s.maxCombo >= 40 || s.combo >= 40);
      tryUnlock("boss_kill", s.stats.bossesKilled >= 1);
      tryUnlock("miniboss_kill", s.stats.minibossesKilled >= 1);
      tryUnlock("boss_3", s.stats.bossesKilled >= 3);
      tryUnlock("score_5k", s.score >= 5000);
      tryUnlock("score_20k", s.score >= 20000);
      tryUnlock("score_50k", s.score >= 50000);
      tryUnlock("level_10", s.level >= 10);
      tryUnlock("level_15", s.level >= 15);
      tryUnlock("all_upgrades", s.distinctUpgrades >= 8);
      tryUnlock("no_damage_wave", s.wave > 1 && s.perfectWave && s.phase === "playing" && s.waveProgress < 0.05);
      tryUnlock("hard_clear", s.difficulty === "hard" && s.wave >= 8);
      tryUnlock("nightmare_clear", s.difficulty === "nightmare" && s.wave >= 6);
      tryUnlock("dash_master", s.stats.dashes >= 30);
      tryUnlock("perfect_run", s.wave >= 5 && s.stats.dmgTaken <= 0);
      if (m !== metaRef.current) persistMeta(m);
    },
    [persistMeta, showToast],
  );

  useEffect(() => {
    const s = loadSettings();
    setSettings(s);
    gameAudio.setEnabled(s.sound);
    gameAudio.setVolume(s.volume);
    const m = loadMeta();
    setMeta(m);
    setDifficulty(m.preferredDifficulty ?? "normal");
    if (!m.seenTutorial) setShowTutorial(true);
  }, []);

  const persistSettings = useCallback((next: SettingsState) => {
    setSettings(next);
    gameAudio.setEnabled(next.sound);
    gameAudio.setVolume(next.volume);
    engineRef.current?.setShakeEnabled(next.shake);
    engineRef.current?.setParticleQuality(next.particles);
    engineRef.current?.setShowDamage(next.showDamage);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch { /* */ }
  }, []);

  const refreshBoard = useCallback(() => {
    getLeaderboard()
      .then((rows) => { setBoard(rows); setBoardSource("server"); })
      .catch(() => { setBoard(readLocalLeaderboard()); setBoardSource("local"); });
  }, []);

  useEffect(() => { refreshBoard(); }, [refreshBoard]);
  useEffect(() => {
    if (user?.displayName) setName(user.displayName.slice(0, 24));
  }, [user?.displayName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = loadSettings();
    const engine = new RiftEngine(
      canvas,
      {
        onSnapshot: setSnap,
        onAchievementCheck: checkAchievements,
        onGameOver: (shot) => {
          setLastRun(shot);
          setSubmitState("idle");
          const m0 = metaRef.current;
          const dustMult = 1 + shopLevel(m0, "dust_magnet") * 0.2;
          const dust = dustFromRun(shot.score, shot.wave, shot.kills, dustMult, m0.prestigeDustMul ?? 1);
          setPendingDust(dust);
          let m = applyRunToMeta(m0, {
            score: shot.score,
            wave: shot.wave,
            kills: shot.kills,
            maxCombo: shot.maxCombo,
            dustEarned: dust,
            daily: shot.mode === "daily",
            mode: shot.mode,
            difficulty: shot.difficulty,
            duration: shot.timeSurvived,
            codexKinds: shot.codexSeen,
            dashes: shot.stats.dashes,
          });
          if (m.totalKills >= 100) {
            const u = unlockAchievement(m, "kills_100");
            if (u) m = u;
          }
          if (m.totalKills >= 500) {
            const u = unlockAchievement(m, "kills_500");
            if (u) m = u;
          }
          if (m.totalKills >= 2000) {
            const u = unlockAchievement(m, "kills_2000");
            if (u) m = u;
          }
          const cp = codexProgress(m);
          if (cp.unlocked >= Math.ceil(cp.total / 2)) {
            const u = unlockAchievement(m, "codex_half");
            if (u) m = u;
          }
          if (cp.unlocked >= cp.total) {
            const u = unlockAchievement(m, "codex_all");
            if (u) m = u;
          }
          if (shot.mode === "daily") {
            const u = unlockAchievement(m, "daily_clear");
            if (u) {
              m = u;
              showToast("成就 · 每日航线");
            }
          }
          persistMeta(m);
        },
      },
      {
        shakeEnabled: s.shake,
        particles: s.particles,
        showDamage: s.showDamage,
      },
    );
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [checkAchievements, persistMeta, showToast]);

  const buildMods = useCallback(
    (mode: "normal" | "daily"): EngineStartMods => {
      const m = metaRef.current;
      return {
        mode,
        seed: mode === "daily" ? dailySeed() : undefined,
        difficulty,
        startHp: shopLevel(m, "start_hp") * 15,
        startDamageMul: 1 + shopLevel(m, "start_damage") * 0.08,
        startSpeedMul: 1 + shopLevel(m, "start_speed") * 0.05,
        startArmor: shopLevel(m, "start_armor") * 0.04,
        startXpMul: 1 + shopLevel(m, "xp_chip") * 0.1,
        startDash: shopLevel(m, "dash_boot") > 0,
        lucky: shopLevel(m, "lucky"),
        rerolls: shopLevel(m, "extra_reroll"),
        secondWind: shopLevel(m, "second_wind") > 0,
      };
    },
    [difficulty],
  );

  const startGame = (mode: "normal" | "daily" = "normal") => {
    gameAudio.unlock();
    setLastRun(null);
    setSubmitState("idle");
    setShowSettings(false);
    setShowShop(false);
    setShowTutorial(false);
    if (!meta.seenTutorial || meta.preferredDifficulty !== difficulty) {
      persistMeta({ ...meta, seenTutorial: true, preferredDifficulty: difficulty });
    }
    engineRef.current?.beginRun(buildMods(mode));
  };

  const onSubmitScore = async () => {
    if (!lastRun || submitState === "saving" || submitState === "saved") return;
    setSubmitState("saving");
    const payload = {
      playerName: name.trim() || "航行者",
      score: lastRun.score,
      wave: lastRun.wave,
      kills: lastRun.kills,
    };
    try {
      if (user) await submitScore({ data: payload });
      else await submitGuestScore({ data: payload });
      setBoardSource("server");
      setSubmitState("saved");
      refreshBoard();
    } catch {
      writeLocalScore(payload);
      setBoard(readLocalLeaderboard());
      setBoardSource("local");
      setSubmitState("saved");
    }
  };

  const onBuy = (id: (typeof SHOP_ITEMS)[number]["id"]) => {
    const next = buyShopItem(meta, id);
    if (!next) return;
    let m = next;
    const ach = unlockAchievement(m, "meta_shop");
    if (ach) {
      m = ach;
      showToast("成就 · 补给站访客");
    }
    persistMeta(m);
    gameAudio.ui();
  };

  const phase = snap.phase;
  const inRun = phase === "playing" || phase === "paused" || phase === "levelup";
  const hpPct = snap.maxHp > 0 ? (snap.hp / snap.maxHp) * 100 : 0;
  const xpPct = snap.xpToNext > 0 ? (snap.xp / snap.xpToNext) * 100 : 0;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-bg text-fg">
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      <header className="pointer-events-none relative z-40 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-border bg-surface/90 px-2.5 py-1 text-xs font-semibold tracking-tight backdrop-blur-sm">
              星尘回路
            </span>
            {inRun && (
              <span className="rounded-md border border-border bg-surface/80 px-2 py-1 font-mono text-xs tabular-nums text-muted backdrop-blur-sm">
                第{snap.wave}波
                {snap.mode === "daily" ? " · 每日" : ""}
                {snap.difficulty && snap.difficulty !== "normal" ? ` · ${DIFFICULTIES.find((d)=>d.id===snap.difficulty)?.title ?? ""}` : ""}
                {snap.eventLabel ? ` · ${snap.eventLabel}` : ""}
              </span>
            )}
            {!inRun && (
              <span className="rounded-md border border-border bg-surface/80 px-2 py-1 font-mono text-xs text-muted backdrop-blur-sm">
                星屑 {meta.dust}
              </span>
            )}
          </div>
          {inRun && (
            <div className="w-44 space-y-1.5 sm:w-56">
              <div className="h-2 overflow-hidden rounded-full border border-border bg-elevated/90">
                <div className="h-full rounded-full bg-danger transition-[width] duration-150" style={{ width: `${hpPct}%` }} />
              </div>
              <div className="h-1 overflow-hidden rounded-full border border-border/60 bg-elevated/70">
                <div className="h-full rounded-full bg-accent/80 transition-[width] duration-150" style={{ width: `${xpPct}%` }} />
              </div>
              <div className="h-1 overflow-hidden rounded-full border border-border/40 bg-elevated/50">
                <div className="h-full rounded-full bg-blue/70 transition-[width] duration-200" style={{ width: `${snap.waveProgress * 100}%` }} />
              </div>
              <div className="flex justify-between font-mono text-[11px] tabular-nums text-muted">
                <span>生命 {snap.hp}/{snap.maxHp}</span>
                <span>等级 {snap.level}</span>
              </div>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {inRun && (
            <div className="hidden rounded-lg border border-border bg-surface/90 px-3 py-1.5 font-mono text-sm tabular-nums backdrop-blur-sm sm:block">
              {snap.score.toLocaleString()}
            </div>
          )}
          <button type="button" onClick={() => { setShowBoard(true); refreshBoard(); }} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-elevated px-2.5 text-sm font-medium hover:bg-surface" aria-label="排行榜">
            <Trophy className="size-3.5 text-muted" />
            <span className="hidden sm:inline">排行榜</span>
          </button>
          <button type="button" onClick={() => setShowShop(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-elevated px-2.5 text-sm font-medium hover:bg-surface" aria-label="商店">
            <ShoppingBag className="size-3.5 text-muted" />
            <span className="hidden sm:inline">商店</span>
          </button>
          <button type="button" onClick={() => setShowAchievements(true)} className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-elevated hover:bg-surface" aria-label="成就">
            <Sparkles className="size-4 text-muted" />
          </button>
          <button type="button" onClick={() => setShowSettings(true)} className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-elevated hover:bg-surface" aria-label="设置">
            <Settings className="size-4 text-muted" />
          </button>
          <AuthSlot />
        </div>
      </header>

      {/* boss bar */}
      {inRun && snap.bossAlive && (
        <div className="pointer-events-none absolute inset-x-0 top-[5.5rem] z-30 flex justify-center px-4 sm:top-16">
          <div className="w-full max-w-md">
            <div className="mb-1 text-center text-[11px] font-medium tracking-wide text-warn">核心体</div>
            <div className="h-2.5 overflow-hidden rounded-full border border-border bg-elevated/90">
              <div
                className="h-full rounded-full bg-warn transition-[width] duration-150"
                style={{ width: `${snap.bossMaxHp > 0 ? (snap.bossHp / snap.bossMaxHp) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {inRun && settings.showMinimap && (
        <div className="pointer-events-none absolute bottom-28 right-3 z-20 sm:bottom-4">
          <Minimap points={snap.minimap} />
        </div>
      )}

      {inRun && (
        <div className="pointer-events-none absolute left-1/2 top-14 z-20 flex -translate-x-1/2 flex-col items-center gap-1 sm:top-4">
          <div className="rounded-lg border border-border bg-surface/90 px-3 py-1 font-mono text-base tabular-nums backdrop-blur-sm sm:hidden">
            {snap.score.toLocaleString()}
          </div>
          {snap.combo >= 3 && phase === "playing" && (
            <div className="anim-in flex items-center gap-1.5 rounded-full border border-accent/30 bg-elevated/85 px-3 py-1 text-xs font-semibold text-accent backdrop-blur-sm">
              <Zap className="size-3.5" />
              连击 {snap.combo} · ×{snap.multiplier.toFixed(2).replace(/\.00$/, "")}
            </div>
          )}
        </div>
      )}

      {(phase === "playing" || phase === "paused") && (
        <button
          type="button"
          className="pointer-events-auto absolute right-3 top-[4.75rem] z-20 inline-flex size-11 items-center justify-center rounded-full border border-border bg-elevated/90 backdrop-blur-sm sm:left-1/2 sm:right-auto sm:top-4 sm:-translate-x-1/2"
          onClick={() => engineRef.current?.togglePause()}
          aria-label={phase === "paused" ? "继续" : "暂停"}
        >
          {phase === "paused" ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
      )}

      {toast && (
        <div className="anim-in pointer-events-none absolute left-1/2 top-24 z-50 -translate-x-1/2 rounded-full border border-accent/40 bg-surface px-4 py-2 text-sm font-medium text-accent shadow-lg">
          {toast}
        </div>
      )}

      {/* MENU */}
      {phase === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/50 p-4 backdrop-blur-[3px]">
          <div className="anim-in panel-glow w-full max-w-md rounded-xl border border-border bg-surface/95 p-6 sm:p-8">
            <p className="text-xs font-medium tracking-[0.2em] text-subtle">回路巡航 · Catppuccin</p>
            <h1 className="text-glow mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">星尘回路</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              清扫异常信号，三选一构筑，连击叠倍率。每 5 波核心体，随机波次事件，星屑商店永久强化。
            </p>
            <p className="mt-2 rounded-lg border border-border/70 bg-elevated/50 px-3 py-2 text-xs text-subtle">
              提示：{tip}
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              <li className="flex gap-2"><Crosshair className="mt-0.5 size-4 shrink-0 text-accent" />WASD · 鼠标射击 · P 暂停 · Shift 冲刺</li>
              <li className="flex gap-2"><Volume2 className="mt-0.5 size-4 shrink-0 text-accent" />手机双摇杆 · 升级 1/2/3 · R 重投</li>
              <li className="flex gap-2"><Zap className="mt-0.5 size-4 shrink-0 text-accent" />最佳 {meta.bestScore.toLocaleString()} · 波次 {meta.bestWave} · 声望 {meta.prestige}</li>
            </ul>
            <div className="mt-4">
              <div className="mb-2 text-xs text-subtle">难度</div>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficulty(d.id)}
                    className={
                      "rounded-full border px-2.5 py-1 text-xs font-medium " +
                      (difficulty === d.id
                        ? "border-accent bg-accent/20 text-accent"
                        : "border-border bg-elevated text-muted")
                    }
                    title={d.desc}
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => startGame("normal")} className="col-span-2 h-12 rounded-lg bg-accent text-sm font-semibold text-accent-fg hover:opacity-90 active:scale-[0.98]">
                进入回路
              </button>
              <button type="button" onClick={() => startGame("daily")} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">
                <Calendar className="size-4" /> 每日挑战
              </button>
              <button type="button" onClick={() => { setShowBoard(true); refreshBoard(); }} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">排行榜</button>
              <button type="button" onClick={() => setShowShop(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">星屑商店</button>
              <button type="button" onClick={() => setShowAchievements(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">成就</button>
              <button type="button" onClick={() => setShowCodex(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">图鉴</button>
              <button type="button" onClick={() => setShowHistory(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">航迹</button>
              <button type="button" onClick={() => setShowSettings(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg">设置</button>
            </div>
            <SignedOut>
              <p className="mt-4 text-center text-xs text-subtle">
                游客可玩 — <Link to="/login" className="text-muted underline-offset-2 hover:underline">登录</Link> 关联成绩
              </p>
            </SignedOut>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/50 p-4">
          <div className="anim-in panel-glow w-full max-w-xs rounded-xl border border-border bg-surface p-6 text-center">
            <h2 className="text-xl font-semibold">已暂停</h2>
            <p className="mt-1 text-sm text-muted">第 {snap.wave} 波 · {snap.score} 分 · 连击峰值 {snap.maxCombo}</p>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => engineRef.current?.togglePause()} className="h-11 rounded-lg bg-accent text-sm font-semibold text-accent-fg">继续游戏</button>
              <button type="button" onClick={() => setShowSettings(true)} className="h-11 rounded-lg border border-border bg-elevated text-sm">设置</button>
              <button type="button" onClick={() => engineRef.current?.setPhase("menu")} className="h-11 rounded-lg border border-border bg-elevated text-sm">返回主菜单</button>
            </div>
          </div>
        </div>
      )}

      {phase === "levelup" && snap.upgradeChoices && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/60 p-3 backdrop-blur-[2px] sm:p-4">
          <div className="anim-in w-full max-w-2xl">
            <div className="mb-4 text-center">
              <p className="text-xs tracking-[0.18em] text-subtle">升级 · 第 {snap.level} 级</p>
              <h2 className="text-glow mt-1 text-2xl font-semibold">选择一项强化</h2>
              <p className="mt-1 text-xs text-muted">1 / 2 / 3 选择{snap.rerollsLeft > 0 ? " · R 重投" : ""}</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
              {snap.upgradeChoices.map((c, i) => (
                <button
                  key={c.id + String(i)}
                  type="button"
                  onClick={() => engineRef.current?.chooseUpgrade(c.id)}
                  className="flex min-h-[7.5rem] flex-col rounded-xl border border-border bg-surface/95 p-4 text-left hover:border-accent/40 hover:bg-elevated active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-8 items-center justify-center rounded-md border border-border bg-elevated font-mono text-xs text-accent">{i + 1}</span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] text-subtle">Lv.{c.level}</span>
                  </div>
                  <span className="mt-3 text-base font-semibold">{c.title}</span>
                  <span className="mt-1.5 text-sm text-muted">{c.desc}</span>
                </button>
              ))}
            </div>
            {snap.rerollsLeft > 0 && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => engineRef.current?.rerollUpgrades()}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-elevated px-4 text-sm font-medium hover:bg-surface"
                >
                  <RotateCcw className="size-3.5" /> 重投（剩 {snap.rerollsLeft}）
                </button>
              </div>
            )}
            {Object.keys(snap.upgradeStacks).length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {Object.entries(snap.upgradeStacks).map(([id, n]) => (
                  <span key={id} className="rounded-full border border-border bg-elevated px-2.5 py-0.5 text-[11px] text-subtle">
                    {UPGRADE_LABELS[id] ?? id} ×{n}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === "dead" && lastRun && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/60 p-4 backdrop-blur-[2px]">
          <div className="anim-in panel-glow max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-surface p-6 sm:p-8">
            <p className="text-xs tracking-[0.18em] text-danger">
              信号中断{lastRun.mode === "daily" ? " · 每日" : ""} · {DIFFICULTIES.find((d) => d.id === lastRun.difficulty)?.title ?? "标准"}
            </p>
            <h2 className="mt-2 text-2xl font-semibold">本局结束</h2>
            <p className="mt-1 text-sm text-accent">+{pendingDust} 星屑已入账</p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "得分", value: lastRun.score.toLocaleString() },
                { label: "波次", value: String(lastRun.wave) },
                { label: "击杀", value: String(lastRun.kills) },
                { label: "最高连击", value: String(lastRun.maxCombo) },
                { label: "造成伤害", value: Math.round(lastRun.stats.dmgDealt).toLocaleString() },
                { label: "承受伤害", value: Math.round(lastRun.stats.dmgTaken).toLocaleString() },
                { label: "暴击", value: String(lastRun.stats.crits) },
                { label: "Boss", value: String(lastRun.stats.bossesKilled) },
              ].map((c) => (
                <div key={c.label} className="rounded-lg border border-border bg-elevated px-2 py-2.5 text-center">
                  <div className="font-mono text-sm font-semibold tabular-nums">{c.value}</div>
                  <div className="text-[10px] text-subtle">{c.label}</div>
                </div>
              ))}
            </div>
            <label className="mt-4 block">
              <span className="text-xs font-medium text-muted">呼号</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 24))}
                maxLength={24}
                className="mt-1.5 h-11 w-full rounded-lg border border-border bg-bg px-3 text-sm outline-none focus:border-accent/50"
                placeholder="航行者"
              />
            </label>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => void onSubmitScore()} disabled={submitState === "saving" || submitState === "saved"} className="h-11 flex-1 rounded-lg bg-accent text-sm font-semibold text-accent-fg disabled:opacity-50">
                {submitState === "saved" ? "已提交" : submitState === "saving" ? "提交中…" : "提交成绩"}
              </button>
              <button type="button" onClick={() => startGame(lastRun.mode)} className="h-11 flex-1 rounded-lg border border-border bg-elevated text-sm font-medium">再来一局</button>
            </div>
            <button type="button" onClick={() => engineRef.current?.setPhase("menu")} className="mt-2 h-10 w-full text-sm text-muted hover:text-fg">返回主菜单</button>
          </div>
        </div>
      )}

      {/* LEADERBOARD */}
      {showBoard && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/50 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowBoard(false)} />
          <div className="anim-in panel-glow relative w-full max-w-md rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">排行榜</h2>
                <p className="text-xs text-subtle">{boardSource === "local" ? "本机记录" : "全服排名"}</p>
              </div>
              <button type="button" onClick={() => setShowBoard(false)} className="h-10 rounded-lg border border-border bg-elevated px-3 text-sm">关闭</button>
            </div>
            <ol className="mt-4 max-h-[50dvh] space-y-1 overflow-y-auto">
              {board.length === 0 ? (
                <li className="rounded-lg border border-dashed border-border px-3 py-8 text-center text-sm text-muted">暂无成绩</li>
              ) : board.map((row, i) => (
                <li key={row.id} className="flex items-center gap-3 rounded-lg border border-border/80 bg-elevated/60 px-3 py-2.5">
                  <span className="w-6 font-mono text-xs text-subtle">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{row.playerName}</div>
                    <div className="text-[11px] text-subtle">第 {row.wave} 波 · {row.kills} 击杀</div>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums">{row.score.toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* SHOP */}
      {showShop && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/55 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowShop(false)} />
          <div className="anim-in panel-glow relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">星屑商店</h2>
                <p className="text-xs text-subtle">余额 {meta.dust} · 永久强化开局</p>
              </div>
              <button type="button" onClick={() => setShowShop(false)} className="h-10 rounded-lg border border-border bg-elevated px-3 text-sm">关闭</button>
            </div>
            <ul className="mt-4 space-y-2">
              {SHOP_ITEMS.map((item) => {
                const lv = shopLevel(meta, item.id);
                const maxed = lv >= item.max;
                const can = !maxed && meta.dust >= item.cost;
                return (
                  <li key={item.id} className="flex items-center gap-3 rounded-lg border border-border bg-elevated/50 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{item.title} <span className="text-subtle">Lv.{lv}/{item.max}</span></div>
                      <div className="text-xs text-muted">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!can}
                      onClick={() => onBuy(item.id)}
                      className="h-9 shrink-0 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg disabled:opacity-40"
                    >
                      {maxed ? "已满" : `${item.cost}`}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* ACHIEVEMENTS */}
      {showAchievements && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/55 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowAchievements(false)} />
          <div className="anim-in panel-glow relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">成就</h2>
                <p className="text-xs text-subtle">{meta.achievements.length}/{ACHIEVEMENTS.length} · 生涯击杀 {meta.totalKills}</p>
              </div>
              <button type="button" onClick={() => setShowAchievements(false)} className="h-10 rounded-lg border border-border bg-elevated px-3 text-sm">关闭</button>
            </div>
            <ul className="mt-4 space-y-2">
              {ACHIEVEMENTS.map((a) => {
                const done = meta.achievements.includes(a.id);
                return (
                  <li key={a.id} className={"rounded-lg border px-3 py-2.5 " + (done ? "border-accent/30 bg-elevated/70" : "border-border bg-bg/40 opacity-70")}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{done ? "✓ " : ""}{a.title}</span>
                      <span className="font-mono text-xs text-subtle">+{a.dust}</span>
                    </div>
                    <p className="text-xs text-muted">{a.desc}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {showSettings && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/55 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowSettings(false)} />
          <div className="anim-in panel-glow relative w-full max-w-sm rounded-xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-semibold">设置</h2>
            <div className="mt-4 space-y-4">
              <label className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm">{settings.sound ? <Volume2 className="size-4 text-accent" /> : <VolumeX className="size-4 text-subtle" />} 音效</span>
                <button type="button" role="switch" aria-checked={settings.sound} onClick={() => persistSettings({ ...settings, sound: !settings.sound })} className={"relative h-7 w-12 rounded-full border " + (settings.sound ? "border-accent/40 bg-accent" : "border-border bg-elevated")}>
                  <span className={"absolute top-0.5 size-6 rounded-full bg-accent-fg transition-transform " + (settings.sound ? "left-5" : "left-0.5")} />
                </button>
              </label>
              <label className="block">
                <div className="mb-2 flex justify-between text-sm"><span>音量</span><span className="font-mono text-muted">{Math.round(settings.volume * 100)}%</span></div>
                <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => persistSettings({ ...settings, volume: Number(e.target.value), sound: true })} className="w-full" />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm">画面震动</span>
                <button type="button" role="switch" aria-checked={settings.shake} onClick={() => persistSettings({ ...settings, shake: !settings.shake })} className={"relative h-7 w-12 rounded-full border " + (settings.shake ? "border-accent/40 bg-accent" : "border-border bg-elevated")}>
                  <span className={"absolute top-0.5 size-6 rounded-full bg-accent-fg transition-transform " + (settings.shake ? "left-5" : "left-0.5")} />
                </button>
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm">伤害数字</span>
                <button type="button" role="switch" aria-checked={settings.showDamage} onClick={() => persistSettings({ ...settings, showDamage: !settings.showDamage })} className={"relative h-7 w-12 rounded-full border " + (settings.showDamage ? "border-accent/40 bg-accent" : "border-border bg-elevated")}>
                  <span className={"absolute top-0.5 size-6 rounded-full bg-accent-fg transition-transform " + (settings.showDamage ? "left-5" : "left-0.5")} />
                </button>
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm">小地图</span>
                <button type="button" role="switch" aria-checked={settings.showMinimap} onClick={() => persistSettings({ ...settings, showMinimap: !settings.showMinimap })} className={"relative h-7 w-12 rounded-full border " + (settings.showMinimap ? "border-accent/40 bg-accent" : "border-border bg-elevated")}>
                  <span className={"absolute top-0.5 size-6 rounded-full bg-accent-fg transition-transform " + (settings.showMinimap ? "left-5" : "left-0.5")} />
                </button>
              </label>
              <div>
                <div className="mb-2 text-sm">粒子质量</div>
                <div className="flex gap-2">
                  {(["low", "med", "high"] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => persistSettings({ ...settings, particles: q })}
                      className={"h-9 flex-1 rounded-lg border text-xs font-medium " + (settings.particles === q ? "border-accent bg-accent/20 text-accent" : "border-border bg-elevated")}
                    >
                      {q === "low" ? "低" : q === "med" ? "中" : "高"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button type="button" onClick={() => setShowSettings(false)} className="mt-5 h-11 w-full rounded-lg bg-accent text-sm font-semibold text-accent-fg">完成</button>
          </div>
        </div>
      )}

      
      {/* CODEX */}
      {showCodex && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/55 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowCodex(false)} />
          <div className="anim-in panel-glow relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">异常图鉴</h2>
                <p className="text-xs text-subtle">{codexProgress(meta).unlocked}/{codexProgress(meta).total} 已解析</p>
              </div>
              <button type="button" onClick={() => setShowCodex(false)} className="h-10 rounded-lg border border-border bg-elevated px-3 text-sm">关闭</button>
            </div>
            <ul className="mt-4 space-y-2">
              {CODEX.map((c) => {
                const unlocked = meta.codex.includes(c.kind);
                return (
                  <li key={c.kind} className={"rounded-lg border px-3 py-2.5 " + (unlocked ? "border-border bg-elevated/60" : "border-border/50 bg-bg/40 opacity-60")}>
                    <div className="text-sm font-medium">{unlocked ? c.name : "??? 未解析"}</div>
                    <p className="text-xs text-muted">{unlocked ? c.blurb : "击杀后解锁条目"}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* HISTORY */}
      {showHistory && (
        <div className="absolute inset-0 z-50 flex items-end justify-center bg-bg/55 p-3 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="关闭" onClick={() => setShowHistory(false)} />
          <div className="anim-in panel-glow relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">航迹记录</h2>
                <p className="text-xs text-subtle">近 20 局 · 声望 {meta.prestige} · 倍率 ×{(meta.prestigeDustMul ?? 1).toFixed(2)}</p>
              </div>
              <button type="button" onClick={() => setShowHistory(false)} className="h-10 rounded-lg border border-border bg-elevated px-3 text-sm">关闭</button>
            </div>
            <button
              type="button"
              className="mt-3 h-10 w-full rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg"
              onClick={() => {
                const next = doPrestige(meta);
                if (!next) {
                  showToast("需更高波次才能声望重置");
                  return;
                }
                persistMeta(next);
                const ach = unlockAchievement(next, "prestige_1");
                if (ach) persistMeta(ach);
                showToast("声望重置完成");
              }}
            >
              声望重置（清空商店等级，永久星屑加成）
            </button>
            <ul className="mt-4 space-y-2">
              {meta.history.length === 0 ? (
                <li className="rounded-lg border border-dashed border-border px-3 py-8 text-center text-sm text-muted">暂无记录</li>
              ) : meta.history.map((h, i) => (
                <li key={h.at + String(i)} className="rounded-lg border border-border bg-elevated/50 px-3 py-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="font-mono font-semibold tabular-nums">{h.score.toLocaleString()}</span>
                    <span className="text-xs text-subtle">第{h.wave}波 · {h.difficulty}</span>
                  </div>
                  <div className="text-xs text-muted">击杀 {h.kills} · 连击 {h.maxCombo} · {h.mode}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

{/* TUTORIAL */}
      {showTutorial && phase === "menu" && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-bg/70 p-4">
          <div className="anim-in panel-glow w-full max-w-sm rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold">航行简报</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm text-muted">
              <li>移动射击清扫异常信号，拾取经验升级。</li>
              <li>每次升级三选一强化，构筑你的回路。</li>
              <li>保持连击提高得分倍率；受伤会中断。</li>
              <li>星屑可在商店购买永久开局强化。</li>
              <li>每日挑战全服同一种子，适合比分。</li>
            </ol>
            <button
              type="button"
              onClick={() => {
                setShowTutorial(false);
                persistMeta({ ...meta, seenTutorial: true });
              }}
              className="mt-5 h-11 w-full rounded-lg bg-accent text-sm font-semibold text-accent-fg"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      {phase === "playing" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <VirtualStick side="left" onChange={(v) => engineRef.current?.setTouchMove(v)} />
          <button
            type="button"
            className="pointer-events-auto mb-6 inline-flex size-14 items-center justify-center rounded-full border border-accent/40 bg-elevated/90 text-xs font-semibold text-accent backdrop-blur-sm"
            onClick={() => engineRef.current?.dash()}
          >
            冲刺
          </button>
          <VirtualStick side="right" onChange={(v) => engineRef.current?.setTouchAim(v)} />
        </div>
      )}
    </div>
  );
}
