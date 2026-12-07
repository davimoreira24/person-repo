import {
  getPlayerCareerStatsMap,
  getPlayers,
  type PlayerCareerStats,
} from "@/lib/queries/players";
import { RankingList } from "./_components/ranking-list";
import { getWeeklyClownPlayerId } from "@/lib/queries/weekly-clown";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button-styles";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const defaultStats = (): PlayerCareerStats => ({
  wins: 0,
  losses: 0,
  mvpCount: 0,
  dudCount: 0,
});

export default async function RankingPage() {
  const [allPlayers, careerMap, clownPlayerId] = await Promise.all([
    getPlayers(),
    getPlayerCareerStatsMap(),
    getWeeklyClownPlayerId(),
  ]);

  const ranking = allPlayers
    .map((p) => ({
      ...p,
      careerStats: careerMap.get(p.id) ?? defaultStats(),
    }))
    .filter((p) => p.careerStats.wins + p.careerStats.losses > 0)
    .sort((a, b) => b.score - a.score);

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 pb-20 pt-10">
      <header className="flex flex-col gap-6">
        <Link
          href="/"
          className={buttonStyles({ variant: "ghost", size: "sm", className: "w-fit" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <span className="pop-eyebrow">Season atual · ordenado por PDL</span>
            <h1 className="font-display text-5xl font-extrabold tracking-tight text-ink sm:text-7xl">
              Ranking
            </h1>
            <p className="text-base font-medium text-muted">
              Quem tá amassando e quem tá só de passagem.
            </p>
          </div>
          <Link
            href="/temporadas"
            className={buttonStyles({ variant: "outline", size: "sm", className: "w-fit" })}
          >
            Seasons anteriores
          </Link>
        </div>
      </header>

      <RankingList players={ranking} clownPlayerId={clownPlayerId} />
    </section>
  );
}
