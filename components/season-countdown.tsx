"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Gift, Sparkles } from "lucide-react";
import {
  COUNTDOWN_ENDED_TEXT,
  COUNTDOWN_TITLE,
  getSeasonCountdownParts,
  SEASON_END_LABEL,
  type SeasonCountdownParts,
} from "@/lib/season-countdown";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

type SeasonCountdownProps = {
  variant?: "hero" | "banner";
};

/**
 * Contagem só após mount: `Date.now()` no SSR vs cliente gerava HTML
 * diferente e quebrava a hidratação.
 */
export function SeasonCountdown({ variant = "hero" }: SeasonCountdownProps) {
  const [mounted, setMounted] = useState(false);
  const [parts, setParts] = useState<SeasonCountdownParts | null>(null);

  useEffect(() => {
    setMounted(true);
    const tick = () => setParts(getSeasonCountdownParts());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  if (variant === "banner") {
    return (
      <div
        className="relative z-20 border-b-pop border-line bg-pop-yellow text-pure-black"
        role="status"
        aria-live="polite"
        aria-busy={!mounted}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-1.5 text-center text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.14em]">
            <Gift className="h-3.5 w-3.5" aria-hidden />
            Falta pro {COUNTDOWN_TITLE}
          </span>
          {!mounted || !parts ? (
            <span className="font-mono text-sm tabular-nums opacity-50">···</span>
          ) : parts.ended ? (
            <span>{COUNTDOWN_ENDED_TEXT}</span>
          ) : (
            <>
              <span className="rounded-md border-2 border-pure-black bg-pure-white px-2 py-0.5 font-mono text-sm tabular-nums">
                {parts.days}d {pad2(parts.hours)}h {pad2(parts.minutes)}m{" "}
                {pad2(parts.seconds)}s
              </span>
              <span className="font-medium opacity-70">{SEASON_END_LABEL}</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="w-full max-w-lg"
      initial={false}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="pop-card relative bg-tint-yellow p-5 sm:p-6">
        <div className="relative flex flex-col items-center gap-4 text-center">
          <div className="pop-chip">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Contagem regressiva
          </div>

          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {COUNTDOWN_TITLE}
            </h2>
            <p className="mt-1 text-xs font-medium text-muted">
              {SEASON_END_LABEL}
            </p>
          </div>

          {!mounted || !parts ? (
            <div
              className="grid w-full grid-cols-4 gap-2 sm:gap-3"
              aria-hidden
            >
              {["Dias", "Horas", "Min", "Seg"].map((label) => (
                <div
                  key={label}
                  className="flex flex-col items-center gap-1.5 rounded-xl border-pop border-line bg-surface px-2 py-3 shadow-pop-sm sm:px-3"
                >
                  <span className="font-display text-2xl font-extrabold tabular-nums text-ink/25 sm:text-3xl">
                    ··
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          ) : parts.ended ? (
            <p className="rounded-xl border-pop border-line bg-surface px-4 py-3 text-sm font-medium text-ink">
              {COUNTDOWN_ENDED_TEXT}
            </p>
          ) : (
            <div
              className="grid w-full grid-cols-4 gap-2 sm:gap-3"
              aria-label={`Tempo restante até o ${COUNTDOWN_TITLE}`}
            >
              <CountdownUnit label="Dias" value={parts.days} pad={false} />
              <CountdownUnit label="Horas" value={parts.hours} />
              <CountdownUnit label="Min" value={parts.minutes} />
              <CountdownUnit label="Seg" value={parts.seconds} />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function CountdownUnit({
  label,
  value,
  pad = true,
}: {
  label: string;
  value: number;
  pad?: boolean;
}) {
  const display = pad ? pad2(value) : String(value);

  return (
    <div className="flex flex-col items-center gap-1.5 rounded-xl border-pop border-line bg-surface px-2 py-3 shadow-pop-sm sm:px-3">
      <motion.span
        key={display}
        className="font-display text-2xl font-extrabold tabular-nums text-ink sm:text-3xl"
        initial={{ opacity: 0.85, y: -2 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
      >
        {display}
      </motion.span>
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
        {label}
      </span>
    </div>
  );
}
