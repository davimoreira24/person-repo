import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { pdlInsurances, players } from "@/lib/db/schema";
import type { DbTx } from "@/lib/db/tx";
import { BRAVURA_WIN_BONUS } from "@/lib/match/bravura";
import { teamPdlDelta } from "@/lib/match/challenge";
import { awardMatchCoins } from "@/lib/coins/ledger";
import { settleMatchBets } from "@/lib/coins/bets";

export type MatchPlayerScoreRow = {
  playerId: number;
  team: number;
  bravura: boolean;
  challengeActive: boolean;
};

/** Gasta um seguro de cada perdedor que tiver; devolve quem estava segurado. */
async function claimPdlInsurances(
  tx: DbTx,
  matchId: number,
  loserIds: number[],
): Promise<Set<number>> {
  if (loserIds.length === 0) return new Set();
  const claimed = await tx
    .update(pdlInsurances)
    .set({ usedMatchId: matchId })
    .where(and(isNull(pdlInsurances.usedMatchId), inArray(pdlInsurances.playerId, loserIds)))
    .returning({ playerId: pdlInsurances.playerId });
  return new Set(claimed.map((r) => r.playerId));
}

export async function applyMatchCompletionScores(
  tx: DbTx,
  input: {
    matchId: number;
    winnerTeam: 1 | 2;
    mvpPlayerId: number;
    dudPlayerId: number;
    rows: MatchPlayerScoreRow[];
  },
): Promise<void> {
  const { matchId, winnerTeam, mvpPlayerId, dudPlayerId, rows } = input;
  const insured = await claimPdlInsurances(
    tx,
    matchId,
    rows
      .filter((row) => row.team !== winnerTeam && !row.challengeActive)
      .map((row) => row.playerId),
  );
  for (const row of rows) {
    const isWinner = row.team === winnerTeam;
    const fullDelta = teamPdlDelta(isWinner, row.challengeActive);
    const delta = insured.has(row.playerId) ? Math.ceil(fullDelta / 2) : fullDelta;
    if (delta === 0) continue;

    await tx
      .update(players)
      .set({ score: sql`${players.score} + ${delta}` })
      .where(eq(players.id, row.playerId));
  }

  await tx
    .update(players)
    .set({ score: sql`${players.score} + 10` })
    .where(eq(players.id, mvpPlayerId));

  await tx
    .update(players)
    .set({ score: sql`${players.score} - 10` })
    .where(eq(players.id, dudPlayerId));

  const bravuraWinners = rows
    .filter((row) => row.team === winnerTeam && row.bravura === true)
    .map((row) => row.playerId);

  if (bravuraWinners.length > 0) {
    await tx
      .update(players)
      .set({ score: sql`${players.score} + ${BRAVURA_WIN_BONUS}` })
      .where(inArray(players.id, bravuraWinners));
  }

  await awardMatchCoins(tx, { matchId, winnerTeam, mvpPlayerId, rows });
  await settleMatchBets(tx, matchId, winnerTeam);
}
