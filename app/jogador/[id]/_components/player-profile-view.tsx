"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { buttonStyles } from "@/components/ui/button-styles";
import { PlayerRiotStats } from "@/components/player-riot-stats";
import { ClownBadge } from "@/components/clown-badge";
import type { PlayerProfile } from "@/lib/queries/player-profile";
import {
  getPlayerRiotIdLabel,
  getPlayerSoloRankLabel,
} from "@/lib/riot/display";
import { ProfileBackground } from "./profile-background";
import { ProfileRiotActions } from "./profile-riot-actions";
import {
  ArrowLeft,
  Crown,
  Frown,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

type Theme = {
  eyebrow: string;
  /** Cor de destaque para números/texto sobre superfície. */
  accent: string;
  /** Sticker do eyebrow. */
  badge: string;
  /** Preenchimento do aro do avatar. */
  ring: string;
};

function themeForRank(position: number): Theme {
  if (position === 1) {
    return {
      eyebrow: "Lenda da Person",
      accent: "text-primary",
      badge: "bg-pop-yellow text-pure-black",
      ring: "bg-pop-yellow",
    };
  }
  if (position === 2) {
    return {
      eyebrow: "Elite da mesa",
      accent: "text-accent",
      badge: "bg-tint-lilac text-ink",
      ring: "bg-tint-lilac",
    };
  }
  if (position === 3) {
    return {
      eyebrow: "Pódio de bronze",
      accent: "text-pop-orange",
      badge: "bg-tint-peach text-ink",
      ring: "bg-tint-peach",
    };
  }
  return {
    eyebrow: `Summoner #${position}`,
    accent: "text-primary",
    badge: "bg-tint-mint text-ink",
    ring: "bg-surface",
  };
}

type PlayerProfileViewProps = {
  profile: PlayerProfile;
};

export function PlayerProfileView({ profile }: PlayerProfileViewProps) {
  const {
    player,
    rankPosition,
    totalPlayers,
    careerStats,
    currentSeasonId,
    isWeeklyClown,
  } = profile;
  const theme = themeForRank(rankPosition);
  const isChampion = rankPosition === 1;
  const riotId = getPlayerRiotIdLabel(player);
  const soloRank = getPlayerSoloRankLabel(player);
  const games = careerStats.wins + careerStats.losses;
  const personWr =
    games > 0
      ? Math.round((careerStats.wins / games) * 1000) / 10
      : null;

  return (
    <div className="relative isolate min-h-dvh overflow-x-hidden">
      <ProfileBackground
        playerId={player.id}
        rankPosition={rankPosition}
        isWeeklyClown={isWeeklyClown}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 pb-28 pt-8">
        <Link
          href="/ranking"
          className={buttonStyles({
            variant: "outline",
            size: "sm",
            className: "w-fit gap-2",
          })}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao ranking
        </Link>

        <motion.section
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="pop-card relative mt-20 p-6 pt-0 shadow-pop-lg sm:mt-24 sm:p-10 sm:pt-0"
        >
          <div className="flex flex-col items-center gap-6 text-center">
            <div className="relative -mt-20 sm:-mt-24">
              {isWeeklyClown ? (
                <ClownBadge size="lg" />
              ) : isChampion ? (
                <motion.div
                  className="absolute -top-8 left-1/2 z-10 -ml-7 sm:-top-9 sm:-ml-8"
                  animate={{ y: [0, -4, 0], rotate: [-10, -4, -10] }}
                  transition={{
                    duration: 2.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  aria-hidden
                >
                  <span className="pop-sticker h-14 w-14 bg-pop-yellow sm:h-16 sm:w-16">
                    <Crown
                      className="h-7 w-7 text-pure-black sm:h-8 sm:w-8"
                      fill="currentColor"
                      strokeWidth={1.5}
                    />
                  </span>
                </motion.div>
              ) : null}

              <div
                className={`rounded-full border-pop border-line p-1.5 shadow-pop ${theme.ring}`}
              >
                <div className="relative h-40 w-40 overflow-hidden rounded-full border-pop border-line bg-surface-2 sm:h-48 sm:w-48">
                  {player.photoUrl ? (
                    <Image
                      src={player.photoUrl}
                      alt={player.name}
                      fill
                      className="object-cover"
                      priority
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-5xl font-extrabold text-ink">
                      {getInitials(player.name)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <span
              className={`pop-chip -rotate-2 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] shadow-pop-sm ${theme.badge}`}
            >
              {rankPosition <= 3 ? (
                <Trophy className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {theme.eyebrow}
            </span>

            <div className="flex flex-col items-center gap-2">
              <h1 className="font-display text-5xl font-extrabold tracking-tight text-ink sm:text-7xl">
                {player.name}
              </h1>
              {isWeeklyClown ? (
                <p className="pop-chip rotate-2 bg-pop-red text-xs uppercase tracking-[0.14em] text-pure-white">
                  🤡 Palhaço da semana
                </p>
              ) : null}
              {player.customTitle ? (
                <p className="text-base font-bold italic text-primary">
                  “{player.customTitle}”
                </p>
              ) : null}
              {riotId ? (
                <p className="font-mono text-sm font-medium text-muted">{riotId}</p>
              ) : (
                <p className="text-sm text-muted/70">Riot ID não vinculado</p>
              )}
              {soloRank ? (
                <p className={`text-sm font-bold ${theme.accent}`}>{soloRank}</p>
              ) : null}
            </div>

            <div className="grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-4">
              <HeroMetric
                label="PDL"
                value={String(player.score)}
                tone={isChampion ? "bg-pop-yellow text-pure-black" : "bg-tint-yellow text-ink"}
              />
              <HeroMetric
                label="Ranking"
                value={`#${rankPosition}`}
                hint={`de ${totalPlayers}`}
                tone="bg-tint-lilac text-ink"
              />
              <HeroMetric
                label="Partidas"
                value={String(games)}
                hint={personWr != null ? `${personWr}% WR` : undefined}
                tone="bg-tint-mint text-ink"
              />
            </div>

            <ProfileRiotActions
              playerId={player.id}
              hasRiotId={Boolean(riotId)}
            />

            {currentSeasonId ? (
              <Link
                href={`/temporadas/${currentSeasonId}/retrospectiva/${player.id}`}
                className={buttonStyles({
                  variant: "default",
                  className: "gap-2",
                })}
              >
                <Sparkles className="h-4 w-4" />
                Minha retrospectiva
              </Link>
            ) : null}
          </div>
        </motion.section>

        <div className="grid gap-6 lg:grid-cols-2">
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="pop-card p-5 sm:p-6"
          >
            <h2 className="mb-4 font-display text-2xl font-extrabold tracking-tight text-ink">
              Temporada Person
            </h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <StatTile
                icon={<TrendingUp className="h-4 w-4 text-pop-green" />}
                label="Vitórias"
                value={String(careerStats.wins)}
                tone="bg-tint-mint"
              />
              <StatTile
                icon={<TrendingDown className="h-4 w-4 text-pop-red" />}
                label="Derrotas"
                value={String(careerStats.losses)}
                tone="bg-tint-red"
              />
              <StatTile
                icon={<Star className="h-4 w-4 text-primary" />}
                label="MVPs"
                value={String(careerStats.mvpCount)}
                tone="bg-tint-pink"
              />
              <StatTile
                icon={<Frown className="h-4 w-4 text-pop-orange" />}
                label="Pior da partida"
                value={String(careerStats.dudCount)}
                tone="bg-tint-peach"
              />
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="pop-card p-4 sm:p-5"
          >
            <PlayerRiotStats player={player} />
          </motion.section>
        </div>
      </div>
    </div>
  );
}

function HeroMetric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone: string;
}) {
  return (
    <div className={`rounded-xl border-pop border-line px-3 py-4 shadow-pop-sm ${tone}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-70">
        {label}
      </p>
      <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums sm:text-3xl">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-[11px] font-semibold opacity-70">{hint}</p>
      ) : null}
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border-2 border-line px-3 py-2.5 ${tone}`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-line bg-surface">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/70">
          {label}
        </p>
        <p className="font-mono text-lg font-extrabold tabular-nums text-ink">
          {value}
        </p>
      </div>
    </div>
  );
}
