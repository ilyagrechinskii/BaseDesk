const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('baseDeskApi', {
  requestJson: (id, input) => ipcRenderer.invoke('backend:request', id, input),
  cancelRequest: id => ipcRenderer.send('backend:cancel', id),
  getAppMeta: () => ipcRenderer.invoke('app:get-meta'),
  getBackendConfig: () => ipcRenderer.invoke('backend:get-config'),
  checkBackendHealth: (customUrl) => ipcRenderer.invoke('backend:check-health', customUrl),
  onBeforeQuit: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = () => callback();
    ipcRenderer.on('app:before-quit', handler);
    return () => ipcRenderer.removeListener('app:before-quit', handler);
  },
});