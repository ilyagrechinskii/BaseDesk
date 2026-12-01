import { desktopWorkspace, demoSession } from './desktop-workspace.js';
import { createApi } from './api.js';
import { apiBaseUrl } from './api-config.mjs';
import { renderSidebar } from './components/sidebar.js';
import { escapeHtml as esc, icon, showDialog, showToast } from './components/ui.js';
import { mockRecords } from './mock-records.js';
import { mountClientsPage } from './pages/clients/clients.js';
import { mountHomePage } from './pages/home/page.js';
import { sections as catalog } from './pages/home/sections.js';
import { mountLogin } from './pages/login.js';
import { forgetSession, readSession, saveSession } from './sign-in-session.js';
import { mountTasksPage } from './pages/tasks/page.js';
import { mountSettings } from './pages/settings/page.js';
import { deadlineSummary, formatDeadline, startTaskReminders } from './task-deadlines.mjs';
import { products } from './pages/warehouse/mock-data.js';
import { mountWarehousePage } from './pages/warehouse/page.js';
import { mountOrders, orderSeed } from './pages/orders/page.js';
import { mountFinances } from './pages/finances/page.js';
import { financeSeed } from './pages/finances/mock-data.js';
import { mountAnalytics } from './pages/analytics/page.js';
import { demoFinanceRecords, demoOrderRecords } from './demo-finance.mjs';

const app = document.querySelector('#app');
let desktopConfig;
let configError;
try {
  desktopConfig = await globalThis.baseDeskApi?.getBackendConfig();
} catch (error) {
  configError = error;
}
const localDesktop = desktopConfig?.useBackend === false;
const serverUrl = desktopConfig?.apiBaseUrl ?? apiBaseUrl(globalThis.baseDeskConfig?.apiBaseUrl);
const canRemember = desktopConfig?.canRememberSession === true && !localDesktop;
let session = configError ? null : await readSession({ localDesktop, serverUrl, canRemember });
if (localDesktop && !session && !localStorage.getItem('basedesk.desktop.visited')) {
  session = demoSession;
  await saveSession(session, false);
  localStorage.setItem('basedesk.desktop.visited', '1');
}
let api;
let context;
let unmount = () => {};
let sectionsExpanded;
const viewStateByRoute = new Map();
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

function login(revoke = false) {
  viewStateByRoute.clear();
  sectionsExpanded = undefined;
  if (revoke === true && !localDesktop) api?.endSession().catch(() => {});
  reset();
  stopReminders();
  app.className = '';
  context = null;
  session = null;
  forgetSession(localDesktop);
  history.replaceState(null, '', '#');
  const publicApi = createApi();
  mountLogin(app, async (value, remember) => {
    session = localDesktop ? value : { ...value, serverUrl };
    try {
      await saveSession(session, remember);
    } catch {
      showToast('Не удалось запомнить вход на этом компьютере.', 'error');
    }
    loadWorkspace();
  }, localDesktop ? undefined : {
    signIn: publicApi.signIn,
    register: publicApi.register,
    canRemember,
  });
}

async function loadWorkspace() {
  reset();
  const { userId, token } = session;
  api = localDesktop ? desktopWorkspace(userId) : createApi(token, () => {
    if (session?.token === token) login();
  });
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
    if (error.status === 401) {
      login();
      return;
    }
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
    app.querySelector('[data-logout]').onclick = () => login(true);
    app.querySelector('[data-retry]').onclick = loadWorkspace;
  }
}

async function setSectionEnabled(key, enabled, signal) {
  const method = enabled ? api.connectSection : api.disconnectSection;
  const section = await method(context.workspace.id, key, signal);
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
    const tasks = hasTasks && records ? await records.list(signal) : [];
    const due = deadlineSummary(tasks);
    content = !records ? '<p>Подключитесь к серверу BaseDesk для просмотра сроков.</p>'
      : !hasTasks ? '<p>Подключите раздел «Задачи» в настройках рабочего пространства.</p>'
      : due.length ? `<dl class="bd-details">${due.map(({ task, overdue }) => `
      <div><dt>${overdue ? 'Просрочено' : 'Ближайшие сутки'}</dt>
      <dd><a href="#tasks?taskId=${encodeURIComponent(task.id)}">${esc(task.title)}</a> · ${esc(formatDeadline(task))}</dd></div>`).join('')}</dl>`
      : '<p>Ближайших и просроченных задач нет.</p>';
  } catch (error) {
    content = `<p class="bd-error">${esc(error.message)}</p>`;
  } finally {
    if (button) button.disabled = false;
  }
  if (signal.aborted) return;
  const dialog = showDialog(root, { title: 'Уведомления о задачах', content });
  dialog.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hash !== location.hash) return;
    event.preventDefault();
    render();
  });
}

function home(root, stores, signal) {
  const sections = context.sections.filter(section => section.enabled !== false);
  root.innerHTML = `<section class="bd-page bd-home">
    <header class="bd-page-header">
      <div class="bd-page-header__main"><h1>Добро пожаловать!</h1><p class="bd-muted">Ваше рабочее пространство</p></div>
      <button class="bd-button bd-button--primary" type="button" data-connect>${icon('plus')}Добавить раздел</button>
    </header>
    ${sections.length ? `<div class="bd-home-grid">${sections.map(({ key, title }) => `
      <a href="#${esc(key)}" class="bd-panel bd-home-card" data-key="${esc(key)}">
        <span class="bd-home-card__icon">${icon(key)}</span>
        <span class="bd-home-card__arrow">${icon('arrow')}</span>
        <h2>${esc(title)} ${['orders', 'warehouse'].includes(key) ? '<span class="bd-pill bd-pill--warning">Демо</span>' : ''}</h2>
        <p class="bd-muted">${esc(catalog[key]?.desc)}</p>
        <p class="bd-home-card__count" data-count></p>
      </a>`).join('')}</div>` : '<p class="bd-panel bd-empty bd-home__empty">Добавьте раздел для начала работы.</p>'}
    <button class="bd-button" type="button" data-retry-home hidden>Повторить загрузку</button>
  </section>`;

  const retry = root.querySelector('[data-retry-home]');
  retry.onclick = render;
  for (const { key } of sections) {
    const store = stores[key];
    const count = root.querySelector(`[data-key="${key}"] [data-count]`);
    count.textContent = store ? 'Загрузка…' : 'Требуется подключение к API';
    if (store) Promise.resolve().then(() => store.list(signal)).then(items => {
      if (!signal.aborted) count.textContent = 'Записей: ' + items.length;
    }).catch(() => {
      if (signal.aborted) return;
      count.textContent = 'Данные недоступны';
      retry.hidden = false;
    });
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
        await setSectionEnabled(values.get('key'), true, requestSignal);
        return render;
      } : undefined,
    });
  };

}

function render() {
  if (!context) return;
  reset();
  const routes = ['home', 'settings', 'finances', 'analytics',
    ...context.sections.filter(section => section.enabled !== false).map(section => section.key)];
  const [requested, query] = location.hash.slice(1).split('?');
  const route = routes.includes(requested) ? requested : 'home';
  if (route !== requested) history.replaceState(null, '', '#home');

  const workspaceId = context.workspace.id;
  const orders = demoOrderRecords(mockRecords(workspaceId, 'orders', orderSeed));
  const stores = {
    clients: api.records(workspaceId, 'clients'),
    tasks: localDesktop ? null : api.records(workspaceId, 'tasks'),
    warehouse: mockRecords(workspaceId, 'warehouse', products),
    orders,
    finances: demoFinanceRecords(mockRecords(workspaceId, 'finance', financeSeed), orders),
  };
  app.className = 'bd-shell';
  app.innerHTML = `${renderSidebar(context, session, route, sectionsExpanded)}<main class="bd-shell__main"></main>`;
  const sectionToggle = app.querySelector('.bd-sidebar__sections-toggle');
  const sectionLinks = app.querySelector('#sidebar-sections');
  sectionToggle.onclick = () => {
    sectionsExpanded = sectionToggle.getAttribute('aria-expanded') !== 'true';
    sectionToggle.setAttribute('aria-expanded', String(sectionsExpanded));
    sectionLinks.inert = !sectionsExpanded;
  };
  const root = app.querySelector('main');
  const { signal } = routeRequests;
  if (!viewStateByRoute.has(route)) viewStateByRoute.set(route, {});
  const options = {
    viewState: viewStateByRoute.get(route),
    records: stores[route],
    onBack: () => { location.hash = '#home'; },
    openTaskId: new URLSearchParams(query).get('taskId'),
    clients: routes.includes('clients') ? stores.clients : null,
  };

  switch (route) {
    case 'clients': unmount = mountClientsPage(root, options); break;
    case 'tasks': unmount = mountTasksPage(root, options); break;
    case 'warehouse': unmount = mountWarehousePage(root, options); break;
    case 'orders': unmount = mountOrders(root, options); break;
    case 'finances': unmount = mountFinances(root, options); break;
    case 'analytics': unmount = mountAnalytics(root, { ...options, stores: { ...stores,
      clients: !localDesktop && routes.includes('clients') ? stores.clients : null,
      tasks: routes.includes('tasks') ? stores.tasks : null,
    } }); break;
    case 'settings':
      mountSettings(root, {
        context, session, signal, onSignOut: () => login(true),
        async setSectionEnabled(key, enabled, requestSignal) {
          await setSectionEnabled(key, enabled, requestSignal);
          if (!requestSignal.aborted) render();
        },
      });
      break;
    default: home(root, stores, signal);
  }
  const header = root.querySelector('header');
  const sourceNotice = {
    orders: 'Демо · Заказы и оплата сохраняются на этом устройстве.',
    warehouse: 'Демо · Товары и остатки сохраняются на этом устройстве.',
    finances: 'Демо · Операции хранятся на этом устройстве. Полная оплата заказа добавляет доход.',
    analytics: 'Демо · Финансы и заказы берутся с этого устройства, клиенты и задачи — с сервера.',
  }[route];
  if (header && sourceNotice) {
    const notice = document.createElement('p');
    notice.className = 'bd-demo-disclosure';
    notice.textContent = sourceNotice;
    header.after(notice);
  }
  const controls = header?.querySelector('.head__actions, .tasks-page__header-actions, .fin-head__actions, .an-head__actions') ?? header;
  if (controls) {
    const bell = document.createElement('button');
    bell.type = 'button';
    bell.className = 'bd-button bd-button--icon bd-workspace-bell';
    bell.setAttribute('aria-label', 'Уведомления о задачах');
    bell.innerHTML = icon('bell');
    bell.onclick = () => showTaskDeadlines(root, stores.tasks, signal, bell);
    controls.append(bell);
  }
}

window.addEventListener('hashchange', render);
if (configError) {
  app.className = 'bd-onboarding';
  app.innerHTML = '<p class="bd-error" role="alert">Проверьте адрес сервера BaseDesk. Удалённый API должен использовать HTTPS.</p>';
} else if (session) loadWorkspace();
else login();
