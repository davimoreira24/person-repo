import { and, eq, isNull } from "drizzle-orm";
import { matchBets } from "@/lib/db/schema";
import type { DbTx } from "@/lib/db/tx";
import { grantCoins } from "@/lib/coins/ledger";
import { computeBetSettlement, type BetSettlement } from "@/lib/coins/pool";

export async function settleMatchBets(
  tx: DbTx,
  matchId: number,
  winnerTeam: 1 | 2,
): Promise<BetSettlement> {
  const bets = await tx
    .select({
      id: matchBets.id,
      playerId: matchBets.playerId,
      team: matchBets.team,
      amount: matchBets.amount,
    })
    .from(matchBets)
    .where(and(eq(matchBets.matchId, matchId), isNull(matchBets.payout)));

  const settlement = computeBetSettlement(bets, winnerTeam);

  for (const p of settlement.payouts) {
    await tx.update(matchBets).set({ payout: p.payout }).where(eq(matchBets.id, p.betId));
    if (p.payout > 0) {
      await grantCoins(tx, {
        playerId: p.playerId,
        amount: p.payout,
        reason: settlement.refunded ? "bet_refund" : "bet_payout",
        matchId,
      });
    }
  }

  return settlement;
}
