"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
import type { CoinActionResult } from "@/app/actions/coin-actions";

export type PurchaseRequest = {
  tone: "ban" | "gold";
  heading: string;
  description: ReactNode;
  image?: string | null;
  cost: number;
  confirmLabel: string;
  successLabel: string;
  action: () => Promise<CoinActionResult>;
};

type Phase = "confirm" | "loading" | "done";

const TONES = {
  ban: {
    band: "bg-tint-red",
    stamp: "bg-pop-red text-pure-white",
    button: "destructive",
  },
  gold: {
    band: "bg-tint-yellow",
    stamp: "bg-pop-yellow text-pure-black",
    button: "default",
  },
} as const;

export function PurchaseDialog({
  request,
  balance,
  onClose,
  onSuccess,
}: {
  request: PurchaseRequest | null;
  balance: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("confirm");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (request) {
      setPhase("confirm");
      setError(null);
    }
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase !== "loading") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [request, phase, onClose]);

  useEffect(() => {
    if (phase !== "done") return;
    const t = setTimeout(onClose, 1800);
    return () => clearTimeout(t);
  }, [phase, onClose]);

  const confirm = async () => {
    if (!request) return;
    setPhase("loading");
    setError(null);
    const result = await request.action();
    if (result.ok) {
      setPhase("done");
      onSuccess();
    } else {
      setError(result.error);
      setPhase("confirm");
    }
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const tone = request ? TONES[request.tone] : TONES.gold;

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {request ? (
        <motion.div
          key="purchase-backdrop"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-pure-black/50 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => phase !== "loading" && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={request.heading}
            className="pop-card relative w-full max-w-sm overflow-hidden shadow-pop-lg"
            initial={{ y: 40, scale: 0.92, opacity: 0, rotate: -2 }}
            animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
            exit={{ y: 40, scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-24 border-b-pop border-line ${tone.band}`}
            />
            {phase !== "loading" ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-line bg-surface text-ink shadow-pop-sm transition-transform hover:rotate-90"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}

            <div className="relative flex flex-col items-center gap-4 p-6 text-center">
              {request.image ? (
                <div className="relative">
                  <motion.img
                    src={request.image}
                    alt=""
                    className={`h-24 w-24 rounded-2xl border-pop border-line object-cover shadow-pop ${
                      phase === "done" && request.tone === "ban" ? "grayscale" : ""
                    }`}
                    animate={phase === "done" ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                    transition={{ duration: 0.4 }}
                  />
                  {phase === "done" && request.tone === "ban" ? (
                    <motion.div
                      className="absolute left-1/2 top-1/2 h-3 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-line bg-pop-red"
                      initial={{ scaleX: 0, rotate: -35 }}
                      animate={{ scaleX: 1, rotate: -35 }}
                      transition={{ duration: 0.25 }}
                    />
                  ) : null}
                </div>
              ) : null}

              {phase === "done" ? (
                <motion.div
                  initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
                  animate={{ scale: 1, opacity: 1, rotate: -6 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className={`my-2 rounded-xl border-pop border-line px-6 py-2 font-display text-4xl font-extrabold uppercase tracking-tight shadow-pop ${tone.stamp}`}
                >
                  {request.successLabel}
                </motion.div>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                    {request.heading}
                  </h2>
                  <div className="text-sm text-muted">{request.description}</div>

                  <div className="grid w-full grid-cols-2 gap-2 text-sm">
                    <div className="rounded-xl border-2 border-line bg-tint-yellow px-3 py-2">
                      <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                        Custo
                      </div>
                      <div className="flex items-center justify-center gap-1.5 font-mono text-lg font-bold tabular-nums text-ink">
                        <span
                          aria-hidden
                          className="inline-grid h-5 w-5 place-items-center rounded-full border-2 border-line bg-pop-yellow font-display text-[10px] font-extrabold leading-none text-pure-black"
                        >
                          $
                        </span>
                        {request.cost}
                      </div>
                    </div>
                    <div className="rounded-xl border-2 border-line bg-surface-2 px-3 py-2">
                      <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                        Saldo depois
                      </div>
                      <div className="font-mono text-lg font-bold tabular-nums text-ink">
                        {balance - request.cost}
                      </div>
                    </div>
                  </div>

                  {error ? (
                    <div className="w-full rounded-xl border-2 border-line bg-tint-red px-3 py-2 text-sm font-medium text-ink">
                      {error}
                    </div>
                  ) : null}

                  <div className="flex w-full gap-2">
                    <button
                      type="button"
                      className={buttonStyles({ variant: "outline", className: "flex-1" })}
                      disabled={phase === "loading"}
                      onClick={onClose}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className={buttonStyles({ variant: tone.button, className: "flex-1" })}
                      disabled={phase === "loading"}
                      onClick={confirm}
                    >
                      {phase === "loading" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : null}
                      {request.confirmLabel}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
