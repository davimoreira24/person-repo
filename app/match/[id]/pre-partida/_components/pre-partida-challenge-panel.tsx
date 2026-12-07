"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  buildDiscordChallengeMessageAction,
  getChallengeStatusAction,
} from "@/app/actions/challenge-actions";
import { unwrapAction } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import type { ChallengeStatus } from "@/lib/queries/challenge";
import { Check, Copy, Loader2, Swords } from "lucide-react";

type PrePartidaChallengePanelProps = {
  matchId: number;
  initialStatus: ChallengeStatus;
};

export function PrePartidaChallengePanel({
  matchId,
  initialStatus,
}: PrePartidaChallengePanelProps) {
  const [status, setStatus] = useState(initialStatus);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const refresh = useCallback(async () => {
    const next = await getChallengeStatusAction(matchId);
    if (next.ok && next.data) setStatus(next.data);
  }, [matchId]);

  useEffect(() => {
    if (status.locked) return;
    const id = window.setInterval(() => {
      void refresh();
    }, 2500);
    return () => window.clearInterval(id);
  }, [refresh, status.locked]);

  const handleCopy = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const { message } = await unwrapAction(
          buildDiscordChallengeMessageAction({
            matchId,
            origin: window.location.origin,
          }),
        );
        await navigator.clipboard.writeText(message);
        setCopyState("copied");
        window.setTimeout(() => setCopyState("idle"), 2500);
      } catch (error) {
        setCopyState("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível copiar a mensagem.",
        );
      }
    });
  };

  return (
    <motion.div
      className="rounded-pop border-pop border-line bg-tint-lilac p-5 shadow-pop sm:p-6"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-ink">
            <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-line bg-accent text-pure-white">
              <Swords className="h-3.5 w-3.5" />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em]">
              Desafio PDL
            </span>
          </div>
          <p className="max-w-xl text-sm leading-relaxed text-ink/75">
            Cada jogador ativa pelo link no Discord. No stream aparece só o
            contador —{" "}
            <span className="font-bold text-ink">
              quem entrou no desafio só se revela ao encerrar a partida.
            </span>
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-5xl font-bold tabular-nums text-ink">
              {status.activeCount}
            </span>
            <span className="text-sm font-medium text-ink/70">
              / <span className="font-mono tabular-nums">{status.total}</span> desafios ativos
            </span>
          </div>
          {status.locked ? (
            <p className="text-xs font-medium text-ink/60">Desafios confirmados.</p>
          ) : (
            <p className="text-xs font-medium text-ink/60">
              Atualiza sozinho enquanto os links forem usados.
            </p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending || status.locked}
          onClick={handleCopy}
          className="shrink-0 gap-2"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : copyState === "copied" ? (
            <Check className="h-4 w-4" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          {copyState === "copied"
            ? "Copiado!"
            : "Copiar mensagem Discord"}
        </Button>
      </div>

      {errorMessage ? (
        <div className="mt-4 rounded-xl border-2 border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink">
          {errorMessage}
        </div>
      ) : null}
    </motion.div>
  );
}
