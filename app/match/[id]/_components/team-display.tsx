"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ElectricBorder } from "@/components/electric-border";
import { PoopStreakBorder } from "@/components/poop-streak-border";
import { cn } from "@/lib/utils";
import type { MatchTeamPlayer, MatchWithTeams } from "@/lib/queries/players";
import { MatchPlayerProfileModal } from "./match-player-profile-modal";
import { ClownBadge } from "@/components/clown-badge";

/** Vitórias seguidas mínimas para ativar a borda elétrica (dourada). */
const WIN_STREAK_FOR_ELECTRIC_BORDER = 3;

/** Derrotas seguidas mínimas para a “borda cocô”. */
const LOSS_STREAK_FOR_POOP_BORDER = 3;

/**
 * `NEXT_PUBLIC_WIN_STREAK_BORDER_DEMO=1` — força a borda no 1.º jogador do time azul (topo), para testar o efeito sem precisar de sequência real.
 */
function showElectricWinStreakBorder(
  player: MatchTeamPlayer,
  team: 1 | 2,
  index: number,
): boolean {
  const demoForced =
    process.env.NEXT_PUBLIC_WIN_STREAK_BORDER_DEMO === "1";
  if (demoForced && team === 1 && index === 0) {
    return true;
  }
  return player.winStreak >= WIN_STREAK_FOR_ELECTRIC_BORDER;
}

/**
 * Borda cocô: perdedor em série. Vitória elétrica tem prioridade se empate impossível na prática.
 * `NEXT_PUBLIC_LOSS_STREAK_BORDER_DEMO=1` — força no 1.º jogador do time vermelho (topo).
 */
function showPoopLossStreakBorder(
  player: MatchTeamPlayer,
  team: 1 | 2,
  index: number,
  hasElectricBorder: boolean,
): boolean {
  if (hasElectricBorder) {
    return false;
  }
  const demoForced =
    process.env.NEXT_PUBLIC_LOSS_STREAK_BORDER_DEMO === "1";
  if (demoForced && team === 2 && index === 0) {
    return true;
  }
  return player.lossStreak >= LOSS_STREAK_FOR_POOP_BORDER;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const cardVariants = {
  hidden: (direction: "top" | "bottom") => ({
    opacity: 0,
    y: direction === "top" ? -40 : 40,
  }),
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: "easeOut" },
  },
};

type RoleKey = "top" | "jungle" | "mid" | "adc" | "sup";

const ROLE_ORDER: RoleKey[] = ["top", "jungle", "mid", "adc", "sup"];

const ROLE_INFO: Record<
  RoleKey,
  {
    label: string;
    icon: string;
  }
> = {
  top: { label: "Topo", icon: "/top.png" },
  jungle: { label: "Selva", icon: "/jungle.png" },
  mid: { label: "Meio", icon: "/mid.png" },
  adc: { label: "Atirador", icon: "/adc.png" },
  sup: { label: "Suporte", icon: "/sup.png" },
};

interface LolPlayerCardProps {
  player: MatchTeamPlayer;
  team: 1 | 2;
  index: number;
  poopRoastWord?: string;
  isClown?: boolean;
  onOpenProfile: (player: MatchTeamPlayer) => void;
}

function LolPlayerCard({
  player,
  team,
  index,
  poopRoastWord,
  isClown = false,
  onOpenProfile,
}: LolPlayerCardProps) {
  const isBlueSide = team === 1;
  const sideTint = isBlueSide ? "bg-tint-lilac" : "bg-tint-red";
  const role = ROLE_ORDER[index] ?? null;
  const roleInfo = role ? ROLE_INFO[role] : null;

  const electricBorder = showElectricWinStreakBorder(player, team, index);
  const poopBorder = showPoopLossStreakBorder(player, team, index, electricBorder);

  const cardSurfaceClass = cn(
    "group relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-pop border-pop border-line text-ink",
    sideTint,
    electricBorder || poopBorder ? "shadow-none" : "shadow-pop",
    player.isWinner &&
      !electricBorder &&
      !poopBorder &&
      "ring-4 ring-pop-yellow ring-offset-2 ring-offset-surface",
    "transition-transform duration-150 hover:-translate-y-1",
  );

  const cardBody = (
    <>
      <div className="relative flex-1 overflow-hidden border-b-pop border-line">
        {player.isMvp && (
          <div className="pop-chip absolute left-2.5 top-2.5 z-20 -rotate-3 bg-pop-yellow px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-pure-black shadow-pop-sm">
            MVP
          </div>
        )}
        {player.isDud && (
          <div className="pop-chip absolute left-2.5 top-2.5 z-20 rotate-2 bg-pop-red px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-pure-white shadow-pop-sm">
            Pior
          </div>
        )}
        {player.bravura && !player.isMvp && !player.isDud ? (
          <div className="pop-chip absolute left-2.5 top-2.5 z-20 -rotate-2 bg-tint-peach px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-ink shadow-pop-sm">
            Bravura
          </div>
        ) : null}
        {player.bravura && (player.isMvp || player.isDud) ? (
          <div className="pop-chip absolute left-2.5 top-10 z-20 rotate-2 bg-tint-peach px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-ink shadow-pop-sm">
            Bravura
          </div>
        ) : null}
        {electricBorder && player.winStreak >= WIN_STREAK_FOR_ELECTRIC_BORDER ? (
          <div className="pop-chip absolute bottom-2.5 left-2.5 z-20 max-w-[calc(100%-1.25rem)] -rotate-2 bg-pop-orange px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-pure-black shadow-pop-sm">
            <span className="font-mono tabular-nums">{player.winStreak}</span>{" "}
            vitórias seguidas
          </div>
        ) : null}
        {electricBorder &&
        process.env.NEXT_PUBLIC_WIN_STREAK_BORDER_DEMO === "1" &&
        team === 1 &&
        index === 0 &&
        player.winStreak < WIN_STREAK_FOR_ELECTRIC_BORDER ? (
          <div className="pop-chip absolute bottom-2.5 left-2.5 z-20 bg-surface px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-ink">
            Preview borda (demo)
          </div>
        ) : null}
        {poopBorder && player.lossStreak >= LOSS_STREAK_FOR_POOP_BORDER ? (
          <div className="absolute bottom-2.5 left-2.5 z-20 max-w-[calc(100%-1.25rem)] rotate-1 rounded-lg border-2 border-line bg-surface px-2 py-1 text-[9px] leading-tight text-ink shadow-pop-sm">
            <span className="font-bold">
              💩 <span className="font-mono tabular-nums">{player.lossStreak}</span>{" "}
              derrotas seguidas
            </span>
            <span className="mt-0.5 block text-[8px] leading-snug text-muted">
              Amuleto Confirmado ·{" "}
              <span className="font-bold text-ink">
                {poopRoastWord ?? "—"}
              </span>
            </span>
          </div>
        ) : null}
        {poopBorder &&
        process.env.NEXT_PUBLIC_LOSS_STREAK_BORDER_DEMO === "1" &&
        team === 2 &&
        index === 0 &&
        player.lossStreak < LOSS_STREAK_FOR_POOP_BORDER ? (
          <div className="absolute bottom-2.5 left-2.5 z-20 max-w-[calc(100%-1.25rem)] rounded-lg border-2 border-line bg-surface px-2 py-1 text-[9px] text-ink">
            Preview cocô (demo) — borda de derrota
          </div>
        ) : null}
        {roleInfo && (
          <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5 rounded-full border-2 border-line bg-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-ink">
            <Image
              src={roleInfo.icon}
              alt={roleInfo.label}
              width={16}
              height={16}
              className="h-4 w-4 object-contain"
            />
            <span className="hidden sm:inline">{roleInfo.label}</span>
          </div>
        )}
        {player.photoUrl ? (
          <Image
            src={player.photoUrl}
            alt={player.name}
            fill
            priority
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-4xl font-extrabold text-ink/40">
            {getInitials(player.name)}
          </div>
        )}
        {isClown ? (
          <div className="absolute bottom-12 right-6 z-20">
            <ClownBadge size="md" />
          </div>
        ) : null}
      </div>

      <div className="relative z-10 flex flex-col gap-1 bg-surface px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-display text-sm font-extrabold tracking-tight text-ink">
            {player.name}
          </span>
          <span
            className={cn(
              "shrink-0 rounded-full border-2 border-line px-1.5 text-[9px] font-bold uppercase tracking-[0.08em] text-pure-white",
              isBlueSide ? "bg-team-blue" : "bg-team-red",
            )}
          >
            {isBlueSide ? "Blue" : "Red"}
          </span>
        </div>
        {player.championName ? (
          <p
            className={cn(
              "line-clamp-2 text-[11px] font-bold leading-snug",
              isBlueSide ? "text-team-blue" : "text-team-red",
            )}
          >
            {player.championName}
          </p>
        ) : null}
        <div className="flex items-end justify-between gap-2 text-[11px]">
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">
              PDLs
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-ink">
              {player.score}
            </span>
          </div>
          {player.kills != null &&
          player.deaths != null &&
          player.assists != null ? (
            <span className="font-mono text-[11px] font-bold tabular-nums text-ink">
              {player.kills}/{player.deaths}/{player.assists}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );

  return (
    <motion.button
      type="button"
      layout
      custom={isBlueSide ? "top" : "bottom"}
      initial="hidden"
      animate="visible"
      variants={cardVariants}
      transition={{ delay: index * 0.06 }}
      className="h-[280px] w-[168px] shrink-0 text-left"
      onClick={() => onOpenProfile(player)}
    >
      {electricBorder ? (
        <ElectricBorder borderRadius={18} className="h-full w-full">
          <div className={cardSurfaceClass}>{cardBody}</div>
        </ElectricBorder>
      ) : poopBorder ? (
        <PoopStreakBorder className="h-full w-full">
          <div className={cardSurfaceClass}>{cardBody}</div>
        </PoopStreakBorder>
      ) : (
        <div className={cardSurfaceClass}>{cardBody}</div>
      )}
    </motion.button>
  );
}

interface TeamDisplayProps {
  match: MatchWithTeams;
  /** Palavra “amuleto” por jogador (só quem tem 3+ derrotas seguidas). */
  poopRoastByPlayerId: Record<number, string>;
  clownPlayerId?: number | null;
}

export function TeamDisplay({
  match,
  poopRoastByPlayerId,
  clownPlayerId = null,
}: TeamDisplayProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<MatchTeamPlayer | null>(
    null,
  );

  return (
    <div className="pop-card relative flex flex-col gap-8 p-6">
      {match.selectedCard ? (
        <div className="overflow-hidden rounded-pop border-pop border-line bg-tint-yellow shadow-pop-sm">
          {match.selectedCard.imageUrl ? (
            <div className="relative aspect-[21/9] max-h-40 w-full overflow-hidden border-b-pop border-line bg-surface-2 sm:max-h-48">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={match.selectedCard.imageUrl}
                alt={match.selectedCard.title}
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}
          <div className="p-4">
            <span className="pop-chip -rotate-2 bg-surface px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em]">
              🃏 Cartinha da partida
            </span>
            <h3 className="mt-2 font-display text-xl font-extrabold tracking-tight text-ink">
              {match.selectedCard.title}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-ink/75">
              {match.selectedCard.description}
            </p>
          </div>
        </div>
      ) : null}
      <header className="flex flex-col items-center gap-2 text-center">
        <span className="pop-eyebrow">Campos da Justiça</span>
        <h2 className="font-display text-4xl font-extrabold tracking-tight text-ink">
          Summoner&apos;s Rift
        </h2>
        {match.championsRandom && (
          <span className="pop-chip mt-1 rotate-1 bg-tint-lilac text-[10px] uppercase tracking-[0.1em]">
            Campeões aleatórios por rota
          </span>
        )}
        {match.winnerTeam && (
          <span className="pop-chip mt-1 -rotate-2 bg-pop-yellow text-xs uppercase tracking-[0.1em] text-pure-black shadow-pop-sm">
            🏆 Time {match.winnerTeam} vitorioso
          </span>
        )}
      </header>

      <div className="relative flex flex-col gap-12">
        <div className="flex items-center justify-between gap-4 overflow-x-auto px-2 pb-3 pt-5">
          {match.teams[1].map((player, index) => (
            <LolPlayerCard
              key={`team1-${player.playerId}`}
              player={player}
              team={1}
              index={index}
              poopRoastWord={poopRoastByPlayerId[player.playerId]}
              isClown={player.playerId === clownPlayerId}
              onOpenProfile={setSelectedPlayer}
            />
          ))}
        </div>

        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <span className="pop-sticker h-16 w-16 -rotate-6 bg-primary text-2xl text-pure-white">
            VS
          </span>
        </div>

        <div className="flex items-center justify-between gap-4 overflow-x-auto px-2 pb-3 pt-5">
          {match.teams[2].map((player, index) => (
            <LolPlayerCard
              key={`team2-${player.playerId}`}
              player={player}
              team={2}
              index={index}
              poopRoastWord={poopRoastByPlayerId[player.playerId]}
              isClown={player.playerId === clownPlayerId}
              onOpenProfile={setSelectedPlayer}
            />
          ))}
        </div>

        <MatchPlayerProfileModal
          player={selectedPlayer}
          isClown={selectedPlayer?.playerId === clownPlayerId}
          onClose={() => setSelectedPlayer(null)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t-2 border-dashed border-line/30 pt-4 text-xs text-muted">
        <span>PDLs exibem a pontuação acumulada de cada invocador.</span>
        {match.completedAt && (
          <span>
            Partida encerrada em{" "}
            {new Intl.DateTimeFormat("pt-BR", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(match.completedAt)}
          </span>
        )}
      </div>
    </div>
  );
}
