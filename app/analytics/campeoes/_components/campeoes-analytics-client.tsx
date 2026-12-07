"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { PlayerChampionStat } from "@/lib/queries/champion-analytics";
import { X } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";

export type ChampionCardDTO = {
  key: string;
  name: string;
  icon: string | null;
  positions: string[];
};

type OverallDTO = {
  wins: number;
  games: number;
  winRate: number;
};

interface CampeoesAnalyticsClientProps {
  champions: ChampionCardDTO[];
  leaderboards: Record<string, PlayerChampionStat[]>;
  overallByKey: Record<string, OverallDTO>;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function CampeoesAnalyticsClient({
  champions,
  leaderboards,
  overallByKey,
}: CampeoesAnalyticsClientProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const selected = useMemo(() => {
    if (!selectedKey) return null;
    const ch = champions.find((c) => c.key === selectedKey) ?? null;
    const board = leaderboards[selectedKey] ?? [];
    const overall = overallByKey[selectedKey];
    return ch ? { champion: ch, board, overall } : null;
  }, [selectedKey, champions, leaderboards, overallByKey]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {champions.map((c) => {
          const overall = overallByKey[c.key];
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setSelectedKey(c.key)}
              className="pop-card pop-press group flex flex-col items-center gap-2 p-3 text-center hover:bg-tint-yellow"
            >
              <div className="relative h-16 w-16 overflow-hidden rounded-xl border-pop border-line bg-surface-2">
                {c.icon ? (
                  <Image
                    src={c.icon}
                    alt={c.name}
                    width={64}
                    height={64}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-sm font-extrabold text-muted">
                    {getInitials(c.name)}
                  </div>
                )}
              </div>
              <span className="line-clamp-2 text-xs font-bold leading-tight text-ink">
                {c.name}
              </span>
              {overall && overall.games > 0 ? (
                <span className="rounded-md border-2 border-line bg-tint-mint px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-ink">
                  {(overall.winRate * 100).toFixed(0)}% · {overall.games}P
                </span>
              ) : (
                <span className="font-mono text-[10px] text-muted">0 jogos</span>
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {selected && selectedKey && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="champion-modal-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-pure-black/50 p-4 backdrop-blur-sm sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedKey(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="pop-card flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden shadow-pop-lg"
            >
              <div className="flex items-start gap-4 border-b-pop border-line bg-tint-yellow p-5">
                <div className="relative h-20 w-20 shrink-0 -rotate-3 overflow-hidden rounded-xl border-pop border-line bg-surface-2 shadow-pop-sm">
                  {selected.champion.icon ? (
                    <Image
                      src={selected.champion.icon}
                      alt={selected.champion.name}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-lg font-extrabold text-muted">
                      {getInitials(selected.champion.name)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 pt-1">
                  <h2
                    id="champion-modal-title"
                    className="font-display text-2xl font-extrabold tracking-tight text-ink"
                  >
                    {selected.champion.name}
                  </h2>
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.1em] text-ink/60">
                    {selected.champion.positions.join(" · ")}
                  </p>
                  {selected.overall && selected.overall.games > 0 && (
                    <p className="mt-2 text-sm font-medium text-ink">
                      Win rate global do grupo:{" "}
                      <span className="font-mono font-extrabold tabular-nums text-primary">
                        {(selected.overall.winRate * 100).toFixed(0)}%
                      </span>{" "}
                      · {selected.overall.games} partidas
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className={buttonStyles({
                    variant: "outline",
                    size: "icon",
                    className: "shrink-0 rounded-full shadow-pop-sm",
                  })}
                  onClick={() => setSelectedKey(null)}
                  aria-label="Fechar"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <h3 className="pop-eyebrow mb-3">
                  Melhores jogadores (win rate com este campeão)
                </h3>
                {selected.board.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-line/40 px-4 py-6 text-center text-sm font-medium text-muted">
                    Ninguém jogou este campeão em partidas modo aleatório
                    encerradas ainda.
                  </p>
                ) : (
                  <ol className="flex flex-col gap-2">
                    {selected.board.map((row, index) => (
                      <li
                        key={row.playerId}
                        className={`flex items-center justify-between gap-3 rounded-xl border-2 border-line px-4 py-3 ${
                          index === 0 ? "bg-tint-yellow shadow-pop-sm" : "bg-surface"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-line font-mono text-xs font-bold tabular-nums ${
                              index === 0
                                ? "-rotate-6 bg-pop-yellow text-pure-black"
                                : "bg-surface-2 text-ink"
                            }`}
                          >
                            {index + 1}
                          </span>
                          <span className="truncate font-bold text-ink">
                            {row.playerName}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono text-sm tabular-nums">
                          <span className="font-extrabold text-primary">
                            {(row.winRate * 100).toFixed(0)}%
                          </span>
                          <span className="ml-2 text-muted">
                            {row.wins}W / {row.games}P
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
