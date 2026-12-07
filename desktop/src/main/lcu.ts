import { EventEmitter } from "node:events";
import {
  ClientElevatedPermsError,
  LeagueClient,
  authenticate,
  createHttp1Request,
  createWebSocketConnection,
  type Credentials,
  type LeagueWebSocket,
} from "league-connect";
import type { LolAccount } from "./person-api";

export type LcuState =
  | { kind: "waiting" }
  | { kind: "elevated" }
  | { kind: "connected"; account: LolAccount | null; phase: string | null };

/** Bloco de fim de jogo como vem da LCU; o Person valida o formato. */
export type EogStatsBlock = {
  gameId: number | string;
  gameType?: string;
  teams?: Array<{ players?: unknown[] }>;
  [key: string]: unknown;
};

/** Jogador humano da sala; `team` 0 quando a LCU não informa o lado. */
export type LobbyMember = { puuid: string; gameName?: string; tagLine?: string; team: 0 | 1 | 2 };
export type CustomLobby = { members: LobbyMember[]; bots: number };
export type LobbySummary = { humans: number; bots: number };

type LobbyParticipant = {
  puuid?: string;
  summonerName?: string;
  gameName?: string;
  gameTag?: string;
  tagLine?: string;
  isBot?: boolean;
};
type LobbyDto = {
  gameConfig?: {
    isCustom?: boolean;
    customTeam100?: LobbyParticipant[];
    customTeam200?: LobbyParticipant[];
  };
  members?: LobbyParticipant[];
};

type Events = {
  state: [LcuState];
  endOfGame: [EogStatsBlock, LolAccount | null];
  lobby: [LobbySummary | null];
};

const EOG_PATH = "/lol-end-of-game/v1/eog-stats-block";
const LOBBY_PATH = "/lol-lobby/v2/lobby";

function lobbyParticipants(dto: LobbyDto | null): Array<[LobbyParticipant, 0 | 1 | 2]> | null {
  if (!dto?.gameConfig?.isCustom) return null;
  const blue = dto.gameConfig.customTeam100 ?? [];
  const red = dto.gameConfig.customTeam200 ?? [];
  if (blue.length + red.length > 0) {
    return [...blue.map((p) => [p, 1] as [LobbyParticipant, 1]), ...red.map((p) => [p, 2] as [LobbyParticipant, 2])];
  }
  return (dto.members ?? []).map((p) => [p, 0]);
}

function summarizeLobby(dto: LobbyDto | null): LobbySummary | null {
  const all = lobbyParticipants(dto);
  if (!all) return null;
  const humans = all.filter(([p]) => !p.isBot && p.puuid).length;
  return { humans, bots: all.length - humans };
}
const PHASE_PATH = "/lol-gameflow/v1/gameflow-phase";
const RETRY_MS = 5_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Conecta no cliente do LoL (LCU), reconecta quando ele fecha e avisa quando
 * uma personalizada 5x5 termina. Erros viram estado, nunca derrubam o app.
 */
export class LcuWatcher extends EventEmitter<Events> {
  private stopped = false;
  private ws: LeagueWebSocket | null = null;
  private client: LeagueClient | null = null;
  private credentials: Credentials | null = null;
  private account: LolAccount | null = null;
  private phase: string | null = null;
  private lastEogGameId: string | null = null;

  state: LcuState = { kind: "waiting" };

  start() {
    void this.loop();
  }

  stop() {
    this.stopped = true;
    this.teardown();
  }

  private setState(state: LcuState) {
    this.state = state;
    this.emit("state", state);
  }

  private teardown() {
    this.ws?.removeAllListeners();
    this.ws?.close();
    this.ws = null;
    this.client?.stop();
    this.client?.removeAllListeners();
    this.client = null;
    this.credentials = null;
  }

  private async loop() {
    while (!this.stopped) {
      try {
        const credentials = await authenticate({ awaitConnection: true, pollInterval: RETRY_MS });
        await this.connect(credentials);
        await new Promise<void>((resolve) => {
          this.client?.once("disconnect", () => resolve());
          this.ws?.once("close", () => resolve());
        });
      } catch (error) {
        if (error instanceof ClientElevatedPermsError) {
          this.setState({ kind: "elevated" });
        } else {
          console.warn("[lcu]", error);
        }
      }
      this.teardown();
      this.account = null;
      this.phase = null;
      this.setLobby(null);
      if (this.state.kind !== "elevated") this.setState({ kind: "waiting" });
      await sleep(RETRY_MS);
    }
  }

  private async connect(credentials: Credentials) {
    this.credentials = credentials;
    this.client = new LeagueClient(credentials, { pollInterval: RETRY_MS });
    this.client.start();

    this.ws = await createWebSocketConnection({
      authenticationOptions: { awaitConnection: true, pollInterval: RETRY_MS },
      maxRetries: 20,
      pollInterval: 1_500,
    });

    this.account = await this.fetchAccount();
    this.phase = await this.get<string>(PHASE_PATH);
    this.setState({ kind: "connected", account: this.account, phase: this.phase });

    this.ws.subscribe(PHASE_PATH, (phase: string | null) => {
      this.phase = phase;
      this.setState({ kind: "connected", account: this.account, phase });
      if (phase === "EndOfGame" || phase === "PreEndOfGame") void this.pollEndOfGame();
    });
    this.ws.subscribe("/lol-summoner/v1/current-summoner", () => {
      void this.fetchAccount().then((account) => {
        this.account = account;
        this.setState({ kind: "connected", account, phase: this.phase });
      });
    });
    this.ws.subscribe(EOG_PATH, (block: EogStatsBlock | null) => {
      if (block) this.handleEog(block);
    });

    this.setLobby(summarizeLobby(await this.get<LobbyDto>(LOBBY_PATH)));
    this.ws.subscribe(LOBBY_PATH, (dto: LobbyDto | null) => this.setLobby(summarizeLobby(dto)));
  }

  lobby: LobbySummary | null = null;

  private setLobby(summary: LobbySummary | null) {
    if (summary?.humans === this.lobby?.humans && summary?.bots === this.lobby?.bots) return;
    this.lobby = summary;
    this.emit("lobby", summary);
  }

  /** Sala personalizada atual com Riot ID de cada humano; null fora de personalizada. */
  async readCustomLobby(): Promise<CustomLobby | null> {
    const all = lobbyParticipants(await this.get<LobbyDto>(LOBBY_PATH));
    if (!all) return null;
    const humans = all.filter(([p]) => !p.isBot && p.puuid);
    const members = await Promise.all(
      humans.map(async ([p, team]): Promise<LobbyMember> => {
        let gameName = p.gameName;
        let tagLine = p.gameTag ?? p.tagLine;
        if (!gameName || !tagLine) {
          const summoner = await this.get<{ gameName?: string; tagLine?: string; displayName?: string }>(
            `/lol-summoner/v2/summoners/puuid/${encodeURIComponent(p.puuid!)}`,
          );
          gameName = gameName || summoner?.gameName || summoner?.displayName || p.summonerName;
          tagLine = tagLine || summoner?.tagLine;
        }
        return { puuid: p.puuid!, gameName: gameName || undefined, tagLine: tagLine || undefined, team };
      }),
    );
    return { members, bots: all.length - humans.length };
  }

  private async get<T>(url: string): Promise<T | null> {
    if (!this.credentials) return null;
    try {
      const res = await createHttp1Request({ method: "GET", url }, this.credentials);
      return res.ok ? res.json<T>() : null;
    } catch {
      return null;
    }
  }

  private async fetchAccount(): Promise<LolAccount | null> {
    const me = await this.get<{ puuid?: string; gameName?: string; tagLine?: string }>(
      "/lol-summoner/v1/current-summoner",
    );
    if (!me?.puuid) return null;
    return { puuid: me.puuid, gameName: me.gameName, tagLine: me.tagLine };
  }

  /** O bloco às vezes chega uns segundos depois da troca de fase. */
  private async pollEndOfGame() {
    for (let i = 0; i < 10 && !this.stopped; i++) {
      const block = await this.get<EogStatsBlock>(EOG_PATH);
      if (block?.gameId) {
        this.handleEog(block);
        return;
      }
      await sleep(2_000);
    }
  }

  private handleEog(block: EogStatsBlock) {
    const gameId = String(block.gameId ?? "");
    if (!gameId || gameId === this.lastEogGameId) return;

    const playerCount = (block.teams ?? []).reduce((n, t) => n + (t.players?.length ?? 0), 0);
    const isCustom = (block.gameType ?? "").toUpperCase() === "CUSTOM_GAME";
    if (!isCustom || playerCount !== 10) return;

    this.lastEogGameId = gameId;
    this.emit("endOfGame", block, this.account);
  }
}
