// جسر آمن بين الصفحة وعملية Electron الرئيسية (الصفحة نفسها معزولة وبدون صلاحيات Node)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cashAPI', {
  loadSync: () => ipcRenderer.sendSync('db:load'),
  save: (text) => ipcRenderer.send('db:save', String(text)),
  info: () => ipcRenderer.sendSync('db:info'),
  onSaveError: (cb) => { ipcRenderer.on('db:error', (_e, msg) => { try { cb(String(msg)); } catch (_) {} }); },
  backupNow: (tag) => ipcRenderer.invoke('backup:now', tag),
  listBackups: () => ipcRenderer.invoke('backup:list'),
  readBackup: (name) => ipcRenderer.invoke('backup:read', name),
  exportDb: () => ipcRenderer.invoke('backup:export'),
  importDb: () => ipcRenderer.invoke('backup:import'),
  openFolder: () => ipcRenderer.invoke('db:openFolder'),
  openExternal: (url) => ipcRenderer.invoke('open:external', String(url))
});
