import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { matchGameReports, players } from "@/lib/db/schema";
import type { ParsedRofl } from "@/lib/rofl/types";

export type MatchGameReportView = {
  reporterName: string;
  lcuGameId: string;
  createdAt: string;
  payload: ParsedRofl;
};

/** Relatórios do Person Desktop da partida, do mais recente pro mais antigo. */
export async function getMatchGameReports(matchId: number): Promise<MatchGameReportView[]> {
  const rows = await db
    .select({
      reporterName: players.name,
      lcuGameId: matchGameReports.lcuGameId,
      createdAt: matchGameReports.createdAt,
      payload: matchGameReports.payload,
    })
    .from(matchGameReports)
    .innerJoin(players, eq(matchGameReports.reporterPlayerId, players.id))
    .where(eq(matchGameReports.matchId, matchId))
    .orderBy(desc(matchGameReports.createdAt));

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
