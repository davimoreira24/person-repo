import { and, asc, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { laneTickets } from "@/lib/db/schema";

export type LanePlan = {
  teamOne: number[];
  teamTwo: number[];
  /** Tickets atendidos — marcar como usados depois de criar a partida. */
  ticketIds: number[];
};

/**
 * Põe quem tem ticket de rota na rota escolhida (posição no time = rota).
 * Disputa pela mesma rota no mesmo time: quem comprou antes leva; o outro mantém o ticket.
 */
export async function applyLaneTickets(teamOne: number[], teamTwo: number[]): Promise<LanePlan> {
  const all = [...teamOne, ...teamTwo];
  const tickets = await db
    .select({ id: laneTickets.id, playerId: laneTickets.playerId, lane: laneTickets.lane })
    .from(laneTickets)
    .where(and(inArray(laneTickets.playerId, all), isNull(laneTickets.usedMatchId)))
    .orderBy(asc(laneTickets.createdAt), asc(laneTickets.id));

  const teams = [[...teamOne], [...teamTwo]];
  const locked = [new Set<number>(), new Set<number>()];
  const ticketIds: number[] = [];

  for (const ticket of tickets) {
    const t = teams[0]!.includes(ticket.playerId) ? 0 : 1;
    const team = teams[t]!;
    if (locked[t]!.has(ticket.lane) || ticket.lane < 0 || ticket.lane >= team.length) continue;
    const from = team.indexOf(ticket.playerId);
    [team[from], team[ticket.lane]] = [team[ticket.lane]!, team[from]!];
    locked[t]!.add(ticket.lane);
    ticketIds.push(ticket.id);
  }

  return { teamOne: teams[0]!, teamTwo: teams[1]!, ticketIds };
}

export async function consumeLaneTickets(ticketIds: number[], matchId: number): Promise<void> {
  if (ticketIds.length === 0) return;
  await db
    .update(laneTickets)
    .set({ usedMatchId: matchId })
    .where(and(inArray(laneTickets.id, ticketIds), isNull(laneTickets.usedMatchId)));
}
