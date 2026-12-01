import { brand, escapeHtml, icon } from './ui.js';

const main = { key: 'home', title: 'Главная' };
const settings = { key: 'settings', title: 'Настройки' };
const global = [{ key: 'finances', title: 'Финансы' }, { key: 'analytics', title: 'Аналитика' }];

export function workspaceRole(membership, session) {
  const role = membership?.userId?.toLowerCase() === session.userId?.toLowerCase() ? membership?.role : null;
  return { owner: 'Владелец', employee: 'Сотрудник' }[String(role).toLowerCase()] || 'Роль не указана';
}

export function renderSidebar({ organization, sections, membership }, session, route, sectionsExpanded) {
  const roleName = workspaceRole(membership, session);
  const enabled = sections.filter(section => section.enabled !== false);
  const groupActive = enabled.some(section => section.key === route);
  const expanded = sectionsExpanded ?? groupActive;
  function link({ key, title }) {
    return `<a href="#${escapeHtml(key)}" ${(key === route) ? 'aria-current="page"' : ''}>${icon(key)}${escapeHtml(title)}</a>`;
  }

  return `<aside class="bd-sidebar">
    ${brand}
    <nav class="bd-sidebar__nav" aria-label="Рабочее пространство">
      ${link(main)}
      <div class="bd-sidebar__group">
        <button class="bd-sidebar__sections-toggle" type="button" aria-controls="sidebar-sections"
          aria-expanded="${expanded}" ${groupActive ? 'data-group-active' : ''}>
          ${icon('layers')}<span>Ваши разделы</span>${icon('chevronDown')}
        </button>
        <div class="bd-sidebar__sections" id="sidebar-sections" ${expanded ? '' : 'inert'}>
          <div class="bd-sidebar__sections-links">
            ${enabled.length ? enabled.map(link).join('') : link({ key: 'settings', title: 'Подключить разделы' })}
          </div>
        </div>
      </div>
      ${global.map(link).join('')}
    </nav>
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
