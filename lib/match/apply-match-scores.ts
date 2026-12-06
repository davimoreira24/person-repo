import { eq, inArray, sql } from "drizzle-orm";
import { players } from "@/lib/db/schema";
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
  for (const row of rows) {
    const isWinner = row.team === winnerTeam;
    const delta = teamPdlDelta(isWinner, row.challengeActive);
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
