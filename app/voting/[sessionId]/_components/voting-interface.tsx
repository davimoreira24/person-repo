"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { submitVoteAction, finalizeVotingAction } from "@/app/actions/voting-actions";
import { unwrapAction } from "@/lib/actions/result";
import type { Player, VotingSession } from "@/lib/db/schema";
import { Trophy, ThumbsDown, Users, CheckCircle2 } from "lucide-react";
import { supabaseAnon } from "@/lib/supabase/client";

interface VotingInterfaceProps {
  session: VotingSession;
  matchId: number;
  winnerPlayers: Player[];
  loserPlayers: Player[];
  initialVoteCount: number;
  initialMvpCounts: Record<number, number>;
  initialDudCounts: Record<number, number>;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function VotingInterface({
  session,
  matchId,
  winnerPlayers,
  loserPlayers,
  initialVoteCount,
  initialMvpCounts,
  initialDudCounts,
}: VotingInterfaceProps) {
  const router = useRouter();
  const [mvpPlayerId, setMvpPlayerId] = useState<number | null>(null);
  const [dudPlayerId, setDudPlayerId] = useState<number | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Realtime state
  const [voteCount, setVoteCount] = useState(initialVoteCount);
  const [mvpCounts, setMvpCounts] = useState(initialMvpCounts);
  const [dudCounts, setDudCounts] = useState(initialDudCounts);

  // Get or create voter token
  useEffect(() => {
    const existingToken = localStorage.getItem(`voter-${session.id}`);
    if (existingToken) {
      setHasVoted(true);
    }
  }, [session.id]);

  const refreshDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Setup Realtime subscription
  useEffect(() => {
    const channel = supabaseAnon
      .channel(`voting-${session.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "votes",
          filter: `voting_session_id=eq.${session.id}`,
        },
        () => {
          // Evita vários router.refresh() seguidos (cada um re-renderiza a página inteira = “piscada”)
          if (refreshDebounceRef.current) {
            clearTimeout(refreshDebounceRef.current);
          }
          refreshDebounceRef.current = setTimeout(() => {
            refreshDebounceRef.current = null;
            router.refresh();
          }, 450);
        }
      )
      .subscribe();

    return () => {
      if (refreshDebounceRef.current) {
        clearTimeout(refreshDebounceRef.current);
      }
      supabaseAnon.removeChannel(channel);
    };
  }, [session.id, router]);

  const handleSubmitVote = () => {
    if (!mvpPlayerId || !dudPlayerId) {
      setErrorMessage("Selecione MVP e pior jogador antes de votar.");
      return;
    }

    if (mvpPlayerId === dudPlayerId) {
      setErrorMessage("MVP e pior jogador devem ser diferentes.");
      return;
    }

    startTransition(async () => {
      try {
        setErrorMessage(null);
        
        // Get or create voter token
        let voterToken = localStorage.getItem(`voter-${session.id}`);
        if (!voterToken) {
          voterToken = crypto.randomUUID();
          localStorage.setItem(`voter-${session.id}`, voterToken);
        }

        await unwrapAction(
          submitVoteAction({
            votingSessionId: session.id,
            voterToken,
            mvpPlayerId,
            dudPlayerId,
          }),
        );

        setHasVoted(true);
        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Erro ao enviar voto."
        );
      }
    });
  };

  const handleFinalize = () => {
    startTransition(async () => {
      try {
        await unwrapAction(finalizeVotingAction(session.id));
        router.push(`/match/${matchId}`);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Erro ao finalizar votação."
        );
      }
    });
  };

  const winnerTeam = session.winnerTeam as 1 | 2;
  const isCompleted = session.status === "completed";

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 pb-20 pt-10">
      <header className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <span className="pop-sticker h-16 w-16 shrink-0 -rotate-6 bg-tint-peach">
            <Users className="h-8 w-8 text-ink" />
          </span>
          <div className="flex flex-col gap-1">
            <span className="pop-eyebrow">Hora do julgamento</span>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              Votação da Partida{" "}
              <span className="font-mono tabular-nums">#{matchId}</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted">
              {isCompleted ? (
                <span>Votação encerrada</span>
              ) : (
                <>
                  <span
                    className={`pop-chip -rotate-2 text-pure-white ${
                      winnerTeam === 1 ? "bg-team-blue" : "bg-team-red"
                    }`}
                  >
                    Time {winnerTeam} venceu
                  </span>
                  <span className="pop-chip rotate-1 font-mono tabular-nums">
                    {voteCount} votos
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {isCompleted && (
          <div className="rounded-xl border-pop border-line bg-tint-mint p-4 text-sm font-semibold text-ink shadow-pop-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-pop-green" />
              <span>Esta votação já foi finalizada.</span>
            </div>
          </div>
        )}

        {!isCompleted && hasVoted && (
          <div className="rounded-xl border-pop border-line bg-tint-lilac p-4 text-sm font-semibold text-ink shadow-pop-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-accent" />
              <span>Seu voto foi registrado! Você pode alterá-lo votando novamente.</span>
            </div>
          </div>
        )}
      </header>

      {!isCompleted && (
        <div className="grid gap-8 md:grid-cols-2">
          {/* MVP Selection */}
          <div className="pop-card flex flex-col gap-4 bg-tint-yellow p-5">
            <div className="flex items-center gap-3 text-ink">
              <span className="pop-sticker h-10 w-10 -rotate-6 bg-pop-yellow shadow-pop-sm">
                <Trophy className="h-5 w-5 text-pure-black" />
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                Vote no MVP
              </h2>
            </div>
            <p className="text-sm font-medium text-ink/70">
              Quem foi o melhor jogador do time vencedor?
            </p>

            <div className="flex flex-col gap-3">
              {winnerPlayers.map((player) => (
                <motion.button
                  key={player.id}
                  type="button"
                  onClick={() => setMvpPlayerId(player.id)}
                  className={`flex items-center justify-between gap-3 rounded-xl border-pop border-line p-3 text-left transition-[transform,box-shadow,background-color] duration-100 ${
                    mvpPlayerId === player.id
                      ? "bg-pop-yellow text-pure-black shadow-pop"
                      : "bg-surface text-ink shadow-pop-sm hover:bg-surface-2"
                  }`}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-line bg-surface-2 font-display text-sm font-extrabold text-ink">
                      {player.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={player.photoUrl}
                          alt={player.name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        getInitials(player.name)
                      )}
                    </div>
                    <span className="font-bold">{player.name}</span>
                  </div>
                  {mvpCounts[player.id] > 0 && (
                    <span className="pop-chip rotate-2 bg-primary font-mono tabular-nums text-pure-white">
                      {mvpCounts[player.id]} {mvpCounts[player.id] === 1 ? "voto" : "votos"}
                    </span>
                  )}
                </motion.button>
              ))}
            </div>
          </div>

          {/* DUD Selection */}
          <div className="pop-card flex flex-col gap-4 bg-tint-red p-5">
            <div className="flex items-center gap-3 text-ink">
              <span className="pop-sticker h-10 w-10 rotate-6 bg-pop-red shadow-pop-sm">
                <ThumbsDown className="h-5 w-5 text-pure-white" />
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight">
                Vote no Pior
              </h2>
            </div>
            <p className="text-sm font-medium text-ink/70">
              Quem foi o pior jogador do time perdedor?
            </p>

            <div className="flex flex-col gap-3">
              {loserPlayers.map((player) => (
                <motion.button
                  key={player.id}
                  type="button"
                  onClick={() => setDudPlayerId(player.id)}
                  className={`flex items-center justify-between gap-3 rounded-xl border-pop border-line p-3 text-left transition-[transform,box-shadow,background-color] duration-100 ${
                    dudPlayerId === player.id
                      ? "bg-pop-red text-pure-white shadow-pop"
                      : "bg-surface text-ink shadow-pop-sm hover:bg-surface-2"
                  }`}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-line bg-surface-2 font-display text-sm font-extrabold text-ink">
                      {player.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={player.photoUrl}
                          alt={player.name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        getInitials(player.name)
                      )}
                    </div>
                    <span className="font-bold">{player.name}</span>
                  </div>
                  {dudCounts[player.id] > 0 && (
                    <span className="pop-chip -rotate-2 bg-pop-yellow font-mono tabular-nums text-pure-black">
                      {dudCounts[player.id]} {dudCounts[player.id] === 1 ? "voto" : "votos"}
                    </span>
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border-pop border-line bg-tint-red px-4 py-3 text-sm font-semibold text-ink shadow-pop-sm">
          {errorMessage}
        </div>
      )}

      {!isCompleted && (
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
          <Button
            onClick={handleSubmitVote}
            disabled={isPending || !mvpPlayerId || !dudPlayerId}
            className="sm:order-2"
          >
            {isPending ? "Enviando..." : hasVoted ? "Atualizar voto" : "Enviar voto"}
          </Button>

          <Button
            variant="outline"
            onClick={handleFinalize}
            disabled={isPending || voteCount === 0}
            className="sm:order-1 text-pop-red hover:bg-tint-red"
          >
            {isPending ? "Finalizando..." : "Finalizar votação"}
          </Button>
        </div>
      )}

      {isCompleted && (
        <Button
          onClick={() => router.push(`/match/${matchId}`)}
          className="w-fit"
        >
          Ver resultado da partida
        </Button>
      )}
    </section>
  );
}

