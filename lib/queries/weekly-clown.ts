import { and, eq, gte, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { matchAwards, matches, players } from "@/lib/db/schema";
import { matchesSeasonFilter } from "@/lib/queries/players";

export const CLOWN_WINDOW_DAYS = 7;
export const CLOWN_MIN_DUDS = 2;

export type WeeklyClown = { playerId: number; name: string; dudCount: number };

/**
 * Quem mais levou "pior da partida" nos últimos 7 dias (season atual).
 * Desempate: o pior mais recente. Precisa de pelo menos 2 na janela.
 */
export async function getWeeklyClown(options?: {
  excludeMatchId?: number;
}): Promise<WeeklyClown | null> {
  const since = new Date(Date.now() - CLOWN_WINDOW_DAYS * 86_400_000);
  const seasonFilter = await matchesSeasonFilter();

  const rows = await db
    .select({
      playerId: matchAwards.playerId,
      name: players.name,
      dudCount: sql<number>`count(*)::int`,
      lastAt: sql<Date>`max(${matches.completedAt})`,
    })
    .from(matchAwards)
    .innerJoin(matches, eq(matchAwards.matchId, matches.id))
    .innerJoin(players, eq(matchAwards.playerId, players.id))
    .where(
      and(
        eq(matchAwards.awardType, "dud"),
        isNotNull(matches.winnerTeam),
        gte(matches.completedAt, since),
        seasonFilter,
        options?.excludeMatchId != null
          ? ne(matches.id, options.excludeMatchId)
          : undefined,
      ),
    )
    .groupBy(matchAwards.playerId, players.name);

  const ranked = rows
    .filter((r) => r.dudCount >= CLOWN_MIN_DUDS)
    .sort(
      (a, b) =>
        b.dudCount - a.dudCount ||
        new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime(),
    );

  const top = ranked[0];
  return top ? { playerId: top.playerId, name: top.name, dudCount: top.dudCount } : null;
}

export async function getWeeklyClownPlayerId(): Promise<number | null> {
  return (await getWeeklyClown())?.playerId ?? null;
}
