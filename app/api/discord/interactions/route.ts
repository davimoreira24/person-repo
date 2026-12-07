import { createPublicKey, verify } from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { playerWallets, players } from "@/lib/db/schema";
import { findRoleId, getBotConfig, setMemberRole } from "@/lib/discord/bot";
import {
  gatherMatchPlayersInLobby,
  getLatestOpenMatchId,
  moveMatchPlayersToTeamVoice,
} from "@/lib/discord/guild-sync";
import { DISCORD_COLORS } from "@/lib/discord/webhook";
import { getSiteUrl } from "@/lib/site-url";
import { getPlayerCareerStatsMap } from "@/lib/queries/players";

export const dynamic = "force-dynamic";

const PING = 1;
const APPLICATION_COMMAND = 2;
const AUTOCOMPLETE = 4;

const PONG = 1;
const CHANNEL_MESSAGE = 4;
const AUTOCOMPLETE_RESULT = 8;

const EPHEMERAL = 1 << 6;
const MANAGE_ROLES = BigInt(1) << BigInt(28);
const MOVE_MEMBERS = BigInt(1) << BigInt(24);
const ADMINISTRATOR = BigInt(1) << BigInt(3);

type CommandOption = { name: string; value?: string | number; focused?: boolean };

type Interaction = {
  type: number;
  guild_id?: string;
  member?: { user: { id: string }; permissions: string };
  user?: { id: string };
  data?: { name: string; options?: CommandOption[] };
};

function verifySignature(body: string, signature: string, timestamp: string): boolean {
  const publicKeyHex = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (!publicKeyHex || !signature || !timestamp) return false;
  try {
    const key = createPublicKey({
      key: {
        kty: "OKP",
        crv: "Ed25519",
        x: Buffer.from(publicKeyHex, "hex").toString("base64url"),
      },
      format: "jwk",
    });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

function reply(content: string, ephemeral = true) {
  return NextResponse.json({
    type: CHANNEL_MESSAGE,
    data: { content, flags: ephemeral ? EPHEMERAL : 0, allowed_mentions: { parse: [] } },
  });
}

function option(interaction: Interaction, name: string) {
  return interaction.data?.options?.find((o) => o.name === name)?.value;
}

function hasPermission(interaction: Interaction, permission: bigint): boolean {
  const raw = interaction.member?.permissions;
  if (!raw) return false;
  const perms = BigInt(raw);
  return (perms & ADMINISTRATOR) !== BigInt(0) || (perms & permission) !== BigInt(0);
}

async function findPlayerByDiscordId(discordUserId: string) {
  const [player] = await db
    .select({ id: players.id, name: players.name })
    .from(players)
    .where(eq(players.discordUserId, discordUserId))
    .limit(1);
  return player ?? null;
}

async function handleCarteira(userId: string) {
  const player = await findPlayerByDiscordId(userId);
  if (!player) {
    return reply("Você ainda não está vinculado a um jogador. Pede pra um organizador usar `/vincular`.");
  }
  await db.insert(playerWallets).values({ playerId: player.id }).onConflictDoNothing();
  const [wallet] = await db
    .select({ token: playerWallets.token })
    .from(playerWallets)
    .where(eq(playerWallets.playerId, player.id))
    .limit(1);
  return reply(
    `💰 Carteira de **${player.name}**: ${getSiteUrl()}/carteira/${wallet!.token}\nEsse link é só seu, não mande pra ninguém.`,
  );
}

async function handleVincular(interaction: Interaction) {
  if (!hasPermission(interaction, MANAGE_ROLES)) {
    return reply("Só organizadores podem vincular jogadores.");
  }
  const targetUserId = String(option(interaction, "usuario") ?? "");
  const playerId = Number(option(interaction, "jogador"));
  if (!targetUserId || !Number.isInteger(playerId)) {
    return reply("Escolha o usuário e o jogador da lista.");
  }

  const [player] = await db
    .select({ id: players.id, name: players.name })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  if (!player) return reply("Jogador não encontrado. Escolha um da lista.");

  await db.transaction(async (tx) => {
    await tx
      .update(players)
      .set({ discordUserId: null })
      .where(and(eq(players.discordUserId, targetUserId), ne(players.id, player.id)));
    await tx.update(players).set({ discordUserId: targetUserId }).where(eq(players.id, player.id));
  });

  const config = getBotConfig();
  if (config) {
    try {
      const roleId = await findRoleId(config, "person");
      if (roleId) await setMemberRole(config, targetUserId, roleId, true);
    } catch (error) {
      console.error("[discord-bot] cargo Person:", error);
    }
  }

  return reply(
    `✅ <@${targetUserId}> agora é **${player.name}**. Ele já pode usar \`/carteira\` pra pegar o link da carteira.`,
  );
}

async function handleRanking() {
  const [all, careerMap] = await Promise.all([
    db
      .select({ id: players.id, name: players.name, score: players.score })
      .from(players)
      .orderBy(desc(players.score), asc(players.name)),
    getPlayerCareerStatsMap(),
  ]);
  const top = all
    .filter((p) => {
      const stats = careerMap.get(p.id);
      return stats ? stats.wins + stats.losses > 0 : false;
    })
    .slice(0, 10);
  const medals = ["🥇", "🥈", "🥉"];
  const lines = top.map(
    (p, i) => `${medals[i] ?? `\`${String(i + 1).padStart(2)}\``} **${p.name}** · ${p.score} PDL`,
  );
  return NextResponse.json({
    type: CHANNEL_MESSAGE,
    data: {
      embeds: [
        {
          title: "🏆 Ranking da season",
          description: lines.join("\n") || "Ninguém jogou nesta season ainda.",
          url: `${getSiteUrl()}/ranking`,
          color: DISCORD_COLORS.yellow,
        },
      ],
    },
  });
}

async function handleVoiceMove(interaction: Interaction, mode: "teams" | "lobby") {
  if (!hasPermission(interaction, MOVE_MEMBERS)) {
    return reply("Só organizadores podem mover a galera.");
  }
  const requested = option(interaction, "partida");
  const matchId = requested ? Number(requested) : await getLatestOpenMatchId();
  if (!matchId) return reply("Não tem partida em aberto. Informe o número com `partida:`.");

  const result =
    mode === "teams"
      ? await moveMatchPlayersToTeamVoice(matchId)
      : await gatherMatchPlayersInLobby(matchId);
  if (result.linked === 0) {
    return reply(`Ninguém da partida #${matchId} está vinculado ao Discord. Use \`/vincular\`.`);
  }
  const where = mode === "teams" ? "pros canais dos times" : "pro Lobby";
  return reply(
    `🔀 Partida #${matchId}: movi ${result.moved} de ${result.linked} jogadores vinculados ${where}. Quem não estava em call ficou de fora.`,
    false,
  );
}

async function handleAutocomplete(interaction: Interaction) {
  const typed = String(interaction.data?.options?.find((o) => o.focused)?.value ?? "").trim();
  const rows = await db
    .select({ id: players.id, name: players.name })
    .from(players)
    .where(typed ? ilike(players.name, `%${typed.replace(/[%_]/g, "")}%`) : sql`true`)
    .orderBy(asc(players.name))
    .limit(25);
  return NextResponse.json({
    type: AUTOCOMPLETE_RESULT,
    data: { choices: rows.map((r) => ({ name: r.name, value: String(r.id) })) },
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  const valid = verifySignature(
    body,
    req.headers.get("x-signature-ed25519") ?? "",
    req.headers.get("x-signature-timestamp") ?? "",
  );
  if (!valid) return new NextResponse("assinatura inválida", { status: 401 });

  const interaction = JSON.parse(body) as Interaction;
  if (interaction.type === PING) return NextResponse.json({ type: PONG });

  try {
    if (interaction.type === AUTOCOMPLETE) return await handleAutocomplete(interaction);
    if (interaction.type !== APPLICATION_COMMAND) return reply("Interação não suportada.");

    const userId = interaction.member?.user.id ?? interaction.user?.id;
    if (!userId) return reply("Use os comandos dentro do servidor.");

    switch (interaction.data?.name) {
      case "carteira":
        return await handleCarteira(userId);
      case "vincular":
        return await handleVincular(interaction);
      case "ranking":
        return await handleRanking();
      case "mover":
        return await handleVoiceMove(interaction, "teams");
      case "juntar":
        return await handleVoiceMove(interaction, "lobby");
      default:
        return reply("Comando desconhecido.");
    }
  } catch (error) {
    console.error("[discord-bot] interação falhou:", error);
    const message = error instanceof Error && error.constructor === Error ? error.message : null;
    return reply(message ? `Deu ruim: ${message}` : "Deu ruim aqui do meu lado. Tenta de novo.");
  }
}
