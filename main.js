// Cash Tech – Electron 22 (آخر إصدار بيدعم Windows 7/8/8.1)
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { createStore, stamp } = require('./lib/store');

// اسم ثابت لمجلد البيانات (%APPDATA%\CashTech) بغض النظر عن اسم العرض "Cash Tech"
app.setName('CashTech');
app.setAppUserModelId('com.amryousri.cashtech');
// توفير رامات وتوافق مع الأجهزة القديمة
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('disk-cache-size', String(20 * 1024 * 1024));

let win = null;
let store = null;

// مكان ملف قاعدة البيانات:
//  - النسخة Portable: جنب ملف البرنامج في مجلد CashTechData
//  - نسخة التثبيت: %APPDATA%\CashTech\data (بتفضل موجودة حتى لو اتحدث البرنامج أو اتمسح)
function pickDataDir() {
  const cands = [];
  if (process.env.PORTABLE_EXECUTABLE_DIR) cands.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'CashTechData'));
  cands.push(path.join(app.getPath('userData'), 'data'));
  for (const d of cands) {
    try { fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK); return d; } catch (e) { /* جرّب اللي بعده */ }
  }
  return cands[cands.length - 1];
}

const trusted = (e) => !e.senderFrame || String(e.senderFrame.url).startsWith('file:');

function wireIpc() {
  ipcMain.on('db:load', (e) => { e.returnValue = trusted(e) ? store.load() : { text: null }; });
  ipcMain.on('db:save', (e, text) => { if (trusted(e) && typeof text === 'string') store.queue(text); });
  ipcMain.on('db:info', (e) => {
    e.returnValue = { file: store.file, dir: store.dir, portable: !!process.env.PORTABLE_EXECUTABLE_DIR, version: app.getVersion() };
  });
  ipcMain.handle('backup:now', (e, tag) => {
    if (!trusted(e)) return null;
    try { return { ok: true, name: store.backup(tag) }; } catch (err) { return { ok: false, error: String(err.message || err) }; }
  });
  ipcMain.handle('backup:list', (e) => (trusted(e) ? store.list() : []));
  ipcMain.handle('backup:read', (e, name) => {
    try { return { ok: true, text: store.read(name) }; } catch (err) { return { ok: false, error: 'الملف مش موجود أو بايظ' }; }
  });
  ipcMain.handle('backup:export', async (e) => {
    if (!trusted(e)) return { ok: false };
    const r = await dialog.showSaveDialog(win, {
      title: 'حفظ نسخة احتياطية',
      defaultPath: path.join(app.getPath('documents'), 'CashTech-backup-' + stamp() + '.json'),
      filters: [{ name: 'Cash Tech Backup', extensions: ['json'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    try { store.exportTo(r.filePath); return { ok: true, path: r.filePath }; } catch (err) { return { ok: false, error: String(err.message || err) }; }
  });
  ipcMain.handle('backup:import', async (e) => {
    if (!trusted(e)) return { ok: false };
    const r = await dialog.showOpenDialog(win, {
      title: 'اختيار ملف نسخة احتياطية',
      properties: ['openFile'],
      filters: [{ name: 'Cash Tech Backup', extensions: ['json'] }]
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    try {
      const st = fs.statSync(r.filePaths[0]);
      if (st.size > 100 * 1024 * 1024) return { ok: false, error: 'الملف كبير أوي' };
      return { ok: true, text: fs.readFileSync(r.filePaths[0], 'utf8') };
    } catch (err) { return { ok: false, error: 'مقدرتش أقرأ الملف' }; }
  });
  ipcMain.handle('db:openFolder', async (e) => { if (trusted(e)) await shell.openPath(store.dir); return true; });
  ipcMain.handle('open:external', async (e, url) => {
    // مسموح بس برابط واتساب الخاص بالمطوّر
    if (trusted(e) && /^https:\/\/wa\.me\/201067655215(\?.*)?$/.test(url)) await shell.openExternal(url);
    return true;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    store = createStore(pickDataDir(), {
      onError: (err) => { if (win && !win.isDestroyed()) win.webContents.send('db:error', String(err && err.message || err)); }
    });
    try { store.autoIfDue(12); } catch (e) { /* مش مشكلة لو فشلت */ }
    setInterval(() => { try { store.autoIfDue(12); } catch (e) { /* ignore */ } }, 60 * 60 * 1000);
    wireIpc();

    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1280, height: 800, minWidth: 360, minHeight: 560,
      show: false, backgroundColor: '#eef2f4', autoHideMenuBar: true,
      title: 'Cash Tech',
      icon: path.join(__dirname, 'app', 'logo.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true,
        spellcheck: false, devTools: !app.isPackaged
      }
    });
    win.once('ready-to-show', () => win.show());
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
    // الصفحة محلية بالكامل: منع أي فتح لروابط أو نوافذ خارجية
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
    win.webContents.on('render-process-gone', () => { if (store) store.flush(); if (win) win.reload(); });
    win.on('close', () => { if (store) store.flush(); });
    win.on('closed', () => { win = null; });
  });

  app.on('before-quit', () => { if (store) store.flush(); });
  app.on('window-all-closed', () => app.quit());
}
