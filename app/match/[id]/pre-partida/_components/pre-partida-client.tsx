"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  finalizePreMatchLoadoutAction,
  type BravuraRevealRow,
} from "@/app/actions/pre-match-actions";
import { unwrapAction } from "@/lib/actions/result";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { BRAVURA_WIN_BONUS } from "@/lib/match/bravura";
import type { PreMatchLoadout } from "@/lib/queries/pre-match";
import type { ChallengeStatus } from "@/lib/queries/challenge";
import { PrePartidaChallengePanel } from "./pre-partida-challenge-panel";
import { Loader2, Shield, Sparkles, Swords, Zap } from "lucide-react";

const LANE_ICONS: Record<number, string> = {
  0: "/top.png",
  1: "/jungle.png",
  2: "/mid.png",
  3: "/adc.png",
  4: "/sup.png",
};

type PrePartidaClientProps = {
  loadout: PreMatchLoadout;
  challengeStatus: ChallengeStatus;
};

export function PrePartidaClient({
  loadout,
  challengeStatus,
}: PrePartidaClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bravuraIds, setBravuraIds] = useState<Set<number>>(() => new Set());
  const [revealPhase, setRevealPhase] = useState<"idle" | "spinning" | "done">(
    "idle",
  );
  const [revealed, setRevealed] = useState<BravuraRevealRow[]>([]);

  const bravuraAvailable = !loadout.championsRandom;
  const bravuraCount = bravuraIds.size;

  const toggleBravura = (playerId: number) => {
    if (!bravuraAvailable || isPending) return;
    setBravuraIds((prev) => {
      const next = new Set(prev);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        next.add(playerId);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const result = await unwrapAction(
          finalizePreMatchLoadoutAction({
            matchId: loadout.matchId,
            bravuraPlayerIds: bravuraAvailable ? [...bravuraIds] : [],
          }),
        );

        if (result.revealed.length > 0) {
          setRevealed(result.revealed);
          setRevealPhase("spinning");
          window.setTimeout(() => setRevealPhase("done"), 2200);
          window.setTimeout(() => {
            router.push(`/match/${loadout.matchId}`);
          }, 4200);
          return;
        }

        router.push(`/match/${loadout.matchId}`);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível confirmar a pré-partida.",
        );
      }
    });
  };

  return (
    <div className="pop-card relative min-h-[80vh] overflow-hidden">

      <AnimatePresence mode="wait">
        {revealPhase !== "idle" ? (
          <BravuraRevealScreen
            key="reveal"
            phase={revealPhase}
            rows={revealed}
          />
        ) : (
          <motion.div
            key="loadout"
            className="relative flex flex-col gap-8 p-6 sm:p-10"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
          >
            <header className="flex flex-col items-center gap-3 text-center">
              <motion.div
                className="pop-chip -rotate-2 bg-pop-yellow px-4 py-1.5 text-[11px] uppercase tracking-[0.12em] text-pure-black shadow-pop-sm"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Pré-partida
              </motion.div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
                Bravura dos{" "}
                <span className="inline-block rotate-2 rounded-xl border-pop border-line bg-primary px-2 text-pure-white shadow-pop">
                  crias
                </span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted">
                Marque quem aceita a{" "}
                <span className="font-bold text-primary">Carta de Bravura</span>: campeão
                aleatório na rota dele (Meraki). Quem vencer ganha{" "}
                <span className="font-mono font-bold text-primary">+{BRAVURA_WIN_BONUS} PDL</span>{" "}
                extra além do time.
              </p>
              {loadout.gameMode === "draft" ? (
                <span className="pop-chip rotate-1 bg-tint-pink text-[10px] uppercase tracking-[0.1em]">
                  Modo Draft
                </span>
              ) : null}
              {loadout.championsRandom ? (
                <div className="mt-1 max-w-lg rounded-xl border-2 border-line bg-tint-lilac px-4 py-3 text-xs leading-relaxed text-ink">
                  A lobby já tem <strong>Campeões aleatórios</strong> para todos
                  — Bravura fica indisponível nesta partida. Confirme para ir ao
                  campo.
                </div>
              ) : null}
              {loadout.selectedCard ? (
                <div className="mt-2 flex max-w-md -rotate-1 items-center gap-3 rounded-pop border-pop border-line bg-tint-yellow px-4 py-3 text-left shadow-pop-sm">
                  {loadout.selectedCard.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={loadout.selectedCard.imageUrl}
                      alt=""
                      className="h-14 w-20 shrink-0 rounded-lg border-2 border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border-2 border-line bg-primary text-pure-white">
                      <Swords className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
                      🃏 Carta da partida
                    </p>
                    <p className="truncate font-display font-extrabold text-ink">
                      {loadout.selectedCard.title}
                    </p>
                  </div>
                </div>
              ) : null}
            </header>

            <PrePartidaChallengePanel
              matchId={loadout.matchId}
              initialStatus={challengeStatus}
            />

            <div className="grid gap-6 lg:grid-cols-2">
              <TeamLoadoutColumn
                label="Time 1"
                accent="primary"
                players={loadout.teams[1]}
                bravuraIds={bravuraIds}
                bravuraAvailable={bravuraAvailable}
                onToggle={toggleBravura}
                disabled={isPending}
              />
              <TeamLoadoutColumn
                label="Time 2"
                accent="accent"
                players={loadout.teams[2]}
                bravuraIds={bravuraIds}
                bravuraAvailable={bravuraAvailable}
                onToggle={toggleBravura}
                disabled={isPending}
              />
            </div>

            {errorMessage ? (
              <div className="rounded-xl border-2 border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink">
                {errorMessage}
              </div>
            ) : null}

            <footer className="flex flex-col items-center gap-4 border-t-2 border-dashed border-line/30 pt-6 sm:flex-row sm:justify-between">
              <div className="text-center text-xs text-muted sm:text-left">
                {bravuraAvailable ? (
                  <>
                    <span className="font-mono font-bold tabular-nums text-ink">{bravuraCount}</span>{" "}
                    {bravuraCount === 1
                      ? "jogador com Bravura"
                      : "jogadores com Bravura"}
                    {bravuraCount > 0 ? (
                      <span className="mt-1 block font-medium text-primary">
                        Ao confirmar, sorteamos o campeão de cada um na rota.
                      </span>
                    ) : (
                      <span className="mt-1 block">
                        Ninguém com Bravura? Pode confirmar direto.
                      </span>
                    )}
                  </>
                ) : (
                  <>Todos já têm campeão sorteado pela regra da lobby.</>
                )}
              </div>
              <Button
                type="button"
                size="lg"
                onClick={handleConfirm}
                disabled={isPending}
                className="min-w-[240px] gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {bravuraCount > 0 && bravuraAvailable
                      ? "Sorteando…"
                      : "Confirmando…"}
                  </>
                ) : bravuraCount > 0 && bravuraAvailable ? (
                  <>
                    <Zap className="h-4 w-4" />
                    Sortear Bravuras e iniciar
                  </>
                ) : (
                  "Ir para a partida"
                )}
              </Button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TeamLoadoutColumn({
  label,
  accent,
  players,
  bravuraIds,
  bravuraAvailable,
  onToggle,
  disabled,
}: {
  label: string;
  accent: "primary" | "accent";
  players: PreMatchLoadout["teams"][1];
  bravuraIds: Set<number>;
  bravuraAvailable: boolean;
  onToggle: (id: number) => void;
  disabled: boolean;
}) {
  const tint = accent === "primary" ? "bg-tint-pink" : "bg-tint-lilac";
  const labelFill =
    accent === "primary" ? "bg-primary" : "bg-accent";

  return (
    <div
      className={`rounded-pop border-pop border-line ${tint} p-4 shadow-pop sm:p-5`}
    >
      <h2
        className={`mb-4 inline-block -rotate-2 rounded-lg border-2 border-line px-3 py-0.5 font-display text-lg font-extrabold tracking-tight text-pure-white shadow-pop-sm ${labelFill}`}
      >
        {label}
      </h2>
      <div className="flex flex-col gap-3">
        {players.map((player) => (
          <PlayerLoadoutRow
            key={player.playerId}
            player={player}
            active={bravuraIds.has(player.playerId)}
            bravuraAvailable={bravuraAvailable}
            onToggle={() => onToggle(player.playerId)}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}

function PlayerLoadoutRow({
  player,
  active,
  bravuraAvailable,
  onToggle,
  disabled,
}: {
  player: PreMatchLoadout["teams"][1][number];
  active: boolean;
  bravuraAvailable: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  const laneIcon = LANE_ICONS[player.laneIndex] ?? "/mid.png";

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      disabled={!bravuraAvailable || disabled}
      whileTap={bravuraAvailable ? { scale: 0.98 } : undefined}
      className={`group flex w-full items-center gap-3 rounded-xl border-2 border-line p-3 text-left transition-[transform,box-shadow,background-color] duration-100 ${
        active
          ? "bg-tint-yellow shadow-pop"
          : "bg-surface hover:-translate-y-px hover:shadow-pop-sm"
      } ${!bravuraAvailable ? "cursor-default hover:translate-y-0 hover:shadow-none" : ""}`}
    >
      <Avatar src={player.photoUrl ?? undefined} alt={player.name} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Image
            src={laneIcon}
            alt={player.laneLabel}
            width={16}
            height={16}
            className="h-4 w-4 object-contain"
          />
          <span className="truncate font-bold text-ink">{player.name}</span>
        </div>
        <span className="text-[11px] text-muted">{player.laneLabel}</span>
        {player.championName && !bravuraAvailable ? (
          <span className="mt-0.5 block text-[11px] font-bold text-primary">
            {player.championName}
          </span>
        ) : null}
      </div>
      {bravuraAvailable ? (
        <div
          className={`flex shrink-0 flex-col items-center gap-1 rounded-xl border-2 px-2.5 py-2 transition ${
            active
              ? "rotate-3 border-line bg-primary text-pure-white shadow-pop-sm"
              : "border-dashed border-line/40 bg-surface-2 text-muted group-hover:border-line group-hover:text-ink"
          }`}
        >
          <Shield className="h-4 w-4" />
          <span className="text-[9px] font-bold uppercase tracking-[0.08em]">
            Bravura
          </span>
        </div>
      ) : null}
    </motion.button>
  );
}

function BravuraRevealScreen({
  phase,
  rows,
}: {
  phase: "spinning" | "done";
  rows: BravuraRevealRow[];
}) {
  return (
    <motion.div
      className="relative flex min-h-[60vh] flex-col items-center justify-center gap-8 p-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="flex items-center gap-3 text-ink"
        animate={{ scale: phase === "done" ? [1, 1.05, 1] : 1 }}
        transition={{ duration: 0.5 }}
      >
        <span className="pop-sticker h-12 w-12 -rotate-6 bg-primary text-pure-white">
          <Shield className="h-6 w-6" />
        </span>
        <span className="font-display text-3xl font-extrabold tracking-tight text-ink">
          {phase === "spinning" ? "Sorteando Bravuras…" : "Destinos selados"}
        </span>
      </motion.div>

      <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-2">
        {rows.map((row, i) => (
          <motion.div
            key={row.playerId}
            initial={{ opacity: 0, y: 20, rotateX: -20 }}
            animate={{
              opacity: phase === "done" ? 1 : 0.4,
              y: phase === "done" ? 0 : 8,
              rotateX: 0,
            }}
            transition={{
              delay: phase === "done" ? i * 0.12 : 0,
              type: "spring",
              damping: 18,
            }}
            className={`rounded-pop border-pop border-line p-4 shadow-pop ${
              i % 2 === 0 ? "bg-tint-yellow" : "bg-tint-mint"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
              {row.playerName}
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
              {phase === "done" ? row.championName : "…"}
            </p>
          </motion.div>
        ))}
      </div>

      {phase === "done" ? (
        <p className="text-xs font-medium text-muted">Indo para o campo…</p>
      ) : null}
    </motion.div>
  );
}
