const { app, BrowserWindow, ipcMain, net, protocol } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { registerAppHandlers } = require('./ipc/appHandlers');
const { build } = require('./package.json');

if (process.platform === 'win32') {
  app.setAppUserModelId(app.isPackaged ? (build?.appId ?? 'io.basedesk.desktop') : process.execPath);
}

const frontend = app.isPackaged
  ? path.join(process.resourcesPath, 'frontend')
  : path.resolve(__dirname, '../src/frontend');

protocol.registerSchemesAsPrivileged([{
  scheme: 'basedesk',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

let mainWindow;
registerAppHandlers({ ipcMain, getMainWindow: () => mainWindow, frontend });

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 680,
    title: 'BaseDesk',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false,
    }
  });

  mainWindow = window;
  window.on('closed', () => { mainWindow = null; });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.loadURL('basedesk://app/index.html');
}

app.whenReady().then(() => {
  protocol.handle('basedesk', request => {
    const url = new URL(request.url);
    if (url.hostname !== 'app') return new Response(null, { status: 404 });

    const file = path.resolve(frontend, '.' + decodeURIComponent(url.pathname));
    const relative = path.relative(frontend, file);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      return new Response(null, { status: 404 });
    }
    return net.fetch(pathToFileURL(file).href);
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
