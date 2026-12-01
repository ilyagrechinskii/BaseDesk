// Модель страницы «Аналитика»: периоды, серии графика и распределения.
// Использует те же mock-данные, что и раздел «Финансы».

import { monthKey, monthLabel, summarize, categoryTotals } from '../finances/finance-model.js';

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_FULL = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export const TASK_STATUSES = [
  { key: 'todo', label: 'К выполнению', color: '#f59e0b' },
  { key: 'inProgress', label: 'В работе', color: '#3b82f6' },
  { key: 'done', label: 'Выполнено', color: '#22a06b' },
];

export const ORDER_STATUSES = [
  { key: 'new', label: 'Новые', color: '#3b82f6' },
  { key: 'working', label: 'В обработке', color: '#f59e0b' },
  { key: 'done', label: 'Завершены', color: '#22a06b' },
  { key: 'cancelled', label: 'Отменены', color: '#d64556' },
];

export function parseMonth(key) {
  const [year, month] = String(key || '').split('-').map(Number);
  const now = new Date();
  return {
    year: Number.isFinite(year) && year > 0 ? year : now.getFullYear(),
    monthIndex: Number.isFinite(month) && month >= 1 && month <= 12 ? month - 1 : now.getMonth(),
  };
}

export function shiftMonth(key, delta) {
  const { year, monthIndex } = parseMonth(key);
  const date = new Date(year, monthIndex + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// Список месяцев периода: 1 для месяца, 3 для квартала, 12 для года.
export function periodMonths(period, anchorKey) {
  if (period === 'year') {
    const { year } = parseMonth(anchorKey);
    return Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);
  }

  const count = period === 'quarter' ? 3 : 1;
  const months = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    months.push(shiftMonth(anchorKey, -index));
  }
  return months;
}

export function operationsInPeriod(operations, period, anchorKey) {
  const months = new Set(periodMonths(period, anchorKey));
  return operations.filter(item => months.has(monthKey(item.date)));
}

export function periodSummary(operations, period, anchorKey) {
  return summarize(operationsInPeriod(operations, period, anchorKey));
}

const daysInMonth = (year, monthIndex) => new Date(year, monthIndex + 1, 0).getDate();

// Данные для сгруппированного графика доходов и расходов.
export function chartData(operations, period, anchorKey) {
  const months = periodMonths(period, anchorKey);

  if (period === 'month') {
    const { year, monthIndex } = parseMonth(anchorKey);
    const days = daysInMonth(year, monthIndex);
    const labels = Array.from({ length: days }, (_, index) => String(index + 1));
    const fullLabels = Array.from({ length: days }, (_, index) => `${index + 1} ${MONTHS_SHORT[monthIndex]}`);
    const income = new Array(days).fill(0);
    const expense = new Array(days).fill(0);
    for (const item of operations) {
      if (monthKey(item.date) !== anchorKey) continue;
      const day = Number(String(item.date).slice(8, 10)) - 1;
      if (day < 0 || day >= days) continue;
      if (item.type === 'income') income[day] += Number(item.amount) || 0;
      else expense[day] += Number(item.amount) || 0;
    }
    return { labels, fullLabels, income, expense, tickEvery: 5 };
  }

  const income = months.map(key => operations
    .filter(item => item.type === 'income' && monthKey(item.date) === key)
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
  const expense = months.map(key => operations
    .filter(item => item.type === 'expense' && monthKey(item.date) === key)
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
  const labels = months.map(key => MONTHS_SHORT[parseMonth(key).monthIndex]);
  const fullLabels = months.map(key => MONTHS_FULL[parseMonth(key).monthIndex] + ' ' + parseMonth(key).year);

  return { labels, fullLabels, income, expense, tickEvery: 1 };
}

// Округлённый шаг для подписей оси Y.
export function niceStep(raw) {
  if (!Number.isFinite(raw) || raw <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(raw));
  const residual = raw / power;
  const factor = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  return factor * power;
}

export function chartScale(series) {
  const maxValue = Math.max(0, ...series.income, ...series.expense);
  if (maxValue === 0) return { max: 50000, step: 12500 };
  const step = niceStep(maxValue / 4);
  return { max: step * Math.ceil(maxValue / step), step };
}

export function compactNumber(value) {
  return Math.round(Number(value) || 0).toLocaleString('ru-RU');
}

export function categorySeries(operations, period, anchorKey) {
  const scoped = operationsInPeriod(operations, period, anchorKey);
  return {
    expense: categoryTotals(scoped, 'expense'),
    income: categoryTotals(scoped, 'income'),
  };
}

export function distribution(items, statuses) {
  const counts = statuses.map(status => ({
    ...status,
    count: items.filter(item => item.status === status.key).length,
  }));
  const total = counts.reduce((sum, status) => sum + status.count, 0);
  return { counts, total };
}

export { monthLabel };
