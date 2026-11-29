const { app } = require('electron');

function isTrustedFrame(event, getMainWindow) {
  const mainWindow = getMainWindow();
  if (!mainWindow || mainWindow.isDestroyed() || !event.senderFrame) {
    return false;
  }
  return event.sender === mainWindow.webContents && event.senderFrame === event.sender.mainFrame;
}

function registerAppHandlers({ ipcMain, getMainWindow }) {
  const config = import('../../src/frontend/api-config.mjs');
  const transport = import('../../src/frontend/api-transport.mjs');
  const pending = new Map();
  async function base() {
    return (await config).apiBaseUrl(process.env.BASEDESK_API_URL);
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

  ipcMain.handle('backend:get-config', async (event) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }
    return {
      apiBaseUrl: await base(),
      transport: 'http-json',
      useBackend: process.env.BASEDESK_USE_BACKEND === '1',
    };
  });

  ipcMain.handle('backend:check-health', async (event, customUrl) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }

    const baseUrl = (await config).apiBaseUrl(customUrl || await base());
    try {
      await (await transport).sendJson(baseUrl, { path: '/health', method: 'GET' });
      return { reachable: true, status: 200, baseUrl };
    } catch (error) {
      return { reachable: false, status: error.status ?? null, baseUrl, error: error.message };
    }
  });
}

module.exports = { registerAppHandlers };