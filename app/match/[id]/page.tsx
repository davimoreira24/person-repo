import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonStyles } from "@/components/ui/button";
import { buildPoopRoastByPlayerId } from "@/lib/match/poop-roast";
import {
  getCurrentWinAndLossStreakByPlayerIds,
  getMatchById,
  getPlayers,
  type MatchWithTeams,
} from "@/lib/queries/players";
import { TeamDisplay } from "./_components/team-display";
import { CompleteMatchDialog } from "./_components/complete-match-dialog";
import { ReplayMatchButton } from "./_components/replay-match-button";
import { ReplayDraftButton } from "./_components/replay-draft-button";
import { SwapPlayersButton } from "./_components/swap-players-button";
import { ChallengeRevealSection } from "./_components/challenge-reveal-section";
import { RankingSection } from "./_components/ranking-section";
import { MatchCoinsPanel } from "@/components/match-coins-panel";
import { Mic } from "lucide-react";
import { getWeeklyClownPlayerId } from "@/lib/queries/weekly-clown";
import { getMatchGameReports } from "@/lib/queries/game-reports";
import { getCaptainTicketQueue } from "@/lib/queries/wallet";

interface MatchPageProps {
  params: { id: string };
}

const formatDateTime = (date: Date | null) => {
  if (!date) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export default async function MatchPage({ params }: MatchPageProps) {
  const { id } = params;
  const matchId = Number(id);

  if (Number.isNaN(matchId)) {
    notFound();
  }

  const match = await getMatchById(matchId);

  if (!match) {
    notFound();
  }

  if (!match.winnerTeam && !match.loadoutCompletedAt) {
    redirect(`/match/${matchId}/pre-partida`);
  }

  const streakIds = [
    ...match.teams[1].map((p) => p.playerId),
    ...match.teams[2].map((p) => p.playerId),
  ];
  const { wins: winStreakMap, losses: lossStreakMap } =
    await getCurrentWinAndLossStreakByPlayerIds(streakIds);

  const matchForView: MatchWithTeams = {
    ...match,
    teams: {
      1: match.teams[1].map((p) => ({
        ...p,
        winStreak: winStreakMap.get(p.playerId) ?? 0,
        lossStreak: lossStreakMap.get(p.playerId) ?? 0,
      })),
      2: match.teams[2].map((p) => ({
        ...p,
        winStreak: winStreakMap.get(p.playerId) ?? 0,
        lossStreak: lossStreakMap.get(p.playerId) ?? 0,
      })),
    },
  };

  const poopRoastByPlayerId = buildPoopRoastByPlayerId(
    matchForView.id,
    matchForView,
  );

  const [allPlayers, clownPlayerId, gameReports, captainQueue] = await Promise.all([
    getPlayers(),
    getWeeklyClownPlayerId(),
    match.winnerTeam ? Promise.resolve([]) : getMatchGameReports(matchId),
    getCaptainTicketQueue(),
  ]);

  const matchPlayerIds = new Set<number>([
    ...matchForView.teams[1].map((p) => p.playerId),
    ...matchForView.teams[2].map((p) => p.playerId),
  ]);
  const draftReplayPlayers = allPlayers.filter((p) => matchPlayerIds.has(p.id));

  const winnerPlayers = matchForView.winnerTeam
    ? matchForView.teams[matchForView.winnerTeam]
    : [];
  const loserTeam = matchForView.winnerTeam
    ? (matchForView.winnerTeam === 1 ? 2 : 1)
    : null;
  const loserPlayers = loserTeam ? matchForView.teams[loserTeam] : [];
  const mvpName = matchForView.awards.mvpPlayerId
    ? winnerPlayers.find(
        (player) => player.playerId === matchForView.awards.mvpPlayerId,
      )?.name
    : null;
  const dudName = matchForView.awards.dudPlayerId
    ? loserPlayers.find(
        (player) => player.playerId === matchForView.awards.dudPlayerId,
      )?.name
    : null;

  const ranking = allPlayers
    .slice()
    .sort((a, b) => {
      if (b.score === a.score) {
        return a.name.localeCompare(b.name);
      }
      return b.score - a.score;
    })
    .slice(0, 10);

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 pb-20 pt-28">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/players"
            className={buttonStyles({
              variant: "ghost",
              size: "sm",
              className: "w-fit",
            })}
          >
            Voltar
          </Link>
          {matchForView.winnerTeam ? null : (
            <CompleteMatchDialog match={matchForView} gameReports={gameReports} />
          )}
        </div>
        <div>
          <span className="pop-eyebrow">
            Partida <span className="font-mono tabular-nums">#{matchForView.id}</span>
          </span>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Resultado dos{" "}
            <span className="inline-block -rotate-2 rounded-xl border-pop border-line bg-pop-yellow px-2 text-pure-black shadow-pop">
              times
            </span>
          </h1>
          <p className="mt-2 text-sm text-muted">
            Criada em {formatDateTime(matchForView.createdAt)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {matchForView.gameMode === "draft" && (
              <span className="pop-chip -rotate-2 bg-primary text-[10px] uppercase tracking-[0.1em] text-pure-white">
                Draft
              </span>
            )}
            {matchForView.championsRandom && (
              <span className="pop-chip rotate-1 bg-tint-lilac text-[10px] uppercase tracking-[0.1em]">
                Campeões aleatórios
              </span>
            )}
            {matchForView.roflImportedAt && (
              <span className="pop-chip -rotate-1 bg-tint-yellow text-[10px] uppercase tracking-[0.1em]">
                Importado do replay
                {matchForView.gameLengthMs
                  ? ` · ${Math.round(matchForView.gameLengthMs / 60000)} min`
                  : ""}
              </span>
            )}
          </div>
          {matchForView.championsRandom && (
            <p className="mt-2 text-sm font-medium text-ink/75">
              Um campeão compatível com cada rota foi sorteado automaticamente.
            </p>
          )}
          {matchForView.gameMode === "draft" && (
            <p className="mt-2 text-sm font-medium text-ink/75">
              Times escolhidos por capitães; lanes sorteadas dentro de cada
              time.
            </p>
          )}
        </div>
        {matchForView.winnerTeam ? (
          <div className="pop-card flex flex-col gap-3 p-5 text-sm text-ink/80">
            <span>
              Time vencedor:{" "}
              <span className="pop-chip -rotate-2 bg-pop-yellow text-pure-black">
                🏆 Time {matchForView.winnerTeam}
              </span>
            </span>
            {mvpName && (
              <span>
                MVP: <span className="font-bold text-primary">{mvpName}</span>{" "}
                (+35 PDLs ao todo)
              </span>
            )}
            {dudName && (
              <span>
                Pior da partida:{" "}
                <span className="font-bold text-pop-red">{dudName}</span> (-35
                PDLs ao todo)
              </span>
            )}
            {matchForView.aiRecap ? (
              <blockquote className="flex gap-3 rounded-xl border-2 border-line bg-tint-lilac p-4 text-sm italic leading-relaxed text-ink">
                <Mic className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                {matchForView.aiRecap}
              </blockquote>
            ) : null}
            <ChallengeRevealSection
              matchId={matchForView.id}
              winnerTeam={matchForView.winnerTeam!}
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {matchForView.gameMode === "draft" ? (
                <ReplayDraftButton players={draftReplayPlayers} captainQueue={captainQueue} />
              ) : (
                <ReplayMatchButton matchId={matchForView.id} />
              )}
              <SwapPlayersButton
                matchId={matchForView.id}
                isDraft={matchForView.gameMode === "draft"}
                teams={{
                  1: matchForView.teams[1].map((p) => ({ id: p.playerId, name: p.name })),
                  2: matchForView.teams[2].map((p) => ({ id: p.playerId, name: p.name })),
                }}
                bench={allPlayers
                  .filter((p) => !matchPlayerIds.has(p.id))
                  .map((p) => ({ id: p.id, name: p.name }))
                  .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))}
              />
              <Link
                href={
                  matchForView.gameMode === "draft"
                    ? "/players?mode=draft"
                    : "/players"
                }
                className={buttonStyles({ variant: "outline" })}
              >
                Voltar pro lobby
              </Link>
            </div>
          </div>
        ) : (
          <CompleteMatchDialog match={matchForView} gameReports={gameReports} />
        )}
      </header>

      <MatchCoinsPanel
        matchId={matchForView.id}
        settled={matchForView.winnerTeam != null}
      />

      <TeamDisplay
        match={matchForView}
        poopRoastByPlayerId={poopRoastByPlayerId}
        clownPlayerId={clownPlayerId}
      />

      {matchForView.winnerTeam && (
        <RankingSection
          matchId={matchForView.id}
          ranking={ranking}
          mvpId={matchForView.awards.mvpPlayerId}
          dudId={matchForView.awards.dudPlayerId}
        />
      )}
    </section>
  );
}
