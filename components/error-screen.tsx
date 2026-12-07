import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ErrorScreen({
  sticker,
  title,
  description,
  code,
  children,
  className,
}: {
  sticker: string;
  title: string;
  description: ReactNode;
  code?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex w-full max-w-xl flex-col items-center px-6 py-16", className)}>
      <div className="pop-card relative w-full p-8 text-center">
        <span className="pop-sticker absolute -top-4 left-1/2 -translate-x-1/2 -rotate-3 bg-pop-yellow px-4 py-1 text-sm text-pure-black">
          {sticker}
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 text-sm font-medium text-muted sm:text-base">{description}</p>
        {code ? (
          <p className="mt-4 inline-block rounded-lg border-2 border-dashed border-line/40 px-3 py-1 font-mono text-xs text-muted">
            código: {code}
          </p>
        ) : null}
        {children ? (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
