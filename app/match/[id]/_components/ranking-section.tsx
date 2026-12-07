"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { buttonStyles } from "@/components/ui/button";
import type { Player } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

interface RankingSectionProps {
  matchId: number;
  ranking: Player[];
  mvpId: number | null;
  dudId: number | null;
}

const podiumHighlights: Array<"gold" | "silver" | "bronze" | null> = [
  "gold",
  "silver",
  "bronze",
  null,
  null,
  null,
  null,
  null,
  null,
  null,
];

const podiumTint: Record<string, string> = {
  gold: "bg-tint-yellow",
  silver: "bg-tint-lilac",
  bronze: "bg-tint-peach",
};

const podiumBadge: Record<string, string> = {
  gold: "bg-pop-yellow text-pure-black",
  silver: "bg-surface text-ink",
  bronze: "bg-pop-orange text-pure-black",
};

export function RankingSection({ matchId, ranking, mvpId, dudId }: RankingSectionProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectedPodium = selectedPlayer
    ? podiumHighlights[ranking.findIndex((p) => p.id === selectedPlayer.id)] ??
      null
    : null;

  return (
    <section className="pop-card p-6">
      <header className="mb-5 flex flex-col gap-1">
        <span className="pop-eyebrow">Ranking atualizado</span>
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink">
          Top 10 jogadores
        </h2>
        <p className="text-sm text-muted">
          PDLs após a partida{" "}
          <span className="font-mono tabular-nums">#{matchId}</span>
        </p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        {ranking.map((player, index) => {
          const podium = podiumHighlights[index];
          return (
            <div
              key={player.id}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border-2 border-line px-4 py-3",
                podium ? podiumTint[podium] : "bg-surface",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-line font-mono text-sm font-bold tabular-nums",
                    podium ? podiumBadge[podium] : "bg-surface-2 text-ink",
                  )}
                >
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-bold text-ink">{player.name}</span>
                  <span className="font-mono text-xs tabular-nums text-ink/70">
                    {player.score} PDLs
                  </span>
                  {player.id === mvpId || player.id === dudId ? (
                    <div className="mt-1 flex gap-1.5">
                      {player.id === mvpId && (
                        <span className="rounded-full border-2 border-line bg-pop-yellow px-1.5 text-[9px] font-bold uppercase tracking-[0.08em] text-pure-black">
                          MVP
                        </span>
                      )}
                      {player.id === dudId && (
                        <span className="rounded-full border-2 border-line bg-pop-red px-1.5 text-[9px] font-bold uppercase tracking-[0.08em] text-pure-white">
                          Pior
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                className={buttonStyles({
                  variant: "outline",
                  size: "sm",
                  className: "shrink-0",
                })}
                onClick={() => setSelectedPlayer(player)}
              >
                Ver jogador
              </button>
            </div>
          );
        })}
      </div>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {selectedPlayer && (
                <motion.div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0, rotate: -2 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.92, opacity: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="pop-card relative w-full max-w-sm p-6 shadow-pop-lg"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPlayer(null)}
                      className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border-2 border-line bg-surface text-ink shadow-pop-sm transition hover:bg-tint-yellow"
                      aria-label="Fechar"
                    >
                      ✕
                    </button>

                    <div className="flex flex-col items-center gap-6">
                      <div
                        className={cn(
                          "relative mt-4 flex w-64 max-w-full flex-col items-center rounded-pop border-pop border-line px-8 pb-6 pt-10 text-center shadow-pop",
                          selectedPodium
                            ? podiumTint[selectedPodium]
                            : "bg-surface-2",
                        )}
                      >
                        {selectedPlayer.id === mvpId ||
                        selectedPlayer.id === dudId ? (
                          <div className="absolute -top-4 flex gap-2">
                            {selectedPlayer.id === mvpId && (
                              <span className="pop-chip -rotate-3 bg-pop-yellow uppercase tracking-[0.1em] text-pure-black shadow-pop-sm">
                                MVP
                              </span>
                            )}
                            {selectedPlayer.id === dudId && (
                              <span className="pop-chip rotate-2 bg-pop-red uppercase tracking-[0.1em] text-pure-white shadow-pop-sm">
                                Pior
                              </span>
                            )}
                          </div>
                        ) : null}
                        <span className="pop-sticker absolute -left-4 top-4 h-16 w-16 -rotate-6 bg-primary font-mono text-lg tabular-nums text-pure-white">
                          {selectedPlayer.score}
                        </span>
                        <div className="relative h-36 w-36 overflow-hidden rounded-full border-pop border-line bg-surface shadow-pop-sm">
                          {selectedPlayer.photoUrl ? (
                            <Image
                              src={selectedPlayer.photoUrl}
                              alt={selectedPlayer.name}
                              fill
                              sizes="144px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-display text-3xl font-extrabold text-ink/40">
                              {selectedPlayer.name
                                .split(" ")
                                .map((word) => word[0])
                                .join("")
                                .slice(0, 3)
                                .toUpperCase()}
                            </div>
                          )}
                        </div>
                        <span className="mt-5 font-display text-2xl font-extrabold tracking-tight text-ink">
                          {selectedPlayer.name}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-[0.14em] text-ink/60">
                          PDLs
                        </span>
                      </div>

                      <div className="flex w-full justify-end">
                        <button
                          type="button"
                          className={buttonStyles({ variant: "outline" })}
                          onClick={() => setSelectedPlayer(null)}
                        >
                          Fechar
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </section>
  );
}
