import { escapeHtml as esc, icon, pager, showDialog } from '../components/ui.js';

export { mountOrders, orderSeed } from './orders/page.js';
export const financeSeed = [
  ['12','Оплата заказа №1024','Продажи',25000], ['10','Оплата консультации','Услуги',12000],
  ['08','Аренда помещения','Аренда',-30000], ['05','Закупка материалов','Закупки',-18500],
  ['03','Оплата услуг подрядчика','Услуги',-12000], ['02','Продажа товара','Продажи',48000],
  ['01','Зарплата сотрудникам','Зарплата',-25000], ['01','Оплата подписки на сервис','Прочее',-5000],
].map(([day,title,category,value],i)=>({ id:'finance-'+i, date:'2026-10-'+day,title,category,
  amount:Math.abs(value),type:value<0?'expense':'income',notes:'' }));

const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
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

export function mountFinances(root, { records }) {
  const config = finance;
  let period = records.list().map(i => i.date.slice(0,7)).sort().pop() || '';
  let current = 1, size = 8, type = '', category = '';
  const selected = new Set();
  root.innerHTML = `<section class="bd-page finance">${header('Финансы','Учёт доходов и расходов вашей организации.',true)}
    <div class="finance-metrics"></div><div class="bd-toolbar bd-panel finance-tools">
    <label>${icon('calendar')}<select data-period class="bd-input" aria-label="Период"></select></label>
    <label class="bd-field-icon">${icon('search')}<input data-search type="search" class="bd-input" placeholder="Поиск операций…" aria-label="Поиск операций"></label>
    <button class="bd-button" data-filter>${icon('funnel')}Фильтры</button></div>
    <div data-list></div><div class="bd-menu bd-panel" data-menu hidden>
    <button class="bd-button" data-edit>${icon('edit')}Редактировать</button>
    <button class="bd-button" data-delete>${icon('trash')}Удалить</button></div></section>`;
  const page=root.firstElementChild, list=page.querySelector('[data-list]');
  const by=selector=>page.querySelector(selector);
  const menu=by('[data-menu]'), search=by('[data-search]');
  let menuId;
  function render() {
    menu.hidden=true;
    const all=records.list(), months=[...new Set(all.map(i=>i.date.slice(0,7)))].sort().reverse();
    if(!months.includes(period)) period='';
    by('[data-period]').innerHTML='<option value="">Все месяцы</option>'+months.map(m=>{
      const date=new Date(m+'-01T12:00:00'), name=date.toLocaleString('ru-RU',{month:'long'});
      return `<option value="${esc(m)}">${esc(name[0].toUpperCase()+name.slice(1)+' '+date.getFullYear())}</option>`;
    }).join('');
    by('[data-period]').value=period;
    const monthly=all.filter(i=>i.date.startsWith(period));
    const total=kind=>monthly.filter(i=>i.type===kind).reduce((sum,i)=>sum+Math.round(i.amount*100),0)/100;
    const income=total('income'),expense=total('expense');
    by('.finance-metrics').innerHTML=[['Доходы',income,'income'],['Расходы',expense,'expense'],['Прибыль',income-expense,'analytics']].map(([label,value,key])=>
      `<section class="bd-panel finance-metric" data-tone="${key==='expense'||value<0?'expense':'income'}">${icon(key)}<div>${label}<strong>${currency.format(value)}</strong></div></section>`).join('');
    const items=monthly.filter(i=>(!type||type===i.type)&&(!category||category===i.category)&&
      [i.title,i.category,i.notes].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase())))
      .sort((a,b)=>b.date.localeCompare(a.date));
    current=Math.min(current,Math.max(1,Math.ceil(items.length/size)));
    const visible=items.slice((current-1)*size,current*size);
    list.innerHTML=`<div class="bd-panel"><div class="bd-scroll"><table class="bd-table"><thead><tr><th><input type="checkbox" data-all aria-label="Выбрать страницу"></th>
      ${['Дата','Название','Категория','Тип','Сумма','Действия'].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>
      ${visible.map(i=>`<tr data-id="${esc(i.id)}"><td><input type="checkbox" data-select aria-label="Выбрать операцию" ${selected.has(i.id)?'checked':''}></td>
      <td>${esc(displayDate(i.date))}</td><td><button class="finance-name" data-view>${esc(i.title)}</button></td><td>${esc(i.category||'—')}</td>
      <td><span class="bd-pill ${i.type==='income'?'bd-pill--success':'bd-pill--danger'}">${operationTypes[i.type]}</span></td>
      <td data-tone="${esc(i.type)}">${i.type==='income'?'+':'−'} ${currency.format(i.amount)}</td>
      <td><button class="bd-button" data-more aria-label="Действия с операцией">•••</button></td></tr>`).join('')}</tbody></table></div>
      ${items.length?'':'<p class="bd-empty">Операций не найдено</p>'}
      <footer class="bd-table-footer">${pager(current,size,items.length)}</footer></div>`;
    const sizes=by('[data-page-size]'); sizes.insertAdjacentHTML('afterbegin','<option>8</option>'); sizes.value=size;
    const checked=visible.filter(i=>selected.has(i.id)).length;
    by('[data-all]').checked=checked>0&&checked===visible.length;by('[data-all]').indeterminate=checked>0&&checked<visible.length;by('[data-all]').disabled=!visible.length;
    by('[data-filter]').setAttribute('aria-pressed',String(Boolean(type||category)));
  }
  by('[data-period]').onchange=e=>{period=e.target.value;current=1;render();};
  search.oninput=()=>{current=1;render();};
  by('[data-filter]').onclick=()=>showDialog(page,{title:'Фильтры операций',
    content:`<label class="bd-field">Тип<select class="bd-input" name="type"><option value="">Все типы</option>${Object.entries(operationTypes).map(([k,v])=>`<option value="${k}" ${type===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <label class="bd-field">Категория<select class="bd-input" name="category"><option value="">Все категории</option>${[...new Set(records.list().map(i=>i.category).filter(Boolean))].map(v=>`<option ${category===v?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`,
    submitLabel:'Применить',onSubmit(data){type=data.get('type');category=data.get('category');current=1;return render;}});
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
        period=entry.date.slice(0,7); current=1; search.value=''; type=''; category='';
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
  list.onclick = event => {
    const el=event.target;
    const step=el.closest('[data-page]');
    if(step){current=Number(step.dataset.page);render();return;}
    const row=el.closest('[data-id]');
    if(el.matches('[data-all],[data-select]')){
      const ids=row?[row.dataset.id]:[...list.querySelectorAll('tr[data-id]')].map(r=>r.dataset.id);
      ids.forEach(id=>el.checked?selected.add(id):selected.delete(id)); render();return;
    }
    if(!row)return;
    const item=records.list().find(i=>i.id===row.dataset.id);
    const more=el.closest('[data-more]');
    if(more){
      menuId=item.id;menu.hidden=false;
      const r=more.getBoundingClientRect();
      menu.style.left=Math.max(4,r.right-menu.offsetWidth)+'px';
      menu.style.top=(r.bottom+menu.offsetHeight>innerHeight?r.top-menu.offsetHeight:r.bottom)+'px';
      menu.firstElementChild.focus();return;
    }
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
  list.onchange=e=>{if(e.target.matches('[data-page-size]')){size=Number(e.target.value);current=1;render();}};
  menu.onclick=e=>{
    const button=e.target.closest('button');if(!button)return;
    const item=records.list().find(i=>i.id===menuId);menu.hidden=true;
    if(item) (button.hasAttribute('data-edit')?edit:remove)(item);
  };
  function outside(e){if(!menu.contains(e.target)&&!e.target.closest('[data-more]'))menu.hidden=true;}
  function escape(e){if(e.key==='Escape')menu.hidden=true;}
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  render();
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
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
