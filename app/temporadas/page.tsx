import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Award, Medal, Sparkles, Trophy } from "lucide-react";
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
  { icon: Trophy, card: "bg-tint-yellow md:-rotate-1", badge: "bg-pop-yellow text-pure-black" },
  { icon: Medal, card: "bg-tint-lilac", badge: "bg-accent text-pure-white" },
  { icon: Award, card: "bg-tint-peach md:rotate-1", badge: "bg-pop-orange text-pure-black" },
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
      className={`pop-card pop-press relative flex flex-col items-center gap-3 p-5 pt-7 text-center ${style.card}`}
    >
      <span
        className={`pop-sticker absolute -left-3 -top-4 h-12 w-12 -rotate-12 text-xl ${style.badge}`}
      >
        {index + 1}º
      </span>
      <Icon className="absolute right-4 top-4 h-6 w-6 text-ink" aria-hidden />
      <div className="relative h-16 w-16 overflow-hidden rounded-full border-pop border-line bg-surface">
        {standing.photoUrl ? (
          <Image
            src={standing.photoUrl}
            alt={standing.name}
            fill
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-display text-lg font-extrabold text-muted">
            {initials(standing.name)}
          </div>
        )}
      </div>
      <span className="font-display text-lg font-extrabold tracking-tight text-ink">
        {standing.name}
      </span>
      <span className="font-mono text-2xl font-bold tabular-nums text-ink">
        {standing.score} <span className="text-sm font-medium text-muted">PDLs</span>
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
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 pb-20 pt-12">
      <header className="flex flex-col gap-6">
        <Link
          href="/ranking"
          className={buttonStyles({ variant: "ghost", size: "sm", className: "w-fit" })}
        >
          <ArrowLeft className="h-4 w-4" />
          Ranking atual
        </Link>
        <div className="flex flex-col gap-3">
          <span className="pop-eyebrow">Hall da fama</span>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-6xl">
            Temporadas
          </h1>
          <p className="max-w-2xl text-lg text-muted">
            Ranking final congelado de cada season encerrada.
            {current
              ? ` Em andamento: ${current.name}, desde ${dateFormatter.format(current.startedAt)}.`
              : null}
          </p>
        </div>
      </header>

      {archived.length === 0 ? (
        <p className="pop-card border-dashed bg-surface-2 p-10 text-center font-medium text-muted shadow-none">
          Nenhuma season encerrada ainda. A história tá sendo escrita.
        </p>
      ) : null}

      {archived.map((season) => (
        <article key={season.id} className="pop-card flex flex-col gap-8 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {season.name}
            </h2>
            <span className="pop-chip -rotate-2 bg-tint-mint font-mono tabular-nums">
              {dateFormatter.format(season.startedAt)} —{" "}
              {season.endedAt ? dateFormatter.format(season.endedAt) : "…"}
            </span>
          </div>

          {season.standings.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-3">
              {season.standings.slice(0, 3).map((s, i) => (
                <div key={s.playerId} className="flex flex-col gap-3">
                  <PodiumCard standing={s} index={i} />
                  <Link
                    href={retroPath(season.id, s.playerId)}
                    className={buttonStyles({
                      variant: "outline",
                      size: "sm",
                      className: "w-full",
                    })}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Ver retrospectiva
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-medium text-muted">Ninguém pontuou nessa season.</p>
          )}

          {season.standings.length > 3 ? (
            <div className="overflow-x-auto rounded-xl border-pop border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2 text-xs font-bold uppercase tracking-[0.14em] text-muted">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="py-2.5 pr-3">Jogador</th>
                    <th className="py-2.5 pr-3 text-right">PDLs</th>
                    <th className="py-2.5 pr-3 text-right">V/D</th>
                    <th className="py-2.5 pr-3 text-right">MVP</th>
                    <th className="py-2.5 pr-3 text-right">Pior</th>
                    <th className="py-2.5 pr-3 text-right" />
                  </tr>
                </thead>
                <tbody className="text-ink">
                  {season.standings.slice(3).map((s) => (
                    <tr key={s.playerId} className="border-t-2 border-dashed border-line/20">
                      <td className="px-3 py-2.5 font-mono tabular-nums text-muted">
                        {s.position}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={playerProfilePath(s.playerId)}
                          className="font-semibold hover:text-primary"
                        >
                          {s.name}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">
                        {s.score}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        {s.wins}/{s.losses}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        {s.mvpCount}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        {s.dudCount}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <Link
                          href={retroPath(season.id, s.playerId)}
                          className="text-xs font-bold text-accent hover:underline"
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
