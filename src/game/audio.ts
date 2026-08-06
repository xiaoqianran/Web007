/** Procedural SFX — Catppuccin-friendly soft tones */

type Tone = {
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  slide?: number;
};

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private volume = 0.55;

  setEnabled(v: boolean) {
    this.enabled = v;
  }
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }
  unlock() {
    this.ensure();
  }

  private ensure() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(t: Tone) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = t.type ?? "sine";
    osc.frequency.setValueAtTime(t.freq, now);
    if (t.slide) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, t.freq * t.slide), now + t.dur);
    }
    const peak = (t.gain ?? 0.08) * this.volume;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t.dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + t.dur + 0.02);
  }

  shoot() {
    this.tone({ freq: 720, dur: 0.05, type: "triangle", gain: 0.035, slide: 0.5 });
  }
  hit() {
    this.tone({ freq: 240, dur: 0.045, type: "square", gain: 0.025, slide: 0.65 });
  }
  crit() {
    this.tone({ freq: 880, dur: 0.08, type: "sine", gain: 0.05, slide: 1.4 });
  }
  kill() {
    this.tone({ freq: 180, dur: 0.11, type: "sawtooth", gain: 0.045, slide: 0.4 });
    this.tone({ freq: 480, dur: 0.07, type: "sine", gain: 0.035, slide: 1.5 });
  }
  hurt() {
    this.tone({ freq: 100, dur: 0.16, type: "sawtooth", gain: 0.06, slide: 0.45 });
  }
  levelUp() {
    this.tone({ freq: 440, dur: 0.1, type: "sine", gain: 0.055, slide: 1.5 });
    this.tone({ freq: 660, dur: 0.12, type: "triangle", gain: 0.04, slide: 1.25 });
  }
  pick() {
    this.tone({ freq: 920, dur: 0.07, type: "sine", gain: 0.035, slide: 1.25 });
  }
  wave() {
    this.tone({ freq: 200, dur: 0.18, type: "triangle", gain: 0.045, slide: 2 });
  }
  boss() {
    this.tone({ freq: 80, dur: 0.35, type: "sawtooth", gain: 0.07, slide: 0.55 });
  }
  combo(n: number) {
    this.tone({ freq: 500 + Math.min(n, 16) * 28, dur: 0.06, type: "sine", gain: 0.035 });
  }
  shield() {
    this.tone({ freq: 520, dur: 0.12, type: "triangle", gain: 0.05, slide: 0.7 });
  }
  dash() {
    this.tone({ freq: 300, dur: 0.09, type: "sine", gain: 0.04, slide: 2.2 });
  }
  event() {
    this.tone({ freq: 160, dur: 0.22, type: "triangle", gain: 0.05, slide: 1.8 });
  }
  achievement() {
    this.tone({ freq: 523, dur: 0.1, type: "sine", gain: 0.05 });
    this.tone({ freq: 659, dur: 0.12, type: "sine", gain: 0.045 });
    this.tone({ freq: 784, dur: 0.16, type: "triangle", gain: 0.04 });
  }
  ui() {
    this.tone({ freq: 600, dur: 0.04, type: "sine", gain: 0.03 });
  }
}

export const gameAudio = new GameAudio();
