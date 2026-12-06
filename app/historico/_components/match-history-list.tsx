"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Calendar, ChevronRight, Crown, Skull, Swords, Users } from "lucide-react";
import type { MatchHistoryEntry } from "@/lib/queries/players";
import { buttonStyles } from "@/components/ui/button-styles";
import { cn } from "@/lib/utils";

function formatMatchWhen(d: Date | null) {
  if (!d) return "Data não registrada";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

interface MatchHistoryListProps {
  entries: MatchHistoryEntry[];
}

export function MatchHistoryList({ entries }: MatchHistoryListProps) {
  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const item = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.35, ease: "easeOut" },
    },
  };

  if (entries.length === 0) {
    return (
      <div className="pop-card flex flex-col items-center gap-4 bg-tint-yellow p-14 text-center">
        <span className="pop-sticker h-20 w-20 rotate-6 bg-surface">
          <Swords className="h-9 w-9 text-ink" />
        </span>
        <p className="max-w-md text-lg font-medium text-ink">
          Ainda não há partidas encerradas. Completa uma partida pra ver o
          histórico aqui.
        </p>
        <Link
          href="/players"
          className={buttonStyles({ variant: "default", className: "mt-2" })}
        >
          Ir ao lobby
        </Link>
      </div>
    );
  }

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="visible"
      className="flex flex-col gap-5"
    >
      {entries.map((m) => {
        const winnerLabel = m.winnerTeam === 1 ? "Time 1" : "Time 2";
        return (
          <motion.article
            key={m.id}
            variants={item}
            className="pop-card group p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
                    <Calendar className="h-4 w-4" />
                    {formatMatchWhen(m.completedAt)}
                  </span>
                  <span
                    className={cn(
                      "pop-chip -rotate-2 uppercase tracking-[0.08em] text-pure-white",
                      m.winnerTeam === 1 ? "bg-team-blue" : "bg-team-red",
                    )}
                  >
                    {winnerLabel} venceu
                  </span>
                  {m.gameMode === "draft" && (
                    <span className="pop-chip rotate-1 bg-tint-pink px-2.5 py-0.5 text-[10px] uppercase tracking-[0.08em]">
                      Draft
                    </span>
                  )}
                  {m.championsRandom && (
                    <span className="pop-chip -rotate-1 bg-tint-mint px-2.5 py-0.5 text-[10px] uppercase tracking-[0.08em]">
                      Aleatório
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  {m.mvpName ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-line bg-pop-yellow px-2.5 py-1 font-bold text-pure-black">
                      <Crown className="h-4 w-4 shrink-0" />
                      MVP: {m.mvpName}
                    </span>
                  ) : null}
                  {m.dudName ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-line bg-surface-2 px-2.5 py-1 font-bold text-ink">
                      <Skull className="h-4 w-4 shrink-0 text-pop-red" />
                      Pior: {m.dudName}
                    </span>
                  ) : null}
                </div>
              </div>
              <Link
                href={`/match/${m.id}`}
                className={buttonStyles({
                  variant: "outline",
                  size: "sm",
                  className: "shrink-0 gap-1 self-start",
                })}
              >
                Ver partida
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-5 grid gap-4 border-t-2 border-dashed border-line/25 pt-5 md:grid-cols-2">
              <TeamBlock
                label="Time 1"
                side="blue"
                names={m.team1Names}
                highlight={m.winnerTeam === 1}
              />
              <TeamBlock
                label="Time 2"
                side="red"
                names={m.team2Names}
                highlight={m.winnerTeam === 2}
              />
            </div>
          </motion.article>
        );
      })}
    </motion.div>
  );
}

function TeamBlock({
  label,
  side,
  names,
  highlight,
}: {
  label: string;
  side: "blue" | "red";
  names: string[];
  highlight: boolean;
}) {
  return (
    <div
      className={cn(
        "relative rounded-xl border-2 border-line px-4 py-3",
        side === "blue" ? "bg-tint-lilac" : "bg-tint-red",
        highlight ? "shadow-pop-sm" : "opacity-80",
      )}
    >
      <div
        className={cn(
          "mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]",
          side === "blue" ? "text-team-blue" : "text-team-red",
        )}
      >
        <Users className="h-3.5 w-3.5" />
        {label}
        {highlight ? (
          <span className="pop-chip ml-auto rotate-2 bg-pop-yellow px-2 py-0 text-[10px] text-pure-black">
            Vitória
          </span>
        ) : null}
      </div>
      <ul className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        {names.map((name, i) => (
          <li key={`${label}-${i}-${name}`}>{name}</li>
        ))}
      </ul>
    </div>
  );
}
