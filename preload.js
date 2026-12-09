'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.sendSync('cash:load'),
  save: json => ipcRenderer.send('cash:save', json),
  backup: reason => ipcRenderer.invoke('cash:backup', reason || 'manual'),
  openBackups: () => ipcRenderer.invoke('cash:openBackups'),
  info: () => ipcRenderer.invoke('cash:info'),
  license: () => ipcRenderer.invoke('cash:license'),
  activate: code => ipcRenderer.invoke('cash:activate', String(code || '')),
  applyToken: t => ipcRenderer.invoke('cash:applytoken', String(t || '')),
  recover: c => ipcRenderer.invoke('cash:recover', String(c || '')),
  requestCode: () => ipcRenderer.invoke('cash:requestcode')
});
