import { and, asc, eq, isNull } from "drizzle-orm";
import { captainTickets } from "@/lib/db/schema";
import type { DbTx } from "@/lib/db/tx";

/** Marca como usado o ticket de quem de fato virou capitão; quem não tem ticket é ignorado. */
export async function consumeCaptainTickets(
  tx: DbTx,
  matchId: number,
  captainIds: number[],
): Promise<void> {
  for (const playerId of captainIds) {
    const [ticket] = await tx
      .select({ id: captainTickets.id })
      .from(captainTickets)
      .where(
        and(eq(captainTickets.playerId, playerId), isNull(captainTickets.usedMatchId)),
      )
      .orderBy(asc(captainTickets.createdAt))
      .limit(1);
    if (ticket) {
      await tx
        .update(captainTickets)
        .set({ usedMatchId: matchId })
        .where(eq(captainTickets.id, ticket.id));
    }
  }
}
