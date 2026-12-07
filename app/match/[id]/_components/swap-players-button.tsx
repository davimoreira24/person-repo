"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search, UserRoundX, X } from "lucide-react";
import { replayMatchAction } from "@/app/actions/player-actions";
import { unwrapAction } from "@/lib/actions/result";
import { GameCardRevealOverlay } from "@/components/game-card-reveal-overlay";
import { readLobbyConditionsFromStorage } from "@/lib/lobby-conditions-storage";
import { matchPrePartidaPath } from "@/lib/match/routes";
import type { CardRevealPayload } from "@/lib/match/game-card-types";
import { Button } from "@/components/ui/button";
import { buttonStyles } from "@/components/ui/button-styles";
import { cn } from "@/lib/utils";

type SwapPlayer = { id: number; name: string };

interface SwapPlayersButtonProps {
  matchId: number;
  isDraft: boolean;
  teams: { 1: SwapPlayer[]; 2: SwapPlayer[] };
  bench: SwapPlayer[];
}

function toggle(list: number[], id: number, max = Infinity) {
  if (list.includes(id)) return list.filter((x) => x !== id);
  return list.length >= max ? list : [...list, id];
}

export function SwapPlayersButton({ matchId, isDraft, teams, bench }: SwapPlayersButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [outIds, setOutIds] = useState<number[]>([]);
  const [inIds, setInIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [pendingReveal, setPendingReveal] = useState<{
    matchId: number;
    payload: CardRevealPayload;
  } | null>(null);

  useEffect(() => setMounted(true), []);

  const nameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of [...teams[1], ...teams[2], ...bench]) map.set(p.id, p.name);
    return map;
  }, [teams, bench]);

  const filteredBench = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? bench.filter((p) => p.name.toLowerCase().includes(q)) : bench;
  }, [bench, search]);

  const close = () => {
    if (isPending) return;
    setOpen(false);
    setOutIds([]);
    setInIds([]);
    setSearch("");
    setErrorMessage(null);
  };

  const canConfirm = outIds.length > 0 && outIds.length === inIds.length && !isPending;

  const confirm = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const { balanceTeams, improvedLanes, cartasAtivas, championsRandom } =
          readLobbyConditionsFromStorage();
        const result = await unwrapAction(
          replayMatchAction({
            matchId,
            substitutions: outIds.map((outPlayerId, i) => ({
              outPlayerId,
              inPlayerId: inIds[i]!,
            })),
            balanceTeams,
            improvedLanes,
            cartasAtivas,
            championsRandom,
          }),
        );
        setOpen(false);
        if (result.cardReveal) {
          setPendingReveal({ matchId: result.matchId, payload: result.cardReveal });
          return;
        }
        router.push(matchPrePartidaPath(result.matchId));
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : "Não foi possível criar a partida.",
        );
      }
    });
  };

  const chip = (selected: boolean, tone: "out" | "in") =>
    cn(
      "flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-bold transition-colors",
      selected
        ? tone === "out"
          ? "border-line bg-pop-red text-pure-white shadow-pop-sm"
          : "border-line bg-pop-green text-pure-white shadow-pop-sm"
        : "border-line/30 bg-surface text-ink hover:border-line",
    );

  const modal = (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-pure-black/50 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-labelledby="swap-title"
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="pop-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden shadow-pop-lg"
          >
            <div className="flex items-start justify-between gap-4 border-b-pop border-line bg-tint-peach p-5">
              <div>
                <h2 id="swap-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">
                  Trocar jogador
                </h2>
                <p className="mt-1 text-sm font-medium text-ink/70">
                  {isDraft
                    ? "Quem entra fica no time de quem saiu. As lanes são sorteadas de novo."
                    : "Os times são sorteados de novo com a galera nova, igual ao Jogar novamente."}
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Fechar"
                className={buttonStyles({ variant: "outline", size: "icon", className: "shrink-0 rounded-full shadow-pop-sm" })}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              <section>
                <h3 className="pop-eyebrow mb-3">1. Quem saiu?</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {([1, 2] as const).map((team) => (
                    <div key={team} className="flex flex-col gap-2">
                      <span
                        className={cn(
                          "text-xs font-bold uppercase tracking-[0.14em]",
                          team === 1 ? "text-team-blue" : "text-team-red",
                        )}
                      >
                        Time {team} · {team === 1 ? "Azul" : "Vermelho"}
                      </span>
                      {teams[team].map((p) => {
                        const selected = outIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className={chip(selected, "out")}
                            onClick={() => {
                              const next = toggle(outIds, p.id);
                              setOutIds(next);
                              setInIds((prev) => prev.slice(0, next.length));
                            }}
                          >
                            {selected ? <UserRoundX className="h-4 w-4 shrink-0" /> : null}
                            <span className="truncate">{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="pop-eyebrow mb-3">
                  2. Quem entra? {outIds.length > 0 ? `(${inIds.length}/${outIds.length})` : ""}
                </h3>
                {outIds.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-line/40 px-4 py-4 text-center text-sm font-medium text-muted">
                    Marque primeiro quem saiu.
                  </p>
                ) : bench.length === 0 ? (
                  <p className="rounded-xl border-2 border-dashed border-line/40 px-4 py-4 text-center text-sm font-medium text-muted">
                    Não tem mais ninguém cadastrado fora da partida.
                  </p>
                ) : (
                  <>
                    <label className="mb-3 flex items-center gap-2 rounded-xl border-pop border-line bg-surface px-3 py-2">
                      <Search className="h-4 w-4 text-muted" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar jogador…"
                        className="w-full bg-transparent text-sm font-medium text-ink placeholder:text-muted focus:outline-none"
                      />
                    </label>
                    <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                      {filteredBench.map((p) => {
                        const selected = inIds.includes(p.id);
                        const full = !selected && inIds.length >= outIds.length;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={full}
                            className={cn(chip(selected, "in"), full && "opacity-40")}
                            onClick={() => setInIds((prev) => toggle(prev, p.id, outIds.length))}
                          >
                            <span className="truncate">{p.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </section>

              {outIds.length > 0 ? (
                <section>
                  <h3 className="pop-eyebrow mb-3">Trocas</h3>
                  <ul className="flex flex-col gap-2">
                    {outIds.map((outId, i) => (
                      <li key={outId} className="flex items-center gap-2 text-sm font-bold text-ink">
                        <span className="pop-chip bg-tint-peach">{nameById.get(outId)}</span>
                        <ArrowRight className="h-4 w-4 text-muted" />
                        {inIds[i] ? (
                          <span className="pop-chip bg-tint-mint">{nameById.get(inIds[i]!)}</span>
                        ) : (
                          <span className="text-xs font-medium text-muted">escolha quem entra</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {errorMessage ? (
                <p className="rounded-xl border-2 border-line bg-pop-red/15 px-4 py-3 text-sm font-bold text-pop-red">
                  {errorMessage}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end gap-3 border-t-pop border-line bg-surface p-4">
              <Button type="button" variant="outline" onClick={close} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="button" onClick={confirm} disabled={!canConfirm}>
                {isPending ? "Criando…" : "Criar partida com as trocas"}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Trocar jogador
      </Button>
      {mounted ? createPortal(modal, document.body) : null}
      <AnimatePresence>
        {pendingReveal ? (
          <GameCardRevealOverlay
            key="swap-card-reveal"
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
