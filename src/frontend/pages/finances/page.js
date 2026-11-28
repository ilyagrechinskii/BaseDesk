import { escapeHtml as esc } from '../../components/ui.js';
import { FINANCE_CATEGORIES, TYPE_LABELS } from './mock-data.js';
import {
  PAGE_SIZE,
  availableMonths,
  categoryTotals,
  displayDate,
  filterOperations,
  money,
  monthKey,
  monthLabel,
  paginate,
  signedMoney,
  summarize,
} from './finance-model.js';

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.9 5.4L19 10.3l-5.1 1.9L12 17.6l-1.9-5.4L5 10.3l5.1-1.9L12 3Zm7 13 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 11h18"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10m4 0h2M4 17h2m4 0h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>',
  dots: '<svg viewBox="0 0 24 24" aria-hidden="true" class="fin-dots"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>',
  arrowUp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  arrowDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M9 17h8V9"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4m0 4h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l2 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6l2-8Z"/></svg>',
};

const DEFAULT_MONTH = '2026-10';

const TEMPLATE = `
<section class="fin-page">
  <header class="fin-head">
    <button class="fin-icon-btn" type="button" data-back aria-label="На главную">${ICON.back}</button>
    <div class="fin-head__text">
      <h1>Финансы</h1>
      <p class="bd-muted">Учёт доходов и расходов вашей организации.</p>
    </div>
    <div class="fin-head__actions">
      <button class="fin-btn" type="button" data-add>${ICON.plus}<span>Добавить</span></button>
      <button class="fin-btn fin-btn--ai" type="button" data-ai>${ICON.sparkles}<span>ИИ</span></button>
      <button class="fin-btn fin-btn--icon" type="button" data-bell aria-label="Уведомления">${ICON.bell}</button>
    </div>
  </header>

  <div class="fin-metrics" data-metrics></div>

  <div class="fin-toolbar bd-panel">
    <label class="fin-month">
      ${ICON.calendar}
      <select class="fin-month__control" data-month aria-label="Период"></select>
    </label>
    <label class="fin-search">
      ${ICON.search}
      <input type="search" data-search placeholder="Поиск операций…" aria-label="Поиск операций" autocomplete="off">
    </label>
    <button class="fin-btn fin-filter" type="button" data-filters aria-expanded="false" aria-controls="fin-filter-panel">
      ${ICON.filter}<span>Фильтры</span><b class="fin-filter__badge" data-filter-count hidden></b>
    </button>
  </div>

  <div class="fin-filters bd-panel" id="fin-filter-panel" data-filter-panel hidden>
    <label class="fin-filters__field">Тип
      <select class="fin-input" data-type>
        <option value="">Все операции</option>
        <option value="income">Доходы</option>
        <option value="expense">Расходы</option>
      </select>
    </label>
    <label class="fin-filters__field">Категория
      <select class="fin-input" data-category>
        <option value="">Все категории</option>
        ${FINANCE_CATEGORIES.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('')}
      </select>
    </label>
    <button class="fin-btn fin-btn--ghost" type="button" data-reset-filters>Сбросить фильтры</button>
  </div>

  <section class="fin-card bd-panel">
    <div class="fin-table-wrap" data-table-wrap>
      <table class="fin-table">
        <thead>
          <tr>
            <th class="fin-check"><input type="checkbox" data-check-all aria-label="Выбрать все операции на странице"></th>
            <th scope="col">Дата</th>
            <th scope="col">Название</th>
            <th scope="col">Категория</th>
            <th scope="col">Тип</th>
            <th scope="col" class="fin-amount-col">Сумма</th>
            <th scope="col" class="fin-actions-col" aria-label="Действия">Действия</th>
          </tr>
        </thead>
        <tbody data-body></tbody>
      </table>
    </div>

    <div class="fin-empty" data-empty hidden>
      <span class="fin-empty__icon">${ICON.inbox}</span>
      <h2 data-empty-title>Операций пока нет</h2>
      <p class="bd-muted" data-empty-text>Добавьте первую операцию, чтобы она появилась в списке.</p>
      <button class="fin-btn fin-btn--primary" type="button" data-empty-action>${ICON.plus}<span>Добавить операцию</span></button>
    </div>

    <footer class="fin-foot" data-foot></footer>
  </section>

  <div class="fin-menu bd-panel" data-menu role="menu" hidden>
    <button class="fin-menu__item" role="menuitem" type="button" data-action="edit">${ICON.edit}Редактировать</button>
    <button class="fin-menu__item fin-menu__item--danger" role="menuitem" type="button" data-action="delete">${ICON.trash}Удалить</button>
  </div>

  <div class="fin-toast" data-toast role="status" aria-live="polite"></div>
</section>`;

export function mountFinances(root, { records, onBack } = {}) {
  root.innerHTML = TEMPLATE;
  const page = root.firstElementChild;
  const find = role => page.querySelector(`[data-${role}]`);
  const controller = new AbortController();
  const listen = (target, event, handler, options) => {
    target.addEventListener(event, handler, { ...options, signal: controller.signal });
  };

  let operations = records ? records.list() : [];
  if (!Array.isArray(operations)) operations = [];

  const months = availableMonths(operations);
  let month = months.includes(DEFAULT_MONTH) ? DEFAULT_MONTH : (months[0] ?? '');
  let query = '';
  let type = '';
  let category = '';
  let pageNumber = 1;
  let activeMenuButton = null;
  let activeItem = null;
  let toastTimer;

  const body = find('body');
  const tableWrap = find('table-wrap');
  const empty = find('empty');
  const foot = find('foot');
  const metrics = find('metrics');
  const monthSelect = find('month');
  const menu = find('menu');
  const toast = find('toast');

  function refreshMonthOptions() {
    const keys = availableMonths(operations);
    if (month && !keys.includes(month)) keys.push(month);
    keys.sort().reverse();
    monthSelect.innerHTML = [
      `<option value="">Все месяцы</option>`,
      ...keys.map(key => `<option value="${esc(key)}">${esc(monthLabel(key))}</option>`),
    ].join('');
    monthSelect.value = month;
  }

  refreshMonthOptions();

  function periodOperations() {
    return operations.filter(item => !month || monthKey(item.date) === month);
  }

  function visibleOperations() {
    return filterOperations(operations, { query, type, category, month });
  }

  function renderMetrics() {
    const { income, expense, profit } = summarize(periodOperations());
    const cards = [
      { key: 'income', label: 'Доходы', value: income, icon: ICON.arrowUp, tone: 'income' },
      { key: 'expense', label: 'Расходы', value: expense, icon: ICON.arrowDown, tone: 'expense' },
      { key: 'profit', label: 'Прибыль', value: profit, icon: ICON.chart, tone: profit < 0 ? 'expense' : 'income' },
    ];
    metrics.innerHTML = cards.map(card => `
      <article class="fin-metric fin-metric--${card.tone}">
        <span class="fin-metric__icon">${card.icon}</span>
        <div>
          <p class="fin-metric__label">${card.label}</p>
          <p class="fin-metric__value">${esc(money(card.value))}</p>
        </div>
      </article>`).join('');
  }

  function renderFilters() {
    const count = [type, category].filter(Boolean).length;
    const badge = find('filter-count');
    badge.hidden = count === 0;
    badge.textContent = String(count);
    find('filters').classList.toggle('fin-filter--active', count > 0);
  }

  function renderRows() {
    const matches = visibleOperations();
    const view = paginate(matches, pageNumber, PAGE_SIZE);
    pageNumber = view.page;
    const hasRows = view.items.length > 0;

    tableWrap.hidden = !hasRows;
    empty.hidden = hasRows;
    foot.hidden = !hasRows;

    if (!hasRows) {
      const hasAny = operations.length > 0;
      find('empty-title').textContent = hasAny ? 'Ничего не найдено' : 'Операций пока нет';
      find('empty-text').textContent = hasAny
        ? 'Измените запрос или сбросьте фильтры, чтобы увидеть операции.'
        : 'Добавьте первую операцию, чтобы она появилась в списке.';
      const action = page.querySelector('[data-empty-action]');
      action.innerHTML = hasAny ? `${ICON.filter}<span>Сбросить фильтры</span>` : `${ICON.plus}<span>Добавить операцию</span>`;
      action.dataset.emptyMode = hasAny ? 'reset' : 'add';
      return;
    }

    body.innerHTML = view.items.map(item => `
      <tr data-id="${esc(item.id)}" tabindex="0">
        <td class="fin-check"><input type="checkbox" aria-label="Выбрать операцию «${esc(item.title)}»"></td>
        <td class="fin-date">${esc(displayDate(item.date))}</td>
        <td class="fin-name">${esc(item.title)}</td>
        <td class="fin-category">${esc(item.category || '—')}</td>
        <td><span class="fin-pill fin-pill--${item.type}">${esc(TYPE_LABELS[item.type] ?? item.type)}</span></td>
        <td class="fin-sum fin-sum--${item.type}">${esc(signedMoney(item.type, item.amount))}</td>
        <td class="fin-actions-col">
          <button class="fin-icon-btn fin-icon-btn--dots" type="button" aria-haspopup="menu" aria-expanded="false"
            aria-label="Действия с операцией «${esc(item.title)}»" data-row-menu="${esc(item.id)}">${ICON.dots}</button>
        </td>
      </tr>`).join('');

    const all = page.querySelector('[data-check-all]');
    if (all) all.checked = false;

    foot.innerHTML = `
      <span class="fin-foot__info">Показано ${view.from}–${view.to} из ${view.total}</span>
      ${renderPager(view)}`;
  }

  function renderPager(view) {
    const pages = [];
    if (view.pages <= 7) {
      for (let index = 1; index <= view.pages; index += 1) pages.push(index);
    } else {
      pages.push(1);
      if (view.page > 3) pages.push('…');
      for (let index = Math.max(2, view.page - 1); index <= Math.min(view.pages - 1, view.page + 1); index += 1) pages.push(index);
      if (view.page < view.pages - 2) pages.push('…');
      pages.push(view.pages);
    }

    return `<div class="fin-pager">
      <button class="fin-icon-btn" type="button" data-page="1" aria-label="Первая страница" ${view.page === 1 ? 'disabled' : ''}>«</button>
      <button class="fin-icon-btn" type="button" data-page="${view.page - 1}" aria-label="Предыдущая страница" ${view.page === 1 ? 'disabled' : ''}>‹</button>
      ${pages.map(value => value === '…'
        ? '<span class="fin-pager__gap">…</span>'
        : `<button class="fin-page-btn ${value === view.page ? 'fin-page-btn--current' : ''}" type="button" data-page="${value}"
             ${value === view.page ? 'aria-current="page"' : ''}>${value}</button>`).join('')}
      <button class="fin-icon-btn" type="button" data-page="${view.page + 1}" aria-label="Следующая страница" ${view.page === view.pages ? 'disabled' : ''}>›</button>
      <button class="fin-icon-btn" type="button" data-page="${view.pages}" aria-label="Последняя страница" ${view.page === view.pages ? 'disabled' : ''}>»</button>
    </div>`;
  }

  function renderAll() {
    closeMenu(false);
    refreshMonthOptions();
    renderFilters();
    renderMetrics();
    renderRows();
  }

  function say(text) {
    toast.textContent = text;
    toast.classList.add('fin-toast--show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('fin-toast--show'), 2600);
  }

  // --- Контекстное меню ---
  function openMenu(button, item) {
    activeMenuButton = button;
    activeItem = item;
    button.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    const rect = button.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    let top = rect.bottom + 4;
    if (top + height > window.innerHeight - 8) top = rect.top - height - 4;
    menu.style.top = `${Math.max(8, top)}px`;
    menu.style.left = `${Math.max(8, rect.right - width)}px`;
    menu.querySelector('[role="menuitem"]').focus();
  }

  function closeMenu(returnFocus) {
    if (!activeMenuButton) return;
    menu.hidden = true;
    activeMenuButton.setAttribute('aria-expanded', 'false');
    if (returnFocus) activeMenuButton.focus();
    activeMenuButton = null;
    activeItem = null;
  }

  // --- Диалоги ---
  function createDialog({ title, content, footer, className = '' }) {
    const dialog = document.createElement('dialog');
    dialog.className = `fin-dialog ${className}`.trim();
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `
      <form class="fin-dialog__form" novalidate>
        <header class="fin-dialog__head">
          <h2>${esc(title)}</h2>
          <button class="fin-icon-btn" type="button" data-close aria-label="Закрыть окно">${ICON.close}</button>
        </header>
        <div class="fin-dialog__body">${content}</div>
        <footer class="fin-dialog__foot">${footer}</footer>
      </form>`;
    page.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.querySelectorAll('[data-close]').forEach(button => {
      button.addEventListener('click', () => dialog.close());
    });
    dialog.showModal();
    return dialog;
  }

  function fieldError(dialog, name, message) {
    const input = dialog.querySelector(`[name="${name}"]`);
    const label = input?.closest('.fin-field');
    const error = label?.querySelector(`[data-error-for="${name}"]`);
    if (!input || !error) return;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message;
    error.hidden = !message;
  }

  function clearErrors(dialog) {
    dialog.querySelectorAll('.fin-field__error').forEach(error => { error.hidden = true; });
    dialog.querySelectorAll('[aria-invalid="true"]').forEach(input => input.setAttribute('aria-invalid', 'false'));
  }

  function openForm(item = null) {
    const editing = Boolean(item);
    const value = item ?? { type: 'income', title: '', amount: '', category: '', date: '', notes: '' };
    const dialog = createDialog({
      title: editing ? 'Редактирование операции' : 'Новая операция',
      content: `
        <div class="fin-field">
          <span class="fin-field__label">Тип операции <b>*</b></span>
          <div class="fin-segment" role="radiogroup" aria-label="Тип операции">
            <label class="fin-segment__item fin-segment__item--income">
              <input type="radio" name="type" value="income" ${value.type === 'income' ? 'checked' : ''}>
              <span>${ICON.arrowUp}Доход</span>
            </label>
            <label class="fin-segment__item fin-segment__item--expense">
              <input type="radio" name="type" value="expense" ${value.type === 'expense' ? 'checked' : ''}>
              <span>${ICON.arrowDown}Расход</span>
            </label>
          </div>
        </div>

        <label class="fin-field">
          <span class="fin-field__label">Название операции <b>*</b></span>
          <input class="fin-input" name="title" maxlength="160" value="${esc(value.title)}" placeholder="Например, оплата заказа №1024" autocomplete="off">
          <span class="fin-field__error" data-error-for="title" hidden></span>
        </label>

        <label class="fin-field">
          <span class="fin-field__label">Сумма <b>*</b></span>
          <input class="fin-input" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal"
            value="${value.amount === '' ? '' : esc(value.amount)}" placeholder="0">
          <span class="fin-field__error" data-error-for="amount" hidden></span>
        </label>

        <div class="fin-field-row fin-field-row--stack">
          <label class="fin-field">
            <span class="fin-field__label">Категория</span>
            <select class="fin-input" name="category">
              <option value="">Выберите категорию</option>
              ${FINANCE_CATEGORIES.map(option => `<option value="${esc(option)}" ${option === value.category ? 'selected' : ''}>${esc(option)}</option>`).join('')}
            </select>
          </label>
          <label class="fin-field">
            <span class="fin-field__label">Дата <b>*</b></span>
            <input class="fin-input" name="date" type="date" value="${esc(value.date)}">
            <span class="fin-field__error" data-error-for="date" hidden></span>
          </label>
        </div>

        <label class="fin-field">
          <span class="fin-field__label">Комментарий</span>
          <textarea class="fin-input fin-textarea" name="notes" maxlength="2000" placeholder="Дополнительная информация…">${esc(value.notes)}</textarea>
        </label>`,
      footer: `
        <button class="fin-btn" type="button" data-close>Отмена</button>
        <button class="fin-btn fin-btn--primary" type="submit">${editing ? 'Сохранить изменения' : 'Добавить операцию'}</button>`,
    });

    const form = dialog.querySelector('form');
    const typeInputs = [...form.querySelectorAll('[name="type"]')];
    const paintType = () => {
      const active = form.querySelector('[name="type"]:checked')?.value;
      form.querySelectorAll('.fin-segment__item').forEach(label => {
        label.classList.toggle('fin-segment__item--active', label.querySelector('input').checked);
        label.dataset.type = active;
      });
    };
    typeInputs.forEach(input => input.addEventListener('change', paintType));
    paintType();

    form.querySelectorAll('.fin-input, [name="type"]').forEach(control => {
      control.addEventListener('input', () => fieldError(dialog, control.name, ''));
      control.addEventListener('change', () => fieldError(dialog, control.name, ''));
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      clearErrors(dialog);

      const data = new FormData(form);
      const title = String(data.get('title') ?? '').trim();
      const amount = Number(String(data.get('amount') ?? '').replace(',', '.'));
      const date = String(data.get('date') ?? '');
      let firstInvalid = null;

      if (!title) {
        fieldError(dialog, 'title', 'Введите название операции.');
        firstInvalid ??= form.querySelector('[name="title"]');
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        fieldError(dialog, 'amount', 'Сумма должна быть больше нуля.');
        firstInvalid ??= form.querySelector('[name="amount"]');
      }
      if (!date) {
        fieldError(dialog, 'date', 'Выберите дату операции.');
        firstInvalid ??= form.querySelector('[name="date"]');
      }
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const payload = {
        title,
        amount: Math.round(amount * 100) / 100,
        date,
        type: String(data.get('type')),
        category: String(data.get('category') || 'Прочее'),
        notes: String(data.get('notes') ?? '').trim(),
      };

      try {
        if (editing) records.update(item.id, payload);
        else records.create(payload);
      } catch (error) {
        say(error.message || 'Не удалось сохранить операцию.');
        return;
      }

      operations = records.list();
      pageNumber = 1;
      dialog.close();
      renderAll();
      say('Успешно сохранено.');
    });
  }

  function openView(item) {
    const dialog = createDialog({
      title: 'Просмотр операции',
      content: `
        <dl class="fin-details">
          <div>
            <dt>Тип операции</dt>
            <dd><span class="fin-pill fin-pill--${item.type}">${esc(TYPE_LABELS[item.type] ?? item.type)}</span></dd>
          </div>
          <div><dt>Название операции</dt><dd>${esc(item.title)}</dd></div>
          <div><dt>Сумма</dt><dd class="fin-sum fin-sum--${item.type}">${esc(signedMoney(item.type, item.amount))}</dd></div>
          <div><dt>Категория</dt><dd>${esc(item.category || '—')}</dd></div>
          <div><dt>Дата</dt><dd>${esc(displayDate(item.date))}</dd></div>
          <div><dt>Комментарий</dt><dd>${esc(item.notes || '—')}</dd></div>
        </dl>`,
      footer: `
        <button class="fin-btn" type="button" data-close>Закрыть</button>
        <button class="fin-btn fin-btn--primary" type="button" data-edit>Редактировать</button>`,
    });

    dialog.querySelector('[data-edit]').addEventListener('click', () => {
      dialog.close();
      openForm(item);
    });
  }

  function openDelete(item) {
    const dialog = createDialog({
      title: 'Удаление записи',
      className: 'fin-dialog--danger',
      content: `
        <div class="fin-danger">
          <span class="fin-danger__icon">${ICON.alert}</span>
          <div>
            <h3>Удалить запись?</h3>
            <p class="bd-muted">Вы уверены, что хотите удалить запись «${esc(item.title)}»? Это действие нельзя отменить.</p>
          </div>
        </div>`,
      footer: `
        <button class="fin-btn" type="button" data-close>Отмена</button>
        <button class="fin-btn fin-btn--danger" type="submit">Удалить</button>`,
    });

    dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      try {
        records.delete(item.id);
      } catch (error) {
        say(error.message || 'Не удалось удалить операцию.');
        return;
      }
      operations = records.list();
      pageNumber = 1;
      dialog.close();
      renderAll();
      say('Операция удалена.');
    });
  }

  // --- События ---
  listen(find('back'), 'click', () => onBack?.());

  page.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => openForm(), { signal: controller.signal }));

  find('empty').addEventListener('click', event => {
    const action = event.target.closest('[data-empty-action]');
    if (!action) return;
    if (action.dataset.emptyMode === 'reset') resetFilters();
    else openForm();
  }, { signal: controller.signal });

  listen(find('ai'), 'click', () => say('ИИ-помощник появится в следующем обновлении.'));
  listen(find('bell'), 'click', () => say('Новых уведомлений нет.'));

  listen(monthSelect, 'change', () => {
    month = monthSelect.value;
    pageNumber = 1;
    renderAll();
  });

  listen(find('search'), 'input', event => {
    query = event.target.value;
    pageNumber = 1;
    renderRows();
  });

  listen(find('filters'), 'click', () => {
    const panel = find('filter-panel');
    panel.hidden = !panel.hidden;
    find('filters').setAttribute('aria-expanded', String(!panel.hidden));
  });

  listen(find('type'), 'change', event => {
    type = event.target.value;
    pageNumber = 1;
    renderAll();
  });

  listen(find('category'), 'change', event => {
    category = event.target.value;
    pageNumber = 1;
    renderAll();
  });

  listen(find('reset-filters'), 'click', () => resetFilters());

  function resetFilters() {
    query = '';
    type = '';
    category = '';
    find('search').value = '';
    find('type').value = '';
    find('category').value = '';
    pageNumber = 1;
    renderAll();
  }

  listen(foot, 'click', event => {
    const button = event.target.closest('[data-page]');
    if (!button) return;
    pageNumber = Number(button.dataset.page);
    renderRows();
  });

  listen(body, 'click', event => {
    const menuButton = event.target.closest('[data-row-menu]');
    if (menuButton) {
      event.stopPropagation();
      const item = operations.find(entry => entry.id === menuButton.dataset.rowMenu);
      if (!item) return;
      const same = activeMenuButton === menuButton;
      closeMenu(false);
      if (!same) openMenu(menuButton, item);
      return;
    }
    if (event.target.closest('input')) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const item = operations.find(entry => entry.id === row.dataset.id);
    if (item) openView(item);
  });

  listen(body, 'keydown', event => {
    if (event.key !== 'Enter') return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const item = operations.find(entry => entry.id === row.dataset.id);
    if (item) openView(item);
  });

  listen(page.querySelector('[data-check-all]'), 'change', event => {
    body.querySelectorAll('input[type="checkbox"]').forEach(box => { box.checked = event.target.checked; });
  });

  listen(menu, 'click', event => {
    const action = event.target.closest('[data-action]');
    if (!action || !activeItem) return;
    const item = activeItem;
    closeMenu(true);
    if (action.dataset.action === 'edit') openForm(item);
    else openDelete(item);
  });

  listen(document, 'pointerdown', event => {
    if (activeMenuButton && !menu.contains(event.target) && !activeMenuButton.contains(event.target)) closeMenu(false);
  });

  listen(window, 'resize', () => closeMenu(false));
  listen(window, 'scroll', () => closeMenu(false), true);

  listen(document, 'keydown', event => {
    if (event.key === 'Escape' && activeMenuButton) closeMenu(true);
  });

  renderAll();

  return function unmountFinancesPage() {
    controller.abort();
    clearTimeout(toastTimer);
    closeMenu(false);
    root.replaceChildren();
  };
}
