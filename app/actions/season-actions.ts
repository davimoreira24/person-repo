"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  matches,
  players,
  seasonStandings,
  seasons,
} from "@/lib/db/schema";
import { getPlayerCareerStatsMap } from "@/lib/queries/players";
import { getCurrentSeason } from "@/lib/queries/seasons";
import { runAction } from "@/lib/actions/run";
import { syncSeasonChampionRole } from "@/lib/discord/guild-sync";

const CONFIRM_PHRASE = "NOVA SEASON";

/**
 * Encerra a season atual: congela o ranking final em `season_standings`,
 * abre a próxima season e zera os PDLs. Partidas, prêmios e votos são mantidos.
 */
export async function resetSeasonAction(input: unknown) {
  return runAction("resetSeason", () => resetSeason(input));
}

async function resetSeason(input: unknown) {
  let phrase: string | undefined;
  let token: string | undefined;
  let seasonName: string | undefined;

  if (input instanceof FormData) {
    phrase = input.get("confirm")?.toString().trim();
    token = input.get("token")?.toString();
    seasonName = input.get("seasonName")?.toString().trim();
  } else if (
    input &&
    typeof input === "object" &&
    "confirm" in input &&
    typeof (input as { confirm: unknown }).confirm === "string"
  ) {
    phrase = (input as { confirm: string }).confirm.trim();
    const t = (input as { token?: unknown }).token;
    token = typeof t === "string" ? t : undefined;
    const n = (input as { seasonName?: unknown }).seasonName;
    seasonName = typeof n === "string" ? n.trim() : undefined;
  }

  if (!phrase || phrase !== CONFIRM_PHRASE) {
    throw new Error(`Digite exatamente: ${CONFIRM_PHRASE}`);
  }

  const secret = process.env.SEASON_RESET_SECRET;
  if (secret && token !== secret) {
    throw new Error("Token de reset inválido.");
  }

  const current = await getCurrentSeason();
  if (!current) {
    throw new Error(
      "Nenhuma season em andamento. Rode o supabase-seasons.sql no banco.",
    );
  }

  const [allPlayers, careerMap] = await Promise.all([
    db.select().from(players),
    getPlayerCareerStatsMap(current.id),
  ]);

  const standings = allPlayers
    .map((p) => {
      const stats = careerMap.get(p.id);
      return {
        playerId: p.id,
        name: p.name,
        score: p.score,
        wins: stats?.wins ?? 0,
        losses: stats?.losses ?? 0,
        mvpCount: stats?.mvpCount ?? 0,
        dudCount: stats?.dudCount ?? 0,
      };
    })
    .filter((s) => s.wins + s.losses > 0 || s.score !== 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "pt-BR"));

  const nextNumber = current.number + 1;

  await db.transaction(async (tx) => {
    if (standings.length > 0) {
      await tx.insert(seasonStandings).values(
        standings.map((s, index) => ({
          seasonId: current.id,
          playerId: s.playerId,
          position: index + 1,
          score: s.score,
          wins: s.wins,
          losses: s.losses,
          mvpCount: s.mvpCount,
          dudCount: s.dudCount,
        })),
      );
    }

    const now = new Date();
    await tx
      .update(seasons)
      .set({ endedAt: now })
      .where(eq(seasons.id, current.id));

    const [next] = await tx
      .insert(seasons)
      .values({
        number: nextNumber,
        name: seasonName || `Season ${nextNumber}`,
        startedAt: now,
      })
      .returning({ id: seasons.id });

    // Partidas ainda não encerradas vão pontuar na nova season.
    await tx
      .update(matches)
      .set({ seasonId: next.id })
      .where(and(eq(matches.seasonId, current.id), isNull(matches.winnerTeam)));

    await tx.execute(sql`
      INSERT INTO coin_transactions (player_id, amount, reason)
      SELECT id, -coins, 'season_reset' FROM players WHERE coins <> 0`);
    await tx.update(players).set({ score: 0, coins: 0 });
  });

  await syncSeasonChampionRole(standings[0]?.playerId ?? null);

  revalidatePath("/");
  revalidatePath("/players");
  revalidatePath("/ranking");
  revalidatePath("/historico");
  revalidatePath("/temporadas");
  revalidatePath("/analytics/campeoes");
  revalidatePath("/reiniciar-season");
}
