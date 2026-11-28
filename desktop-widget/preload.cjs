const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('commitPaneDesktop', {
  fetchContributions: (username) =>
    ipcRenderer.invoke('github:fetch', String(username || '')),
  getConfig: () => ipcRenderer.invoke('widget:get-config'),
  saveConfig: (patch) => ipcRenderer.invoke('widget:save-config', patch),
  openContextMenu: () => ipcRenderer.send('widget:show-menu'),
  openGitHubProfile: (username) =>
    ipcRenderer.invoke('widget:open-profile', String(username || '')),
  closeWidget: () => ipcRenderer.send('widget:close'),
  onConfigUpdated: (callback) => {
    const listener = (_event, cfg) => callback(cfg);
    ipcRenderer.on('widget:config-updated', listener);
    return () => ipcRenderer.removeListener('widget:config-updated', listener);
  },
  onTriggerRefresh: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('widget:trigger-refresh', listener);
    return () => ipcRenderer.removeListener('widget:trigger-refresh', listener);
  },
});
