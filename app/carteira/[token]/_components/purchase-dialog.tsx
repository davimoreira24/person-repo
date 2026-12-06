"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Coins, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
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
    ring: "border-red-500/50 shadow-[0_0_60px_-10px_rgba(239,68,68,0.6)]",
    glow: "from-red-600/30 via-red-900/10 to-transparent",
    stamp: "text-red-500",
    button: "bg-red-600 text-white hover:bg-red-500",
  },
  gold: {
    ring: "border-[#E6C357]/50 shadow-[0_0_60px_-10px_rgba(230,195,87,0.6)]",
    glow: "from-[#E6C357]/25 via-[#E6C357]/5 to-transparent",
    stamp: "text-[#E6C357]",
    button: "bg-[#E6C357] text-black hover:bg-[#f0d470]",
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
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => phase !== "loading" && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={request.heading}
            className={`relative w-full max-w-sm overflow-hidden rounded-3xl border bg-[#0b0f17] p-6 ${tone.ring}`}
            initial={{ y: 40, scale: 0.92, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 40, scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b ${tone.glow}`}
            />
            {phase !== "loading" ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="absolute right-4 top-4 rounded-full p-1 text-white/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}

            <div className="relative flex flex-col items-center gap-4 text-center">
              {request.image ? (
                <div className="relative">
                  <motion.img
                    src={request.image}
                    alt=""
                    className={`h-24 w-24 rounded-2xl border-2 object-cover ${
                      phase === "done" && request.tone === "ban"
                        ? "border-red-500 grayscale"
                        : "border-white/20"
                    }`}
                    animate={phase === "done" ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                    transition={{ duration: 0.4 }}
                  />
                  {phase === "done" && request.tone === "ban" ? (
                    <motion.div
                      className="absolute left-1/2 top-1/2 h-1.5 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500"
                      initial={{ scaleX: 0, rotate: -35 }}
                      animate={{ scaleX: 1, rotate: -35 }}
                      transition={{ duration: 0.25 }}
                    />
                  ) : null}
                </div>
              ) : null}

              {phase === "done" ? (
                <motion.div
                  initial={{ scale: 2.2, opacity: 0, rotate: -8 }}
                  animate={{ scale: 1, opacity: 1, rotate: -4 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className={`font-display text-4xl font-black uppercase tracking-wider ${tone.stamp}`}
                >
                  {request.successLabel}
                </motion.div>
              ) : (
                <>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {request.heading}
                  </h2>
                  <div className="text-sm text-white/65">{request.description}</div>

                  <div className="grid w-full grid-cols-2 gap-2 text-sm">
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-white/40">
                        Custo
                      </div>
                      <div className="flex items-center justify-center gap-1 font-bold text-[#FFD700]">
                        <Coins className="h-4 w-4" />
                        {request.cost}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-white/40">
                        Saldo depois
                      </div>
                      <div className="font-bold text-white">{balance - request.cost}</div>
                    </div>
                  </div>

                  {error ? (
                    <div className="w-full rounded-xl border border-red-400/45 bg-red-400/10 px-3 py-2 text-sm text-red-200">
                      {error}
                    </div>
                  ) : null}

                  <div className="flex w-full gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      disabled={phase === "loading"}
                      onClick={onClose}
                    >
                      Cancelar
                    </Button>
                    <button
                      type="button"
                      disabled={phase === "loading"}
                      onClick={confirm}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition disabled:opacity-60 ${tone.button}`}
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
