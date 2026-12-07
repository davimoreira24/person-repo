export type DesktopStatus = {
  lol:
    | { kind: "waiting" }
    | { kind: "elevated" }
    | { kind: "connected"; riotId: string | null; phase: string | null };
  person:
    | { kind: "unpaired" }
    | { kind: "checking"; personUrl: string }
    | { kind: "ok"; personUrl: string; playerName: string; activeMatchId: number | null }
    | { kind: "error"; personUrl: string; error: string };
  lastReport: { at: string; ok: boolean; message: string } | null;
  /** Sala personalizada aberta no cliente; null fora dela. */
  lobby: { humans: number; bots: number } | null;
  version: string;
};

export type PairResult = { ok: true } | { ok: false; error: string };

export type DesktopBridge = {
  getStatus(): Promise<DesktopStatus>;
  onStatus(callback: (status: DesktopStatus) => void): () => void;
  pair(link: string): Promise<PairResult>;
  unpair(): Promise<void>;
  openPerson(): Promise<void>;
  openWallet(): Promise<void>;
  createFromLobby(): Promise<PairResult>;
};
