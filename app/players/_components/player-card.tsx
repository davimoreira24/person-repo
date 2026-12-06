"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Player } from "@/lib/db/schema";
import { playerProfilePath } from "@/lib/match/routes";
import { getPlayerRiotIdLabel } from "@/lib/riot/display";
import { UserRound } from "lucide-react";

interface PlayerCardProps {
  player: Player;
  isSelected: boolean;
  disabled?: boolean;
  onToggle: (playerId: number) => void;
  onEditScore: (player: Player) => void;
  variant?: "grid" | "modal";
  highlight?: "gold" | "silver" | "bronze" | null;
}

export function PlayerCard({
  player,
  isSelected,
  disabled,
  onToggle,
  onEditScore,
  variant = "grid",
  highlight = null,
}: PlayerCardProps) {
  const riotId = getPlayerRiotIdLabel(player);

  const highlightClasses =
    highlight === "gold"
      ? "bg-tint-yellow shadow-pop-lg"
      : highlight === "silver"
        ? "bg-surface-2 shadow-pop-lg"
        : highlight === "bronze"
          ? "bg-tint-peach shadow-pop-lg"
          : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={cn(
        "relative flex min-w-[260px] flex-col gap-4 rounded-pop border-pop border-line bg-surface p-5 shadow-pop transition-[transform,box-shadow,background-color] duration-100 hover:-translate-x-px hover:-translate-y-px hover:shadow-pop-lg sm:min-w-[300px]",
        variant === "modal" && "min-w-0 sm:min-w-0 bg-surface-2",
        isSelected && "bg-tint-mint",
        highlightClasses,
      )}
    >
      {isSelected ? (
        <span className="pop-sticker absolute -right-2 -top-3 h-9 w-9 rotate-6 bg-pop-green text-base text-pure-white shadow-pop-sm">
          ✓
        </span>
      ) : null}
      <div className="flex items-center gap-4">
        <Avatar src={player.photoUrl ?? undefined} alt={player.name} size="md" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="break-words font-display text-lg font-extrabold leading-tight tracking-tight text-ink">
            {player.name}
          </span>
          {riotId ? (
            <span className="truncate font-mono text-[11px] text-muted">
              {riotId}
            </span>
          ) : null}
          <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
            PDL
            <button
              type="button"
              onClick={() => onEditScore(player)}
              className="rounded-lg border-2 border-line bg-pop-yellow px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-pure-black shadow-pop-sm transition-transform hover:-rotate-2 active:translate-x-px active:translate-y-px active:shadow-none"
            >
              {player.score}
            </button>
          </span>
        </div>
        <button
          type="button"
          disabled={disabled && !isSelected}
          onClick={() => onToggle(player.id)}
          className={cn(
            "shrink-0 rounded-xl border-2 border-line px-3 py-1.5 text-xs font-bold shadow-pop-sm transition-[transform,box-shadow] duration-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
            isSelected
              ? "bg-pop-green text-pure-white"
              : "bg-surface text-ink hover:bg-tint-yellow",
            disabled && !isSelected && "pointer-events-none opacity-40",
          )}
        >
          {isSelected ? "Selecionado" : "Selecionar"}
        </button>
      </div>

      <Link
        href={playerProfilePath(player.id)}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line/40 px-3 py-1.5 text-xs font-bold text-muted transition hover:border-solid hover:border-line hover:bg-tint-lilac hover:text-ink"
      >
        <UserRound className="h-3.5 w-3.5" />
        Ver perfil
      </Link>
    </motion.div>
  );
}
