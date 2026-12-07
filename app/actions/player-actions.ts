"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { matchAwards, matchPlayers, matches, players } from "@/lib/db/schema";
import {
  fetchChampionCatalog,
  pickRandomChampionsForMatch,
} from "@/lib/lol/meraki-champions";
import { playerBucket, supabaseAdmin } from "@/lib/supabase/server";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  MATCH_GAME_CLASSIC,
  MATCH_GAME_DRAFT,
  MATCH_GAME_RANDOM_CHAMPIONS,
} from "@/lib/match-game-mode";
import { partitionTenPlayersByScore } from "@/lib/matchmaking/balance-teams";
import { assignTeamLaneOrderAvoidingRepeat } from "@/lib/matchmaking/improved-lanes";
import { shuffle } from "@/lib/matchmaking/shuffle-crypto";
import { getLastLaneIndexByPlayerId } from "@/lib/queries/last-lane";
import { getCurrentSeasonId } from "@/lib/queries/seasons";
import { consumeCaptainTickets } from "@/lib/coins/captain";
import {
  buildCardRevealPayload,
  pickRandomActiveGameCard,
  type CardRevealPayload,
} from "@/lib/queries/game-cards";
import { isRandomOnlyLobbyPeriod } from "@/lib/random-only-lobby-window";
import { applyMatchCompletionScores } from "@/lib/match/apply-match-scores";
import { notifyMatchTeamsToDiscord } from "@/lib/discord/teams-message";
import { applyLaneTickets, consumeLaneTickets } from "@/lib/coins/lane";
import { notifyMatchResultToDiscord } from "@/lib/discord/result-message";
import {
  fetchRiotPlayerSnapshot,
  parseRiotIdInput,
  type RiotPlayerSnapshot,
} from "@/lib/riot/client";
import { actionErrorMessage, runAction } from "@/lib/actions/run";

const createPlayerSchema = z.object({
  name: z.string().min(2, "O nome precisa de pelo menos 2 caracteres"),
  score: z.coerce.number().min(0).default(0),
  /** Riot ID completo: Nome#TAG */
  riotId: z.string().min(5, "Informe o Riot ID (Nome#TAG)"),
});

function riotSnapshotToColumns(snapshot: RiotPlayerSnapshot) {
  return {
    riotGameName: snapshot.gameName,
    riotTagLine: snapshot.tagLine,
    riotPuuid: snapshot.puuid,
    riotPlatform: snapshot.platform,
    riotRegion: snapshot.region,
    riotSoloTier: snapshot.soloTier,
    riotSoloRank: snapshot.soloRank,
    riotSoloLp: snapshot.soloLp,
    riotSoloWins: snapshot.soloWins,
    riotSoloLosses: snapshot.soloLosses,
    riotTopChampions: snapshot.topChampions,
    riotStatsSyncedAt: new Date(),
  };
}

const updateScoreSchema = z.object({
  playerId: z.number().int().positive(),
  score: z.number().min(0),
  revalidatePaths: z.array(z.string()).optional(),
});

const createMatchInputSchema = z.object({
  playerIds: z
    .array(z.number().int().positive())
    .length(10)
    .refine(
      (ids) => new Set(ids).size === 10,
      "Dez jogadores distintos são obrigatórios.",
    ),
  balanceTeams: z.boolean().optional(),
  improvedLanes: z.boolean().optional(),
  /** Sorteia uma cartinha de regra (tabela `game_cards`). */
  cartasAtivas: z.boolean().optional(),
  /** Regra: sorteia 1 campeão por rota (Meraki). */
  championsRandom: z.boolean().optional(),
});

const teamFiveSchema = z
  .array(z.number().int().positive())
  .length(5)
  .refine(
    (ids) => new Set(ids).size === 5,
    "Cinco jogadores distintos por time.",
  );

const createDraftMatchInputSchema = z.object({
  teamOneIds: teamFiveSchema,
  teamTwoIds: teamFiveSchema,
  captainOneId: z.number().int().positive(),
  captainTwoId: z.number().int().positive(),
  improvedLanes: z.boolean().optional(),
  cartasAtivas: z.boolean().optional(),
  championsRandom: z.boolean().optional(),
});

const completeMatchPlayerStatSchema = z.object({
  playerId: z.number().int().positive(),
  kills: z.number().int().min(0),
  deaths: z.number().int().min(0),
  assists: z.number().int().min(0),
  championKey: z.string().max(48).nullable().optional(),
  championName: z.string().max(80).nullable().optional(),
});

const completeMatchSchema = z.object({
  matchId: z.number().int().positive(),
  winnerTeam: z.union([z.literal(1), z.literal(2)]),
  mvpPlayerId: z.number().int().positive(),
  dudPlayerId: z.number().int().positive(),
  /** true quando veio de import .rofl */
  roflImported: z.boolean().optional(),
  gameLengthMs: z.number().int().positive().nullable().optional(),
  playerStats: z.array(completeMatchPlayerStatSchema).max(10).optional(),
});

const replayMatchInputSchema = z.object({
  matchId: z.number().int().positive(),
  /** Troca quem saiu por quem entrou; no draft, quem entra herda o time de quem saiu. */
  substitutions: z
    .array(
      z.object({
        outPlayerId: z.number().int().positive(),
        inPlayerId: z.number().int().positive(),
      }),
    )
    .max(10)
    .optional(),
  balanceTeams: z.boolean().optional(),
  improvedLanes: z.boolean().optional(),
  cartasAtivas: z.boolean().optional(),
  championsRandom: z.boolean().optional(),
});

type RiotActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function createPlayerAction(
  formData: FormData,
): Promise<RiotActionResult> {
  try {
    const parsed = createPlayerSchema.safeParse({
      name: formData.get("name"),
      score: formData.get("score") ?? "0",
      riotId: formData.get("riotId"),
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dados inválidos",
      };
    }

    let gameName: string;
    let tagLine: string;
    try {
      ({ gameName, tagLine } = parseRiotIdInput(parsed.data.riotId));
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Riot ID inválido. Use Nome#TAG.",
      };
    }

    const riotSnapshot = await fetchRiotPlayerSnapshot({ gameName, tagLine });

    const existing = await db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(eq(players.riotPuuid, riotSnapshot.puuid))
      .limit(1);

    if (existing[0]) {
      return {
        ok: false,
        error: `Essa conta Riot já está ligada ao jogador "${existing[0].name}".`,
      };
    }

    let photoUrl: string | null = null;
    const file = formData.get("photo");

    if (file && file instanceof File && file.size > 0) {
      const extension = file.name.split(".").pop() ?? "png";
      const filePath = `players/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabaseAdmin.storage
        .from(playerBucket)
        .upload(filePath, await file.arrayBuffer(), {
          upsert: true,
          contentType: file.type || "image/png",
        });

      if (error) {
        return {
          ok: false,
          error: `Erro ao enviar a foto do jogador: ${error.message ?? "desconhecido"}`,
        };
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from(playerBucket)
        .getPublicUrl(filePath);

      photoUrl = publicUrlData.publicUrl;
    }

    const [{ nextId }] = await db
      .select({ nextId: sql<number>`COALESCE(MAX(${players.id}), 0) + 1` })
      .from(players);

    await db.insert(players).values({
      id: nextId ?? 1,
      name: parsed.data.name,
      score: parsed.data.score,
      photoUrl,
      ...riotSnapshotToColumns(riotSnapshot),
    });

    revalidatePath("/players");
    revalidatePath("/ranking");
    revalidatePath(`/jogador/${nextId ?? 1}`);

    return { ok: true };
  } catch (err) {
    return { ok: false, error: actionErrorMessage(err, "createPlayer") };
  }
}

const linkRiotSchema = z.object({
  playerId: z.number().int().positive(),
  riotId: z.string().min(5, "Informe o Riot ID (Nome#TAG)"),
});

/** Liga / atualiza Riot ID de um jogador já cadastrado e sincroniza elo/mastery. */
export async function linkPlayerRiotIdAction(
  input: unknown,
): Promise<RiotActionResult> {
  try {
    const parsed = linkRiotSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Dados inválidos",
      };
    }

    let gameName: string;
    let tagLine: string;
    try {
      ({ gameName, tagLine } = parseRiotIdInput(parsed.data.riotId));
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : "Riot ID inválido. Use Nome#TAG.",
      };
    }

    const riotSnapshot = await fetchRiotPlayerSnapshot({ gameName, tagLine });

    const conflict = await db
      .select({ id: players.id, name: players.name })
      .from(players)
      .where(eq(players.riotPuuid, riotSnapshot.puuid))
      .limit(1);

    if (conflict[0] && conflict[0].id !== parsed.data.playerId) {
      return {
        ok: false,
        error: `Essa conta Riot já está ligada ao jogador "${conflict[0].name}".`,
      };
    }

    await db
      .update(players)
      .set(riotSnapshotToColumns(riotSnapshot))
      .where(eq(players.id, parsed.data.playerId));

    revalidatePath("/players");
    revalidatePath("/ranking");
    revalidatePath(`/jogador/${parsed.data.playerId}`);

    return { ok: true };
  } catch (err) {
    return { ok: false, error: actionErrorMessage(err, "linkPlayerRiotId") };
  }
}

/** Rebusca elo + top champs na Riot (jogador já com puuid ou Riot ID). */
export async function refreshPlayerRiotStatsAction(
  playerId: number,
): Promise<RiotActionResult> {
  try {
    const [row] = await db
      .select({
        id: players.id,
        riotGameName: players.riotGameName,
        riotTagLine: players.riotTagLine,
        riotPlatform: players.riotPlatform,
        riotRegion: players.riotRegion,
      })
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (!row) {
      return { ok: false, error: "Jogador não encontrado." };
    }
    if (!row.riotGameName || !row.riotTagLine) {
      return {
        ok: false,
        error: "Jogador ainda não tem Riot ID. Vincule Nome#TAG primeiro.",
      };
    }

    const riotSnapshot = await fetchRiotPlayerSnapshot({
      gameName: row.riotGameName,
      tagLine: row.riotTagLine,
      platform: row.riotPlatform ?? undefined,
      region: row.riotRegion ?? undefined,
    });

    await db
      .update(players)
      .set(riotSnapshotToColumns(riotSnapshot))
      .where(eq(players.id, playerId));

    revalidatePath("/players");
    revalidatePath("/ranking");
    revalidatePath(`/jogador/${playerId}`);

    return { ok: true };
  } catch (err) {
    return { ok: false, error: actionErrorMessage(err, "refreshPlayerRiotStats") };
  }
}

export async function updatePlayerScoreAction(input: unknown) {
  return runAction("updatePlayerScore", () => updatePlayerScore(input));
}

async function updatePlayerScore(input: unknown) {
  const parsed = updateScoreSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
  }

  await db
    .update(players)
    .set({ score: parsed.data.score })
    .where(eq(players.id, parsed.data.playerId));

  const paths = parsed.data.revalidatePaths ?? [];
  const unique = Array.from(new Set(["/players", "/ranking", ...paths]));
  unique.forEach((path) => {
    revalidatePath(path);
  });
}

async function buildShuffledTeams(
  playerIds: number[],
  balanceTeams: boolean,
  improvedLanes: boolean,
): Promise<{ teamOneShuffled: number[]; teamTwoShuffled: number[] }> {
  let teamOne: number[];
  let teamTwo: number[];

  if (!balanceTeams) {
    const shuffled = shuffle(playerIds);
    teamOne = shuffled.slice(0, 5);
    teamTwo = shuffled.slice(5, 10);
  } else {
    const scoreRows = await db
      .select({ id: players.id, score: players.score })
      .from(players)
      .where(inArray(players.id, playerIds));

    if (scoreRows.length !== 10) {
      throw new Error(
        "Não foi possível carregar as pontuações dos 10 jogadores.",
      );
    }

    const scoreMap = new Map(scoreRows.map((r) => [r.id, r.score]));
    const ordered = playerIds.map((id) => ({
      id,
      score: scoreMap.get(id) ?? 0,
    }));
    const split = partitionTenPlayersByScore(ordered);
    teamOne = split.team1;
    teamTwo = split.team2;
  }

  if (!improvedLanes) {
    return {
      teamOneShuffled: shuffle(teamOne),
      teamTwoShuffled: shuffle(teamTwo),
    };
  }

  const lastLanes = await getLastLaneIndexByPlayerId(playerIds);
  return {
    teamOneShuffled: assignTeamLaneOrderAvoidingRepeat(teamOne, lastLanes),
    teamTwoShuffled: assignTeamLaneOrderAvoidingRepeat(teamTwo, lastLanes),
  };
}

export async function createMatchAction(input: unknown) {
  return runAction("createMatch", () => createMatch(input));
}

async function createMatch(input: unknown) {
  const parsed = createMatchInputSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Seleção inválida");
  }

  const championsRandom = parsed.data.championsRandom === true;

  if (isRandomOnlyLobbyPeriod() && !championsRandom) {
    throw new Error(
      "Neste fim de semana (10–12 abr 2026) o clássico só roda com a regra 'Campeões aleatórios'. Ligue a regra em Condições ou use o modo Draft.",
    );
  }

  const balanceTeams = parsed.data.balanceTeams === true;
  const improvedLanes = parsed.data.improvedLanes === true;
  const cartasAtivas = parsed.data.cartasAtivas === true;
  const built = await buildShuffledTeams(
    parsed.data.playerIds,
    balanceTeams,
    improvedLanes,
  );
  const lanePlan = await applyLaneTickets(built.teamOneShuffled, built.teamTwoShuffled);
  const teamOneShuffled = lanePlan.teamOne;
  const teamTwoShuffled = lanePlan.teamTwo;

  let selectedGameCardId: number | null = null;
  let cardReveal: CardRevealPayload | null = null;
  if (cartasAtivas) {
    const picked = await pickRandomActiveGameCard();
    if (!picked) {
      throw new Error(
        "Cartas ativas ligadas, mas não há cartas no banco (ou todas inativas). Cadastre em game_cards (Supabase).",
      );
    }
    selectedGameCardId = picked.id;
    cardReveal = await buildCardRevealPayload(picked);
  }

  const [match] = await db
    .insert(matches)
    .values({
      seasonId: await getCurrentSeasonId(),
      gameMode: MATCH_GAME_CLASSIC,
      championsRandom,
      selectedGameCardId,
    })
    .returning({ id: matches.id });

  const orderedIds = [...teamOneShuffled, ...teamTwoShuffled];
  const championAssignments = championsRandom
    ? pickRandomChampionsForMatch(await fetchChampionCatalog())
    : null;

  const entries = orderedIds.map((playerId, index) => ({
    matchId: match.id,
    playerId,
    team: index < 5 ? 1 : 2,
    championKey: championAssignments ? championAssignments[index]!.key : null,
    championName: championAssignments ? championAssignments[index]!.name : null,
  }));

  await db.insert(matchPlayers).values(entries);
  await consumeLaneTickets(lanePlan.ticketIds, match.id);

  await notifyMatchTeamsToDiscord(match.id);

  revalidatePath(`/match/${match.id}`);
  if (championsRandom) {
    revalidatePath("/analytics/campeoes");
  }

  return {
    matchId: match.id,
    teamOne: teamOneShuffled,
    teamTwo: teamTwoShuffled,
    cardReveal,
  };
}

/** Compat: alias para callers antigos que ainda chamam `createRandomMatchAction`. */
export async function createRandomMatchAction(input: unknown) {
  const base = input && typeof input === "object" ? (input as object) : {};
  return runAction("createRandomMatch", () =>
    createMatch({ ...base, championsRandom: true }),
  );
}

/**
 * Cria uma partida no modo Draft: os times já vêm decididos pelos capitães.
 * As lanes são sorteadas dentro de cada time (com ou sem "Lanes melhoradas").
 * `championsRandom` continua opcional (regra independente).
 */
export async function createDraftMatchAction(input: unknown) {
  return runAction("createDraftMatch", () => createDraftMatch(input));
}

async function createDraftMatch(input: unknown) {
  const parsed = createDraftMatchInputSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Draft inválido");
  }

  const { teamOneIds, teamTwoIds, captainOneId, captainTwoId } = parsed.data;

  const allIds = [...teamOneIds, ...teamTwoIds];
  if (new Set(allIds).size !== 10) {
    throw new Error(
      "Os 10 jogadores precisam ser distintos entre os dois times.",
    );
  }
  if (!teamOneIds.includes(captainOneId)) {
    throw new Error("Capitão 1 precisa estar no time 1.");
  }
  if (!teamTwoIds.includes(captainTwoId)) {
    throw new Error("Capitão 2 precisa estar no time 2.");
  }

  const created = await insertFixedTeamsMatch({
    teamOneIds,
    teamTwoIds,
    improvedLanes: parsed.data.improvedLanes === true,
    cartasAtivas: parsed.data.cartasAtivas === true,
    championsRandom: parsed.data.championsRandom === true,
    captainIds: [captainOneId, captainTwoId],
  });

  return { ...created, captainOneId, captainTwoId };
}

const createFixedTeamsInputSchema = z.object({
  teamOneIds: teamFiveSchema,
  teamTwoIds: teamFiveSchema,
  improvedLanes: z.boolean().optional(),
  cartasAtivas: z.boolean().optional(),
  championsRandom: z.boolean().optional(),
});

/** Times já definidos (ex.: lados da sala do LoL); só as lanes são sorteadas. */
export async function createFixedTeamsMatchAction(input: unknown) {
  return runAction("createFixedTeamsMatch", async () => {
    const parsed = createFixedTeamsInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Times inválidos");
    }
    const { teamOneIds, teamTwoIds } = parsed.data;
    if (new Set([...teamOneIds, ...teamTwoIds]).size !== 10) {
      throw new Error("Os 10 jogadores precisam ser distintos entre os dois times.");
    }
    return insertFixedTeamsMatch({
      teamOneIds,
      teamTwoIds,
      improvedLanes: parsed.data.improvedLanes === true,
      cartasAtivas: parsed.data.cartasAtivas === true,
      championsRandom: parsed.data.championsRandom === true,
      captainIds: [],
    });
  });
}

async function insertFixedTeamsMatch({
  teamOneIds,
  teamTwoIds,
  improvedLanes,
  cartasAtivas,
  championsRandom,
  captainIds,
}: {
  teamOneIds: number[];
  teamTwoIds: number[];
  improvedLanes: boolean;
  cartasAtivas: boolean;
  championsRandom: boolean;
  captainIds: number[];
}) {
  const allIds = [...teamOneIds, ...teamTwoIds];
  let teamOneOrdered: number[];
  let teamTwoOrdered: number[];

  if (improvedLanes) {
    const lastLanes = await getLastLaneIndexByPlayerId(allIds);
    teamOneOrdered = assignTeamLaneOrderAvoidingRepeat(teamOneIds, lastLanes);
    teamTwoOrdered = assignTeamLaneOrderAvoidingRepeat(teamTwoIds, lastLanes);
  } else {
    teamOneOrdered = shuffle([...teamOneIds]);
    teamTwoOrdered = shuffle([...teamTwoIds]);
  }
  const lanePlan = await applyLaneTickets(teamOneOrdered, teamTwoOrdered);
  teamOneOrdered = lanePlan.teamOne;
  teamTwoOrdered = lanePlan.teamTwo;

  let selectedGameCardId: number | null = null;
  let cardReveal: CardRevealPayload | null = null;
  if (cartasAtivas) {
    const picked = await pickRandomActiveGameCard();
    if (!picked) {
      throw new Error(
        "Cartas ativas ligadas, mas não há cartas no banco (ou todas inativas). Cadastre em game_cards (Supabase).",
      );
    }
    selectedGameCardId = picked.id;
    cardReveal = await buildCardRevealPayload(picked);
  }

  const [match] = await db
    .insert(matches)
    .values({
      seasonId: await getCurrentSeasonId(),
      gameMode: MATCH_GAME_DRAFT,
      championsRandom,
      selectedGameCardId,
    })
    .returning({ id: matches.id });

  const orderedIds = [...teamOneOrdered, ...teamTwoOrdered];
  const championAssignments = championsRandom
    ? pickRandomChampionsForMatch(await fetchChampionCatalog())
    : null;

  const entries = orderedIds.map((playerId, index) => ({
    matchId: match.id,
    playerId,
    team: index < 5 ? 1 : 2,
    championKey: championAssignments ? championAssignments[index]!.key : null,
    championName: championAssignments ? championAssignments[index]!.name : null,
  }));

  await db.transaction(async (tx) => {
    await tx.insert(matchPlayers).values(entries);
    if (captainIds.length > 0) {
      await consumeCaptainTickets(tx, match.id, captainIds);
    }
  });
  await consumeLaneTickets(lanePlan.ticketIds, match.id);

  await notifyMatchTeamsToDiscord(match.id);

  revalidatePath(`/match/${match.id}`);
  revalidatePath("/players");
  if (championsRandom) {
    revalidatePath("/analytics/campeoes");
  }

  return {
    matchId: match.id,
    teamOne: teamOneOrdered,
    teamTwo: teamTwoOrdered,
    cardReveal,
  };
}

export async function completeMatchAction(input: unknown) {
  return runAction("completeMatch", () => completeMatch(input));
}

async function completeMatch(input: unknown) {
  const parsed = completeMatchSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
  }

  const {
    matchId,
    winnerTeam,
    mvpPlayerId,
    dudPlayerId,
    roflImported,
    gameLengthMs,
    playerStats,
  } = parsed.data;

  if (mvpPlayerId === dudPlayerId) {
    throw new Error("O MVP e o pior jogador não podem ser a mesma pessoa.");
  }

  if (playerStats && playerStats.length > 0) {
    const ids = new Set(playerStats.map((s) => s.playerId));
    if (ids.size !== playerStats.length) {
      throw new Error("Stats do replay têm jogadores duplicados.");
    }
  }

  const matchRecord = await db
    .select({
      id: matches.id,
      winnerTeam: matches.winnerTeam,
    })
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (matchRecord.length === 0) {
    throw new Error("Partida não encontrada.");
  }

  if (matchRecord[0]?.winnerTeam) {
    throw new Error("Esta partida já foi encerrada.");
  }

  const matchPlayersRows = await db
    .select({
      playerId: matchPlayers.playerId,
      team: matchPlayers.team,
      bravura: matchPlayers.bravura,
      challengeActive: matchPlayers.challengeActive,
    })
    .from(matchPlayers)
    .where(eq(matchPlayers.matchId, matchId));

  if (matchPlayersRows.length !== 10) {
    throw new Error("Partida inválida: jogadores insuficientes.");
  }

  const winners = matchPlayersRows
    .filter((row) => row.team === winnerTeam)
    .map((row) => row.playerId);

  if (winners.length !== 5) {
    throw new Error("Time vencedor precisa ter 5 jogadores.");
  }

  if (!winners.includes(mvpPlayerId)) {
    throw new Error("MVP precisa pertencer ao time vencedor.");
  }

  const loserTeam = winnerTeam === 1 ? 2 : 1;
  const losers = matchPlayersRows
    .filter((row) => row.team === loserTeam)
    .map((row) => row.playerId);

  if (losers.length !== 5) {
    throw new Error("Time perdedor precisa ter 5 jogadores.");
  }

  if (!losers.includes(dudPlayerId)) {
    throw new Error("O pior jogador precisa ser do time perdedor.");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(matches)
      .set({
        winnerTeam,
        completedAt: new Date(),
        ...(roflImported
          ? {
              roflImportedAt: new Date(),
              gameLengthMs: gameLengthMs ?? null,
            }
          : {}),
      })
      .where(eq(matches.id, matchId));

    if (playerStats && playerStats.length > 0) {
      const rosterIds = new Set(matchPlayersRows.map((r) => r.playerId));
      for (const stat of playerStats) {
        if (!rosterIds.has(stat.playerId)) {
          throw new Error(
            `Stats do replay referem jogador fora da partida (#${stat.playerId}).`,
          );
        }
        await tx
          .update(matchPlayers)
          .set({
            kills: stat.kills,
            deaths: stat.deaths,
            assists: stat.assists,
            ...(stat.championKey != null
              ? { championKey: stat.championKey }
              : {}),
            ...(stat.championName != null
              ? { championName: stat.championName }
              : {}),
          })
          .where(
            and(
              eq(matchPlayers.matchId, matchId),
              eq(matchPlayers.playerId, stat.playerId),
            ),
          );
      }
    }

    await tx.delete(matchAwards).where(eq(matchAwards.matchId, matchId));
    await tx.insert(matchAwards).values([
      { matchId, playerId: mvpPlayerId, awardType: "mvp" },
      { matchId, playerId: dudPlayerId, awardType: "dud" },
    ]);

    await applyMatchCompletionScores(tx, {
      matchId,
      winnerTeam,
      mvpPlayerId,
      dudPlayerId,
      rows: matchPlayersRows.map((row) => ({
        playerId: row.playerId,
        team: row.team,
        bravura: row.bravura === true,
        challengeActive: row.challengeActive === true,
      })),
    });
  });

  await notifyMatchResultToDiscord(matchId);

  revalidatePath("/players");
  revalidatePath(`/match/${matchId}`);
  revalidatePath("/ranking");
  revalidatePath("/historico");
  revalidatePath("/analytics/campeoes");

  const ranking = await db
    .select({
      id: players.id,
      name: players.name,
      score: players.score,
      photoUrl: players.photoUrl,
    })
    .from(players)
    .orderBy(desc(players.score), asc(players.name));

  return {
    ranking,
    winnerTeam,
    winnerPlayerIds: winners,
    loserPlayerIds: losers,
    mvpPlayerId,
    dudPlayerId,
  };
}

async function applySubstitutions(
  rows: { playerId: number; team: number }[],
  substitutions: { outPlayerId: number; inPlayerId: number }[],
) {
  const inMatch = new Set(rows.map((r) => r.playerId));
  const outs = new Set(substitutions.map((s) => s.outPlayerId));
  const ins = new Set(substitutions.map((s) => s.inPlayerId));

  if (outs.size !== substitutions.length || ins.size !== substitutions.length) {
    throw new Error("Cada jogador só pode aparecer em uma troca.");
  }
  if (substitutions.some((s) => !inMatch.has(s.outPlayerId))) {
    throw new Error("Quem sai precisa estar na partida anterior.");
  }
  if (substitutions.some((s) => inMatch.has(s.inPlayerId))) {
    throw new Error("Quem entra já está na partida.");
  }

  const found = await db
    .select({ id: players.id })
    .from(players)
    .where(inArray(players.id, [...ins]));
  if (found.length !== ins.size) {
    throw new Error("Algum jogador que entra não existe mais.");
  }

  const replacement = new Map(substitutions.map((s) => [s.outPlayerId, s.inPlayerId]));
  return rows.map((r) => ({ ...r, playerId: replacement.get(r.playerId) ?? r.playerId }));
}

export async function replayMatchAction(input: unknown) {
  return runAction("replayMatch", () => replayMatch(input));
}

async function replayMatch(input: unknown) {
  const parsed = replayMatchInputSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ?? "Dados inválidos para re-jogar.",
    );
  }

  const { matchId } = parsed.data;
  const balanceTeams = parsed.data.balanceTeams === true;
  const improvedLanes = parsed.data.improvedLanes === true;
  const cartasAtivas = parsed.data.cartasAtivas === true;

  const existingRows = await db
    .select({ id: matches.id, gameMode: matches.gameMode })
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (existingRows.length === 0) {
    throw new Error("Partida não encontrada para re-jogar.");
  }

  const championsRandom = parsed.data.championsRandom === true;
  const sourceGameMode = existingRows[0]!.gameMode;
  const isDraftSource = sourceGameMode === MATCH_GAME_DRAFT;

  let playerRows = await db
    .select({ playerId: matchPlayers.playerId, team: matchPlayers.team })
    .from(matchPlayers)
    .where(eq(matchPlayers.matchId, matchId))
    .orderBy(asc(matchPlayers.id));

  if (playerRows.length !== 10) {
    throw new Error("Partida anterior não possui 10 jogadores cadastrados.");
  }

  const substitutions = parsed.data.substitutions ?? [];
  if (substitutions.length > 0) {
    playerRows = await applySubstitutions(playerRows, substitutions);
  }

  const playerIds = playerRows.map((row) => row.playerId);

  let teamOneOrdered: number[];
  let teamTwoOrdered: number[];

  if (isDraftSource) {
    const team1Ids = playerRows
      .filter((r) => r.team === 1)
      .map((r) => r.playerId);
    const team2Ids = playerRows
      .filter((r) => r.team === 2)
      .map((r) => r.playerId);
    if (team1Ids.length !== 5 || team2Ids.length !== 5) {
      throw new Error("Partida draft anterior está com times inconsistentes.");
    }
    if (improvedLanes) {
      const lastLanes = await getLastLaneIndexByPlayerId(playerIds);
      teamOneOrdered = assignTeamLaneOrderAvoidingRepeat(team1Ids, lastLanes);
      teamTwoOrdered = assignTeamLaneOrderAvoidingRepeat(team2Ids, lastLanes);
    } else {
      teamOneOrdered = shuffle([...team1Ids]);
      teamTwoOrdered = shuffle([...team2Ids]);
    }
  } else {
    if (isRandomOnlyLobbyPeriod() && !championsRandom) {
      throw new Error(
        "Neste fim de semana o clássico só roda com 'Campeões aleatórios'. Ligue a regra em Condições.",
      );
    }
    const built = await buildShuffledTeams(
      playerIds,
      balanceTeams,
      improvedLanes,
    );
    teamOneOrdered = built.teamOneShuffled;
    teamTwoOrdered = built.teamTwoShuffled;
  }
  const lanePlan = await applyLaneTickets(teamOneOrdered, teamTwoOrdered);
  teamOneOrdered = lanePlan.teamOne;
  teamTwoOrdered = lanePlan.teamTwo;

  let selectedGameCardId: number | null = null;
  let cardReveal: CardRevealPayload | null = null;
  if (cartasAtivas) {
    const picked = await pickRandomActiveGameCard();
    if (!picked) {
      throw new Error(
        "Cartas ativas ligadas, mas não há cartas no banco (ou todas inativas). Cadastre em game_cards (Supabase).",
      );
    }
    selectedGameCardId = picked.id;
    cardReveal = await buildCardRevealPayload(picked);
  }

  const [newMatch] = await db
    .insert(matches)
    .values({
      seasonId: await getCurrentSeasonId(),
      gameMode: isDraftSource ? MATCH_GAME_DRAFT : MATCH_GAME_CLASSIC,
      championsRandom,
      selectedGameCardId,
    })
    .returning({ id: matches.id });

  const orderedIds = [...teamOneOrdered, ...teamTwoOrdered];
  const championAssignments = championsRandom
    ? pickRandomChampionsForMatch(await fetchChampionCatalog())
    : null;

  const entries = orderedIds.map((playerId, index) => ({
    matchId: newMatch.id,
    playerId,
    team: index < 5 ? 1 : 2,
    championKey: championAssignments ? championAssignments[index]!.key : null,
    championName: championAssignments ? championAssignments[index]!.name : null,
  }));

  await db.insert(matchPlayers).values(entries);
  await consumeLaneTickets(lanePlan.ticketIds, newMatch.id);

  await notifyMatchTeamsToDiscord(newMatch.id);

  revalidatePath(`/match/${newMatch.id}`);
  revalidatePath("/players");
  if (championsRandom) {
    revalidatePath("/analytics/campeoes");
  }

  return { matchId: newMatch.id, cardReveal };
}
