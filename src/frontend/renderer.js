// src/frontend/renderer.js
import { SidebarComponent, getSessionContext } from './components/sidebar.js';
import { mountHomePage } from './pages/home/page.js';
import { mountClientsPage } from './pages/clients/clients.js';
import { clientsMock } from './pages/clients/clients.mock.js';
import { mountTasksPage } from './pages/tasks/page.js';

const DEMO_ORGANIZATION_ID = '11111111-1111-4111-8111-111111111111';
const DEMO_CLIENT_ID = '33333333-3333-4333-8333-333333333333';
const DEMO_TIMESTAMP = '2026-10-26T09:00:00Z';

const DEMO_TASKS = [
  ['Связаться с новым клиентом', 'Александр', 'high', '2026-11-02', 'todo', DEMO_CLIENT_ID],
  ['Подготовить коммерческое предложение', 'Наталья', 'medium', '2026-11-05', 'inProgress', DEMO_CLIENT_ID],
  ['Проверить остатки товаров', 'Дмитрий', 'high', '2026-10-31', 'done', null],
  ['Обновить информацию о заказах', 'Андрей', 'medium', '2026-11-04', 'inProgress', null],
  ['Согласовать условия поставки', 'Александр', 'high', '2026-11-08', 'todo', DEMO_CLIENT_ID],
  ['Подготовить отчёт за неделю', 'Илья', 'low', '2026-11-09', 'todo', null],
  ['Проверить оплату заказов', 'Дмитрий', 'medium', '2026-11-06', 'inProgress', null],
  ['Заказать расходные материалы', 'Никита', 'low', '2026-11-10', 'done', null],
].map(([title, assignee, priority, dueDate, status, clientId], index) => ({
  id: `44444444-4444-4444-8444-${String(index + 1).padStart(12, '0')}`,
  organizationId: DEMO_ORGANIZATION_ID,
  clientId,
  title,
  description: null,
  status,
  dueDate,
  assignee,
  priority,
  createdAt: DEMO_TIMESTAMP,
  updatedAt: DEMO_TIMESTAMP,
}));

const SUBPAGE_LABELS = {
  clients: 'Клиенты',
  orders: 'Заказы',
  warehouse: 'Склад',
  tasks: 'Задачи',
};

document.addEventListener('DOMContentLoaded', async () => {
  const sidebarContainer = document.getElementById('sidebar-container');
  const contentContainer = document.getElementById('app-content');

  let sessionContext = null;
  let unmountCurrentPage = null;

  const sidebar = new SidebarComponent(sidebarContainer, {
    onNavigate: (pageId) => navigateTo(pageId),
  });

  sessionContext = await sidebar.init();

  function getEnabledSectionKeys() {
    if (Array.isArray(sessionContext?.enabledSections)) {
      return sessionContext.enabledSections;
    }
    if (Array.isArray(sessionContext?.sections)) {
      return sessionContext.sections
        .filter((s) => s.enabled !== false && s.selected !== false)
        .map((s) => s.key ?? s.id);
    }
    return ['clients', 'orders', 'warehouse', 'tasks'];
  }

  function applyEnabledSectionsFilter(rootElement) {
    const enabledSet = new Set(getEnabledSectionKeys());
    const inputs = rootElement.querySelectorAll('.base-card input[data-section]');
    inputs.forEach((input) => {
      const sectionKey = input.dataset.section;
      const card = input.closest('.base-card');
      if (card) {
        card.hidden = !enabledSet.has(sectionKey);
      }
    });
  }

  function renderPlaceholderSubpage(pageId) {
    const title = SUBPAGE_LABELS[pageId] || pageId;
    contentContainer.innerHTML = `
      <section class="subpage-stub">
        <button type="button" class="btn-back-home" data-back-home>← На главную</button>
        <h1>${title}</h1>
        <p>Экран раздела «${title}» ещё не подключён.</p>
      </section>
    `;
    return () => {
      contentContainer.innerHTML = '';
    };
  }

  async function navigateTo(pageId, pushHistory = true) {
    if (typeof unmountCurrentPage === 'function') {
      unmountCurrentPage();
      unmountCurrentPage = null;
    }

    const allowedPages = new Set([
      'home',
      'finance',
      'analytics',
      'settings',
      'clients',
      'orders',
      'warehouse',
      'tasks',
    ]);
    const targetPage = allowedPages.has(pageId) ? pageId : 'home';

    if (targetPage === 'home') {
      const initialSections = getEnabledSectionKeys().map((key) => ({ id: key, selected: true }));
      unmountCurrentPage = mountHomePage(contentContainer, {
        data: {
          organization: sessionContext?.organization,
          sections: initialSections,
        },
      });
      applyEnabledSectionsFilter(contentContainer);
    } else if (targetPage === 'clients') {
      unmountCurrentPage = mountClientsPage(contentContainer, {
        data: { clients: clientsMock },
      });
      const backBtn = contentContainer.querySelector('.back, [data-back-home]');
      if (backBtn) {
        backBtn.setAttribute('data-back-home', 'true');
      }
    } else if (targetPage === 'tasks') {
      unmountCurrentPage = mountTasksPage(contentContainer, {
        data: { tasks: DEMO_TASKS },
      });
    } else {
      unmountCurrentPage = renderPlaceholderSubpage(targetPage);
    }

    sidebar.setActivePage(targetPage);

    if (pushHistory) {
      window.history.pushState({ page: targetPage }, '', `#${targetPage}`);
    }
  }

  // Возврат с экрана задач на главную по кнопке «Назад» внутри tasks/page.js
  contentContainer.addEventListener('tasks-page:back', (event) => {
    event.preventDefault();
    navigateTo('home');
  });

  // Заглушка логирования событий задач до подключения модальных форм и API
  for (const actionEvent of ['tasks-page:add', 'tasks-page:edit', 'tasks-page:status-change', 'tasks-page:delete']) {
    contentContainer.addEventListener(actionEvent, (event) => {
      console.info(`[BaseDesk shell] ${actionEvent}`, event.detail);
    });
  }

  contentContainer.addEventListener('organization-created', async (event) => {
    const detail = event.detail || {};
    const createdSections = Array.isArray(detail.sections)
      ? detail.sections.filter((s) => s.enabled !== false).map((s) => s.key ?? s.id)
      : getEnabledSectionKeys();

    const latestFromIlya = await getSessionContext().catch(() => ({}));
    sessionContext = sidebar.updateContext({
      ...latestFromIlya,
      organization: detail.organization || latestFromIlya.organization,
      enabledSections: createdSections,
    });

    if (sidebar.currentPage === 'home') {
      applyEnabledSectionsFilter(contentContainer);
    }
  });

  contentContainer.addEventListener('click', (event) => {
    const backBtn = event.target.closest('[data-back-home]');
    if (backBtn) {
      event.preventDefault();
      navigateTo('home');
      return;
    }

    const navBtn = event.target.closest('[data-navigate]');
    if (navBtn) {
      event.preventDefault();
      const target = navBtn.dataset.navigate;
      if (target) navigateTo(target);
    }
  });

  window.addEventListener('popstate', (event) => {
    const page = event.state?.page || window.location.hash.replace('#', '') || 'home';
    navigateTo(page, false);
  });

  const initialPage = window.location.hash.replace('#', '') || 'home';
  await navigateTo(initialPage, false);
});