// Экран «Задачи»: таблица, канбан и календарь для данных рабочего пространства.

import { escapeHtml as esc, icon } from '../../components/ui.js';
import { createTaskStore } from './task-store.js';
import { deadlineDate, formatDeadline, localDate, localTime } from '../../task-deadlines.mjs';

const PAGE_SIZE = 8;

const STATUS_LABELS = {
  todo: 'К выполнению',
  inProgress: 'В работе',
  done: 'Выполнено',
};

const STATUS_ORDER = ['todo', 'inProgress', 'done'];

const PRIORITY_LABELS = {
  high: 'Высокий',
  medium: 'Средний',
  low: 'Низкий',
};


function normalizeSearchText(value) {
  return value.normalize().trim().replace(/\s+/g, ' ').toLowerCase();
}

function matchesSearchText(value, query) {
  return typeof value === 'string' && normalizeSearchText(value).includes(query);
}

// Статичная разметка без пользовательских данных. Значения задач выводятся только через textContent.
const TEMPLATE = `
  <section class="tasks-page" aria-labelledby="tasks-page-title">
    <header class="tasks-page__header">
      <div class="tasks-page__heading">
        <button class="tasks-page__icon-button tasks-page__back" type="button" data-role="back" aria-label="Назад">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>
        </button>
        <div>
          <h1 class="tasks-page__title" id="tasks-page-title">Задачи</h1>
          <p class="tasks-page__subtitle">Управление задачами вашей организации.</p>
        </div>
      </div>
      <div class="tasks-page__header-actions">
        <button class="tasks-page__button" type="button" data-role="add">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          Добавить
        </button>
        <button class="tasks-page__button tasks-page__button--ai" type="button" disabled title="Появится на следующих этапах">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3l1.8 4.7L16.5 9.5l-4.7 1.8L10 16l-1.8-4.7L3.5 9.5l4.7-1.8zM18 14l.9 2.1 2.1.9-2.1.9L18 20l-.9-2.1-2.1-.9 2.1-.9z"/></svg>
          ИИ
        </button>
        <button class="tasks-page__icon-button tasks-page__icon-button--bordered" type="button" data-role="notifications" aria-label="Уведомления" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>
        </button>
      </div>
    </header>

    <p data-role="page-message" role="status" hidden></p>
    <button class="bd-button" data-role="retry" type="button" hidden>Повторить</button>
    <div class="tasks-page__toolbar">
      <div class="tasks-page__views" role="group" aria-label="Представление задач">
        <button class="tasks-page__view tasks-page__view--active" type="button" data-role="view-table" aria-pressed="true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 10h16M4 14.5h16M9 10v9"/></svg>
          Таблица
        </button>
        <button class="tasks-page__view" type="button" data-role="view-kanban" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h11v11H8zM5 8v11h11"/></svg>
          Канбан
        </button>
        <button class="tasks-page__view" type="button" data-role="view-calendar" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/></svg>
          Календарь
        </button>
      </div>
      <div class="tasks-page__filters">
        <label class="tasks-page__search">
          <span class="tasks-page__visually-hidden">Поиск задач</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4"/></svg>
          <input class="tasks-page__search-input" type="search" placeholder="Поиск задач..." autocomplete="off" data-role="search">
        </label>
        <button class="tasks-page__button" type="button" data-role="filter-toggle" aria-expanded="false" aria-controls="tasks-filter-panel">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/></svg>
          Фильтры
        </button>
      </div>
      <form class="tasks-page__filter-panel" id="tasks-filter-panel" data-role="filter-panel" aria-label="Фильтры задач" hidden>
        <label>Статус
          <select class="tasks-page__select" name="status">
            <option value="">Все</option>
            ${Object.entries(STATUS_LABELS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
          </select>
        </label>
        <label>Приоритет
          <select class="tasks-page__select" name="priority">
            <option value="">Все</option>
            ${Object.entries(PRIORITY_LABELS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}
          </select>
        </label>
        <label>Исполнитель
          <input class="tasks-page__input" type="text" name="assignee" autocomplete="off">
        </label>
        <label>Срок
          <input class="tasks-page__input" type="date" name="dueDate">
        </label>
        <button class="tasks-page__button" type="reset">Сбросить</button>
      </form>
    </div>

    <div class="tasks-page__card" data-role="table-view">
      <div class="tasks-page__table-wrap" data-role="table-wrap">
        <table class="tasks-page__table">
          <caption class="tasks-page__visually-hidden">Список задач</caption>
          <thead>
            <tr>
              <th class="tasks-page__cell tasks-page__cell--check" scope="col">
                <input class="tasks-page__checkbox" type="checkbox" data-role="select-all" aria-label="Выбрать все задачи на странице">
              </th>
              <th class="tasks-page__cell tasks-page__cell--task-heading" scope="col">Задача</th>
              <th class="tasks-page__cell" scope="col">Исполнитель</th>
              <th class="tasks-page__cell" scope="col">Приоритет</th>
              <th class="tasks-page__cell" scope="col">Срок</th>
              <th class="tasks-page__cell" scope="col">Статус</th>
              <th class="tasks-page__cell tasks-page__cell--actions" scope="col">Действия</th>
            </tr>
          </thead>
          <tbody data-role="rows"></tbody>
        </table>
      </div>

      <div class="tasks-page__empty" data-role="empty" hidden>
        <svg class="tasks-page__empty-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/></svg>
        <h2 class="tasks-page__empty-title" data-role="empty-title"></h2>
        <p class="tasks-page__empty-text" data-role="empty-text"></p>
        <button class="tasks-page__button tasks-page__button--primary" type="button" data-role="empty-add">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          Добавить задачу
        </button>
      </div>

      <footer class="tasks-page__footer" data-role="footer">
        <p class="tasks-page__summary" data-role="summary" aria-live="polite"></p>
        <nav class="tasks-page__pagination" aria-label="Страницы списка задач" data-role="pagination"></nav>
      </footer>
    </div>

    <div class="tasks-page__board" data-role="board" hidden>
      <div class="tasks-page__column tasks-page__column--todo" data-status="todo">
        <header class="tasks-page__column-header">
          <h2 class="tasks-page__column-title" id="tasks-column-todo">К выполнению</h2>
          <span class="tasks-page__column-count" data-role="count-todo">0</span>
          <svg class="tasks-page__column-dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
        </header>
        <div class="tasks-page__column-body" role="region" aria-labelledby="tasks-column-todo" tabindex="0" data-role="column-body-todo" data-status="todo"></div>
        <button class="tasks-page__column-add" type="button" data-role="column-add" data-status="todo">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          Добавить задачу
        </button>
      </div>
      <div class="tasks-page__column tasks-page__column--inProgress" data-status="inProgress">
        <header class="tasks-page__column-header">
          <h2 class="tasks-page__column-title" id="tasks-column-in-progress">В работе</h2>
          <span class="tasks-page__column-count" data-role="count-inProgress">0</span>
          <svg class="tasks-page__column-dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
        </header>
        <div class="tasks-page__column-body" role="region" aria-labelledby="tasks-column-in-progress" tabindex="0" data-role="column-body-inProgress" data-status="inProgress"></div>
        <button class="tasks-page__column-add" type="button" data-role="column-add" data-status="inProgress">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          Добавить задачу
        </button>
      </div>
      <div class="tasks-page__column tasks-page__column--done" data-status="done">
        <header class="tasks-page__column-header">
          <h2 class="tasks-page__column-title" id="tasks-column-done">Выполнено</h2>
          <span class="tasks-page__column-count" data-role="count-done">0</span>
          <svg class="tasks-page__column-dots" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
        </header>
        <div class="tasks-page__column-body" role="region" aria-labelledby="tasks-column-done" tabindex="0" data-role="column-body-done" data-status="done"></div>
        <button class="tasks-page__column-add" type="button" data-role="column-add" data-status="done">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          Добавить задачу
        </button>
      </div>
    </div>

    <section class="bd-panel" data-role="calendar-view" aria-label="Календарь задач" hidden></section>

    <div class="tasks-page__menu" role="menu" aria-label="Действия с задачей" data-role="menu" hidden>
      <button class="tasks-page__menu-item" type="button" role="menuitem" data-action="edit">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>
        Редактировать
      </button>
      <button class="tasks-page__menu-item" type="button" role="menuitem" data-action="status">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/></svg>
        Изменить статус
      </button>
      <button class="tasks-page__menu-item" type="button" role="menuitem" data-action="delete">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>
        Удалить
      </button>
      ${STATUS_ORDER.map((status) => `
        <button class="tasks-page__menu-item" type="button" role="menuitem" data-action="set-status" data-status="${status}" hidden>
          ${STATUS_LABELS[status]}
        </button>
      `).join('')}
    </div>

    <dialog class="tasks-page__dialog tasks-page__dialog--form" data-role="form-dialog" aria-labelledby="tasks-form-title">
      <form class="tasks-page__form" data-role="form" novalidate>
        <div class="tasks-page__dialog-header">
          <h2 class="tasks-page__dialog-title" id="tasks-form-title" data-role="form-title">Новая задача</h2>
          <button class="tasks-page__icon-button" type="button" data-role="form-close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="tasks-page__form-body">
          <label class="tasks-page__field">
            <span class="tasks-page__field-label">Название задачи <span class="tasks-page__required" aria-hidden="true">*</span></span>
            <input class="tasks-page__input" type="text" maxlength="200" placeholder="Например, Подготовить презентацию" required aria-describedby="tasks-title-error" data-role="field-title">
            <span class="tasks-page__field-error" id="tasks-title-error" data-role="title-error" hidden>Укажите название задачи.</span>
          </label>

          <label class="tasks-page__field">
            <span class="tasks-page__field-label">Описание</span>
            <textarea class="tasks-page__textarea" rows="3" maxlength="4000" placeholder="Подробное описание задачи..." aria-describedby="tasks-description-error" data-role="field-description"></textarea>
            <span class="tasks-page__field-error" id="tasks-description-error" hidden></span>
          </label>

          <label class="tasks-page__field">
            <span class="tasks-page__field-label">Исполнитель</span>
            <input class="tasks-page__input" type="text" maxlength="120" placeholder="Выберите сотрудника" list="tasks-assignee-options" autocomplete="off" aria-describedby="tasks-assignee-error" data-role="field-assignee">
            <span class="tasks-page__field-error" id="tasks-assignee-error" hidden></span>
            <datalist id="tasks-assignee-options" data-role="assignee-options"></datalist>
          </label>

          <div class="tasks-page__field-row">
            <label class="tasks-page__field tasks-page__field--priority">
              <span class="tasks-page__field-label">Приоритет</span>
              <select class="tasks-page__select" data-role="field-priority">
                <option value="">Не указан</option>
                <option value="low">Низкий</option>
                <option value="medium">Средний</option>
                <option value="high">Высокий</option>
              </select>
            </label>
            <label class="tasks-page__field tasks-page__field--status">
              <span class="tasks-page__field-label">Статус</span>
              <select class="tasks-page__select" required aria-describedby="tasks-status-error" data-role="field-status">
                <option value="todo">К выполнению</option>
                <option value="inProgress">В работе</option>
                <option value="done">Выполнено</option>
              </select>
              <span class="tasks-page__field-error" id="tasks-status-error" hidden></span>
            </label>
            <label class="tasks-page__field tasks-page__field--due-date">
              <span class="tasks-page__field-label">Срок выполнения</span>
              <span class="tasks-page__date-control">
                <input class="tasks-page__input" type="date" aria-describedby="tasks-date-error" data-role="field-due-date" data-empty>
                <span class="tasks-page__date-placeholder" aria-hidden="true">Выберите дату</span>
                <svg class="tasks-page__date-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/></svg>
              </span>
              <span class="tasks-page__field-error" id="tasks-date-error" hidden></span>
            </label>
          </div>
          <label class="tasks-page__field">
            <span class="tasks-page__field-label">Время выполнения</span>
            <input class="tasks-page__input" type="time" aria-describedby="tasks-time-error" data-role="field-due-time">
            <span class="tasks-page__field-error" id="tasks-time-error" hidden></span>
          </label>
        </div>
        <div class="tasks-page__dialog-footer">
          <button class="tasks-page__button" type="button" data-role="form-cancel">Отмена</button>
          <button class="tasks-page__button tasks-page__button--primary" type="submit" data-role="form-submit">Сохранить</button>
        </div>
      </form>
    </dialog>

    <dialog class="tasks-page__dialog tasks-page__dialog--view" data-role="view-dialog" aria-labelledby="tasks-view-title">
      <div class="tasks-page__dialog-header">
        <h2 class="tasks-page__dialog-title" id="tasks-view-title">Просмотр задачи</h2>
        <button class="tasks-page__icon-button" type="button" data-role="view-close" aria-label="Закрыть">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <p class="tasks-page__message" data-role="view-message" role="status" hidden></p>
      <dl class="tasks-page__view-list" data-role="view-details" hidden>
        <div class="tasks-page__view-row tasks-page__view-row--full">
          <dt>Название задачи</dt>
          <dd data-role="view-title"></dd>
        </div>
        <div class="tasks-page__view-row tasks-page__view-row--full tasks-page__view-row--description">
          <dt>Описание</dt>
          <dd data-role="view-description"></dd>
        </div>
        <div class="tasks-page__view-row tasks-page__view-row--full">
          <dt>Исполнитель</dt>
          <dd data-role="view-assignee"></dd>
        </div>
        <div class="tasks-page__view-row">
          <dt>Приоритет</dt>
          <dd data-role="view-priority"></dd>
        </div>
        <div class="tasks-page__view-row">
          <dt>Статус</dt>
          <dd data-role="view-status"></dd>
        </div>
        <div class="tasks-page__view-row tasks-page__view-row--full">
          <dt>Срок выполнения</dt>
          <dd data-role="view-due-date"></dd>
        </div>
      </dl>
      <div class="tasks-page__dialog-footer">
        <button class="tasks-page__button" type="button" data-role="view-close-secondary">Закрыть</button>
        <button class="tasks-page__button" type="button" data-role="view-retry" hidden>Повторить запрос</button>
        <button class="tasks-page__button tasks-page__button--primary" type="button" data-role="view-edit" disabled>Редактировать</button>
      </div>
    </dialog>

    <dialog class="tasks-page__dialog tasks-page__dialog--confirm" role="alertdialog" data-role="confirm-dialog" aria-labelledby="tasks-confirm-title" aria-describedby="tasks-confirm-text">
      <div class="tasks-page__dialog-header">
        <h2 class="tasks-page__dialog-title" id="tasks-confirm-title">Удаление записи</h2>
        <button class="tasks-page__icon-button" type="button" data-role="confirm-close" aria-label="Закрыть">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="tasks-page__confirm-content">
        <span class="tasks-page__confirm-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 9v4m0 3h.01M10.3 4.9 3.2 17a2 2 0 0 0 1.7 3h14.2a2 2 0 0 0 1.7-3L13.7 4.9a2 2 0 0 0-3.4 0z"/></svg></span>
        <div>
          <h3 class="tasks-page__dialog-title">Удалить задачу?</h3>
          <p class="tasks-page__confirm-text" id="tasks-confirm-text" data-role="confirm-text"></p>
        </div>
      </div>
      <p class="bd-error" data-role="delete-error" role="alert" hidden></p>
      <div class="tasks-page__dialog-footer">
        <button class="tasks-page__button" type="button" data-role="confirm-cancel" autofocus>Отмена</button>
        <button class="tasks-page__button tasks-page__button--danger" type="button" data-role="confirm-delete">Удалить</button>
      </div>
    </dialog>

    <div class="tasks-page__save-result" data-role="save-result" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
      <span role="status" data-role="save-message"></span>
      <button class="tasks-page__icon-button" type="button" data-role="save-dismiss" aria-label="Закрыть сообщение">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </div>
  </section>
`;

/**
 * Монтирует экран задач в переданный root.
 * @param {HTMLElement} root — область контента, которой управляет страница.
 * @param {object} options — адаптер API рабочего пространства и обработчики навигации.
 * @returns {() => void} функция очистки: снимает обработчики и очищает root.
 */
export function mountTasksPage(root, { records, onBack, onNotifications } = {}) {
  const taskStore = createTaskStore();
  const month = new Date();
  month.setDate(1);
  const state = {
    query: '',
    filters: {},
    page: 1,
    view: 'table',
    selectedIds: new Set(),
    menuTaskId: null,
    menuTrigger: null,
    draggedCard: null,
    formMode: null,
    formTaskId: null,
    viewTaskId: null,
    confirmTaskId: null,
  };

  root.innerHTML = TEMPLATE;

  const page = root.querySelector('.tasks-page');
  const elements = {
    card: root.querySelector('[data-role="table-view"]'),
    board: root.querySelector('[data-role="board"]'),
    calendar: root.querySelector('[data-role="calendar-view"]'),
    rows: root.querySelector('[data-role="rows"]'),
    tableWrap: root.querySelector('[data-role="table-wrap"]'),
    empty: root.querySelector('[data-role="empty"]'),
    emptyTitle: root.querySelector('[data-role="empty-title"]'),
    emptyText: root.querySelector('[data-role="empty-text"]'),
    emptyAdd: root.querySelector('[data-role="empty-add"]'),
    footer: root.querySelector('[data-role="footer"]'),
    summary: root.querySelector('[data-role="summary"]'),
    pagination: root.querySelector('[data-role="pagination"]'),
    search: root.querySelector('[data-role="search"]'),
    filterToggle: root.querySelector('[data-role="filter-toggle"]'),
    filterPanel: root.querySelector('[data-role="filter-panel"]'),
    selectAll: root.querySelector('[data-role="select-all"]'),
    menu: root.querySelector('[data-role="menu"]'),
    add: root.querySelector('[data-role="add"]'),
    back: root.querySelector('[data-role="back"]'),
    viewTableButton: root.querySelector('[data-role="view-table"]'),
    viewKanbanButton: root.querySelector('[data-role="view-kanban"]'),
    viewCalendarButton: root.querySelector('[data-role="view-calendar"]'),
    columnBody: {
      todo: root.querySelector('[data-role="column-body-todo"]'),
      inProgress: root.querySelector('[data-role="column-body-inProgress"]'),
      done: root.querySelector('[data-role="column-body-done"]'),
    },
    columnCount: {
      todo: root.querySelector('[data-role="count-todo"]'),
      inProgress: root.querySelector('[data-role="count-inProgress"]'),
      done: root.querySelector('[data-role="count-done"]'),
    },
  };

  const dialogs = {
    form: root.querySelector('[data-role="form-dialog"]'),
    view: root.querySelector('[data-role="view-dialog"]'),
    confirm: root.querySelector('[data-role="confirm-dialog"]'),
  };

  const formFields = {
    form: root.querySelector('[data-role="form"]'),
    title: root.querySelector('[data-role="form-title"]'),
    titleInput: root.querySelector('[data-role="field-title"]'),
    assignee: root.querySelector('[data-role="field-assignee"]'),
    assigneeOptions: root.querySelector('[data-role="assignee-options"]'),
    submit: root.querySelector('[data-role="form-submit"]'),
    priority: root.querySelector('[data-role="field-priority"]'),
    status: root.querySelector('[data-role="field-status"]'),
    dueDate: root.querySelector('[data-role="field-due-date"]'),
    dueTime: root.querySelector('[data-role="field-due-time"]'),
    description: root.querySelector('[data-role="field-description"]'),
  };

  const viewFields = {
    title: root.querySelector('[data-role="view-title"]'),
    assignee: root.querySelector('[data-role="view-assignee"]'),
    priority: root.querySelector('[data-role="view-priority"]'),
    dueDate: root.querySelector('[data-role="view-due-date"]'),
    status: root.querySelector('[data-role="view-status"]'),
    description: root.querySelector('[data-role="view-description"]'),
  };

  const viewDetails = root.querySelector('[data-role="view-details"]');
  const viewMessage = root.querySelector('[data-role="view-message"]');
  const viewRetry = root.querySelector('[data-role="view-retry"]');
  const viewEdit = root.querySelector('[data-role="view-edit"]');
  let viewRequest;
  const confirmText = root.querySelector('[data-role="confirm-text"]');
  const pageMessage = root.querySelector('[data-role="page-message"]');
  const retry = root.querySelector('[data-role="retry"]');
  const deleteError = root.querySelector('[data-role="delete-error"]');
  const requests = new AbortController();
  const toolbar = root.querySelector('.tasks-page__toolbar');
  let loaded = false;
  let mutating = false;

  function setMessage(target, text = '') {
    target.textContent = text;
    target.hidden = !text;
  }

  async function load() {
    retry.hidden = true;
    toolbar.hidden = true;
    elements.card.hidden = true;
    elements.add.disabled = true;
    if (!records) {
      setMessage(pageMessage, 'Для работы с задачами запустите BaseDesk с подключением к серверу.');
      return;
    }
    setMessage(pageMessage, 'Загружаем задачи…');
    try {
      const tasks = await records.list(requests.signal);
      if (requests.signal.aborted) return;
      taskStore.replace(tasks.slice().sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')));
      loaded = true;
      elements.add.disabled = false;
      elements.card.hidden = false;
      toolbar.hidden = false;
      setMessage(pageMessage);
      render();
    } catch (error) {
      if (requests.signal.aborted) return;
      setMessage(pageMessage, error.message);
      retry.hidden = false;
    }
  }

  function taskInput(task, changes) {
    return {
      title: task.title, description: task.description ?? null, clientId: task.clientId ?? null,
      status: task.status, dueDate: task.dueDate ?? null, dueAt: task.dueAt ?? null, assignee: task.assignee ?? null,
      priority: task.priority ?? 'medium', ...changes,
    };
  }

  async function mutate(dialog, errorTarget, action) {
    if (mutating || !loaded) return;
    mutating = true;
    const controls = dialog ? [...dialog.querySelectorAll('input, select, textarea, button')].filter(item => !item.disabled) : [];
    controls.forEach(item => { item.disabled = true; });
    setMessage(errorTarget);
    try {
      return await action();
    } catch (error) {
      if (!requests.signal.aborted) setMessage(errorTarget, error.message);
    } finally {
      controls.forEach(item => { item.disabled = false; });
      mutating = false;
    }
  }
  const saveResult = root.querySelector('[data-role="save-result"]');
  const saveMessage = root.querySelector('[data-role="save-message"]');
  const validatedFields = [formFields.titleInput, formFields.description, formFields.assignee, formFields.status, formFields.dueDate, formFields.dueTime];
  const formError = document.createElement('p');
  formError.className = 'bd-error';
  formError.setAttribute('role', 'alert');
  formError.hidden = true;
  formFields.submit.closest('.tasks-page__dialog-footer').before(formError);

  for (const dialog of [dialogs.form, dialogs.confirm]) {
    dialog.addEventListener('cancel', event => { if (mutating) event.preventDefault(); });
  }

  const cleanups = [];

  function listen(target, type, handler) {
    target.addEventListener(type, handler);
    cleanups.push(() => target.removeEventListener(type, handler));
  }

  // Внешние слушатели (будущая оболочка, аналитика) по-прежнему получают события о действиях.
  function emit(name, detail = {}) {
    page.dispatchEvent(new CustomEvent(`tasks-page:${name}`, { bubbles: true, detail }));
  }

  function getFilteredTasks() {
    const tasks = taskStore.list();
    const { query, filters: { status, priority, assignee, dueDate } } = state;
    return tasks.filter((task) =>
      (!status || task.status === status) &&
      (!priority || task.priority === priority) &&
      (!dueDate || deadlineDate(task) === dueDate) &&
      (!assignee || matchesSearchText(task.assignee, assignee)) &&
      (!query || matchesSearchText(task.title, query) || matchesSearchText(task.assignee, query)),
    );
  }

  function hasActiveFilters() {
    return Object.values(state.filters).some(Boolean);
  }

  function render() {
    if (state.draggedCard) {
      clearDrag();
    }
    closeMenu({ restoreFocus: false });
    if (state.view === 'kanban') {
      renderKanban();
    } else if (state.view === 'table') {
      renderTable();
    } else {
      renderCalendar();
    }
  }

  function switchView(view) {
    if (state.view === view) {
      return;
    }
    state.view = view;
    state.page = 1;
    for (const [name, button, panel] of views) {
      const active = name === view;
      panel.hidden = !active;
      button.classList.toggle('tasks-page__view--active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    render();
  }

  function renderTable() {
    const filtered = getFilteredTasks();
    const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    state.page = Math.min(state.page, pageCount);

    const start = (state.page - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);

    elements.rows.replaceChildren(...visible.map(createRow));

    const isEmpty = visible.length === 0;
    elements.tableWrap.hidden = isEmpty;
    elements.footer.hidden = isEmpty;
    elements.empty.hidden = !isEmpty;

    if (isEmpty) {
      renderEmptyState();
      return;
    }

    elements.summary.textContent = `Показано ${start + 1}–${start + visible.length} из ${filtered.length}`;
    renderPagination(pageCount);
    renderSelectAll(visible);
  }

  function renderEmptyState() {
    const isNarrowed = hasActiveFilters() || state.query !== '';
    elements.emptyTitle.textContent = isNarrowed ? 'Ничего не найдено' : 'Задач пока нет';
    elements.emptyText.textContent = isNarrowed
      ? 'Попробуйте изменить запрос поиска или фильтры.'
      : 'Создайте первую задачу, чтобы начать работу.';
    elements.emptyAdd.hidden = isNarrowed;
  }

  function renderSelectAll(visible) {
    const selectedCount = visible.filter((task) => state.selectedIds.has(task.id)).length;
    elements.selectAll.checked = selectedCount > 0 && selectedCount === visible.length;
    elements.selectAll.indeterminate = selectedCount > 0 && selectedCount < visible.length;
  }

  function renderPagination(pageCount) {
    const buttons = [
      createPageButton('«', 'Первая страница', 1, state.page === 1),
      createPageButton('‹', 'Предыдущая страница', state.page - 1, state.page === 1),
    ];
    const firstPage = Math.max(1, Math.min(state.page - 2, pageCount - 4));
    const lastPage = Math.min(firstPage + 4, pageCount);
    for (let number = firstPage; number <= lastPage; number += 1) {
      const button = createPageButton(String(number), `Страница ${number}`, number, false);
      if (number === state.page) {
        button.classList.add('tasks-page__page-button--active');
        button.setAttribute('aria-current', 'page');
      }
      buttons.push(button);
    }
    buttons.push(
      createPageButton('›', 'Следующая страница', state.page + 1, state.page === pageCount),
      createPageButton('»', 'Последняя страница', pageCount, state.page === pageCount),
    );
    elements.pagination.replaceChildren(...buttons);
  }

  function createPageButton(label, ariaLabel, targetPage, disabled) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tasks-page__page-button';
    button.textContent = label;
    button.disabled = disabled;
    button.dataset.page = String(targetPage);
    button.setAttribute('aria-label', ariaLabel);
    return button;
  }

  function createRow(task) {
    const row = document.createElement('tr');
    row.className = 'tasks-page__row';
    row.dataset.taskId = task.id;
    row.classList.toggle('tasks-page__row--selected', state.selectedIds.has(task.id));

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'tasks-page__checkbox';
    checkbox.checked = state.selectedIds.has(task.id);
    checkbox.dataset.role = 'select-row';
    checkbox.setAttribute('aria-label', `Выбрать задачу «${task.title}»`);

    const actions = createMenuTrigger(task);

    row.append(
      createCell(checkbox, 'tasks-page__cell--check'),
      createCell(createTaskTitleButton(task.title), 'tasks-page__cell--title'),
      createCell(task.assignee || '—', 'tasks-page__cell--muted'),
      createCell(createBadge(PRIORITY_LABELS[task.priority], `priority-${task.priority}`), 'tasks-page__cell--muted'),
      createCell(formatDeadline(task), 'tasks-page__cell--muted'),
      createCell(createBadge(STATUS_LABELS[task.status], `status-${task.status}`), 'tasks-page__cell--muted'),
      createCell(actions, 'tasks-page__cell--actions'),
    );
    return row;
  }

  function createTaskTitleButton(title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tasks-page__task-title-button';
    button.textContent = title;
    return button;
  }

  function createCell(content, modifier) {
    const cell = document.createElement('td');
    cell.className = modifier ? `tasks-page__cell ${modifier}` : 'tasks-page__cell';
    if (content instanceof Node) {
      cell.append(content);
    } else {
      cell.textContent = content;
    }
    return cell;
  }

  function createBadge(label, modifier) {
    if (!label) {
      return '—';
    }
    const badge = document.createElement('span');
    badge.className = `tasks-page__badge tasks-page__badge--${modifier}`;
    badge.textContent = label;
    return badge;
  }

  function createMenuTrigger(task) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tasks-page__actions-button';
    button.dataset.role = 'open-menu';
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', `Действия с задачей «${task.title}»`);
    button.append(createDotsIcon());
    return button;
  }

  function createDotsIcon() {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    for (const cx of [6, 12, 18]) {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', String(cx));
      dot.setAttribute('cy', '12');
      dot.setAttribute('r', '1.6');
      icon.append(dot);
    }
    return icon;
  }

  function createLineIcon(pathData) {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    icon.append(path);
    return icon;
  }

  // --- Kanban ---

  function renderKanban() {
    const filtered = getFilteredTasks();
    for (const status of STATUS_ORDER) {
      const tasksForStatus = filtered.filter((task) => task.status === status);
      const body = elements.columnBody[status];
      if (tasksForStatus.length === 0) {
        const placeholder = document.createElement('p');
        placeholder.className = 'tasks-page__column-empty';
        placeholder.textContent = state.query || hasActiveFilters() ? 'Ничего не найдено' : 'Задач пока нет';
        body.replaceChildren(placeholder);
      } else {
        body.replaceChildren(...tasksForStatus.map(createKanbanCard));
      }
      elements.columnCount[status].textContent = String(tasksForStatus.length);
    }
  }

  function createKanbanCard(task) {
    const card = document.createElement('article');
    card.className = 'tasks-page__kanban-card';
    card.draggable = true;
    card.dataset.taskId = task.id;

    const head = document.createElement('div');
    head.className = 'tasks-page__kanban-card-head';
    const title = document.createElement('h3');
    title.className = 'tasks-page__kanban-card-title';
    title.append(createTaskTitleButton(task.title));
    head.append(title, createMenuTrigger(task));

    const meta = document.createElement('div');
    meta.className = 'tasks-page__kanban-card-meta';
    meta.append(
      createMetaItem(createLineIcon('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5'), formatDeadline(task)),
      createMetaItem(createLineIcon('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6'), task.assignee || '—'),
    );

    card.append(head, meta);

    if (PRIORITY_LABELS[task.priority]) {
      card.append(createBadge(PRIORITY_LABELS[task.priority], `priority-${task.priority}`));
    }

    return card;
  }

  function createMetaItem(icon, text) {
    const item = document.createElement('span');
    item.className = 'tasks-page__kanban-meta-item';
    item.append(icon);
    const label = document.createElement('span');
    label.textContent = text;
    item.append(label);
    return item;
  }

  function clearDrag() {
    state.draggedCard?.classList.remove('tasks-page__kanban-card--dragging');
    state.draggedCard = null;
    for (const status of STATUS_ORDER) {
      elements.columnBody[status].classList.remove('tasks-page__column-body--over');
    }
  }

  listen(elements.board, 'dragstart', (event) => {
    const card = event.target.closest('.tasks-page__kanban-card');
    if (!card || !event.dataTransfer) {
      return;
    }
    clearDrag();
    closeMenu({ restoreFocus: false });
    state.draggedCard = card;
    card.classList.add('tasks-page__kanban-card--dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.taskId);
  });

  listen(elements.board, 'dragend', clearDrag);

  for (const status of STATUS_ORDER) {
    const body = elements.columnBody[status];
    const column = body.parentElement;
    listen(column, 'dragover', (event) => {
      if (!state.draggedCard || !event.dataTransfer) {
        return;
      }
      event.preventDefault();
      const canMove = state.draggedCard.closest('.tasks-page__column').dataset.status !== status;
      event.dataTransfer.dropEffect = canMove ? 'move' : 'none';
      body.classList.toggle('tasks-page__column-body--over', canMove);
    });
    listen(column, 'dragleave', (event) => {
      if (!column.contains(event.relatedTarget)) {
        body.classList.remove('tasks-page__column-body--over');
      }
    });
    listen(column, 'drop', (event) => {
      const taskId = state.draggedCard?.dataset.taskId;
      if (!taskId || !event.dataTransfer) {
        return;
      }
      event.preventDefault();
      clearDrag();
      if (event.dataTransfer.getData('text/plain') === taskId) {
        changeTaskStatus(taskId, status);
      }
    });
  }

  function changeTaskStatus(taskId, status) {
    const task = taskStore.find(taskId);
    if (!task || task.status === status) return;
    mutate(null, pageMessage, async () => {
      setMessage(pageMessage, 'Сохраняем статус…');
      const saved = await records.updateStatus(taskId, status, requests.signal);
      if (requests.signal.aborted) return;
      taskStore.accept(saved);
      setMessage(pageMessage);
      emit('status-change', { taskId, status });
      render();
    });
  }

  listen(elements.board, 'click', (event) => {
    const addButton = event.target.closest('[data-role="column-add"]');
    if (addButton) {
      openFormDialog('add');
      formFields.status.value = addButton.dataset.status;
      return;
    }
  });

  const views = [
    ['table', elements.viewTableButton, elements.card],
    ['kanban', elements.viewKanbanButton, elements.board],
    ['calendar', elements.viewCalendarButton, elements.calendar],
  ];
  for (const [name, button] of views) {
    listen(button, 'click', () => switchView(name));
  }

  function renderCalendar() {
    const year = month.getFullYear();
    const index = month.getMonth();
    const count = new Date(year, index + 1, 0).getDate();
    const offset = (month.getDay() + 6) % 7;
    const tasks = getFilteredTasks();
    const today = new Date().toDateString();
    const cells = Array.from({ length: Math.ceil((count + offset) / 7) * 7 }, (_, position) => {
      const day = position - offset + 1;
      if (day < 1 || day > count) return '<div class="bd-calendar__cell bd-muted" aria-hidden="true">' + new Date(year,index,day).getDate() + '</div>';
      const date = year + '-' + String(index + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const entries = tasks.filter(task => deadlineDate(task) === date).map(task =>
        '<button type="button" class="bd-button calendar-task" data-status="' + esc(task.status) + '" title="' + esc(task.title) + '" data-calendar-task="' + esc(task.id) + '">' + esc(task.title) + '</button>');
      const current = new Date(year, index, day).toDateString() === today ? ' aria-current="date"' : '';
      return '<div class="bd-calendar__cell"><time datetime="' + date + '"' + current + '>' + day + '</time>' + entries.join('') + '</div>';
    });
    const label = month.toLocaleString('ru-RU',{month:'long'});
    elements.calendar.innerHTML = '<div class="bd-toolbar calendar-nav"><button class="bd-button" data-month="-1" aria-label="Предыдущий месяц">‹</button>' +
      '<button class="bd-button" data-month="1" aria-label="Следующий месяц">›</button><button class="bd-button" data-today>Сегодня</button>' +
      '<label class="calendar-month"><span>' + label[0].toUpperCase() + label.slice(1) + ' ' + year + '</span>' + icon('chevronDown') + '<input type="month" aria-label="Выбрать месяц" value="' + year + '-' + String(index+1).padStart(2,'0') + '"></label></div>' +
      '<div class="bd-calendar">' + ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(day => '<span>' + day + '</span>').join('') + cells.join('') + '</div>';
  }

  listen(elements.calendar, 'click', event => {
    if (event.target.closest('[data-today]')) {
      const now = new Date();
      month.setFullYear(now.getFullYear(), now.getMonth(), 1);
      renderCalendar();
      elements.calendar.querySelector('[data-today]').focus();
      return;
    }
    const monthButton = event.target.closest('[data-month]');
    if (monthButton) {
      month.setMonth(month.getMonth() + Number(monthButton.dataset.month));
      renderCalendar();
      elements.calendar.querySelector('[data-month="' + monthButton.dataset.month + '"]').focus();
    }
    const taskButton = event.target.closest('[data-calendar-task]');
    if (taskButton) openViewDialog(taskButton.dataset.calendarTask);
  });
  listen(elements.calendar, 'change', event => {
    if (event.target.type !== 'month' || !event.target.value) return;
    const [year, index] = event.target.value.split('-').map(Number);
    month.setFullYear(year, index - 1, 1);
    renderCalendar();
    elements.calendar.querySelector('input[type="month"]').focus();
  });

  // --- Меню действий (общее для таблицы и Kanban) ---

  function openMenu(trigger, taskId) {
    closeMenu({ restoreFocus: false });
    state.menuTaskId = taskId;
    state.menuTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    showMenuActions();
    elements.menu.hidden = false;
    const pageRect = page.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const gap = 4;
    const opensAbove = triggerRect.bottom + gap + elements.menu.offsetHeight > document.documentElement.clientHeight
      && triggerRect.top >= elements.menu.offsetHeight + gap;
    const top = opensAbove ? triggerRect.top - elements.menu.offsetHeight - gap : triggerRect.bottom + gap;
    const right = Math.min(triggerRect.right + 36, document.documentElement.clientWidth - 8);
    elements.menu.style.top = `${top - pageRect.top}px`;
    elements.menu.style.right = `${pageRect.right - right}px`;

    getMenuItems()[0].focus();
  }

  function closeMenu({ restoreFocus = true } = {}) {
    if (elements.menu.hidden) {
      return;
    }
    elements.menu.hidden = true;
    const trigger = state.menuTrigger;
    state.menuTaskId = null;
    state.menuTrigger = null;
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && trigger.isConnected) {
        trigger.focus();
      }
    }
  }

  function getMenuItems() {
    return [...elements.menu.querySelectorAll('[role="menuitem"]:not([hidden])')];
  }

  function showMenuActions(task) {
    elements.menu.setAttribute('aria-label', task ? 'Изменить статус' : 'Действия с задачей');
    for (const item of elements.menu.querySelectorAll('[data-action]')) {
      item.hidden = item.dataset.action === 'set-status' ? !task || item.dataset.status === task.status : Boolean(task);
    }
  }

  function runMenuAction(action, taskId, status) {
    const task = taskStore.find(taskId);
    if (!task) {
      return;
    }
    if (action === 'status') {
      showMenuActions(task);
      getMenuItems()[0].focus();
      return;
    }

    closeMenu();
    if (action === 'edit') {
      editTask(taskId);
    } else if (action === 'delete') {
      openConfirmDialog(taskId);
    } else if (action === 'set-status') {
      changeTaskStatus(taskId, status);
      restoreFocusIfLost();
    }
  }

  listen(page, 'click', (event) => {
    const trigger = event.target.closest('[data-role="open-menu"]');
    const host = event.target.closest('[data-task-id]');
    if (!host) {
      return;
    }
    const { taskId } = host.dataset;
    if (!trigger) {
      if (!event.target.closest('input')) {
        closeMenu({ restoreFocus: false });
        host.querySelector('.tasks-page__task-title-button').focus();
        openViewDialog(taskId);
      }
      return;
    }
    if (state.menuTaskId === taskId) {
      closeMenu();
    } else {
      openMenu(trigger, taskId);
    }
  });

  listen(elements.menu, 'click', (event) => {
    const item = event.target.closest('[data-action]');
    if (item) {
      runMenuAction(item.dataset.action, state.menuTaskId, item.dataset.status);
    }
  });

  listen(elements.menu, 'keydown', (event) => {
    const items = getMenuItems();
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length].focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1].focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (document.activeElement?.dataset.action === 'set-status') {
        showMenuActions();
        elements.menu.querySelector('[data-action="status"]').focus();
      } else {
        closeMenu();
      }
    } else if (event.key === 'Tab') {
      closeMenu({ restoreFocus: false });
    }
  });

  listen(document, 'pointerdown', (event) => {
    if (elements.menu.hidden) {
      return;
    }
    if (!elements.menu.contains(event.target) && !state.menuTrigger?.contains(event.target)) {
      closeMenu({ restoreFocus: false });
    }
  });

  listen(window, 'resize', () => closeMenu({ restoreFocus: false }));
  listen(elements.tableWrap, 'scroll', () => closeMenu({ restoreFocus: false }));
  for (const body of Object.values(elements.columnBody)) {
    listen(body, 'scroll', () => closeMenu({ restoreFocus: false }));
  }

  // --- Таблица: выбор строк, поиск, пагинация ---

  function getVisibleTasks() {
    const start = (state.page - 1) * PAGE_SIZE;
    return getFilteredTasks().slice(start, start + PAGE_SIZE);
  }

  listen(elements.rows, 'change', (event) => {
    if (event.target.dataset.role !== 'select-row') {
      return;
    }
    const { taskId } = event.target.closest('tr').dataset;
    if (event.target.checked) {
      state.selectedIds.add(taskId);
    } else {
      state.selectedIds.delete(taskId);
    }
    event.target.closest('tr').classList.toggle('tasks-page__row--selected', event.target.checked);
    renderSelectAll(getVisibleTasks());
  });

  listen(elements.selectAll, 'change', () => {
    for (const task of getVisibleTasks()) {
      if (elements.selectAll.checked) {
        state.selectedIds.add(task.id);
      } else {
        state.selectedIds.delete(task.id);
      }
    }
    render();
  });

  listen(elements.pagination, 'click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button || button.disabled) {
      return;
    }
    state.page = Number(button.dataset.page);
    render();
  });

  listen(elements.search, 'input', () => {
    state.query = normalizeSearchText(elements.search.value);
    state.page = 1;
    render();
  });

  listen(elements.filterToggle, 'click', () => {
    elements.filterPanel.hidden = !elements.filterPanel.hidden;
    elements.filterToggle.setAttribute('aria-expanded', String(!elements.filterPanel.hidden));
  });

  listen(elements.filterPanel, 'submit', (event) => event.preventDefault());
  listen(elements.filterPanel, 'input', () => {
    const filters = Object.fromEntries(new FormData(elements.filterPanel));
    filters.assignee = normalizeSearchText(filters.assignee);
    state.filters = filters;
    state.page = 1;
    render();
  });
  listen(elements.filterPanel, 'reset', () => {
    state.filters = {};
    state.page = 1;
    render();
  });

  listen(elements.add, 'click', () => openFormDialog('add'));
  listen(elements.emptyAdd, 'click', () => openFormDialog('add'));
  const notifications = root.querySelector('[data-role="notifications"]');
  if (onNotifications) {
    notifications.disabled = false;
    listen(notifications, 'click', () => onNotifications(notifications));
  }
  listen(elements.back, 'click', () => {
    emit('back');
    onBack?.();
  });

  // --- Модальная форма добавления / редактирования ---

  async function editTask(taskId) {
    const task = await mutate(null, pageMessage, async () => {
      setMessage(pageMessage, 'Загружаем задачу…');
      const result = await loadTaskDetails(taskId, requests.signal);
      setMessage(pageMessage);
      return result;
    });
    if (task && !requests.signal.aborted) openFormDialog('edit', task.id);
  }

  function openFormDialog(mode, taskId = null) {
    if (!loaded || mutating) return;
    const task = taskId ? taskStore.find(taskId) : null;
    const isCreating = mode === 'add';
    state.formMode = mode;
    state.formTaskId = taskId;

    dialogs.form.classList.toggle('tasks-page__dialog--edit', !isCreating);
    formFields.title.textContent = isCreating ? 'Новая задача' : 'Редактировать задачу';
    saveResult.hidden = true;
    saveMessage.textContent = '';
    setMessage(formError);
    formFields.titleInput.value = task?.title ?? '';
    formFields.assignee.value = task?.assignee ?? '';
    formFields.priority.value = task?.priority ?? 'medium';
    formFields.status.value = task?.status ?? 'todo';
    formFields.dueDate.value = task ? deadlineDate(task) ?? '' : '';
    formFields.dueTime.value = task?.dueAt ? localTime(task.dueAt) : '';
    updateDatePlaceholder();
    formFields.description.value = task?.description ?? '';
    for (const field of validatedFields) {
      setFieldError(field, '');
    }

    const assignees = new Set(taskStore.list().map((item) => item.assignee).filter(Boolean));
    formFields.assigneeOptions.replaceChildren(...Array.from(assignees, (name) => new Option(name, name)));

    dialogs.form.showModal();
    formFields.titleInput.focus();
  }

  function setFieldError(field, message) {
    const error = root.querySelector(`#${field.getAttribute('aria-describedby')}`);
    error.textContent = message;
    error.hidden = !message;
    field.setAttribute('aria-invalid', String(Boolean(message)));
  }

  function updateDatePlaceholder() {
    const { dueDate } = formFields;
    dueDate.toggleAttribute('data-empty', !dueDate.value && !dueDate.validity.badInput);
  }

  listen(formFields.dueDate, 'input', updateDatePlaceholder);

  function getFieldError(field) {
    if (field === formFields.titleInput && !field.value.trim()) {
      return 'Укажите название задачи.';
    }
    if (field.validity.valueMissing) {
      return 'Выберите статус задачи.';
    }
    if (field.maxLength >= 0 && field.value.trim().length > field.maxLength) {
      return `Не более ${field.maxLength} символов.`;
    }
    if (!field.validity.valid) {
      return field === formFields.dueTime ? 'Укажите корректное время.' : 'Укажите корректную дату.';
    }
    return '';
  }

  function setSaving(saving) {
    formFields.submit.disabled = saving;
    formFields.submit.classList.toggle('tasks-page__button--saving', saving);
    formFields.submit.textContent = saving ? 'Сохранение…'
      : state.formMode === 'add' ? 'Создать задачу' : 'Сохранить изменения';
  }

  for (const field of validatedFields) {
    listen(field, 'input', () => {
      if (field.getAttribute('aria-invalid') === 'true') {
        setFieldError(field, getFieldError(field));
      }
    });
  }

  listen(formFields.form, 'submit', async (event) => {
    event.preventDefault();
    if (!dialogs.form.open || mutating) {
      return;
    }
    let firstInvalidField;
    for (const field of validatedFields) {
      const error = getFieldError(field);
      setFieldError(field, error);
      if (error) {
        firstInvalidField ??= field;
      }
    }
    if (firstInvalidField) {
      firstInvalidField.focus();
      return;
    }

    const { formMode, formTaskId } = state;
    const existing = taskStore.find(formTaskId);
    const date = formFields.dueDate.value;
    const time = formFields.dueTime.value;
    const preservedDate = date && !time && !existing?.dueAt && date === existing?.dueDate;
    if (date && !time && !preservedDate) {
      setFieldError(formFields.dueTime, 'Укажите время выполнения.');
      formFields.dueTime.focus();
      return;
    }
    if (time && !date) {
      setFieldError(formFields.dueDate, 'Укажите дату выполнения.');
      formFields.dueDate.focus();
      return;
    }
    let dueAt = null;
    if (date && time) {
      const deadline = new Date(date + 'T' + time);
      if (!Number.isFinite(deadline.getTime()) || localDate(deadline) !== date || localTime(deadline) !== time) {
        setFieldError(formFields.dueTime, 'Выберите время, которое существует в текущем часовом поясе.');
        formFields.dueTime.focus();
        return;
      }
      dueAt = existing?.dueAt && deadlineDate(existing) === date && localTime(existing.dueAt) === time
        ? existing.dueAt : deadline.toISOString();
    }

    const payload = {
      title: formFields.titleInput.value.trim(),
      assignee: formFields.assignee.value.trim() || null,
      priority: formFields.priority.value || 'medium',
      status: formFields.status.value,
      dueDate: date || null,
      dueAt,
      description: formFields.description.value.trim() || null,
    };

    await mutate(dialogs.form, formError, async () => {
      setSaving(true);
      try {
        const task = formMode === 'edit'
          ? await records.update(formTaskId, taskInput(existing, payload), requests.signal)
          : await records.create(payload, requests.signal);
        if (requests.signal.aborted) return;
        taskStore.accept(task);
        dialogs.form.close();
        emit(formMode, { taskId: task.id });
        render();
        restoreFocusIfLost();
        saveResult.hidden = false;
        saveMessage.textContent = 'Данные успешно сохранены';
      } finally {
        setSaving(false);
      }
    });
  });

  listen(root.querySelector('[data-role="save-dismiss"]'), 'click', () => {
    saveResult.hidden = true;
    saveMessage.textContent = '';
    restoreFocusIfLost();
  });

  listen(root.querySelector('[data-role="form-close"]'), 'click', () => dialogs.form.close());
  listen(root.querySelector('[data-role="form-cancel"]'), 'click', () => dialogs.form.close());
  listen(dialogs.form, 'close', () => {
    if (!dialogs.form.open) {
      state.formMode = null;
      state.formTaskId = null;
    }
  });

  // --- Модальный просмотр задачи ---

  async function loadTaskDetails(taskId, signal) {
    try {
      const task = await records.get(taskId, signal);
      signal.throwIfAborted();
      taskStore.accept(task);
      return task;
    } catch (error) {
      if (!signal.aborted && error.status === 404) {
        taskStore.remove(taskId);
        state.selectedIds.delete(taskId);
        render();
      }
      throw error;
    }
  }

  async function openViewDialog(taskId) {
    if (!loaded || mutating) return;
    viewRequest?.abort();
    viewRequest = new AbortController();
    const signal = AbortSignal.any([requests.signal, viewRequest.signal]);
    state.viewTaskId = taskId;
    viewDetails.hidden = true;
    viewEdit.disabled = true;
    viewRetry.hidden = true;
    setMessage(viewMessage, 'Загружаем задачу…');
    if (!dialogs.view.open) dialogs.view.showModal();
    try {
      const task = await loadTaskDetails(taskId, signal);
      if (signal.aborted || !dialogs.view.open) return;
      viewFields.title.textContent = task.title;
      viewFields.assignee.textContent = task.assignee || '—';
      viewFields.priority.replaceChildren(createBadge(PRIORITY_LABELS[task.priority], `priority-${task.priority}`));
      viewFields.dueDate.textContent = formatDeadline(task);
      viewFields.status.replaceChildren(createBadge(STATUS_LABELS[task.status], `status-${task.status}`));
      viewFields.description.textContent = task.description || '—';
      viewDetails.hidden = false;
      viewEdit.disabled = false;
      setMessage(viewMessage);
    } catch (error) {
      if (signal.aborted || !dialogs.view.open) return;
      setMessage(viewMessage, error.message);
      viewRetry.hidden = error.status === 404;
    }
  }

  listen(root.querySelector('[data-role="view-close"]'), 'click', () => dialogs.view.close());
  listen(root.querySelector('[data-role="view-close-secondary"]'), 'click', () => dialogs.view.close());
  listen(viewRetry, 'click', () => openViewDialog(state.viewTaskId));
  listen(viewEdit, 'click', () => {
    const taskId = state.viewTaskId;
    dialogs.view.close();
    openFormDialog('edit', taskId);
  });
  listen(dialogs.view, 'close', () => {
    if (!dialogs.view.open) {
      viewRequest?.abort();
      state.viewTaskId = null;
      render();
      restoreFocusIfLost();
    }
  });

  // --- Подтверждение удаления ---

  function openConfirmDialog(taskId) {
    if (mutating) return;
    setMessage(deleteError);
    const task = taskStore.find(taskId);
    if (!task) {
      return;
    }
    state.confirmTaskId = taskId;
    confirmText.textContent = `Вы уверены, что хотите удалить задачу «${task.title}»? Это действие нельзя отменить.`;
    dialogs.confirm.showModal();
  }

  listen(root.querySelector('[data-role="confirm-close"]'), 'click', () => dialogs.confirm.close());
  listen(root.querySelector('[data-role="confirm-cancel"]'), 'click', () => dialogs.confirm.close());
  listen(root.querySelector('[data-role="confirm-delete"]'), 'click', () => {
    if (!dialogs.confirm.open) {
      return;
    }
    const taskId = state.confirmTaskId;
    mutate(dialogs.confirm, deleteError, async () => {
      await records.delete(taskId, requests.signal);
      if (requests.signal.aborted) return;
      taskStore.remove(taskId);
      dialogs.confirm.close();
      state.selectedIds.delete(taskId);
      emit('delete', { taskId });
      render();
      restoreFocusIfLost();
    });
  });
  listen(dialogs.confirm, 'close', () => {
    if (!dialogs.confirm.open) {
      state.confirmTaskId = null;
    }
  });

  // При закрытии модалки после удаления/сохранения браузер пытается вернуть фокус на уже
  // удалённый или перерисованный элемент; подстраховываемся поиском, чтобы фокус не терялся.
  function restoreFocusIfLost() {
    if (document.activeElement === document.body || !page.contains(document.activeElement)) {
      elements.search.focus();
    }
  }

  listen(retry, 'click', load);
  load();

  return function unmountTasksPage() {
    requests.abort();
    cleanups.forEach((cleanup) => cleanup());
    cleanups.length = 0;
    root.replaceChildren();
  };
}
