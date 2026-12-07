"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal, X } from "lucide-react";

export type LobbyConditionsModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  balanceTeams: boolean;
  onBalanceTeamsChange: (value: boolean) => void;
  improvedLanes: boolean;
  onImprovedLanesChange: (value: boolean) => void;
  cartasAtivas: boolean;
  onCartasAtivasChange: (value: boolean) => void;
  championsRandom: boolean;
  onChampionsRandomChange: (value: boolean) => void;
  /** Lobby em modo Draft? (afeta visibilidade de "Matchmaking balanceado"). */
  isDraftMode?: boolean;
};

const optionCard =
  "flex cursor-pointer items-start gap-3 rounded-pop border-pop border-line bg-surface p-4 shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:-translate-x-px hover:-translate-y-px hover:shadow-pop";

const checkbox =
  "mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-2 border-line accent-primary";

export function LobbyConditionsModal({
  open,
  onOpenChange,
  balanceTeams,
  onBalanceTeamsChange,
  improvedLanes,
  onImprovedLanesChange,
  cartasAtivas,
  onCartasAtivasChange,
  championsRandom,
  onChampionsRandomChange,
  isDraftMode = false,
}: LobbyConditionsModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lobby-conditions-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-pure-black/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 12 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-pop border-pop border-line bg-paper shadow-pop-lg"
          >
            <div className="flex items-center justify-between border-b-pop border-line bg-surface px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 -rotate-6 place-items-center rounded-xl border-2 border-line bg-primary text-pure-white shadow-pop-sm">
                  <SlidersHorizontal className="h-4 w-4" />
                </span>
                <h2
                  id="lobby-conditions-title"
                  className="font-display text-xl font-extrabold tracking-tight text-ink"
                >
                  Condições da partida
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="grid h-9 w-9 place-items-center rounded-xl border-2 border-line bg-surface text-ink shadow-pop-sm transition-[transform,box-shadow,background-color] duration-100 hover:bg-tint-pink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 px-6 py-5">
              <p className="text-sm text-muted">
                Ajustes opcionais antes de sortear/draftar os times. Liga o que
                quiser, ninguém vai julgar (muito).
              </p>

              {!isDraftMode ? (
                <label
                  className={`${optionCard} has-[:checked]:bg-tint-yellow`}
                >
                  <input
                    type="checkbox"
                    checked={balanceTeams}
                    onChange={(e) => onBalanceTeamsChange(e.target.checked)}
                    className={checkbox}
                  />
                  <span className="flex flex-col gap-1">
                    <span className="font-display font-extrabold text-ink">
                      ⚖️ Matchmaking balanceado
                    </span>
                    <span className="text-xs leading-relaxed text-muted">
                      Usa a pontuação (PDLs) no banco de dados para formar dois
                      times de 5 que minimizam a diferença de soma entre os
                      lados. A ordem das rotas dentro de cada time continua
                      aleatória.
                    </span>
                  </span>
                </label>
              ) : (
                <div className="rounded-pop border-pop border-dashed border-line/40 p-4 text-xs leading-relaxed text-muted">
                  <span className="block font-display font-extrabold text-ink/70">
                    ⚖️ Matchmaking balanceado
                  </span>
                  Indisponível no modo Draft — os capitães escolhem os times.
                </div>
              )}

              <label className={`${optionCard} has-[:checked]:bg-tint-lilac`}>
                <input
                  type="checkbox"
                  checked={improvedLanes}
                  onChange={(e) => onImprovedLanesChange(e.target.checked)}
                  className={checkbox}
                />
                <span className="flex flex-col gap-1">
                  <span className="font-display font-extrabold text-ink">
                    🛣️ Lanes melhoradas
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    Com base na última partida encerrada de cada jogador, evita
                    que ele caia na mesma rota duas vezes seguidas (mesmo índice:
                    topo, selva, meio, atirador, sup). Vale também depois do
                    draft, quando as lanes são sorteadas dentro de cada time.
                  </span>
                </span>
              </label>

              <label className={`${optionCard} has-[:checked]:bg-tint-mint`}>
                <input
                  type="checkbox"
                  checked={championsRandom}
                  onChange={(e) => onChampionsRandomChange(e.target.checked)}
                  className={checkbox}
                />
                <span className="flex flex-col gap-1">
                  <span className="font-display font-extrabold text-ink">
                    🎲 Campeões aleatórios
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    Sorteia 1 campeão compatível por rota (dados Meraki), sem
                    repetir campeão na partida quando possível. Funciona junto
                    com qualquer modo (clássico ou draft).
                  </span>
                </span>
              </label>

              <label className={`${optionCard} has-[:checked]:bg-tint-pink`}>
                <input
                  type="checkbox"
                  checked={cartasAtivas}
                  onChange={(e) => onCartasAtivasChange(e.target.checked)}
                  className={checkbox}
                />
                <span className="flex flex-col gap-1">
                  <span className="font-display font-extrabold text-ink">
                    🃏 Cartas ativas
                  </span>
                  <span className="text-xs leading-relaxed text-muted">
                    Ao iniciar ou re-jogar, sorteia uma cartinha de regra da tabela
                    <code className="mx-1 rounded-md border border-line/30 bg-surface-2 px-1 py-0.5 font-mono text-[10px] text-ink">
                      game_cards
                    </code>
                    (Supabase) com animação. Cadastre, edite ou desative cartas
                    por lá — o app só lê as ativas.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex justify-end border-t-2 border-dashed border-line/30 px-6 py-4">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Pronto
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
