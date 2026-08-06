import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";

export type LeaderboardEntry = {
  id: number;
  playerName: string;
  score: number;
  wave: number;
  kills: number;
  createdAt: string;
  isYou?: boolean;
};

const submitSchema = z.object({
  playerName: z.string().trim().min(1).max(24),
  score: z.number().int().min(0).max(10_000_000),
  wave: z.number().int().min(1).max(10_000),
  kills: z.number().int().min(0).max(10_000_000),
});

/** Public top scores — no auth required. */
export const getLeaderboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardEntry[]> => {
    const sql = await getSql();
    const rows = await sql<{
      id: number;
      player_name: string;
      score: number;
      wave: number;
      kills: number;
      created_at: string | Date;
    }>`
      select id, player_name, score, wave, kills, created_at
      from scores
      order by score desc, created_at asc
      limit 15
    `;
    return rows.map((r) => ({
      id: Number(r.id),
      playerName: r.player_name,
      score: Number(r.score),
      wave: Number(r.wave),
      kills: Number(r.kills),
      createdAt:
        typeof r.created_at === "string"
          ? r.created_at
          : r.created_at.toISOString(),
    }));
  },
);

/** Signed-in score submit — name can be overridden by the client. */
export const submitScore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const name = data.playerName.slice(0, 24);
    const rows = await sql<{ id: number }>`
      insert into scores (player_name, user_id, score, wave, kills)
      values (${name}, ${context.userId}, ${data.score}, ${data.wave}, ${data.kills})
      returning id
    `;
    return { id: Number(rows[0]?.id ?? 0) };
  },
);

/** Guest score submit (no account) — rate-limited lightly by name length only. */
export const submitGuestScore = createServerFn({ method: "POST" })
  .validator((input: unknown) => submitSchema.parse(input))
  .handler(async ({ data }): Promise<{ id: number }> => {
    const sql = await getSql();
    const name = data.playerName.slice(0, 24);
    const rows = await sql<{ id: number }>`
      insert into scores (player_name, user_id, score, wave, kills)
      values (${name}, null, ${data.score}, ${data.wave}, ${data.kills})
      returning id
    `;
    return { id: Number(rows[0]?.id ?? 0) };
  });
