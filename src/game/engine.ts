/** Rift Swarm — top-down arena survival engine (Canvas 2D). */

export type GamePhase = "menu" | "playing" | "paused" | "dead";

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
};

export type EngineCallbacks = {
  onSnapshot?: (s: Snapshot) => void;
  onGameOver?: (s: Snapshot) => void;
};

type Vec = { x: number; y: number };

type Bullet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  r: number;
  dmg: number;
  fromPlayer: boolean;
};

type Enemy = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  kind: "drone" | "brute" | "dart";
  flash: number;
  sep: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  color: string;
};

type Pickup = {
  x: number;
  y: number;
  kind: "heal" | "xp";
  r: number;
  life: number;
};

type FloatText = {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
};

const ARENA = 2200;
const HALF = ARENA / 2;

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

  private cam = { x: 0, y: 0 };
  private trauma = 0;
  private hitstop = 0;

  private player = {
    x: 0,
    y: 0,
    r: 16,
    hp: 100,
    maxHp: 100,
    speed: 280,
    fireCd: 0,
    invuln: 0,
    level: 1,
    xp: 0,
    xpToNext: 40,
  };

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
  private reducedMotion = false;

  private dpr = 1;
  private viewW = 0;
  private viewH = 0;
  private emitAcc = 0;

  constructor(canvas: HTMLCanvasElement, cbs: EngineCallbacks = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2d context unavailable");
    this.ctx = ctx;
    this.cbs = cbs;
    this.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

  beginRun() {
    this.phase = "playing";
    this.player = {
      x: 0,
      y: 0,
      r: 16,
      hp: 100,
      maxHp: 100,
      speed: 280,
      fireCd: 0,
      invuln: 0,
      level: 1,
      xp: 0,
      xpToNext: 40,
    };
    this.bullets.length = 0;
    this.enemies.length = 0;
    this.particles.length = 0;
    this.pickups.length = 0;
    this.floats.length = 0;
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.timeSurvived = 0;
    this.spawnTimer = 0.2;
    this.waveTimer = 0;
    this.trauma = 0;
    this.hitstop = 0;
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
    this.emit();
  }

  getSnapshot(): Snapshot {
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
    };
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    this.keys.add(e.code);
    if (e.code === "KeyP" || e.code === "Escape") this.togglePause();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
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

  private updatePointer(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = e.clientX - rect.left;
    this.pointer.y = e.clientY - rect.top;
  }

  setTouchMove(v: Vec | null) {
    this.touchMove = v;
  }
  setTouchAim(v: Vec | null) {
    this.touchAim = v;
    this.fireHeld = !!v && len(v.x, v.y) > 0.25;
  }

  private bind() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("resize", this.resize);
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private unbind() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("resize", this.resize);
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

  private update(dt: number) {
    if (this.phase !== "playing") return;

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.6);
      this.updatePresentation(dt * 0.2);
      return;
    }

    this.timeSurvived += dt;
    this.waveTimer += dt;

    if (this.waveTimer > 25) {
      this.waveTimer = 0;
      this.wave += 1;
      this.pushFloat(this.player.x, this.player.y - 40, `WAVE ${this.wave}`, "#c8ccd4");
      this.addTrauma(0.35);
    }

    this.updatePlayer(dt);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updatePresentation(dt);
    this.collide();

    const aim = this.aimDir();
    const targetX = this.player.x + aim.x * 80;
    const targetY = this.player.y + aim.y * 80;
    const k = 1 - Math.exp(-6 * dt);
    this.cam.x += (targetX - this.cam.x) * k;
    this.cam.y += (targetY - this.cam.y) * k;

    this.trauma = Math.max(0, this.trauma - dt * 1.8);

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.phase = "dead";
      this.addTrauma(0.9);
      this.burst(this.player.x, this.player.y, "#f87171", 40);
      this.emit();
      this.cbs.onGameOver?.(this.getSnapshot());
    } else {
      this.emitThrottled();
    }
  }

  private emitThrottled() {
    this.emitAcc += 1;
    if (this.emitAcc % 6 === 0) this.emit();
  }

  private emit() {
    this.cbs.onSnapshot?.(this.getSnapshot());
  }

  private updatePlayer(dt: number) {
    let mx = 0;
    let my = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) my -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) my += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    if (this.touchMove) {
      mx += this.touchMove.x;
      my += this.touchMove.y;
    }
    const mlen = len(mx, my);
    if (mlen > 1) {
      mx /= mlen;
      my /= mlen;
    }

    this.player.x += mx * this.player.speed * dt;
    this.player.y += my * this.player.speed * dt;
    this.player.x = clamp(this.player.x, -HALF + this.player.r, HALF - this.player.r);
    this.player.y = clamp(this.player.y, -HALF + this.player.r, HALF - this.player.r);

    if (this.player.invuln > 0) this.player.invuln -= dt;
    if (this.player.fireCd > 0) this.player.fireCd -= dt;

    const wantFire = this.fireHeld || this.pointer.down || this.keys.has("Space");
    if (wantFire && this.player.fireCd <= 0) {
      this.shoot();
      const rate = Math.max(0.08, 0.18 - this.player.level * 0.008);
      this.player.fireCd = rate;
    }
  }

  private aimDir(): Vec {
    if (this.touchAim && len(this.touchAim.x, this.touchAim.y) > 0.15) {
      return norm(this.touchAim.x, this.touchAim.y);
    }
    const sx = this.pointer.x - this.viewW / 2 + this.shakeX();
    const sy = this.pointer.y - this.viewH / 2 + this.shakeY();
    const wx = this.cam.x + sx;
    const wy = this.cam.y + sy;
    return norm(wx - this.player.x, wy - this.player.y);
  }

  private shoot() {
    const aim = this.aimDir();
    const spread = 0.04;
    const count = this.player.level >= 5 ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(aim.y, aim.x) + (count === 1 ? 0 : (i - 1) * spread);
      const speed = 620 + this.player.level * 8;
      this.bullets.push({
        x: this.player.x + Math.cos(a) * (this.player.r + 4),
        y: this.player.y + Math.sin(a) * (this.player.r + 4),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.9,
        r: 4,
        dmg: 12 + this.player.level * 1.5,
        fromPlayer: true,
      });
    }
    this.addTrauma(0.08);
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: this.player.x + aim.x * 18,
        y: this.player.y + aim.y * 18,
        vx: aim.x * 80 + (Math.random() - 0.5) * 60,
        vy: aim.y * 80 + (Math.random() - 0.5) * 60,
        life: 0.15,
        maxLife: 0.15,
        r: 2,
        color: "#e4e4e7",
      });
    }
  }

  private updateSpawns(dt: number) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    const cap = Math.min(80, 12 + this.wave * 4);
    if (this.enemies.length >= cap) {
      this.spawnTimer = 0.5;
      return;
    }
    const batch = Math.min(4 + Math.floor(this.wave / 2), cap - this.enemies.length);
    for (let i = 0; i < batch; i++) this.spawnEnemy();
    this.spawnTimer = Math.max(0.3, 1.2 - this.wave * 0.06);
  }

  private spawnEnemy() {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    const m = HALF - 40;
    if (edge === 0) {
      x = -m + Math.random() * ARENA * 0.9;
      y = -m;
    } else if (edge === 1) {
      x = m;
      y = -m + Math.random() * ARENA * 0.9;
    } else if (edge === 2) {
      x = -m + Math.random() * ARENA * 0.9;
      y = m;
    } else {
      x = -m;
      y = -m + Math.random() * ARENA * 0.9;
    }
    if (dist2(x, y, this.player.x, this.player.y) < 220 * 220) {
      x = this.player.x > 0 ? -m : m;
      y = this.player.y > 0 ? -m : m;
    }

    const roll = Math.random();
    let kind: Enemy["kind"] = "drone";
    if (this.wave >= 3 && roll < 0.2) kind = "brute";
    else if (this.wave >= 2 && roll < 0.45) kind = "dart";

    const base = {
      drone: { r: 14, hp: 28, speed: 95, sep: 28 },
      brute: { r: 22, hp: 90, speed: 55, sep: 36 },
      dart: { r: 11, hp: 16, speed: 155, sep: 22 },
    }[kind];

    const scale = 1 + (this.wave - 1) * 0.12;
    this.enemies.push({
      x,
      y,
      vx: 0,
      vy: 0,
      r: base.r,
      hp: base.hp * scale,
      maxHp: base.hp * scale,
      speed: base.speed * (1 + this.wave * 0.03),
      kind,
      flash: 0,
      sep: base.sep,
    });
  }

  private updateEnemies(dt: number) {
    const px = this.player.x;
    const py = this.player.y;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.flash > 0) e.flash -= dt;

      const d = norm(px - e.x, py - e.y);
      let sx = d.x;
      let sy = d.y;

      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const o = this.enemies[j];
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const d2 = dx * dx + dy * dy;
        const min = e.sep + o.sep;
        if (d2 > 0 && d2 < min * min) {
          const l = Math.sqrt(d2) || 1;
          sx += (dx / l) * 0.8;
          sy += (dy / l) * 0.8;
        }
      }
      const sn = norm(sx, sy);
      e.vx = sn.x * e.speed;
      e.vy = sn.y * e.speed;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = clamp(e.x, -HALF + e.r, HALF - e.r);
      e.y = clamp(e.y, -HALF + e.r, HALF - e.r);
    }
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || Math.abs(b.x) > HALF + 40 || Math.abs(b.y) > HALF + 40) {
        this.bullets.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }
      const d2 = dist2(p.x, p.y, this.player.x, this.player.y);
      if (d2 < 140 * 140) {
        const d = norm(this.player.x - p.x, this.player.y - p.y);
        p.x += d.x * 320 * dt;
        p.y += d.y * 320 * dt;
      }
      if (d2 < (this.player.r + p.r) ** 2) {
        if (p.kind === "heal") {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 22);
          this.pushFloat(p.x, p.y, "+HP", "#4ade80");
        } else {
          this.gainXp(8);
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private updatePresentation(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  private collide() {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b.fromPlayer) continue;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.r) ** 2) {
          e.hp -= b.dmg;
          e.flash = 0.08;
          const d = norm(e.x - b.x, e.y - b.y);
          e.x += d.x * 10;
          e.y += d.y * 10;
          this.bullets.splice(i, 1);
          this.hitstop = Math.max(this.hitstop, 0.03);
          this.addTrauma(0.12);
          this.burst(b.x, b.y, "#fafafa", 6);
          if (e.hp <= 0) this.killEnemy(j);
          break;
        }
      }
    }

    if (this.player.invuln > 0) return;
    for (const e of this.enemies) {
      if (dist2(e.x, e.y, this.player.x, this.player.y) < (e.r + this.player.r - 2) ** 2) {
        const dmg = e.kind === "brute" ? 18 : e.kind === "dart" ? 10 : 12;
        this.player.hp -= dmg;
        this.player.invuln = 0.55;
        this.hitstop = 0.07;
        this.addTrauma(0.45);
        this.burst(this.player.x, this.player.y, "#f87171", 14);
        this.pushFloat(this.player.x, this.player.y - 20, `-${dmg}`, "#f87171");
        const d = norm(this.player.x - e.x, this.player.y - e.y);
        this.player.x += d.x * 36;
        this.player.y += d.y * 36;
        break;
      }
    }
  }

  private killEnemy(index: number) {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);
    this.kills += 1;
    const pts = e.kind === "brute" ? 40 : e.kind === "dart" ? 18 : 12;
    this.score += pts + this.wave * 2;
    this.burst(e.x, e.y, e.kind === "brute" ? "#a1a1aa" : "#71717a", 18);
    this.pushFloat(e.x, e.y, `+${pts}`, "#e4e4e7");
    this.gainXp(e.kind === "brute" ? 14 : 6);

    if (Math.random() < 0.18) {
      this.pickups.push({
        x: e.x,
        y: e.y,
        kind: Math.random() < 0.35 ? "heal" : "xp",
        r: 8,
        life: 12,
      });
    }
  }

  private gainXp(amount: number) {
    this.player.xp += amount;
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.player.xpToNext = Math.floor(40 + this.player.level * 18);
      this.player.maxHp += 8;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.pushFloat(this.player.x, this.player.y - 48, `LVL ${this.player.level}`, "#c8ccd4");
      this.addTrauma(0.25);
    }
  }

  private burst(x: number, y: number, color: string, n: number) {
    const count = this.reducedMotion ? Math.min(n, 6) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.5,
        r: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  private pushFloat(x: number, y: number, text: string, color: string) {
    this.floats.push({ x, y, text, life: 0.7, maxLife: 0.7, color });
  }

  private addTrauma(t: number) {
    if (this.reducedMotion) t *= 0.25;
    this.trauma = Math.min(1, this.trauma + t);
  }

  private shakeX() {
    if (this.trauma <= 0) return 0;
    const s = this.trauma * this.trauma;
    return (Math.random() * 2 - 1) * s * 14;
  }
  private shakeY() {
    if (this.trauma <= 0) return 0;
    const s = this.trauma * this.trauma;
    return (Math.random() * 2 - 1) * s * 14;
  }

  private draw() {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;

    ctx.fillStyle = "#0a0a0b";
    ctx.fillRect(0, 0, w, h);

    const sx = this.shakeX();
    const sy = this.shakeY();
    const ox = w / 2 - this.cam.x + sx;
    const oy = h / 2 - this.cam.y + sy;

    ctx.save();
    ctx.translate(ox, oy);

    this.drawArena(ctx);

    for (const p of this.pickups) {
      const pulse = 0.85 + Math.sin(performance.now() / 120 + p.x) * 0.15;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
      ctx.fillStyle = p.kind === "heal" ? "#4ade80" : "#c8ccd4";
      ctx.globalAlpha = clamp(p.life / 2, 0.35, 1);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    for (const e of this.enemies) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 3, 0, Math.PI * 2);
      if (e.kind === "brute") ctx.fillStyle = "rgba(248,113,113,0.12)";
      else if (e.kind === "dart") ctx.fillStyle = "rgba(251,191,36,0.10)";
      else ctx.fillStyle = "rgba(161,161,170,0.10)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      if (e.flash > 0) {
        ctx.fillStyle = "#fafafa";
      } else if (e.kind === "brute") {
        ctx.fillStyle = "#73737a";
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 2;
      } else if (e.kind === "dart") {
        ctx.fillStyle = "#b4b4bb";
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 1.5;
      } else {
        ctx.fillStyle = "#5c5c66";
        ctx.strokeStyle = "#a1a1aa";
        ctx.lineWidth = 1.5;
      }
      ctx.fill();
      if (e.flash <= 0) ctx.stroke();

      if (e.kind === "brute" && e.hp < e.maxHp) {
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          e.x,
          e.y,
          e.r + 5,
          -Math.PI / 2,
          -Math.PI / 2 + (e.hp / e.maxHp) * Math.PI * 2,
        );
        ctx.stroke();
      }
    }

    for (const b of this.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "#f4f4f5";
      ctx.fill();
    }

    if (this.phase !== "menu") {
      const inv = this.player.invuln > 0 && Math.floor(this.player.invuln * 20) % 2 === 0;
      if (!inv || this.phase === "dead") {
        const aim = this.aimDir();
        ctx.save();
        ctx.translate(this.player.x, this.player.y);
        ctx.beginPath();
        ctx.arc(0, 0, this.player.r, 0, Math.PI * 2);
        ctx.fillStyle = this.phase === "dead" ? "#52525b" : "#e4e4e7";
        ctx.fill();
        ctx.strokeStyle = "#a1a1aa";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(aim.x * 28, aim.y * 28);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#0a0a0b";
        ctx.fill();
        ctx.restore();
      }
    }

    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.font = "600 14px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const f of this.floats) {
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  private drawArena(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#101012";
    ctx.fillRect(-HALF, -HALF, ARENA, ARENA);

    ctx.strokeStyle = "rgba(244,244,245,0.04)";
    ctx.lineWidth = 1;
    const step = 80;
    for (let x = -HALF; x <= HALF; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -HALF);
      ctx.lineTo(x, HALF);
      ctx.stroke();
    }
    for (let y = -HALF; y <= HALF; y += step) {
      ctx.beginPath();
      ctx.moveTo(-HALF, y);
      ctx.lineTo(HALF, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(200,204,212,0.22)";
    ctx.lineWidth = 4;
    ctx.strokeRect(-HALF, -HALF, ARENA, ARENA);

    ctx.strokeStyle = "rgba(200,204,212,0.35)";
    ctx.lineWidth = 2;
    const c = 48;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const cx = sx * (HALF - 8);
      const cy = sy * (HALF - 8);
      ctx.beginPath();
      ctx.moveTo(cx, cy - sy * c);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx - sx * c, cy);
      ctx.stroke();
    }
  }
}
