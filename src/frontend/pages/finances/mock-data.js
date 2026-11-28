// Mock-данные раздела «Финансы».
// Октябрь 2026 подобран так, чтобы итоги совпадали с утверждённым макетом:
// доходы 185 000 ₽, расходы 72 500 ₽, прибыль 112 500 ₽.
// Остальные месяцы добавлены, чтобы проверить пагинацию и большие объёмы.

export const FINANCE_CATEGORIES = ['Продажи', 'Услуги', 'Аренда', 'Закупки', 'Зарплата', 'Прочее'];

export const TYPE_LABELS = { income: 'Доход', expense: 'Расход' };

export const financeSeed = [
  // Октябрь 2026 — 8 операций из макета.
  { id: 'fin-2026-10-01', date: '2026-10-12', title: 'Оплата заказа №1024', category: 'Продажи', type: 'income', amount: 100000, notes: 'Оплата по счёту №1024 от 12.10.2026.' },
  { id: 'fin-2026-10-02', date: '2026-10-10', title: 'Оплата консультации', category: 'Услуги', type: 'income', amount: 30000, notes: '' },
  { id: 'fin-2026-10-03', date: '2026-10-08', title: 'Аренда помещения', category: 'Аренда', type: 'expense', amount: 30000, notes: 'Аренда офиса за октябрь.' },
  { id: 'fin-2026-10-04', date: '2026-10-05', title: 'Закупка материалов', category: 'Закупки', type: 'expense', amount: 18500, notes: '' },
  { id: 'fin-2026-10-05', date: '2026-10-03', title: 'Оплата услуг подрядчика', category: 'Услуги', type: 'expense', amount: 12000, notes: 'Дизайн и вёрстка лендинга.' },
  { id: 'fin-2026-10-06', date: '2026-10-02', title: 'Продажа товара', category: 'Продажи', type: 'income', amount: 55000, notes: '' },
  { id: 'fin-2026-10-07', date: '2026-10-01', title: 'Прочие расходы', category: 'Прочее', type: 'expense', amount: 7000, notes: '' },
  { id: 'fin-2026-10-08', date: '2026-10-01', title: 'Оплата подписки на сервис', category: 'Прочее', type: 'expense', amount: 5000, notes: 'Подписка на 12 месяцев.' },

  // Сентябрь 2026.
  { id: 'fin-2026-09-01', date: '2026-09-28', title: 'Оплата заказа №1018', category: 'Продажи', type: 'income', amount: 68000, notes: '' },
  { id: 'fin-2026-09-02', date: '2026-09-24', title: 'Консультация по внедрению', category: 'Услуги', type: 'income', amount: 22000, notes: '' },
  { id: 'fin-2026-09-03', date: '2026-09-20', title: 'Аренда помещения', category: 'Аренда', type: 'expense', amount: 30000, notes: '' },
  { id: 'fin-2026-09-04', date: '2026-09-17', title: 'Закупка комплектующих', category: 'Закупки', type: 'expense', amount: 14200, notes: '' },
  { id: 'fin-2026-09-05', date: '2026-09-14', title: 'Зарплата сотрудникам', category: 'Зарплата', type: 'expense', amount: 48000, notes: '' },
  { id: 'fin-2026-09-06', date: '2026-09-11', title: 'Продажа лицензий', category: 'Продажи', type: 'income', amount: 40000, notes: '' },
  { id: 'fin-2026-09-07', date: '2026-09-07', title: 'Оплата услуг подрядчика', category: 'Услуги', type: 'expense', amount: 9500, notes: '' },
  { id: 'fin-2026-09-08', date: '2026-09-03', title: 'Оплата хостинга', category: 'Прочее', type: 'expense', amount: 2400, notes: '' },
  { id: 'fin-2026-09-09', date: '2026-09-01', title: 'Оплата заказа №1012', category: 'Продажи', type: 'income', amount: 31000, notes: '' },

  // Ноябрь 2026 — больше записей для проверки пагинации.
  { id: 'fin-2026-11-01', date: '2026-11-27', title: 'Оплата заказа №1031', category: 'Продажи', type: 'income', amount: 64000, notes: '' },
  { id: 'fin-2026-11-02', date: '2026-11-25', title: 'Аренда помещения', category: 'Аренда', type: 'expense', amount: 30000, notes: '' },
  { id: 'fin-2026-11-03', date: '2026-11-24', title: 'Оплата консультации', category: 'Услуги', type: 'income', amount: 18000, notes: '' },
  { id: 'fin-2026-11-04', date: '2026-11-23', title: 'Закупка материалов', category: 'Закупки', type: 'expense', amount: 21500, notes: '' },
  { id: 'fin-2026-11-05', date: '2026-11-21', title: 'Продажа оборудования', category: 'Продажи', type: 'income', amount: 92000, notes: '' },
  { id: 'fin-2026-11-06', date: '2026-11-19', title: 'Зарплата сотрудникам', category: 'Зарплата', type: 'expense', amount: 48000, notes: '' },
  { id: 'fin-2026-11-07', date: '2026-11-17', title: 'Оплата услуг подрядчика', category: 'Услуги', type: 'expense', amount: 13000, notes: '' },
  { id: 'fin-2026-11-08', date: '2026-11-15', title: 'Оплата заказа №1028', category: 'Продажи', type: 'income', amount: 26000, notes: '' },
  { id: 'fin-2026-11-09', date: '2026-11-12', title: 'Оплата подписки на сервис', category: 'Прочее', type: 'expense', amount: 5000, notes: '' },
  { id: 'fin-2026-11-10', date: '2026-11-10', title: 'Продажа лицензий', category: 'Продажи', type: 'income', amount: 37000, notes: '' },
  { id: 'fin-2026-11-11', date: '2026-11-08', title: 'Прочие расходы', category: 'Прочее', type: 'expense', amount: 6200, notes: '' },
  { id: 'fin-2026-11-12', date: '2026-11-05', title: 'Оплата заказа №1022', category: 'Продажи', type: 'income', amount: 45000, notes: '' },
  { id: 'fin-2026-11-13', date: '2026-11-03', title: 'Закупка комплектующих', category: 'Закупки', type: 'expense', amount: 16400, notes: '' },
  { id: 'fin-2026-11-14', date: '2026-11-02', title: 'Консультация по автоматизации', category: 'Услуги', type: 'income', amount: 12000, notes: '' },

  // Декабрь 2026 — ещё записи для проверки длинных списков.
  { id: 'fin-2026-12-01', date: '2026-12-28', title: 'Оплата заказа №1040', category: 'Продажи', type: 'income', amount: 118000, notes: '' },
  { id: 'fin-2026-12-02', date: '2026-12-26', title: 'Аренда помещения', category: 'Аренда', type: 'expense', amount: 31000, notes: '' },
  { id: 'fin-2026-12-03', date: '2026-12-24', title: 'Зарплата сотрудникам', category: 'Зарплата', type: 'expense', amount: 52000, notes: '' },
  { id: 'fin-2026-12-04', date: '2026-12-22', title: 'Продажа оборудования', category: 'Продажи', type: 'income', amount: 74000, notes: '' },
  { id: 'fin-2026-12-05', date: '2026-12-20', title: 'Закупка материалов', category: 'Закупки', type: 'expense', amount: 24800, notes: '' },
  { id: 'fin-2026-12-06', date: '2026-12-18', title: 'Оплата услуг подрядчика', category: 'Услуги', type: 'expense', amount: 15000, notes: '' },
  { id: 'fin-2026-12-07', date: '2026-12-15', title: 'Оплата консультации', category: 'Услуги', type: 'income', amount: 21000, notes: '' },
  { id: 'fin-2026-12-08', date: '2026-12-12', title: 'Оплата подписки на сервис', category: 'Прочее', type: 'expense', amount: 5000, notes: '' },
  { id: 'fin-2026-12-09', date: '2026-12-10', title: 'Продажа лицензий', category: 'Продажи', type: 'income', amount: 53000, notes: '' },
  { id: 'fin-2026-12-10', date: '2026-12-08', title: 'Прочие расходы', category: 'Прочее', type: 'expense', amount: 8400, notes: '' },
  { id: 'fin-2026-12-11', date: '2026-12-05', title: 'Оплата заказа №1036', category: 'Продажи', type: 'income', amount: 39000, notes: '' },
  { id: 'fin-2026-12-12', date: '2026-12-02', title: 'Закупка комплектующих', category: 'Закупки', type: 'expense', amount: 11200, notes: '' },

  // Август 2026.
  { id: 'fin-2026-08-01', date: '2026-08-27', title: 'Оплата заказа №1009', category: 'Продажи', type: 'income', amount: 51000, notes: '' },
  { id: 'fin-2026-08-02', date: '2026-08-22', title: 'Аренда помещения', category: 'Аренда', type: 'expense', amount: 29000, notes: '' },
  { id: 'fin-2026-08-03', date: '2026-08-18', title: 'Зарплата сотрудникам', category: 'Зарплата', type: 'expense', amount: 46000, notes: '' },
  { id: 'fin-2026-08-04', date: '2026-08-14', title: 'Консультация по внедрению', category: 'Услуги', type: 'income', amount: 17000, notes: '' },
  { id: 'fin-2026-08-05', date: '2026-08-09', title: 'Закупка материалов', category: 'Закупки', type: 'expense', amount: 12800, notes: '' },
];
