import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
import { getCompletedMatchesHistory } from "@/lib/queries/players";
import { MatchHistoryList } from "./_components/match-history-list";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HistoricoPage() {
  const entries = await getCompletedMatchesHistory();

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 pb-20 pt-10">
      <header className="flex flex-col gap-6">
        <Link
          href="/"
          className={buttonStyles({ variant: "ghost", size: "sm", className: "w-fit" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <div className="flex items-end gap-4">
          <span className="pop-sticker h-16 w-16 shrink-0 -rotate-6 bg-tint-lilac sm:h-20 sm:w-20">
            <History className="h-8 w-8 text-ink sm:h-10 sm:w-10" />
          </span>
          <div className="flex flex-col gap-2">
            <span className="pop-eyebrow">Arquivo da resenha</span>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-6xl">
              Histórico de partidas
            </h1>
          </div>
        </div>
        <p className="max-w-2xl text-base font-medium text-muted">
          Partidas encerradas, times, MVP e pior da partida — da mais recente
          pra mais antiga. Tudo registrado, ninguém esquece.
        </p>
      </header>

      <MatchHistoryList entries={entries} />
    </section>
  );
}
