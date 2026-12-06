"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { SeasonWrapped } from "@/lib/queries/season-wrapped";
import { playerProfilePath } from "@/lib/match/routes";

type Slide = {
  key: string;
  /** Fundo chapado do slide (token da marca). */
  bg: string;
  /** Cor do texto com contraste garantido sobre `bg`. */
  fg: string;
  sticker?: { text: ReactNode; className: string };
  content: ReactNode;
};

function Big({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0, rotate: -6 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 180, damping: 14, delay: 0.25 }}
      className="max-w-full break-words font-display text-7xl font-extrabold leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-9xl"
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
      className="max-w-md font-display text-2xl font-extrabold tracking-tight sm:text-3xl"
    >
      {children}
    </motion.p>
  );
}

function Small({ children, delay = 0.6 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="max-w-sm rounded-xl border-pop border-line bg-surface px-4 py-2.5 text-base font-medium text-ink shadow-pop"
    >
      {children}
    </motion.p>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

const STAT_TINTS = [
  "bg-tint-yellow",
  "bg-tint-mint",
  "bg-tint-lilac",
  "bg-tint-pink",
  "bg-tint-peach",
  "bg-tint-red",
];

function buildSlides(d: SeasonWrapped): Slide[] {
  const slides: Slide[] = [];
  const first = d.player.name.split(" ")[0];
  const suffix = d.season.inProgress ? " (até agora)" : "";

  slides.push({
    key: "intro",
    bg: "bg-primary",
    fg: "text-pure-white",
    sticker: { text: <>season<br />wrapped</>, className: "bg-pop-yellow text-pure-black -rotate-12" },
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
      bg: "bg-surface-2",
      fg: "text-ink",
      sticker: { text: <>cadê<br />você?</>, className: "bg-pop-red text-pure-white rotate-6" },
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
    bg: "bg-pop-yellow",
    fg: "text-pure-black",
    sticker: { text: <>viciado<br />confirmado</>, className: "bg-primary text-pure-white rotate-6" },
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
    bg: "bg-tint-mint",
    fg: "text-ink",
    sticker: { text: <>on<br />fire</>, className: "bg-pop-orange text-pure-black -rotate-6" },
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
      bg: "bg-pop-orange",
      fg: "text-pure-black",
      sticker: { text: <>lar<br />doce lar</>, className: "bg-surface text-ink rotate-6" },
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
      bg: "bg-accent",
      fg: "text-pure-white",
      sticker: { text: <>main<br />demais</>, className: "bg-pop-yellow text-pure-black -rotate-12" },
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
    bg: "bg-tint-yellow",
    fg: "text-ink",
    sticker: { text: <>herói<br />ou vilão?</>, className: "bg-accent text-pure-white rotate-6" },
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
      bg: "bg-tint-lilac",
      fg: "text-ink",
      sticker: { text: <>pra<br />emoldurar</>, className: "bg-primary text-pure-white -rotate-6" },
      content: (
        <>
          <Line>Sua melhor partida</Line>
          <Big>
            <span className="font-mono tracking-[-0.06em]">
              {g.kills}/{g.deaths}/{g.assists}
            </span>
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
      bg: "bg-tint-pink",
      fg: "text-ink",
      sticker: { text: <>dupla<br />dinâmica</>, className: "bg-pop-yellow text-pure-black rotate-6" },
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
      bg: "bg-pop-red",
      fg: "text-pure-white",
      sticker: { text: <>trauma<br />eterno</>, className: "bg-surface text-ink -rotate-12" },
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
      bg: "bg-pop-yellow",
      fg: "text-pure-black",
      sticker: { text: <>$$$</>, className: "bg-pop-green text-pure-white rotate-12" },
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
    bg: "bg-primary",
    fg: "text-pure-white",
    content: (
      <motion.div
        initial={{ opacity: 0, y: 20, rotate: 0 }}
        animate={{ opacity: 1, y: 0, rotate: -1 }}
        className="pop-card relative flex w-full max-w-sm flex-col items-center gap-4 p-6 text-ink shadow-pop-lg"
      >
        <span className="pop-sticker absolute -right-4 -top-5 h-16 w-16 rotate-12 bg-pop-yellow text-xs text-pure-black">
          tira
          <br />
          print!
        </span>
        <div className="relative h-24 w-24 overflow-hidden rounded-full border-pop border-line bg-surface-2 shadow-pop-sm">
          {d.player.photoUrl ? (
            <Image src={d.player.photoUrl} alt={d.player.name} fill className="object-cover" />
          ) : null}
        </div>
        <div className="text-center">
          <div className="font-display text-3xl font-extrabold tracking-tight text-ink">
            {d.player.name}
          </div>
          <div className="text-sm font-medium text-muted">
            {d.season.name}
            {suffix}
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2.5 text-center">
          {[
            ["Posição", d.position ? `${d.position}º de ${d.totalPlayers}` : "—"],
            ["Partidas", String(d.games)],
            ["Vitórias", pct(d.winRate)],
            ["MVP / Pior", `${d.mvpCount} / ${d.dudCount}`],
            ["Rota", d.favoriteLane?.label ?? "—"],
            ["Campeão", d.topChampions[0]?.name ?? "—"],
          ].map(([label, value], i) => (
            <div
              key={label}
              className={`rounded-xl border-2 border-line px-2 py-2 ${STAT_TINTS[i % STAT_TINTS.length]}`}
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                {label}
              </div>
              <div className="truncate font-display text-lg font-extrabold text-ink">
                {value}
              </div>
            </div>
          ))}
        </div>
        <div className="text-xs font-medium text-muted">
          Person dos Crias · tira print e manda no grupo
        </div>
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

  if (!mounted) return <div className="fixed inset-0 bg-primary" />;

  return createPortal(
    <div className={`fixed inset-0 z-[60] overflow-hidden bg-paper ${slide.fg}`}>
      <AnimatePresence mode="wait">
        <motion.div
          key={slide.key}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.3 }}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-6 px-8 text-center ${slide.bg} ${slide.fg}`}
          onClick={(e) => {
            const x = e.clientX / window.innerWidth;
            if (x < 0.3) prev();
            else next();
          }}
        >
          {slide.sticker ? (
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 12, delay: 0.45 }}
              className="pointer-events-none absolute right-6 top-20 sm:right-[12%] sm:top-[16%]"
              aria-hidden
            >
              <span
                className={`pop-sticker h-24 w-24 p-2 text-sm sm:h-28 sm:w-28 sm:text-base ${slide.sticker.className}`}
              >
                {slide.sticker.text}
              </span>
            </motion.span>
          ) : null}
          {slide.content}
        </motion.div>
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex gap-1.5 p-4">
        {slides.map((s, i) => (
          <div
            key={s.key}
            className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-current"
          >
            <div
              className={`h-full bg-current transition-all duration-300 ${
                i <= index ? "w-full" : "w-0"
              }`}
            />
          </div>
        ))}
      </div>

      <Link
        href={playerProfilePath(data.player.id)}
        className="absolute right-4 top-9 grid h-10 w-10 place-items-center rounded-full border-pop border-line bg-surface text-ink shadow-pop-sm transition-transform hover:rotate-90"
        aria-label="Fechar retrospectiva"
      >
        <X className="h-5 w-5" />
      </Link>

      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <span className="pop-chip font-mono tabular-nums">
          Toque ou use as setas · {index + 1}/{slides.length}
        </span>
      </div>
    </div>,
    document.body,
  );
}
