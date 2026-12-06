import { and, eq, gte, sql } from "drizzle-orm";
import { coinTransactions, players, type CoinReason } from "@/lib/db/schema";
import type { DbTx } from "@/lib/db/tx";
import {
  COIN_TIME_ZONE,
  COINS_DAILY_FIRST,
  COINS_DAILY_MATCH_CAP,
  COINS_MATCH_PLAYED,
  COINS_MATCH_WIN,
  COINS_MVP,
} from "@/lib/coins/rules";

export class InsufficientCoinsError extends Error {
  constructor() {
    super("Saldo de moedas insuficiente.");
  }
}

/** Movimenta moedas e registra no extrato; recusa se o saldo ficar negativo. */
export async function grantCoins(
  tx: DbTx,
  input: {
    playerId: number;
    amount: number;
    reason: CoinReason;
    matchId?: number | null;
  },
): Promise<number> {
  const { playerId, amount, reason, matchId } = input;
  if (amount === 0) return 0;

  const updated = await tx
    .update(players)
    .set({ coins: sql`${players.coins} + ${amount}` })
    .where(
      amount < 0
        ? and(
            eq(players.id, playerId),
            gte(players.coins, Math.abs(amount)),
          )
        : eq(players.id, playerId),
    )
    .returning({ coins: players.coins });

  if (updated.length === 0) {
    throw new InsufficientCoinsError();
  }

  await tx.insert(coinTransactions).values({
    playerId,
    amount,
    reason,
    matchId: matchId ?? null,
  });

  return updated[0]!.coins;
}

const startOfTodaySql = sql`(date_trunc('day', now() at time zone ${COIN_TIME_ZONE}) at time zone ${COIN_TIME_ZONE})`;

/** Moedas por partida encerrada (jogada, vitória, MVP, primeira do dia), respeitando o teto diário. */
export async function awardMatchCoins(
  tx: DbTx,
  input: {
    matchId: number;
    winnerTeam: 1 | 2;
    mvpPlayerId: number;
    rows: Array<{ playerId: number; team: number }>;
  },
): Promise<void> {
  const counts = await tx
    .select({
      playerId: coinTransactions.playerId,
      n: sql<number>`count(*)::int`,
    })
    .from(coinTransactions)
    .where(
      and(
        eq(coinTransactions.reason, "match_played"),
        gte(coinTransactions.createdAt, startOfTodaySql),
      ),
    )
    .groupBy(coinTransactions.playerId);

  const playedToday = new Map(counts.map((c) => [c.playerId, c.n]));

  for (const row of input.rows) {
    const today = playedToday.get(row.playerId) ?? 0;
    if (today >= COINS_DAILY_MATCH_CAP) continue;

    const base = { playerId: row.playerId, matchId: input.matchId };
    if (today === 0) {
      await grantCoins(tx, { ...base, amount: COINS_DAILY_FIRST, reason: "daily_first" });
    }
    await grantCoins(tx, { ...base, amount: COINS_MATCH_PLAYED, reason: "match_played" });
    if (row.team === input.winnerTeam) {
      await grantCoins(tx, { ...base, amount: COINS_MATCH_WIN, reason: "match_win" });
    }
    if (row.playerId === input.mvpPlayerId) {
      await grantCoins(tx, { ...base, amount: COINS_MVP, reason: "mvp" });
    }
  }
}
