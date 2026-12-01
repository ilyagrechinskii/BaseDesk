import { clientsMock } from './pages/clients/clients.mock.js';
import { sections } from './pages/home/sections.js';
import { mockRecords } from './mock-records.js';

const DEMO_ORGANIZATION_ID = '11111111-1111-4111-8111-111111111111';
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
      return { workspace: { id: userId, name: 'Основное' }, membership: { userId, role: 'owner' }, organization: { name: 'BaseDesk' },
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
      let result = value.sections.find(item => item.key === key);
      if (!result) {
        result = section(key, value.sections.length);
        value.sections.push(result);
      }
      result.enabled = true;
      localStorage.setItem(storageKey, JSON.stringify(value));
      return result;
    },
    disconnectSection(_, key) {
      const value = current();
      const result = value.sections.find(item => item.key === key);
      result.enabled = false;
      localStorage.setItem(storageKey, JSON.stringify(value));
      return result;
    },
    records(workspaceId, resource) {
      const seed = clientsMock.map(row => ({ ...row, id: String(row.id) }));
      const store = mockRecords(workspaceId, resource, userId === demoSession.userId ? seed : []);
      return { ...store,
        create: input => store.create({ ...input, createdAt: new Date().toISOString() }),
        update: (id,input) => store.update(id,{ ...store.list().find(row => row.id === id), ...input }),
        get: id => store.list().find(row => row.id === id) };
    },
  };
}
