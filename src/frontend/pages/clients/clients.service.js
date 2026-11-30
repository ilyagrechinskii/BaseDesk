(function () {
  "use strict";

  var forceEmpty = /[?&]empty\b/.test(location.search) || location.hash === "#empty";
  var store = forceEmpty
    ? []
    : (window.CLIENTS_MOCK || []).map(function (item) {
        return Object.assign({ notes: "" }, item);
      });

  function clone(item) {
    return item ? Object.assign({}, item) : null;
  }

  // Изолированный сервис данных: при интеграции backend Илья заменяет реализацию методов на API-запросы
  window.ClientsService = {
    list: function () {
      return Promise.resolve(store.map(clone));
    },

    getById: function (id) {
      var found = store.find(function (c) { return c.id === Number(id); });
      return Promise.resolve(clone(found));
    },

    create: function (payload) {
      var nextId = store.reduce(function (max, c) { return Math.max(max, c.id); }, 0) + 1;
      var created = {
        id: nextId,
        name: payload.name,
        phone: payload.phone || "",
        email: payload.email || "",
        notes: payload.notes || "",
        since: payload.since || new Date().getFullYear()
      };
      store.unshift(created);
      return Promise.resolve(clone(created));
    },

    update: function (id, payload) {
      var target = store.find(function (c) { return c.id === Number(id); });
      if (!target) {
        return Promise.reject(new Error("Клиент не найден"));
      }
      target.name = payload.name;
      target.phone = payload.phone || "";
      target.email = payload.email || "";
      target.notes = payload.notes || "";
      return Promise.resolve(clone(target));
    },

    remove: function (id) {
      var idx = store.findIndex(function (c) { return c.id === Number(id); });
      if (idx === -1) {
        return Promise.reject(new Error("Клиент не найден"));
      }
      store.splice(idx, 1);
      return Promise.resolve(true);
    }
  };
})();