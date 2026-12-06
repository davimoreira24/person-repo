#!/usr/bin/env node
// Manda pro Person um fim de jogo falso no formato da LCU, como o app faria.
//
// Uso:
//   PERSON_WALLET_TOKEN=<uuid> node scripts/send-sample-report.mjs \
//     --names "Nick1#TAG,Nick2#TAG,...(10, os 5 primeiros são o time azul)" \
//     --reporter "Nick1#TAG" [--puuid <puuid do reporter>] [--winner 100|200] [--url http://localhost:3001]

import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: process.env.PERSON_URL ?? "http://localhost:3001" },
    names: { type: "string" },
    reporter: { type: "string" },
    puuid: { type: "string" },
    winner: { type: "string", default: "100" },
    "game-id": { type: "string", default: String(Date.now()) },
  },
});

const token = process.env.PERSON_WALLET_TOKEN;
const names = (values.names ?? "").split(",").map((n) => n.trim()).filter(Boolean);
if (!token || names.length !== 10 || !values.reporter) {
  console.error("Precisa de PERSON_WALLET_TOKEN, --names com 10 Riot IDs e --reporter.");
  process.exit(1);
}

const splitRiotId = (riotId) => {
  const [gameName, tagLine = ""] = riotId.split("#");
  return { gameName: gameName.trim(), tagLine: tagLine.trim() };
};

const reporter = splitRiotId(values.reporter);
const reporterPuuid = values.puuid ?? randomUUID();
const CHAMPIONS = [266, 64, 103, 222, 412, 86, 157, 61, 51, 89];

const player = (riotId, i, teamId) => {
  const { gameName, tagLine } = splitRiotId(riotId);
  const isReporter = gameName.toLowerCase() === reporter.gameName.toLowerCase();
  return {
    championId: CHAMPIONS[i],
    puuid: isReporter ? reporterPuuid : randomUUID(),
    riotIdGameName: gameName,
    riotIdTagLine: tagLine,
    teamId,
    stats: {
      CHAMPIONS_KILLED: (i * 3) % 11,
      NUM_DEATHS: (i * 5) % 7,
      ASSISTS: (i * 7) % 13,
      TOTAL_DAMAGE_DEALT_TO_CHAMPIONS: 8000 + i * 1500,
    },
  };
};

const eog = {
  gameId: Number(values["game-id"]),
  gameLength: 1860,
  gameType: "CUSTOM_GAME",
  teams: [100, 200].map((teamId, t) => ({
    teamId,
    isWinningTeam: String(teamId) === values.winner,
    players: names.slice(t * 5, t * 5 + 5).map((n, i) => player(n, t * 5 + i, teamId)),
  })),
};

const res = await fetch(new URL("/api/desktop/game-report", values.url), {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ lol: { puuid: reporterPuuid, ...reporter }, eog }),
});
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
