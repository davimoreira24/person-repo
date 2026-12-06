import { and, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { players } from "@/lib/db/schema";
import { resolveWalletIdentity, type WalletIdentity } from "@/lib/coins/identity";

export class DesktopApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function desktopErrorResponse(error: unknown) {
  if (error instanceof DesktopApiError) {
    return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
  }
  console.error("[desktop-api]", error);
  return NextResponse.json({ ok: false, error: "Erro interno no Person." }, { status: 500 });
}

export async function requireDesktopIdentity(req: Request): Promise<WalletIdentity> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const identity = await resolveWalletIdentity(token);
  if (!identity) {
    throw new DesktopApiError(401, "Link de carteira inválido. Pareie o app de novo.");
  }
  return identity;
}

export type LolAccount = { puuid: string; gameName?: string; tagLine?: string };

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

/**
 * Garante que a conta do LoL logada no PC é a do dono da carteira.
 * Sem puuid salvo, grava no primeiro pareamento. Com puuid diferente, aceita
 * se o Riot ID bater (o puuid da Riot API pode divergir do da LCU) e atualiza.
 */
export async function ensureLolAccount(playerId: number, account: LolAccount): Promise<void> {
  const [player] = await db
    .select({
      name: players.name,
      riotPuuid: players.riotPuuid,
      riotGameName: players.riotGameName,
      riotTagLine: players.riotTagLine,
    })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);
  if (!player) throw new DesktopApiError(404, "Jogador não encontrado.");

  if (player.riotPuuid === account.puuid) return;

  const sameRiotId =
    !!player.riotGameName &&
    norm(player.riotGameName) === norm(account.gameName) &&
    (!player.riotTagLine || norm(player.riotTagLine) === norm(account.tagLine));

  if (player.riotPuuid && !sameRiotId) {
    const shown = account.gameName
      ? `${account.gameName}${account.tagLine ? `#${account.tagLine}` : ""}`
      : "logada";
    throw new DesktopApiError(
      409,
      `A conta do LoL ${shown} não é a do ${player.name}. Entre na sua conta ou pareie com o seu link.`,
    );
  }

  const [owner] = await db
    .select({ name: players.name })
    .from(players)
    .where(and(eq(players.riotPuuid, account.puuid), ne(players.id, playerId)))
    .limit(1);
  if (owner) {
    throw new DesktopApiError(409, `Essa conta do LoL já está ligada ao ${owner.name}.`);
  }

  await db
    .update(players)
    .set({
      riotPuuid: account.puuid,
      ...(player.riotGameName || !account.gameName ? {} : { riotGameName: account.gameName }),
      ...(player.riotTagLine || !account.tagLine ? {} : { riotTagLine: account.tagLine }),
    })
    .where(eq(players.id, playerId));
}
