// Cash Tech – Electron 22 (آخر إصدار بيدعم Windows 7/8/8.1)
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { createStore } = require('./store');
const crypto = require('crypto');
const os = require('os');
const { createSmsServer } = require('./sms-server');

app.setName('CashTech');
// توفير رامات وتوافق مع الأجهزة القديمة
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('disk-cache-size', String(20 * 1024 * 1024));

let win = null;
let store = null;
// ---- الترخيص (NM2): رقم الجهاز + حفظ حالة التجربة/الكود في مكانين خارج ملف البيانات ----
const licFiles = () => [path.join(app.getPath('userData'), 'license.json'), path.join(app.getPath('appData'), 'CashTechLic', 'state.json')];
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const mergeLicMain = (a, b) => {
  if (!a || !b) return a || b || {};
  const o = Object.assign({}, b, a);
  o.trialStart = [a.trialStart, b.trialStart].filter(Boolean).sort()[0] || '';
  o.lastSeen = [a.lastSeen, b.lastSeen].filter(Boolean).sort().pop() || '';
  o.used = [...new Set([...(a.used || []), ...(b.used || [])])];
  o.license = a.license || b.license || '';
  o.ext = Math.max(a.ext || 0, b.ext || 0);
  return o;
};
const devFiles = () => [path.join(app.getPath('userData'), 'device.json'), path.join(app.getPath('appData'), 'CashTechLic', 'device.json')];
function deviceId() {
  const saved = readJson(devFiles()[0]) || readJson(devFiles()[1]);
  if (saved && saved.id) return saved.id;
  const macs = Object.values(os.networkInterfaces()).reduce((x, y) => x.concat(y || []), []).filter(i => i && !i.internal && i.mac && i.mac !== '00:00:00:00:00:00').map(i => i.mac).sort();
  const raw = [os.platform(), os.arch(), (os.cpus()[0] || {}).model || '', os.hostname(), macs[0] || '', os.userInfo().username].join('|');
  const hex = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16).toUpperCase();
  const id = hex.match(/.{4}/g).join('-');
  for (const f of devFiles()) { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ id })); } catch (e) {} }
  return id;
}
function setupLicenseIpc() {
  ipcMain.handle('device-info', () => ({ id: deviceId(), host: os.hostname(), os: os.type() + ' ' + os.release() + ' ' + os.arch() }));
  ipcMain.handle('lic-get', () => licFiles().map(readJson).reduce((acc, x) => mergeLicMain(acc, x), null) || {});
  ipcMain.handle('lic-put', (e, st) => { for (const f of licFiles()) { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(st)); } catch (x) {} } return true; });
}

// ---- التحديث التلقائي (GitHub Releases) — بيشتغل في النسخة المثبّتة فقط، وأي فشل مبيأثرش على البرنامج ----
let autoUpdater = null, manualCheck = false, downloading = false;
const dismissedVersions = new Set();
const sendUpdate = msg => { try { if (win && !win.isDestroyed()) win.webContents.send('update', msg); } catch (e) {} };
function explainUpdateError(e) {
  const m = String((e && (e.message || e.code)) || e || '');
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'update.log'), '[' + new Date().toISOString() + '] ' + m.slice(0, 600) + '\n'); } catch (x) {}
  let message = 'تعذر التحقق من التحديثات.';
  if (/ENOENT.*app-update|app-update\.yml/i.test(m)) message = 'النسخة دي مبنية من غير إعدادات التحديث. ابنِها من GitHub Actions بعد آخر تعديل وثبّتها.';
  else if (/404|Cannot find latest|latest\.yml|No published versions|Unable to find latest version/i.test(m)) message = 'مفيش إصدار منشور على GitHub: يا إما لسه ما اتنشرش Release (Tag زي v1.2.6)، أو الـ repository خاص، أو ملف latest.yml مش موجود في الإصدار.';
  else if (/401|403|rate limit/i.test(m)) message = 'GitHub رفض الطلب: ممكن الـ repository يكون خاص أو عدّيت حد الطلبات.';
  else if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|EAI_AGAIN|ERR_INTERNET|ERR_NAME|ERR_CONNECTION|net::/i.test(m)) message = 'مقدرتش أوصل لـ GitHub. اتأكد من الإنترنت وإن الجدار الناري أو الـ VPN مش بيمنع github.com.';
  return { ok: false, message, detail: m.replace(/\s+/g, ' ').slice(0, 220) };
}

let smsSrv = null;
function lanIps() { const o = []; const n = os.networkInterfaces(); Object.keys(n).forEach(k => (n[k] || []).forEach(a => { if (a.family === 'IPv4' && !a.internal) o.push(a.address); })); return o; }
function setupSms() {
  try { smsSrv = createSmsServer(path.join(app.getPath('userData'), 'CashTechLink')); smsSrv.listen(8765).catch(() => {}); } catch (e) { smsSrv = null; }
  ipcMain.handle('sms-info', () => smsSrv ? Object.assign(smsSrv.info(), { ips: lanIps(), ok: true }) : { ok: false });
  ipcMain.handle('sms-newcode', () => smsSrv ? smsSrv.newCode() : null);
  ipcMain.handle('sms-peek', () => smsSrv ? smsSrv.peek() : []);
  ipcMain.handle('sms-ack', (e, ids) => smsSrv ? smsSrv.ack(Array.isArray(ids) ? ids : []) : false);
  ipcMain.handle('sms-mark', (e, list) => smsSrv ? smsSrv.mark(Array.isArray(list) ? list : []) : false);
  ipcMain.handle('sms-unpair', (e, id) => smsSrv ? smsSrv.unpair(String(id)) : false);
  app.on('before-quit', () => { if (smsSrv) smsSrv.close(); });
}
function setupAutoUpdate() {
  if (!app.isPackaged) return;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { return; }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('update-available', info => { if (manualCheck || !dismissedVersions.has(info.version)) sendUpdate({ type: 'available', version: info.version }); });
  autoUpdater.on('download-progress', p => sendUpdate({ type: 'progress', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', info => { downloading = false; sendUpdate({ type: 'ready', version: info.version }); });
  autoUpdater.on('error', e => { const r = explainUpdateError(e); if (downloading) { downloading = false; sendUpdate({ type: 'error', message: r.message }); } });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 15000);
  setInterval(check, 6 * 3600 * 1000);
}
function setupUpdateIpc() {
  ipcMain.handle('app-info', () => ({ version: app.getVersion(), packaged: app.isPackaged }));
  ipcMain.handle('check-update', async () => {
    if (!autoUpdater) return { ok: false, message: 'التحديث التلقائي بيشتغل في النسخة المثبّتة على ويندوز فقط.' };
    try {
      manualCheck = true;
      const r = await autoUpdater.checkForUpdates();
      const v = r && r.updateInfo && r.updateInfo.version;
      const available = !!(r && (r.isUpdateAvailable !== undefined ? r.isUpdateAvailable : (v && v !== app.getVersion())));
      return available ? { ok: true, available: true, version: v, message: 'فيه إصدار جديد ' + v + '.' } : { ok: true, available: false, message: 'أنت بتستخدم أحدث إصدار.' };
    } catch (e) { return explainUpdateError(e); } finally { manualCheck = false; }
  });
  ipcMain.handle('update-download', async () => {
    if (!autoUpdater || downloading) return { ok: false };
    downloading = true;
    try { await autoUpdater.downloadUpdate(); return { ok: true }; } catch (e) { downloading = false; return explainUpdateError(e); }
  });
  ipcMain.handle('update-install', () => { if (autoUpdater) autoUpdater.quitAndInstall(true, true); });
  ipcMain.handle('update-dismiss', (e, v) => { if (v) dismissedVersions.add(String(v)); });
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
    setupLicenseIpc();
    setupUpdateIpc();
    setupSms();
    setupAutoUpdate();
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
