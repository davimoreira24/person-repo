import {
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  app,
  ipcMain,
  nativeImage,
  nativeTheme,
  shell,
} from "electron";
import path from "node:path";
import { autoUpdater } from "electron-updater";
import type { DesktopStatus, PairResult } from "../shared/status";
import { LcuWatcher, type LcuState } from "./lcu";
import { PersonApiError, fetchMe, parseWalletLink, type LolAccount } from "./person-api";
import { reportEndOfGame } from "./reporter";
import { clearSession, loadSession, saveSession, type Session } from "./store";

const ROOT = path.join(__dirname, "..", "..");
const ICON = path.join(ROOT, "assets", "icon.png");
const TRAY_ICON = path.join(ROOT, "assets", "tray.png");
const SETUP_HTML = path.join(ROOT, "renderer", "setup.html");
const PRELOAD = path.join(__dirname, "..", "preload.js");

const windowBackground = () => (nativeTheme.shouldUseDarkColors ? "#181614" : "#f2ecdf");
const STARTED_HIDDEN = process.argv.includes("--hidden");
const WALLET_ARG = "--wallet";

let mainWindow: BrowserWindow | null = null;
let statusWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let session: Session | null = null;

const lcu = new LcuWatcher();

const status: DesktopStatus = {
  lol: { kind: "waiting" },
  person: { kind: "unpaired" },
  lastReport: null,
  lobby: null,
  version: app.getVersion(),
};

function riotIdOf(account: LolAccount | null) {
  if (!account?.gameName) return null;
  return account.tagLine ? `${account.gameName}#${account.tagLine}` : account.gameName;
}

function lolStatus(state: LcuState): DesktopStatus["lol"] {
  if (state.kind === "connected") {
    return { kind: "connected", riotId: riotIdOf(state.account), phase: state.phase };
  }
  return state;
}

function publishStatus() {
  for (const win of [mainWindow, statusWindow]) {
    if (win && !win.isDestroyed()) win.webContents.send("status:changed", status);
  }
  refreshTray();
}

function currentAccount(): LolAccount | null {
  return lcu.state.kind === "connected" ? lcu.state.account : null;
}

/** Confere a carteira (e a conta do LoL, se já conectada) no Person. */
async function verifySession() {
  if (!session) {
    status.person = { kind: "unpaired" };
    publishStatus();
    return;
  }
  const personUrl = session.personUrl;
  status.person = { kind: "checking", personUrl };
  publishStatus();
  try {
    const me = await fetchMe(session, currentAccount());
    status.person = {
      kind: "ok",
      personUrl,
      playerName: me.player.name,
      activeMatchId: me.activeMatch?.matchId ?? null,
    };
  } catch (error) {
    status.person = {
      kind: "error",
      personUrl,
      error: error instanceof Error ? error.message : "Erro ao falar com o Person.",
    };
  }
  publishStatus();
}

function notify(title: string, body: string, onClick?: () => void) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: ICON });
  if (onClick) n.on("click", onClick);
  n.show();
}

function openInMain(pathname: string) {
  if (!session) return showStatusWindow();
  const win = ensureMainWindow();
  void win.loadURL(new URL(pathname, session.personUrl).toString());
  win.show();
  win.focus();
}

function openWallet() {
  if (!session) return showStatusWindow();
  statusWindow?.close();
  openInMain(`/carteira/${session.token}`);
}

/** Lê a sala personalizada e abre o Person com os jogadores dela. */
async function createFromLobby(): Promise<PairResult> {
  if (!session) {
    showStatusWindow();
    return { ok: false, error: "Pareie o app com sua carteira primeiro." };
  }
  if (lcu.state.kind !== "connected") {
    return { ok: false, error: "Abra o cliente do LoL primeiro." };
  }
  const lobby = await lcu.readCustomLobby();
  if (!lobby) {
    return { ok: false, error: "Você não está numa sala personalizada." };
  }
  if (lobby.members.length === 0) {
    return { ok: false, error: "A sala só tem bots." };
  }
  const payload = Buffer.from(JSON.stringify(lobby.members)).toString("base64url");
  statusWindow?.close();
  openInMain(`/sala?m=${payload}`);
  return { ok: true };
}

async function createFromLobbyWithNotice() {
  const result = await createFromLobby();
  if (!result.ok) notify("Não deu pra ler a sala", result.error, showStatusWindow);
}

function ensureMainWindow(): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: windowBackground(),
    icon: ICON,
    title: "person dos crias",
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  mainWindow.setMenu(
    Menu.buildFromTemplate([
      { label: "Minha carteira", click: openWallet },
      { label: "Criar partida com a sala", click: () => void createFromLobbyWithNotice() },
      { label: "Início", click: () => openInMain("/") },
      { label: "Recarregar", accelerator: "F5", click: () => mainWindow?.webContents.reload() },
    ]),
  );

  const isPersonUrl = (url: string) => !!session && url.startsWith(session.personUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isPersonUrl(url)) void shell.openExternal(url);
    else openInMain(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isPersonUrl(url)) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });
  mainWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
  return mainWindow;
}

function showStatusWindow() {
  if (statusWindow && !statusWindow.isDestroyed()) {
    statusWindow.show();
    statusWindow.focus();
    return;
  }
  statusWindow = new BrowserWindow({
    width: 460,
    height: 760,
    minWidth: 420,
    minHeight: 480,
    backgroundColor: windowBackground(),
    icon: ICON,
    autoHideMenuBar: true,
    title: "Person Desktop",
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: false },
  });
  void statusWindow.loadFile(SETUP_HTML);
  statusWindow.on("closed", () => {
    statusWindow = null;
  });
}

function refreshTray() {
  if (!tray) return;
  const lolLine =
    status.lol.kind === "connected"
      ? `LoL: ${status.lol.riotId ?? "conectado"}`
      : status.lol.kind === "elevated"
        ? "LoL aberto como administrador"
        : "LoL: esperando o cliente abrir";
  const personLine =
    status.person.kind === "ok"
      ? `Person: ${status.person.playerName}`
      : status.person.kind === "error"
        ? `Person: ${status.person.error}`
        : status.person.kind === "checking"
          ? "Person: conferindo..."
          : "Person: não pareado";

  tray.setToolTip(`Person Desktop\n${lolLine}\n${personLine}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Minha carteira", enabled: !!session, click: openWallet },
      {
        label: status.lobby
          ? `Criar partida com a sala (${status.lobby.humans} na sala)`
          : "Criar partida com a sala",
        enabled: !!session && !!status.lobby,
        click: () => void createFromLobbyWithNotice(),
      },
      { label: "Abrir Person", click: () => openInMain("/") },
      { type: "separator" },
      { label: lolLine, enabled: false },
      { label: personLine, enabled: false },
      { label: "Status e pareamento", click: showStatusWindow },
      { type: "separator" },
      {
        label: "Sair",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function registerIpc() {
  ipcMain.handle("status:get", () => status);

  ipcMain.handle("pair", async (_event, link: string): Promise<PairResult> => {
    try {
      const candidate = parseWalletLink(String(link ?? ""));
      const me = await fetchMe(candidate, currentAccount());
      saveSession(candidate);
      session = candidate;
      status.person = {
        kind: "ok",
        personUrl: candidate.personUrl,
        playerName: me.player.name,
        activeMatchId: me.activeMatch?.matchId ?? null,
      };
      publishStatus();
      return { ok: true };
    } catch (error) {
      const message =
        error instanceof PersonApiError && error.status === 401
          ? "Link de carteira inválido."
          : error instanceof Error
            ? error.message
            : "Não deu pra parear.";
      return { ok: false, error: message };
    }
  });

  ipcMain.handle("unpair", () => {
    clearSession();
    session = null;
    status.person = { kind: "unpaired" };
    publishStatus();
  });

  ipcMain.handle("open-person", () => {
    statusWindow?.close();
    openInMain("/");
  });

  ipcMain.handle("open-wallet", () => openWallet());
  ipcMain.handle("create-from-lobby", () => createFromLobby());
}

function wireLcu() {
  let lastPuuid: string | null = null;

  lcu.on("state", (state) => {
    status.lol = lolStatus(state);
    publishStatus();
    const puuid = state.kind === "connected" ? state.account?.puuid ?? null : null;
    if (puuid && puuid !== lastPuuid) {
      lastPuuid = puuid;
      void verifySession();
    }
  });

  lcu.on("lobby", (summary) => {
    status.lobby = summary;
    publishStatus();
  });

  lcu.on("endOfGame", async (block, account) => {
    if (!session) {
      notify("Person Desktop", "Partida terminou, mas o app não está pareado. Abra o status e cole seu link.", showStatusWindow);
      return;
    }
    const outcome = await reportEndOfGame(session, account, block);
    if (outcome.ok === "skipped") return;

    if (outcome.ok) {
      const { matchId, reports } = outcome.result;
      const message = `Partida #${matchId}: resultado enviado (${reports} ${reports === 1 ? "envio" : "envios"}).`;
      status.lastReport = { at: new Date().toISOString(), ok: true, message };
      notify("Resultado enviado pro Person", message, () => openInMain(`/match/${matchId}`));
    } else {
      status.lastReport = { at: new Date().toISOString(), ok: false, message: outcome.error };
      notify("Não deu pra enviar o resultado", outcome.error, showStatusWindow);
    }
    publishStatus();
  });

  lcu.start();
}

function setupAutoStart() {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: true, args: ["--hidden"] });
}

/** Atalho no clique direito do ícone na barra de tarefas do Windows. */
function setupTaskbarTasks() {
  if (process.platform !== "win32") return;
  app.setUserTasks([
    {
      program: process.execPath,
      arguments: WALLET_ARG,
      iconPath: process.execPath,
      iconIndex: 0,
      title: "Minha carteira",
      description: "Abre sua carteira do Person",
    },
  ]);
}

function setupUpdater() {
  if (!app.isPackaged) return;
  autoUpdater.checkForUpdatesAndNotify().catch((error) => console.warn("[updater]", error));
  setInterval(
    () => autoUpdater.checkForUpdatesAndNotify().catch(() => undefined),
    6 * 60 * 60 * 1000,
  );
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    if (argv.includes(WALLET_ARG)) openWallet();
    else if (session) openInMain("/");
    else showStatusWindow();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.persondoscrias.desktop");
    registerIpc();

    tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
    tray.on("click", openWallet);
    refreshTray();

    session = loadSession();
    if (!session && process.env.PERSON_URL && process.env.PERSON_WALLET_TOKEN) {
      session = { personUrl: process.env.PERSON_URL, token: process.env.PERSON_WALLET_TOKEN };
    }

    if (!session) showStatusWindow();
    else if (process.argv.includes(WALLET_ARG)) openWallet();
    else if (!STARTED_HIDDEN) openInMain("/");

    void verifySession();
    wireLcu();
    setupAutoStart();
    setupTaskbarTasks();
    setupUpdater();
  });

  app.on("window-all-closed", () => {
    // Continua na bandeja ouvindo o LoL.
  });

  app.on("before-quit", () => {
    quitting = true;
    lcu.stop();
  });
}
