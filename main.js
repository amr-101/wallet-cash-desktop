// Cash Tech – Electron 22 (آخر إصدار بيدعم Windows 7/8/8.1)
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { createStore } = require('./store');
const { createLicense } = require('./license');

app.setName('CashTech');
// توفير رامات وتوافق مع الأجهزة القديمة
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('disk-cache-size', String(20 * 1024 * 1024));

let win = null;
let store = null;
let lic = null;
// إعداد الترخيص: license-config.json جوه الفولدر (أو فولدر البيانات) فيه {serverUrl, publicKey}
function readConfig(dir) {
  let c = {};
  for (const f of [path.join(__dirname, 'license-config.json'), path.join(dir, 'license-config.json')]) { try { c = Object.assign(c, JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) {} }
  return c;
}

// مكان ملف قاعدة البيانات: جنب البرنامج لو Portable، وإلا في Documents\CashTech-Data
// (مش جوه فولدر التثبيت عشان إلغاء التثبيت أو التحديث ميمسحش البيانات)
function pickDataDir() {
  const c = [];
  if (!app.isPackaged) c.push(path.join(__dirname, 'CashTech-Data'));
  if (process.env.PORTABLE_EXECUTABLE_DIR) c.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'CashTech-Data'));
  try { c.push(path.join(app.getPath('documents'), 'CashTech-Data')); } catch (e) {}
  c.push(path.join(app.getPath('userData'), 'CashTech-Data'));
  for (const d of c) {
    try { fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK); return d; } catch (e) {}
  }
  throw new Error('No writable data folder');
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    store = createStore(pickDataDir());
    ipcMain.on('cash:load', e => { e.returnValue = store.load(); });
    ipcMain.on('cash:save', (e, json) => { if (typeof json === 'string') store.save(json); });
    ipcMain.handle('cash:backup', (e, reason) => { try { return store.backup(reason); } catch (x) { return { ok: false }; } });
    ipcMain.handle('cash:openBackups', () => shell.openPath(store.dir));
    ipcMain.handle('cash:info', () => store.info());
    const cfg = readConfig(store.dir);
    lic = createLicense({ dir: store.dir, serverUrl: cfg.serverUrl || '', publicKey: cfg.publicKey || '' });
    ipcMain.handle('cash:license', () => lic.status());
    ipcMain.handle('cash:activate', (e, code) => lic.activate(code));
    ipcMain.handle('cash:applytoken', (e, t) => lic.applyToken(t));
    ipcMain.handle('cash:recover', (e, c) => lic.recover(c));
    ipcMain.handle('cash:requestcode', () => lic.requestCode());
    lic.ensureTrial().then(() => lic.revalidate());
    setInterval(() => { lic.ensureTrial().then(() => lic.revalidate()); }, 6 * 3600 * 1000);
    // نسخة احتياطية تلقائية لو آخر نسخة أقدم من 24 ساعة
    try { if (fs.existsSync(store.file) && Date.now() - store.info().lastMs > 24 * 3600 * 1000) store.backup('auto'); } catch (e) {}

    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1280, height: 800, minWidth: 360, minHeight: 560,
      show: false, backgroundColor: '#eef2f4', autoHideMenuBar: true,
      title: 'Cash Tech',
      icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true,
        spellcheck: false, devTools: !app.isPackaged
      }
    });
    win.once('ready-to-show', () => win.show());
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
    // الصفحة محلية بالكامل: منع أي فتح لروابط أو نوافذ خارجية
    win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/wa\.me\/201067655215(\?|$)/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
    win.webContents.on('render-process-gone', () => { if (win) win.reload(); });
    win.on('closed', () => { win = null; });
  });

  app.on('before-quit', () => { try { if (store) store.flush(); } catch (e) {} });
  app.on('window-all-closed', () => app.quit());
}
