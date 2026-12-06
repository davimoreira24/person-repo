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
    <div className="flex flex-col gap-3 rounded-2xl border border-[#FFD700]/20 bg-[#FFD700]/[0.04] p-4 text-sm text-white/75">
      {bans.map((ban) => {
        const bannedFor = ban.team === 1 ? 2 : 1;
        return (
          <div key={ban.team} className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-red-300" />
            <span>
              <strong className="text-red-200">{ban.championName}</strong> banido para o
              Time {bannedFor} ({bannedFor === 1 ? "Azul" : "Vermelho"}) — compra de{" "}
              {ban.playerName}
            </span>
          </div>
        );
      })}
      {bets.length > 0 ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#FFD700]" />
            <span>
              Bolo de apostas: Time 1 <strong>{totals[1]}</strong> × Time 2{" "}
              <strong>{totals[2]}</strong> moedas
            </span>
          </div>
          {settled ? (
            <ul className="ml-6 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/55">
              {bets.map((b) => {
                const net = (b.payout ?? 0) - b.amount;
                return (
                  <li key={b.playerId}>
                    {b.playerName}{" "}
                    <span className={net >= 0 ? "text-emerald-300" : "text-red-300"}>
                      {net >= 0 ? "+" : ""}
                      {net}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="ml-6 text-xs text-white/45">
              {bets.length} aposta(s). Apostas e bans pelo link da carteira até confirmar a
              pré-partida.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
