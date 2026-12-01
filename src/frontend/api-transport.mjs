export class ApiError extends Error {
  constructor(message, { kind, status = null, errors = {}, problem = null }) {
    super(message);
    this.name = 'ApiError';
    Object.assign(this, { kind, status, errors, problem });
  }
}

export async function sendJson(base, { path, method, token, body }, signal) {
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) throw new TypeError('Недопустимый метод.');
  if (!/^\/(?!\/)/.test(path) || /[\\#]/.test(path)) throw new TypeError('Нужен относительный маршрут API.');
  const url = new URL(base + path);
  if (!url.href.startsWith(base + '/')) throw new TypeError('Недопустимый маршрут API.');
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const json = body === undefined ? undefined : JSON.stringify(body);
  const timeout = AbortSignal.timeout(8000);
  let response, text;
  try {
    response = await fetch(url, { method, headers, body: json, redirect: 'error',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    text = await response.text();
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timeout.aborted) throw new ApiError('Сервер BaseDesk не ответил вовремя.', { kind: 'timeout' });
    throw new ApiError('Нет соединения с сервером BaseDesk.', { kind: 'network' });
  }
  let data;
  if (text.trim()) {
    try { data = JSON.parse(text); }
    catch {
      if (response.ok) throw new ApiError('Сервер вернул некорректный JSON.', { kind: 'format', status: response.status });
    }
  }
  if (response.ok) return data;
  const errors = data?.errors ?? {};
  const message = Object.values(errors).flat().join(' ') || data?.detail || data?.title || data?.message || `Ошибка HTTP ${response.status}.`;
  throw new ApiError(message, { kind: 'http', status: response.status, errors, problem: data });
}
