const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('node:path');
const { registerAppHandlers } = require('./ipc/appHandlers');

const MIN_WIDTH = 1024;
const MIN_HEIGHT = 680;

// Путь к frontend в структуре BaseDesk (src/frontend/index.html)
const FRONTEND_INDEX_PATH = path.resolve(__dirname, '../src/frontend/index.html');
const FRONTEND_ROOT_DIR = path.resolve(__dirname, '../src/frontend');


let mainWindow = null;
let isQuitting = false;

function isAllowedFrontendUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'file:') {
      const resolvedTarget = path.resolve(decodeURIComponent(parsed.pathname));
      return resolvedTarget.startsWith(FRONTEND_ROOT_DIR);
    }
    if (process.env.BASEDESK_DEV_URL) {
      return targetUrl.startsWith(process.env.BASEDESK_DEV_URL);
    }
    return false;
  } catch {
    return false;
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  // Внешние ссылки открываем в системном браузере
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Блокируем уход со страниц frontend на посторонние адреса
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedFrontendUrl(url)) {
      event.preventDefault();
    }
  });

  if (process.env.BASEDESK_DEV_URL) {
    mainWindow.loadURL(process.env.BASEDESK_DEV_URL);
  } else {
    mainWindow.loadFile(FRONTEND_INDEX_PATH);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

process.on('uncaughtException', (error) => {
  console.error('[BaseDesk Main uncaughtException]:', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('[BaseDesk Main unhandledRejection]:', reason);
});

registerAppHandlers({
  ipcMain,
  getMainWindow: () => mainWindow,
  defaultApiBaseUrl: process.env.BASEDESK_API_URL || 'http://localhost:5000',
});

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async (event) => {
  if (isQuitting) return;
  isQuitting = true;
  event.preventDefault();

  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app:before-quit');
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } finally {
    app.exit(0);
  }
});