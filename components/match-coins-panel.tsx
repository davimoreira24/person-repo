import { Ban, Coins } from "lucide-react";
import { getMatchBans, getMatchBetsSummary } from "@/lib/queries/wallet";
import { betPoolTotals } from "@/lib/coins/pool";

/** Bans comprados e bolo de apostas (Person Coins) de uma partida. */
export async function MatchCoinsPanel({
  matchId,
  settled = false,
}: {
  matchId: number;
  settled?: boolean;
}) {
  const [bans, bets] = await Promise.all([
    getMatchBans(matchId),
    getMatchBetsSummary(matchId),
  ]);

  if (bans.length === 0 && bets.length === 0) return null;

  const totals = betPoolTotals(bets);

  return (
    <div className="flex flex-col gap-3 rounded-pop border-pop border-line bg-tint-yellow p-4 text-sm text-ink shadow-pop">
      {bans.map((ban) => {
        const bannedFor = ban.team === 1 ? 2 : 1;
        return (
          <div key={ban.team} className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-line bg-pop-red text-pure-white">
              <Ban className="h-3.5 w-3.5" />
            </span>
            <span>
              <strong className="font-bold">{ban.championName}</strong> banido
              para o Time {bannedFor} ({bannedFor === 1 ? "Azul" : "Vermelho"})
              — compra de {ban.playerName}
            </span>
          </div>
        );
      })}
      {bets.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-line bg-pop-yellow text-pure-black">
              <Coins className="h-3.5 w-3.5" />
            </span>
            <span>
              Bolo de apostas: Time 1{" "}
              <strong className="font-mono tabular-nums">{totals[1]}</strong> ×
              Time 2{" "}
              <strong className="font-mono tabular-nums">{totals[2]}</strong>{" "}
              moedas
            </span>
          </div>
          {settled ? (
            <ul className="ml-9 flex flex-wrap gap-1.5 text-xs">
              {bets.map((b) => {
                const net = (b.payout ?? 0) - b.amount;
                return (
                  <li key={b.playerId} className="pop-chip px-2 py-0.5">
                    {b.playerName}{" "}
                    <span
                      className={`font-mono tabular-nums ${
                        net >= 0 ? "text-pop-green" : "text-pop-red"
                      }`}
                    >
                      {net >= 0 ? "+" : ""}
                      {net}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="ml-9 text-xs text-ink/70">
              {bets.length} aposta(s). Apostas e bans pelo link da carteira até
              confirmar a pré-partida.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
