"use client";

import { motion } from "framer-motion";

const SIZES = {
  sm: "-top-3 -right-3 h-8 w-8 text-base",
  md: "-top-4 -right-4 h-11 w-11 text-2xl",
  lg: "-top-9 left-1/2 -ml-9 h-[72px] w-[72px] text-4xl sm:-top-10 sm:-ml-10 sm:h-20 sm:w-20 sm:text-5xl",
} as const;

/** Palhaço da semana: quem mais levou "pior da partida" nos últimos 7 dias. */
export function ClownBadge({ size = "md" }: { size?: keyof typeof SIZES }) {
  return (
    <motion.span
      className={`pop-sticker pointer-events-none absolute z-20 select-none bg-pop-yellow shadow-pop-sm ${SIZES[size]}`}
      initial={{ rotate: -10 }}
      animate={{ rotate: [-10, 8, -10], y: [0, -2, 0] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      title="Palhaço da semana"
      aria-label="Palhaço da semana"
      role="img"
    >
      <span aria-hidden>🤡</span>
    </motion.span>
  );
}
