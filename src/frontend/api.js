const API = 'http://localhost:5261/api';

export function createApi(userId) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    let response;
    try {
      response = await fetch(API + path, {
        method,
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
        headers: {
          'X-BaseDesk-User': userId,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error('Сервер BaseDesk недоступен. Проверьте подключение и повторите попытку.');
    }

    if (response.status === 204) return;
    const payload = await response.json().catch(() => null);
    if (response.ok && payload !== null) return payload;

    const messages = Object.values(payload?.errors ?? {}).flat();
    const message = messages.join(' ') || {
      404: 'Запись не найдена.',
      503: 'База данных временно недоступна.',
    }[response.status] || payload?.title || 'Не удалось выполнить запрос.';
    throw Object.assign(new Error(message), { status: response.status, errors: payload?.errors });
  }

  return {
    current: signal => request('/organizations/current', { signal }),
    createOrganization: (body, signal) => request('/organizations', { method: 'POST', body, signal }),
    connectSection: (workspaceId, key, signal) =>
      request(`/workspaces/${workspaceId}/sections/${key}`, { method: 'PUT', signal }),
    records(workspaceId, resource) {
      const path = `/workspaces/${workspaceId}/${resource}`;
      return {
        list: async signal => (await request(path, { signal })).items,
        get: (id, signal) => request(`${path}/${id}`, { signal }),
        create: (body, signal) => request(path, { method: 'POST', body, signal }),
        update: (id, body, signal) => request(`${path}/${id}`, { method: 'PUT', body, signal }),
        delete: (id, signal) => request(`${path}/${id}`, { method: 'DELETE', signal }),
      };
    },
  };
}
