import layout from "@/lib/discord/guild-layout.json";

const API = "https://discord.com/api/v10";

export type DiscordBotConfig = { token: string; guildId: string };

export function getBotConfig(): DiscordBotConfig | null {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  return token && guildId ? { token, guildId } : null;
}

export class DiscordApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | undefined,
    message: string,
  ) {
    super(message);
  }
}

export async function discordApi<T = unknown>(
  config: DiscordBotConfig,
  method: string,
  path: string,
  body?: unknown,
  retried = false,
): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bot ${config.token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  if (res.status === 429 && !retried) {
    const data = (await res.json().catch(() => ({}))) as { retry_after?: number };
    await new Promise((r) => setTimeout(r, Math.min(5, data.retry_after ?? 1) * 1000));
    return discordApi(config, method, path, body, true);
  }
  if (res.status === 204) return undefined as T;

  const data = (await res.json().catch(() => null)) as
    | (T & { code?: number; message?: string })
    | null;
  if (!res.ok) {
    throw new DiscordApiError(
      res.status,
      data?.code,
      `Discord ${method} ${path} → ${res.status}: ${data?.message ?? "erro"}`,
    );
  }
  return data as T;
}

type GuildChannel = { id: string; name: string; type: number };
type GuildRole = { id: string; name: string };

const VOICE_CHANNEL = 2;

function layoutChannelName(key: string): string {
  for (const category of layout.categories) {
    const channel = category.channels.find((c) => c.key === key);
    if (channel) return channel.name;
  }
  throw new Error(`Canal "${key}" não existe no guild-layout.json`);
}

function layoutRoleName(key: string): string {
  const role = layout.roles.find((r) => r.key === key);
  if (!role) throw new Error(`Cargo "${key}" não existe no guild-layout.json`);
  return role.name;
}

export async function findVoiceChannelId(
  config: DiscordBotConfig,
  key: "lobby" | "team1" | "team2",
): Promise<string | null> {
  const channels = await discordApi<GuildChannel[]>(
    config,
    "GET",
    `/guilds/${config.guildId}/channels`,
  );
  const name = layoutChannelName(key);
  return channels.find((c) => c.type === VOICE_CHANNEL && c.name === name)?.id ?? null;
}

export async function findRoleId(
  config: DiscordBotConfig,
  key: string,
): Promise<string | null> {
  const roles = await discordApi<GuildRole[]>(config, "GET", `/guilds/${config.guildId}/roles`);
  const name = layoutRoleName(key);
  return roles.find((r) => r.name === name)?.id ?? null;
}

/** Discord recusa mover quem não está em nenhum canal de voz (código 40032). */
const TARGET_NOT_IN_VOICE = 40032;

/** Move cada usuário pro canal; quem não está em call é ignorado. Devolve quantos foram movidos. */
export async function moveMembersToVoice(
  config: DiscordBotConfig,
  moves: Array<{ discordUserId: string; channelId: string }>,
): Promise<number> {
  const results = await Promise.allSettled(
    moves.map((m) =>
      discordApi(config, "PATCH", `/guilds/${config.guildId}/members/${m.discordUserId}`, {
        channel_id: m.channelId,
      }),
    ),
  );
  let moved = 0;
  for (const result of results) {
    if (result.status === "fulfilled") {
      moved += 1;
    } else if (
      !(result.reason instanceof DiscordApiError) ||
      (result.reason.code !== TARGET_NOT_IN_VOICE && result.reason.status !== 404)
    ) {
      console.error("[discord-bot] falha ao mover membro:", result.reason);
    }
  }
  return moved;
}

export async function setMemberRole(
  config: DiscordBotConfig,
  discordUserId: string,
  roleId: string,
  present: boolean,
): Promise<void> {
  try {
    await discordApi(
      config,
      present ? "PUT" : "DELETE",
      `/guilds/${config.guildId}/members/${discordUserId}/roles/${roleId}`,
    );
  } catch (error) {
    if (error instanceof DiscordApiError && error.status === 404) return;
    throw error;
  }
}
