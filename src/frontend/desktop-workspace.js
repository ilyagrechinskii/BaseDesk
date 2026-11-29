import { clientsMock } from './pages/clients/clients.mock.js';
import { sections } from './pages/home/sections.js';
import { mockRecords } from './mock-records.js';

const DEMO_ORGANIZATION_ID = '11111111-1111-4111-8111-111111111111';
const DEMO_CLIENT_ID = '33333333-3333-4333-8333-333333333333';
const DEMO_TIMESTAMP = '2026-10-26T09:00:00Z';

const DEMO_TASKS = [
  ['Связаться с новым клиентом', 'Александр', 'high', '2026-11-02', 'todo', DEMO_CLIENT_ID],
  ['Подготовить коммерческое предложение', 'Наталья', 'medium', '2026-11-05', 'inProgress', DEMO_CLIENT_ID],
  ['Проверить остатки товаров', 'Дмитрий', 'high', '2026-10-31', 'done', null],
  ['Обновить информацию о заказах', 'Андрей', 'medium', '2026-11-04', 'inProgress', null],
  ['Согласовать условия поставки', 'Александр', 'high', '2026-11-08', 'todo', DEMO_CLIENT_ID],
  ['Подготовить отчёт за неделю', 'Илья', 'low', '2026-11-09', 'todo', null],
  ['Проверить оплату заказов', 'Дмитрий', 'medium', '2026-11-06', 'inProgress', null],
  ['Заказать расходные материалы', 'Никита', 'low', '2026-11-10', 'done', null],
].map(([title, assignee, priority, dueDate, status, clientId], index) => ({
  id: `44444444-4444-4444-8444-${String(index + 1).padStart(12, '0')}`,
  organizationId: DEMO_ORGANIZATION_ID,
  clientId,
  title,
  description: null,
  status,
  dueDate,
  assignee,
  priority,
  createdAt: DEMO_TIMESTAMP,
  updatedAt: DEMO_TIMESTAMP,
}));


export const demoSession = { userId: DEMO_ORGANIZATION_ID, email: 'demo@basedesk.local' };

function section(key, position) {
  return { key, title: sections[key].title, position };
}

export function desktopWorkspace(userId) {
  const storageKey = 'basedesk.desktop.workspace.' + userId;
  function current() {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const context = JSON.parse(saved);
      // Older local workspaces were created and keyed by their owner's user ID.
      if (!context.membership && context.workspace.id === userId) context.membership = { userId, role: 'owner' };
      return context;
    }
    if (userId === demoSession.userId) {
      return { workspace: { id: userId }, membership: { userId, role: 'owner' }, organization: { name: 'BaseDesk' },
        sections: Object.keys(sections).map(section) };
    }
    throw Object.assign(new Error('Организация ещё не создана'), { status: 404 });
  }
  return {
    current,
    createOrganization({ name, description, logo, sectionKeys }) {
      const value = { workspace: { id: userId }, membership: { userId, role: 'owner' }, organization: { name, description, logo },
        sections: sectionKeys.map(section) };
      localStorage.setItem(storageKey, JSON.stringify(value));
      return value;
    },
    connectSection(_, key) {
      const value = current();
      const result = section(key, value.sections.length);
      value.sections.push(result);
      localStorage.setItem(storageKey, JSON.stringify(value));
      return result;
    },
    records(workspaceId, resource) {
      const seed = resource === 'clients' ? clientsMock.map(row => ({ ...row, id: String(row.id) })) : DEMO_TASKS;
      const store = mockRecords(workspaceId, resource, userId === demoSession.userId ? seed : []);
      return { ...store,
        create: input => store.create({ ...input, createdAt: new Date().toISOString() }),
        update: (id,input) => store.update(id,{ ...store.list().find(row => row.id === id), ...input }),
        get: id => store.list().find(row => row.id === id) };
    },
  };
}
