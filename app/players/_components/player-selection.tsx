"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import type { Player } from "@/lib/db/schema";
import {
  createDraftMatchAction,
  createMatchAction,
  updatePlayerScoreAction,
} from "@/app/actions/player-actions";
import { unwrapAction } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlayerCard } from "./player-card";
import { PlayerForm } from "./player-form";
import { LobbyConditionsModal } from "./lobby-conditions-modal";
import {
  readLobbyConditionsFromStorage,
  writeLobbyConditionsToStorage,
} from "@/lib/lobby-conditions-storage";
import type { CardRevealPayload } from "@/lib/match/game-card-types";
import { GameCardRevealOverlay } from "@/components/game-card-reveal-overlay";
import { DraftOverlay, type DraftResult } from "./draft-overlay";
import { matchPrePartidaPath } from "@/lib/match/routes";
import { Search, SlidersHorizontal, Swords, Trophy } from "lucide-react";

export type PlayerSelectionMode = "classic" | "draft";

interface PlayerSelectionProps {
  players: Player[];
  playMode?: PlayerSelectionMode;
  /** 10–12 abr 2026 (Lisboa): clássico exige a regra "Campeões aleatórios". */
  randomOnlyWeekend?: boolean;
  /** Jogadores com ticket de capitão (Person Coins), na ordem de compra. */
  captainQueue?: number[];
}

export function PlayerSelection({
  players,
  playMode = "classic",
  randomOnlyWeekend = false,
  captainQueue = [],
}: PlayerSelectionProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<number[]>([]);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [scoreDraft, setScoreDraft] = useState<string>("0");
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [balanceTeams, setBalanceTeams] = useState(false);
  const [improvedLanes, setImprovedLanes] = useState(false);
  const [cartasAtivas, setCartasAtivas] = useState(false);
  const [championsRandom, setChampionsRandom] = useState(false);
  const [conditionsHydrated, setConditionsHydrated] = useState(false);
  const [pendingCardReveal, setPendingCardReveal] = useState<{
    matchId: number;
    payload: CardRevealPayload;
  } | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);

  useEffect(() => {
    const saved = readLobbyConditionsFromStorage();
    setBalanceTeams(saved.balanceTeams);
    setImprovedLanes(saved.improvedLanes);
    setCartasAtivas(saved.cartasAtivas);
    setChampionsRandom(saved.championsRandom);
    setConditionsHydrated(true);
  }, []);

  useEffect(() => {
    if (!conditionsHydrated) return;
    writeLobbyConditionsToStorage({
      balanceTeams,
      improvedLanes,
      cartasAtivas,
      championsRandom,
    });
  }, [
    balanceTeams,
    improvedLanes,
    cartasAtivas,
    championsRandom,
    conditionsHydrated,
  ]);

  const isDraftMode = playMode === "draft";
  const canSelectMore = selected.length < 10;
  const hasPlayers = players.length > 0;

  const handleToggle = (playerId: number) => {
    setErrorMessage(null);
    setSelected((prev) => {
      if (prev.includes(playerId)) {
        return prev.filter((id) => id !== playerId);
      }
      if (prev.length >= 10) {
        return prev;
      }
      return [...prev, playerId];
    });
  };

  const selectedPlayers = useMemo(
    () => players.filter((player) => selected.includes(player.id)),
    [players, selected],
  );

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredPlayers = useMemo(() => {
    if (!normalizedSearch) {
      return players;
    }
    return players.filter((player) =>
      player.name.toLowerCase().includes(normalizedSearch),
    );
  }, [players, normalizedSearch]);

  const classicLockedByWeekend =
    randomOnlyWeekend && !isDraftMode && !championsRandom;

  const onSubmitMatch = () => {
    setErrorMessage(null);
    if (selected.length !== 10) {
      setErrorMessage("Selecione exatamente 10 jogadores antes de iniciar.");
      return;
    }
    if (isDraftMode) {
      setDraftOpen(true);
      return;
    }
    if (classicLockedByWeekend) {
      setErrorMessage(
        "Neste fim de semana o clássico só roda com a regra 'Campeões aleatórios'. Ligue a regra em Condições ou use o modo Draft.",
      );
      return;
    }
    startTransition(async () => {
      try {
        const result = await unwrapAction(
          createMatchAction({
            playerIds: selected,
            balanceTeams,
            improvedLanes,
            cartasAtivas,
            championsRandom,
          }),
        );
        if (result.cardReveal) {
          setPendingCardReveal({
            matchId: result.matchId,
            payload: result.cardReveal,
          });
          return;
        }
        setSelected([]);
        router.push(matchPrePartidaPath(result.matchId));
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível criar a partida.",
        );
      }
    });
  };

  const onConfirmDraft = (result: DraftResult) => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const created = await unwrapAction(
          createDraftMatchAction({
            ...result,
            improvedLanes,
            cartasAtivas,
            championsRandom,
          }),
        );
        setDraftOpen(false);
        if (created.cardReveal) {
          setPendingCardReveal({
            matchId: created.matchId,
            payload: created.cardReveal,
          });
          return;
        }
        setSelected([]);
        router.push(matchPrePartidaPath(created.matchId));
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Não foi possível finalizar o draft.",
        );
      }
    });
  };

  const openScoreEditor = (player: Player) => {
    setEditingPlayer(player);
    setScoreDraft(String(player.score ?? 0));
  };

  const onSubmitScore = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingPlayer) return;
    const scoreValue = Number(scoreDraft);
    if (Number.isNaN(scoreValue) || scoreValue < 0) {
      setErrorMessage("Informe uma pontuação válida (>= 0).");
      return;
    }
    startTransition(async () => {
      try {
        await unwrapAction(
          updatePlayerScoreAction({
            playerId: editingPlayer.id,
            score: scoreValue,
          }),
        );
        setEditingPlayer(null);
        router.refresh();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Falha ao atualizar a pontuação.",
        );
      }
    });
  };

  const primaryButtonLabel = isPending
    ? isDraftMode
      ? "Finalizando…"
      : "Sorteando..."
    : isDraftMode
      ? "Iniciar Draft"
      : championsRandom
        ? "Jogar (com campeões)"
        : "Jogar";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-6">
        <div className="flex max-w-3xl flex-col items-start gap-3">
          <span className="pop-chip">
            <span
              className={`h-2 w-2 rounded-full ${isDraftMode ? "bg-accent" : "bg-primary"}`}
            />
            Seleção de jogadores · {isDraftMode ? "modo draft" : "modo clássico"}
          </span>
          <h2 className="font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-ink md:text-5xl">
            Monte sua{" "}
            <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-yellow px-2.5 text-pure-black shadow-pop">
              lobby
            </span>
          </h2>
          {isDraftMode ? (
            <p className="text-sm leading-relaxed text-muted">
              Modo <b className="text-accent">Draft</b>: depois de escolher 10
              jogadores, dois capitães serão sorteados e vão
              <b className="text-ink"> escolher seus times</b> alternando
              picks. As lanes são sorteadas dentro de cada time depois disso.
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-muted">
              Modo <b className="text-primary">Clássico</b>: escolha dez
              jogadores e o app sorteia os dois times de 5 automaticamente.
              Ative regras em <b className="text-ink">Condições</b> (campeões
              aleatórios, balanceamento, lanes melhoradas, cartas).
            </p>
          )}
          <p className="text-xs text-muted">
            {isDraftMode ? (
              <>
                Prefere sorteio direto?{" "}
                <Link
                  href="/players"
                  className="font-bold text-primary underline decoration-2 underline-offset-2 transition hover:text-ink"
                >
                  Voltar pro Modo Clássico
                </Link>
              </>
            ) : (
              <>
                Quer escolher os times à mão?{" "}
                <Link
                  href="/players?mode=draft"
                  className="font-bold text-accent underline decoration-2 underline-offset-2 transition hover:text-ink"
                >
                  Modo Draft
                </Link>
              </>
            )}
          </p>
          {randomOnlyWeekend ? (
            <p className="rounded-xl border-pop border-line bg-tint-pink px-3 py-2 text-xs leading-relaxed text-ink shadow-pop-sm">
              <b>Fim de semana especial</b> (10–12 abr, até dom 23h59 —
              Lisboa): o clássico puro está em pausa. Para jogar clássico nesse
              período, ligue a regra <b>Campeões aleatórios</b> em Condições. O{" "}
              <b>Modo Draft</b> está liberado normalmente.
            </p>
          ) : null}
          {!hasPlayers && (
            <p className="text-sm text-muted">
              Ainda não há jogadores cadastrados. Adicione novos invocadores
              para começar.
            </p>
          )}
        </div>

        <div className="pop-card p-3 sm:p-4" role="search">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-0">
            <div className="min-w-0 flex-1 lg:pr-5">
              <label
                htmlFor="lobby-player-search"
                className="pop-eyebrow mb-2 block"
              >
                Buscar na lista
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden
                />
                <Input
                  id="lobby-player-search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Nome do invocador…"
                  autoComplete="off"
                  className="h-11 pl-10 pr-4"
                />
              </div>
            </div>

            <div
              className="hidden w-0 shrink-0 self-stretch border-l-2 border-dashed border-line/25 lg:block"
              aria-hidden
            />

            <div className="w-full border-t-2 border-dashed border-line/25 lg:hidden" />

            <div className="flex flex-col gap-3 lg:shrink-0 lg:pl-5">
              <span className="pop-eyebrow lg:text-right">Atalhos</span>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
                <nav
                  className="flex flex-wrap items-center gap-2"
                  aria-label="Atalhos da lobby"
                >
                  <Button type="button" size="sm" variant="outline" asChild>
                    <Link href="/ranking" className="gap-1.5">
                      <Trophy className="h-3.5 w-3.5" />
                      Ranking
                    </Link>
                  </Button>
                  <Button type="button" size="sm" variant="outline" asChild>
                    <Link href="/historico">Histórico</Link>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="relative"
                    onClick={() => setConditionsOpen(true)}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Condições
                    {(isDraftMode ? false : balanceTeams) ||
                    improvedLanes ||
                    cartasAtivas ||
                    championsRandom ? (
                      <span
                        className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-line bg-primary"
                        aria-hidden
                      />
                    ) : null}
                  </Button>
                  <Button type="button" size="sm" variant="outline" asChild>
                    <Link href="/analytics/campeoes">Campeões</Link>
                  </Button>
                </nav>

                <div className="hidden h-8 w-0 shrink-0 border-l-2 border-dashed border-line/25 sm:mx-1 sm:block lg:hidden" />

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => setIsCreateModalOpen(true)}
                >
                  Novo jogador
                </Button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="pop-card bg-tint-yellow p-5">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
            <span
              className={`inline-flex shrink-0 -rotate-2 items-baseline gap-1.5 self-start rounded-xl border-pop border-line px-3 py-1.5 shadow-pop-sm md:self-center ${
                selected.length === 10
                  ? "bg-pop-green text-pure-white"
                  : "bg-surface text-ink"
              }`}
            >
              <span className="font-mono text-2xl font-bold tabular-nums">
                {selected.length}/10
              </span>
              <span className="text-xs font-bold">jogadores</span>
            </span>
            <span className="text-xs font-medium text-ink/80">
              {isDraftMode
                ? "Selecione 10 jogadores; capitães e times virão a seguir."
                : "Selecione exatamente dez jogadores para habilitar o sorteio."}
              {!isDraftMode && balanceTeams ? (
                <span className="mt-1 block font-bold text-ink">
                  ⚖️ Matchmaking balanceado por PDL ativo (Condições).
                </span>
              ) : null}
              {improvedLanes ? (
                <span className="mt-1 block font-bold text-ink">
                  🛣️ Lanes melhoradas: sem repetir a mesma rota da última
                  partida encerrada (Condições).
                </span>
              ) : null}
              {championsRandom ? (
                <span className="mt-1 block font-bold text-ink">
                  🎲 Campeões aleatórios: 1 campeão por rota será sorteado
                  (Condições).
                </span>
              ) : null}
              {cartasAtivas ? (
                <span className="mt-1 block font-bold text-ink">
                  🃏 Cartas ativas: uma cartinha de regra será sorteada ao
                  iniciar (Condições).
                </span>
              ) : null}
              {classicLockedByWeekend ? (
                <span className="mt-2 inline-block rounded-lg border-2 border-line bg-pop-red px-2 py-1 font-bold text-pure-white">
                  Clássico em pausa este fim de semana — ligue “Campeões
                  aleatórios” em Condições para liberar.
                </span>
              ) : null}
            </span>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              onClick={onSubmitMatch}
              disabled={
                isPending ||
                selected.length !== 10 ||
                classicLockedByWeekend ||
                draftOpen
              }
              size="lg"
              className="w-full max-w-[240px] sm:shrink-0"
            >
              {isDraftMode ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Swords className="h-4 w-4" />
                  {primaryButtonLabel}
                </span>
              ) : (
                primaryButtonLabel
              )}
            </Button>
          </div>
        </div>
        {selectedPlayers.length > 0 && (
          <div className="mt-5 grid gap-2 border-t-2 border-dashed border-line/30 pt-4 text-xs md:grid-cols-2">
            {selectedPlayers.map((player) => (
              <div
                key={player.id}
                className="flex items-center justify-between rounded-xl border-2 border-line bg-surface px-3 py-2"
              >
                <span className="font-bold text-ink">{player.name}</span>
                <span className="font-mono tabular-nums text-muted">
                  Score {player.score}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="rounded-pop border-pop border-line bg-tint-red px-4 py-3 text-sm font-medium text-ink shadow-pop-sm">
          {errorMessage}
        </div>
      )}

      <motion.div
        layout
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        transition={{ layout: { duration: 0.35, ease: "easeInOut" } }}
      >
        {filteredPlayers.length > 0 ? (
          filteredPlayers.map((player) => (
            <PlayerCard
              key={player.id}
              player={player}
              isSelected={selected.includes(player.id)}
              disabled={!selected.includes(player.id) && !canSelectMore}
              onToggle={handleToggle}
              onEditScore={openScoreEditor}
            />
          ))
        ) : (
          <div className="col-span-full rounded-pop border-pop border-dashed border-line/40 bg-surface p-6 text-center text-sm font-medium text-muted">
            Nenhum jogador encontrado para &ldquo;{searchTerm}&rdquo;.
          </div>
        )}
      </motion.div>

      <LobbyConditionsModal
        open={conditionsOpen}
        onOpenChange={setConditionsOpen}
        balanceTeams={balanceTeams}
        onBalanceTeamsChange={setBalanceTeams}
        improvedLanes={improvedLanes}
        onImprovedLanesChange={setImprovedLanes}
        cartasAtivas={cartasAtivas}
        onCartasAtivasChange={setCartasAtivas}
        championsRandom={championsRandom}
        onChampionsRandomChange={setChampionsRandom}
        isDraftMode={isDraftMode}
      />

      <AnimatePresence>
        {draftOpen ? (
          <DraftOverlay
            key="draft-overlay"
            players={selectedPlayers}
            captainQueue={captainQueue}
            onCancel={() => {
              if (isPending) return;
              setDraftOpen(false);
            }}
            onConfirm={onConfirmDraft}
            isSubmitting={isPending}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {pendingCardReveal ? (
          <GameCardRevealOverlay
            key="card-reveal"
            payload={pendingCardReveal.payload}
            onContinue={() => {
              const id = pendingCardReveal.matchId;
              setPendingCardReveal(null);
              setSelected([]);
              router.push(matchPrePartidaPath(id));
            }}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {editingPlayer && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="w-full max-w-sm rounded-pop border-pop border-line bg-surface p-6 shadow-pop-lg"
            >
              <span className="pop-chip -rotate-2 bg-pop-yellow text-pure-black">
                PDL
              </span>
              <h3 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink">
                Atualizar pontuação
              </h3>
              <p className="text-sm font-medium text-muted">
                {editingPlayer.name}
              </p>
              <form className="mt-4 flex flex-col gap-4" onSubmit={onSubmitScore}>
                <Input
                  autoFocus
                  type="number"
                  min={0}
                  value={scoreDraft}
                  onChange={(event) => setScoreDraft(event.target.value)}
                  className="font-mono text-lg tabular-nums"
                />
                <div className="flex justify-end gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setEditingPlayer(null)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? "Salvando..." : "Salvar"}
                  </Button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isCreateModalOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-pop border-pop border-line bg-surface p-8 shadow-pop-lg"
            >
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-xl border-2 border-line bg-surface text-sm font-bold text-ink shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:bg-tint-pink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                aria-label="Fechar modal de novo jogador"
              >
                ✕
              </button>
              <PlayerForm
                layout="modal"
                onCancel={() => setIsCreateModalOpen(false)}
                onSuccess={() => {
                  setIsCreateModalOpen(false);
                  router.refresh();
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
