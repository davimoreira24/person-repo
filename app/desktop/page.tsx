import type { Metadata } from "next";
import { Download, MonitorDown } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";

export const metadata: Metadata = { title: "Person Desktop" };

const RELEASES_URL = "https://github.com/davimoreira24/person-repo/releases/latest";
const DOWNLOAD_URL = `${RELEASES_URL}/download/Person-Desktop-Setup.exe`;

const STEPS = [
  {
    title: "Baixe e instale",
    body: "O Windows pode mostrar \"O Windows protegeu o computador\" porque o app não tem assinatura paga. Clique em \"Mais informações\" e depois em \"Executar assim mesmo\".",
  },
  {
    title: "Cole o link da sua carteira",
    body: "Na primeira vez, o app pede o link privado da sua carteira (o mesmo que o organizador te mandou). Ele fica criptografado no seu PC.",
  },
  {
    title: "Jogue normal",
    body: "O app fica na bandeja, perto do relógio, e abre junto com o Windows. Quando a personalizada 5x5 termina, ele manda vencedor, campeões e KDA pro Person.",
  },
  {
    title: "Encerre a partida no site",
    body: "No \"Encerrar partida\" aparece a opção \"Dados do app\", já preenchida. É só conferir MVP e pior e confirmar.",
  },
];

export default function DesktopPage() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 pb-20 pt-28">
      <header className="flex flex-col gap-4">
        <span className="flex items-center gap-2 text-xs uppercase tracking-[0.4em] text-accent">
          <MonitorDown className="h-4 w-4" />
          Só pra Windows
        </span>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Person Desktop
        </h1>
        <p className="text-lg text-white/60">
          O Person num app, que manda o resultado das personalizadas sozinho. Sem upload de
          replay.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={DOWNLOAD_URL} className={buttonStyles({ variant: "default", className: "w-fit" })}>
            <Download className="h-4 w-4" />
            Baixar para Windows
          </a>
          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonStyles({ variant: "ghost", className: "w-fit" })}
          >
            Ver versões
          </a>
        </div>
      </header>

      <ol className="flex flex-col gap-4">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 font-bold text-accent">
              {i + 1}
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-semibold text-white">{step.title}</h2>
              <p className="text-sm text-white/60">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-xs text-white/35">
        O app só lê dados do cliente do LoL (quem está logado e a tela de fim de jogo). Ele nunca
        cria sala, mexe em time ou joga por você.
      </p>
    </section>
  );
}
