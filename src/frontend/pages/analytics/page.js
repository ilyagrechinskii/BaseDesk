import { escapeHtml as esc } from '../../components/ui.js';
import { availableMonths } from '../finances/finance-model.js';
import { money } from '../finances/finance-model.js';
import {
  ORDER_STATUSES,
  TASK_STATUSES,
  categorySeries,
  chartData,
  chartScale,
  compactNumber,
  distribution,
  monthLabel,
  operationsInPeriod,
  periodSummary,
} from './analytics-model.js';

const DEFAULT_MONTH = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit' }).format(new Date());

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.9 5.4L19 10.3l-5.1 1.9L12 17.6l-1.9-5.4L5 10.3l5.1-1.9L12 3Zm7 13 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 11h18"/></svg>',
  arrowUp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>',
  arrowDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M9 17h8V9"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/></svg>',
  users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6m1.5 2.4A6.5 6.5 0 0 1 21.5 20"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.5"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
};

const EXPENSE_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#94a3b8', '#14b8a6'];
const INCOME_COLORS = ['#22a06b', '#3b82f6', '#8b5cf6', '#f59e0b', '#94a3b8', '#14b8a6'];

const TEMPLATE = `
<section class="an-page">
  <header class="an-head">
    <button class="an-icon-btn" type="button" data-back aria-label="На главную">${ICON.back}</button>
    <div class="an-head__text">
      <h1>Аналитика</h1>
      <p class="bd-muted">Обзор показателей вашей организации.</p>
    </div>
    <div class="an-head__actions">
    </div>
  </header>

  <div class="an-periods" role="group" aria-label="Период финансовых показателей">
    <button class="an-period" type="button" data-period="month" aria-pressed="true">Месяц</button>
    <button class="an-period" type="button" data-period="quarter" aria-pressed="false">Квартал</button>
    <button class="an-period" type="button" data-period="year" aria-pressed="false">Год</button>
  </div>

  <div class="an-metrics" data-metrics></div>

  <section class="an-panel an-chart-panel">
    <header class="an-panel__head">
      <h2>Доходы и расходы</h2>
      <div class="an-legend" aria-hidden="true">
        <span><i class="an-dot" style="--dot:#22a06b"></i>Доходы</span>
        <span><i class="an-dot" style="--dot:#ef4b5f"></i>Расходы</span>
      </div>
      <label class="an-month">
        ${ICON.calendar}
        <select class="an-month__control" data-month aria-label="Месяц аналитики"></select>
      </label>
    </header>
    <div class="an-chart" data-chart></div>
  </section>

  <div class="an-split">
    <section class="an-panel">
      <header class="an-panel__head"><h2>Категории расходов</h2></header>
      <div class="an-cats" data-expense-categories></div>
    </section>
    <section class="an-panel">
      <header class="an-panel__head"><h2>Категории доходов</h2></header>
      <div class="an-cats" data-income-categories></div>
    </section>
  </div>

  <div class="an-split">
    <section class="an-panel">
      <header class="an-panel__head"><h2>Заказы по статусам · всего</h2></header>
      <div class="an-statuses" data-order-statuses></div>
    </section>
    <section class="an-panel">
      <header class="an-panel__head"><h2>Задачи по статусам · всего</h2></header>
      <div class="an-statuses" data-task-statuses></div>
    </section>
  </div>

  <button class="bd-button" data-remote-retry type="button" hidden>Повторить загрузку клиентов и задач</button>
</section>`;

export function mountAnalytics(root, options = {}) {
  const { stores, onBack, viewState = {} } = options;
  root.innerHTML = TEMPLATE;
  const page = root.firstElementChild;
  const find = role => page.querySelector(`[data-${role}]`);
  const controller = new AbortController();
  const listen = (target, event, handler, opts) => {
    target.addEventListener(event, handler, { ...opts, signal: controller.signal });
  };

  const read = (explicit, store) => {
    if (Array.isArray(explicit)) return explicit;
    try {
      const value = store?.list?.();
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };

  let finances = read(options.finances, stores?.finances);
  let orders = read(options.orders, stores?.orders);
  let clients = Array.isArray(options.clients) ? options.clients : [];
  let tasks = Array.isArray(options.tasks) ? options.tasks : [];
  const remote = {
    clients: Array.isArray(options.clients) ? 'ready' : stores?.clients ? 'loading' : 'disabled',
    tasks: Array.isArray(options.tasks) ? 'ready' : stores?.tasks ? 'loading' : 'disabled',
  };
  const labels = { loading: 'Загрузка…', disabled: 'Нет подключения', error: 'Данные недоступны' };
  const remoteValue = (resource, count) => labels[remote[resource]] ?? compactNumber(count);
  const retry = find('remote-retry');

  const months = [...new Set([DEFAULT_MONTH, ...availableMonths(finances)])].sort().reverse();
  let anchor = months.includes(viewState.anchor) ? viewState.anchor : DEFAULT_MONTH;
  let period = viewState.period ?? 'month';

  const monthSelect = find('month');
  monthSelect.innerHTML = months.map(key => `<option value="${esc(key)}">${esc(monthLabel(key))}</option>`).join('');
  if (months.includes(anchor)) monthSelect.value = anchor;

  const metricCard = ({ label, value, icon, tone }) => `
    <article class="an-metric an-metric--${tone}">
      <span class="an-metric__icon">${ICON[icon]}</span>
      <div class="an-metric__body">
        <p class="an-metric__label">${esc(label)}</p>
        <p class="an-metric__value">${esc(value)}</p>
      </div>
    </article>`;

  function renderMetrics() {
    const { income, expense, profit } = periodSummary(finances, period, anchor);
    const activeTasks = tasks.filter(task => task.status !== 'done').length;
    const doneTasks = tasks.filter(task => task.status === 'done').length;
    const operationCount = operationsInPeriod(finances, period, anchor).length;

    const cards = [
      { label: 'Доходы', value: money(income), icon: 'arrowUp', tone: 'income' },
      { label: 'Расходы', value: money(expense), icon: 'arrowDown', tone: 'expense' },
      { label: 'Прибыль', value: money(profit), icon: 'chart', tone: profit < 0 ? 'expense' : 'income' },
      { label: 'Заказы · всего', value: compactNumber(orders.length), icon: 'calendar', tone: 'info' },
      { label: 'Клиенты · всего', value: remoteValue('clients', clients.length), icon: 'users', tone: 'info' },
      { label: 'Активные задачи · всего', value: remoteValue('tasks', activeTasks), icon: 'clock', tone: 'warning' },
      { label: 'Выполненные задачи · всего', value: remoteValue('tasks', doneTasks), icon: 'check', tone: 'success' },
      { label: 'Операций за период', value: compactNumber(operationCount), icon: 'list', tone: 'violet' },
    ];

    find('metrics').innerHTML = cards.map(metricCard).join('');
  }

  function renderChart() {
    const data = chartData(finances, period, anchor);
    const scale = chartScale(data);
    const width = 960;
    const height = 300;
    const pad = { top: 16, right: 12, bottom: 34, left: 58 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;
    const baseline = pad.top + plotHeight;
    const groupWidth = plotWidth / Math.max(1, data.labels.length);
    const barWidth = Math.max(4, Math.min(period === 'month' ? 14 : 42, groupWidth * 0.3));
    const bars = [];

    for (let index = 0; index < data.labels.length; index += 1) {
      const center = pad.left + groupWidth * (index + 0.5);
      const pair = [
        { type: 'income', value: data.income[index], offset: -(barWidth + 2) },
        { type: 'expense', value: data.expense[index], offset: 2 },
      ];
      for (const bar of pair) {
        if (!bar.value) continue;
        const barHeight = Math.max(1, (bar.value / scale.max) * plotHeight);
        bars.push(`<rect class="an-bar an-bar--${bar.type}" x="${(center + bar.offset).toFixed(1)}" y="${(baseline - barHeight).toFixed(1)}"
          width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="2">
          <title>${esc(data.fullLabels[index])}: ${bar.type === 'income' ? 'доход' : 'расход'} ${esc(money(bar.value))}</title>
        </rect>`);
      }
    }

    const grid = [];
    const steps = 4;
    for (let index = 0; index <= steps; index += 1) {
      const y = baseline - (plotHeight / steps) * index;
      grid.push(`<line class="an-grid-line" x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"/>`);
      grid.push(`<text class="an-axis-label" x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${esc(compactNumber((scale.max / steps) * index))}</text>`);
    }

    const ticks = [];
    for (let index = 0; index < data.labels.length; index += 1) {
      if (data.tickEvery > 1 && index % data.tickEvery !== 0) continue;
      const center = pad.left + groupWidth * (index + 0.5);
      const tickText = period === 'year' ? data.labels[index] : data.fullLabels[index];
      ticks.push(`<text class="an-axis-label an-axis-label--x" x="${center.toFixed(1)}" y="${height - 12}" text-anchor="middle">${esc(tickText)}</text>`);
    }

    const summary = `График доходов и расходов: доходы ${money(data.income.reduce((sum, value) => sum + value, 0))}, расходы ${money(data.expense.reduce((sum, value) => sum + value, 0))}.`;

    find('chart').innerHTML = `
      <svg class="an-chart__svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(summary)}">
        ${grid.join('')}
        <line class="an-axis" x1="${pad.left}" y1="${baseline}" x2="${width - pad.right}" y2="${baseline}"/>
        ${bars.join('')}
        ${ticks.join('')}
      </svg>`;
  }

  function renderCategories() {
    const { expense, income } = categorySeries(finances, period, anchor);
    const draw = (items, colors, emptyText) => {
      if (!items.length) return `<p class="an-empty">${esc(emptyText)}</p>`;
      return items.map((item, index) => `
        <div class="an-cat">
          <span class="an-dot" style="--dot:${colors[index % colors.length]}"></span>
          <span class="an-cat__label" title="${esc(item.category)}">${esc(item.category)}</span>
          <span class="an-cat__track"><i style="width:${(item.share * 100).toFixed(1)}%;--dot:${colors[index % colors.length]}"></i></span>
          <span class="an-cat__amount">${esc(money(item.amount))}</span>
          <span class="an-cat__share">${Math.round(item.share * 100)}%</span>
        </div>`).join('');
    };

    find('expense-categories').innerHTML = draw(expense, EXPENSE_COLORS, 'За выбранный период расходов нет.');
    find('income-categories').innerHTML = draw(income, INCOME_COLORS, 'За выбранный период доходов нет.');
  }

  function renderStatuses() {
    const draw = (items, statuses, emptyText) => {
      const { counts, total } = distribution(items, statuses);
      if (!total) return `<p class="an-empty">${esc(emptyText)}</p>`;
      return counts.map(status => `
        <div class="an-status">
          <div class="an-status__head">
            <span class="an-dot" style="--dot:${status.color}"></span>
            <span class="an-status__label">${esc(status.label)}</span>
            <strong class="an-status__count">${status.count}</strong>
          </div>
          <div class="an-status__track"><i style="width:${((status.count / total) * 100).toFixed(1)}%;--dot:${status.color}"></i></div>
        </div>`).join('');
    };

    find('order-statuses').innerHTML = draw(orders, ORDER_STATUSES, 'Заказов пока нет.');
    find('task-statuses').innerHTML = remote.tasks === 'ready'
      ? draw(tasks, TASK_STATUSES, 'Задач пока нет.')
      : '<p class="an-empty">' + esc(labels[remote.tasks]) + '</p>';
  }

  function renderAll() {
    Object.assign(viewState, { anchor, period });
    retry.hidden = !Object.values(remote).includes('error');
    renderMetrics();
    renderChart();
    renderCategories();
    renderStatuses();
  }

  listen(find('back'), 'click', () => onBack?.());

  page.querySelectorAll('[data-period]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.period === period));
    button.addEventListener('click', () => {
      period = button.dataset.period;
      page.querySelectorAll('[data-period]').forEach(item => {
        item.setAttribute('aria-pressed', String(item === button));
      });
      renderAll();
    }, { signal: controller.signal });
  });

  listen(monthSelect, 'change', () => {
    anchor = monthSelect.value;
    renderAll();
  });

  renderAll();

  async function loadRemote() {
    const jobs = ['clients', 'tasks'].filter(key => ['loading', 'error'].includes(remote[key]));
    for (const key of jobs) remote[key] = 'loading';
    renderAll();
    await Promise.all(jobs.map(async key => {
      try {
        const value = await stores[key].list(controller.signal);
        if (key === 'tasks') tasks = value;
        else clients = value;
        remote[key] = 'ready';
      } catch {
        remote[key] = 'error';
      }
      if (!controller.signal.aborted) renderAll();
    }));
  }

  listen(retry, 'click', loadRemote);
  loadRemote();

  return function unmountAnalyticsPage() {
    controller.abort();
    root.replaceChildren();
  };
}
