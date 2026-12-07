"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { MatchTeamPlayer } from "@/lib/queries/players";
import { playerProfilePath } from "@/lib/match/routes";
import {
  formatSoloRank,
  formatRiotId,
  soloWinrate,
} from "@/lib/riot/client";
import { ArrowRight, X } from "lucide-react";
import { ClownBadge } from "@/components/clown-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MatchPlayerProfileModalProps = {
  player: MatchTeamPlayer | null;
  isClown?: boolean;
  onClose: () => void;
};

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function MatchPlayerProfileModal({
  player,
  isClown = false,
  onClose,
}: MatchPlayerProfileModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const riotId =
    player?.riotGameName && player?.riotTagLine
      ? formatRiotId(player.riotGameName, player.riotTagLine)
      : null;
  const soloRank = player
    ? formatSoloRank(
        player.riotSoloTier,
        player.riotSoloRank,
        player.riotSoloLp,
      )
    : null;
  const wr = player
    ? soloWinrate(player.riotSoloWins, player.riotSoloLosses)
    : null;
  const champs = player?.riotTopChampions ?? [];

  if (!mounted) return null;

  const isBlueSide = player?.team === 1;
  const title = player
    ? isClown
      ? "🤡 Palhaço da semana"
      : soloRank ??
        (player.championName
          ? `Jogando de ${player.championName}`
          : "Person dos Crias")
    : "";
  const handle = player
    ? riotId?.replace("#", "") ??
      player.name.toLowerCase().replace(/\s+/g, "")
    : "";
  const hasKda =
    player != null &&
    player.kills != null &&
    player.deaths != null &&
    player.assists != null;

  return createPortal(
    <AnimatePresence>
      {player ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96, rotate: -1 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", damping: 22, stiffness: 220 }}
            onClick={(e) => e.stopPropagation()}
            className="pop-card relative flex max-h-[92vh] w-full max-w-sm flex-col overflow-y-auto shadow-pop-lg"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 z-30 grid h-9 w-9 place-items-center rounded-full border-2 border-line bg-surface text-ink shadow-pop-sm transition hover:bg-tint-yellow"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>

            <div
              className={cn(
                "relative flex flex-col items-center gap-4 border-b-pop border-line px-6 pb-5 pt-10",
                isBlueSide ? "bg-tint-lilac" : "bg-tint-red",
              )}
            >
              <span
                className={cn(
                  "pop-chip absolute left-3 top-3 -rotate-3 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-pure-white",
                  isBlueSide ? "bg-team-blue" : "bg-team-red",
                )}
              >
                {isBlueSide ? "Blue side" : "Red side"}
              </span>
              <div className="relative">
                {isClown ? <ClownBadge size="lg" /> : null}
                <div className="relative h-36 w-36 rotate-2 overflow-hidden rounded-pop border-pop border-line bg-surface-2 shadow-pop">
                  {player.photoUrl ? (
                    <Image
                      src={player.photoUrl}
                      alt={player.name}
                      fill
                      sizes="144px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-4xl font-extrabold text-ink/40">
                      {getInitials(player.name)}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-center gap-1 text-center">
                <h3 className="font-display text-3xl font-extrabold leading-none tracking-tight text-ink">
                  {player.name}
                </h3>
                <p className="font-mono text-xs text-ink/70">@{handle}</p>
              </div>
              <span className="pop-chip rotate-1 bg-pop-yellow text-pure-black shadow-pop-sm">
                {title}
              </span>
            </div>

            <div className="flex flex-col gap-4 p-5">
              <div className="flex flex-wrap justify-center gap-2">
                {hasKda ? (
                  <span className="pop-chip bg-tint-mint">
                    Partida
                    <span className="font-mono tabular-nums">
                      {player.kills}/{player.deaths}/{player.assists}
                    </span>
                  </span>
                ) : null}
                {wr != null ? (
                  <span
                    className={cn(
                      "pop-chip",
                      wr >= 50 ? "bg-tint-mint" : "bg-tint-peach",
                    )}
                  >
                    WR Solo
                    <span className="font-mono tabular-nums">{wr}%</span>
                  </span>
                ) : null}
                <span className="pop-chip">
                  PDLs
                  <span className="font-mono tabular-nums">{player.score}</span>
                </span>
                {!hasKda && wr == null ? (
                  <span className="pop-chip bg-surface-2">
                    {riotId ? "Conta Riot vinculada" : "Sem Riot ID"}
                  </span>
                ) : null}
              </div>

              {champs.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="pop-eyebrow text-center">Maestrias</span>
                  <div className="grid grid-cols-3 gap-2">
                    {champs.slice(0, 3).map((champ) => (
                      <div
                        key={champ.championId}
                        className="flex flex-col items-center gap-1 rounded-xl border-2 border-line bg-surface-2 p-2 text-center"
                      >
                        {champ.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={champ.icon}
                            alt={champ.name}
                            className="h-10 w-10 rounded-lg border-2 border-line object-cover"
                          />
                        ) : (
                          <div className="grid h-10 w-10 place-items-center rounded-lg border-2 border-line bg-surface font-display text-sm font-extrabold text-ink/50">
                            {champ.name.slice(0, 2)}
                          </div>
                        )}
                        <span className="w-full truncate text-[11px] font-bold text-ink">
                          {champ.name}
                        </span>
                        <span className="font-mono text-[10px] tabular-nums text-muted">
                          M{champ.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-center text-xs text-muted">
                  Sem maestrias sincronizadas. Vincule o Riot ID no perfil e
                  atualize as stats.
                </p>
              )}

              <Button
                type="button"
                onClick={() => {
                  onClose();
                  router.push(playerProfilePath(player.playerId));
                }}
                className="w-full"
              >
                Ver perfil completo
                <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="text-center text-[11px] text-muted">
                Clique fora para fechar
              </p>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
