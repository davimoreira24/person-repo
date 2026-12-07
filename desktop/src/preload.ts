import { contextBridge, ipcRenderer } from "electron";
import type { DesktopBridge, DesktopStatus } from "./shared/status";

const bridge: DesktopBridge = {
  getStatus: () => ipcRenderer.invoke("status:get"),
  onStatus: (callback) => {
    const listener = (_: unknown, status: DesktopStatus) => callback(status);
    ipcRenderer.on("status:changed", listener);
    return () => ipcRenderer.removeListener("status:changed", listener);
  },
  pair: (link) => ipcRenderer.invoke("pair", link),
  unpair: () => ipcRenderer.invoke("unpair"),
  openPerson: () => ipcRenderer.invoke("open-person"),
  openWallet: () => ipcRenderer.invoke("open-wallet"),
  createFromLobby: () => ipcRenderer.invoke("create-from-lobby"),
};

contextBridge.exposeInMainWorld("personDesktop", bridge);
