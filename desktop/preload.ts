import { contextBridge, ipcRenderer } from "electron";
import { desktopChannels } from "../src/workspace/desktopWorkspace";
import type { DesktopBridge } from "../src/workspace/desktopWorkspace";
import type { UpdateProgress } from "../src/function/app-update";

const bridge: DesktopBridge = {
  loadWorkspace: () => ipcRenderer.invoke(desktopChannels.loadWorkspace),
  saveWorkspace: (workspace) => ipcRenderer.invoke(desktopChannels.saveWorkspace, workspace),
  toggleMaximized: () => ipcRenderer.invoke(desktopChannels.toggleMaximized),
  updates: {
    check: (refresh) => ipcRenderer.invoke(desktopChannels.checkForUpdate, refresh),
    install: (version) => ipcRenderer.invoke(desktopChannels.installUpdate, version),
    cancelDownload: () => ipcRenderer.invoke(desktopChannels.cancelUpdateDownload),
    onProgress: (listener) => {
      const receive = (_event: Electron.IpcRendererEvent, progress: UpdateProgress) => listener(progress);
      ipcRenderer.on(desktopChannels.updateProgress, receive);
      return () => { ipcRenderer.removeListener(desktopChannels.updateProgress, receive); };
    },
  },
  translation: {
    translate: (direction, segments) => ipcRenderer.invoke(desktopChannels.translate, direction, segments),
    cancel: () => ipcRenderer.invoke(desktopChannels.cancelTranslation),
  },
  zoom: {
    getPercent: () => ipcRenderer.invoke(desktopChannels.getZoomPercent),
    setPercent: (percent) => ipcRenderer.invoke(desktopChannels.setZoomPercent, percent),
    onChange: (listener) => {
      const receive = (_event: Electron.IpcRendererEvent, percent: number) => listener(percent);
      ipcRenderer.on(desktopChannels.zoomChanged, receive);
      return () => { ipcRenderer.removeListener(desktopChannels.zoomChanged, receive); };
    },
  },
};

contextBridge.exposeInMainWorld("inkbench", bridge);
