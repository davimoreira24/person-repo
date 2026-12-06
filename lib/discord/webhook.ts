import { getSiteUrl } from "@/lib/site-url";

export const DISCORD_COLORS = {
  pink: 0xff3e8a,
  yellow: 0xffd23f,
  blue: 0x2d5bff,
  red: 0xec4034,
} as const;

export type DiscordEmbed = {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
};

export type DiscordMessage = {
  content?: string;
  embeds?: DiscordEmbed[];
};

const BRAND_FOOTER = "person dos crias";

/** Discord rejeita a mensagem inteira se um campo passar do limite. */
function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function sanitizeEmbed(embed: DiscordEmbed): DiscordEmbed {
  return {
    ...embed,
    title: embed.title ? clip(embed.title, 256) : undefined,
    description: embed.description ? clip(embed.description, 4096) : undefined,
    fields: embed.fields?.slice(0, 25).map((field) => ({
      ...field,
      name: clip(field.name, 256),
      value: clip(field.value || "—", 1024),
    })),
    footer: { text: clip(embed.footer?.text ?? BRAND_FOOTER, 2048) },
  };
}

function isPublicUrl(url: string): boolean {
  return url.startsWith("https://");
}

/**
 * Posta no canal via Incoming Webhook.
 * Best-effort: sem URL ou falha de rede não lança — só loga.
 */
export async function postDiscordWebhook(
  message: string | DiscordMessage,
): Promise<boolean> {
  const url = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!url) {
    console.warn(
      "[discord] DISCORD_WEBHOOK_URL não configurada — aviso não enviado.",
    );
    return false;
  }

  const payload = typeof message === "string" ? { content: message } : message;
  const siteUrl = getSiteUrl();

  const body = {
    username: "person dos crias",
    ...(isPublicUrl(siteUrl) ? { avatar_url: `${siteUrl}/icon.png` } : {}),
    ...(payload.content ? { content: clip(payload.content, 2000) } : {}),
    ...(payload.embeds?.length
      ? { embeds: payload.embeds.slice(0, 10).map(sanitizeEmbed) }
      : {}),
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(
        `[discord] webhook falhou (${res.status}): ${text.slice(0, 300)}`,
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("[discord] webhook erro de rede:", error);
    return false;
  }
}

export function matchUrl(matchId: number): string | undefined {
  const siteUrl = getSiteUrl();
  return isPublicUrl(siteUrl) ? `${siteUrl}/match/${matchId}` : undefined;
}
