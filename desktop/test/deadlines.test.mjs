import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deadlineSummary, localDate, remindersEnabled, setRemindersEnabled, startTaskReminders,
} from '../../src/frontend/task-deadlines.mjs';

const day = 86_400_000;
const start = Date.UTC(2026, 11, 1, 10);
const at = value => new Date(value).toISOString();

test('the notification list combines exact deadlines with existing date-only tasks', () => {
  const deadlines = deadlineSummary([
    { id: 'later', dueAt: at(start + day + 1000) },
    { id: 'today', dueDate: localDate(start) },
    { id: 'overdue', dueAt: at(start - 1000) },
    { id: 'finished', status: 'done', dueAt: at(start - 1000) },
    { id: 'next', dueAt: at(start + 1000) },
  ], start);
  assert.deepEqual(deadlines.map(({ task }) => task.id).sort(), ['next', 'overdue', 'today']);
  assert.equal(deadlines.find(({ task }) => task.id === 'overdue').overdue, true);
});

test('notifications cross the 24-hour boundary once and honor new deadlines and preferences', async t => {
  const values = new Map();
  const storage = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  t.after(() => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage }));

  let time = start;
  const task = { id: 'one', title: 'One', dueAt: at(start + day + 500) };
  const sent = [];
  let checks = 0;
  let stop = () => {};
  t.after(() => stop());
  const run = () => startTaskReminders({
    userId: 'owner', workspaceId: 'workspace', interval: 5, now: () => time,
    records: { list: async () => {
      checks++;
      return [
        task,
        { id: 'done', status: 'done', dueAt: task.dueAt },
        { id: 'no-time', dueDate: localDate(time) },
        { id: 'missed', dueAt: at(start + day - 500) },
      ];
    } },
    notify: async title => { sent.push(title); return true; },
  });
  async function check() {
    const target = checks + 1;
    for (let i = 0; i < 50 && checks < target; i++) await new Promise(resolve => setTimeout(resolve, 5));
    assert.ok(checks >= target);
  }

  assert.equal(remindersEnabled('owner'), true);
  stop = run();
  time += 1000;
  await check();
  await check();
  assert.deepEqual(sent, ['One']);

  stop();
  time = start;
  stop = run();
  time += 1000;
  await check();
  assert.deepEqual(sent, ['One']);

  task.dueAt = at(start + day + 3000);
  time += 2200;
  await check();
  assert.deepEqual(sent, ['One', 'One']);

  setRemindersEnabled('owner', false);
  assert.equal(remindersEnabled('owner'), false);
  assert.equal(remindersEnabled('another-user'), true);
  task.dueAt = at(start + day + 4000);
  time += 1000;
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.deepEqual(sent, ['One', 'One']);
});
