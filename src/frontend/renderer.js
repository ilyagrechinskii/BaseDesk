// src/frontend/renderer.js
import { SidebarComponent, getSessionContext } from './components/sidebar.js';
import { mountHomePage } from './pages/home/page.js';
import { mountClientsPage } from './pages/clients/clients.js';
import { clientsMock } from './pages/clients/clients.mock.js';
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
    } else {
      unmountCurrentPage = renderPlaceholderSubpage(targetPage);
    }

    sidebar.setActivePage(targetPage);

    if (pushHistory) {
      window.history.pushState({ page: targetPage }, '', `#${targetPage}`);
    }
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