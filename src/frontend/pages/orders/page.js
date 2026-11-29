import { escapeHtml as esc, icon, showDialog } from '../../components/ui.js';
const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const orderStatus = { new: 'Новый', working: 'В обработке', done: 'Выполнен', cancelled: 'Отменён' };
const paymentStatus = { unpaid: 'Не оплачен', partial: 'Частично оплачен', paid: 'Оплачен' };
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
  form: item => `
    <div class="bd-field-row">
      <label class="bd-field">Номер заказа${input('number', item.number, 'required maxlength="32"')}</label>
      <label class="bd-field">Клиент${input('client', item.client, 'required maxlength="160"')}</label>
    </div>
    <div class="bd-field-row">
      <label class="bd-field">Дата создания${input('date', item.date, 'type="date" required')}</label>
      <label class="bd-field">Тип клиента${select('clientType', item.clientType, { company: 'Компания', person: 'Физ. лицо' })}</label>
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
      date: data.get('date'), clientType: data.get('clientType'), status: data.get('status'), payment: data.get('payment'), notes: data.get('notes').trim(),
    };
  },
  required: ['number', 'client'],
};

const examples = [
  ['Альфа ООО','04-12','new','unpaid',[['Ноутбук',115000],['Мышь',3500],['Сумка',6500]]],
  ['Бета Плюс','04-08','working','paid',[['Стол',28000],['Стул',8400],['Лампа',5000],['Шкаф',38000],['Полка',7000]]],
  ['Частный клиент','04-03','done','paid',[['Монитор',24990]]],
  ['Гамма Тех','03-21','working','unpaid',[['Сервер',260000],['Диск',30000],['Память',22000],['Кабель',8000]]],
  ['Дельта','03-17','done','paid',[['Принтер',41000],['Картридж',7500]]],
  ['Эпсилон','03-10','cancelled','unpaid',[['Стол',40000],['Шкаф',50000],['Полка',10000],['Стул',15000],['Кресло',35000],['Тумба',8000]]],
  ['Зета','03-05','new','unpaid',[['Кресло',24300],['Стол',35000],['Тумба',8000]]],
  ['Омега','02-28','done','paid',[['Ноутбук',185000],['Док-станция',16000],['Сумка',6000],['Мышь',3000]]],
];
export const orderSeed = examples.map(([client,date,status,payment,items], i) => ({
  id: 'order-' + (i + 1), number: 'ORD-' + String(i + 1).padStart(3,'0'), client,
  clientType: i === 2 ? 'person' : 'company', date: '2025-' + date, status, payment, notes: '',
  lines: items.map(([title,price]) => ({title,price,quantity:1})),
}));

const plural = new Intl.PluralRules('ru');
function details(item) {
  const lines = orderLines(item);
  const suffix = {one:'позиция', few:'позиции', many:'позиций'}[plural.select(lines.length)];
  return {
    count: lines.length + ' ' + suffix,
    products: lines.map(line => line.title).join(', '),
    amount: currency.format(orderTotal(lines)),
    type: ({company:'Компания',person:'Физ. лицо'})[item.clientType] || '—',
  };
}
function badge(key, labels) {
  return `<span class="order-badge tone-${esc(key)}">${esc(labels[key] || '—')}</span>`;
}
function menuButton(item) {
  return `<button class="bd-button order-more" data-menu aria-label="Действия с заказом ${esc(item.number)}" aria-haspopup="true">•••</button>`;
}
function row(item, selected) {
  const d = details(item);
  return `<tr data-id="${esc(item.id)}">
    <td><input type="checkbox" data-select aria-label="Выбрать ${esc(item.number)}" ${selected ? 'checked' : ''}></td>
    <td><button class="order-link" data-open>${esc(item.number)}</button></td>
    <td><strong>${esc(item.client)}</strong><small>${d.type}</small></td>
    <td>${esc(displayDate(item.date))}</td>
    <td>${d.count}<small class="order-summary" title="${esc(d.products)}">${esc(d.products)}</small></td>
    <td>${d.amount}</td><td>${badge(item.status,orderStatus)}</td><td>${badge(item.payment,paymentStatus)}</td>
    <td>${menuButton(item)}</td></tr>`;
}
function card(item) {
  const d = details(item);
  return `<article class="order-card bd-panel" draggable="true" data-id="${esc(item.id)}">
    <div><button class="order-link" data-open>${esc(item.number)}</button><small>${esc(displayDate(item.date))}</small></div>
    <div><strong>${esc(item.client)}</strong>${menuButton(item)}</div>
    <span>${d.count}</span><small>${esc(d.products)}</small>
    <div><strong>${d.amount}</strong>${badge(item.payment,paymentStatus)}</div></article>`;
}
export function mountOrders(root, { records }) {
  root.innerHTML = `<section class="bd-page orders"><header class="bd-page-header">
    <a class="bd-button bd-button--icon" href="#home" aria-label="На главную">${icon('back')}</a>
    <div class="bd-page-header__main"><h1>Заказы</h1><p class="bd-muted">Управление заказами вашей организации.</p></div>
    <button class="bd-button" data-add>${icon('plus')}Добавить</button>
    <button class="bd-button" disabled title="Пока недоступно">✧ ИИ</button>
    <button class="bd-button bd-button--icon" disabled aria-label="Уведомления">${icon('bell')}</button></header>
    <div class="bd-panel bd-toolbar"><button class="bd-button" data-view="table">${icon('table')}Таблица</button>
    <button class="bd-button" data-view="board">${icon('kanban')}Канбан</button>
    <label class="order-search">${icon('search')}<input type="search" aria-label="Поиск по заказам" placeholder="Поиск по номеру заказа или клиенту…"></label>
    <button class="bd-button" data-filters>${icon('filter')}Фильтры</button></div>
    <div data-list></div></section>`;
  const page = root.firstElementChild, list = page.querySelector('[data-list]');
  const search = page.querySelector('[type=search]');
  const selected = new Set();
  let view = 'table', current = 1, status = '', payment = '', menu;
  const size = 8;
  function closeMenu() { menu?.remove(); menu = null; }
  function render() {
    closeMenu();
    const query = search.value.trim().toLocaleLowerCase('ru');
    const items = records.list().filter(item => (!status || status === item.status) && (!payment || payment === item.payment)
      && [item.number,item.client].some(v => String(v).toLocaleLowerCase('ru').includes(query)));
    const pages = Math.max(1, Math.ceil(items.length / size));
    current = Math.min(current, pages);
    page.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    const filterCount = Number(Boolean(status)) + Number(Boolean(payment));
    page.querySelector('[data-filters]').innerHTML = icon('filter') + 'Фильтры' + (filterCount ? ' · ' + filterCount : '');
    if (view === 'board') {
      list.innerHTML = `<div class="order-board">${Object.entries(orderStatus).map(([key,title]) => {
        const group = items.filter(item => item.status === key);
        return `<section class="order-lane tone-${key}" data-status="${key}"><h2>${title}<span>${group.length}</span></h2>
          <div class="order-stack">${group.map(card).join('')}</div><button class="bd-button" data-add="${key}">＋ Добавить заказ</button></section>`;
      }).join('')}</div>`;
      return;
    }
    const visible = items.slice((current-1)*size,current*size);
    list.innerHTML = `<div class="bd-panel"><div class="bd-scroll"><table class="bd-table"><thead><tr>
      <th><input type="checkbox" data-all aria-label="Выбрать страницу" ${!visible.length ? 'disabled' : ''}></th>
      ${['№ заказа','Клиент','Дата создания','Товары','Сумма','Статус заказа','Оплата','Действия'].map(v=>`<th>${v}</th>`).join('')}
      </tr></thead><tbody>${visible.map(i=>row(i,selected.has(i.id))).join('')}</tbody></table></div>
      ${!visible.length ? '<p class="bd-empty">Заказы не найдены</p>' : ''}
      <footer class="bd-table-footer"><span>${selected.size ? 'Выбрано: '+selected.size+' · ' : ''}Показано ${items.length ? (current-1)*size+1 : 0}–${Math.min(items.length,current*size)} из ${items.length}</span>
      <div class="bd-pager">${[['«',1,'Первая'],['‹',current-1,'Предыдущая']].map(([v,n,label])=>pageButton(v,n,label,current===1)).join('')}
      <span class="bd-page-number">${current}</span>${[['›',current+1,'Следующая'],['»',pages,'Последняя']].map(([v,n,label])=>pageButton(v,n,label,current===pages)).join('')}</div></footer></div>`;
    const count = visible.filter(i=>selected.has(i.id)).length;
    const all = list.querySelector('[data-all]');
    all.checked = count > 0 && count === visible.length;
    all.indeterminate = count > 0 && count < visible.length;
  }
  function pageButton(label,n,name,disabled) {
    return `<button class="bd-button" data-page="${n}" aria-label="${name} страница" ${disabled?'disabled':''}>${label}</button>`;
  }
  function edit(item, initialStatus) {
    const today = new Date();
    const date = [today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
    const dialog = showDialog(page,{title:item?'Редактировать заказ':'Новый заказ',
      content:order.form(item || {date,status:initialStatus}) + `<label class="bd-field">Комментарий<textarea class="bd-input" name="notes" maxlength="2000">${esc(item?.notes)}</textarea></label>`,
      submitLabel:'Сохранить', onSubmit(data) {
        const entry = order.read(data);
        if (!entry.number || !entry.client) throw new Error('Введите номер заказа и клиента.');
        if (item) records.update(item.id,entry); else records.create(entry);
        return render;
      }});
    prepareOrderForm(dialog);
  }
  function remove(item) {
    showDialog(page,{title:'Удалить заказ?',content:`<p>Удалить заказ ${esc(item.number)}?</p>`,submitLabel:'Удалить',submitClass:'bd-button--danger',
      onSubmit(){records.delete(item.id);selected.delete(item.id);return render;}});
  }
  function inspect(item) {
    const d = details(item);
    showDialog(page,{title:'Заказ '+item.number,content:`<dl class="bd-details">${Object.entries({
      Клиент:item.client,'Дата создания':displayDate(item.date),'Статус заказа':orderStatus[item.status],Оплата:paymentStatus[item.payment],
      Товары:orderLines(item).map(l=>l.title+' × '+l.quantity+' · '+currency.format(l.price)).join('; '),Сумма:d.amount,Комментарий:item.notes || '—'
    }).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`,submitLabel:'Редактировать',onSubmit:()=>()=>edit(item)});
  }
  function filters() {
    const dropdown = (key,active,options) => select(key,active,{'':'Все',...options}).replace(' required','');
    const dialog = showDialog(page,{title:'Фильтры заказов',content:`<label class="bd-field">Статус заказа${dropdown('status',status,orderStatus)}</label>
      <label class="bd-field">Оплата${dropdown('payment',payment,paymentStatus)}</label><button type="button" class="bd-button" data-reset>Сбросить</button>`,
      submitLabel:'Применить', onSubmit(data){status=data.get('status');payment=data.get('payment');current=1;return render;}});
    dialog.querySelector('[data-reset]').onclick=()=>{status='';payment='';current=1;dialog.close();render();};
  }
  function openMenu(item,button) {
    closeMenu(); menu=document.createElement('div');menu.className='bd-menu bd-panel';
    menu.innerHTML=`<button class="bd-button" data-edit>${icon('edit')}Редактировать</button><button class="bd-button" data-delete>${icon('trash')}Удалить</button>`;
    page.append(menu);
    const r=button.getBoundingClientRect();
    menu.style.left=Math.max(4,Math.min(r.right-menu.offsetWidth,innerWidth-menu.offsetWidth-4))+'px';
    menu.style.top=(r.bottom+menu.offsetHeight+4>innerHeight?r.top-menu.offsetHeight:r.bottom)+'px';
    menu.querySelector('[data-edit]').onclick=()=>{closeMenu();edit(item);};
    menu.querySelector('[data-delete]').onclick=()=>{closeMenu();remove(item);};
    menu.firstElementChild.focus();
  }
  function outside(e){if(menu && !menu.contains(e.target) && !e.target.closest('[data-menu]')) closeMenu();}
  function escape(e){if(e.key==='Escape') closeMenu();}
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  let dragged = null;
  let targetLane = null;
  function highlight(lane) {
    if (lane === targetLane) return;
    targetLane?.classList.remove('is-drop-target');
    targetLane = lane;
    targetLane?.classList.add('is-drop-target');
  }
  function finishDrag() {
    dragged?.classList.remove('is-dragging');
    dragged = null;
    highlight(null);
  }
  list.ondragstart = event => {
    const card = event.target.closest('.order-card');
    if (!card) return;
    dragged = card;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.id);
    closeMenu();
    card.classList.add('is-dragging');
  };
  list.ondragover = event => {
    const lane = event.target.closest('.order-lane');
    if (!dragged || !lane) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    highlight(lane);
  };
  list.ondragleave = event => {
    if (!targetLane?.contains(event.relatedTarget)) highlight(null);
  };
  list.ondragend = finishDrag;
  list.ondrop = event => {
    const lane = event.target.closest('.order-lane');
    if (!dragged || !lane) return;
    event.preventDefault();
    const item = records.list().find(record => record.id === dragged.dataset.id);
    finishDrag();
    if (!item || item.status === lane.dataset.status) return;
    records.update(item.id, { ...item, status: lane.dataset.status });
    render();
  };
  search.oninput=()=>{current=1;render();};
  page.onclick=e=>{
    const el=e.target, button=el.closest('button');
    if(el.closest('dialog,.bd-menu')) return;
    if(button?.hasAttribute('data-add')) return edit(null,button.dataset.add || 'new');
    if(button?.hasAttribute('data-filters')) return filters();
    if(button?.dataset.view){view=button.dataset.view;return render();}
    if(button?.dataset.page){current=Number(button.dataset.page);return render();}
    const record=el.closest('[data-id]');
    if(el.matches('[data-all],[data-select]')){
      const ids=record?[record.dataset.id]:[...list.querySelectorAll('tr[data-id]')].map(r=>r.dataset.id);
      ids.forEach(id=>el.checked?selected.add(id):selected.delete(id));return render();
    }
    if(!record) return;
    const item=records.list().find(i=>i.id===record.dataset.id);
    if(button?.hasAttribute('data-menu')) return openMenu(item,button);
    inspect(item);
  };
  render();
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);closeMenu();};
}
