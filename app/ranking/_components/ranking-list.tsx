"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import type { Player } from "@/lib/db/schema";
import type { PlayerCareerStats } from "@/lib/queries/players";
import { playerProfilePath } from "@/lib/match/routes";
import {
  getPlayerRiotIdLabel,
  getPlayerSoloRankLabel,
} from "@/lib/riot/display";
import { Trophy } from "lucide-react";
import { ClownBadge } from "@/components/clown-badge";
import { cn } from "@/lib/utils";

export type RankingListPlayer = Player & { careerStats: PlayerCareerStats };

interface RankingListProps {
  players: RankingListPlayer[];
  clownPlayerId?: number | null;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const PODIUM_STYLES: Record<
  1 | 2 | 3,
  { card: string; order: string; avatar: string; label: string }
> = {
  1: {
    card: "bg-pop-yellow text-pure-black sm:-rotate-1 sm:pb-8 sm:pt-9",
    order: "sm:order-2",
    avatar: "h-24 w-24",
    label: "Rei do lobby",
  },
  2: {
    card: "bg-surface text-ink",
    order: "sm:order-1",
    avatar: "h-20 w-20",
    label: "Vice",
  },
  3: {
    card: "bg-tint-peach text-ink",
    order: "sm:order-3",
    avatar: "h-20 w-20",
    label: "Bronze honroso",
  },
};

function PlayerAvatar({
  player,
  className,
}: {
  player: RankingListPlayer;
  className?: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border-pop border-line bg-surface-2 ${className ?? ""}`}
    >
      {player.photoUrl ? (
        <Image
          src={player.photoUrl}
          alt={player.name}
          fill
          className="object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-display font-extrabold text-ink">
          {getInitials(player.name)}
        </div>
      )}
    </div>
  );
}

function PlayerSubtitle({ player }: { player: RankingListPlayer }) {
  const soloRank = getPlayerSoloRankLabel(player);
  const riotId = getPlayerRiotIdLabel(player);
  if (soloRank) {
    return <span className="truncate text-xs font-semibold opacity-75">{soloRank}</span>;
  }
  if (riotId) {
    return <span className="truncate text-xs font-medium opacity-60">{riotId}</span>;
  }
  return <span className="text-xs font-medium opacity-60">Ver perfil completo</span>;
}

function WinLossChips({ stats }: { stats: PlayerCareerStats }) {
  return (
    <div className="flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
      <span className="rounded-md border-2 border-line bg-tint-mint px-1.5 py-0.5 text-ink">
        {stats.wins}V
      </span>
      <span className="rounded-md border-2 border-line bg-tint-red px-1.5 py-0.5 text-ink">
        {stats.losses}D
      </span>
    </div>
  );
}

function StatusStickers({
  player,
  isClown,
}: {
  player: RankingListPlayer;
  isClown: boolean;
}) {
  const { mvpCount, dudCount } = player.careerStats;
  if (!isClown && mvpCount === 0 && dudCount === 0) {
    return <span className="text-xs text-muted">—</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {isClown ? (
        <span className="pop-chip -rotate-2 bg-pop-yellow px-2 py-0.5 text-[11px] text-pure-black">
          🤡 Palhaço da semana
        </span>
      ) : null}
      {mvpCount > 0 ? (
        <span className="pop-chip rotate-1 bg-tint-pink px-2 py-0.5 text-[11px]">
          MVP x{mvpCount}
        </span>
      ) : null}
      {dudCount > 0 ? (
        <span className="pop-chip -rotate-1 bg-surface-2 px-2 py-0.5 text-[11px]">
          Pior x{dudCount}
        </span>
      ) : null}
    </div>
  );
}

export function RankingList({ players, clownPlayerId = null }: RankingListProps) {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.35, ease: "easeOut" },
    },
  };

  if (players.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="pop-card flex flex-col items-center gap-4 bg-tint-yellow p-12 text-center"
      >
        <span className="pop-sticker h-20 w-20 -rotate-6 bg-surface">
          <Trophy className="h-9 w-9 text-ink" />
        </span>
        <p className="font-display text-xl font-extrabold tracking-tight text-ink">
          Ninguém jogou nesta season ainda.
        </p>
      </motion.div>
    );
  }

  const podium = players.slice(0, 3);
  const rest = players.slice(3);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="flex flex-col gap-8"
    >
      <div className="grid items-end gap-5 sm:grid-cols-3">
        {podium.map((player, index) => {
          const position = (index + 1) as 1 | 2 | 3;
          const styles = PODIUM_STYLES[position];
          const isClown = player.id === clownPlayerId;

          return (
            <motion.div
              key={player.id}
              variants={itemVariants}
              className={styles.order}
            >
              <Link
                href={playerProfilePath(player.id)}
                className={cn(
                  "pop-card pop-press relative flex flex-col items-center gap-3 px-5 py-6 text-center",
                  styles.card,
                )}
              >
                <span className="absolute left-4 top-3 font-display text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
                  {position}
                </span>
                <span
                  className={cn(
                    "pop-chip absolute right-3 top-3 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em]",
                    position === 1 ? "rotate-3 bg-surface text-ink" : "-rotate-2",
                  )}
                >
                  {styles.label}
                </span>

                <div className="relative mt-8">
                  {isClown ? <ClownBadge size="md" /> : null}
                  <PlayerAvatar
                    player={player}
                    className={cn(styles.avatar, "text-2xl")}
                  />
                </div>

                <div className="flex min-w-0 max-w-full flex-col items-center gap-0.5">
                  <h3 className="max-w-full truncate font-display text-2xl font-extrabold tracking-tight">
                    {player.name}
                  </h3>
                  {player.customTitle ? (
                    <span className="text-xs font-bold italic opacity-80">
                      “{player.customTitle}”
                    </span>
                  ) : null}
                  <PlayerSubtitle player={player} />
                </div>

                <div className="flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
                  <span className="rounded-md border-2 border-line bg-surface px-1.5 py-0.5 text-ink">
                    {player.careerStats.wins}V · {player.careerStats.losses}D
                  </span>
                  {player.careerStats.mvpCount > 0 ? (
                    <span className="rounded-md border-2 border-line bg-tint-pink px-1.5 py-0.5 text-ink">
                      MVP x{player.careerStats.mvpCount}
                    </span>
                  ) : null}
                </div>

                <div className="font-mono text-2xl font-extrabold tabular-nums">
                  {player.score}
                  <span className="ml-1 text-sm font-bold opacity-70">PDL</span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {rest.length > 0 ? (
        <motion.div variants={itemVariants} className="pop-card overflow-hidden">
          <div className="hidden grid-cols-[56px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,1.4fr)_96px] items-center gap-4 border-b-2 border-line bg-surface-2 px-5 py-3 text-xs font-bold uppercase tracking-[0.1em] text-muted md:grid">
            <span>#</span>
            <span>Jogador</span>
            <span>V / D</span>
            <span>Status</span>
            <span className="text-right">PDL</span>
          </div>

          <ul>
            {rest.map((player, index) => {
              const position = index + 4;
              const isClown = player.id === clownPlayerId;

              return (
                <motion.li
                  key={player.id}
                  variants={itemVariants}
                  className="border-t-2 border-line/15 first:border-t-0"
                >
                  <Link
                    href={playerProfilePath(player.id)}
                    className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-tint-yellow md:grid-cols-[56px_minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,1.4fr)_96px] md:gap-4 md:px-5"
                  >
                    <span className="font-mono text-lg font-bold tabular-nums text-muted">
                      {String(position).padStart(2, "0")}
                    </span>

                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative">
                        {isClown ? <ClownBadge size="sm" /> : null}
                        <PlayerAvatar player={player} className="h-11 w-11 text-sm" />
                      </div>
                      <div className="flex min-w-0 flex-col text-ink">
                        <span className="truncate font-display text-lg font-extrabold leading-tight tracking-tight">
                          {player.name}
                        </span>
                        {player.customTitle ? (
                          <span className="truncate text-xs font-bold italic text-primary">
                            “{player.customTitle}”
                          </span>
                        ) : (
                          <PlayerSubtitle player={player} />
                        )}
                        <div className="mt-1 md:hidden">
                          <WinLossChips stats={player.careerStats} />
                        </div>
                      </div>
                    </div>

                    <div className="hidden md:block">
                      <WinLossChips stats={player.careerStats} />
                    </div>

                    <div className="hidden md:block">
                      <StatusStickers player={player} isClown={isClown} />
                    </div>

                    <span className="text-right font-mono text-lg font-extrabold tabular-nums text-ink">
                      {player.score}
                      <span className="ml-1 text-xs font-bold text-muted">PDL</span>
                    </span>
                  </Link>
                </motion.li>
              );
            })}
          </ul>
        </motion.div>
      ) : null}
    </motion.div>
  );
}
