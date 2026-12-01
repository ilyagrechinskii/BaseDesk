export function orderLines(order) {
  if (Array.isArray(order.lines) && order.lines.length) return order.lines;
  return [{ title: order.title ?? '', quantity: order.quantity ?? 1, price: order.price ?? 0 }];
}

export function orderTotal(lines) {
  return lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0) / 100;
}

export function localDate(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')].join('-');
}

function withPayment(order, previous, now) {
  const { paidOn, paidAmount, ...value } = order;
  if (value.payment !== 'paid') return value;
  if (previous?.payment === 'paid') {
    return { ...value, paidOn: previous.paidOn, paidAmount: previous.paidAmount };
  }
  const amount = orderTotal(orderLines(value));
  if (!Number.isSafeInteger(Math.round(amount * 100))) throw new Error('Сумма заказа слишком велика.');
  return { ...value, paidOn: localDate(now), paidAmount: amount };
}

export function demoOrderRecords(store, clock = () => new Date()) {
  return {
    ...store,
    create: order => store.create(withPayment(order, null, clock())),
    update: (id, order) => store.update(id, withPayment(order, store.list().find(row => row.id === id), clock())),
    delete(id) {
      if (store.list().find(row => row.id === id)?.paidOn) {
        throw new Error('Перед удалением заказа измените его статус оплаты. Связанная операция будет снята с учёта.');
      }
      store.delete(id);
    },
  };
}

export function demoFinanceRecords(store, orders) {
  return {
    ...store,
    list() {
      const payments = orders.list().filter(row => row.payment === 'paid' && row.paidOn && row.paidAmount > 0);
      return [...store.list(), ...payments.map(row => ({
        id: 'order-income:' + row.id,
        source: 'order',
        title: 'Оплата заказа ' + row.number,
        amount: row.paidAmount,
        date: row.paidOn,
        type: 'income',
        category: 'Продажи',
        notes: 'Источник — демонстрационный раздел «Заказы».',
      }))];
    },
    update(id, value) {
      if (id.startsWith('order-income:')) throw new Error('Измените статус оплаты в разделе «Заказы».');
      return store.update(id, value);
    },
    delete(id) {
      if (id.startsWith('order-income:')) throw new Error('Измените статус оплаты в разделе «Заказы».');
      return store.delete(id);
    },
  };
}
