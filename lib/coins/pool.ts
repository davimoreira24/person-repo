export type BetPoolTotals = { 1: number; 2: number };

export type BetInput = { id: number; playerId: number; team: number; amount: number };

export type BetSettlement = {
  refunded: boolean;
  payouts: Array<{ betId: number; playerId: number; payout: number }>;
};

/**
 * Apostas em bolo: o time vencedor recebe de volta o que apostou mais o bolo do perdedor,
 * proporcional ao valor apostado. Se só um lado apostou, todos são reembolsados.
 */
export function computeBetSettlement(
  bets: BetInput[],
  winnerTeam: 1 | 2,
): BetSettlement {
  const winners = bets.filter((b) => b.team === winnerTeam);
  const losers = bets.filter((b) => b.team !== winnerTeam);

  if (winners.length === 0 || losers.length === 0) {
    return {
      refunded: true,
      payouts: bets.map((b) => ({ betId: b.id, playerId: b.playerId, payout: b.amount })),
    };
  }

  const winnerPool = winners.reduce((s, b) => s + b.amount, 0);
  const loserPool = losers.reduce((s, b) => s + b.amount, 0);

  const payouts = winners.map((b) => ({
    betId: b.id,
    playerId: b.playerId,
    payout: b.amount + Math.floor((loserPool * b.amount) / winnerPool),
  }));

  const distributed = payouts.reduce((s, p) => s + p.payout, 0);
  const remainder = winnerPool + loserPool - distributed;
  if (remainder > 0) {
    const biggest = winners.reduce((a, b) => (b.amount > a.amount ? b : a));
    const target = payouts.find((p) => p.betId === biggest.id)!;
    target.payout += remainder;
  }

  for (const b of losers) {
    payouts.push({ betId: b.id, playerId: b.playerId, payout: 0 });
  }

  return { refunded: false, payouts };
}

export function betPoolTotals(bets: Array<{ team: number; amount: number }>): BetPoolTotals {
  const totals: BetPoolTotals = { 1: 0, 2: 0 };
  for (const b of bets) {
    if (b.team === 1 || b.team === 2) totals[b.team] += b.amount;
  }
  return totals;
}

/** Quanto cada moeda apostada no time devolve se ele vencer (ex.: 1.8x). */
export function poolMultiplier(totals: BetPoolTotals, team: 1 | 2): number | null {
  const mine = totals[team];
  const other = totals[team === 1 ? 2 : 1];
  if (mine === 0 || other === 0) return null;
  return (mine + other) / mine;
}
