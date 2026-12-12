'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.sendSync('cash:load'),
  save: json => ipcRenderer.send('cash:save', json),
  backup: reason => ipcRenderer.invoke('cash:backup', reason || 'manual'),
  openBackups: () => ipcRenderer.invoke('cash:openBackups'),
  info: () => ipcRenderer.invoke('cash:info'),
  deviceInfo: () => ipcRenderer.invoke('device-info'),
  licGet: () => ipcRenderer.invoke('lic-get'),
  licPut: st => ipcRenderer.invoke('lic-put', st),
  getInfo: () => ipcRenderer.invoke('app-info'),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  downloadUpdate: () => ipcRenderer.invoke('update-download'),
  installUpdate: () => ipcRenderer.invoke('update-install'),
  dismissUpdate: v => ipcRenderer.invoke('update-dismiss', v),
  smsInfo: () => ipcRenderer.invoke('sms-info'),
  smsNewCode: () => ipcRenderer.invoke('sms-newcode'),
  smsPeek: () => ipcRenderer.invoke('sms-peek'),
  smsAck: ids => ipcRenderer.invoke('sms-ack', ids),
  smsMark: list => ipcRenderer.invoke('sms-mark', list),
  smsUnpair: id => ipcRenderer.invoke('sms-unpair', id),
  onUpdate: cb => { ipcRenderer.on('update', (e, msg) => cb(msg)); }
});
