"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  type CardRevealPayload,
  ROULETTE_LAND_INDEX,
} from "@/lib/match/game-card-types";
import { Button } from "@/components/ui/button";
import { ImageOff } from "lucide-react";

/** Altura de cada frame da roleta (px) — manter alinhado com `computeFinalY`. */
const ITEM_H = 96;
const VIEW_H = 280;

function computeFinalY(): number {
  return -(ROULETTE_LAND_INDEX * ITEM_H) + VIEW_H / 2 - ITEM_H / 2;
}

type GameCardRevealOverlayProps = {
  payload: CardRevealPayload;
  onContinue: () => void;
};

export function GameCardRevealOverlay({
  payload,
  onContinue,
}: GameCardRevealOverlayProps) {
  const { card, rouletteSlots } = payload;
  const [phase, setPhase] = useState<"spin" | "reveal">("spin");

  useEffect(() => {
    const t = window.setTimeout(() => setPhase("reveal"), 4800);
    return () => clearTimeout(t);
  }, []);

  const finalY = computeFinalY();

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-paper p-4"
      style={{
        backgroundImage:
          "radial-gradient(rgb(var(--dot) / var(--dot-alpha)) 1.2px, transparent 1.2px)",
        backgroundSize: "18px 18px",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <AnimatePresence mode="wait">
        {phase === "spin" ? (
          <motion.div
            key="spin"
            className="flex w-full max-w-md flex-col items-center gap-6"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04, rotate: 2 }}
            transition={{ duration: 0.35 }}
          >
            <h2 className="text-center font-display text-3xl font-extrabold tracking-tight text-ink">
              Sorteando{" "}
              <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-yellow px-2 text-pure-black shadow-pop">
                cartinha…
              </span>
            </h2>
            <div
              className="relative w-full overflow-hidden rounded-pop border-pop border-line bg-surface shadow-pop-lg"
              style={{ height: VIEW_H }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-10 border-b-2 border-line bg-surface/75" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10 border-t-2 border-line bg-surface/75" />
              <div
                className="pointer-events-none absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 border-y-pop border-primary"
                style={{ height: ITEM_H }}
              />
              <span className="pop-sticker absolute left-2 top-1/2 z-30 h-8 w-8 -translate-y-1/2 -rotate-6 bg-primary text-sm text-pure-white shadow-pop-sm">
                ▶
              </span>

              <motion.div
                className="will-change-transform px-2"
                initial={{ y: 0 }}
                animate={{ y: finalY }}
                transition={{
                  duration: 4.2,
                  ease: [0.12, 0.85, 0.22, 1],
                }}
              >
                {rouletteSlots.map((slot) => (
                  <div
                    key={slot.key}
                    className="box-border flex w-full shrink-0 overflow-hidden border-b-2 border-line bg-surface-2"
                    style={{ height: ITEM_H }}
                  >
                    {slot.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URLs arbitrárias
                      <img
                        src={slot.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-tint-lilac">
                        <ImageOff
                          className="h-10 w-10 text-muted"
                          aria-hidden
                        />
                      </div>
                    )}
                  </div>
                ))}
              </motion.div>
            </div>
            <p className="text-center text-sm text-muted">
              Só as artes passam na roleta — nome e regras vêm depois.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="reveal"
            className="relative flex w-full max-w-lg flex-col items-center justify-center gap-8 px-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35 }}
          >
            <motion.span
              className="pop-chip z-20 -rotate-2 bg-pop-yellow text-sm text-pure-black shadow-pop-sm"
              initial={{ opacity: 0, y: -12, rotate: -12 }}
              animate={{ opacity: 1, y: 0, rotate: -2 }}
              transition={{ delay: 0.3, type: "spring", damping: 12, stiffness: 260 }}
            >
              🃏 Cartinha da rodada
            </motion.span>

            {/* Ondas que saem da carta */}
            <div
              className="relative flex min-h-[min(72vh,560px)] w-full max-w-[min(92vw,400px)] items-center justify-center"
              style={{ perspective: 1200 }}
            >
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/2 aspect-[3/4] w-[min(85%,340px)] -translate-x-1/2 -translate-y-1/2 rounded-pop border-pop border-primary"
                  initial={{ scale: 0.85, opacity: 0.55 }}
                  animate={{ scale: 1.35 + i * 0.12, opacity: 0 }}
                  transition={{
                    duration: 1.15,
                    delay: 0.08 + i * 0.12,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              ))}

              <motion.div
                className="relative z-10 w-full max-w-[min(92vw,400px)]"
                initial={{
                  scale: 0.35,
                  opacity: 0,
                  rotateX: 28,
                  rotateZ: -12,
                  y: 72,
                }}
                animate={{
                  scale: 1,
                  opacity: 1,
                  rotateX: 0,
                  rotateZ: 0,
                  y: 0,
                }}
                transition={{
                  type: "spring",
                  damping: 13,
                  stiffness: 220,
                  mass: 0.85,
                }}
                style={{ transformStyle: "preserve-3d" }}
              >
                <motion.div
                  className="relative overflow-hidden rounded-pop border-pop border-line bg-surface-2 shadow-pop-lg"
                  animate={{ y: [0, -6, 0] }}
                  transition={{
                    duration: 3.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  {card.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URLs arbitrárias
                    <img
                      src={card.imageUrl}
                      alt={card.title}
                      className="block w-full object-cover"
                      draggable={false}
                    />
                  ) : (
                    <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 bg-tint-lilac p-8">
                      <ImageOff className="h-16 w-16 text-muted" aria-hidden />
                      <span className="sr-only">{card.title}</span>
                    </div>
                  )}
                </motion.div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <Button
                type="button"
                size="lg"
                className="min-w-[220px]"
                onClick={onContinue}
              >
                Ir para a partida
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
