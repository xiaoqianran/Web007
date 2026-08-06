/** 星尘回路 — Canvas 2D engine (Catppuccin Mocha + 100-round systems) */

import { gameAudio } from "./audio";
import {
  UPGRADES,
  UPGRADE_MAP,
  DIFFICULTIES,
  type UpgradeId,
  type EnemyKind,
  type WaveEventId,
  type DifficultyId,
  WAVE_EVENT_LABEL,
  waveEventFor,
  mulberry32,
  dailySeed,
} from "./content";

export type { UpgradeId };
export type GamePhase = "menu" | "playing" | "paused" | "levelup" | "dead";

export type UpgradeChoice = {
  id: UpgradeId;
  title: string;
  desc: string;
  level: number;
};

export type RunMode = "normal" | "daily";

export type EngineStartMods = {
  startHp?: number;
  startDamageMul?: number;
  startSpeedMul?: number;
  startArmor?: number;
  startXpMul?: number;
  startDash?: boolean;
  lucky?: number;
  rerolls?: number;
  secondWind?: boolean;
  mode?: RunMode;
  seed?: number;
  difficulty?: DifficultyId;
};

export type Snapshot = {
  phase: GamePhase;
  score: number;
  wave: number;
  kills: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  timeSurvived: number;
  upgradeChoices: UpgradeChoice[] | null;
  upgradeStacks: Partial<Record<UpgradeId, number>>;
  combo: number;
  maxCombo: number;
  multiplier: number;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  waveProgress: number;
  eventLabel: string | null;
  rerollsLeft: number;
  mode: RunMode;
  dustPreview: number;
  distinctUpgrades: number;
  perfectWave: boolean;
  minimap: { x: number; y: number; k: "p" | "e" | "b" }[];
  stats: {
    dmgDealt: number;
    dmgTaken: number;
    crits: number;
    bossesKilled: number;
    pickups: number;
    minibossesKilled: number;
    dashes: number;
    chains: number;
  };
  difficulty: DifficultyId;
  codexSeen: EnemyKind[];
  buildSummary: string[];
};

export type EngineCallbacks = {
  onSnapshot?: (s: Snapshot) => void;
  onGameOver?: (s: Snapshot) => void;
  onAchievementCheck?: (s: Snapshot) => void;
};

export type EngineOptions = {
  shakeEnabled?: boolean;
  particles?: "low" | "med" | "high";
  showDamage?: boolean;
};

type Vec = { x: number; y: number };

type Bullet = {
  x: number; y: number; vx: number; vy: number;
  life: number; r: number; dmg: number;
  fromPlayer: boolean; pierce: number; ricochet: number;
  freeze: number; trail: number; active: boolean; crit: boolean;
  homing: number;
};

type Enemy = {
  x: number; y: number; vx: number; vy: number;
  r: number; hp: number; maxHp: number; speed: number;
  kind: EnemyKind; flash: number; sep: number;
  shootCd: number; slow: number; active: boolean; elite: boolean;
};

type Particle = {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; r: number; color: string; active: boolean;
};

type Pickup = {
  x: number; y: number; kind: "heal" | "xp" | "dust" | "bomb";
  r: number; life: number; active: boolean;
};

type FloatText = {
  x: number; y: number; text: string; life: number; maxLife: number; color: string; active: boolean;
};

type Orbiter = { angle: number; r: number; dist: number };

type PlayerStats = {
  x: number; y: number; r: number;
  hp: number; maxHp: number; speed: number;
  fireCd: number; invuln: number;
  level: number; xp: number; xpToNext: number;
  damage: number; fireInterval: number; multishot: number;
  pierce: number; magnet: number; regen: number;
  bulletSpeed: number; bulletLife: number; armor: number; spread: number;
  crit: number; lifesteal: number; freeze: number; ricochet: number;
  overclock: number; shieldCd: number; shieldMax: number;
  dashCd: number; dashCharges: number; xpMul: number; scoreMul: number;
  orbiters: number;
  homing: number;
  explode: number;
  chain: number;
  thorns: number;
  timeslow: number;
  drones: number;
  vampNovaCd: number;
  vampNovaMax: number;
  radar: boolean;
  emergencyLeft: number;
  beacon: number;
};

const ARENA = 2400;
const HALF = ARENA / 2;
const MAX_PARTICLES = 320;
const MAX_BULLETS = 200;
const MAX_FLOATS = 48;

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}
function len(x: number, y: number) {
  return Math.hypot(x, y);
}
function norm(x: number, y: number): Vec {
  const l = len(x, y) || 1;
  return { x: x / l, y: y / l };
}
function dist2(ax: number, ay: number, bx: number, by: number) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function basePlayer(): PlayerStats {
  return {
    x: 0, y: 0, r: 16,
    hp: 100, maxHp: 100, speed: 290,
    fireCd: 0, invuln: 0,
    level: 1, xp: 0, xpToNext: 34,
    damage: 13, fireInterval: 0.17, multishot: 1,
    pierce: 0, magnet: 150, regen: 0,
    bulletSpeed: 650, bulletLife: 0.95, armor: 0, spread: 0.1,
    crit: 0, lifesteal: 0, freeze: 0, ricochet: 0,
    overclock: 0, shieldCd: 0, shieldMax: 0,
    dashCd: 0, dashCharges: 0, xpMul: 1, scoreMul: 1,
    orbiters: 0,
    homing: 0,
    explode: 0,
    chain: 0,
    thorns: 0,
    timeslow: 0,
    drones: 0,
    vampNovaCd: 0,
    vampNovaMax: 0,
    radar: false,
    emergencyLeft: 0,
    beacon: 0,
  };
}

export class RiftEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cbs: EngineCallbacks;
  private raf = 0;
  private last = 0;
  private running = false;

  private phase: GamePhase = "menu";
  private keys = new Set<string>();
  private pointer = { x: 0, y: 0, down: false };
  private touchMove: Vec | null = null;
  private touchAim: Vec | null = null;
  private fireHeld = false;
  private lastMoveKey = 0;

  private cam = { x: 0, y: 0 };
  private trauma = 0;
  private hitstop = 0;
  private flash = 0;

  private player: PlayerStats = basePlayer();
  private stacks: Partial<Record<UpgradeId, number>> = {};
  private upgradeChoices: UpgradeChoice[] | null = null;
  private pendingLevels = 0;
  private rerollsLeft = 0;
  private orbiters: Orbiter[] = [];

  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private particles: Particle[] = [];
  private pickups: Pickup[] = [];
  private floats: FloatText[] = [];

  private score = 0;
  private wave = 1;
  private kills = 0;
  private timeSurvived = 0;
  private spawnTimer = 0;
  private waveTimer = 0;
  private waveLen = 28;
  private reducedMotion = false;
  private shakeEnabled = true;
  private particleQuality: "low" | "med" | "high" = "med";
  private showDamage = true;

  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private bossSpawnedForWave = 0;
  private event: WaveEventId | null = null;
  private eventTimer = 0;
  private perfectWave = true;
  private secondWindAvailable = false;
  private usedSecondWind = false;
  private mode: RunMode = "normal";
  private rng: () => number = Math.random;

  private stats = { dmgDealt: 0, dmgTaken: 0, crits: 0, bossesKilled: 0, pickups: 0, minibossesKilled: 0, dashes: 0, chains: 0 };
  private dpr = 1;
  private viewW = 0;
  private viewH = 0;
  private emitAcc = 0;
  private starField: { x: number; y: number; z: number; s: number }[] = [];
  private meteors: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  private mines: { x: number; y: number; life: number; r: number }[] = [];
  private drones: { angle: number; dist: number; shootCd: number }[] = [];
  private difficulty: DifficultyId = "normal";
  private diffMul = DIFFICULTIES[0];
  private lucky = 0;
  private codexSeen = new Set<EnemyKind>();
  private dashCount = 0;
  private chains = 0;
  private minibossesKilled = 0;
  private minibossWave = 0;


  constructor(canvas: HTMLCanvasElement, cbs: EngineCallbacks = {}, opts: EngineOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2d context unavailable");
    this.ctx = ctx;
    this.cbs = cbs;
    this.shakeEnabled = opts.shakeEnabled !== false;
    this.particleQuality = opts.particles ?? "med";
    this.showDamage = opts.showDamage !== false;
    this.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.initStars();
  }

  setShakeEnabled(v: boolean) { this.shakeEnabled = v; }
  setParticleQuality(q: "low" | "med" | "high") { this.particleQuality = q; }
  setShowDamage(v: boolean) { this.showDamage = v; }

  private initStars() {
    this.starField = [];
    for (let i = 0; i < 100; i++) {
      this.starField.push({
        x: (Math.random() - 0.5) * ARENA,
        y: (Math.random() - 0.5) * ARENA,
        z: 0.3 + Math.random() * 0.7,
        s: 0.6 + Math.random() * 1.6,
      });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.bind();
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      let dt = (t - this.last) / 1000;
      this.last = t;
      dt = Math.min(dt, 0.05);
      this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.emit();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.unbind();
  }

  beginRun(mods: EngineStartMods = {}) {
    gameAudio.unlock();
    this.mode = mods.mode ?? "normal";
    this.difficulty = mods.difficulty ?? "normal";
    this.diffMul = DIFFICULTIES.find((d) => d.id === this.difficulty) ?? DIFFICULTIES[0];
    this.lucky = mods.lucky ?? 0;
    const seed = mods.seed ?? (this.mode === "daily" ? dailySeed() : (Date.now() & 0xfffffff));
    this.rng = mulberry32(seed);
    this.phase = "playing";
    this.player = basePlayer();
    if (mods.startHp) {
      this.player.maxHp += mods.startHp;
      this.player.hp = this.player.maxHp;
    }
    if (mods.startDamageMul) this.player.damage *= mods.startDamageMul;
    if (mods.startSpeedMul) this.player.speed *= mods.startSpeedMul;
    if (mods.startArmor) this.player.armor = Math.min(0.4, (mods.startArmor ?? 0));
    if (mods.startXpMul) this.player.xpMul *= mods.startXpMul;
    if (mods.startDash) {
      this.player.dashCharges = Math.max(1, this.player.dashCharges);
      this.stacks.dash = Math.max(1, this.stackOf("dash"));
    }
    this.rerollsLeft = mods.rerolls ?? 0;
    this.secondWindAvailable = !!mods.secondWind;
    this.codexSeen = new Set();
    this.dashCount = 0;
    this.chains = 0;
    this.minibossesKilled = 0;
    this.minibossWave = 0;
    this.mines = [];
    this.drones = [];
    this.usedSecondWind = false;
    this.stacks = {};
    this.upgradeChoices = null;
    this.pendingLevels = 0;
    this.orbiters = [];
    this.bullets.length = 0;
    this.enemies.length = 0;
    this.particles.length = 0;
    this.pickups.length = 0;
    this.floats.length = 0;
    this.meteors.length = 0;
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.timeSurvived = 0;
    this.spawnTimer = 0.12;
    this.waveTimer = 0;
    this.waveLen = 28;
    this.trauma = 0;
    this.hitstop = 0;
    this.flash = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.bossSpawnedForWave = 0;
    this.event = null;
    this.eventTimer = 0;
    this.perfectWave = true;
    this.stats = { dmgDealt: 0, dmgTaken: 0, crits: 0, bossesKilled: 0, pickups: 0, minibossesKilled: 0, dashes: 0, chains: 0 };
    this.cam.x = 0;
    this.cam.y = 0;
    this.emit();
  }

  togglePause() {
    if (this.phase === "playing") {
      this.phase = "paused";
      this.emit();
    } else if (this.phase === "paused") {
      this.phase = "playing";
      this.emit();
    }
  }

  setPhase(p: GamePhase) {
    this.phase = p;
    if (p === "menu") {
      this.upgradeChoices = null;
      this.pendingLevels = 0;
      this.combo = 0;
    }
    this.emit();
  }

  chooseUpgrade(id: UpgradeId) {
    if (this.phase !== "levelup" || !this.upgradeChoices) return;
    if (!this.upgradeChoices.some((c) => c.id === id)) return;
    this.applyUpgrade(id);
    this.pendingLevels = Math.max(0, this.pendingLevels - 1);
    this.pushFloat(this.player.x, this.player.y - 48, UPGRADE_MAP[id].title, "#89dceb");
    this.addTrauma(0.16);
    gameAudio.pick();
    this.finishLevelPick();
  }

  rerollUpgrades() {
    if (this.phase !== "levelup" || this.rerollsLeft <= 0) return;
    this.rerollsLeft -= 1;
    this.upgradeChoices = this.rollChoices();
    gameAudio.ui();
    this.emit();
  }

  private finishLevelPick() {
    if (this.pendingLevels > 0) {
      this.upgradeChoices = this.rollChoices();
      this.emit();
    } else {
      this.upgradeChoices = null;
      this.phase = "playing";
      this.emit();
    }
  }

  getSnapshot(): Snapshot {
    let bossHp = 0;
    let bossMax = 0;
    let bossAlive = false;
    for (const e of this.enemies) {
      if (e.active && e.kind === "boss") {
        bossAlive = true;
        bossHp = e.hp;
        bossMax = e.maxHp;
      }
    }
    const minimap: Snapshot["minimap"] = [{ x: this.player.x / HALF, y: this.player.y / HALF, k: "p" }];
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (minimap.length > 40) break;
      minimap.push({
        x: e.x / HALF,
        y: e.y / HALF,
        k: e.kind === "boss" ? "b" : "e",
      });
    }
    return {
      phase: this.phase,
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      hp: Math.max(0, Math.round(this.player.hp)),
      maxHp: this.player.maxHp,
      xp: this.player.xp,
      xpToNext: this.player.xpToNext,
      level: this.player.level,
      timeSurvived: this.timeSurvived,
      upgradeChoices: this.upgradeChoices,
      upgradeStacks: { ...this.stacks },
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: this.comboMultiplier() * this.player.scoreMul,
      bossAlive,
      bossHp,
      bossMaxHp: bossMax,
      waveProgress: clamp(this.waveTimer / this.waveLen, 0, 1),
      eventLabel: this.event ? WAVE_EVENT_LABEL[this.event] : null,
      rerollsLeft: this.rerollsLeft,
      mode: this.mode,
      dustPreview: Math.max(1, Math.floor(this.score / 120 + this.wave * 3 + this.kills * 0.15)),
      distinctUpgrades: Object.keys(this.stacks).length,
      perfectWave: this.perfectWave,
      minimap,
      stats: {
        ...this.stats,
        minibossesKilled: this.minibossesKilled,
        dashes: this.dashCount,
        chains: this.chains,
      },
      difficulty: this.difficulty,
      codexSeen: [...this.codexSeen],
      buildSummary: Object.entries(this.stacks).map(([k, v]) => `${k}:${v}`),
    };
  }

  private comboMultiplier() {
    if (this.combo < 3) return 1;
    if (this.combo < 8) return 1.25;
    if (this.combo < 15) return 1.5;
    if (this.combo < 25) return 2;
    return 2.5;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    const was = this.keys.has(e.code);
    this.keys.add(e.code);
    if (this.phase === "levelup" && this.upgradeChoices) {
      if (e.code === "Digit1" || e.code === "Numpad1") this.chooseUpgrade(this.upgradeChoices[0]?.id);
      if (e.code === "Digit2" || e.code === "Numpad2") this.chooseUpgrade(this.upgradeChoices[1]?.id);
      if (e.code === "Digit3" || e.code === "Numpad3") this.chooseUpgrade(this.upgradeChoices[2]?.id);
      if (e.code === "KeyR") this.rerollUpgrades();
      return;
    }
    if (e.code === "KeyP" || e.code === "Escape") this.togglePause();
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.tryDash();
    // double-tap WASD dash
    if (!was && (e.code === "KeyW" || e.code === "KeyA" || e.code === "KeyS" || e.code === "KeyD")) {
      const now = performance.now();
      if (now - this.lastMoveKey < 220) this.tryDash();
      this.lastMoveKey = now;
    }
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      this.pointer.down = true;
      this.fireHeld = true;
      this.updatePointer(e);
    }
  };
  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      this.pointer.down = false;
      this.fireHeld = false;
    }
  };
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") this.updatePointer(e);
  };
  private onBlur = () => {
    if (this.phase === "playing") {
      this.phase = "paused";
      this.emit();
    }
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = e.clientX - rect.left;
    this.pointer.y = e.clientY - rect.top;
  }

  setTouchMove(v: Vec | null) { this.touchMove = v; }
  setTouchAim(v: Vec | null) {
    this.touchAim = v;
    this.fireHeld = !!v && len(v.x, v.y) > 0.25;
  }
  dash() { this.tryDash(); }


  private bind() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("resize", this.resize);
    window.addEventListener("blur", this.onBlur);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  private unbind() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("blur", this.onBlur);
  }

  private resize = () => {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth ?? window.innerWidth;
    const h = parent?.clientHeight ?? window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private stackOf(id: UpgradeId) { return this.stacks[id] ?? 0; }

  private applyUpgrade(id: UpgradeId) {
    const n = this.stackOf(id) + 1;
    this.stacks[id] = n;
    const p = this.player;
    switch (id) {
      case "damage": p.damage = 13 * (1 + 0.25 * n); break;
      case "firerate": p.fireInterval = Math.max(0.05, 0.17 * Math.pow(0.88, n)); break;
      case "multishot": p.multishot = 1 + n; p.spread = 0.1 + n * 0.04; break;
      case "pierce": p.pierce = n; break;
      case "speed": p.speed = 290 * (1 + 0.12 * n); break;
      case "vitality": p.maxHp = 100 + n * 20; p.hp = p.maxHp; break;
      case "magnet": p.magnet = 150 + n * 70; break;
      case "regen": p.regen = n * 1.5; break;
      case "range": p.bulletSpeed = 650 + n * 80; p.bulletLife = 0.95 + n * 0.15; break;
      case "armor": p.armor = Math.min(0.55, n * 0.08); break;
      case "crit": p.crit = Math.min(0.55, 0.12 + n * 0.08); break;
      case "lifesteal": p.lifesteal = 2 + n; break;
      case "orbit":
        p.orbiters = n;
        while (this.orbiters.length < n) {
          this.orbiters.push({ angle: this.orbiters.length * 2.1, r: 6, dist: 48 + n * 6 });
        }
        this.orbiters.length = n;
        break;
      case "freeze": p.freeze = 0.15 + n * 0.1; break;
      case "ricochet": p.ricochet = n; break;
      case "overclock": p.overclock = n; break;
      case "shield": p.shieldMax = 12 - n; p.shieldCd = 0; break;
      case "dash": p.dashCharges = n; break;
      case "xpboost": p.xpMul = 1 + n * 0.2; break;
      case "greed": p.scoreMul = 1 + n * 0.15; break;
      case "homing": p.homing = 0.04 + n * 0.035; break;
      case "explode": p.explode = n; break;
      case "chain": p.chain = n; break;
      case "thorns": p.thorns = n * 12; break;
      case "timeslow": p.timeslow = n * 0.08; break;
      case "drone":
        p.drones = n;
        while (this.drones.length < n) this.drones.push({ angle: this.drones.length * 2.2, dist: 70, shootCd: 0.4 });
        this.drones.length = n;
        break;
      case "vampnova":
        p.vampNovaMax = Math.max(4, 10 - n);
        if (p.vampNovaCd <= 0) p.vampNovaCd = p.vampNovaMax;
        break;
      case "radar": p.radar = true; break;
      case "emergency": p.emergencyLeft = n; break;
      case "beacon": p.beacon = n; break;
    }
  }

  private rollChoices(): UpgradeChoice[] {
    const available = UPGRADES.filter((u) => this.stackOf(u.id) < u.max);
    const pool = available.length ? available : UPGRADES;
    // weighted
    const bag: UpgradeId[] = [];
    for (const u of pool) {
      let w = u.weight;
      if (this.lucky > 0 && (u.id === "chain" || u.id === "homing" || u.id === "explode" || u.id === "drone" || u.id === "orbit")) {
        w += this.lucky * 3;
      }
      for (let i = 0; i < w; i++) bag.push(u.id);
    }
    const picked: UpgradeId[] = [];
    while (picked.length < 3 && bag.length) {
      const id = bag[Math.floor(this.rng() * bag.length)];
      if (!picked.includes(id)) picked.push(id);
      // remove all of that id to avoid loops
      for (let i = bag.length - 1; i >= 0; i--) if (bag[i] === id) bag.splice(i, 1);
    }
    while (picked.length < 3) {
      for (const u of shuffle(pool, this.rng)) {
        if (!picked.includes(u.id)) { picked.push(u.id); break; }
      }
      if (picked.length < 3) break;
    }
    return picked.map((id) => {
      const next = this.stackOf(id) + 1;
      const meta = UPGRADE_MAP[id];
      return { id, title: meta.title, desc: meta.desc(next), level: next };
    });
  }

  private openLevelUp() {
    this.phase = "levelup";
    this.upgradeChoices = this.rollChoices();
    this.fireHeld = false;
    this.pointer.down = false;
    gameAudio.levelUp();
    this.emit();
  }

  private tryDash() {
    if (this.phase !== "playing" || this.player.dashCharges <= 0 || this.player.dashCd > 0) return;
    let mx = 0, my = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) my -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) my += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    if (this.touchMove) { mx += this.touchMove.x; my += this.touchMove.y; }
    if (mx === 0 && my === 0) {
      const a = this.aimDir();
      mx = a.x; my = a.y;
    }
    const d = norm(mx, my);
    const dist = 110 + this.player.dashCharges * 20;
    this.player.x = clamp(this.player.x + d.x * dist, -HALF + this.player.r, HALF - this.player.r);
    this.player.y = clamp(this.player.y + d.y * dist, -HALF + this.player.r, HALF - this.player.r);
    this.player.dashCd = 1.6 / Math.max(1, this.player.dashCharges);
    this.player.invuln = Math.max(this.player.invuln, 0.25);
    this.dashCount += 1;
    this.stats.dashes = this.dashCount;
    this.burst(this.player.x, this.player.y, "#b4befe", 10);
    gameAudio.dash();
  }

  private update(dt: number) {
    if (this.phase === "levelup" || this.phase === "paused" || this.phase === "menu" || this.phase === "dead") {
      this.updatePresentation(dt);
      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      this.flash = Math.max(0, this.flash - dt * 3);
      return;
    }
    if (this.phase !== "playing") return;

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      this.updatePresentation(dt * 0.2);
      return;
    }

    this.timeSurvived += dt;
    this.waveTimer += dt;
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.player.dashCd > 0) this.player.dashCd -= dt;
    if (this.player.shieldMax > 0) this.player.shieldCd = Math.max(0, this.player.shieldCd - dt);

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.combo = 0; this.comboTimer = 0; }
    }

    if (this.eventTimer > 0) {
      this.eventTimer -= dt;
      if (this.eventTimer <= 0) this.event = null;
    }

    // wave advance
    if (this.waveTimer > this.waveLen) {
      if (this.perfectWave) this.cbs.onAchievementCheck?.(this.getSnapshot());
      this.waveTimer = 0;
      this.wave += 1;
      this.perfectWave = true;
      this.pushFloat(this.player.x, this.player.y - 40, `第 ${this.wave} 波`, "#89dceb");
      this.addTrauma(0.28);
      this.flash = 0.3;
      gameAudio.wave();
      this.cbs.onAchievementCheck?.(this.getSnapshot());

      if (this.wave % 5 === 0 && this.bossSpawnedForWave !== this.wave) {
        this.spawnBoss();
        this.bossSpawnedForWave = this.wave;
      } else {
        const ev = waveEventFor(this.wave, this.rng);
        if (ev) {
          this.event = ev;
          this.eventTimer = 10;
          this.pushFloat(this.player.x, this.player.y - 64, WAVE_EVENT_LABEL[ev], "#f9e2af");
          gameAudio.event();
          if (ev === "meteors") this.spawnMeteorWave();
          if (ev === "elite_raid") for (let i = 0; i < 3; i++) this.spawnEnemy(true);
          if (ev === "swarm") for (let i = 0; i < 8; i++) this.spawnEnemy(false, "drone");
          if (ev === "goldrush") {
            for (let i = 0; i < 5; i++) {
              const a = this.rng() * Math.PI * 2;
              this.spawnPickup(this.player.x + Math.cos(a) * 120, this.player.y + Math.sin(a) * 120, "dust");
            }
          }
        }
      }
      // miniboss every 3 waves (not boss waves)
      if (this.wave % 3 === 0 && this.wave % 5 !== 0 && this.minibossWave !== this.wave) {
        this.spawnMiniboss();
        this.minibossWave = this.wave;
      }
    }

    this.updatePlayer(dt);
    this.updateOrbiters(dt);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updateMeteors(dt);
    this.updateMines(dt);
    this.updatePresentation(dt);
    this.collide();

    const aim = this.aimDir();
    const k = 1 - Math.exp(-6.5 * dt);
    this.cam.x += (this.player.x + aim.x * 60 - this.cam.x) * k;
    this.cam.y += (this.player.y + aim.y * 60 - this.cam.y) * k;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.player.hp <= 0) {
      if (this.secondWindAvailable && !this.usedSecondWind) {
        this.usedSecondWind = true;
        this.player.hp = 1;
        this.player.invuln = 2;
        this.flash = 0.5;
        this.pushFloat(this.player.x, this.player.y - 40, "二次点火", "#f5c2e7");
        gameAudio.shield();
      } else {
        this.player.hp = 0;
        this.phase = "dead";
        this.upgradeChoices = null;
        this.addTrauma(0.9);
        this.flash = 0.55;
        this.burst(this.player.x, this.player.y, "#f38ba8", 48);
        gameAudio.hurt();
        this.emit();
        this.cbs.onGameOver?.(this.getSnapshot());
        return;
      }
    }

    if (this.pendingLevels > 0 && this.phase === "playing") this.openLevelUp();
    else this.emitThrottled();
  }

  private emitThrottled() {
    this.emitAcc += 1;
    if (this.emitAcc % 5 === 0) {
      this.emit();
      this.cbs.onAchievementCheck?.(this.getSnapshot());
    }
  }
  private emit() { this.cbs.onSnapshot?.(this.getSnapshot()); }

  private updatePlayer(dt: number) {
    let mx = 0, my = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) my -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) my += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    if (this.touchMove) { mx += this.touchMove.x; my += this.touchMove.y; }
    const mlen = len(mx, my);
    if (mlen > 1) { mx /= mlen; my /= mlen; }
    let moveMul = 1;
    if (this.event === "eclipse") moveMul *= 0.82;
    if (this.event === "gravity") moveMul *= 0.88;
    if (this.event === "blackout") moveMul *= 0.95;
    this.player.x += mx * this.player.speed * moveMul * dt;
    this.player.y += my * this.player.speed * moveMul * dt;
    this.player.x = clamp(this.player.x, -HALF + this.player.r, HALF - this.player.r);
    this.player.y = clamp(this.player.y, -HALF + this.player.r, HALF - this.player.r);
    if (this.player.invuln > 0) this.player.invuln -= dt;
    if (this.player.fireCd > 0) this.player.fireCd -= dt;
    if (this.player.regen > 0 && this.player.hp < this.player.maxHp) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.regen * dt);
    }
    if (this.player.vampNovaMax > 0) {
      this.player.vampNovaCd -= dt;
      if (this.player.vampNovaCd <= 0) {
        this.player.vampNovaCd = this.player.vampNovaMax;
        let healed = 0;
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (dist2(e.x, e.y, this.player.x, this.player.y) < 160 * 160) {
            this.damageEnemy(e, 8 + this.player.level, false);
            healed += 2;
          }
        }
        if (healed > 0) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + healed);
          this.burst(this.player.x, this.player.y, "#f5c2e7", 12);
        }
      }
    }
    if (this.player.emergencyLeft > 0 && this.player.hp / this.player.maxHp < 0.2) {
      const n = this.player.emergencyLeft;
      this.player.emergencyLeft = 0;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * (0.25 + n * 0.1));
      this.player.invuln = Math.max(this.player.invuln, 1);
      this.pushFloat(this.player.x, this.player.y - 40, "紧急协议", "#a6e3a1");
      gameAudio.shield();
    }
    // drones
    for (const d of this.drones) {
      d.angle += dt * 1.6;
      d.shootCd -= dt;
      if (d.shootCd <= 0) {
        d.shootCd = 0.55;
        const dx = this.player.x + Math.cos(d.angle) * d.dist;
        const dy = this.player.y + Math.sin(d.angle) * d.dist;
        let target: Enemy | null = null;
        let best = 1e12;
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dd = dist2(dx, dy, e.x, e.y);
          if (dd < best && dd < 420 * 420) { best = dd; target = e; }
        }
        if (target) {
          const dir = norm(target.x - dx, target.y - dy);
          const b = this.allocBullet();
          b.x = dx; b.y = dy; b.vx = dir.x * 520; b.vy = dir.y * 520;
          b.life = 0.8; b.r = 3; b.dmg = this.player.damage * 0.45;
          b.fromPlayer = true; b.pierce = 0; b.ricochet = 0; b.freeze = 0;
          b.trail = 0; b.crit = false; b.homing = 0; b.active = true;
        }
      }
    }
    const wantFire = this.fireHeld || this.pointer.down || this.keys.has("Space");
    if (wantFire && this.player.fireCd <= 0) {
      this.shoot();
      this.player.fireCd = this.player.fireInterval * (this.event === "calm" ? 0.85 : 1);
    }
  }

  private updateOrbiters(dt: number) {
    for (let i = 0; i < this.orbiters.length; i++) {
      const o = this.orbiters[i];
      o.angle += dt * (2.4 + i * 0.3);
      const ox = this.player.x + Math.cos(o.angle) * o.dist;
      const oy = this.player.y + Math.sin(o.angle) * o.dist;
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (dist2(ox, oy, e.x, e.y) < (o.r + e.r) ** 2) {
          this.damageEnemy(e, this.player.damage * 0.35, false);
        }
      }
    }
  }

  private aimDir(): Vec {
    if (this.touchAim && len(this.touchAim.x, this.touchAim.y) > 0.15) {
      return norm(this.touchAim.x, this.touchAim.y);
    }
    const sx = this.pointer.x - this.viewW / 2 + this.shakeX();
    const sy = this.pointer.y - this.viewH / 2 + this.shakeY();
    return norm(this.cam.x + sx - this.player.x, this.cam.y + sy - this.player.y);
  }

  private allocBullet(): Bullet {
    for (const b of this.bullets) if (!b.active) return b;
    if (this.bullets.length < MAX_BULLETS) {
      const b: Bullet = {
        x: 0, y: 0, vx: 0, vy: 0, life: 0, r: 4, dmg: 0,
        fromPlayer: true, pierce: 0, ricochet: 0, freeze: 0, trail: 0, active: false, crit: false, homing: 0,
      };
      this.bullets.push(b);
      return b;
    }
    return this.bullets[0];
  }

  private shoot() {
    const aim = this.aimDir();
    const count = this.player.multishot;
    const base = Math.atan2(aim.y, aim.x);
    let dmg = this.player.damage;
    if (this.player.overclock > 0 && this.player.hp / this.player.maxHp < 0.4) {
      dmg *= 1 + this.player.overclock * 0.2;
    }
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * this.player.spread;
      const a = base + offset;
      const crit = this.rng() < this.player.crit;
      const b = this.allocBullet();
      b.x = this.player.x + Math.cos(a) * (this.player.r + 4);
      b.y = this.player.y + Math.sin(a) * (this.player.r + 4);
      b.vx = Math.cos(a) * this.player.bulletSpeed;
      b.vy = Math.sin(a) * this.player.bulletSpeed;
      b.life = this.player.bulletLife;
      b.r = crit ? 5 : 3.5;
      b.dmg = crit ? dmg * 2 : dmg;
      b.fromPlayer = true;
      b.pierce = this.player.pierce;
      b.ricochet = this.player.ricochet;
      b.freeze = this.player.freeze;
      b.trail = 0;
      b.crit = crit;
      b.homing = this.player.homing;
      b.active = true;
      if (crit) this.stats.crits += 1;
    }
    this.addTrauma(0.05);
    this.spawnParticles(this.player.x + aim.x * 16, this.player.y + aim.y * 16, "#89dceb", 3, 70);
    gameAudio.shoot();
  }

  private updateSpawns(dt: number) {
    const bossAlive = this.enemies.some((e) => e.active && e.kind === "boss");
    this.spawnTimer -= dt * this.diffMul.spawn * (this.event === "swarm" ? 1.6 : this.event === "calm" ? 0.55 : this.event === "goldrush" ? 1.1 : 1);
    if (this.spawnTimer > 0) return;
    const cap = Math.min(75, 10 + this.wave * 2.4);
    const activeCount = this.enemies.filter((e) => e.active).length;
    if (activeCount >= cap || (bossAlive && activeCount > 25)) {
      this.spawnTimer = 0.4;
      return;
    }
    const batch = Math.min(3, 1 + Math.floor(this.wave / 4));
    for (let i = 0; i < batch; i++) this.spawnEnemy(this.rng() < 0.06 + this.wave * 0.005);
    this.spawnTimer = Math.max(0.3, 1.5 - this.wave * 0.05);
  }

  private edgePos(): Vec {
    const edge = Math.floor(this.rng() * 4);
    let x = 0, y = 0;
    if (edge === 0) { x = -HALF + 30; y = (this.rng() - 0.5) * ARENA * 0.9; }
    else if (edge === 1) { x = HALF - 30; y = (this.rng() - 0.5) * ARENA * 0.9; }
    else if (edge === 2) { x = (this.rng() - 0.5) * ARENA * 0.9; y = -HALF + 30; }
    else { x = (this.rng() - 0.5) * ARENA * 0.9; y = HALF - 30; }
    if (dist2(x, y, this.player.x, this.player.y) < 240 * 240) {
      const d = norm(x - this.player.x, y - this.player.y);
      x = this.player.x + d.x * 340;
      y = this.player.y + d.y * 340;
    }
    return { x, y };
  }

  private allocEnemy(): Enemy {
    for (const e of this.enemies) if (!e.active) return e;
    const e: Enemy = {
      x: 0, y: 0, vx: 0, vy: 0, r: 14, hp: 1, maxHp: 1, speed: 100,
      kind: "drone", flash: 0, sep: 26, shootCd: 0, slow: 0, active: false, elite: false,
    };
    this.enemies.push(e);
    return e;
  }

  private spawnEnemy(forceElite = false, forceKind?: EnemyKind) {
    const { x, y } = this.edgePos();
    const roll = this.rng();
    let kind: EnemyKind = "drone";
    if (forceKind) kind = forceKind;
    else if (this.wave >= 8 && roll > 0.93) kind = "healer";
    else if (this.wave >= 7 && roll > 0.88) kind = "miner";
    else if (this.wave >= 6 && roll > 0.84) kind = "phantom";
    else if (this.wave >= 6 && roll > 0.78) kind = "splitter";
    else if (this.wave >= 5 && roll > 0.7) kind = "spitter";
    else if (this.wave >= 4 && roll > 0.62) kind = "orb";
    else if (this.wave >= 3 && roll > 0.52) kind = "brute";
    else if (this.wave >= 2 && roll > 0.38) kind = "dart";

    const elite = forceElite || (this.wave >= 4 && this.rng() < 0.08);
    const scale = (1 + (this.wave - 1) * 0.07) * (elite ? 1.8 : 1) * this.diffMul.enemyHp;
    const e = this.allocEnemy();
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.flash = 0; e.shootCd = 0.8 + this.rng(); e.slow = 0;
    e.active = true; e.kind = kind; e.elite = elite;

    if (kind === "brute") {
      e.r = 22 * (elite ? 1.15 : 1); e.hp = 60 * scale; e.maxHp = e.hp;
      e.speed = 88 + this.wave * 2; e.sep = 36;
    } else if (kind === "dart") {
      e.r = 11; e.hp = 11 * scale; e.maxHp = e.hp;
      e.speed = 200 + this.wave * 5; e.sep = 22;
    } else if (kind === "orb") {
      e.r = 15; e.hp = 26 * scale; e.maxHp = e.hp;
      e.speed = 108 + this.wave * 3; e.sep = 40;
    } else if (kind === "spitter") {
      e.r = 16; e.hp = 30 * scale; e.maxHp = e.hp;
      e.speed = 95 + this.wave * 2; e.sep = 38;
    } else if (kind === "splitter") {
      e.r = 18; e.hp = 36 * scale; e.maxHp = e.hp;
      e.speed = 120 + this.wave * 2; e.sep = 30;
    } else if (kind === "phantom") {
      e.r = 13; e.hp = 22 * scale; e.maxHp = e.hp;
      e.speed = (150 + this.wave * 4) * this.diffMul.enemySpeed; e.sep = 24;
    } else if (kind === "miner") {
      e.r = 15; e.hp = 28 * scale; e.maxHp = e.hp;
      e.speed = (100 + this.wave * 2) * this.diffMul.enemySpeed; e.sep = 32;
    } else if (kind === "healer") {
      e.r = 14; e.hp = 32 * scale; e.maxHp = e.hp;
      e.speed = (90 + this.wave * 2) * this.diffMul.enemySpeed; e.sep = 36;
    } else {
      e.r = 14; e.hp = 18 * scale; e.maxHp = e.hp;
      e.speed = (135 + this.wave * 3.2) * this.diffMul.enemySpeed; e.sep = 26;
    }
    // apply speed mul for earlier kinds too
    if (kind === "brute" || kind === "dart" || kind === "orb" || kind === "spitter" || kind === "splitter") {
      e.speed *= this.diffMul.enemySpeed;
    }
    this.codexSeen.add(kind);
    if (elite) this.codexSeen.add("elite");
  }

  private spawnBoss() {
    const { x, y } = this.edgePos();
    const e = this.allocEnemy();
    const scale = 1 + this.wave * 0.12;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.r = 44; e.hp = 400 * scale; e.maxHp = e.hp;
    e.speed = 68 + this.wave; e.kind = "boss";
    e.flash = 0; e.sep = 60; e.shootCd = 1.1; e.slow = 0;
    e.active = true; e.elite = false;
    e.hp *= this.diffMul.enemyHp; e.maxHp = e.hp;
    e.speed *= this.diffMul.enemySpeed;
    this.codexSeen.add("boss");
    this.pushFloat(this.player.x, this.player.y - 70, "核心体出现", "#f9e2af");
    this.flash = 0.5; this.addTrauma(0.5); gameAudio.boss();
  }

  private spawnMiniboss() {
    const { x, y } = this.edgePos();
    const e = this.allocEnemy();
    const scale = (1 + this.wave * 0.1) * this.diffMul.enemyHp;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.r = 30; e.hp = 180 * scale; e.maxHp = e.hp;
    e.speed = (95 + this.wave) * this.diffMul.enemySpeed;
    e.kind = "miniboss"; e.flash = 0; e.sep = 48; e.shootCd = 1; e.slow = 0;
    e.active = true; e.elite = true;
    this.codexSeen.add("miniboss");
    this.pushFloat(this.player.x, this.player.y - 60, "节点守卫", "#cba6f7");
    gameAudio.event();
  }

  private spawnMeteorWave() {
    for (let i = 0; i < 6; i++) {
      const side = this.rng();
      let x = 0, y = 0, vx = 0, vy = 0;
      if (side < 0.5) {
        x = (this.rng() - 0.5) * ARENA;
        y = -HALF - 40;
        vx = (this.rng() - 0.5) * 80;
        vy = 220 + this.rng() * 120;
      } else {
        x = -HALF - 40;
        y = (this.rng() - 0.5) * ARENA;
        vx = 220 + this.rng() * 120;
        vy = (this.rng() - 0.5) * 80;
      }
      this.meteors.push({ x, y, vx, vy, life: 6 });
    }
  }

  private updateMines(dt: number) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.life -= dt;
      if (m.life <= 0) { this.mines.splice(i, 1); continue; }
      if (this.player.invuln <= 0 && dist2(m.x, m.y, this.player.x, this.player.y) < (m.r + this.player.r) ** 2) {
        this.hurtPlayer(12 * this.diffMul.playerDmgTaken);
        this.burst(m.x, m.y, "#fab387", 10);
        this.mines.splice(i, 1);
      }
    }
  }

  private updateMeteors(dt: number) {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
      if (m.life <= 0) { this.meteors.splice(i, 1); continue; }
      this.spawnParticles(m.x, m.y, "#fab387", 1, 30);
      if (dist2(m.x, m.y, this.player.x, this.player.y) < 28 ** 2 && this.player.invuln <= 0) {
        this.hurtPlayer(14);
        this.meteors.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.flash > 0) e.flash -= dt;
      if (e.slow > 0) e.slow -= dt;
      let slowMul = e.slow > 0 ? 0.55 : 1;
      if (this.player.timeslow > 0 && dist2(e.x, e.y, this.player.x, this.player.y) < 200 * 200) {
        slowMul *= 1 - this.player.timeslow;
      }

      if (e.kind === "orb" || e.kind === "spitter") {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        const side = { x: -toP.y, y: toP.x };
        const dist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
        const radial = dist > 300 ? 0.7 : dist < 190 ? -0.55 : 0.05;
        const sn = norm(toP.x * radial + side.x * 0.85, toP.y * radial + side.y * 0.85);
        e.vx = sn.x * e.speed * slowMul;
        e.vy = sn.y * e.speed * slowMul;
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = e.kind === "spitter" ? 1.35 : 1.9;
          const n = e.kind === "spitter" ? 3 : 1;
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(toP.y, toP.x) + (i - (n - 1) / 2) * 0.18;
            this.enemyBullet(e.x, e.y, Math.cos(a), Math.sin(a), e.kind === "spitter" ? 300 : 270, e.elite ? 11 : 8);
          }
        }
      } else if (e.kind === "boss" || e.kind === "miniboss") {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        e.vx = toP.x * e.speed * slowMul;
        e.vy = toP.y * e.speed * slowMul;
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = e.kind === "boss" ? 1.25 : 1.5;
          const n = e.kind === "boss" ? 10 : 6;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + this.timeSurvived;
            this.enemyBullet(e.x, e.y, Math.cos(a), Math.sin(a), e.kind === "boss" ? 230 : 250, e.kind === "boss" ? 11 : 9);
          }
        }
      } else if (e.kind === "miner") {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        e.vx = toP.x * e.speed * slowMul * 0.7;
        e.vy = toP.y * e.speed * slowMul * 0.7;
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = 2.2;
          this.mines.push({ x: e.x, y: e.y, life: 8, r: 16 });
        }
      } else if (e.kind === "healer") {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        e.vx = -toP.x * e.speed * slowMul * 0.5;
        e.vy = -toP.y * e.speed * slowMul * 0.5;
        for (const o of this.enemies) {
          if (!o.active || o === e) continue;
          if (dist2(e.x, e.y, o.x, o.y) < 120 * 120) {
            o.hp = Math.min(o.maxHp, o.hp + 8 * dt);
          }
        }
      } else if (e.kind === "phantom") {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        e.vx = toP.x * e.speed * slowMul;
        e.vy = toP.y * e.speed * slowMul;
      } else {
        const toP = norm(this.player.x - e.x, this.player.y - e.y);
        let sx = toP.x, sy = toP.y;
        for (const o of this.enemies) {
          if (!o.active || o === e) continue;
          const d2 = dist2(e.x, e.y, o.x, o.y);
          if (d2 < e.sep * e.sep && d2 > 0.01) {
            const l = Math.sqrt(d2) || 1;
            sx += ((e.x - o.x) / l) * 0.8;
            sy += ((e.y - o.y) / l) * 0.8;
          }
        }
        const sn = norm(sx, sy);
        e.vx = sn.x * e.speed * slowMul;
        e.vy = sn.y * e.speed * slowMul;
      }
      e.x = clamp(e.x + e.vx * dt, -HALF + e.r, HALF - e.r);
      e.y = clamp(e.y + e.vy * dt, -HALF + e.r, HALF - e.r);
    }
  }

  private enemyBullet(x: number, y: number, dx: number, dy: number, speed: number, dmg: number) {
    const b = this.allocBullet();
    b.x = x; b.y = y; b.vx = dx * speed; b.vy = dy * speed;
    b.life = 2.3; b.r = 5; b.dmg = dmg; b.fromPlayer = false;
    b.pierce = 0; b.ricochet = 0; b.freeze = 0; b.trail = 0; b.crit = false; b.active = true;
  }

  private updateBullets(dt: number) {
    for (const b of this.bullets) {
      if (!b.active) continue;
      if (b.fromPlayer && b.homing > 0) {
        let best: Enemy | null = null;
        let bestD = 220 * 220;
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dd = dist2(b.x, b.y, e.x, e.y);
          if (dd < bestD) { bestD = dd; best = e; }
        }
        if (best) {
          const sp = len(b.vx, b.vy);
          const desired = norm(best.x - b.x, best.y - b.y);
          const cur = norm(b.vx, b.vy);
          const mix = b.homing;
          const nx = cur.x * (1 - mix) + desired.x * mix;
          const ny = cur.y * (1 - mix) + desired.y * mix;
          const n = norm(nx, ny);
          b.vx = n.x * sp; b.vy = n.y * sp;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.trail += dt;
      if (b.life <= 0 || Math.abs(b.x) > HALF + 50 || Math.abs(b.y) > HALF + 50) {
        b.active = false;
      } else if (b.fromPlayer && b.trail > 0.025) {
        b.trail = 0;
        this.spawnParticles(b.x, b.y, b.crit ? "#f5c2e7" : "#89dceb", 1, 18);
      }
    }
  }

  private updatePickups(dt: number) {
    const mag = this.player.magnet;
    for (const p of this.pickups) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      const d2 = dist2(p.x, p.y, this.player.x, this.player.y);
      if (d2 < mag * mag) {
        const d = norm(this.player.x - p.x, this.player.y - p.y);
        p.x += d.x * (300 + mag) * dt;
        p.y += d.y * (300 + mag) * dt;
      }
      if (d2 < (this.player.r + p.r) ** 2) {
        if (p.kind === "heal") {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 24);
          this.pushFloat(p.x, p.y, "+生命", "#a6e3a1");
        } else if (p.kind === "xp") {
          this.gainXp(10 + this.player.beacon * 2);
        } else if (p.kind === "dust") {
          this.score += Math.round(40 * this.player.scoreMul);
          this.pushFloat(p.x, p.y, "+星屑", "#f9e2af");
        } else if (p.kind === "bomb") {
          for (const e of this.enemies) {
            if (e.active && dist2(e.x, e.y, this.player.x, this.player.y) < 220 * 220) {
              this.damageEnemy(e, 40 + this.wave * 2, false);
            }
          }
          this.burst(this.player.x, this.player.y, "#fab387", 28);
          this.pushFloat(p.x, p.y, "脉冲清扫", "#fab387");
        }
        this.stats.pickups += 1;
        gameAudio.pick();
        p.active = false;
      }
    }
  }

  private updatePresentation(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (const f of this.floats) {
      if (!f.active) continue;
      f.y -= 30 * dt; f.life -= dt;
      if (f.life <= 0) f.active = false;
    }
  }

  private damageEnemy(e: Enemy, dmg: number, fromBullet: boolean, b?: Bullet) {
    e.hp -= dmg;
    e.flash = 0.08;
    this.stats.dmgDealt += dmg;
    if (b?.freeze) e.slow = Math.max(e.slow, 0.7);
    if (this.showDamage) {
      this.pushFloat(e.x, e.y - e.r, b?.crit ? `暴击 ${Math.round(dmg)}` : `${Math.round(dmg)}`, b?.crit ? "#f5c2e7" : "#cdd6f4");
    }
    if (fromBullet && this.player.chain > 0 && b) {
      let left = this.player.chain;
      let fromX = e.x, fromY = e.y;
      const hit = new Set<Enemy>([e]);
      while (left > 0) {
        left -= 1;
        let next: Enemy | null = null;
        let best = 180 * 180;
        for (const o of this.enemies) {
          if (!o.active || hit.has(o)) continue;
          const dd = dist2(fromX, fromY, o.x, o.y);
          if (dd < best) { best = dd; next = o; }
        }
        if (!next) break;
        hit.add(next);
        next.hp -= dmg * 0.55;
        next.flash = 0.08;
        this.stats.dmgDealt += dmg * 0.55;
        this.chains += 1;
        this.stats.chains = this.chains;
        this.spawnParticles(next.x, next.y, "#89b4fa", 3, 60);
        fromX = next.x; fromY = next.y;
        if (next.hp <= 0) this.killEnemy(next);
      }
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private hurtPlayer(raw: number) {
    if (this.player.invuln > 0) return;
    raw *= this.diffMul.playerDmgTaken;
    if (this.player.shieldMax > 0 && this.player.shieldCd <= 0) {
      this.player.shieldCd = this.player.shieldMax;
      this.player.invuln = 0.4;
      this.pushFloat(this.player.x, this.player.y - 24, "屏障", "#b4befe");
      gameAudio.shield();
      this.flash = 0.25;
      return;
    }
    const dmg = Math.max(1, Math.round(raw * (1 - this.player.armor)));
    this.player.hp -= dmg;
    this.stats.dmgTaken += dmg;
    this.player.invuln = 0.55;
    this.hitstop = 0.06;
    this.addTrauma(0.42);
    this.flash = 0.38;
    this.perfectWave = false;
    this.combo = 0;
    this.burst(this.player.x, this.player.y, "#f38ba8", 12);
    this.pushFloat(this.player.x, this.player.y - 20, `-${dmg}`, "#f38ba8");
    gameAudio.hurt();
  }

  private collide() {
    for (const b of this.bullets) {
      if (!b.active || !b.fromPlayer) continue;
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.r) ** 2) {
          const d = norm(e.x - b.x, e.y - b.y);
          e.x += d.x * (e.kind === "boss" ? 3 : 9);
          e.y += d.y * (e.kind === "boss" ? 3 : 9);
          this.hitstop = Math.max(this.hitstop, 0.025);
          this.addTrauma(0.1);
          this.spawnParticles(b.x, b.y, b.crit ? "#f5c2e7" : "#cdd6f4", 4, 80);
          if (b.crit) gameAudio.crit(); else gameAudio.hit();
          this.damageEnemy(e, b.dmg, true, b);
          if (b.pierce > 0) { b.pierce -= 1; b.dmg *= 0.85; }
          else if (b.ricochet > 0) {
            b.ricochet -= 1;
            // bounce to nearest other enemy
            let best: Enemy | null = null;
            let bestD = 1e12;
            for (const o of this.enemies) {
              if (!o.active || o === e) continue;
              const dd = dist2(b.x, b.y, o.x, o.y);
              if (dd < bestD && dd < 320 * 320) { bestD = dd; best = o; }
            }
            if (best) {
              const nd = norm(best.x - b.x, best.y - b.y);
              const sp = len(b.vx, b.vy);
              b.vx = nd.x * sp; b.vy = nd.y * sp;
              b.dmg *= 0.9;
            } else b.active = false;
          } else b.active = false;
          break;
        }
      }
    }

    if (this.player.invuln <= 0) {
      for (const b of this.bullets) {
        if (!b.active || b.fromPlayer) continue;
        if (dist2(b.x, b.y, this.player.x, this.player.y) < (b.r + this.player.r - 2) ** 2) {
          b.active = false;
          this.hurtPlayer(b.dmg);
          break;
        }
      }
    }
    if (this.player.invuln > 0) return;
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (dist2(e.x, e.y, this.player.x, this.player.y) < (e.r + this.player.r - 2) ** 2) {
        const raw = e.kind === "boss" ? 22 : e.kind === "miniboss" ? 18 : e.elite ? 16 : e.kind === "brute" ? 15 : e.kind === "phantom" ? 14 : e.kind === "dart" ? 10 : 11;
        this.hurtPlayer(raw);
        if (this.player.thorns > 0) this.damageEnemy(e, this.player.thorns, false);
        const d = norm(this.player.x - e.x, this.player.y - e.y);
        this.player.x += d.x * 34;
        this.player.y += d.y * 34;
        break;
      }
    }
  }

  private killEnemy(e: Enemy) {
    e.active = false;
    this.kills += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 2.5;
    if (this.combo >= 3 && this.combo % 5 === 0) gameAudio.combo(this.combo);

    const base =
      e.kind === "boss" ? 420 : e.kind === "miniboss" ? 160 : e.elite ? 50 : e.kind === "brute" ? 38 : e.kind === "splitter" ? 32 :
      e.kind === "spitter" ? 30 : e.kind === "healer" ? 34 : e.kind === "miner" ? 28 : e.kind === "phantom" ? 24 :
      e.kind === "orb" ? 26 : e.kind === "dart" ? 15 : 11;
    const pts = Math.round((base + this.wave * 2) * this.comboMultiplier() * this.player.scoreMul * this.diffMul.scoreMul);
    this.score += pts;
    const col = e.kind === "boss" ? "#f9e2af" : e.elite ? "#f5c2e7" : "#89dceb";
    this.burst(e.x, e.y, col, e.kind === "boss" ? 52 : 16);
    this.pushFloat(e.x, e.y, `+${pts}`, this.combo >= 3 ? "#f9e2af" : "#cdd6f4");

    if (this.player.lifesteal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.lifesteal);
    }

    if (this.player.explode > 0) {
      const er = 50 + this.player.explode * 18;
      for (const o of this.enemies) {
        if (!o.active || o === e) continue;
        if (dist2(o.x, o.y, e.x, e.y) < er * er) {
          o.hp -= 10 + this.player.explode * 8;
          o.flash = 0.08;
          if (o.hp <= 0) this.killEnemy(o);
        }
      }
      this.burst(e.x, e.y, "#fab387", 10);
    }

    if (e.kind === "boss") {
      this.stats.bossesKilled += 1;
      this.flash = 0.5; this.addTrauma(0.55);
      this.gainXp(55);
      this.pushFloat(e.x, e.y - 30, "核心体击破", "#f9e2af");
    } else if (e.kind === "miniboss") {
      this.minibossesKilled += 1;
      this.stats.minibossesKilled = this.minibossesKilled;
      this.gainXp(28);
      this.pushFloat(e.x, e.y - 24, "节点拆除", "#cba6f7");
    } else if (e.kind === "splitter") {
      // split into two drones
      for (let i = 0; i < 2; i++) {
        const child = this.allocEnemy();
        child.x = e.x + (i === 0 ? -16 : 16);
        child.y = e.y;
        child.r = 11; child.hp = 10 + this.wave; child.maxHp = child.hp;
        child.speed = 160; child.kind = "drone"; child.flash = 0.1;
        child.sep = 22; child.shootCd = 1; child.slow = 0;
        child.active = true; child.elite = false;
      }
      this.gainXp(12);
    } else {
      this.gainXp(e.kind === "brute" ? 13 : e.elite ? 12 : 6);
    }
    gameAudio.kill();

    const dropRoll = this.rng();
    if (e.kind === "boss" || dropRoll < 0.2) {
      const kind = e.kind === "boss" ? (this.rng() < 0.5 ? "heal" : "bomb") :
        dropRoll < 0.05 ? "bomb" : dropRoll < 0.1 ? "dust" : dropRoll < 0.14 ? "heal" : "xp";
      this.spawnPickup(e.x, e.y, kind as Pickup["kind"]);
    }
    if (e.kind === "boss") {
      this.spawnPickup(e.x + 18, e.y, "xp");
      this.spawnPickup(e.x - 18, e.y, "dust");
    }
  }

  private spawnPickup(x: number, y: number, kind: Pickup["kind"]) {
    for (const q of this.pickups) {
      if (!q.active) {
        q.x = x; q.y = y; q.kind = kind; q.r = kind === "bomb" ? 10 : 8; q.life = 14; q.active = true;
        return;
      }
    }
    this.pickups.push({ x, y, kind, r: kind === "bomb" ? 10 : 8, life: 14, active: true });
  }

  private gainXp(amount: number) {
    this.player.xp += amount * this.player.xpMul;
    let leveled = false;
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.player.xpToNext = Math.floor(34 + this.player.level * 15);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 14);
      this.pendingLevels += 1;
      leveled = true;
    }
    if (leveled) {
      this.pushFloat(this.player.x, this.player.y - 48, `等级 ${this.player.level}`, "#89dceb");
      this.addTrauma(0.2);
      this.flash = 0.22;
    }
  }

  private pMul() {
    return this.particleQuality === "high" ? 1 : this.particleQuality === "low" ? 0.35 : 0.65;
  }

  private spawnParticles(x: number, y: number, color: string, n: number, speed: number) {
    const count = Math.max(1, Math.floor((this.reducedMotion ? Math.min(n, 3) : n) * this.pMul()));
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.4 + this.rng() * 0.8);
      p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.life = 0.2 + this.rng() * 0.25; p.maxLife = 0.45;
      p.r = 1.2 + this.rng() * 2; p.color = color; p.active = true;
      if (++spawned >= count) return;
    }
    while (spawned < count && this.particles.length < MAX_PARTICLES) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.4 + this.rng() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.2 + this.rng() * 0.25, maxLife: 0.45,
        r: 1.2 + this.rng() * 2, color, active: true,
      });
      spawned++;
    }
  }

  private burst(x: number, y: number, color: string, n: number) {
    this.spawnParticles(x, y, color, n, 140);
  }

  private pushFloat(x: number, y: number, text: string, color: string) {
    for (const f of this.floats) {
      if (!f.active) {
        f.x = x; f.y = y; f.text = text; f.life = 0.75; f.maxLife = 0.75; f.color = color; f.active = true;
        return;
      }
    }
    if (this.floats.length < MAX_FLOATS) {
      this.floats.push({ x, y, text, life: 0.75, maxLife: 0.75, color, active: true });
    }
  }

  private addTrauma(t: number) {
    if (!this.shakeEnabled) return;
    if (this.reducedMotion) t *= 0.2;
    this.trauma = Math.min(1, this.trauma + t);
  }
  private shakeX() {
    if (this.trauma <= 0 || !this.shakeEnabled) return 0;
    return (this.rng() - 0.5) * 2 * this.trauma * this.trauma * 16;
  }
  private shakeY() {
    if (this.trauma <= 0 || !this.shakeEnabled) return 0;
    return (this.rng() - 0.5) * 2 * this.trauma * this.trauma * 16;
  }

  private draw() {
    const ctx = this.ctx;
    const w = this.viewW, h = this.viewH;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, this.event === "eclipse" ? "#11111b" : "#11111b");
    bg.addColorStop(0.5, this.event === "eclipse" ? "#181825" : "#181825");
    bg.addColorStop(1, "#1e1e2e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const ox = w / 2 - this.cam.x + this.shakeX();
    const oy = h / 2 - this.cam.y + this.shakeY();
    ctx.save();
    ctx.translate(ox, oy);

    ctx.fillStyle = "#1e1e2e";
    ctx.fillRect(-HALF, -HALF, ARENA, ARENA);
    ctx.strokeStyle = "rgba(203, 166, 247, 0.4)";
    ctx.lineWidth = 4;
    ctx.strokeRect(-HALF, -HALF, ARENA, ARENA);
    ctx.strokeStyle = "rgba(137, 220, 235, 0.12)";
    ctx.lineWidth = 12;
    ctx.strokeRect(-HALF - 3, -HALF - 3, ARENA + 6, ARENA + 6);

    ctx.strokeStyle = "rgba(69, 71, 90, 0.45)";
    ctx.lineWidth = 1;
    for (let x = -HALF; x <= HALF; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, -HALF); ctx.lineTo(x, HALF); ctx.stroke();
    }
    for (let y = -HALF; y <= HALF; y += 80) {
      ctx.beginPath(); ctx.moveTo(-HALF, y); ctx.lineTo(HALF, y); ctx.stroke();
    }

    for (const s of this.starField) {
      ctx.globalAlpha = 0.25 + s.z * 0.4;
      ctx.fillStyle = "#bac2de";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s * s.z, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const m of this.mines) {
      ctx.fillStyle = "rgba(250, 179, 135, 0.35)";
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fab387"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.stroke();
    }

    for (const m of this.meteors) {
      ctx.fillStyle = "#fab387";
      ctx.shadowColor = "#fab387"; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(m.x, m.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    for (const p of this.pickups) {
      if (!p.active) continue;
      const pulse = 1 + Math.sin(this.timeSurvived * 6 + p.x) * 0.12;
      ctx.fillStyle = p.kind === "heal" ? "#a6e3a1" : p.kind === "dust" ? "#f9e2af" : p.kind === "bomb" ? "#fab387" : "#89dceb";
      ctx.shadowColor = ctx.fillStyle as string; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    for (const e of this.enemies) {
      if (!e.active) continue;
      const flash = e.flash > 0;
      if (e.kind === "boss") {
        ctx.fillStyle = flash ? "#f5e0dc" : "#fab387";
        ctx.shadowColor = "#f9e2af"; ctx.shadowBlur = 22;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#11111b";
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.35, 0, Math.PI * 2); ctx.fill();
        if (this.player.radar) {
          ctx.strokeStyle = "#f5c2e7"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (e.kind === "orb" || e.kind === "spitter") {
        ctx.fillStyle = flash ? "#cdd6f4" : e.kind === "spitter" ? "#f38ba8" : "#cba6f7";
        ctx.shadowColor = ctx.fillStyle as string; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (e.kind === "brute" || e.kind === "splitter" || e.kind === "miner" || e.kind === "healer" || e.kind === "phantom" || e.kind === "miniboss") {
        ctx.fillStyle = flash ? "#cdd6f4" :
          e.kind === "splitter" ? "#94e2d5" :
          e.kind === "miner" ? "#fab387" :
          e.kind === "healer" ? "#a6e3a1" :
          e.kind === "phantom" ? "rgba(180,190,254,0.45)" :
          e.kind === "miniboss" ? "#cba6f7" : "#585b70";
        ctx.globalAlpha = e.kind === "phantom" && dist2(e.x, e.y, this.player.x, this.player.y) < 160 * 160 ? 0.35 : 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (e.kind === "miniboss" || (this.player.radar && e.elite)) {
          ctx.strokeStyle = "#f5c2e7"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (e.kind === "dart") {
        ctx.fillStyle = flash ? "#cdd6f4" : "#89b4fa";
        const a = Math.atan2(e.vy, e.vx);
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(a) * e.r * 1.4, e.y + Math.sin(a) * e.r * 1.4);
        ctx.lineTo(e.x + Math.cos(a + 2.4) * e.r, e.y + Math.sin(a + 2.4) * e.r);
        ctx.lineTo(e.x + Math.cos(a - 2.4) * e.r, e.y + Math.sin(a - 2.4) * e.r);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = flash ? "#cdd6f4" : "#89dceb";
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
      }
      if (e.elite) {
        ctx.strokeStyle = "#f5c2e7"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2); ctx.stroke();
      }
      if ((e.kind === "boss" || e.kind === "brute" || e.elite) && e.hp < e.maxHp) {
        const bw = e.r * 2.2;
        ctx.fillStyle = "#313244";
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 12, bw, 4);
        ctx.fillStyle = e.kind === "boss" ? "#f9e2af" : "#f38ba8";
        ctx.fillRect(e.x - bw / 2, e.y - e.r - 12, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
      }
    }

    for (const b of this.bullets) {
      if (!b.active) continue;
      ctx.fillStyle = b.fromPlayer ? (b.crit ? "#f5c2e7" : "#cdd6f4") : "#f38ba8";
      ctx.shadowColor = ctx.fillStyle as string; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    for (const d of this.drones) {
      const dx = this.player.x + Math.cos(d.angle) * d.dist;
      const dy = this.player.y + Math.sin(d.angle) * d.dist;
      ctx.fillStyle = "#89b4fa";
      ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
    }

    // orbiters
    for (const o of this.orbiters) {
      const ox = this.player.x + Math.cos(o.angle) * o.dist;
      const oy = this.player.y + Math.sin(o.angle) * o.dist;
      ctx.fillStyle = "#b4befe";
      ctx.shadowColor = "#b4befe"; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(ox, oy, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    if (this.phase !== "menu") {
      const p = this.player;
      const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
      if (!blink) {
        ctx.shadowColor = "#94e2d5"; ctx.shadowBlur = 16;
        ctx.fillStyle = "#cdd6f4";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = p.shieldMax > 0 && p.shieldCd <= 0 ? "#b4befe" : "#94e2d5";
        ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#94e2d5";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.32, 0, Math.PI * 2); ctx.fill();
        const aim = this.aimDir();
        ctx.strokeStyle = "rgba(137, 220, 235, 0.7)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + aim.x * 30, p.y + aim.y * 30); ctx.stroke();
      }
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a; ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.font = "600 13px ui-sans-serif, system-ui, 'PingFang SC', sans-serif";
    ctx.textAlign = "center";
    for (const f of this.floats) {
      if (!f.active) continue;
      const a = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = a; ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1;
    }
    ctx.restore();

    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, this.event === "eclipse" || this.event === "blackout" ? "rgba(17,17,27,0.78)" : "rgba(17,17,27,0.55)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(203, 166, 247, ${this.flash * 0.2})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
