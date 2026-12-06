"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type PoopStreakBorderProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

/**
 * Moldura "fedida" para sequência de derrotas: tracejado marrom-oliva + sticker 💩.
 * Só CSS, humor de flame.
 */
export function PoopStreakBorder({
  children,
  className,
  style,
}: PoopStreakBorderProps) {
  return (
    <div
      className={cn(
        "relative isolate h-full w-full overflow-visible rounded-pop",
        className,
      )}
      style={style}
    >
      <div
        className="pointer-events-none absolute -inset-[5px] rounded-[22px] border-[4px] border-dashed border-[rgb(122_92_46)] shadow-pop animate-poop-wobble dark:border-[rgb(176_150_90)]"
        aria-hidden
      />
      <span
        className="pop-sticker pointer-events-none absolute -right-3 -top-4 z-30 h-11 w-11 -rotate-6 animate-poop-wobble bg-[rgb(196_170_110)] text-lg shadow-pop-sm"
        title="Amuleto confirmado"
        aria-label="Amuleto confirmado"
        role="img"
      >
        💩
      </span>
      <div className="relative z-[1] h-full w-full rounded-pop">
        {children}
      </div>
    </div>
  );
}
