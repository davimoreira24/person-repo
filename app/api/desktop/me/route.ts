import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { players } from "@/lib/db/schema";
import {
  DesktopApiError,
  desktopErrorResponse,
  ensureLolAccount,
  requireDesktopIdentity,
} from "@/lib/desktop/server";
import { getActiveMatchForPlayer } from "@/lib/queries/wallet";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  lol: z
    .object({
      puuid: z.string().min(8).max(128),
      gameName: z.string().max(80).optional(),
      tagLine: z.string().max(16).optional(),
    })
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  try {
    const identity = await requireDesktopIdentity(req);
    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) throw new DesktopApiError(400, "Dados inválidos.");

    if (parsed.data.lol) {
      await ensureLolAccount(identity.playerId, parsed.data.lol);
    }

    const [player] = await db
      .select({
        id: players.id,
        name: players.name,
        photoUrl: players.photoUrl,
        coins: players.coins,
        score: players.score,
      })
      .from(players)
      .where(eq(players.id, identity.playerId))
      .limit(1);

    const active = await getActiveMatchForPlayer(identity.playerId);

    return NextResponse.json({
      ok: true,
      player,
      activeMatch: active ? { matchId: active.matchId, team: active.team } : null,
    });
  } catch (error) {
    return desktopErrorResponse(error);
  }
}
