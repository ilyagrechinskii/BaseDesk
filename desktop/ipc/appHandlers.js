const { app, Notification, safeStorage } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { basedeskApiUrl } = require('../package.json');

function isTrustedFrame(event, getMainWindow) {
  const mainWindow = getMainWindow();
  if (!mainWindow || mainWindow.isDestroyed() || !event.senderFrame) {
    return false;
  }
  return event.sender === mainWindow.webContents && event.senderFrame === event.sender.mainFrame;
}

function registerAppHandlers({ ipcMain, getMainWindow, frontend }) {
  const config = import(pathToFileURL(path.join(frontend, 'api-config.mjs')).href);
  const transport = import(pathToFileURL(path.join(frontend, 'api-transport.mjs')).href);
  const pending = new Map();
  const notifications = new Set();
  const packagedApiUrl = app.isPackaged ? basedeskApiUrl : undefined;
  async function base() {
    return (await config).apiBaseUrl(packagedApiUrl ?? process.env.BASEDESK_API_URL);
  }
  ipcMain.on('backend:cancel', (event, id) => {
    if (isTrustedFrame(event, getMainWindow)) pending.get(id)?.abort();
  });
  ipcMain.handle('backend:request', async (event, id, input) => {
    if (!isTrustedFrame(event, getMainWindow)) throw new Error('Untrusted IPC sender');
    if (typeof id !== 'string' || pending.has(id)) throw new Error('Invalid request ID');
    const controller = new AbortController();
    pending.set(id, controller);
    try {
      const value = await (await transport).sendJson(await base(), input, controller.signal);
      return { ok: true, value };
    } catch (error) {
      return { ok: false, error: { message: error.message, kind: error.kind || 'request',
        status: error.status, errors: error.errors, problem: error.problem } };
    } finally {
      pending.delete(id);
    }
  });
  ipcMain.handle('app:get-meta', (event) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }
    return {
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
      isPackaged: app.isPackaged,
    };
  });

  ipcMain.handle('session:protect', async (event, session) => {
    if (!isTrustedFrame(event, getMainWindow)) throw new Error('Untrusted IPC sender');
    if (typeof session !== 'string' || session.length > 2048) throw new Error('Invalid session');
    return (await safeStorage.encryptStringAsync(session)).toString('base64');
  });

  ipcMain.handle('session:unprotect', async (event, encrypted) => {
    if (!isTrustedFrame(event, getMainWindow)) throw new Error('Untrusted IPC sender');
    if (typeof encrypted !== 'string' || encrypted.length > 8192) throw new Error('Invalid protected session');
    const { result } = await safeStorage.decryptStringAsync(Buffer.from(encrypted, 'base64'));
    return result;
  });

  ipcMain.handle('backend:get-config', async (event) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }
    return {
      apiBaseUrl: await base(),
      transport: 'http-json',
      canRememberSession: process.platform === 'win32' && await safeStorage.isAsyncEncryptionAvailable().catch(() => false),
      useBackend: Boolean(packagedApiUrl) || process.env.BASEDESK_USE_BACKEND === '1',
    };
  });

  ipcMain.handle('backend:check-health', async (event) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }

    const baseUrl = await base();
    try {
      await (await transport).sendJson(baseUrl, { path: '/health', method: 'GET' });
      return { reachable: true, status: 200, baseUrl };
    } catch (error) {
      return { reachable: false, status: error.status ?? null, baseUrl, error: error.message };
    }
  });

  ipcMain.handle('tasks:notify-deadline', (event, title, deadline) => {
    if (!isTrustedFrame(event, getMainWindow)) throw new Error('Untrusted IPC sender');
    if (typeof title !== 'string' || title.length > 200 || typeof deadline !== 'string'
      || deadline.length > 64 || !Notification.isSupported()) return false;

    return new Promise(resolve => {
      const notification = new Notification({ title: 'До срока задачи остались сутки', body: title + '\n' + deadline });
      notifications.add(notification);
      const forget = () => notifications.delete(notification);
      const timeout = setTimeout(() => {
        forget();
        resolve(false);
      }, 5000);
      notification.once('show', () => {
        clearTimeout(timeout);
        resolve(true);
      });
      notification.once('failed', () => {
        clearTimeout(timeout);
        forget();
        resolve(false);
      });
      notification.once('close', forget);
      notification.once('click', () => {
        forget();
        const window = getMainWindow();
        if (!window || window.isDestroyed()) return;
        if (window.isMinimized()) window.restore();
        window.focus();
      });
      notification.show();
    });
  });
}

module.exports = { registerAppHandlers };
