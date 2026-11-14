// Cash Tech – Electron 22 (آخر إصدار بيدعم Windows 7/8/8.1)
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

app.setName('CashTech');
// توفير رامات وتوافق مع الأجهزة القديمة
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('disk-cache-size', String(20 * 1024 * 1024));

let win = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1280, height: 800, minWidth: 360, minHeight: 560,
      show: false, backgroundColor: '#eef2f4', autoHideMenuBar: true,
      title: 'Cash Tech',
      icon: path.join(__dirname, 'build', 'icon.png'),
      webPreferences: {
        contextIsolation: true, nodeIntegration: false, sandbox: true,
        spellcheck: false, devTools: !app.isPackaged
      }
    });
    win.once('ready-to-show', () => win.show());
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
    // الصفحة محلية بالكامل: منع أي فتح لروابط أو نوافذ خارجية
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
    win.webContents.on('render-process-gone', () => { if (win) win.reload(); });
    win.on('closed', () => { win = null; });
  });

  app.on('window-all-closed', () => app.quit());
}
