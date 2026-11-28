import { escapeHtml as esc, icon, showDialog } from '../components/ui.js';

export const orderSeed = [
  { id: 'order-101', number: '101', client: 'Студия Вектор', title: 'Разработка сайта', quantity: 1, price: 25000, status: 'new', payment: 'unpaid', notes: '' },
  { id: 'order-102', number: '102', client: 'ООО Ромашка', title: 'Консультация', quantity: 2, price: 5000, status: 'working', payment: 'partial', notes: '' },
];
export const financeSeed = [
  { id: 'operation-1', title: 'Оплата заказа №102', type: 'income', amount: 5000, category: 'Продажи', date: '2026-11-23', notes: '' },
  { id: 'operation-2', title: 'Оплата хостинга', type: 'expense', amount: 1900, category: 'Услуги', date: '2026-11-21', notes: '' },
];

const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const orderStatus = { new: 'Новый', working: 'В обработке', done: 'Завершён' };
const paymentStatus = { unpaid: 'Не оплачен', partial: 'Частично оплачен', paid: 'Оплачен' };
const operationTypes = { income: 'Доход', expense: 'Расход' };

function header(title, description, add = false) {
  return `<header class="bd-page-header">
    <a class="bd-button bd-button--icon" href="#home" aria-label="На главную">${icon('back')}</a>
    <div class="bd-page-header__main"><h1>${title}</h1><p class="bd-muted">${description}</p></div>
    ${add ? `<button class="bd-button bd-button--primary" type="button" data-add>${icon('plus')}Добавить</button>` : ''}
  </header>`;
}

function select(name, value, options) {
  return `<select class="bd-input" name="${name}" required>${Object.entries(options).map(([key, label]) =>
    `<option value="${key}" ${key === value ? 'selected' : ''}>${label}</option>`).join('')}</select>`;
}

function input(name, value, attributes = '') {
  return `<input class="bd-input" name="${name}" value="${esc(value)}" ${attributes}>`;
}

function displayDate(value) {
  return value?.split('-').reverse().join('.') || '—';
}

function orderLines(item) {
  if (Array.isArray(item.lines) && item.lines.length) return item.lines;
  return [{ title: item.title ?? '', quantity: item.quantity ?? 1, price: item.price ?? 0 }];
}

function orderTotal(lines) {
  return lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0) / 100;
}

function orderLine(line) {
  return `<div class="bd-order-line" data-order-line>
    <label class="bd-field">Товар или услуга${input('lineTitle', line.title, 'required maxlength="160"')}</label>
    <label class="bd-field">Количество${input('quantity', line.quantity, 'type="number" required min="1" max="1000000" step="1"')}</label>
    <label class="bd-field">Цена, ₽${input('price', line.price, 'type="number" required min="0" max="999999999" step="0.01"')}</label>
    <button class="bd-button bd-button--icon" type="button" data-remove-line aria-label="Убрать позицию">${icon('close')}</button>
  </div>`;
}

function prepareOrderForm(dialog) {
  const lines = dialog.querySelector('[data-lines]');
  const add = dialog.querySelector('[data-add-line]');
  const total = dialog.querySelector('[data-order-total]');
  function refresh() {
    const entries = [...lines.querySelectorAll('[data-order-line]')];
    entries.forEach(row => { row.querySelector('[data-remove-line]').disabled = entries.length === 1; });
    add.disabled = entries.length >= 50;
    const values = entries.map(row => ({
      quantity: Number(row.querySelector('[name=quantity]').value),
      price: Number(row.querySelector('[name=price]').value),
    }));
    total.textContent = currency.format(orderTotal(values));
  }
  add.onclick = () => {
    if (add.disabled) return;
    lines.insertAdjacentHTML('beforeend', orderLine({ title: '', quantity: 1, price: 0 }));
    refresh();
    lines.lastElementChild.querySelector('input').focus();
  };
  lines.onclick = event => {
    const button = event.target.closest('[data-remove-line]');
    if (!button || button.disabled) return;
    button.closest('[data-order-line]').remove();
    refresh();
    add.focus();
  };
  lines.oninput = refresh;
  refresh();
}

const order = {
  title: 'Заказы',
  description: 'Состав заказов, оплата и выполнение.',
  item: 'заказ',
  createTitle: 'Новый заказ',
  fields: ['Заказ', 'Клиент', 'Позиция', 'Сумма', 'Статус', 'Оплата'],
  values: item => ['№' + item.number, item.client, orderLines(item).map(line => line.title).join(', '), currency.format(orderTotal(orderLines(item))), orderStatus[item.status], paymentStatus[item.payment]],
  form: item => `
    <div class="bd-field-row">
      <label class="bd-field">Номер заказа${input('number', item.number, 'required maxlength="32"')}</label>
      <label class="bd-field">Клиент${input('client', item.client, 'required maxlength="160"')}</label>
    </div>
    <div class="bd-order-lines" data-lines>${orderLines(item).map(orderLine).join('')}</div>
    <div class="bd-order-line-footer">
      <button class="bd-button" type="button" data-add-line>${icon('plus')}Добавить позицию</button>
      <strong>Сумма заказа <span data-order-total></span></strong>
    </div>
    <div class="bd-field-row">
      <label class="bd-field">Статус заказа${select('status', item.status, orderStatus)}</label>
      <label class="bd-field">Статус оплаты${select('payment', item.payment, paymentStatus)}</label>
    </div>`,
  prepare: prepareOrderForm,
  read(data) {
    const lines = data.getAll('lineTitle').map((title, index) => ({
      title: title.trim(), quantity: Number(data.getAll('quantity')[index]), price: Number(data.getAll('price')[index]),
    }));
    if (lines.some(line => !line.title)) throw new Error('Укажите название каждой позиции.');
    return {
      title: lines[0].title, lines, number: data.get('number').trim(), client: data.get('client').trim(),
      status: data.get('status'), payment: data.get('payment'), notes: data.get('notes').trim(),
    };
  },
  required: ['number', 'client'],
};

const finance = {
  title: 'Финансы',
  description: 'Доходы и расходы рабочего пространства.',
  item: 'операцию',
  createTitle: 'Новая операция',
  fields: ['Операция', 'Тип', 'Сумма', 'Категория', 'Дата'],
  values: item => [item.title, operationTypes[item.type], currency.format(item.amount), item.category || '—', displayDate(item.date)],
  form: item => `
    <label class="bd-field">Тип операции${select('type', item.type, operationTypes)}</label>
    <label class="bd-field">Название операции${input('title', item.title, 'required maxlength="160"')}</label>
    <div class="bd-field-row">
      <label class="bd-field">Сумма, ₽${input('amount', item.amount, 'type="number" required min="0.01" max="999999999" step="0.01"')}</label>
      <label class="bd-field">Дата${input('date', item.date, 'type="date" required')}</label>
    </div>
    <label class="bd-field">Категория${input('category', item.category, 'maxlength="80"')}</label>`,
  numeric: ['amount'],
  required: ['title'],
};

export function mountOrders(root, options) { mountMockList(root, options, order); }
export function mountFinances(root, options) { mountMockList(root, options, finance); }

function mountMockList(root, { records }, config) {
  root.innerHTML = `<section class="bd-page">${header(config.title, config.description, true)}
    ${config === order ? '<div class="bd-toolbar bd-panel"><button class="bd-button" data-view="table" aria-pressed="true">Таблица</button><button class="bd-button" data-view="board" aria-pressed="false">Канбан</button></div>' : ''}
    <div data-list></div>
  </section>`;
  const page = root.firstElementChild;
  const list = root.querySelector('[data-list]');
  let view = 'table';

  function render() {
    const items = records.list();
    function action(item) {
      return `<button class="bd-button" type="button" data-record="${esc(item.id)}" aria-label="Открыть ${esc(config.item)} ${esc(item.title)}">${esc(item.title)}</button>`;
    }
    if (view === 'board') {
      list.innerHTML = `<div class="bd-mock-board">${Object.entries(orderStatus).map(([key, title]) =>
        `<section class="bd-panel"><h2>${title}</h2>${items.filter(item => item.status === key).map(action).join('') || '<p class="bd-muted">Нет заказов</p>'}</section>`).join('')}</div>`;
      return;
    }

    list.innerHTML = `<div class="bd-panel bd-scroll"><table class="bd-table"><thead><tr>
      ${config.fields.map(label => `<th>${label}</th>`).join('')}<th>Действия</th></tr></thead>
      <tbody>${items.map(item => `<tr>${config.values(item).map(value => `<td>${esc(value)}</td>`).join('')}
        <td>${action(item)}</td></tr>`).join('')}</tbody></table>
      ${items.length ? '' : '<p class="bd-empty">Записей пока нет.</p>'}</div>`;
  }

  function edit(item) {
    const dialog = showDialog(page, {
      title: item ? 'Редактировать ' + config.item : config.createTitle,
      content: config.form(item ?? {}) + `<label class="bd-field">Комментарий<textarea class="bd-input" name="notes" maxlength="2000">${esc(item?.notes)}</textarea></label>`,
      submitLabel: item ? 'Сохранить изменения' : 'Добавить',
      onSubmit(data) {
        const entry = config.read ? config.read(data)
          : Object.fromEntries([...data].map(([key, value]) => [key, config.numeric.includes(key) ? Number(value) : value.trim()]));
        if (config.required.some(key => !entry[key])) throw new Error('Заполните обязательные поля.');
        if (item) records.update(item.id, entry);
        else records.create(entry);
        return render;
      },
    });
    config.prepare?.(dialog);
  }

  function remove(item) {
    showDialog(page, {
      title: 'Удалить запись?',
      content: `<p>Запись «${esc(item.title)}» будет удалена.</p>`,
      submitLabel: 'Удалить',
      submitClass: 'bd-button--danger',
      onSubmit() { records.delete(item.id); return render; },
    });
  }

  page.querySelector('[data-add]').onclick = () => edit();
  page.querySelectorAll('[data-view]').forEach(button => { button.onclick = () => {
    view = button.dataset.view;
    page.querySelectorAll('[data-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    render();
  }; });
  list.onclick = event => {
    const button = event.target.closest('[data-record]');
    if (!button) return;
    const item = records.list().find(entry => entry.id === button.dataset.record);
    if (!item) return;
    const dialog = showDialog(page, {
      title: 'Просмотр записи',
      content: `<dl class="bd-details">${[...config.fields, 'Комментарий'].map((label, index) =>
        `<div><dt>${label}</dt><dd>${esc([...config.values(item), item.notes || '—'][index])}</dd></div>`).join('')}</dl>
        <button class="bd-button" type="button" data-remove>Удалить запись</button>`,
      submitLabel: 'Редактировать',
      onSubmit: () => () => edit(item),
    });
    dialog.querySelector('[data-remove]').onclick = () => { dialog.close(); remove(item); };
  };
  render();
}

export function mountAnalytics(root, { orders, finances, warehouse }) {
  const operations = finances.list();
  const sum = type => operations.filter(item => item.type === type).reduce((total, item) => total + item.amount, 0);
  const income = sum('income');
  const expense = sum('expense');
  const metrics = [
    ['Доходы', currency.format(income)],
    ['Расходы', currency.format(expense)],
    ['Баланс', currency.format(income - expense)],
    ['Заказы', orders.list().length],
    ['Товары на складе', warehouse.list().reduce((total, item) => total + item.quantity, 0)],
  ];
  root.innerHTML = `<section class="bd-page">${header('Аналитика', 'Сводка по заказам, складу и финансам.')}
    <div class="bd-home-grid">${metrics.map(([label, value]) => `<section class="bd-panel bd-home-card"><h2>${label}</h2><p>${esc(value)}</p></section>`).join('')}</div>
  </section>`;
}
