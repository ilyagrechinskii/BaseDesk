import { escapeHtml as esc, icon, pager, showDialog } from '../../components/ui.js';

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const statuses = { success: 'В наличии', warning: 'Мало', danger: 'Нет в наличии' };
const status = product => product.quantity === 0 ? 'danger' : product.quantity <= product.minimum ? 'warning' : 'success';

export function mountWarehousePage(root, { records }) {
  root.innerHTML = `<section class="bd-page">
    <header class="bd-page-header">
      <a class="bd-button bd-button--icon" href="#home" aria-label="На главную">${icon('back')}</a>
      <div class="bd-page-header__main"><h1>Склад</h1><p class="bd-muted">Управление товарами и складскими остатками.</p></div>
      <button class="bd-button bd-button--primary" data-add type="button">${icon('plus')}Добавить</button>
    </header>
    <div class="bd-toolbar bd-panel">
      <label class="bd-field-icon">${icon('search')}<input class="bd-input" data-search type="search" placeholder="Поиск товаров…" aria-label="Поиск товаров"></label>
      <button class="bd-button" data-filters type="button" aria-expanded="false">${icon('filter')}Фильтры</button>
    </div>
    <div class="bd-toolbar bd-panel" data-filter-panel hidden>
      <label class="bd-field">Категория<select class="bd-input" data-category></select></label>
      <label class="bd-field">Наличие<select class="bd-input" data-stock><option value="">Все остатки</option>
        ${Object.entries(statuses).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}
      </select></label>
    </div>
    <section class="bd-panel bd-warehouse">
      <div class="bd-scroll">
        <table class="bd-table">
          <thead><tr><th><input type="checkbox" data-all aria-label="Выбрать товары на странице"></th>
            <th>Название</th><th>Артикул</th><th>Категория</th><th>Количество</th><th>Цена</th><th>Наличие</th><th>Действия</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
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
  const selection = new Set();
  const listeners = new AbortController();
  let items = records.list();
  let page = 1;
  let size = 10;
  let trigger = null;
  let visible = [];

  function updateSelection() {
    const checked = visible.filter(item => selection.has(item.id)).length;
    by('[data-all]').checked = checked > 0 && checked === visible.length;
    by('[data-all]').indeterminate = checked > 0 && checked < visible.length;
  }

  function closeMenu(focus = false) {
    menu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (focus) trigger?.focus();
    trigger = null;
  }

  function render() {
    closeMenu();
    const category = categories.value;
    const options = [...new Set(items.map(item => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
    categories.innerHTML = '<option value="">Все категории</option>' + options.map(value => `<option>${esc(value)}</option>`).join('');
    if (options.includes(category)) categories.value = category;

    const query = by('[data-search]').value.trim().toLowerCase();
    const stock = by('[data-stock]').value;
    const filtered = items.filter(item => (!categories.value || item.category === categories.value) &&
      (!stock || status(item) === stock) && [item.name, item.sku, item.category].some(value => value.toLowerCase().includes(query)));
    page = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
    visible = filtered.slice((page - 1) * size, page * size);

    body.innerHTML = visible.map(item => `<tr data-id="${esc(item.id)}">
      <td><input type="checkbox" data-select aria-label="Выбрать ${esc(item.name)}" ${selection.has(item.id) ? 'checked' : ''}></td>
      <td><button type="button" class="bd-warehouse__name" data-view>${esc(item.name)}</button></td>
      <td>${esc(item.sku || '—')}</td><td>${esc(item.category || '—')}</td><td>${item.quantity}</td><td>${money.format(item.price)}</td>
      <td><span class="bd-pill bd-pill--${status(item)}">${statuses[status(item)]}</span></td>
      <td><button type="button" class="bd-button bd-button--icon" aria-label="Действия с товаром ${esc(item.name)}" aria-expanded="false" data-more>⋯</button></td>
    </tr>`).join('');
    const empty = by('[data-empty]');
    empty.hidden = filtered.length > 0;
    empty.textContent = items.length ? 'Товары по заданным условиям не найдены.' : 'На складе пока нет товаров.';
    footer.innerHTML = pager(page, size, filtered.length);
    updateSelection();
  }

  function saved(message) {
    items = records.list();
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
        selection.delete(item.id);
        saved('Товар удалён.');
      },
    });
  }

  by('[data-add]').onclick = () => edit();
  by('[data-filters]').onclick = event => {
    const panel = by('[data-filter-panel]');
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
  };
  for (const selector of ['[data-search]', '[data-category]', '[data-stock]']) {
    by(selector).oninput = () => { page = 1; render(); };
  }

  footer.onclick = event => {
    const button = event.target.closest('[data-page]');
    if (button) { page = Number(button.dataset.page); render(); }
  };
  footer.onchange = event => { size = Number(event.target.value); page = 1; render(); };

  by('[data-all]').onchange = event => {
    visible.forEach(item => event.target.checked ? selection.add(item.id) : selection.delete(item.id));
    render();
    by('[data-all]').focus();
  };
  body.onchange = event => {
    const id = event.target.closest('tr').dataset.id;
    if (event.target.checked) selection.add(id);
    else selection.delete(id);
    updateSelection();
  };
  body.onclick = event => {
    const row = event.target.closest('tr[data-id]');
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
