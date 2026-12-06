import { cn } from "@/lib/utils";

export function LogoMark({
  size = 40,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      className={cn("shrink-0", className)}
      aria-hidden
    >
      <g transform="rotate(-8 22 22)">
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="rgb(var(--pink))"
          stroke="rgb(var(--line))"
          strokeWidth="2.5"
        />
        <text
          x="22"
          y="28.2"
          textAnchor="middle"
          fontFamily="var(--font-display), sans-serif"
          fontWeight={800}
          fontSize="17"
          letterSpacing="-0.5"
          fill="#ffffff"
        >
          pdc
        </text>
      </g>
    </svg>
  );
}

export function Logo({
  className,
  size = 40,
  showWord = true,
}: {
  className?: string;
  size?: number;
  showWord?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      {showWord && (
        <span className="font-display text-xl font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-2xl">
          person dos crias
        </span>
      )}
    </span>
  );
}
