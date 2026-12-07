"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/players", label: "Jogar" },
  { href: "/ranking", label: "Ranking" },
  { href: "/historico", label: "Histórico" },
  { href: "/temporadas", label: "Temporadas" },
  { href: "/analytics/campeoes", label: "Campeões" },
  { href: "/desktop", label: "App" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="relative z-30 border-b-pop border-line bg-paper/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Início" className="transition-transform hover:-rotate-2">
          <Logo size={38} className="[&>span]:hidden sm:[&>span]:inline" />
        </Link>

        <nav className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 py-1 sm:justify-center">
          {NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-lg border-2 px-3 py-1.5 text-sm font-bold transition-colors",
                  active
                    ? "border-line bg-pop-yellow text-pure-black shadow-pop-sm"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}
