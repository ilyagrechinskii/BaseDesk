import { desktopWorkspace, demoSession } from './desktop-workspace.js';
import { createApi } from './api.js';
import { renderSidebar } from './components/sidebar.js';
import { escapeHtml as esc, icon, showDialog } from './components/ui.js';
import { mockRecords } from './mock-records.js';
import { mountClientsPage } from './pages/clients/clients.js';
import { mountHomePage } from './pages/home/page.js';
import { sections as catalog } from './pages/home/sections.js';
import { mountLogin, readSession, signOut } from './pages/login.js';
import { mountTasksPage } from './pages/tasks/page.js';
import { mountSettings } from './pages/settings/page.js';
import { deadlineSummary, formatDeadline, startTaskReminders } from './task-deadlines.mjs';
import { products } from './pages/warehouse/mock-data.js';
import { mountWarehousePage } from './pages/warehouse/page.js';
import { mountOrders, orderSeed } from './pages/orders/page.js';
import { mountFinances } from './pages/finances/page.js';
import { financeSeed } from './pages/finances/mock-data.js';
import { mountAnalytics } from './pages/analytics/page.js';

const app = document.querySelector('#app');
let session = readSession();
const desktopConfig = await globalThis.baseDeskApi?.getBackendConfig();
const localDesktop = desktopConfig?.useBackend === false;
if (localDesktop && !session && !localStorage.getItem('basedesk.desktop.visited')) {
  session = demoSession;
  localStorage.setItem('basedesk.session', JSON.stringify(session));
  localStorage.setItem('basedesk.desktop.visited', '1');
}
let api;
let context;
let unmount = () => {};
let routeRequests;
let stopReminders = () => {};

function watchDeadlines() {
  stopReminders();
  if (localDesktop) return;
  const { workspace, sections } = context;
  const tasks = api.records(workspace.id, 'tasks');
  stopReminders = startTaskReminders({
    records: { list: signal => sections.some(item => item.key === 'tasks' && item.enabled !== false)
      ? tasks.list(signal) : [] },
    userId: session.userId,
    workspaceId: workspace.id,
    notify: globalThis.baseDeskApi?.notifyTaskDeadline,
  });
}

function reset() {
  routeRequests?.abort();
  routeRequests = new AbortController();
  unmount();
  unmount = () => {};
}

function login() {
  reset();
  stopReminders();
  app.className = '';
  context = null;
  session = null;
  signOut();
  history.replaceState(null, '', '#');
  mountLogin(app, value => {
    session = value;
    loadWorkspace();
  });
}

async function loadWorkspace() {
  reset();
  api = localDesktop ? desktopWorkspace(session.userId) : createApi(session.userId);
  app.className = 'bd-onboarding';
  app.innerHTML = '<p role="status">Загружаем рабочее пространство…</p>';
  const { signal } = routeRequests;
  try {
    const result = await api.current(signal);
    if (signal.aborted) return;
    context = result;
    watchDeadlines();
    render();
  } catch (error) {
    if (signal.aborted) return;
    if (error.status === 404) {
      app.innerHTML = '<main></main>';
      unmount = mountHomePage(app.firstElementChild, {
        async createOrganization(input, requestSignal) {
          try {
            return await api.createOrganization(input, requestSignal);
          } catch (failure) {
            if (failure.status === 409) return api.current(requestSignal);
            throw failure;
          }
        },
        onBack: login,
        onCreated: result => {
          context = result;
          watchDeadlines();
          history.replaceState(null, '', '#home');
          render();
        },
      });
      return;
    }
    app.innerHTML = `<section class="bd-panel bd-login__card">
      <h1>Рабочее пространство недоступно</h1><p class="bd-error" role="alert">${esc(error.message)}</p>
      <div class="bd-toolbar"><button class="bd-button" data-logout>Выйти</button><button class="bd-button bd-button--primary" data-retry>Повторить</button></div>
    </section>`;
    app.querySelector('[data-logout]').onclick = login;
    app.querySelector('[data-retry]').onclick = loadWorkspace;
  }
}

async function connectSection(key, signal) {
  const section = await api.connectSection(context.workspace.id, key, signal);
  if (signal.aborted) return;
  const index = context.sections.findIndex(item => item.key === section.key);
  if (index < 0) context.sections.push(section);
  else context.sections[index] = section;
  context.sections.sort((a, b) => a.position - b.position);
}

async function showTaskDeadlines(root, records, signal, button) {
  if (button) button.disabled = true;
  let content;
  try {
    const hasTasks = context.sections.some(section => section.key === 'tasks' && section.enabled !== false);
    const tasks = hasTasks ? await records.list(signal) : [];
    const due = deadlineSummary(tasks);
    content = due.length ? `<dl class="bd-details">${due.map(({ task, overdue }) => `
      <div><dt>${overdue ? 'Просрочено' : 'Ближайшие сутки'}</dt>
      <dd>${esc(task.title)} · ${esc(formatDeadline(task))}</dd></div>`).join('')}</dl>`
      : '<p>Ближайших и просроченных задач нет.</p>';
  } catch (error) {
    content = `<p class="bd-error">${esc(error.message)}</p>`;
  } finally {
    if (button) button.disabled = false;
  }
  if (!signal.aborted) showDialog(root, { title: 'Уведомления о задачах', content });
}

function home(root, stores, signal) {
  const { sections } = context;
  root.innerHTML = `<section class="bd-page">
    <header class="bd-page-header">
      <div class="bd-page-header__main"><h1>Добро пожаловать!</h1><p class="bd-muted">Ваше рабочее пространство</p></div>
      <button class="bd-button" data-connect>${icon('plus')}Добавить раздел</button>
      <button class="bd-button bd-button--icon" data-notifications aria-label="Уведомления о задачах">${icon('bell')}</button>
    </header>
    <div class="bd-home-grid">${sections.map(({ key, title }) => `
      <a href="#${esc(key)}" class="bd-panel bd-home-card" data-key="${esc(key)}">
        <div class="bd-home-card__top"><span class="bd-home-card__icon">${icon(key)}</span>${icon('arrow')}</div>
        <h2>${esc(title)}</h2>
        <p class="bd-muted">${esc(catalog[key]?.desc)}</p>
        <p class="bd-home-card__count" data-count></p>
      </a>`).join('')}</div>
    ${sections.length ? '' : '<p class="bd-empty">Добавьте раздел для начала работы.</p>'}
  </section>`;

  for (const { key } of sections) {
    const store = stores[key];
    const count = root.querySelector(`[data-key="${key}"] [data-count]`);
    if (store) Promise.resolve().then(() => store.list(signal)).then(items => {
      count.textContent = 'Записей: ' + items.length;
    }).catch(() => {});
  }

  root.querySelector('[data-connect]').onclick = () => {
    const available = Object.entries(catalog).filter(([key]) => !sections.some(section => section.key === key));
    showDialog(root, {
      title: 'Подключить раздел',
      content: available.length ? `<label class="bd-field">Раздел<select class="bd-input" name="key" required>
        ${available.map(([key, section]) => `<option value="${key}">${section.title}</option>`).join('')}
      </select></label>` : '<p>Все разделы уже подключены.</p>',
      submitLabel: 'Подключить',
      onSubmit: available.length ? async (values, requestSignal) => {
        await connectSection(values.get('key'), requestSignal);
        return render;
      } : undefined,
    });
  };

  const bell = root.querySelector('[data-notifications]');
  bell.disabled = !stores.tasks;
  bell.onclick = () => showTaskDeadlines(root, stores.tasks, signal, bell);
}

function render() {
  if (!context) return;
  reset();
  const routes = ['home', 'settings', 'finances', 'analytics', ...context.sections.map(section => section.key)];
  const requested = location.hash.slice(1);
  const route = routes.includes(requested) ? requested : 'home';
  if (route !== requested) history.replaceState(null, '', '#home');

  const workspaceId = context.workspace.id;
  const stores = {
    clients: api.records(workspaceId, 'clients'),
    tasks: localDesktop ? null : api.records(workspaceId, 'tasks'),
    warehouse: mockRecords(workspaceId, 'warehouse', products),
    orders: mockRecords(workspaceId, 'orders', orderSeed),
    finances: mockRecords(workspaceId, 'finance', financeSeed),
  };
  app.className = 'bd-shell';
  app.innerHTML = `${renderSidebar(context, session, route)}<main class="bd-shell__main"></main>`;
  const root = app.querySelector('main');
  const { signal } = routeRequests;
  const options = {
    records: stores[route],
    onBack: () => { location.hash = '#home'; },
    onNotifications: stores.tasks && (button => showTaskDeadlines(root, stores.tasks, signal, button)),
  };

  switch (route) {
    case 'clients': unmount = mountClientsPage(root, options); break;
    case 'tasks': unmount = mountTasksPage(root, options); break;
    case 'warehouse': unmount = mountWarehousePage(root, options); break;
    case 'orders': unmount = mountOrders(root, options); break;
    case 'finances': unmount = mountFinances(root, options); break;
    case 'analytics': unmount = mountAnalytics(root, { stores, onBack: options.onBack }); break;
    case 'settings':
      mountSettings(root, {
        context, session, signal, onSignOut: login,
        async connectSection(key, requestSignal) {
          await connectSection(key, requestSignal);
          if (!requestSignal.aborted) render();
        },
      });
      break;
    default: home(root, stores, signal);
  }
}

window.addEventListener('hashchange', render);
if (session) loadWorkspace();
else login();
