"use client";

import { cn } from "@/lib/utils";

/** Background custom só pra esses jogadores. */
const SPECIAL_BACKGROUNDS: Record<
  number,
  { kind: "shape-waves"; text: string }
> = {
  22: { kind: "shape-waves", text: "GOAT" },
};

type ProfileBackgroundProps = {
  playerId: number;
  rankPosition: number;
  /** Tem prioridade sobre qualquer background especial. */
  isWeeklyClown?: boolean;
};

type BannerVariant = {
  fill: string;
  word: string;
  wordColor: string;
  dotColor: string;
  stickers: Array<{ label: string; className: string }>;
};

function bannerFor(
  playerId: number,
  rankPosition: number,
  isWeeklyClown: boolean,
): BannerVariant {
  if (isWeeklyClown) {
    return {
      fill: "bg-pop-red",
      word: "PALHAÇO",
      wordColor: "text-pure-white/20",
      dotColor: "rgb(255 255 255 / 0.25)",
      stickers: [
        { label: "🤡", className: "left-[6%] top-10 h-16 w-16 -rotate-12 bg-pop-yellow text-3xl" },
        { label: "🤡", className: "right-[8%] top-24 h-12 w-12 rotate-12 bg-surface text-2xl" },
        { label: "honk", className: "right-[22%] top-6 h-14 w-14 -rotate-6 bg-pop-yellow text-sm text-pure-black" },
      ],
    };
  }

  const special = SPECIAL_BACKGROUNDS[playerId];
  if (special) {
    return {
      fill: "bg-pop-blue",
      word: special.text,
      wordColor: "text-pure-white/20",
      dotColor: "rgb(255 255 255 / 0.25)",
      stickers: [
        { label: "🐐", className: "left-[7%] top-12 h-16 w-16 -rotate-12 bg-pop-yellow text-3xl" },
        { label: special.text, className: "right-[8%] top-20 h-16 w-16 rotate-6 bg-primary text-sm text-pure-white" },
      ],
    };
  }

  if (rankPosition === 1) {
    return {
      fill: "bg-pop-yellow",
      word: "#1",
      wordColor: "text-pure-black/10",
      dotColor: "rgb(0 0 0 / 0.14)",
      stickers: [
        { label: "👑", className: "left-[7%] top-12 h-16 w-16 -rotate-12 bg-surface text-3xl" },
        { label: "TOP 1", className: "right-[8%] top-20 h-16 w-16 rotate-6 bg-primary text-sm text-pure-white" },
      ],
    };
  }

  if (rankPosition === 2) {
    return {
      fill: "bg-tint-lilac",
      word: "#2",
      wordColor: "text-ink/10",
      dotColor: "rgb(var(--ink) / 0.14)",
      stickers: [
        { label: "🥈", className: "left-[7%] top-12 h-14 w-14 -rotate-12 bg-surface text-2xl" },
        { label: "VICE", className: "right-[8%] top-20 h-14 w-14 rotate-6 bg-pop-yellow text-xs text-pure-black" },
      ],
    };
  }

  if (rankPosition === 3) {
    return {
      fill: "bg-tint-peach",
      word: "#3",
      wordColor: "text-ink/10",
      dotColor: "rgb(var(--ink) / 0.14)",
      stickers: [
        { label: "🥉", className: "left-[7%] top-12 h-14 w-14 -rotate-12 bg-surface text-2xl" },
        { label: "PÓDIO", className: "right-[8%] top-20 h-14 w-14 rotate-6 bg-pop-blue text-[10px] text-pure-white" },
      ],
    };
  }

  return {
    fill: "bg-tint-mint",
    word: `#${rankPosition}`,
    wordColor: "text-ink/10",
    dotColor: "rgb(var(--ink) / 0.14)",
    stickers: [
      { label: "GG", className: "left-[7%] top-14 h-14 w-14 -rotate-12 bg-surface text-lg" },
      { label: "bora", className: "right-[9%] top-24 h-12 w-12 rotate-6 bg-tint-pink text-xs" },
    ],
  };
}

export function ProfileBackground({
  playerId,
  rankPosition,
  isWeeklyClown = false,
}: ProfileBackgroundProps) {
  const banner = bannerFor(playerId, rankPosition, isWeeklyClown);

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 z-0 h-[340px] overflow-hidden border-b-pop border-line sm:h-[400px] ${banner.fill}`}
      aria-hidden
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(${banner.dotColor} 1.5px, transparent 1.5px)`,
          backgroundSize: "16px 16px",
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={cn(
            "-rotate-6 select-none font-display text-[22vw] font-extrabold leading-none tracking-tighter sm:text-[16vw]",
            banner.wordColor,
          )}
        >
          {banner.word}
        </span>
      </div>
      <div className="hidden sm:block">
        {banner.stickers.map((sticker, i) => (
          <span
            key={`${sticker.label}-${i}`}
            className={cn("pop-sticker absolute text-ink", sticker.className)}
          >
            {sticker.label}
          </span>
        ))}
      </div>
    </div>
  );
}
