import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
import { ResetSeasonForm } from "./_components/reset-season-form";

export const dynamic = "force-dynamic";

export default function ReiniciarSeasonPage() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 pb-20 pt-12">
      <Link
        href="/"
        className={buttonStyles({ variant: "ghost", size: "sm", className: "w-fit" })}
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar
      </Link>

      <header className="flex flex-col gap-4">
        <span className="pop-eyebrow">Zona de perigo</span>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Reiniciar{" "}
          <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-red px-3 text-pure-white shadow-pop">
            season
          </span>
        </h1>
        <p className="text-muted">
          Encerra a season atual: o ranking final (PDLs, vitórias, MVPs e
          piores) fica congelado em{" "}
          <Link href="/temporadas" className="font-bold text-accent underline">
            Temporadas
          </Link>
          , as partidas continuam no banco e todos os PDLs e Person Coins voltam a
          zero para a próxima season. Partidas ainda não encerradas passam para a nova
          season.
        </p>
        <div className="flex gap-3 rounded-xl border-pop border-line bg-tint-yellow p-4 text-sm font-medium text-ink shadow-pop-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            Não dá pra desfazer pelo app. Em produção, defina{" "}
            <code className="rounded-md border-2 border-line bg-surface px-1.5 py-0.5 font-mono text-xs">
              SEASON_RESET_SECRET
            </code>{" "}
            no ambiente e use o campo token abaixo para evitar resets acidentais.
          </p>
        </div>
      </header>

      <ResetSeasonForm />
    </section>
  );
}
