import { and, asc, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  coinTransactions,
  matchAwards,
  matchPlayers,
  matches,
  players,
  seasonStandings,
  seasons,
} from "@/lib/db/schema";

const LANE_LABELS = ["Topo", "Selva", "Meio", "Atirador", "Suporte"] as const;

const EARNING_REASONS = [
  "match_played",
  "match_win",
  "mvp",
  "daily_first",
] as const;

export type SeasonWrapped = {
  season: { id: number; number: number; name: string; inProgress: boolean };
  player: { id: number; name: string; photoUrl: string | null };
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  longestWinStreak: number;
  longestLossStreak: number;
  mvpCount: number;
  dudCount: number;
  favoriteLane: { label: string; games: number } | null;
  topChampions: Array<{ name: string; games: number; wins: number }>;
  bestGame: {
    matchId: number;
    championName: string | null;
    kills: number;
    deaths: number;
    assists: number;
  } | null;
  bestDuo: { name: string; games: number; wins: number } | null;
  nemesis: { name: string; games: number; losses: number } | null;
  coinsEarned: number;
  position: number | null;
  totalPlayers: number;
};

export async function getPlayerSeasonWrapped(
  playerId: number,
  seasonId: number,
): Promise<SeasonWrapped | null> {
  const [[season], [player]] = await Promise.all([
    db.select().from(seasons).where(eq(seasons.id, seasonId)).limit(1),
    db
      .select({ id: players.id, name: players.name, photoUrl: players.photoUrl })
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1),
  ]);
  if (!season || !player) return null;

  const seasonMatches = await db
    .select({
      id: matches.id,
      winnerTeam: matches.winnerTeam,
      completedAt: matches.completedAt,
    })
    .from(matches)
    .where(and(eq(matches.seasonId, seasonId), isNotNull(matches.winnerTeam)))
    .orderBy(asc(matches.completedAt), asc(matches.id));

  const matchIds = seasonMatches.map((m) => m.id);
  const [roster, awards] = matchIds.length
    ? await Promise.all([
        db
          .select({
            matchId: matchPlayers.matchId,
            playerId: matchPlayers.playerId,
            name: players.name,
            team: matchPlayers.team,
            championName: matchPlayers.championName,
            kills: matchPlayers.kills,
            deaths: matchPlayers.deaths,
            assists: matchPlayers.assists,
          })
          .from(matchPlayers)
          .innerJoin(players, eq(matchPlayers.playerId, players.id))
          .where(inArray(matchPlayers.matchId, matchIds))
          .orderBy(asc(matchPlayers.matchId), asc(matchPlayers.id)),
        db
          .select({
            matchId: matchAwards.matchId,
            playerId: matchAwards.playerId,
            awardType: matchAwards.awardType,
          })
          .from(matchAwards)
          .where(
            and(
              inArray(matchAwards.matchId, matchIds),
              eq(matchAwards.playerId, playerId),
            ),
          ),
      ])
    : [[], []];

  const rosterByMatch = new Map<number, typeof roster>();
  for (const r of roster) {
    const list = rosterByMatch.get(r.matchId) ?? [];
    list.push(r);
    rosterByMatch.set(r.matchId, list);
  }

  let games = 0;
  let wins = 0;
  let curWin = 0;
  let curLoss = 0;
  let longestWinStreak = 0;
  let longestLossStreak = 0;
  const laneCounts = [0, 0, 0, 0, 0];
  const champions = new Map<string, { games: number; wins: number }>();
  const mates = new Map<number, { name: string; games: number; wins: number }>();
  const rivals = new Map<number, { name: string; games: number; losses: number }>();
  let bestGame: SeasonWrapped["bestGame"] = null;
  let bestScore = -1;

  for (const m of seasonMatches) {
    const list = rosterByMatch.get(m.id) ?? [];
    const me = list.find((r) => r.playerId === playerId);
    if (!me) continue;

    games += 1;
    const won = me.team === m.winnerTeam;
    if (won) {
      wins += 1;
      curWin += 1;
      curLoss = 0;
    } else {
      curLoss += 1;
      curWin = 0;
    }
    longestWinStreak = Math.max(longestWinStreak, curWin);
    longestLossStreak = Math.max(longestLossStreak, curLoss);

    if (list.length === 10) {
      const teamList = list.filter((r) => r.team === me.team);
      const lane = teamList.findIndex((r) => r.playerId === playerId);
      if (lane >= 0 && lane < 5) laneCounts[lane]! += 1;
    }

    if (me.championName) {
      const c = champions.get(me.championName) ?? { games: 0, wins: 0 };
      c.games += 1;
      if (won) c.wins += 1;
      champions.set(me.championName, c);
    }

    if (me.kills != null && me.deaths != null && me.assists != null) {
      const score = (me.kills + me.assists) / Math.max(1, me.deaths);
      if (score > bestScore) {
        bestScore = score;
        bestGame = {
          matchId: m.id,
          championName: me.championName,
          kills: me.kills,
          deaths: me.deaths,
          assists: me.assists,
        };
      }
    }

    for (const other of list) {
      if (other.playerId === playerId) continue;
      if (other.team === me.team) {
        const mate = mates.get(other.playerId) ?? { name: other.name, games: 0, wins: 0 };
        mate.games += 1;
        if (won) mate.wins += 1;
        mates.set(other.playerId, mate);
      } else {
        const rival = rivals.get(other.playerId) ?? {
          name: other.name,
          games: 0,
          losses: 0,
        };
        rival.games += 1;
        if (!won) rival.losses += 1;
        rivals.set(other.playerId, rival);
      }
    }
  }

  const laneMax = Math.max(...laneCounts);
  const favoriteLane =
    laneMax > 0
      ? { label: LANE_LABELS[laneCounts.indexOf(laneMax)]!, games: laneMax }
      : null;

  const topChampions = [...champions.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.games - a.games || b.wins - a.wins)
    .slice(0, 3);

  const bestDuo =
    [...mates.values()]
      .filter((m) => m.games >= 3)
      .sort((a, b) => b.wins - a.wins || b.wins / b.games - a.wins / a.games)[0] ?? null;

  const nemesis =
    [...rivals.values()]
      .filter((r) => r.games >= 3)
      .sort(
        (a, b) =>
          b.losses / b.games - a.losses / a.games || b.games - a.games,
      )[0] ?? null;

  const seasonEnd = season.endedAt ?? new Date();
  const [coinsRow] = await db
    .select({ total: sql<number>`coalesce(sum(${coinTransactions.amount}), 0)::int` })
    .from(coinTransactions)
    .where(
      and(
        eq(coinTransactions.playerId, playerId),
        inArray(coinTransactions.reason, [...EARNING_REASONS]),
        gte(coinTransactions.createdAt, season.startedAt),
        lte(coinTransactions.createdAt, seasonEnd),
      ),
    );

  let position: number | null = null;
  let totalPlayers = 0;
  if (season.endedAt) {
    const standings = await db
      .select({ playerId: seasonStandings.playerId, position: seasonStandings.position })
      .from(seasonStandings)
      .where(eq(seasonStandings.seasonId, seasonId));
    totalPlayers = standings.length;
    position = standings.find((s) => s.playerId === playerId)?.position ?? null;
  } else {
    const ranked = await db
      .select({ id: players.id })
      .from(players)
      .orderBy(desc(players.score), asc(players.name));
    totalPlayers = ranked.length;
    const idx = ranked.findIndex((r) => r.id === playerId);
    position = idx >= 0 ? idx + 1 : null;
  }

  return {
    season: {
      id: season.id,
      number: season.number,
      name: season.name,
      inProgress: season.endedAt == null,
    },
    player,
    games,
    wins,
    losses: games - wins,
    winRate: games > 0 ? wins / games : 0,
    longestWinStreak,
    longestLossStreak,
    mvpCount: awards.filter((a) => a.awardType === "mvp").length,
    dudCount: awards.filter((a) => a.awardType === "dud").length,
    favoriteLane,
    topChampions,
    bestGame,
    bestDuo,
    nemesis,
    coinsEarned: coinsRow?.total ?? 0,
    position,
    totalPlayers,
  };
}
