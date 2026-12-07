import { z } from "zod";
import { db } from "@/lib/db";
import { players } from "@/lib/db/schema";

export const lobbyMembersSchema = z
  .array(
    z.object({
      puuid: z.string().min(8).max(128),
      gameName: z.string().max(80).optional(),
      tagLine: z.string().max(16).optional(),
      team: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    }),
  )
  .min(1)
  .max(20);

export type LobbyMemberInput = z.infer<typeof lobbyMembersSchema>[number];

export type LobbySlot = {
  team: 1 | 2;
  /** Riot ID visto na sala; null em vaga vazia. */
  lolName: string | null;
  playerId: number | null;
};

/** Lê o parâmetro `m` (JSON em base64url) que o app desktop manda. */
export function decodeLobbyParam(raw: string | undefined): LobbyMemberInput[] | null {
  if (!raw) return null;
  try {
    const json = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const parsed = lobbyMembersSchema.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();

/**
 * Casa cada jogador da sala com um jogador do Person: puuid, depois Riot ID
 * completo, depois só o nome do Riot ID, depois o nome no Person.
 * Devolve sempre 5 vagas por time.
 */
export async function matchLobbyMembers(members: LobbyMemberInput[]): Promise<{
  slots: LobbySlot[];
  overflow: number;
}> {
  const roster = await db
    .select({
      id: players.id,
      name: players.name,
      riotPuuid: players.riotPuuid,
      riotGameName: players.riotGameName,
      riotTagLine: players.riotTagLine,
    })
    .from(players);

  const used = new Set<number>();
  const pick = (predicate: (p: (typeof roster)[number]) => boolean) => {
    const hits = roster.filter((p) => !used.has(p.id) && predicate(p));
    return hits.length === 1 ? hits[0]! : null;
  };

  const resolved = members.map((m) => {
    const found =
      pick((p) => p.riotPuuid === m.puuid) ??
      (m.tagLine
        ? pick((p) => norm(p.riotGameName) === norm(m.gameName) && norm(p.riotTagLine) === norm(m.tagLine))
        : null) ??
      (m.gameName ? pick((p) => norm(p.riotGameName) === norm(m.gameName)) : null) ??
      (m.gameName ? pick((p) => norm(p.name) === norm(m.gameName)) : null);
    if (found) used.add(found.id);
    const lolName = m.gameName ? (m.tagLine ? `${m.gameName}#${m.tagLine}` : m.gameName) : "Jogador sem nome";
    return { team: m.team, lolName, playerId: found?.id ?? null };
  });

  const sidesKnown = resolved.every((r) => r.team !== 0);
  const teams: Record<1 | 2, LobbySlot[]> = { 1: [], 2: [] };
  let overflow = 0;
  resolved.forEach((r, index) => {
    const team: 1 | 2 = sidesKnown ? (r.team as 1 | 2) : index < 5 ? 1 : 2;
    if (teams[team].length >= 5) {
      overflow += 1;
      return;
    }
    teams[team].push({ team, lolName: r.lolName, playerId: r.playerId });
  });

  for (const team of [1, 2] as const) {
    while (teams[team].length < 5) teams[team].push({ team, lolName: null, playerId: null });
  }

  return { slots: [...teams[1], ...teams[2]], overflow };
}
