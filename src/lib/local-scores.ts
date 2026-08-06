/** Client-side leaderboard for static hosts (GitHub Pages) without a server. */

import type { LeaderboardEntry } from "@/lib/scores";

const STORAGE_KEY = "rift-swarm-scores-v1";

export function readLocalLeaderboard(): LeaderboardEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r.score === "number")
      .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
      .slice(0, 15);
  } catch {
    return [];
  }
}

export function writeLocalScore(entry: {
  playerName: string;
  score: number;
  wave: number;
  kills: number;
}): LeaderboardEntry {
  const next: LeaderboardEntry = {
    id: Date.now(),
    playerName: entry.playerName.slice(0, 24) || "Pilot",
    score: entry.score,
    wave: entry.wave,
    kills: entry.kills,
    createdAt: new Date().toISOString(),
  };
  const list = readLocalLeaderboard();
  list.push(next);
  list.sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt));
  const top = list.slice(0, 50);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(top));
  } catch {
    // ignore quota errors
  }
  return next;
}
