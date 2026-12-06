"use client";

import Image from "next/image";
import {
  getPlayerRiotIdLabel,
  getPlayerSoloRankLabel,
  getPlayerSoloWinrateLabel,
  type PlayerRiotDisplay,
} from "@/lib/riot/display";

type PlayerRiotStatsProps = {
  player: PlayerRiotDisplay;
  compact?: boolean;
};

export function PlayerRiotStats({ player, compact = false }: PlayerRiotStatsProps) {
  const riotId = getPlayerRiotIdLabel(player);
  const soloRank = getPlayerSoloRankLabel(player);
  const winrate = getPlayerSoloWinrateLabel(player);
  const champs = player.riotTopChampions ?? [];

  if (!riotId) {
    return (
      <p className="text-[11px] font-medium text-muted">Riot ID não vinculado</p>
    );
  }

  if (compact) {
    return (
      <div className="flex flex-col gap-0.5 text-[11px] text-muted">
        <span className="truncate font-mono text-ink/80">{riotId}</span>
        {soloRank ? <span className="font-bold text-primary">{soloRank}</span> : null}
      </div>
    );
  }

  return (
    <div className="w-full px-1 py-1">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Conta Riot
        </h2>
        <span className="pop-chip rotate-2 bg-tint-lilac px-2.5 py-0.5 text-[10px] uppercase tracking-[0.1em]">
          Solo/Duo
        </span>
      </div>
      <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-line bg-surface-2 px-4 py-4 text-sm">
        <span className="font-mono font-bold text-ink">{riotId}</span>
        {soloRank ? (
          <span className="font-bold text-primary">{soloRank}</span>
        ) : (
          <span className="text-muted">Sem elo Solo/Duo</span>
        )}
        {winrate ? (
          <span className="text-xs font-medium text-muted">
            Winrate Solo/Duo:{" "}
            <span className="font-mono font-bold tabular-nums text-ink">{winrate}</span>
          </span>
        ) : null}
      </div>

      {champs.length > 0 ? (
        <div className="mt-4">
          <p className="pop-eyebrow mb-2 text-center">Top mastery</p>
          <div className="flex flex-wrap justify-center gap-2">
            {champs.map((c) => (
              <div
                key={c.championId}
                className="flex w-[56px] flex-col items-center gap-1"
                title={`${c.name} · Nv.${c.level}`}
              >
                {c.icon ? (
                  <Image
                    src={c.icon}
                    alt={c.name}
                    width={40}
                    height={40}
                    className="rounded-lg border-2 border-line shadow-pop-sm"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-line bg-surface-2 text-[10px] font-bold text-muted">
                    ?
                  </div>
                )}
                <span className="w-full truncate text-center text-[9px] font-semibold text-muted">
                  {c.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
