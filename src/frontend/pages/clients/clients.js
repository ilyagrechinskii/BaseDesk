import { escapeHtml as esc, icon, pager, showDialog } from '../../components/ui.js';
const TEMPLATE = `
<section class="clients-page">
  <!-- Только содержимое раздела. Общий Sidebar подключается на уровне приложения. -->
  <div class="clients">
    <header class="head">
      <button class="back" type="button" aria-label="Назад" data-back><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>
      <div class="head__text">
        <h1 class="title">Клиенты</h1>
        <p class="subtitle">Контакты, история взаимодействий и заметки.</p>
      </div>
      <div class="head__actions">
        <button class="bd-button bd-button--primary" type="button" data-add>${icon('plus')}Добавить</button>
      </div>
    </header>

    <div class="bd-toolbar bd-panel bd-record-toolbar">
      <span class="bd-record-toolbar__label">${icon('table')}Таблица</span>
      <div class="bd-record-toolbar__controls">
        <label class="bd-field-icon bd-record-search">${icon('search')}<input class="bd-input" data-role="search" type="search" placeholder="Поиск по клиентам…" aria-label="Поиск по клиентам"></label>
        <button class="bd-button" type="button" data-filters aria-expanded="false" aria-controls="client-filters">${icon('filter')}Фильтры</button>
      </div>
    </div>

    <label class="bd-toolbar bd-panel" id="client-filters" data-role="filters" hidden>
      Контакты
      <select class="bd-input" data-role="contact-filter">
        <option value="">Все клиенты</option>
        <option value="email">С электронной почтой</option>
        <option value="phone">С телефоном</option>
        <option value="none">Без контактов</option>
      </select>
    </label>
    <section class="card">
      <div class="bd-empty" data-role="load-state" hidden>
        <p role="status"></p>
        <button type="button" class="bd-button" data-role="retry" hidden>Повторить</button>
      </div>
      <div class="table-wrap" data-role="table-wrap">
      <table data-role="clients-table">
        <thead>
          <tr>
            <th scope="col">Компания / Имя</th>
            <th scope="col">Контакты</th>
            <th scope="col">Последний контакт</th>
            <th scope="col">Ответственный</th>
            <th scope="col" class="col-actions" aria-label="Действия">Действия</th>
          </tr>
        </thead>
        <tbody data-role="clients-body"></tbody>
      </table>
      </div>

      <div class="empty" data-role="empty-state" hidden>
        <h2 class="empty__title" data-role="empty-title">Клиентов пока нет</h2>
        <p class="empty__text" data-role="empty-text">Добавьте первого клиента, чтобы он появился в списке.</p>
        <button class="bd-button bd-button--primary" type="button" data-role="empty-add" data-add>${icon('plus')}Добавить клиента</button>
      </div>

      <footer class="foot" data-role="foot"></footer>
    </section>
  </div>

  <div class="menu" data-role="row-menu" role="menu" hidden>
    <button class="menu__item" role="menuitem" type="button" data-action="view"><svg viewBox="0 0 24 24"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2"/></svg>Просмотр</button>
    <button class="menu__item" role="menuitem" type="button" data-action="edit"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>Редактировать</button>
    <button class="menu__item" role="menuitem" type="button" data-action="delete"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Удалить</button>
  </div>
  <div class="toast" data-role="toast" role="status" aria-live="polite"></div>


</section>
`;

export function mountClientsPage(root, { data, records, onBack, viewState = {} } = {}) {
  root.innerHTML = TEMPLATE;
  const page = root.querySelector(".clients-page");
  const find = role => root.querySelector(`[data-role="${role}"]`);
  const cleanups = [];
  function listen(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    cleanups.push(() => target.removeEventListener(event, handler, options));
  }
  let all = Array.isArray(data?.clients) ? data.clients.map(client => ({ ...client })) : [];
  var body = find("clients-body");
  var table = find("table-wrap");
  var empty = find("empty-state");
  var foot = find("foot");
  const controller = new AbortController();
  const loadState = find('load-state');
  const retry = find('retry');
  let loading = false;
  let loadError = '';
  let opening = false;
  let { currentPage = 1, pageSize = 10 } = viewState;
  find('search').value = viewState.query ?? '';
  find('contact-filter').value = viewState.contact ?? '';
  find('filters').hidden = !viewState.showFilters;
  page.querySelector('[data-filters]').setAttribute('aria-expanded', String(Boolean(viewState.showFilters)));

  function filtered() {
    const query = find('search').value.trim().toLowerCase();
    const contact = find('contact-filter').value;
    return all.filter(client => [client.name, client.phone, client.email]
      .some(value => value?.toLowerCase().includes(query)) &&
      (!contact || (contact === 'none' ? !client.phone && !client.email : Boolean(client[contact]))));
  }
  var menu = find("row-menu");
  var toast = find("toast");
  var activeBtn = null, activeClient = null, toastTimer;

  var COLORS = [["#dbeafe","#1d4ed8"],["#e4e0fb","#5b3fd0"],["#d9f5e5","#15803d"],["#fde6d3","#c2570c"],["#fbdcec","#be185d"]];
  var ICON_PHONE = '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>';
  var ICON_MAIL = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  var ICON_DOTS = '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';

  function formatDate(value) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return match ? match[3] + '.' + match[2] + '.' + match[1] : '—';
  }

  function render() {
    const matches = filtered();
    currentPage = Math.min(currentPage, Math.max(1, Math.ceil(matches.length / pageSize)));
    Object.assign(viewState, { currentPage, pageSize, query: find('search').value, contact: find('contact-filter').value });
    const offset = (currentPage - 1) * pageSize;
    const list = matches.slice(offset, offset + pageSize);
    loadState.hidden = !loading && !loadError;
    loadState.querySelector('p').textContent = loadError || 'Загружаем клиентов…';
    retry.hidden = !loadError;
    root.querySelectorAll('[data-add]').forEach(button => { button.disabled = loading || Boolean(loadError); });
    closeMenu(false);
    var has = list.length > 0;
    table.hidden = !has;
    foot.hidden = !has;
    empty.hidden = has || !loadState.hidden;
    if (!has) {
      var searching = all.length > 0;
      find("empty-title").textContent = searching ? "Ничего не найдено" : "Клиентов пока нет";
      find("empty-text").textContent = searching ? "Попробуйте изменить запрос." : "Добавьте первого клиента, чтобы он появился в списке.";
      find("empty-add").hidden = searching;
    }
    foot.innerHTML = pager(currentPage, pageSize, matches.length);
    body.innerHTML = list.map(function (c, i) {
      var col = COLORS[i % COLORS.length];
      return '<tr data-id="' + esc(c.id) + '">' +
        '<td><div class="who"><span class="avatar" style="background:' + col[0] + ';color:' + col[1] + '">' + esc(c.initials ?? c.name.charAt(0)) + '</span>' +
        '<div><button type="button" class="who__name bd-record-link">' + esc(c.name) + '</button><div class="who__sub">Клиент с ' + esc(c.since ?? (c.createdAt ? c.createdAt.slice(0, 4) : "—")) + '</div></div></div></td>' +
        '<td><div class="contacts"><span class="contact">' + ICON_PHONE + esc(c.phone ?? "—") + '</span>' +
        '<span class="contact">' + ICON_MAIL + esc(c.email ?? "—") + '</span></div></td>' +
        '<td class="last-contact">' + esc(formatDate(c.lastContact)) + '</td>' +
        '<td><span class="owner">' + (c.owner ? '<span class="owner__avatar">' + esc(c.owner.charAt(0)) + '</span><span>' + esc(c.owner) + '</span>' : '—') + '</span></td>' +
        '<td class="col-actions"><button type="button" class="row-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Действия: ' + esc(c.name) + '">' + ICON_DOTS + '</button></td></tr>';
    }).join("");
  }

  listen(body, "click", function (e) {
    var btn = e.target.closest(".row-menu-btn");
    const row = e.target.closest('tr[data-id]');
    if (!row || e.target.closest('input')) return;
    const client = all.find(item => String(item.id) === row.dataset.id);
    if (!client) return;
    if (!btn) {
      openRecord('view', client);
      return;
    }
    e.stopPropagation();
    var same = activeBtn === btn;
    closeMenu(false);
    if (!same) openMenu(btn, client);
  });

  function openMenu(btn, client) {
    activeBtn = btn; activeClient = client;
    btn.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    var r = btn.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
    var top = r.bottom + 4;
    if (top + mh > window.innerHeight - 8) top = r.top - mh - 4;
    menu.style.top = Math.max(8, top) + "px";
    menu.style.left = Math.max(8, r.right - mw) + "px";
    menu.querySelector(".menu__item").focus();
  }
  function closeMenu(returnFocus) {
    if (!activeBtn) return;
    menu.hidden = true;
    activeBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) activeBtn.focus();
    activeBtn = activeClient = null;
  }

  function say(text) {
    toast.textContent = text;
    toast.classList.add("toast--show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("toast--show"); }, 2200);
  }

  listen(menu, "click", function (e) {
    var item = e.target.closest("[data-action]");
    if (!item || !activeClient) return;
    const client = activeClient;
    closeMenu(true);
    openRecord(item.dataset.action, client);
  });
  listen(page, "click", function (e) {
    if (e.target.closest('[data-add]')) editRecord();
    if (e.target.closest('[data-back]')) onBack?.();
    const filters = e.target.closest('[data-filters]');
    if (filters) {
      const panel = find('filters');
      panel.hidden = !panel.hidden;
      filters.setAttribute('aria-expanded', String(!panel.hidden));
      viewState.showFilters = !panel.hidden;
    }
    closeMenu(false);
  });
  listen(document, "pointerdown", function (e) {
    if (activeBtn && !menu.contains(e.target) && !activeBtn.contains(e.target)) closeMenu(false);
  });
  listen(menu, "keydown", function (e) {
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); closeMenu(true); }
    else if (e.key === "Tab") closeMenu(false);
    else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (index + (e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    }
  });
  listen(window, "resize", function () { closeMenu(false); });
  listen(window, "scroll", function () { closeMenu(false); }, true);

  for (const role of ['search', 'contact-filter']) {
    listen(find(role), 'input', () => { currentPage = 1; render(); });
  }
  listen(foot, 'click', event => {
    const target = event.target.closest('[data-page]');
    if (target) { currentPage = Number(target.dataset.page); render(); }
  });
  listen(foot, 'change', event => {
    if (!event.target.matches('[data-page-size]')) return;
    pageSize = Number(event.target.value);
    currentPage = 1;
    render();
  });

  async function load() {
    loading = true;
    loadError = '';
    render();
    try {
      all = await records.list(controller.signal);
    } catch (error) {
      loadError = error.message;
    } finally {
      loading = false;
      if (!controller.signal.aborted) render();
    }
  }

  function editRecord(client) {
    if (loading || loadError) return;
    showDialog(page, {
      title: client ? 'Редактировать клиента' : 'Новый клиент',
      submitLabel: client ? 'Сохранить изменения' : 'Добавить клиента',
      content:
        '<label class="bd-field"><span>Имя или название компании <b class="bd-required">*</b></span><input class="bd-input" name="name" maxlength="160" required placeholder="Например, ООО Ромашка" value="' + esc(client?.name) + '"></label>' +
        '<label class="bd-field">Телефон<input class="bd-input" name="phone" type="tel" maxlength="32" placeholder="+7 (___) ___-__-__" value="' + esc(client?.phone) + '"></label>' +
        '<label class="bd-field">Электронная почта<input class="bd-input" name="email" type="email" maxlength="254" placeholder="example@mail.ru" value="' + esc(client?.email) + '"></label>' +
        '<label class="bd-field">Последний контакт<input class="bd-input" name="lastContact" type="date" value="' + esc(client?.lastContact) + '"></label>' +
        '<label class="bd-field">Ответственный<input class="bd-input" name="owner" maxlength="160" value="' + esc(client?.owner) + '"></label>' +
        '<label class="bd-field">Заметки<textarea class="bd-input" name="notes" maxlength="2000" placeholder="Дополнительная информация о клиенте…">' + esc(client?.notes) + '</textarea></label>',
      validate(values) {
        const errors = {};
        const name = String(values.get('name') ?? '').trim();
        const phone = String(values.get('phone') ?? '').trim();
        const email = String(values.get('email') ?? '').trim();
        if (!name) errors.name = 'Введите имя или название компании.';
        else if (name.length < 2) errors.name = 'Введите минимум два символа.';
        if (phone && (phone.replace(/\D/g, '').length < 10 || !/^[+\d\s()-]+$/.test(phone))) {
          errors.phone = 'Введите корректный номер телефона.';
        }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.email = 'Введите корректный адрес электронной почты.';
        }
        return errors;
      },
      async onSubmit(values, signal) {
        const payload = Object.fromEntries([...values].map(([key, value]) => [key, value.trim() || null]));
        if (!payload.name) throw new Error('Введите имя или название компании.');
        let saved;
        if (records) saved = await (client ? records.update(client.id, payload, signal) : records.create(payload, signal));
        else saved = { ...client, id: client?.id ?? crypto.randomUUID(), ...payload, createdAt: client?.createdAt ?? new Date().toISOString() };
        all = [...all.filter(item => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        render();
        say('Данные успешно сохранены.');
      },
    });
  }

  async function openRecord(action, summary) {
    if (opening) return;
    opening = true;
    try {
      const client = records ? await records.get(summary.id, controller.signal) : summary;
      if (controller.signal.aborted) return;
      if (action === 'edit') editRecord(client);
      if (action === 'view') {
        showDialog(page, {
          title: 'Просмотр клиента',
          content: '<dl class="bd-details">' + [
            ['Имя или название компании', client.name], ['Телефон', client.phone],
            ['Электронная почта', client.email], ['Последний контакт', formatDate(client.lastContact)], ['Ответственный', client.owner], ['Клиент с', client.since ?? client.createdAt?.slice(0, 4)], ['Заметки', client.notes],
          ].map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + esc(value || '—') + '</dd></div>').join('') + '</dl>',
          submitLabel: 'Редактировать',
          onSubmit: () => () => editRecord(client),
        });
      }
      if (action === 'delete') {
        showDialog(page, {
          title: 'Удаление записи',
          danger: true,
          content: '<h3>Удалить клиента?</h3><p class="bd-muted">Запись «' + esc(client.name) + '» будет удалена. Это действие нельзя отменить.</p>',
          submitLabel: 'Удалить',
          submitClass: 'bd-button--danger',
          async onSubmit(_, signal) {
            if (records) await records.delete(client.id, signal);
            all = all.filter(item => item.id !== client.id);
            render();
            say('Клиент удалён.');
          },
        });
      }
    } catch (error) {
      if (!controller.signal.aborted) say(error.message);
    } finally {
      opening = false;
    }
  }

  listen(retry, 'click', load);
  if (records) load();
  else render();
  return function unmountClientsPage() {
    controller.abort();
    closeMenu(false);
    clearTimeout(toastTimer);
    cleanups.forEach(cleanup => cleanup());
    root.replaceChildren();
  };
}
