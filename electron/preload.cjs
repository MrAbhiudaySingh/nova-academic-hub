const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAuth", {
  isDesktopApp: true,
  loginGoogle: (loginHint) => ipcRenderer.invoke("auth:google-login", loginHint),
  loginMicrosoft: (loginHint) => ipcRenderer.invoke("auth:microsoft-login", loginHint),
  loginChatGPT: () => ipcRenderer.invoke("auth:chatgpt-login"),
  loginCamu: (portalUrl) => ipcRenderer.invoke("auth:camu-login", portalUrl),
  openCamuPortal: (portalUrl) => ipcRenderer.invoke("auth:camu-login", portalUrl),
  quickSyncCamu: () => ipcRenderer.invoke("auth:camu-quick-sync"),
  syncEmails: () => ipcRenderer.invoke("emails:sync"),
  getAuthStatus: () => ipcRenderer.invoke("auth:get-status"),
  onCamuSynced: (callback) => {
    const handler = (e, data) => callback(data);
    ipcRenderer.on("camu:synced", handler);
    return () => ipcRenderer.removeListener("camu:synced", handler);
  },
  onEmailsSynced: (callback) => {
    const handler = (e, data) => callback(data);
    ipcRenderer.on("emails:synced", handler);
    return () => ipcRenderer.removeListener("emails:synced", handler);
  },
  // Desktop widgets
  openWidget: (id) => ipcRenderer.invoke("widget:open", id),
  closeWidget: () => ipcRenderer.invoke("widget:close"),
  closeWidgetById: (id) => ipcRenderer.invoke("widget:close-id", id),
  listOpenWidgets: () => ipcRenderer.invoke("widget:list-open"),
  showMain: (tab) => ipcRenderer.invoke("app:show-main", tab),
  onNavigate: (callback) => {
    const handler = (e, tab) => callback(tab);
    ipcRenderer.on("app:navigate", handler);
    return () => ipcRenderer.removeListener("app:navigate", handler);
  },
});
