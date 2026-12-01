window.HOME_WORKSPACE_MOCK = {
  userName: "Илья",
  sections: [
    {
      id: "clients",
      title: "Клиенты",
      desc: "Контакты, история взаимодействий, и заметки.",
      countText: "12 записей",
      route: "../clients/index.html",
      theme: "blue",
      enabled: true,
      icon: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>'
    },
    {
      id: "orders",
      title: "Заказы",
      desc: "Состав заказов, статусы, суммы и связь с клиентами.",
      countText: "8 записей",
      route: "../orders/index.html",
      theme: "purple",
      enabled: true,
      icon: '<svg viewBox="0 0 24 24"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.4 12.2a2 2 0 002 1.6h8.8a2 2 0 002-1.6L22 7H6"/></svg>'
    },
    {
      id: "warehouse",
      title: "Склад",
      desc: "Товары, остатки, поставки.",
      countText: "24 записи",
      route: "../warehouse/index.html",
      theme: "green",
      enabled: true,
      icon: '<svg viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/></svg>'
    },
    {
      id: "tasks",
      title: "Задачи",
      desc: "Исполнители, сроки, статусы.",
      countText: "6 записей",
      route: "../tasks/index.html",
      theme: "orange",
      enabled: true,
      icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 12l2 2 4-4"/></svg>'
    }
  ]
};

window.HOME_SECTIONS_MOCK = window.HOME_WORKSPACE_MOCK.sections;