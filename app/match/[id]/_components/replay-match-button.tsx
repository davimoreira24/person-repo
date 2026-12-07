"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { replayMatchAction } from "@/app/actions/player-actions";
import { unwrapAction } from "@/lib/actions/result";
import { GameCardRevealOverlay } from "@/components/game-card-reveal-overlay";
import { readLobbyConditionsFromStorage } from "@/lib/lobby-conditions-storage";
import { matchPrePartidaPath } from "@/lib/match/routes";
import type { CardRevealPayload } from "@/lib/match/game-card-types";
import { Button } from "@/components/ui/button";

interface ReplayMatchButtonProps {
  matchId: number;
  disabled?: boolean;
}

export function ReplayMatchButton({ matchId, disabled }: ReplayMatchButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingReveal, setPendingReveal] = useState<{
    matchId: number;
    payload: CardRevealPayload;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleReplay = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const {
          balanceTeams,
          improvedLanes,
          cartasAtivas,
          championsRandom,
        } = readLobbyConditionsFromStorage();
        const result = await unwrapAction(
          replayMatchAction({
            matchId,
            balanceTeams,
            improvedLanes,
            cartasAtivas,
            championsRandom,
          }),
        );
        if (result.cardReveal) {
          setPendingReveal({
            matchId: result.matchId,
            payload: result.cardReveal,
          });
          return;
        }
        router.push(matchPrePartidaPath(result.matchId));
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Não foi possível re-jogar.",
        );
      }
    });
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={handleReplay}
        disabled={disabled || isPending}
      >
        {isPending ? "Sorteando..." : "Jogar novamente"}
      </Button>
      {errorMessage ? (
        <span className="text-xs font-bold text-pop-red">{errorMessage}</span>
      ) : null}
      <AnimatePresence>
        {pendingReveal ? (
          <GameCardRevealOverlay
            key="replay-card-reveal"
            payload={pendingReveal.payload}
            onContinue={() => {
              const id = pendingReveal.matchId;
              setPendingReveal(null);
              router.push(matchPrePartidaPath(id));
            }}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
