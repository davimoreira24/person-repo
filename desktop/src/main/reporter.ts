import type { EogStatsBlock } from "./lcu";
import { PersonApiError, sendGameReport, type GameReportResponse, type LolAccount } from "./person-api";
import { getLastReportedGameId, setLastReportedGameId, type Session } from "./store";

export type ReportOutcome =
  | { ok: true; gameId: string; result: GameReportResponse }
  | { ok: false; gameId: string; error: string }
  | { ok: "skipped"; gameId: string };

const BACKOFF_MS = [0, 3_000, 10_000];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Manda o fim de jogo pro Person. Erros 4xx param na hora; rede e 5xx tentam até 3 vezes. */
export async function reportEndOfGame(
  session: Session,
  account: LolAccount | null,
  block: EogStatsBlock,
): Promise<ReportOutcome> {
  const gameId = String(block.gameId);
  if (getLastReportedGameId() === gameId) return { ok: "skipped", gameId };
  if (!account) {
    return { ok: false, gameId, error: "Não deu pra ler sua conta do LoL." };
  }

  let lastError = "Falha ao enviar.";
  for (const wait of BACKOFF_MS) {
    if (wait) await sleep(wait);
    try {
      const result = await sendGameReport(session, account, block);
      setLastReportedGameId(gameId);
      return { ok: true, gameId, result };
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
      if (error instanceof PersonApiError && !error.retryable) break;
    }
  }
  return { ok: false, gameId, error: lastError };
}
