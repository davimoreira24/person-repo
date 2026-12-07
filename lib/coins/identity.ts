import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { playerWallets, players } from "@/lib/db/schema";

export type WalletIdentity = { playerId: number; name: string };

const tokenSchema = z.string().uuid();

/**
 * Único ponto que transforma uma credencial em jogador para as ações de moedas.
 * Hoje: token do link privado da carteira.
 */
export async function resolveWalletIdentity(
  token: unknown,
): Promise<WalletIdentity | null> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return null;

  const [row] = await db
    .select({ playerId: players.id, name: players.name })
    .from(playerWallets)
    .innerJoin(players, eq(playerWallets.playerId, players.id))
    .where(eq(playerWallets.token, parsed.data))
    .limit(1);

  return row ?? null;
}

export async function requireWalletIdentity(token: unknown): Promise<WalletIdentity> {
  const identity = await resolveWalletIdentity(token);
  if (!identity) {
    throw new Error("Link de carteira inválido.");
  }
  return identity;
}
