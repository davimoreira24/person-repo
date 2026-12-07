import { getChallengeRevealForMatch } from "@/lib/queries/challenge";
import { Swords } from "lucide-react";

type ChallengeRevealSectionProps = {
  matchId: number;
  winnerTeam: 1 | 2;
};

export async function ChallengeRevealSection({
  matchId,
  winnerTeam,
}: ChallengeRevealSectionProps) {
  const entries = await getChallengeRevealForMatch(matchId, winnerTeam);

  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="rounded-pop border-pop border-line bg-tint-lilac p-4 text-sm text-ink shadow-pop-sm">
      <div className="mb-3 flex items-center gap-2 text-ink">
        <Swords className="h-4 w-4" />
        <span className="text-[11px] font-bold uppercase tracking-[0.12em]">
          Desafio PDL — revelação
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {entries.map((entry) => (
          <li
            key={entry.playerId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-line bg-surface px-3 py-2"
          >
            <span className="font-bold text-ink">{entry.name}</span>
            <span
              className={
                entry.pdlDelta > 0
                  ? "font-bold text-pop-green"
                  : "font-bold text-pop-red"
              }
            >
              {entry.isWinner ? "Venceu" : "Perdeu"} com desafio (
              {entry.pdlDelta > 0 ? "+" : ""}
              {entry.pdlDelta} PDL do time)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
