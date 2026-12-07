/**
 * Monta o servidor do Discord a partir de lib/discord/guild-layout.json:
 * cargos, categorias, canais, permissões, webhook do site e comandos do bot.
 * Pode rodar quantas vezes quiser — o que já existe (pelo nome) é ajustado, não duplicado.
 *
 * Uso: node scripts/discord-setup.mjs [--endpoint https://site/api/discord/interactions]
 * Precisa de DISCORD_BOT_TOKEN no .env.local. DISCORD_GUILD_ID é opcional se o bot estiver em um servidor só.
 */
import { readFileSync } from "node:fs";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

const API = "https://discord.com/api/v10";
const token = process.env.DISCORD_BOT_TOKEN?.trim();
if (!token) {
  console.error("Defina DISCORD_BOT_TOKEN no .env.local (Developer Portal → Bot → Reset Token).");
  process.exit(1);
}

const layout = JSON.parse(
  readFileSync(new URL("../lib/discord/guild-layout.json", import.meta.url), "utf8"),
);

const P = (bit) => 1n << BigInt(bit);
const PERM = {
  ADMINISTRATOR: P(3),
  ADD_REACTIONS: P(6),
  VIEW_CHANNEL: P(10),
  SEND_MESSAGES: P(11),
  MANAGE_MESSAGES: P(13),
  MUTE_MEMBERS: P(22),
  DEAFEN_MEMBERS: P(23),
  MOVE_MEMBERS: P(24),
  MANAGE_ROLES: P(28),
  CREATE_PUBLIC_THREADS: P(35),
  CREATE_PRIVATE_THREADS: P(36),
  SEND_MESSAGES_IN_THREADS: P(38),
};
const ORGANIZER_PERMISSIONS =
  PERM.MANAGE_ROLES | PERM.MOVE_MEMBERS | PERM.MANAGE_MESSAGES | PERM.MUTE_MEMBERS | PERM.DEAFEN_MEMBERS;
const READ_ONLY_DENY =
  PERM.SEND_MESSAGES | PERM.CREATE_PUBLIC_THREADS | PERM.CREATE_PRIVATE_THREADS | PERM.SEND_MESSAGES_IN_THREADS;

const CHANNEL_TYPE = { text: 0, voice: 2, category: 4 };
const ROLE_OVERWRITE = 0;

async function api(method, path, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bot ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      await new Promise((r) => setTimeout(r, (data.retry_after ?? 1) * 1000 + 100));
      continue;
    }
    if (res.status === 204) return undefined;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(`${method} ${path} → ${res.status}: ${JSON.stringify(data)}`);
    }
    return data;
  }
  throw new Error(`${method} ${path}: rate limit insistente`);
}

const colorInt = (hex) => parseInt(hex.replace("#", ""), 16);

const app = await api("GET", "/applications/@me");
const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${app.id}&scope=bot+applications.commands&permissions=${PERM.ADMINISTRATOR}`;

async function resolveGuildId() {
  const fromEnv = process.env.DISCORD_GUILD_ID?.trim();
  if (fromEnv) return fromEnv;
  const guilds = await api("GET", "/users/@me/guilds");
  if (guilds.length === 1) return guilds[0].id;
  if (guilds.length === 0) {
    console.error(`O bot ainda não está em nenhum servidor. Convide por este link e rode de novo:\n${inviteUrl}`);
  } else {
    console.error("O bot está em mais de um servidor. Defina DISCORD_GUILD_ID com um destes:");
    for (const g of guilds) console.error(`  ${g.id}  ${g.name}`);
  }
  process.exit(1);
}

const guildId = await resolveGuildId();
const guild = await api("GET", `/guilds/${guildId}`);
console.log(`Servidor: ${guild.name} (${guildId})\n`);

// ── Cargos ────────────────────────────────────────────────────────────
const existingRoles = await api("GET", `/guilds/${guildId}/roles`);
const roleIds = {};
for (const role of layout.roles) {
  const body = {
    name: role.name,
    color: colorInt(role.color),
    hoist: role.hoist,
    mentionable: role.mentionable,
    permissions: String(role.key === "organizer" ? ORGANIZER_PERMISSIONS : 0n),
  };
  const found = existingRoles.find((r) => r.name === role.name);
  const saved = found
    ? await api("PATCH", `/guilds/${guildId}/roles/${found.id}`, body)
    : await api("POST", `/guilds/${guildId}/roles`, body);
  roleIds[role.key] = saved.id;
  console.log(`${found ? "✓" : "+"} cargo ${role.name}`);
}

try {
  // Cargos novos nascem empatados na posição 1; o do bot precisa ficar acima pra conseguir atribuí-los.
  const allRoles = await api("GET", `/guilds/${guildId}/roles`);
  const botRole = allRoles.find((r) => r.managed && r.tags?.bot_id === app.id);
  const count = layout.roles.length;
  await api("PATCH", `/guilds/${guildId}/roles`, [
    ...(botRole ? [{ id: botRole.id, position: count + 1 }] : []),
    ...layout.roles.map((role, index) => ({ id: roleIds[role.key], position: count - index })),
  ]);
  console.log("✓ ordem dos cargos");
} catch (error) {
  console.warn(
    `! Não consegui ordenar os cargos (${error.message}). Arraste o cargo do bot pro topo em Configurações → Cargos.`,
  );
}

// ── Canais ────────────────────────────────────────────────────────────
let channels = await api("GET", `/guilds/${guildId}/channels`);
const channelIds = {};

function readOnlyOverwrites() {
  return [
    { id: guildId, type: ROLE_OVERWRITE, allow: "0", deny: String(READ_ONLY_DENY) },
    { id: roleIds.organizer, type: ROLE_OVERWRITE, allow: String(PERM.SEND_MESSAGES), deny: "0" },
  ];
}

for (const [categoryIndex, category] of layout.categories.entries()) {
  let parent = channels.find((c) => c.type === CHANNEL_TYPE.category && c.name === category.name);
  if (!parent) {
    parent = await api("POST", `/guilds/${guildId}/channels`, {
      name: category.name,
      type: CHANNEL_TYPE.category,
      position: categoryIndex,
    });
    console.log(`+ categoria ${category.name}`);
  } else {
    console.log(`✓ categoria ${category.name}`);
  }

  for (const [index, channel] of category.channels.entries()) {
    const type = CHANNEL_TYPE[channel.type];
    const body = {
      name: channel.name,
      parent_id: parent.id,
      position: index,
      ...(type === CHANNEL_TYPE.text
        ? {
            topic: channel.topic ?? null,
            permission_overwrites: channel.readOnly ? readOnlyOverwrites() : [],
          }
        : {}),
    };
    const found = channels.find((c) => c.type === type && c.name === channel.name);
    const saved = found
      ? await api("PATCH", `/channels/${found.id}`, body)
      : await api("POST", `/guilds/${guildId}/channels`, { ...body, type });
    channelIds[channel.key] = saved.id;
    console.log(`  ${found ? "✓" : "+"} ${channel.type === "voice" ? "🔊" : "#"} ${channel.name}`);
  }
}
channels = await api("GET", `/guilds/${guildId}/channels`);

// ── Webhooks do site ─────────────────────────────────────────────────
const webhookEnv = [];
for (const hook of layout.webhooks) {
  const channelId = channelIds[hook.channelKey];
  const existing = await api("GET", `/channels/${channelId}/webhooks`);
  let webhook = existing.find((w) => w.name === hook.name && w.token);
  if (!webhook) {
    webhook = await api("POST", `/channels/${channelId}/webhooks`, { name: hook.name });
    console.log(`+ webhook "${hook.name}"`);
  } else {
    console.log(`✓ webhook "${hook.name}"`);
  }
  webhookEnv.push(`${hook.envVar}=${webhook.url}`);
}

// ── Comandos do bot ──────────────────────────────────────────────────
const GUILD_ONLY = [0];
const commands = [
  {
    name: "carteira",
    description: "Manda o link da sua carteira de Person Coins (só você vê).",
    contexts: GUILD_ONLY,
  },
  {
    name: "ranking",
    description: "Top 10 da season.",
    contexts: GUILD_ONLY,
  },
  {
    name: "vincular",
    description: "Liga um usuário do Discord a um jogador do site.",
    contexts: GUILD_ONLY,
    default_member_permissions: String(PERM.MANAGE_ROLES),
    options: [
      { type: 6, name: "usuario", description: "Quem é no Discord", required: true },
      { type: 3, name: "jogador", description: "Jogador no site", required: true, autocomplete: true },
    ],
  },
  {
    name: "mover",
    description: "Manda cada um pro canal de voz do seu time.",
    contexts: GUILD_ONLY,
    default_member_permissions: String(PERM.MOVE_MEMBERS),
    options: [
      { type: 4, name: "partida", description: "Número da partida (padrão: a última em aberto)", min_value: 1 },
    ],
  },
  {
    name: "juntar",
    description: "Junta a galera da partida de volta no Lobby.",
    contexts: GUILD_ONLY,
    default_member_permissions: String(PERM.MOVE_MEMBERS),
    options: [
      { type: 4, name: "partida", description: "Número da partida (padrão: a última em aberto)", min_value: 1 },
    ],
  },
];
await api("PUT", `/applications/${app.id}/guilds/${guildId}/commands`, commands);
console.log(`✓ ${commands.length} comandos registrados (/${commands.map((c) => c.name).join(", /")})`);

// ── Mensagem fixa em #regras ─────────────────────────────────────────
const rulesId = channelIds.rules;
const lastRules = await api("GET", `/channels/${rulesId}/messages?limit=1`);
if (lastRules.length === 0) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://person-repo.vercel.app").replace(/\/+$/, "");
  const message = await api("POST", `/channels/${rulesId}/messages`, {
    embeds: [
      {
        title: "Bem-vindo às Persons dos Crias",
        color: 0xff3e8a,
        description: [
          `**Site:** ${site}`,
          "",
          "• Os times são sorteados no site e aparecem em #partidas.",
          "• Com `/mover`, o bot joga cada um no canal de voz do seu time; `/juntar` traz todo mundo de volta pro Lobby (pra isso você precisa estar em call e vinculado).",
          "• Ganhou, sobe PDL. Perdeu, desce. MVP e pé-frio são votados no fim.",
          "• Person Coins: aposte, compre ban e capitão. Use `/carteira` aqui no servidor pra pegar seu link (só você vê).",
          "• Não está vinculado? Chama um Organizador.",
          "",
          "Respeita a resenha. Toxicidade fora do jogo = fora do servidor.",
        ].join("\n"),
      },
    ],
  });
  await api("PUT", `/channels/${rulesId}/pins/${message.id}`).catch(() => undefined);
  console.log("+ mensagem de boas-vindas em #regras");
}

// ── Endpoint de interações (opcional) ────────────────────────────────
const endpointFlag = process.argv.indexOf("--endpoint");
if (endpointFlag !== -1) {
  const endpoint = process.argv[endpointFlag + 1];
  try {
    await api("PATCH", "/applications/@me", { interactions_endpoint_url: endpoint });
    console.log(`✓ endpoint de interações: ${endpoint}`);
  } catch (error) {
    console.error(
      `! O Discord recusou o endpoint (${error.message}).\n  Confira se o site já está no ar com DISCORD_PUBLIC_KEY configurada.`,
    );
  }
}

console.log(`
Pronto! Variáveis pra colocar na Vercel (e no .env.local), NÃO commitar:
  DISCORD_BOT_TOKEN=<o mesmo token do .env.local>
  DISCORD_GUILD_ID=${guildId}
  DISCORD_PUBLIC_KEY=${app.verify_key}
  ${webhookEnv.join("\n  ")}

Depois do deploy, rode de novo com:
  node scripts/discord-setup.mjs --endpoint https://SEU-SITE/api/discord/interactions`);
