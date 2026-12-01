import { brand, escapeHtml, icon } from './ui.js';

const main = { key: 'home', title: 'Главная' };
const settings = { key: 'settings', title: 'Настройки' };
const global = [{ key: 'finances', title: 'Финансы' }, { key: 'analytics', title: 'Аналитика' }];

export function workspaceRole(membership, session) {
  const role = membership?.userId?.toLowerCase() === session.userId?.toLowerCase() ? membership?.role : null;
  return { owner: 'Владелец', employee: 'Сотрудник' }[String(role).toLowerCase()] || 'Роль не указана';
}

export function renderSidebar({ organization, sections, membership }, session, route) {
  const roleName = workspaceRole(membership, session);
  function link({ key, title }) {
    return `<a href="#${escapeHtml(key)}" ${(key === route || (key === 'home' && sections.some(item => item.key === route))) ? 'aria-current="page"' : ''}>${icon(key)}${escapeHtml(title)}</a>`;
  }

  return `<aside class="bd-sidebar">
    ${brand}
    <nav aria-label="Рабочее пространство">${[main, ...global].map(link).join('')}</nav>
    <div class="bd-sidebar__footer">
      <nav aria-label="Аккаунт">${link(settings)}</nav>
      <div class="bd-account bd-panel">
        ${organization.logo ? `<img alt="" src="${escapeHtml(organization.logo)}">` :
          `<span class="bd-account__initial">${escapeHtml(organization.name.charAt(0).toUpperCase())}</span>`}
        <div>
          <strong title="${escapeHtml(organization.name)}">${escapeHtml(organization.name)}</strong>
          <small class="bd-muted" title="${escapeHtml(session.email)}">${escapeHtml(session.email)}</small>
          <small class="bd-muted">${roleName}</small>
        </div>
      </div>
    </div>
  </aside>`;
}
