import { asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  players,
  seasonStandings,
  seasons,
  type Season,
} from "@/lib/db/schema";

export async function getCurrentSeason(): Promise<Season | null> {
  const [row] = await db
    .select()
    .from(seasons)
    .where(isNull(seasons.endedAt))
    .orderBy(desc(seasons.number))
    .limit(1);
  return row ?? null;
}

export async function getCurrentSeasonId(): Promise<number | null> {
  const season = await getCurrentSeason();
  return season?.id ?? null;
}

export type ArchivedSeasonStanding = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  position: number;
  score: number;
  wins: number;
  losses: number;
  mvpCount: number;
  dudCount: number;
};

export type ArchivedSeason = Season & {
  standings: ArchivedSeasonStanding[];
};

/** Seasons encerradas (mais recente primeiro) com o ranking final congelado. */
export async function getArchivedSeasons(): Promise<ArchivedSeason[]> {
  const ended = await db
    .select()
    .from(seasons)
    .where(isNotNull(seasons.endedAt))
    .orderBy(desc(seasons.number));

  if (ended.length === 0) return [];

  const rows = await db
    .select({
      seasonId: seasonStandings.seasonId,
      playerId: seasonStandings.playerId,
      name: players.name,
      photoUrl: players.photoUrl,
      position: seasonStandings.position,
      score: seasonStandings.score,
      wins: seasonStandings.wins,
      losses: seasonStandings.losses,
      mvpCount: seasonStandings.mvpCount,
      dudCount: seasonStandings.dudCount,
    })
    .from(seasonStandings)
    .innerJoin(players, eq(seasonStandings.playerId, players.id))
    .where(
      inArray(
        seasonStandings.seasonId,
        ended.map((s) => s.id),
      ),
    )
    .orderBy(asc(seasonStandings.position));

  const bySeason = new Map<number, ArchivedSeasonStanding[]>();
  for (const { seasonId, ...standing } of rows) {
    const list = bySeason.get(seasonId) ?? [];
    list.push(standing);
    bySeason.set(seasonId, list);
  }

  return ended.map((season) => ({
    ...season,
    standings: bySeason.get(season.id) ?? [],
  }));
}
