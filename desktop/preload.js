const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('baseDeskApi', {
  requestJson: (id, input) => ipcRenderer.invoke('backend:request', id, input),
  cancelRequest: id => ipcRenderer.send('backend:cancel', id),
  getAppMeta: () => ipcRenderer.invoke('app:get-meta'),
  getBackendConfig: () => ipcRenderer.invoke('backend:get-config'),
  checkBackendHealth: () => ipcRenderer.invoke('backend:check-health'),
  protectSession: session => ipcRenderer.invoke('session:protect', session),
  unprotectSession: data => ipcRenderer.invoke('session:unprotect', data),
  notifyTaskDeadline: (title, deadline) => ipcRenderer.invoke('tasks:notify-deadline', title, deadline),
});
