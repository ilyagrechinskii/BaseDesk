import assert from 'node:assert/strict';
import test from 'node:test';
import { demoFinanceRecords, demoOrderRecords } from '../../src/frontend/demo-finance.mjs';

function memoryRecords() {
  const values = new Map();
  return {
    list: () => [...values.values()],
    create: record => {
      const item = { ...record, id: String(values.size + 1) };
      values.set(item.id, item);
      return item;
    },
    update: (id, value) => {
      const item = { ...value, id };
      values.set(id, item);
      return item;
    },
    delete: id => values.delete(id),
  };
}

test('demo income follows full payment and preserves its amount through edits', () => {
  const orders = demoOrderRecords(memoryRecords(), () => new Date(2026, 11, 1, 23, 45));
  const finances = demoFinanceRecords(memoryRecords(), orders);
  const order = orders.create({ number: 'QA-1', status: 'done', payment: 'unpaid',
    lines: [{ price: 250.19, quantity: 3 }] });
  assert.equal(finances.list().length, 0);
  orders.update(order.id, { ...order, payment: 'partial' });
  assert.equal(finances.list().length, 0);

  const paid = orders.update(order.id, { ...order, payment: 'paid' });
  assert.equal(paid.paidOn, '2026-12-01');
  assert.equal(paid.paidAmount, 750.57);
  orders.update(order.id, { ...paid, status: 'working', lines: [{ price: 1, quantity: 1 }] });
  const [income] = finances.list();
  assert.equal(income.amount, 750.57);
  assert.equal(finances.list().length, 1);
  assert.throws(() => finances.delete(income.id));
  assert.throws(() => orders.delete(paid.id));

  orders.update(order.id, { ...paid, payment: 'unpaid' });
  assert.equal(finances.list().length, 0);
  orders.delete(order.id);
});
