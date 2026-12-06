import { app, safeStorage } from "electron";
import fs from "node:fs";
import path from "node:path";

type StoredConfig = {
  personUrl?: string;
  /** Token da carteira, criptografado com safeStorage (base64). */
  tokenEnc?: string;
  lastReportedGameId?: string;
};

const file = () => path.join(app.getPath("userData"), "person-desktop.json");

function read(): StoredConfig {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as StoredConfig;
  } catch {
    return {};
  }
}

function write(next: StoredConfig) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(next, null, 2), "utf8");
}

export type Session = { personUrl: string; token: string };

export function loadSession(): Session | null {
  const cfg = read();
  if (!cfg.personUrl || !cfg.tokenEnc) return null;
  try {
    const token = safeStorage.decryptString(Buffer.from(cfg.tokenEnc, "base64"));
    return { personUrl: cfg.personUrl, token };
  } catch {
    return null;
  }
}

export function saveSession(session: Session) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("O Windows não liberou a criptografia local; não dá pra guardar o link com segurança.");
  }
  const tokenEnc = safeStorage.encryptString(session.token).toString("base64");
  write({ ...read(), personUrl: session.personUrl, tokenEnc });
}

export function clearSession() {
  const { lastReportedGameId } = read();
  write({ lastReportedGameId });
}

export function getLastReportedGameId(): string | undefined {
  return read().lastReportedGameId;
}

export function setLastReportedGameId(gameId: string) {
  write({ ...read(), lastReportedGameId: gameId });
}
