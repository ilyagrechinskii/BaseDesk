import { escapeHtml as esc, icon } from '../../components/ui.js';
import { workspaceRole } from '../../components/sidebar.js';
import { sections as catalog } from '../home/sections.js';
import { remindersEnabled, setRemindersEnabled } from '../../task-deadlines.mjs';

export function mountSettings(root, { context, session, setSectionEnabled, onSignOut, signal }) {
  const { organization, sections, workspace } = context;
  const role = workspaceRole(context.membership, session);
  const addressName = session.email.split('@')[0];
  const displayName = session.name || addressName.split(/[._-]+/).filter(Boolean)
    .map(word => word[0].toLocaleUpperCase() + word.slice(1)).join(' ') || session.email;
  const initials = displayName.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toLocaleUpperCase();
  const active = new Set(sections.filter(item => item.enabled !== false).map(item => item.key));
  const row = (key, section) => `<li class="bd-settings__row">
    <span class="bd-settings__icon">${icon(key)}</span>
    <div><strong>${esc(section.title)}</strong><p class="bd-muted">${esc(section.desc)}</p></div>
    ${active.has(key) ? `<span class="bd-settings__section-actions"><span class="bd-pill bd-pill--success">Подключён</span><button type="button" class="bd-button" data-disconnect="${esc(key)}">Отключить</button></span>`
      : `<button type="button" class="bd-button" data-connect="${esc(key)}">Подключить</button>`}
  </li>`;

  root.innerHTML = `<section class="bd-page bd-settings">
    <header class="bd-page-header"><div class="bd-page-header__main">
      <h1>Настройки</h1><p class="bd-muted">Управление профилем, организацией и параметрами приложения</p>
    </div></header>
    <div class="bd-settings__grid">
      <section class="bd-panel bd-settings__panel">
        <h2>Профиль</h2>
        <div class="bd-settings__identity">
          <span class="bd-settings__avatar" aria-hidden="true">${esc(initials)}</span>
          <div><strong>${esc(displayName)}</strong><p class="bd-muted">${icon('mail')}${esc(session.email)}</p>
          <p class="bd-muted">${icon('clients')}${esc(role)}</p></div>
        </div>
      </section>
      <section class="bd-panel bd-settings__panel">
        <h2>Организация</h2>
        <div class="bd-settings__identity">
          ${organization.logo ? `<img class="bd-settings__logo" src="${esc(organization.logo)}" alt="">`
            : `<span class="bd-settings__icon bd-settings__logo">${icon('warehouse')}</span>`}
          <div><strong>${esc(organization.name)}</strong>
          <p class="bd-muted">${icon('layers')}Рабочее пространство «${esc(workspace.name || 'Основное')}»</p>
          <p class="bd-muted">${icon('clients')}${esc(role)}</p></div>
        </div>
      </section>
    </div>
    <section class="bd-panel bd-settings__panel">
      <h2>Подключённые разделы</h2>
      <p class="bd-muted">Бизнес-разделы рабочего пространства</p>
      <ul class="bd-settings__sections">${Object.entries(catalog).map(([key, section]) => row(key, section)).join('')}</ul>
      <p class="bd-error" data-settings-error role="alert" hidden></p>
    </section>
    <div class="bd-settings__grid bd-settings__grid--preferences">
      <section class="bd-panel bd-settings__panel">
        <h2>Уведомления</h2>
        <label class="bd-settings__row bd-settings__reminders">
          <span class="bd-settings__icon">${icon('bell')}</span>
          <span><strong>Напоминания о задачах</strong><span class="bd-muted">За сутки до срока выполнения задачи.</span></span>
          <input type="checkbox" role="switch" class="bd-settings__switch" data-reminders
            aria-label="Напоминания о задачах" ${remindersEnabled(session.userId) ? 'checked' : ''}>
        </label>
        <p class="bd-muted bd-settings__note">Уведомления доступны при запущенном приложении.</p>
      </section>
      <section class="bd-panel bd-settings__panel bd-settings__account">
        <h2>Аккаунт</h2>
        <p class="bd-muted">Завершение текущего сеанса работы.</p>
        <button type="button" class="bd-button bd-settings__logout" data-logout>${icon('arrow')}Выйти из аккаунта</button>
      </section>
    </div>
  </section>`;

  const error = root.querySelector('[data-settings-error]');
  const buttons = [...root.querySelectorAll('[data-connect], [data-disconnect]')];
  for (const button of buttons) {
    button.onclick = async () => {
      buttons.forEach(item => { item.disabled = true; });
      error.hidden = true;
      try {
        await setSectionEnabled(button.dataset.connect ?? button.dataset.disconnect, Boolean(button.dataset.connect), signal);
      } catch (failure) {
        if (signal.aborted) return;
        error.textContent = failure.message;
        error.hidden = false;
        buttons.forEach(item => { item.disabled = false; });
      }
    };
  }
  root.querySelector('[data-reminders]').onchange = event => setRemindersEnabled(session.userId, event.target.checked);
  root.querySelector('[data-logout]').onclick = onSignOut;
}
