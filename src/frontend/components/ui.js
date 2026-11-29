export function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}

export const brand = `
  <span class="bd-brand">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2 3 7v10l9 5 9-5V7L12 2Zm0 10L3 7m9 5 9-5m-9 5v10"/>
      <path d="m12 12 9-5v10l-9 5Z" fill="currentColor"/>
    </svg>
    BaseDesk
  </span>`;

const paths = {
  chevronDown: '<path d="m5 9 7 7 7-7"/>',
  funnel: '<path d="M3 4h18l-7 8v8l-4-2v-6z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/>',
  income: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8m-4 4 4-4 4 4"/>',
  expense: '<path d="M12 3v17m-7-7 7 7 7-7"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M9 15h12"/>',
  kanban: '<rect x="3" y="3" width="13" height="15" rx="2"/><rect x="8" y="7" width="13" height="15" rx="2" fill="var(--bd-surface)"/>',
  edit: '<path d="m4 16-1 5 5-1L20 8a2 2 0 0 0-4-4L4 16Zm10-10 4 4"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  clients: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-18a4 4 0 0 1 0 8m5 10v-2a5 5 0 0 0-4-5"/>',
  orders: '<rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  warehouse: '<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 20V12M3 7l9 5 9-5"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  finances: '<path d="M20 8V5H6a3 3 0 0 0 0 6h14v9H6a3 3 0 0 1-3-3V8m17 6h-5v3h5"/>',
  analytics: '<path d="M3 21h18M5 18V9h3v9m3 0V5h3v13m3 0V2h3v16"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 2-.6 3.1-2 .9L4.5 5 2 9l2.3 2v2L2 15l2.5 4 2.9-1 2 .9.6 3.1h4l.6-3.1 2-.9 2.9 1 2.5-4-2.3-2v-2L22 9l-2.5-4-2.9 1-2-.9L14 2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M19 12H5m7 7-7-7 7-7"/>',
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 12a2 2 0 0 0 4 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  filter: '<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
};

export function icon(name) {
  return `<svg class="bd-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] ?? ''}</svg>`;
}

export function showDialog(root, { title, content, submitLabel, onSubmit, onClose, submitClass = 'bd-button--primary' }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bd-dialog';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `
    <form class="bd-dialog__form">
      <header class="bd-dialog__header">
        <h2>${escapeHtml(title)}</h2>
        <button class="bd-button bd-button--icon" type="button" data-close aria-label="Закрыть окно">${icon('close')}</button>
      </header>
      <div class="bd-dialog__body">${content}
        <p class="bd-error" role="alert" hidden></p>
      </div>
      <footer class="bd-dialog__footer">
        <button class="bd-button" type="button" data-close>${onSubmit ? 'Отмена' : 'Закрыть'}</button>
        ${onSubmit ? `<button class="bd-button ${submitClass}" type="submit">${escapeHtml(submitLabel)}</button>` : ''}
      </footer>
    </form>`;
  root.append(dialog);
  const form = dialog.querySelector('form');
  const error = dialog.querySelector('.bd-error');
  const submit = dialog.querySelector('[type="submit"]');
  const controller = new AbortController();
  let busy = false;

  dialog.querySelectorAll('[data-close]').forEach(button => button.onclick = () => dialog.close());
  dialog.addEventListener('cancel', event => {
    if (busy) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    controller.abort();
    dialog.remove();
    onClose?.();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!onSubmit || busy) return;
    busy = true;
    error.hidden = true;
    const values = new FormData(form);
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    submit.textContent = 'Подождите…';
    try {
      const next = await onSubmit(values, controller.signal);
      if (dialog.open) dialog.close();
      if (root.isConnected) next?.();
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
    } finally {
      busy = false;
      controls.forEach(control => { control.disabled = false; });
      submit.textContent = submitLabel;
    }
  });
  dialog.showModal();
  return dialog;
}

export function pager(page, size, total) {
  const count = Math.max(1, Math.ceil(total / size));
  return `<span>${total ? `Показано ${(page - 1) * size + 1}–${Math.min(page * size, total)} из ${total}` : 'Нет записей'}</span>
    <div class="bd-pager">
      <button class="bd-button bd-button--icon" type="button" data-page="${page - 1}" aria-label="Предыдущая страница" ${page === 1 ? 'disabled' : ''}>‹</button>
      <span class="bd-page-number" aria-current="page">${page}</span>
      <button class="bd-button bd-button--icon" type="button" data-page="${page + 1}" aria-label="Следующая страница" ${page === count ? 'disabled' : ''}>›</button>
      <select class="bd-input" data-page-size aria-label="Записей на странице">${[10, 25, 50].map(value =>
        `<option ${value === size ? 'selected' : ''}>${value}</option>`).join('')}</select>
    </div>`;
}
