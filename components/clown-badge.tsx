"use client";

import { motion } from "framer-motion";

const SIZES = {
  sm: "-top-3 -right-2 text-xl",
  md: "-top-4 -right-3 text-3xl",
  lg: "-top-8 left-1/2 -translate-x-1/2 text-6xl sm:-top-9 sm:text-7xl",
} as const;

/** Palhaço da semana: quem mais levou "pior da partida" nos últimos 7 dias. */
export function ClownBadge({ size = "md" }: { size?: keyof typeof SIZES }) {
  return (
    <motion.span
      className={`pointer-events-none absolute z-20 select-none drop-shadow-[0_0_10px_rgba(255,60,60,0.7)] ${SIZES[size]}`}
      animate={{ rotate: [-12, 8, -12], y: [0, -3, 0] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      title="Palhaço da semana"
      aria-label="Palhaço da semana"
      role="img"
    >
      🤡
    </motion.span>
  );
}
