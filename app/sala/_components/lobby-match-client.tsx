"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { CheckCircle2, CircleAlert } from "lucide-react";
import type { Player } from "@/lib/db/schema";
import type { LobbySlot } from "@/lib/queries/lobby";
import {
  createFixedTeamsMatchAction,
  createMatchAction,
} from "@/app/actions/player-actions";
import { unwrapAction } from "@/lib/actions/result";
import { readLobbyConditionsFromStorage } from "@/lib/lobby-conditions-storage";
import { matchPrePartidaPath } from "@/lib/match/routes";
import type { CardRevealPayload } from "@/lib/match/game-card-types";
import { GameCardRevealOverlay } from "@/components/game-card-reveal-overlay";
import { ReplayDraftButton } from "@/app/match/[id]/_components/replay-draft-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LobbyMatchClientProps {
  initialSlots: LobbySlot[];
  overflow: number;
  players: Player[];
  /** Jogadores com ticket de capitão (Person Coins), na ordem de compra. */
  captainQueue: number[];
}

export function LobbyMatchClient({
  initialSlots,
  overflow,
  players,
  captainQueue,
}: LobbyMatchClientProps) {
  const router = useRouter();
  const [slots, setSlots] = useState(initialSlots);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [pendingReveal, setPendingReveal] = useState<{
    matchId: number;
    payload: CardRevealPayload;
  } | null>(null);

  const playerById = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [players],
  );

  const chosenIds = slots.map((s) => s.playerId).filter((id): id is number => id != null);
  const chosen = new Set(chosenIds);
  const missing = 10 - chosenIds.length;
  const ready = missing === 0 && chosen.size === 10;
  const teamIds = (team: 1 | 2) =>
    slots.filter((s) => s.team === team).map((s) => s.playerId!) as number[];

  const setSlotPlayer = (index: number, playerId: number | null) => {
    setErrorMessage(null);
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, playerId } : s)));
  };

  const goToMatch = (result: { matchId: number; cardReveal: CardRevealPayload | null }) => {
    if (result.cardReveal) {
      setPendingReveal({ matchId: result.matchId, payload: result.cardReveal });
      return;
    }
    router.push(matchPrePartidaPath(result.matchId));
  };

  const run = (create: () => Promise<{ matchId: number; cardReveal: CardRevealPayload | null }>) => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        goToMatch(await create());
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Não foi possível criar a partida.",
        );
      }
    });
  };

  const onShuffle = () =>
    run(() => {
      const { balanceTeams, improvedLanes, cartasAtivas, championsRandom } =
        readLobbyConditionsFromStorage();
      return unwrapAction(
        createMatchAction({ playerIds: chosenIds, balanceTeams, improvedLanes, cartasAtivas, championsRandom }),
      );
    });

  const onKeepTeams = () =>
    run(() => {
      const { improvedLanes, cartasAtivas, championsRandom } = readLobbyConditionsFromStorage();
      return unwrapAction(
        createFixedTeamsMatchAction({
          teamOneIds: teamIds(1),
          teamTwoIds: teamIds(2),
          improvedLanes,
          cartasAtivas,
          championsRandom,
        }),
      );
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        {([1, 2] as const).map((team) => (
          <div
            key={team}
            className={cn("pop-card flex flex-col gap-2 p-4", team === 1 ? "bg-tint-lilac" : "bg-tint-peach")}
          >
            <h2
              className={cn(
                "font-display text-lg font-extrabold",
                team === 1 ? "text-team-blue" : "text-team-red",
              )}
            >
              Lado {team === 1 ? "azul" : "vermelho"}
            </h2>
            {slots.map((slot, index) => {
              if (slot.team !== team) return null;
              const player = slot.playerId != null ? playerById.get(slot.playerId) : null;
              return (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-xl border-2 border-line bg-surface px-3 py-2"
                >
                  {player ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-pop-green" />
                  ) : (
                    <CircleAlert className="h-4 w-4 shrink-0 text-pop-orange" />
                  )}
                  <div className="min-w-0 flex-1">
                    <select
                      value={slot.playerId ?? ""}
                      onChange={(e) => setSlotPlayer(index, e.target.value ? Number(e.target.value) : null)}
                      className="w-full truncate bg-transparent text-sm font-bold text-ink focus:outline-none"
                      aria-label={`Jogador da vaga ${index + 1}`}
                    >
                      <option value="">{slot.lolName ? "Quem é? Escolha…" : "Vaga livre: escolha…"}</option>
                      {sortedPlayers.map((p) => (
                        <option key={p.id} value={p.id} disabled={chosen.has(p.id) && p.id !== slot.playerId}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <p className="truncate text-xs font-medium text-muted">
                      {slot.lolName ? `na sala: ${slot.lolName}` : "ninguém na sala"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {overflow > 0 ? (
        <p className="pop-card bg-tint-yellow px-4 py-3 text-sm font-medium text-ink">
          {overflow} jogador{overflow === 1 ? "" : "es"} ficaram de fora: um lado da sala tinha mais de 5.
        </p>
      ) : null}

      <div className="pop-card flex flex-col gap-4 p-5">
        <p className="text-sm font-bold text-ink">
          {ready
            ? "Tudo certo: 10 jogadores. Como monta os times?"
            : `${missing === 1 ? "Falta 1 jogador" : `Faltam ${missing} jogadores`}. Escolha nas vagas com ponto de exclamação.`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={onShuffle} disabled={!ready || isPending}>
            {isPending ? "Criando…" : "Sortear times"}
          </Button>
          <ReplayDraftButton
            players={chosenIds.map((id) => playerById.get(id)!).filter(Boolean)}
            captainQueue={captainQueue}
            disabled={!ready || isPending}
            label="Fazer draft"
          />
          <Button type="button" variant="outline" onClick={onKeepTeams} disabled={!ready || isPending}>
            Manter os lados da sala
          </Button>
        </div>
        <p className="text-xs font-medium text-muted">
          Sortear usa o balanceamento por PDL se estiver ligado em Condições. O draft abre a escolha
          dos capitães com esses 10. Manter os lados cria a partida com cada um no lado em que está na
          sala, só sorteando as lanes.
        </p>
        {errorMessage ? (
          <p className="rounded-xl border-2 border-line bg-pop-red/15 px-4 py-3 text-sm font-bold text-pop-red">
            {errorMessage}
          </p>
        ) : null}
      </div>

      <AnimatePresence>
        {pendingReveal ? (
          <GameCardRevealOverlay
            key="lobby-card-reveal"
            payload={pendingReveal.payload}
            onContinue={() => {
              const id = pendingReveal.matchId;
              setPendingReveal(null);
              router.push(matchPrePartidaPath(id));
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
