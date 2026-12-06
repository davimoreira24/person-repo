"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { SeasonWrapped } from "@/lib/queries/season-wrapped";
import { playerProfilePath } from "@/lib/match/routes";

type Slide = { key: string; gradient: string; content: ReactNode };

function Big({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 180, damping: 14, delay: 0.25 }}
      className="font-display text-7xl font-black leading-none text-white drop-shadow-[0_4px_30px_rgba(0,0,0,0.5)] sm:text-8xl"
    >
      {children}
    </motion.div>
  );
}

function Line({ children, delay = 0.1 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.p
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay, duration: 0.5 }}
      className="max-w-md text-xl font-semibold text-white/90 sm:text-2xl"
    >
      {children}
    </motion.p>
  );
}

function Small({ children, delay = 0.6 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.p
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay }}
      className="max-w-sm text-base text-white/70"
    >
      {children}
    </motion.p>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

function buildSlides(d: SeasonWrapped): Slide[] {
  const slides: Slide[] = [];
  const first = d.player.name.split(" ")[0];
  const suffix = d.season.inProgress ? " (até agora)" : "";

  slides.push({
    key: "intro",
    gradient: "from-[#1a0b3d] via-[#3b1d8f] to-[#0b0420]",
    content: (
      <>
        <Line>Retrospectiva {d.season.name}{suffix}</Line>
        <Big>{first}</Big>
        <Small>Bora ver o que você aprontou no Rift.</Small>
      </>
    ),
  });

  if (d.games === 0) {
    slides.push({
      key: "empty",
      gradient: "from-[#222] via-[#333] to-[#111]",
      content: (
        <>
          <Big>0</Big>
          <Line>partidas nessa season.</Line>
          <Small>Nem apareceu. A Person sentiu sua falta (ou não).</Small>
        </>
      ),
    });
    return slides;
  }

  slides.push({
    key: "games",
    gradient: "from-[#062a3d] via-[#0a5c7a] to-[#03141d]",
    content: (
      <>
        <Line>Você jogou</Line>
        <Big>{d.games}</Big>
        <Line delay={0.5}>partidas</Line>
        <Small>
          {d.wins} vitórias, {d.losses} derrotas · {pct(d.winRate)} de vitória
        </Small>
      </>
    ),
  });

  slides.push({
    key: "streaks",
    gradient: "from-[#0b3d1a] via-[#1d8f4a] to-[#04200b]",
    content: (
      <>
        <Line>Maior sequência de vitórias</Line>
        <Big>{d.longestWinStreak}</Big>
        <Small>
          E a maior sequência de derrotas foi de {d.longestLossStreak}.{" "}
          {d.longestLossStreak >= 4 ? "Fase difícil, hein?" : "Nada mal."}
        </Small>
      </>
    ),
  });

  if (d.favoriteLane) {
    slides.push({
      key: "lane",
      gradient: "from-[#3d2a06] via-[#8f6a1d] to-[#201404]",
      content: (
        <>
          <Line>Sua casa no mapa</Line>
          <Big>{d.favoriteLane.label}</Big>
          <Small>
            Caiu {d.favoriteLane.games}x nessa rota.{" "}
            {d.favoriteLane.label === "Atirador" ? "O sorteio te persegue." : ""}
          </Small>
        </>
      ),
    });
  }

  if (d.topChampions.length > 0) {
    const [top, ...rest] = d.topChampions;
    slides.push({
      key: "champions",
      gradient: "from-[#3d0626] via-[#8f1d5c] to-[#200414]",
      content: (
        <>
          <Line>Seu campeão da season</Line>
          <Big>{top!.name}</Big>
          <Small>
            {top!.games} jogos, {top!.wins} vitórias.
            {rest.length > 0
              ? ` Depois vieram ${rest.map((c) => c.name).join(" e ")}.`
              : ""}
          </Small>
        </>
      ),
    });
  }

  slides.push({
    key: "awards",
    gradient: "from-[#3d3306] via-[#c9a227] to-[#201a04]",
    content: (
      <>
        <Line>MVP</Line>
        <Big>{d.mvpCount}x</Big>
        <Line delay={0.5}>Pior da partida: {d.dudCount}x</Line>
        <Small>
          {d.dudCount > d.mvpCount
            ? "Mais vezes no lixo do que no pódio. Acontece."
            : d.mvpCount > 0
              ? "Mais herói do que vilão. Respeito."
              : "Nem herói, nem vilão: figurante."}
        </Small>
      </>
    ),
  });

  if (d.bestGame) {
    const g = d.bestGame;
    slides.push({
      key: "best",
      gradient: "from-[#061a3d] via-[#1d4a8f] to-[#040b20]",
      content: (
        <>
          <Line>Sua melhor partida</Line>
          <Big>
            {g.kills}/{g.deaths}/{g.assists}
          </Big>
          <Small>
            Partida #{g.matchId}
            {g.championName ? ` de ${g.championName}` : ""}. Essa foi pra emoldurar.
          </Small>
        </>
      ),
    });
  }

  if (d.bestDuo) {
    slides.push({
      key: "duo",
      gradient: "from-[#063d3a] via-[#1d8f86] to-[#04201e]",
      content: (
        <>
          <Line>Sua dupla perfeita</Line>
          <Big>{d.bestDuo.name}</Big>
          <Small>
            {d.bestDuo.wins} vitórias em {d.bestDuo.games} jogos no mesmo time.
          </Small>
        </>
      ),
    });
  }

  if (d.nemesis) {
    slides.push({
      key: "nemesis",
      gradient: "from-[#3d0606] via-[#8f1d1d] to-[#200404]",
      content: (
        <>
          <Line>Seu carrasco</Line>
          <Big>{d.nemesis.name}</Big>
          <Small>
            Você perdeu {d.nemesis.losses} de {d.nemesis.games} jogos contra essa pessoa.
          </Small>
        </>
      ),
    });
  }

  if (d.coinsEarned > 0) {
    slides.push({
      key: "coins",
      gradient: "from-[#3d3006] via-[#b8860b] to-[#201804]",
      content: (
        <>
          <Line>Person Coins ganhas jogando</Line>
          <Big>{d.coinsEarned}</Big>
          <Small>Gastou em ban ou guardou debaixo do colchão?</Small>
        </>
      ),
    });
  }

  slides.push({
    key: "summary",
    gradient: "from-[#140b3d] via-[#2a1d8f] to-[#070420]",
    content: (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl border border-white/20 bg-black/30 p-6 backdrop-blur"
      >
        <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-white/30 bg-white/10">
          {d.player.photoUrl ? (
            <Image src={d.player.photoUrl} alt={d.player.name} fill className="object-cover" />
          ) : null}
        </div>
        <div className="text-center">
          <div className="font-display text-3xl font-black text-white">{d.player.name}</div>
          <div className="text-sm text-white/60">
            {d.season.name}
            {suffix}
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-3 text-center">
          {[
            ["Posição", d.position ? `${d.position}º de ${d.totalPlayers}` : "—"],
            ["Partidas", String(d.games)],
            ["Vitórias", pct(d.winRate)],
            ["MVP / Pior", `${d.mvpCount} / ${d.dudCount}`],
            ["Rota", d.favoriteLane?.label ?? "—"],
            ["Campeão", d.topChampions[0]?.name ?? "—"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white/10 px-2 py-2">
              <div className="text-[10px] uppercase tracking-wider text-white/50">{label}</div>
              <div className="truncate text-lg font-bold text-white">{value}</div>
            </div>
          ))}
        </div>
        <div className="text-xs text-white/40">Person dos Crias · tira print e manda no grupo</div>
      </motion.div>
    ),
  });

  return slides;
}

export function WrappedSlides({ data }: { data: SeasonWrapped }) {
  const slides = useMemo(() => buildSlides(data), [data]);
  const [index, setIndex] = useState(0);

  const next = useCallback(
    () => setIndex((i) => Math.min(slides.length - 1, i + 1)),
    [slides.length],
  );
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const slide = slides[index]!;

  if (!mounted) return <div className="fixed inset-0 bg-black" />;

  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-hidden bg-black">
      <AnimatePresence mode="wait">
        <motion.div
          key={slide.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-5 bg-gradient-to-br px-8 text-center ${slide.gradient}`}
          onClick={(e) => {
            const x = e.clientX / window.innerWidth;
            if (x < 0.3) prev();
            else next();
          }}
        >
          {slide.content}
        </motion.div>
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex gap-1.5 p-4">
        {slides.map((s, i) => (
          <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full bg-white transition-all duration-300 ${
                i <= index ? "w-full" : "w-0"
              }`}
            />
          </div>
        ))}
      </div>

      <Link
        href={playerProfilePath(data.player.id)}
        className="absolute right-4 top-8 rounded-full bg-black/40 p-2 text-white/80 hover:text-white"
        aria-label="Fechar retrospectiva"
      >
        <X className="h-5 w-5" />
      </Link>

      <div className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-xs text-white/40">
        Toque ou use as setas · {index + 1}/{slides.length}
      </div>
    </div>,
    document.body,
  );
}
