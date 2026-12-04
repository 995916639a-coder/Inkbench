import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import { join } from "node:path";
import { desktopChannels } from "../src/workspace/desktopWorkspace";
import type { Workspace } from "../src/workspace/workspace";
import { getZoomPercent, registerWindowShortcuts, setZoomPercent, toggleMaximized } from "./window";
import { createWorkspaceStore } from "./workspaceStore";
import { createTranslationService } from "./translationService";
import { createAppUpdates } from "./appUpdates";

let mainWindow: BrowserWindow | null = null;

function getSenderWindow(event: IpcMainInvokeEvent): BrowserWindow {
  if (!mainWindow || event.sender !== mainWindow.webContents
    || event.senderFrame !== mainWindow.webContents.mainFrame) {
    throw new Error("无法处理此窗口的请求");
  }
  return mainWindow;
}

async function start(): Promise<void> {
  const userData = app.getPath("userData");
  const store = createWorkspaceStore(join(userData, "workspace.json"));
  const architecture = process.platform === "linux" && process.arch === "x64" ? "amd64" : null;
  const helper = architecture && app.isPackaged && process.execPath === "/opt/Inkbench/inkbench"
    ? join(process.resourcesPath, "install-update.sh") : null;
  const updates = createAppUpdates(app.getVersion(), architecture, helper, async () => {
    await store.flush();
    const workspace = await store.loadWorkspace();
    if (workspace) await createWorkspaceStore(join(userData, "workspace.before-update.json")).saveWorkspace(workspace);
  });
  let restartAfterUpdate = false;
  ipcMain.handle(desktopChannels.checkForUpdate, (event, refresh: unknown) => {
    getSenderWindow(event);
    return updates.check(refresh === true);
  });
  ipcMain.handle(desktopChannels.cancelUpdateDownload, (event) => {
    getSenderWindow(event);
    updates.cancelDownload();
  });
  ipcMain.handle(desktopChannels.installUpdate, async (event, version: unknown) => {
    const window = getSenderWindow(event);
    if (restartAfterUpdate) {
      window.close();
      return "installed";
    }
    const result = await updates.install(version, (progress) => {
      if (!window.isDestroyed()) window.webContents.send(desktopChannels.updateProgress, progress);
    });
    if (result === "installed") {
      restartAfterUpdate = true;
      window.close();
    }
    return result;
  });
  const models = join(app.isPackaged ? process.resourcesPath : app.getAppPath(), "translation-models");
  const translation = createTranslationService(join(__dirname, "translationWorker.cjs"), models);
  ipcMain.handle(desktopChannels.translate, (event, direction: unknown, segments: unknown) => {
    getSenderWindow(event);
    return translation.translate(direction, segments);
  });
  ipcMain.handle(desktopChannels.cancelTranslation, (event) => {
    getSenderWindow(event);
    translation.cancel();
  });
  ipcMain.handle(desktopChannels.loadWorkspace, (event) => {
    getSenderWindow(event);
    return store.loadWorkspace();
  });
  ipcMain.handle(desktopChannels.saveWorkspace, (event, workspace: Workspace) => {
    getSenderWindow(event);
    return store.saveWorkspace(workspace);
  });
  ipcMain.handle(desktopChannels.toggleMaximized, (event) => toggleMaximized(getSenderWindow(event)));
  ipcMain.handle(desktopChannels.getZoomPercent, (event) => getZoomPercent(getSenderWindow(event)));
  ipcMain.handle(desktopChannels.setZoomPercent, (event, percent: number) => setZoomPercent(getSenderWindow(event), percent));

  Menu.setApplicationMenu(null);
  const window = new BrowserWindow({
    title: "墨栈（Inkbench）",
    width: 1320,
    height: 880,
    minWidth: 820,
    minHeight: 600,
    icon: join(__dirname, "../renderer/inkbench.png"),
    backgroundColor: "#f9f8f4",
    show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow = window;
  window.once("ready-to-show", () => {
    window.maximize();
    window.show();
  });
  registerWindowShortcuts(window);
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:\/\/|mailto:)/i.test(url)) void shell.openExternal(url).catch(() => {});
    return { action: "deny" };
  });

  let closing = false;
  let readyToClose = false;
  window.on("close", (event) => {
    if (readyToClose) return;
    event.preventDefault();
    if (closing || updates.busy) return;
    closing = true;
    void closeAfterSave();
  });
  window.on("closed", () => {
    mainWindow = null;
    translation.cancel();
  });
  await window.loadFile(join(__dirname, "../renderer/index.html"));

  async function closeAfterSave() {
    try {
      await store.flush();
    } catch {
      const { response } = await dialog.showMessageBox(window, {
        type: "warning",
        title: "工作区尚未保存",
        message: "最后一次保存失败。",
        detail: "返回墨栈可以重试保存。退出后会丢失尚未保存的编辑。",
        buttons: ["返回墨栈", "仍然退出"],
        defaultId: 0,
        cancelId: 0,
      });
      if (response !== 1) {
        closing = false;
        return;
      }
    }
    readyToClose = true;
    if (restartAfterUpdate) app.relaunch();
    if (!window.isDestroyed()) window.close();
  }
}

if (app.requestSingleInstanceLock()) {
  app.on("second-instance", () => {
    if (mainWindow?.isMinimized()) mainWindow.restore();
    mainWindow?.focus();
  });
  app.on("window-all-closed", () => app.quit());
  void app.whenReady().then(start).catch((error) => {
    console.error("Inkbench could not start:", error);
    app.quit();
  });
} else {
  app.quit();
}
