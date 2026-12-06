import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { matchGameReports, matchPlayers, matches, players } from "@/lib/db/schema";
import {
  eogPlayerRiotId,
  eogPlayers,
  eogStatsBlockSchema,
  eogToParsedRofl,
} from "@/lib/desktop/eog-to-rofl";
import {
  DesktopApiError,
  desktopErrorResponse,
  ensureLolAccount,
  requireDesktopIdentity,
} from "@/lib/desktop/server";
import { getChampionIdMap } from "@/lib/riot/ddragon";

export const dynamic = "force-dynamic";

const MIN_ROSTER_MATCHES = 8;
/** Piso quando pouca gente do elenco tem Riot ID cadastrado; o resto é pareado no diálogo. */
const MIN_KNOWN_MATCHES = 3;

const bodySchema = z.object({
  lol: z.object({
    puuid: z.string().min(8).max(128),
    gameName: z.string().max(80).optional(),
    tagLine: z.string().max(16).optional(),
  }),
  eog: eogStatsBlockSchema,
});

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

export async function POST(req: Request) {
  try {
    const identity = await requireDesktopIdentity(req);
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new DesktopApiError(400, "Relatório de fim de jogo inválido.");
    }
    const { lol, eog } = parsed.data;

    await ensureLolAccount(identity.playerId, lol);

    const eogList = eogPlayers(eog);
    if (eogList.length !== 10) {
      throw new DesktopApiError(422, `A partida tinha ${eogList.length} jogadores; o Person só conta 5x5.`);
    }
    if (eogList.some((p) => p.puuid) && !eogList.some((p) => p.puuid === lol.puuid)) {
      throw new DesktopApiError(422, "Você não aparece nessa partida.");
    }

    const [open] = await db
      .select({ matchId: matches.id })
      .from(matchPlayers)
      .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
      .where(and(eq(matchPlayers.playerId, identity.playerId), isNull(matches.winnerTeam)))
      .orderBy(desc(matches.id))
      .limit(1);
    if (!open) {
      throw new DesktopApiError(404, "Você não está em nenhuma partida aberta do Person.");
    }

    const roster = await db
      .select({ name: players.name, riotGameName: players.riotGameName })
      .from(matchPlayers)
      .innerJoin(players, eq(matchPlayers.playerId, players.id))
      .where(eq(matchPlayers.matchId, open.matchId));

    const rosterNames = new Set(roster.map((r) => norm(r.riotGameName)).filter(Boolean));
    const matched = eogList.filter((p) => rosterNames.has(norm(eogPlayerRiotId(p).gameName)));
    const required = Math.max(
      MIN_KNOWN_MATCHES,
      Math.min(MIN_ROSTER_MATCHES, rosterNames.size),
    );
    if (matched.length < required) {
      throw new DesktopApiError(
        422,
        `Só ${matched.length} jogadores dessa partida batem com a partida #${open.matchId} ` +
          `(precisa de ${required}). Confira se é a partida certa e se o pessoal tem o Riot ID cadastrado no Person.`,
      );
    }

    const champions = await getChampionIdMap().catch(() => new Map());
    const payload = eogToParsedRofl(eog, (id) => champions.get(id) ?? null);
    const lcuGameId = String(eog.gameId);

    await db
      .insert(matchGameReports)
      .values({
        matchId: open.matchId,
        reporterPlayerId: identity.playerId,
        lcuGameId,
        payload,
      })
      .onConflictDoUpdate({
        target: [matchGameReports.matchId, matchGameReports.reporterPlayerId],
        set: { lcuGameId, payload, createdAt: new Date() },
      });

    const reports = await db
      .select({ id: matchGameReports.id })
      .from(matchGameReports)
      .where(eq(matchGameReports.matchId, open.matchId));

    return NextResponse.json({
      ok: true,
      matchId: open.matchId,
      matchedPlayers: matched.length,
      reports: reports.length,
    });
  } catch (error) {
    return desktopErrorResponse(error);
  }
}
