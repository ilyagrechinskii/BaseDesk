import { escapeHtml as esc, icon, pager, showDialog } from '../../components/ui.js';

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const statuses = { success: 'В наличии', warning: 'Мало', danger: 'Нет в наличии' };
const status = product => product.quantity === 0 ? 'danger' : product.quantity <= product.minimum ? 'warning' : 'success';

const categoriesList = ['Электроника', 'Мебель', 'Канцелярия', 'Прочее'];
const electronics = new Set(['Ноутбуки', 'Компьютеры', 'Мониторы', 'Аксессуары', 'Оргтехника']);
function normalizeProduct(product) {
  const category = electronics.has(product.category) ? 'Электроника' : product.category;
  return { ...product, category: categoriesList.includes(category) ? category : 'Прочее' };
}

export function mountWarehousePage(root, { records, viewState = {} }) {
  root.innerHTML = `<section class="bd-page">
    <header class="bd-page-header">
      <a class="bd-button bd-button--icon" href="#home" aria-label="На главную">${icon('back')}</a>
      <div class="bd-page-header__main"><h1>Склад</h1><p class="bd-muted">Управление товарами и складскими остатками.</p></div>
      <button class="bd-button bd-button--primary" data-add type="button">${icon('plus')}Добавить</button>
    </header>
    <div class="bd-toolbar bd-panel bd-record-toolbar">
      <div class="bd-record-toolbar__views" role="group" aria-label="Представление склада">
        <button class="bd-button" data-warehouse-view="table" type="button">${icon('table')}Таблица</button>
        <button class="bd-button" data-warehouse-view="cards" type="button">${icon('layers')}Карточки</button>
      </div>
      <div class="bd-record-toolbar__controls">
        <label class="bd-field-icon bd-record-search">${icon('search')}<input class="bd-input" data-search type="search" placeholder="Поиск товаров…" aria-label="Поиск товаров"></label>
        <button class="bd-button" data-filters type="button" aria-expanded="false" aria-controls="warehouse-filters">${icon('filter')}Фильтры</button>
      </div>
    </div>
    <div class="bd-toolbar bd-panel" id="warehouse-filters" data-filter-panel hidden>
      <label class="bd-field">Категория<select class="bd-input" data-category></select></label>
      <label class="bd-field">Наличие<select class="bd-input" data-stock><option value="">Все остатки</option>
        ${Object.entries(statuses).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
      </select></label>
    </div>
    <section class="bd-panel bd-warehouse">
      <div class="bd-scroll">
        <table class="bd-table">
          <thead><tr>
            <th>Название</th><th>Артикул</th><th>Категория</th><th>Количество</th><th>Цена</th><th>Наличие</th><th>Действия</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="bd-warehouse-cards" data-cards hidden></div>
      <p class="bd-empty" data-empty hidden></p>
      <footer class="bd-table-footer"></footer>
    </section>
    <div class="bd-menu bd-panel" data-menu hidden>
      <button class="bd-button" data-action="edit" type="button">${icon('edit')}Редактировать</button>
      <button class="bd-button" data-action="stock" type="button">${icon('layers')}Изменить остаток</button>
      <button class="bd-button" data-action="delete" type="button">${icon('trash')}Удалить</button>
    </div>
    <p class="bd-muted" data-result role="status"></p>
  </section>`;

  const pageRoot = root.firstElementChild;
  const by = selector => root.querySelector(selector);
  const body = by('tbody');
  const footer = by('footer');
  const menu = by('[data-menu]');
  const categories = by('[data-category]');
  const listeners = new AbortController();
  let items = records.list().map(normalizeProduct);
  let { page = 1, size = 10, view = 'table' } = viewState;
  let trigger = null;

  categories.innerHTML = '<option value="">Все категории</option>'
    + categoriesList.map(value => `<option>${esc(value)}</option>`).join('');
  categories.value = viewState.category ?? '';
  by('[data-search]').value = viewState.query ?? '';
  by('[data-stock]').value = viewState.stock ?? '';
  by('[data-filter-panel]').hidden = !(viewState.showFilters ?? false);
  by('[data-filters]').setAttribute('aria-expanded', String(!by('[data-filter-panel]').hidden));

  const moreButton = item => `<button type="button" class="bd-button bd-button--icon" aria-label="Действия с товаром ${esc(item.name)}" aria-expanded="false" data-more>⋯</button>`;
  const nameButton = item => `<button type="button" class="bd-warehouse__name" data-view>${esc(item.name)}</button>`;
  const pill = item => `<span class="bd-pill bd-pill--${status(item)}">${statuses[status(item)]}</span>`;

  function closeMenu(focus = false) {
    menu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (focus) trigger?.focus();
    trigger = null;
  }

  function render() {
    closeMenu();
      const query = by('[data-search]').value.trim().toLowerCase();
    const stock = by('[data-stock]').value;
    const filtered = items.filter(item => (!categories.value || item.category === categories.value) &&
      (!stock || status(item) === stock) && [item.name, item.sku, item.category].some(value => value.toLowerCase().includes(query)));
    page = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
    const visible = filtered.slice((page - 1) * size, page * size);
    Object.assign(viewState, { page, size, view, query: by('[data-search]').value, stock, category: categories.value });
    const cards = by('[data-cards]');
    cards.hidden = view !== 'cards';
    by('.bd-scroll').hidden = view !== 'table';
    pageRoot.querySelectorAll('[data-warehouse-view]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.warehouseView === view)));

    body.innerHTML = visible.map(item => `<tr data-id="${esc(item.id)}">
      <td>${nameButton(item)}</td>
      <td class="bd-warehouse-sku">${esc(item.sku || '—')}</td>
      <td class="bd-warehouse-value">${esc(item.category)}</td>
      <td class="bd-warehouse-value">${item.quantity}</td>
      <td class="bd-warehouse-value">${money.format(item.price)}</td>
      <td class="bd-warehouse-value">${pill(item)}</td>
      <td>${moreButton(item)}</td>
    </tr>`).join('');
    cards.innerHTML = visible.map(item => `<article class="bd-panel bd-stock-card" data-id="${esc(item.id)}">
      <div>${nameButton(item)}${moreButton(item)}</div>
      <p class="bd-muted">${esc(item.category)} · ${esc(item.sku || 'Без артикула')}</p>
      <div><strong>${money.format(item.price)}</strong><span>Остаток: ${item.quantity}</span></div>
      ${pill(item)}</article>`).join('');
    const empty = by('[data-empty]');
    empty.hidden = filtered.length > 0;
    empty.textContent = items.length ? 'Товары по заданным условиям не найдены.' : 'На складе пока нет товаров.';
    footer.innerHTML = pager(page, size, filtered.length);
  }

  function saved(message) {
    items = records.list().map(normalizeProduct);
    render();
    by('[data-result]').textContent = message;
  }

  function numeric(name, title, value, step = 1, max = 2147483647) {
    return `<label class="bd-field">${title}<input class="bd-input" type="number" name="${name}" min="0" max="${max}" step="${step}" required placeholder="0" value="${esc(value)}"></label>`;
  }

  function edit(item, stockOnly = false) {
    const quantity = numeric('quantity', 'Количество', item?.quantity ?? 0);
    const content = stockOnly ? quantity : `
      <label class="bd-field"><span>Название товара <b class="bd-required">*</b></span><input class="bd-input" name="name" required maxlength="160" placeholder="Например, Ноутбук Lenovo" value="${esc(item?.name)}"></label>
      <label class="bd-field">Артикул<input class="bd-input" name="sku" maxlength="48" placeholder="Например, NB-001" value="${esc(item?.sku)}"></label>
      <label class="bd-field">Категория<select class="bd-input" name="category">
        <option value="">Выберите категорию</option>
        ${[...categories.options].slice(1).map(option => `<option value="${esc(option.value)}" ${option.value === item?.category ? 'selected' : ''}>${esc(option.value)}</option>`).join('')}
      </select></label>
      <div class="bd-field-row">
        ${quantity}
        ${numeric('price', 'Цена за единицу, ₽', item?.price ?? 0, .01, 999999999)}
        ${numeric('minimum', 'Минимальный остаток', item?.minimum ?? 0)}
      </div>`;
    showDialog(pageRoot, {
      title: stockOnly ? 'Изменить остаток' : item ? 'Редактировать товар' : 'Новый товар',
      submitLabel: item ? 'Сохранить изменения' : 'Добавить товар',
      content,
      successMessage: 'Успешно сохранено.',
      validate(values) {
        const errors = {};
        if (!stockOnly && !String(values.get('name') ?? '').trim()) errors.name = 'Введите название товара.';
        const sku = String(values.get('sku') ?? '').trim().toLocaleLowerCase();
        if (sku && items.some(row => row.id !== item?.id && row.sku?.trim().toLocaleLowerCase() === sku)) {
          errors.sku = 'Товар с таким артикулом уже существует.';
        }
        const count = Number(values.get('quantity'));
        if (!Number.isSafeInteger(count) || count < 0) errors.quantity = 'Укажите целое количество.';
        if (!stockOnly && !(Number(values.get('price')) >= 0)) errors.price = 'Укажите цену.';
        const minimum = Number(values.get('minimum'));
        if (!stockOnly && (!Number.isSafeInteger(minimum) || minimum < 0)) errors.minimum = 'Укажите минимальный остаток.';
        return errors;
      },
      onSubmit(values) {
        const product = { ...item };
        for (const [key, value] of values) {
          product[key] = ['quantity', 'price', 'minimum'].includes(key) ? Number(value) : value.trim();
        }
        if (!product.name) throw new Error('Введите название товара.');
        if (![product.quantity, product.minimum].every(value => Number.isSafeInteger(value) && value >= 0) ||
            !Number.isFinite(product.price) || product.price < 0) {
          throw new Error('Проверьте количество, цену и минимальный остаток.');
        }
        if (item) records.update(item.id, product);
        else records.create(product);
        saved('Товар сохранён.');
      },
    });
  }

  function open(action, item) {
    if (action === 'edit' || action === 'stock') edit(item, action === 'stock');
    if (action === 'view') showDialog(pageRoot, {
      title: 'Просмотр товара',
      content: '<dl class="bd-details">' + [
        ['Название', item.name], ['Артикул', item.sku], ['Категория', item.category],
        ['Количество', item.quantity], ['Цена за единицу', money.format(item.price)],
        ['Минимальный остаток', item.minimum], ['Наличие', statuses[status(item)]],
      ].map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value === '' ? '—' : value)}</dd></div>`).join('') + '</dl>',
      submitLabel: 'Редактировать',
      onSubmit: () => () => edit(item),
    });
    if (action === 'delete') showDialog(pageRoot, {
      title: 'Удаление записи',
      danger: true,
      content: `<h3>Удалить товар?</h3><p class="bd-muted">Запись «${esc(item.name)}» будет удалена. Это действие нельзя отменить.</p>`,
      submitLabel: 'Удалить',
      submitClass: 'bd-button--danger',
      successMessage: 'Товар удалён.',
      onSubmit() {
        records.delete(item.id);
        saved('Товар удалён.');
      },
    });
  }

  by('[data-add]').onclick = () => edit();
  by('[data-filters]').onclick = event => {
    const panel = by('[data-filter-panel]');
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
    viewState.showFilters = !panel.hidden;
  };
  for (const selector of ['[data-search]', '[data-category]', '[data-stock]']) {
    by(selector).oninput = () => { page = 1; render(); };
  }

  footer.onclick = event => {
    const button = event.target.closest('[data-page]');
    if (button) { page = Number(button.dataset.page); render(); }
  };
  footer.onchange = event => { size = Number(event.target.value); page = 1; render(); };

  pageRoot.querySelectorAll('[data-warehouse-view]').forEach(button => {
    button.onclick = () => { view = button.dataset.warehouseView; render(); };
  });
  by('.bd-warehouse').onclick = event => {
    const row = event.target.closest('[data-id]');
    if (!row || event.target.closest('input')) return;
    const item = items.find(record => record.id === row.dataset.id);
    const button = event.target.closest('[data-more]');
    const wasOpen = trigger === button;
    closeMenu();
    if (!button) { open('view', item); return; }
    if (wasOpen) return;

    trigger = button;
    button.setAttribute('aria-expanded', 'true');
    menu.dataset.id = item.id;
    menu.hidden = false;
    const rect = button.getBoundingClientRect();
    menu.style.left = Math.max(8, rect.right - menu.offsetWidth) + 'px';
    menu.style.top = (rect.bottom + menu.offsetHeight < innerHeight ? rect.bottom : Math.max(8, rect.top - menu.offsetHeight)) + 'px';
    menu.querySelector('button').focus();
  };
  menu.onclick = event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const item = items.find(record => record.id === menu.dataset.id);
    closeMenu(true);
    open(button.dataset.action, item);
  };
  document.addEventListener('pointerdown', event => {
    if (trigger && !trigger.contains(event.target) && !menu.contains(event.target)) closeMenu();
  }, { signal: listeners.signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && trigger) closeMenu(true);
  }, { signal: listeners.signal });
  window.addEventListener('resize', () => closeMenu(), { signal: listeners.signal });
  window.addEventListener('scroll', () => closeMenu(), { capture: true, signal: listeners.signal });

  render();
  return () => { listeners.abort(); root.replaceChildren(); };
}
