"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { SeasonCountdown } from "@/components/season-countdown";

export function HomeHero() {
  return (
    <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-14 md:grid-cols-[1.15fr_0.85fr] md:pt-20">
      <div className="flex flex-col items-start gap-7">
        <motion.span
          className="pop-chip"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <span className="h-2 w-2 rounded-full bg-primary" />
          person dos crias · season 2
        </motion.span>

        <motion.h1
          className="font-display text-5xl font-extrabold leading-[0.98] tracking-[-0.03em] text-ink sm:text-6xl md:text-7xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.5, ease: "easeOut" }}
        >
          Monta o time,{" "}
          <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-yellow px-3 text-pure-black shadow-pop">
            aposta
          </span>{" "}
          e zoa quem perder.
        </motion.h1>

        <p className="max-w-lg text-lg leading-relaxed text-muted">
          Sorteio equilibrado pelo PDL, apostas com Person Coins, ranking da
          season e o resultado chegando sozinho pelo app.
        </p>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg">
            <Link href="/players">Modo clássico</Link>
          </Button>
          <Button variant="outline" asChild size="lg">
            <Link href="/players?mode=draft">Modo draft</Link>
          </Button>
        </div>

        <p className="max-w-md text-xs leading-relaxed text-muted">
          Campeões aleatórios viraram uma <b className="text-ink">regra</b>{" "}
          dentro de cada modo (em <b className="text-ink">Condições</b> da
          lobby) e combinam com clássico ou draft.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" asChild>
            <Link href="/ranking">Ver ranking</Link>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/historico">Histórico</Link>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <Link href="/temporadas">Temporadas</Link>
          </Button>
        </div>
      </div>

      <motion.div
        className="relative flex justify-center"
        initial={{ opacity: 0, rotate: -2, y: 12 }}
        animate={{ opacity: 1, rotate: 0, y: 0 }}
        transition={{ delay: 0.15, duration: 0.5, ease: "easeOut" }}
      >
        <span className="pop-sticker absolute -left-2 -top-8 z-10 h-24 w-24 -rotate-12 bg-accent text-sm text-pure-white sm:-left-6">
          season
          <br />2 tá
          <br />
          on
        </span>
        <SeasonCountdown variant="hero" />
      </motion.div>
    </div>
  );
}
