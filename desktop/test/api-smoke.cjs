// Run from desktop with: npm run test:api
const { app, BrowserWindow, ipcMain } = require('electron');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const { registerAppHandlers } = require('../ipc/appHandlers');

const fs = require('node:fs');
const os = require('node:os');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'basedesk-api-test-'));
app.setPath('userData', profile);
app.on('quit', () => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} });

let window;
const calls = [];
const server = http.createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  calls.push([req.method, req.url, req.headers.authorization, body]);
  if (req.method === 'POST' && ['/api/auth/accounts', '/api/auth/session'].includes(req.url)) {
    res.writeHead(req.url.endsWith('/accounts') ? 201 : 200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ userId: 'account-1', email: 'account@example.test', token: 'new-session' }));
  }
  if (req.url.endsWith('/invalid')) return res.end('invalid');
  if (req.url.endsWith('/fail')) {
    res.writeHead(422, { 'Content-Type': 'application/problem+json' });
    return res.end(JSON.stringify({ title: 'Validation', errors: { name: ['Введите имя'] } }));
  }
  if (req.method === 'DELETE') { res.writeHead(204); return res.end(); }
  if (req.url.endsWith('/empty')) return res.end();
  res.writeHead(req.method === 'POST' ? 201 : 200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body ? JSON.parse(body) : { items: [] }));
});

app.whenReady().then(async () => {
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    process.env.BASEDESK_API_URL = 'http://127.0.0.1:' + server.address().port;
    delete process.env.BASEDESK_USE_BACKEND;
    registerAppHandlers({ ipcMain, getMainWindow: () => window, frontend: path.resolve(__dirname, '../../src/frontend') });
    window = new BrowserWindow({ show: false, webPreferences: {
      preload: path.resolve(__dirname, '../preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false,
    } });
    await window.loadFile(path.resolve(__dirname, '../../src/frontend/index.html'));
    const run = code => window.webContents.executeJavaScript(`(async () => {
      const { createApi, ApiError } = await import('./api.js');
      const api = createApi('smoke-session');
      ${code}
    })()`);
    const result = await run(`
      const clients = api.records('workspace-1', 'clients');
      const tasks = api.organization('org-1').records('tasks');
      const list = await clients.list();
      const created = await clients.create({ name: 'Илья' });
      await tasks.update('task-1', { title: 'Проверка' });
      await api.organization('org-1').patch({ name: 'Андрей' });
      const deleted = await tasks.delete('task-1');
      const workspaceTasks = api.records('workspace-1', 'tasks');
      await workspaceTasks.get('task-1');
      const status = await workspaceTasks.updateStatus('task-1', 'done');
      const empty = await api.request('/empty');
      async function error(path) {
        try { await api.request(path); } catch (e) { return [e instanceof ApiError, e.kind, e.status, e.message]; }
      }
      const invalid = await error('/invalid');
      const failed = await error('/fail');
      const publicApi = createApi();
      const registered = await publicApi.register('account@example.test', 'ExampleOnlyPassword');
      const signedIn = await publicApi.signIn('account@example.test', 'ExampleOnlyPassword');
      return [list, created.name, deleted === undefined, empty === undefined, status.status,
        failed, invalid, registered.token, signedIn.token];
    `);
    assert.deepEqual(result, [[], 'Илья', true, true, 'done', [true,'http',422,'Введите имя'],
      [true,'format',200,'Сервер вернул некорректный JSON.'], 'new-session', 'new-session']);
    assert.deepEqual(calls.slice(0,7).map(([verb,url]) => [verb,url]), [
      ['GET','/api/workspaces/workspace-1/clients'], ['POST','/api/workspaces/workspace-1/clients'],
      ['PUT','/api/tasks/task-1'], ['PATCH','/api/organizations/org-1'], ['DELETE','/api/tasks/task-1'],
      ['GET','/api/workspaces/workspace-1/tasks/task-1'],
      ['PATCH','/api/workspaces/workspace-1/tasks/task-1/status'],
    ]);
    assert.deepEqual(JSON.parse(calls[6][3]), { status: 'done' });
    assert.ok(calls.slice(0, -2).every(call => call[2] === 'Bearer smoke-session'));
    assert.deepEqual(calls.slice(-2).map(([method, url, authorization]) => [method, url, authorization]), [
      ['POST', '/api/auth/accounts', undefined], ['POST', '/api/auth/session', undefined],
    ]);
    await new Promise(resolve => server.close(resolve));
    assert.equal(await run("try { await api.health(); } catch (e) { return e.kind; }"), 'network');
    console.log('Electron API smoke: PASS');
    app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
