import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Award, Medal, Trophy } from "lucide-react";
import { buttonStyles } from "@/components/ui/button-styles";
import { playerProfilePath } from "@/lib/match/routes";
import {
  getArchivedSeasons,
  getCurrentSeason,
  type ArchivedSeasonStanding,
} from "@/lib/queries/seasons";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

const PODIUM = [
  { icon: Trophy, color: "text-[#FFD700]", border: "border-[#FFD700]/70" },
  { icon: Medal, color: "text-[#C0C0C0]", border: "border-[#C0C0C0]/70" },
  { icon: Award, color: "text-[#CD7F32]", border: "border-[#CD7F32]/70" },
];

function retroPath(seasonId: number, playerId: number) {
  return `/temporadas/${seasonId}/retrospectiva/${playerId}`;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function PodiumCard({
  standing,
  index,
}: {
  standing: ArchivedSeasonStanding;
  index: number;
}) {
  const style = PODIUM[index];
  const Icon = style.icon;
  return (
    <Link
      href={playerProfilePath(standing.playerId)}
      className={`flex flex-col items-center gap-3 rounded-2xl border bg-white/5 p-5 text-center transition hover:bg-white/10 ${style.border}`}
    >
      <Icon className={`h-7 w-7 ${style.color}`} />
      <div className="relative h-16 w-16 overflow-hidden rounded-full border-2 border-white/20">
        {standing.photoUrl ? (
          <Image
            src={standing.photoUrl}
            alt={standing.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-white/10 text-lg font-bold text-white/40">
            {initials(standing.name)}
          </div>
        )}
      </div>
      <span className="font-display text-lg font-bold text-white">
        {standing.name}
      </span>
      <span className={`text-2xl font-bold ${style.color}`}>
        {standing.score} <span className="text-sm text-white/50">PDLs</span>
      </span>
    </Link>
  );
}

export default async function TemporadasPage() {
  const [current, archived] = await Promise.all([
    getCurrentSeason(),
    getArchivedSeasons(),
  ]);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 pb-20 pt-28">
      <header className="flex flex-col gap-6">
        <Link
          href="/ranking"
          className={buttonStyles({ variant: "ghost", className: "w-fit" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Ranking atual
        </Link>
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Temporadas
          </h1>
          <p className="text-lg text-white/60">
            Ranking final congelado de cada season encerrada.
            {current
              ? ` Em andamento: ${current.name}, desde ${dateFormatter.format(current.startedAt)}.`
              : null}
          </p>
        </div>
      </header>

      {archived.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center text-white/50">
          Nenhuma season encerrada ainda.
        </p>
      ) : null}

      {archived.map((season) => (
        <article
          key={season.id}
          className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-black/30 p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-3xl font-bold text-white">
              {season.name}
            </h2>
            <span className="text-sm text-white/50">
              {dateFormatter.format(season.startedAt)} —{" "}
              {season.endedAt ? dateFormatter.format(season.endedAt) : "…"}
            </span>
          </div>

          {season.standings.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {season.standings.slice(0, 3).map((s, i) => (
                <div key={s.playerId} className="flex flex-col gap-2">
                  <PodiumCard standing={s} index={i} />
                  <Link
                    href={retroPath(season.id, s.playerId)}
                    className="text-center text-xs text-accent hover:underline"
                  >
                    Ver retrospectiva
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-white/50">Ninguém pontuou nessa season.</p>
          )}

          {season.standings.length > 3 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-white/40">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Jogador</th>
                    <th className="py-2 pr-3 text-right">PDLs</th>
                    <th className="py-2 pr-3 text-right">V/D</th>
                    <th className="py-2 pr-3 text-right">MVP</th>
                    <th className="py-2 pr-3 text-right">Pior</th>
                    <th className="py-2 text-right" />
                  </tr>
                </thead>
                <tbody className="text-white/80">
                  {season.standings.slice(3).map((s) => (
                    <tr key={s.playerId} className="border-t border-white/5">
                      <td className="py-2 pr-3 text-white/50">{s.position}</td>
                      <td className="py-2 pr-3">
                        <Link
                          href={playerProfilePath(s.playerId)}
                          className="hover:text-accent"
                        >
                          {s.name}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-right font-semibold">
                        {s.score}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {s.wins}/{s.losses}
                      </td>
                      <td className="py-2 pr-3 text-right">{s.mvpCount}</td>
                      <td className="py-2 pr-3 text-right">{s.dudCount}</td>
                      <td className="py-2 text-right">
                        <Link
                          href={retroPath(season.id, s.playerId)}
                          className="text-xs text-accent hover:underline"
                        >
                          Retrospectiva
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </article>
      ))}
    </section>
  );
}
