import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { matchPlayers, matches, players } from "@/lib/db/schema";
import {
  findRoleId,
  findVoiceChannelId,
  getBotConfig,
  moveMembersToVoice,
  setMemberRole,
} from "@/lib/discord/bot";

export async function getLatestOpenMatchId(): Promise<number | null> {
  const [row] = await db
    .select({ id: matches.id })
    .from(matches)
    .where(isNull(matches.winnerTeam))
    .orderBy(desc(matches.createdAt))
    .limit(1);
  return row?.id ?? null;
}

async function linkedMatchPlayers(matchId: number) {
  return db
    .select({ discordUserId: players.discordUserId, team: matchPlayers.team })
    .from(matchPlayers)
    .innerJoin(players, eq(matchPlayers.playerId, players.id))
    .where(and(eq(matchPlayers.matchId, matchId), isNotNull(players.discordUserId)));
}

export type VoiceMoveResult = { moved: number; linked: number };

/** Manda cada jogador vinculado pro canal de voz do seu time. Lança se o bot não estiver configurado. */
export async function moveMatchPlayersToTeamVoice(matchId: number): Promise<VoiceMoveResult> {
  const config = getBotConfig();
  if (!config) throw new Error("Bot do Discord não configurado.");

  const [rows, team1, team2] = await Promise.all([
    linkedMatchPlayers(matchId),
    findVoiceChannelId(config, "team1"),
    findVoiceChannelId(config, "team2"),
  ]);
  if (!team1 || !team2) {
    throw new Error("Canais de voz dos times não encontrados. Rode o setup do Discord.");
  }

  const moved = await moveMembersToVoice(
    config,
    rows.map((r) => ({
      discordUserId: r.discordUserId!,
      channelId: r.team === 1 ? team1 : team2,
    })),
  );
  return { moved, linked: rows.length };
}

/** Junta todo mundo da partida de volta no Lobby. */
export async function gatherMatchPlayersInLobby(matchId: number): Promise<VoiceMoveResult> {
  const config = getBotConfig();
  if (!config) throw new Error("Bot do Discord não configurado.");

  const [rows, lobby] = await Promise.all([
    linkedMatchPlayers(matchId),
    findVoiceChannelId(config, "lobby"),
  ]);
  if (!lobby) throw new Error("Canal Lobby não encontrado. Rode o setup do Discord.");

  const moved = await moveMembersToVoice(
    config,
    rows.map((r) => ({ discordUserId: r.discordUserId!, channelId: lobby })),
  );
  return { moved, linked: rows.length };
}

/** Best-effort, pra rodar logo depois de criar a partida. Só age com DISCORD_AUTO_MOVE=true. */
export async function autoMoveMatchPlayersToTeamVoice(matchId: number): Promise<void> {
  if (process.env.DISCORD_AUTO_MOVE?.trim() !== "true" || !getBotConfig()) return;
  try {
    await moveMatchPlayersToTeamVoice(matchId);
  } catch (error) {
    console.error(`[discord-bot] mover partida #${matchId}:`, error);
  }
}

/** Passa o cargo de campeão pro novo campeão e tira dos demais vinculados. Nunca lança. */
export async function syncSeasonChampionRole(championPlayerId: number | null): Promise<void> {
  const config = getBotConfig();
  if (!config) return;
  try {
    const roleId = await findRoleId(config, "champion");
    if (!roleId) return;
    const linked = await db
      .select({ id: players.id, discordUserId: players.discordUserId })
      .from(players)
      .where(isNotNull(players.discordUserId));
    for (const p of linked) {
      await setMemberRole(config, p.discordUserId!, roleId, p.id === championPlayerId);
    }
  } catch (error) {
    console.error("[discord-bot] cargo de campeão:", error);
  }
}
