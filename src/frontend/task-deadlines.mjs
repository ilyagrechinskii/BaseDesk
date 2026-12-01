const day = 24 * 60 * 60 * 1000;
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

export function localDate(value) {
  const date = new Date(value);
  return String(date.getFullYear()).padStart(4, '0') + '-' +
    [date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');
}

export function localTime(value) {
  const date = new Date(value);
  return [date.getHours(), date.getMinutes()].map(part => String(part).padStart(2, '0')).join(':');
}

export function deadlineDate(task) {
  return task.dueAt ? localDate(task.dueAt) : task.dueDate;
}

export function formatDeadline(task) {
  return task.dueAt ? dateFormat.format(new Date(task.dueAt)) : task.dueDate?.split('-').reverse().join('.') || '—';
}

export function deadlineSummary(tasks, now = Date.now()) {
  const today = localDate(now);
  return tasks.filter(task => task.status !== 'done' && (task.dueAt || task.dueDate))
    .map(task => ({
      task,
      overdue: task.dueAt ? Date.parse(task.dueAt) <= now : task.dueDate < today,
    }))
    .filter(({ task, overdue }) => overdue || (task.dueAt ? Date.parse(task.dueAt) <= now + day : task.dueDate === today))
    .sort((a, b) => deadlineDate(a.task).localeCompare(deadlineDate(b.task))
      || (a.task.dueAt ?? '').localeCompare(b.task.dueAt ?? ''));
}

export function remindersEnabled(userId) {
  return localStorage.getItem('basedesk.reminders.enabled.' + userId) !== 'false';
}

export function setRemindersEnabled(userId, enabled) {
  localStorage.setItem('basedesk.reminders.enabled.' + userId, String(enabled));
}

export function startTaskReminders({ records, userId, workspaceId, notify, now = Date.now, interval = 60_000 }) {
  if (!notify) return () => {};
  const storageKey = 'basedesk.reminders.sent.' + userId + '.' + workspaceId;
  let history;
  try {
    history = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  } catch {
    history = [];
  }
  const sent = new Set(Array.isArray(history) ? history.filter(key => typeof key === 'string') : []);
  const controller = new AbortController();
  let previous = now();
  let timer;

  async function check() {
    try {
      if (!remindersEnabled(userId)) {
        previous = now();
        return;
      }
      const tasks = await records.list(controller.signal);
      if (controller.signal.aborted || !remindersEnabled(userId)) return;
      const current = now();
      for (const key of sent) {
        if (Number(key.split(':').at(-1)) <= current) sent.delete(key);
      }
      for (const task of tasks) {
        const due = Date.parse(task.dueAt);
        const key = task.id + ':' + due;
        if (task.status === 'done' || !Number.isFinite(due) || due <= current
          || due - day < previous || due - day > current || sent.has(key)) continue;
        if (controller.signal.aborted || !remindersEnabled(userId)) break;
        if (await notify(task.title, formatDeadline(task))) {
          sent.add(key);
          localStorage.setItem(storageKey, JSON.stringify([...sent]));
        }
      }
      previous = current;
    } catch (error) {
      if (!controller.signal.aborted) console.warn('Не удалось проверить сроки задач.', error);
    } finally {
      if (!controller.signal.aborted) timer = setTimeout(check, interval);
    }
  }

  timer = setTimeout(check, interval);
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
