export const defaultApiBaseUrl = 'http://localhost:5261/api';

export function apiBaseUrl(value = defaultApiBaseUrl) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new TypeError('Некорректный адрес API.');
  }
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path || '/api';
  return url.href.replace(/\/$/, '');
}
