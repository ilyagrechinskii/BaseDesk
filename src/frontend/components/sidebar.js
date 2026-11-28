// src/frontend/components/sidebar.js
const NAV_ITEMS = [
  { id: 'home', label: 'Главная' },
  { id: 'finance', label: 'Финансы' },
  { id: 'analytics', label: 'Аналитика' },
  { id: 'settings', label: 'Настройки' },
];

// Разделы, открываемые с главной страницы; при их открытии в Sidebar подсвечивается «Главная»
const HOME_SUBPAGES = new Set(['clients', 'orders', 'warehouse', 'tasks']);

/**
 * Единая точка получения данных организации, пользователя, роли и активных разделов
 * из модуля Ильи. Замените вызов внутри на конкретный метод/объект из ветки Ильи,
 * когда он будет подключён.
 */
export async function getSessionContext() {
  if (window.ilyaSession && typeof window.ilyaSession.getContext === 'function') {
    return await window.ilyaSession.getContext();
  }
  if (window.sessionContext && typeof window.sessionContext.getCurrent === 'function') {
    return await window.sessionContext.getCurrent();
  }
  if (window.baseDeskSession) {
    return window.baseDeskSession;
  }
  return {
    organization: { name: 'Организация не выбрана' },
    user: { fullName: 'Илья Гречинский', role: 'Участник' },
    enabledSections: ['clients', 'orders', 'warehouse', 'tasks'],
  };
}

export class SidebarComponent {
  constructor(container, { onNavigate }) {
    this.container = container;
    this.onNavigate = onNavigate;
    this.currentPage = 'home';
    this.context = null;
  }

  async init() {
    this.context = await getSessionContext();
    this.render();
    this.bindEvents();
    this.setActivePage(this.currentPage);
    return this.context;
  }

  updateContext(partialOrFullContext) {
    const prev = this.context || {};
    this.context = {
      ...prev,
      ...partialOrFullContext,
      organization: {
        ...(prev.organization || {}),
        ...(partialOrFullContext?.organization || {}),
      },
      user: {
        ...(prev.user || {}),
        ...(partialOrFullContext?.user || {}),
      },
      enabledSections: Array.isArray(partialOrFullContext?.enabledSections)
        ? partialOrFullContext.enabledSections
        : (prev.enabledSections || ['clients', 'orders', 'warehouse', 'tasks']),
    };

    const orgEl = this.container.querySelector('#sidebar-org-name');
    const userEl = this.container.querySelector('#sidebar-user-name');
    const roleEl = this.container.querySelector('#sidebar-user-role');

    if (orgEl) {
      const name = this.context.organization?.name || 'Организация не выбрана';
      orgEl.textContent = name;
      orgEl.title = name;
    }
    if (userEl) {
      userEl.textContent = this.context.user?.fullName || 'Пользователь';
    }
    if (roleEl) {
      roleEl.textContent = this.context.user?.role || 'Сотрудник';
    }

    return this.context;
  }

  render() {
    const orgName = this.context?.organization?.name || 'Организация не выбрана';
    const userName = this.context?.user?.fullName || 'Пользователь';
    const userRole = this.context?.user?.role || 'Сотрудник';

    this.container.innerHTML = `
      <aside class="sidebar" aria-label="Основная навигация">
        <div class="sidebar-top">
          <div class="sidebar-header">
            <img src="./assets/logo.svg" alt="BaseDesk" class="sidebar-logo" />
            <span class="sidebar-brand-title">BaseDesk</span>
          </div>

          <div class="sidebar-org-card">
            <span class="sidebar-org-label">Организация</span>
            <div class="sidebar-org-name" id="sidebar-org-name" title="${orgName}">${orgName}</div>
          </div>

          <nav class="sidebar-nav">
            ${NAV_ITEMS.map(
              (item) => `
                <button
                  type="button"
                  class="nav-item"
                  data-page="${item.id}"
                >
                  <span>${item.label}</span>
                </button>
              `
            ).join('')}
          </nav>
        </div>

        <div class="sidebar-footer">
          <div class="sidebar-user-info">
            <span class="sidebar-user-name" id="sidebar-user-name">${userName}</span>
            <span class="sidebar-user-role" id="sidebar-user-role">${userRole}</span>
          </div>
        </div>
      </aside>
    `;
  }

  bindEvents() {
    this.container.addEventListener('click', (event) => {
      const button = event.target.closest('.nav-item[data-page]');
      if (!button) return;
      const targetPage = button.dataset.page;
      if (targetPage && typeof this.onNavigate === 'function') {
        this.onNavigate(targetPage);
      }
    });
  }

  setActivePage(pageId) {
    this.currentPage = pageId;
    const highlightedId = HOME_SUBPAGES.has(pageId) ? 'home' : pageId;

    this.container.querySelectorAll('.nav-item[data-page]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.page === highlightedId);
    });
  }
}