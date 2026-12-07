import type { Session } from "./store";

export type LolAccount = { puuid: string; gameName?: string; tagLine?: string };

export type MeResponse = {
  ok: true;
  player: { id: number; name: string; photoUrl: string | null; coins: number; score: number };
  activeMatch: { matchId: number; team: 1 | 2 } | null;
};

export type GameReportResponse = {
  ok: true;
  matchId: number;
  matchedPlayers: number;
  reports: number;
};

/** Erro com status HTTP; `status === 0` é falha de rede. */
export class PersonApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
  get retryable() {
    return this.status === 0 || this.status >= 500;
  }
}

const TIMEOUT_MS = 15_000;

async function post<T>(session: Session, path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(new URL(path, session.personUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new PersonApiError(0, "Sem conexão com o Person.");
  }

  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new PersonApiError(res.status, data?.error ?? `O Person respondeu ${res.status}.`);
  }
  return data as T;
}

export function fetchMe(session: Session, lol: LolAccount | null) {
  return post<MeResponse>(session, "/api/desktop/me", { lol });
}

export function sendGameReport(session: Session, lol: LolAccount, eog: unknown) {
  return post<GameReportResponse>(session, "/api/desktop/game-report", { lol, eog });
}

/** Aceita o link inteiro da carteira (https://.../carteira/<uuid>). */
export function parseWalletLink(input: string): Session {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Cole o link inteiro da sua carteira, começando com https://");
  }
  const match = url.pathname.match(/\/carteira\/([0-9a-f-]{36})\/?$/i);
  if (!match) {
    throw new Error("Esse link não é de uma carteira do Person.");
  }
  return { personUrl: url.origin, token: match[1]!.toLowerCase() };
}
