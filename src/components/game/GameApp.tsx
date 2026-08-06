import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Crosshair,
  Pause,
  Play,
  Trophy,
  User,
  Volume2,
} from "lucide-react";
import { RiftEngine, type Snapshot } from "@/game/engine";
import {
  getLeaderboard,
  submitGuestScore,
  submitScore,
  type LeaderboardEntry,
} from "@/lib/scores";
import { readLocalLeaderboard, writeLocalScore } from "@/lib/local-scores";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";

const emptySnap: Snapshot = {
  phase: "menu",
  score: 0,
  wave: 1,
  kills: 0,
  hp: 100,
  maxHp: 100,
  xp: 0,
  xpToNext: 40,
  level: 1,
  timeSurvived: 0,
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
      className={
        "pointer-events-auto relative size-28 touch-none select-none rounded-full " +
        "border border-border bg-elevated/70 backdrop-blur-sm"
      }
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
        className="absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-accent/90"
        style={{
          transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
        }}
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[10px] font-medium uppercase tracking-wider text-subtle">
        {side === "left" ? "Move" : "Aim"}
      </span>
    </div>
  );
}

function AuthSlot() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="h-8 w-24 animate-pulse rounded-full bg-elevated" />;
  }
  if (user) return <UserButton />;
  return (
    <Link
      to="/login"
      className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-elevated px-3 text-sm font-medium text-fg transition-colors hover:bg-surface"
    >
      <User className="size-3.5 text-muted" />
      Sign in
    </Link>
  );
}

export function GameApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<RiftEngine | null>(null);
  const [snap, setSnap] = useState<Snapshot>(emptySnap);
  const [board, setBoard] = useState<LeaderboardEntry[]>([]);
  const [showBoard, setShowBoard] = useState(false);
  const [name, setName] = useState("Pilot");
  const [submitState, setSubmitState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [lastRun, setLastRun] = useState<Snapshot | null>(null);
  const [boardSource, setBoardSource] = useState<"server" | "local">("server");
  const { user } = useCurrentUserState();

  const refreshBoard = useCallback(() => {
    getLeaderboard()
      .then((rows) => {
        setBoard(rows);
        setBoardSource("server");
      })
      .catch(() => {
        setBoard(readLocalLeaderboard());
        setBoardSource("local");
      });
  }, []);

  useEffect(() => {
    refreshBoard();
  }, [refreshBoard]);

  useEffect(() => {
    if (user?.displayName) setName(user.displayName.slice(0, 24));
  }, [user?.displayName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RiftEngine(canvas, {
      onSnapshot: setSnap,
      onGameOver: (s) => {
        setLastRun(s);
        setSubmitState("idle");
      },
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  const startGame = () => {
    setLastRun(null);
    setSubmitState("idle");
    engineRef.current?.beginRun();
  };

  const onSubmitScore = async () => {
    if (!lastRun || submitState === "saving" || submitState === "saved") return;
    setSubmitState("saving");
    const payload = {
      playerName: name.trim() || "Pilot",
      score: lastRun.score,
      wave: lastRun.wave,
      kills: lastRun.kills,
    };
    try {
      if (user) {
        await submitScore({ data: payload });
      } else {
        await submitGuestScore({ data: payload });
      }
      setBoardSource("server");
      setSubmitState("saved");
      refreshBoard();
    } catch {
      // Static hosts (GitHub Pages) have no server — fall back to local board.
      writeLocalScore(payload);
      setBoard(readLocalLeaderboard());
      setBoardSource("local");
      setSubmitState("saved");
    }
  };

  const phase = snap.phase;
  const hpPct = snap.maxHp > 0 ? (snap.hp / snap.maxHp) * 100 : 0;
  const xpPct = snap.xpToNext > 0 ? (snap.xp / snap.xpToNext) * 100 : 0;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-bg text-fg">
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      <header className="pointer-events-none relative z-20 flex items-start justify-between gap-3 p-3 sm:p-4">
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-border bg-surface/90 px-2.5 py-1 text-xs font-semibold tracking-tight text-fg backdrop-blur-sm">
              Rift Swarm
            </span>
            {(phase === "playing" || phase === "paused") && (
              <span className="rounded-md border border-border bg-surface/80 px-2 py-1 font-mono text-xs tabular-nums text-muted backdrop-blur-sm">
                W{snap.wave}
              </span>
            )}
          </div>
          {(phase === "playing" || phase === "paused") && (
            <div className="w-44 space-y-1.5 sm:w-56">
              <div className="h-2 overflow-hidden rounded-full border border-border bg-elevated/90">
                <div
                  className="h-full rounded-full bg-danger transition-[width] duration-150"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <div className="h-1 overflow-hidden rounded-full border border-border/60 bg-elevated/70">
                <div
                  className="h-full rounded-full bg-accent/80 transition-[width] duration-150"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[11px] tabular-nums text-muted">
                <span>
                  HP {snap.hp}/{snap.maxHp}
                </span>
                <span>Lv {snap.level}</span>
              </div>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {(phase === "playing" || phase === "paused") && (
            <div className="hidden rounded-lg border border-border bg-surface/90 px-3 py-1.5 font-mono text-sm tabular-nums text-fg backdrop-blur-sm sm:block">
              {snap.score.toLocaleString()}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setShowBoard((v) => !v);
              refreshBoard();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-elevated px-3 text-sm font-medium text-fg transition-colors hover:bg-surface"
            aria-label="Leaderboard"
          >
            <Trophy className="size-3.5 text-muted" />
            <span className="hidden sm:inline">Board</span>
          </button>
          <AuthSlot />
        </div>
      </header>

      {(phase === "playing" || phase === "paused") && (
        <div className="pointer-events-none absolute left-1/2 top-14 z-20 -translate-x-1/2 sm:hidden">
          <div className="rounded-lg border border-border bg-surface/90 px-3 py-1 font-mono text-base tabular-nums backdrop-blur-sm">
            {snap.score.toLocaleString()}
          </div>
        </div>
      )}

      {(phase === "playing" || phase === "paused") && (
        <button
          type="button"
          className="pointer-events-auto absolute right-3 top-[4.5rem] z-20 inline-flex size-11 items-center justify-center rounded-full border border-border bg-elevated/90 text-fg backdrop-blur-sm sm:right-auto sm:left-1/2 sm:top-4 sm:-translate-x-1/2"
          onClick={() => engineRef.current?.togglePause()}
          aria-label={phase === "paused" ? "Resume" : "Pause"}
        >
          {phase === "paused" ? (
            <Play className="size-4" />
          ) : (
            <Pause className="size-4" />
          )}
        </button>
      )}

      {phase === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-2xl sm:p-8">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-subtle">
              Arena survival
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
              Rift Swarm
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Hold the breach. Move with WASD, aim with the mouse, fire to clear
              the swarm. Survive waves, level up, and climb the global board.
            </p>

            <ul className="mt-5 space-y-2 text-sm text-muted">
              <li className="flex items-center gap-2">
                <Crosshair className="size-4 shrink-0 text-subtle" />
                Desktop: WASD move · Mouse aim · Click / Space fire · P pause
              </li>
              <li className="flex items-center gap-2">
                <Volume2 className="size-4 shrink-0 text-subtle" />
                Mobile: dual sticks — left move, right aim & auto-fire
              </li>
            </ul>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={startGame}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 active:scale-[0.98]"
              >
                Enter the rift
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowBoard(true);
                  refreshBoard();
                }}
                className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-elevated px-4 text-sm font-medium text-fg transition-colors hover:bg-bg"
              >
                Leaderboard
              </button>
            </div>

            <SignedOut>
              <p className="mt-4 text-center text-xs text-subtle">
                Playing as guest —{" "}
                <Link
                  to="/login"
                  className="text-muted underline-offset-2 hover:underline"
                >
                  sign in
                </Link>{" "}
                to attach scores to your account.
              </p>
            </SignedOut>
            <SignedIn>
              <p className="mt-4 text-center text-xs text-subtle">
                Signed in — scores link to your account.
              </p>
            </SignedIn>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-xs rounded-xl border border-border bg-surface p-6 text-center">
            <h2 className="text-xl font-semibold tracking-tight">Paused</h2>
            <p className="mt-1 text-sm text-muted">
              Wave {snap.wave} · {snap.score} pts
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="h-11 rounded-lg bg-accent text-sm font-semibold text-accent-fg hover:opacity-90"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setPhase("menu")}
                className="h-11 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg"
              >
                Quit to menu
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "dead" && lastRun && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 sm:p-8">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-danger">
              Signal lost
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Run complete
            </h2>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { label: "Score", value: lastRun.score.toLocaleString() },
                { label: "Wave", value: String(lastRun.wave) },
                { label: "Kills", value: String(lastRun.kills) },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-lg border border-border bg-elevated px-2 py-3 text-center"
                >
                  <div className="font-mono text-lg font-semibold tabular-nums text-fg">
                    {c.value}
                  </div>
                  <div className="mt-0.5 text-[11px] uppercase tracking-wide text-subtle">
                    {c.label}
                  </div>
                </div>
              ))}
            </div>

            <label className="mt-5 block">
              <span className="text-xs font-medium text-muted">Callsign</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 24))}
                maxLength={24}
                className="mt-1.5 h-11 w-full rounded-lg border border-border bg-bg px-3 text-sm text-fg outline-none ring-0 placeholder:text-subtle focus:border-muted"
                placeholder="Pilot"
              />
            </label>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void onSubmitScore()}
                disabled={submitState === "saving" || submitState === "saved"}
                className="h-11 flex-1 rounded-lg bg-accent text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitState === "saved"
                  ? "Posted"
                  : submitState === "saving"
                    ? "Posting…"
                    : submitState === "error"
                      ? "Retry submit"
                      : "Submit score"}
              </button>
              <button
                type="button"
                onClick={startGame}
                className="h-11 flex-1 rounded-lg border border-border bg-elevated text-sm font-medium hover:bg-bg"
              >
                Play again
              </button>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.setPhase("menu")}
              className="mt-2 h-10 w-full text-sm text-muted hover:text-fg"
            >
              Back to menu
            </button>
          </div>
        </div>
      )}

      {showBoard && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-bg/50 p-3 sm:items-center">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close leaderboard"
            onClick={() => setShowBoard(false)}
          />
          <div className="relative w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Leaderboard
                </h2>
                <p className="text-xs text-subtle">
                  {boardSource === "local"
                    ? "Local device · top runs"
                    : "Top runs · server ranked"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBoard(false)}
                className="h-9 rounded-lg border border-border bg-elevated px-3 text-sm font-medium hover:bg-bg"
              >
                Close
              </button>
            </div>
            <ol className="mt-4 max-h-[50dvh] space-y-1 overflow-y-auto">
              {board.length === 0 ? (
                <li className="rounded-lg border border-dashed border-border px-3 py-8 text-center text-sm text-muted">
                  No scores yet. Be the first.
                </li>
              ) : (
                board.map((row, i) => (
                  <li
                    key={row.id}
                    className="flex items-center gap-3 rounded-lg border border-border/80 bg-elevated/60 px-3 py-2.5"
                  >
                    <span className="w-6 font-mono text-xs tabular-nums text-subtle">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-fg">
                        {row.playerName}
                      </div>
                      <div className="text-[11px] text-subtle">
                        Wave {row.wave} · {row.kills} kills
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-fg">
                      {row.score.toLocaleString()}
                    </span>
                  </li>
                ))
              )}
            </ol>
          </div>
        </div>
      )}

      {(phase === "playing" || phase === "paused") && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
          <VirtualStick
            side="left"
            onChange={(v) => engineRef.current?.setTouchMove(v)}
          />
          <VirtualStick
            side="right"
            onChange={(v) => engineRef.current?.setTouchAim(v)}
          />
        </div>
      )}
    </div>
  );
}
