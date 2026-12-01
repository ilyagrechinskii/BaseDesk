import { apiBaseUrl } from './api-config.mjs';
import { ApiError, sendJson } from './api-transport.mjs';
export { ApiError };

function segment(value) {
  if (typeof value !== 'string' || !value.trim() || ['.', '..'].includes(value)) throw new TypeError('Требуется идентификатор.');
  return encodeURIComponent(value);
}

export function createApi(token, onUnauthorized) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    signal?.throwIfAborted();
    const input = { method, path, body, token };
    const bridge = globalThis.baseDeskApi;
    if (!bridge?.requestJson) {
      try {
        return await sendJson(apiBaseUrl(globalThis.baseDeskConfig?.apiBaseUrl), input, signal);
      } catch (error) {
        if (error.status === 401) onUnauthorized?.();
        throw error;
      }
    }
    const id = crypto.randomUUID();
    const abort = () => bridge.cancelRequest(id);
    signal?.addEventListener('abort', abort, { once: true });
    try {
      const result = await bridge.requestJson(id, input);
      signal?.throwIfAborted();
      if (!result.ok) {
        if (result.error.status === 401) onUnauthorized?.();
        throw new ApiError(result.error.message, result.error);
      }
      return result.value;
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof ApiError) throw error;
      throw new ApiError('Не удалось связаться с процессом Electron.', { kind: 'network' });
    } finally {
      signal?.removeEventListener('abort', abort);
    }
  }
  function collection(path, itemPath) {
    return {
      list: async signal => (await request(path, { signal })).items,
      get: (id, signal) => request(itemPath(segment(id)), { signal }),
      create: (body, signal) => request(path, { method: 'POST', body, signal }),
      update: (id, body, signal) => request(itemPath(segment(id)), { method: 'PUT', body, signal }),
      delete: (id, signal) => request(itemPath(segment(id)), { method: 'DELETE', signal }),
    };
  }
  function resourceName(resource) {
    if (!['clients', 'tasks'].includes(resource)) throw new TypeError('Неизвестный раздел.');
    return resource;
  }
  return {
    request,
    health: signal => request('/health', { signal }),
    signIn: (email, password) => request('/auth/session', { method: 'POST', body: { email, password } }),
    register: (email, password) => request('/auth/accounts', { method: 'POST', body: { email, password } }),
    endSession: () => request('/auth/session', { method: 'DELETE' }),
    current: signal => request('/organizations/current', { signal }),
    createOrganization: (body, signal) => request('/organizations', { method: 'POST', body, signal }),
    organization(id) {
      const path = '/organizations/' + segment(id);
      return {
        get: signal => request(path, { signal }),
        patch: (body, signal) => request(path, { method: 'PATCH', body, signal }),
        sections: signal => request(path + '/sections', { signal }),
        setSections: (items, signal) => request(path + '/sections', { method: 'PUT', body: { items }, signal }),
        records(resource) {
          const name = resourceName(resource);
          return collection(path + '/' + name, id => '/' + name + '/' + id);
        },
      };
    },
    connectSection: (id, key, signal) => request('/workspaces/' + segment(id) + '/sections/' + segment(key), { method: 'PUT', signal }),
    disconnectSection: (id, key, signal) => request('/workspaces/' + segment(id) + '/sections/' + segment(key), { method: 'DELETE', signal }),
    records(workspaceId, resource) {
      const path = '/workspaces/' + segment(workspaceId) + '/' + resourceName(resource);
      const records = collection(path, id => path + '/' + id);
      if (resource !== 'tasks') return records;
      return {
        ...records,
        updateStatus: (id, status, signal) =>
          request(`${path}/${segment(id)}/status`, { method: 'PATCH', body: { status }, signal }),
      };
    },
  };
}
