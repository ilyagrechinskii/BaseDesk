// Чистая модель раздела «Финансы»: фильтрация, итоги и пагинация.
// Не знает ничего о DOM, поэтому её легко заменить на данные backend.

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

export const CURRENCY = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const PAGE_SIZE = 8;

export function money(value) {
  return CURRENCY.format(Number(value) || 0);
}

export function displayDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''));
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '—';
}

export function monthKey(value) {
  const match = /^(\d{4})-(\d{2})/.exec(String(value ?? ''));
  return match ? `${match[1]}-${match[2]}` : '';
}

export function monthLabel(key) {
  const [year, month] = String(key).split('-');
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : 'Все месяцы';
}

export function availableMonths(operations) {
  const keys = [...new Set(operations.map(item => monthKey(item.date)).filter(Boolean))];
  return keys.sort().reverse();
}

export function sortOperations(operations) {
  return [...operations].sort((a, b) => {
    const byDate = String(b.date).localeCompare(String(a.date));
    return byDate || String(a.title).localeCompare(String(b.title), 'ru');
  });
}

export function filterOperations(operations, { query = '', type = '', category = '', month = '' } = {}) {
  const needle = query.trim().toLowerCase();
  return sortOperations(operations.filter(item => {
    const matchesQuery = !needle || [item.title, item.category, item.notes]
      .some(value => String(value ?? '').toLowerCase().includes(needle));
    const matchesType = !type || item.type === type;
    const matchesCategory = !category || item.category === category;
    const matchesMonth = !month || monthKey(item.date) === month;
    return matchesQuery && matchesType && matchesCategory && matchesMonth;
  }));
}

export function summarize(operations) {
  let income = 0;
  let expense = 0;
  for (const item of operations) {
    const amount = Number(item.amount) || 0;
    if (item.type === 'income') income += amount;
    else expense += amount;
  }
  return { income, expense, profit: income - expense };
}

export function categoryTotals(operations, type) {
  const groups = new Map();
  for (const item of operations) {
    if (item.type !== type) continue;
    const category = item.category || 'Прочее';
    groups.set(category, (groups.get(category) || 0) + (Number(item.amount) || 0));
  }
  const total = [...groups.values()].reduce((sum, value) => sum + value, 0);
  return [...groups.entries()]
    .map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function paginate(items, page, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const offset = (current - 1) * size;
  return {
    page: current,
    pages,
    total: items.length,
    from: items.length ? offset + 1 : 0,
    to: Math.min(offset + size, items.length),
    items: items.slice(offset, offset + size),
  };
}

// Русская запись суммы со знаком: «+ 25 000 ₽» / «− 30 000 ₽».
export function signedMoney(type, amount) {
  const sign = type === 'income' ? '+' : '−';
  return `${sign} ${money(amount)}`;
}
