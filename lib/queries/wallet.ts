import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  captainTickets,
  coinTransactions,
  laneTickets,
  pdlInsurances,
  matchBans,
  matchBets,
  matchPlayers,
  matches,
  playerWallets,
  players,
  type CoinReason,
  type MatchBan,
} from "@/lib/db/schema";
import { betPoolTotals, type BetPoolTotals } from "@/lib/coins/pool";
import { CAPTAIN_COOLDOWN_DAYS, PDL_CONVERSION_COOLDOWN_DAYS } from "@/lib/coins/rules";

export type WalletActiveMatch = {
  matchId: number;
  team: 1 | 2;
  /** Apostas e bans só até confirmar a pré-partida. */
  preMatchOpen: boolean;
  championsRandom: boolean;
  myBet: { team: number; amount: number } | null;
  totals: BetPoolTotals;
  bans: Array<Pick<MatchBan, "team" | "championKey" | "championName">>;
};

export type WalletView = {
  playerId: number;
  name: string;
  photoUrl: string | null;
  coins: number;
  score: number;
  customTitle: string | null;
  hasCaptainTicket: boolean;
  /** Fim do intervalo entre compras de capitão; null = pode comprar. */
  captainAvailableAt: Date | null;
  /** Rota escolhida no ticket ainda não usado (0 Topo … 4 Suporte). */
  laneTicket: number | null;
  hasPdlInsurance: boolean;
  pdlConversionAvailableAt: Date | null;
  transactions: Array<{
    id: number;
    amount: number;
    reason: CoinReason;
    matchId: number | null;
    createdAt: Date;
  }>;
  activeMatch: WalletActiveMatch | null;
};

/** Partida mais recente ainda não encerrada em que o jogador está. */
export async function getActiveMatchForPlayer(
  playerId: number,
): Promise<WalletActiveMatch | null> {
  const [row] = await db
    .select({
      matchId: matches.id,
      team: matchPlayers.team,
      loadoutCompletedAt: matches.loadoutCompletedAt,
      championsRandom: matches.championsRandom,
      gameMode: matches.gameMode,
    })
    .from(matchPlayers)
    .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
    .where(and(eq(matchPlayers.playerId, playerId), isNull(matches.winnerTeam)))
    .orderBy(desc(matches.id))
    .limit(1);

  if (!row) return null;

  const [bets, bans] = await Promise.all([
    db
      .select({
        playerId: matchBets.playerId,
        team: matchBets.team,
        amount: matchBets.amount,
      })
      .from(matchBets)
      .where(eq(matchBets.matchId, row.matchId)),
    db
      .select({
        team: matchBans.team,
        championKey: matchBans.championKey,
        championName: matchBans.championName,
      })
      .from(matchBans)
      .where(eq(matchBans.matchId, row.matchId))
      .orderBy(asc(matchBans.team)),
  ]);

  const mine = bets.find((b) => b.playerId === playerId);

  return {
    matchId: row.matchId,
    team: row.team as 1 | 2,
    preMatchOpen: row.loadoutCompletedAt == null,
    championsRandom:
      row.championsRandom === true || row.gameMode === "random_champions",
    myBet: mine ? { team: mine.team, amount: mine.amount } : null,
    totals: betPoolTotals(bets),
    bans,
  };
}

export async function getLastPurchaseAt(
  playerId: number,
  reason: CoinReason,
): Promise<Date | null> {
  const [row] = await db
    .select({ createdAt: coinTransactions.createdAt })
    .from(coinTransactions)
    .where(
      and(
        eq(coinTransactions.playerId, playerId),
        eq(coinTransactions.reason, reason),
      ),
    )
    .orderBy(desc(coinTransactions.createdAt))
    .limit(1);
  return row?.createdAt ?? null;
}

export async function getLastPdlConversionAt(playerId: number): Promise<Date | null> {
  return getLastPurchaseAt(playerId, "buy_pdl");
}

/** Quando a compra volta a ficar disponível, ou null se já está. */
export function cooldownEndsAt(last: Date | null, days: number): Date | null {
  if (!last) return null;
  const end = new Date(last.getTime() + days * 86_400_000);
  return end > new Date() ? end : null;
}

export async function getUnusedLaneTicket(playerId: number): Promise<{ lane: number } | null> {
  const [row] = await db
    .select({ lane: laneTickets.lane })
    .from(laneTickets)
    .where(and(eq(laneTickets.playerId, playerId), isNull(laneTickets.usedMatchId)))
    .limit(1);
  return row ?? null;
}

export async function hasUnusedPdlInsurance(playerId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: pdlInsurances.id })
    .from(pdlInsurances)
    .where(and(eq(pdlInsurances.playerId, playerId), isNull(pdlInsurances.usedMatchId)))
    .limit(1);
  return Boolean(row);
}

export async function hasUnusedCaptainTicket(playerId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: captainTickets.id })
    .from(captainTickets)
    .where(
      and(eq(captainTickets.playerId, playerId), isNull(captainTickets.usedMatchId)),
    )
    .limit(1);
  return Boolean(row);
}

export async function getWalletView(playerId: number): Promise<WalletView | null> {
  const [player] = await db
    .select({
      id: players.id,
      name: players.name,
      photoUrl: players.photoUrl,
      coins: players.coins,
      score: players.score,
      customTitle: players.customTitle,
    })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);

  if (!player) return null;

  const [
    transactions,
    activeMatch,
    lastConversion,
    hasCaptainTicket,
    lastCaptainPurchase,
    laneTicket,
    hasPdlInsurance,
  ] = await Promise.all([
      db
        .select({
          id: coinTransactions.id,
          amount: coinTransactions.amount,
          reason: coinTransactions.reason,
          matchId: coinTransactions.matchId,
          createdAt: coinTransactions.createdAt,
        })
        .from(coinTransactions)
        .where(eq(coinTransactions.playerId, playerId))
        .orderBy(desc(coinTransactions.createdAt), desc(coinTransactions.id))
        .limit(40),
      getActiveMatchForPlayer(playerId),
      getLastPdlConversionAt(playerId),
      hasUnusedCaptainTicket(playerId),
      getLastPurchaseAt(playerId, "buy_captain"),
      getUnusedLaneTicket(playerId),
      hasUnusedPdlInsurance(playerId),
    ]);

  return {
    playerId: player.id,
    name: player.name,
    photoUrl: player.photoUrl,
    coins: player.coins,
    score: player.score,
    customTitle: player.customTitle,
    hasCaptainTicket,
    captainAvailableAt: cooldownEndsAt(lastCaptainPurchase, CAPTAIN_COOLDOWN_DAYS),
    laneTicket: laneTicket?.lane ?? null,
    hasPdlInsurance,
    pdlConversionAvailableAt: cooldownEndsAt(lastConversion, PDL_CONVERSION_COOLDOWN_DAYS),
    transactions,
    activeMatch,
  };
}

/** Garante uma carteira para cada jogador e devolve os tokens (uso administrativo). */
export async function listWalletLinks(): Promise<
  Array<{ playerId: number; name: string; coins: number; token: string }>
> {
  await db.execute(sql`
    INSERT INTO player_wallets (player_id)
    SELECT id FROM players
    ON CONFLICT (player_id) DO NOTHING`);

  return db
    .select({
      playerId: players.id,
      name: players.name,
      coins: players.coins,
      token: playerWallets.token,
    })
    .from(playerWallets)
    .innerJoin(players, eq(playerWallets.playerId, players.id))
    .orderBy(asc(players.name));
}

/** Jogadores com ticket de capitão sem uso, na ordem de compra. */
export async function getCaptainTicketQueue(): Promise<number[]> {
  const rows = await db
    .select({ playerId: captainTickets.playerId })
    .from(captainTickets)
    .where(isNull(captainTickets.usedMatchId))
    .orderBy(asc(captainTickets.createdAt), asc(captainTickets.id));
  return rows.map((r) => r.playerId);
}

export async function getMatchBans(matchId: number) {
  return db
    .select({
      team: matchBans.team,
      championKey: matchBans.championKey,
      championName: matchBans.championName,
      playerId: matchBans.playerId,
      playerName: players.name,
    })
    .from(matchBans)
    .innerJoin(players, eq(matchBans.playerId, players.id))
    .where(eq(matchBans.matchId, matchId))
    .orderBy(asc(matchBans.team));
}

export async function getMatchBetsSummary(matchId: number) {
  return db
    .select({
      playerId: matchBets.playerId,
      playerName: players.name,
      team: matchBets.team,
      amount: matchBets.amount,
      payout: matchBets.payout,
    })
    .from(matchBets)
    .innerJoin(players, eq(matchBets.playerId, players.id))
    .where(eq(matchBets.matchId, matchId))
    .orderBy(desc(matchBets.amount));
}
