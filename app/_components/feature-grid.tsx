"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const features = [
  {
    href: "/players",
    title: "Montar partida",
    description:
      "Escolhe os 10, o sorteio equilibra pelo PDL e manda times e lanes pro Discord.",
    tint: "bg-tint-yellow",
  },
  {
    href: "/ranking",
    title: "Ranking",
    description:
      "PDL da season, sequências, MVP e o palhaço da semana. Anti-amuleto incluso.",
    tint: "bg-tint-mint",
  },
  {
    href: "/historico",
    title: "Votação",
    description:
      "No fim de cada partida a galera vota no MVP e no pior. Ninguém escapa.",
    tint: "bg-tint-peach",
  },
  {
    href: "/desktop",
    title: "App desktop",
    description:
      "Lê o fim de jogo do LoL e preenche o resultado sozinho. Sem upload de replay.",
    tint: "bg-tint-lilac",
  },
];

export function FeatureGrid() {
  return (
    <motion.div
      id="features"
      className="mx-auto grid max-w-6xl gap-5 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={{
        visible: { transition: { staggerChildren: 0.08 } },
        hidden: {},
      }}
    >
      {features.map((feature, index) => (
        <motion.div
          key={feature.title}
          variants={{
            hidden: { opacity: 0, y: 16 },
            visible: { opacity: 1, y: 0 },
          }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <Link
            href={feature.href}
            className={cn(
              "pop-card pop-press flex h-full min-h-[180px] flex-col justify-between gap-6 p-5",
              feature.tint,
            )}
          >
            <span className="font-mono text-xs font-bold text-ink/70">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div>
              <h3 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">
                {feature.description}
              </p>
            </div>
          </Link>
        </motion.div>
      ))}
    </motion.div>
  );
}
