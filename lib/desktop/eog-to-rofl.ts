import { z } from "zod";
import type { ParsedRofl, RoflPlayerStats } from "@/lib/rofl/types";

const statValue = z.union([z.number(), z.string()]).optional();

const eogPlayerSchema = z
  .object({
    championId: z.number().int(),
    puuid: z.string().optional(),
    riotIdGameName: z.string().optional(),
    riotIdTagLine: z.string().optional(),
    gameName: z.string().optional(),
    tagLine: z.string().optional(),
    summonerName: z.string().optional(),
    teamId: z.number().int().optional(),
    stats: z
      .object({
        CHAMPIONS_KILLED: statValue,
        NUM_DEATHS: statValue,
        ASSISTS: statValue,
        TOTAL_DAMAGE_DEALT_TO_CHAMPIONS: statValue,
      })
      .passthrough(),
  })
  .passthrough();

/** Subconjunto de `/lol-end-of-game/v1/eog-stats-block` que o Person usa. */
export const eogStatsBlockSchema = z
  .object({
    gameId: z.union([z.number(), z.string()]),
    gameLength: z.number().nonnegative().optional(),
    gameVersion: z.string().optional(),
    gameType: z.string().optional(),
    teams: z
      .array(
        z
          .object({
            teamId: z.number().int(),
            isWinningTeam: z.boolean(),
            players: z.array(eogPlayerSchema),
          })
          .passthrough(),
      )
      .min(2),
  })
  .passthrough();

export type EogStatsBlock = z.infer<typeof eogStatsBlockSchema>;
export type EogPlayer = z.infer<typeof eogPlayerSchema>;

export type ChampionLookup = (championId: number) => { id: string; name: string } | null;

const str = (v: number | string | undefined) => (v == null ? "0" : String(v));

export function eogPlayerRiotId(player: EogPlayer): { gameName: string; tagLine: string } {
  const gameName = (
    player.riotIdGameName ||
    player.gameName ||
    player.summonerName?.split("#")[0] ||
    ""
  ).trim();
  const tagLine = (player.riotIdTagLine || player.tagLine || "").trim();
  return { gameName, tagLine };
}

export function eogPlayers(block: EogStatsBlock): Array<EogPlayer & { teamId: number; won: boolean }> {
  return block.teams.flatMap((team) =>
    team.players.map((p) => ({ ...p, teamId: team.teamId, won: team.isWinningTeam })),
  );
}

/**
 * Converte a tela de fim de jogo no mesmo formato do .rofl, pra reaproveitar
 * `autoLinkRoflPlayers` e `buildRoflImportResult`.
 */
export function eogToParsedRofl(block: EogStatsBlock, champion: ChampionLookup): ParsedRofl {
  const players: RoflPlayerStats[] = eogPlayers(block).map((p) => {
    const { gameName, tagLine } = eogPlayerRiotId(p);
    const champ = champion(p.championId);
    return {
      NAME: gameName,
      RIOT_ID_GAME_NAME: gameName,
      RIOT_ID_TAG_LINE: tagLine,
      TEAM: p.teamId === 200 ? "200" : "100",
      WIN: p.won ? "Win" : "Fail",
      SKIN: champ?.id ?? "",
      CHAMPIONS_KILLED: str(p.stats.CHAMPIONS_KILLED),
      NUM_DEATHS: str(p.stats.NUM_DEATHS),
      ASSISTS: str(p.stats.ASSISTS),
      TOTAL_DAMAGE_DEALT_TO_CHAMPIONS: str(p.stats.TOTAL_DAMAGE_DEALT_TO_CHAMPIONS),
    };
  });

  return {
    gameVersion: block.gameVersion ?? null,
    gameLengthMs: block.gameLength != null ? Math.round(block.gameLength * 1000) : null,
    players,
  };
}
