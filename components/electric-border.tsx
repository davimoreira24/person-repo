"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ElectricBorderProps {
  children?: ReactNode;
  /** Mantido por compatibilidade; a moldura usa o token `pop-orange`. */
  color?: string;
  /** Mantido por compatibilidade (sem efeito no estilo sticker). */
  speed?: number;
  /** Mantido por compatibilidade (sem efeito no estilo sticker). */
  chaos?: number;
  borderRadius?: number;
  className?: string;
  style?: CSSProperties;
}

/** Moldura "em chamas" para sequência de vitórias: borda laranja grossa + sticker 🔥. */
export function ElectricBorder({
  children,
  borderRadius = 18,
  className,
  style,
}: ElectricBorderProps) {
  return (
    <div
      className={cn("relative isolate overflow-visible", className)}
      style={{ borderRadius, ...style }}
    >
      <div
        className="pointer-events-none absolute -inset-[5px] rounded-[inherit] border-[4px] border-pop-orange shadow-pop"
        style={{ borderRadius: borderRadius + 4 }}
        aria-hidden
      />
      <span
        className="pop-sticker pointer-events-none absolute -right-3 -top-4 z-30 h-11 w-11 rotate-6 animate-wiggle bg-pop-orange text-lg shadow-pop-sm"
        title="Em chamas"
        aria-label="Em chamas"
        role="img"
      >
        🔥
      </span>
      <div className="relative z-[1] h-full w-full rounded-[inherit]">
        {children}
      </div>
    </div>
  );
}
