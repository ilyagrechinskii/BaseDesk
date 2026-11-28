const { app } = require('electron');

function isTrustedFrame(event, getMainWindow) {
  const mainWindow = getMainWindow();
  if (!mainWindow || mainWindow.isDestroyed() || !event.senderFrame) {
    return false;
  }
  return event.senderFrame.routingId === mainWindow.webContents.mainFrame.routingId;
}

function normalizeBaseUrl(rawUrl, fallbackUrl) {
  const candidate = typeof rawUrl === 'string' && rawUrl.trim() ? rawUrl.trim() : fallbackUrl;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported backend protocol');
  }
  return parsed.toString().replace(/\/+$/, '');
}

function registerAppHandlers({ ipcMain, getMainWindow, defaultApiBaseUrl }) {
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

  ipcMain.handle('backend:get-config', (event) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }
    return {
      apiBaseUrl: normalizeBaseUrl(process.env.BASEDESK_API_URL, defaultApiBaseUrl),
      transport: 'http-json',
    };
  });

  ipcMain.handle('backend:check-health', async (event, customUrl) => {
    if (!isTrustedFrame(event, getMainWindow)) {
      throw new Error('Untrusted IPC sender');
    }

    const baseUrl = normalizeBaseUrl(customUrl, defaultApiBaseUrl);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    try {
      const response = await fetch(`${baseUrl}/health`, { signal: controller.signal });
      return {
        reachable: response.ok,
        status: response.status,
        baseUrl,
      };
    } catch (error) {
      return {
        reachable: false,
        status: null,
        baseUrl,
        error: error instanceof Error ? error.message : 'Connection failed',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  });
}

module.exports = { registerAppHandlers };