"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import { setChallengeAction } from "@/app/actions/challenge-actions";
import { unwrapAction } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import { TEAM_LOSS_PDL, TEAM_WIN_PDL } from "@/lib/match/challenge";
import type { ChallengeByToken } from "@/lib/queries/challenge";
import { Check, Loader2, ShieldOff, Swords } from "lucide-react";

type ChallengeClientProps = {
  token: string;
  challenge: ChallengeByToken;
};

export function ChallengeClient({ token, challenge: initial }: ChallengeClientProps) {
  const [active, setActive] = useState(initial.challengeActive);
  const [locked] = useState(initial.locked);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const apply = (next: boolean) => {
    if (locked || isPending) return;
    setErrorMessage(null);
    setSaved(false);
    startTransition(async () => {
      try {
        const result = await unwrapAction(
          setChallengeAction({
            token,
            active: next,
          }),
        );
        setActive(result.challengeActive);
        setSaved(true);
        window.setTimeout(() => setSaved(false), 2000);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível salvar sua escolha.",
        );
      }
    });
  };

  return (
    <motion.div
      className="pop-card mx-auto flex w-full max-w-md flex-col gap-6 p-6 shadow-pop-lg sm:p-8"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="pop-chip -rotate-2 bg-tint-lilac text-[11px] uppercase tracking-[0.12em] shadow-pop-sm">
          <Swords className="h-3.5 w-3.5" />
          Desafio PDL
        </div>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink">
          {initial.playerName}
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          Partida <span className="font-mono tabular-nums">#{initial.matchId}</span>. Sua escolha fica{" "}
          <span className="font-bold text-ink">anônima</span> até encerrar — ninguém
          no stream vê quem ativou.
        </p>
      </div>

      {locked ? (
        <div className="rounded-xl border-2 border-line bg-surface-2 px-4 py-3 text-center text-sm text-ink/75">
          Desafios já foram confirmados para esta partida.
          {active ? (
            <span className="mt-1 block font-bold text-primary">
              Você entrou no desafio.
            </span>
          ) : (
            <span className="mt-1 block">Você ficou no PDL normal.</span>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            size="lg"
            disabled={isPending}
            onClick={() => apply(true)}
            className="gap-2"
            variant={active ? "primary" : "outline"}
          >
            {isPending && active ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Swords className="h-4 w-4" />
            )}
            Ativar desafio (+{TEAM_WIN_PDL * 2} / −{TEAM_LOSS_PDL * 2})
          </Button>
          <Button
            type="button"
            size="lg"
            variant={!active ? "primary" : "outline"}
            disabled={isPending}
            onClick={() => apply(false)}
            className="gap-2"
          >
            {isPending && !active ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldOff className="h-4 w-4" />
            )}
            Ficar no normal (+{TEAM_WIN_PDL} / −{TEAM_LOSS_PDL})
          </Button>
        </div>
      )}

      {!locked && active ? (
        <p className="text-center text-xs font-bold text-primary">
          Desafio ativo — pode mudar até o admin confirmar a pré-partida.
        </p>
      ) : null}

      {saved ? (
        <p className="flex items-center justify-center gap-1.5 text-xs font-bold text-pop-green">
          <Check className="h-3.5 w-3.5" />
          Escolha salva
        </p>
      ) : null}

      {errorMessage ? (
        <div className="rounded-xl border-2 border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink">
          {errorMessage}
        </div>
      ) : null}
    </motion.div>
  );
}
