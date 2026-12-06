import type { Metadata } from "next";
import { Check, Download, MonitorDown, Upload } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
import { LogoMark } from "@/components/brand/logo";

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

const STEP_TINTS = ["bg-pop-yellow", "bg-tint-mint", "bg-tint-lilac", "bg-tint-pink"];

const MOCK_STATUS = [
  { icon: "LoL", title: "League of Legends", body: "Conectado · em jogo", tint: "bg-tint-yellow" },
  { icon: "P", title: "Person", body: "Pareado com a sua carteira", tint: "bg-tint-pink" },
  { icon: "↑", title: "Último envio", body: "Partida enviada (10/10 jogadores)", tint: "bg-tint-mint" },
];

function AppMockup() {
  return (
    <div className="relative" aria-hidden>
      <span className="pop-sticker absolute -right-3 -top-6 z-10 h-20 w-20 rotate-12 bg-pop-yellow text-xs text-pure-black">
        sem
        <br />
        replay!
      </span>
      <div className="pop-card overflow-hidden shadow-pop-lg md:-rotate-1">
        <div className="flex items-center justify-between border-b-pop border-line bg-primary px-4 py-2 text-xs font-bold text-pure-white">
          <span>Person Desktop</span>
          <span className="flex gap-3 font-mono">
            <span>—</span>
            <span>✕</span>
          </span>
        </div>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2.5">
            <LogoMark size={36} />
            <span className="font-display text-lg font-extrabold tracking-tight text-ink">
              person dos crias
            </span>
          </div>
          {MOCK_STATUS.map((s) => (
            <div
              key={s.title}
              className="flex items-center gap-3 rounded-xl border-2 border-line bg-surface px-3 py-2.5"
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-line font-display text-xs font-extrabold text-ink ${s.tint}`}
              >
                {s.icon}
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-bold text-ink">{s.title}</span>
                <span className="flex items-center gap-1 truncate text-xs text-muted">
                  <Check className="h-3 w-3 shrink-0 text-pop-green" />
                  {s.body}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="pop-card mt-4 flex items-center gap-3 p-3 md:ml-8 md:rotate-1">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-line bg-primary text-pure-white">
          <Upload className="h-4 w-4" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-bold text-ink">Resultado enviado pro Person</span>
          <span className="truncate text-xs text-muted">
            Abra o Person pra confirmar MVP e encerrar.
          </span>
        </div>
      </div>
    </div>
  );
}

export default function DesktopPage() {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 pb-20 pt-12">
      <div className="grid items-center gap-12 md:grid-cols-[0.9fr_1.1fr]">
        <AppMockup />

        <header className="flex flex-col items-start gap-5">
          <span className="pop-chip -rotate-2 bg-tint-lilac">
            <MonitorDown className="h-3.5 w-3.5" />
            Só pra Windows
          </span>
          <h1 className="font-display text-5xl font-extrabold leading-[0.98] tracking-[-0.03em] text-ink sm:text-6xl">
            Person Desktop:{" "}
            <span className="inline-block rotate-1 rounded-xl border-pop border-line bg-pop-yellow px-3 text-pure-black shadow-pop">
              o resultado
            </span>{" "}
            chega sozinho.
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-muted">
            O Person num app, que manda o resultado das personalizadas sozinho. Sem upload de
            replay.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={DOWNLOAD_URL}
              className={buttonStyles({ variant: "default", size: "lg", className: "w-fit" })}
            >
              <Download className="h-4 w-4" />
              Baixar para Windows
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className={buttonStyles({ variant: "outline", size: "lg", className: "w-fit" })}
            >
              Ver versões
            </a>
          </div>
        </header>
      </div>

      <div className="flex flex-col gap-5">
        <div>
          <span className="pop-eyebrow">Passo a passo</span>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Como funciona
          </h2>
        </div>
        <ol className="grid gap-5 sm:grid-cols-2">
          {STEPS.map((step, i) => (
            <li key={step.title} className="pop-card flex gap-4 p-5">
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-pop border-line font-display text-xl font-extrabold ${
                  i === 0 ? "text-pure-black" : "text-ink"
                } ${STEP_TINTS[i % STEP_TINTS.length]} ${i % 2 === 0 ? "-rotate-6" : "rotate-6"}`}
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <p className="rounded-xl border-2 border-dashed border-line/40 px-4 py-3 text-xs font-medium text-muted">
        O app só lê dados do cliente do LoL (quem está logado e a tela de fim de jogo). Ele nunca
        cria sala, mexe em time ou joga por você.
      </p>
    </section>
  );
}
