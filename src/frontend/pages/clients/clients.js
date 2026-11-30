(function () {
  "use strict";

  var service = window.ClientsService;
  var allClients = [];
  var currentPage = 1;
  var pageSize = 10;

  var tableWrap = document.querySelector(".table-wrap");
  var body = document.getElementById("clients-body");
  var empty = document.getElementById("empty-state");
  var foot = document.getElementById("foot");
  var count = document.getElementById("count");
  var pageNumbers = document.getElementById("page-numbers");
  var pageFirst = document.getElementById("page-first");
  var pagePrev = document.getElementById("page-prev");
  var pageNext = document.getElementById("page-next");
  var pageLast = document.getElementById("page-last");
  var pageSizeSelect = document.getElementById("page-size");

  var menu = document.getElementById("row-menu");
  var toast = document.getElementById("toast");
  var checkAll = document.getElementById("check-all");
  var searchInput = document.getElementById("search");

  var modalForm = document.getElementById("modal-form");
  var modalView = document.getElementById("modal-view");
  var modalDelete = document.getElementById("modal-delete");
  var clientForm = document.getElementById("client-form");

  var activeBtn = null;
  var activeClient = null;
  var deletingClient = null;
  var toastTimer = null;

  var COLORS = [
    ["#dbeafe", "#1d4ed8"],
    ["#e4e0fb", "#5b3fd0"],
    ["#d9f5e5", "#15803d"],
    ["#fde6d3", "#c2570c"],
    ["#fbdcec", "#be185d"]
  ];

  var ICON_PHONE = '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>';
  var ICON_MAIL = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
  var ICON_DOTS = '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';

  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function say(text) {
    toast.textContent = text;
    toast.classList.add("toast--show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("toast--show");
    }, 2200);
  }

  function getFiltered() {
    var q = searchInput.value.trim().toLowerCase();
    if (!q) return allClients;
    return allClients.filter(function (c) {
      return (c.name + " " + (c.phone || "") + " " + (c.email || "")).toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderPagination(totalItems, totalPages, startIdx, endIdx) {
    count.textContent = "Показано " + (startIdx + 1) + "–" + endIdx + " из " + totalItems;
    pageFirst.disabled = currentPage <= 1;
    pagePrev.disabled = currentPage <= 1;
    pageNext.disabled = currentPage >= totalPages;
    pageLast.disabled = currentPage >= totalPages;

    var buttons = [];
    for (var p = 1; p <= totalPages; p++) {
      var activeClass = p === currentPage ? " icon-btn--on" : "";
      var ariaCurr = p === currentPage ? ' aria-current="page"' : "";
      buttons.push('<button class="icon-btn' + activeClass + '" type="button" data-page="' + p + '"' + ariaCurr + ">" + p + "</button>");
    }
    pageNumbers.innerHTML = buttons.join("");
  }

  function render() {
    var filtered = getFiltered();
    var total = filtered.length;
    var has = total > 0;

    tableWrap.hidden = !has;
    foot.hidden = !has;
    empty.hidden = has;
    checkAll.checked = false;

    if (!has) {
      var searching = allClients.length > 0;
      document.getElementById("empty-title").textContent = searching ? "Ничего не найдено" : "Клиентов пока нет";
      document.getElementById("empty-text").textContent = searching
        ? "Попробуйте изменить поисковый запрос."
        : "Добавьте первого клиента, чтобы он появился в списке.";
      document.getElementById("empty-add").hidden = searching;
      body.innerHTML = "";
      return;
    }

    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    var startIdx = (currentPage - 1) * pageSize;
    var endIdx = Math.min(startIdx + pageSize, total);
    var pageItems = filtered.slice(startIdx, endIdx);

    renderPagination(total, totalPages, startIdx, endIdx);

    body.innerHTML = pageItems.map(function (c, i) {
      var col = COLORS[(startIdx + i) % COLORS.length];
      var initial = esc(c.name.trim().charAt(0).toUpperCase() || "?");
      var phoneCell = c.phone
        ? '<span class="contact">' + ICON_PHONE + esc(c.phone) + "</span>"
        : '<span class="contact contact--empty">—</span>';
      var emailCell = c.email
        ? '<span class="contact">' + ICON_MAIL + esc(c.email) + "</span>"
        : '<span class="contact contact--empty">—</span>';

      return (
        '<tr data-id="' + c.id + '">' +
          '<td class="col-check"><input type="checkbox" aria-label="Выбрать ' + esc(c.name) + '"></td>' +
          '<td><div class="who"><span class="avatar" style="background:' + col[0] + ";color:" + col[1] + '">' + initial + "</span>" +
          '<div class="who__meta"><div class="who__name">' + esc(c.name) + '</div><div class="who__sub">Клиент с ' + esc(c.since) + "</div></div></div></td>" +
          "<td>" + phoneCell + "</td>" +
          "<td>" + emailCell + "</td>" +
          '<td class="col-actions"><button type="button" class="row-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Действия: ' + esc(c.name) + '">' + ICON_DOTS + "</button></td>" +
        "</tr>"
      );
    }).join("");
  }

  function reloadAndRender() {
    return service.list().then(function (items) {
      allClients = items;
      render();
    });
  }

  /* Контекстное меню строки */
  function openMenu(btn, client) {
    activeBtn = btn;
    activeClient = client;
    btn.setAttribute("aria-expanded", "true");
    menu.hidden = false;

    var r = btn.getBoundingClientRect();
    var mw = menu.offsetWidth;
    var mh = menu.offsetHeight;
    var top = r.bottom + 4;
    if (top + mh > window.innerHeight - 8) top = r.top - mh - 4;
    menu.style.top = Math.max(8, top) + "px";
    menu.style.left = Math.max(8, r.right - mw) + "px";
    menu.querySelector(".menu__item").focus();
  }

  function closeMenu(returnFocus) {
    if (!activeBtn) return;
    menu.hidden = true;
    activeBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) activeBtn.focus();
    activeBtn = null;
    activeClient = null;
  }

  /* Валидация и модальные окна */
  function clearErrors() {
    ["name", "phone", "email"].forEach(function (key) {
      document.getElementById("field-" + key).classList.remove("is-invalid");
      document.getElementById("err-" + key).textContent = "";
    });
  }

  function closeModals() {
    modalForm.hidden = true;
    modalView.hidden = true;
    modalDelete.hidden = true;
    deletingClient = null;
    clearErrors();
  }

  function openCreateModal() {
    closeModals();
    clientForm.reset();
    document.getElementById("field-id").value = "";
    document.getElementById("modal-form-title").textContent = "Новый клиент";
    document.getElementById("modal-submit-btn").textContent = "Добавить клиента";
    modalForm.hidden = false;
    document.getElementById("field-name").focus();
  }

  function openEditModal(client) {
    closeModals();
    document.getElementById("field-id").value = client.id;
    document.getElementById("field-name").value = client.name || "";
    document.getElementById("field-phone").value = client.phone || "";
    document.getElementById("field-email").value = client.email || "";
    document.getElementById("field-notes").value = client.notes || "";
    document.getElementById("modal-form-title").textContent = "Редактировать клиента";
    document.getElementById("modal-submit-btn").textContent = "Сохранить";
    modalForm.hidden = false;
    document.getElementById("field-name").focus();
  }

  function openViewModal(client) {
    closeModals();
    document.getElementById("view-details").innerHTML =
      '<div class="details__row"><span class="details__label">ФИО / компания</span><strong>' + esc(client.name) + "</strong></div>" +
      '<div class="details__row"><span class="details__label">Клиент с</span><span>' + esc(client.since) + " г.</span></div>" +
      '<div class="details__row"><span class="details__label">Телефон</span><span>' + esc(client.phone || "Не указан") + "</span></div>" +
      '<div class="details__row"><span class="details__label">Эл. почта</span><span>' + esc(client.email || "Не указана") + "</span></div>" +
      '<div class="details__row"><span class="details__label">Заметки</span><span>' + esc(client.notes || "Нет заметок") + "</span></div>";

    document.getElementById("view-edit-btn").onclick = function () {
      openEditModal(client);
    };
    modalView.hidden = false;
  }

  function openDeleteModal(client) {
    closeModals();
    deletingClient = client;
    document.getElementById("delete-client-name").textContent = "«" + client.name + "»";
    modalDelete.hidden = false;
  }

  function validate(name, phone, email) {
    clearErrors();
    var isValid = true;

    if (!name) {
      document.getElementById("field-name").classList.add("is-invalid");
      document.getElementById("err-name").textContent = "Заполните обязательное поле";
      isValid = false;
    } else if (name.length < 2) {
      document.getElementById("field-name").classList.add("is-invalid");
      document.getElementById("err-name").textContent = "Минимум 2 символа";
      isValid = false;
    }

    if (phone) {
      var digits = phone.replace(/\D/g, "");
      if (digits.length < 10 || !/^[+\d\s()-]+$/.test(phone)) {
        document.getElementById("field-phone").classList.add("is-invalid");
        document.getElementById("err-phone").textContent = "Введите корректный номер телефона";
        isValid = false;
      }
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById("field-email").classList.add("is-invalid");
      document.getElementById("err-email").textContent = "Введите корректный адрес электронной почты";
      isValid = false;
    }

    return isValid;
  }

  /* Обработчики событий */
  ["name", "phone", "email"].forEach(function (key) {
    document.getElementById("field-" + key).addEventListener("input", function () {
      this.classList.remove("is-invalid");
      document.getElementById("err-" + key).textContent = "";
    });
  });

  clientForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var idVal = document.getElementById("field-id").value;
    var payload = {
      name: document.getElementById("field-name").value.trim(),
      phone: document.getElementById("field-phone").value.trim(),
      email: document.getElementById("field-email").value.trim(),
      notes: document.getElementById("field-notes").value.trim()
    };

    if (!validate(payload.name, payload.phone, payload.email)) return;

    var action = idVal ? service.update(Number(idVal), payload) : service.create(payload);
    action.then(function () {
      if (!idVal) currentPage = 1;
      closeModals();
      return reloadAndRender();
    }).then(function () {
      say(idVal ? "Данные клиента обновлены" : "Клиент «" + payload.name + "» добавлен");
    });
  });

  document.getElementById("confirm-delete-btn").addEventListener("click", function () {
    if (!deletingClient) return;
    var target = deletingClient;
    service.remove(target.id).then(function () {
      closeModals();
      return reloadAndRender();
    }).then(function () {
      say("Клиент «" + target.name + "» удалён");
    });
  });

  body.addEventListener("click", function (e) {
    var row = e.target.closest("tr[data-id]");
    if (!row) return;

    var id = Number(row.dataset.id);
    var client = allClients.find(function (c) { return c.id === id; });
    if (!client) return;

    var menuBtn = e.target.closest(".row-menu-btn");
    if (menuBtn) {
      e.stopPropagation();
      var same = activeBtn === menuBtn;
      closeMenu(false);
      if (!same) openMenu(menuBtn, client);
      return;
    }

    if (e.target.closest(".col-check")) return;

    closeMenu(false);
    openViewModal(client);
  });

  menu.addEventListener("click", function (e) {
    var item = e.target.closest("[data-action]");
    if (!item || !activeClient) return;
    var client = activeClient;
    var action = item.dataset.action;
    closeMenu(false);

    if (action === "view") openViewModal(client);
    if (action === "edit") openEditModal(client);
    if (action === "delete") openDeleteModal(client);
  });

  document.getElementById("add-client-btn").addEventListener("click", openCreateModal);
  document.getElementById("empty-add").addEventListener("click", openCreateModal);
  document.getElementById("back-btn").addEventListener("click", function () {
    window.location.href = "../home/index.html";
  });

  document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
    btn.addEventListener("click", closeModals);
  });

  [modalForm, modalView, modalDelete].forEach(function (overlay) {
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModals();
    });
  });

  pageFirst.addEventListener("click", function () { currentPage = 1; render(); });
  pagePrev.addEventListener("click", function () { if (currentPage > 1) { currentPage--; render(); } });
  pageNext.addEventListener("click", function () { currentPage++; render(); });
  pageLast.addEventListener("click", function () {
    currentPage = Math.max(1, Math.ceil(getFiltered().length / pageSize));
    render();
  });
  pageNumbers.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-page]");
    if (!btn) return;
    currentPage = Number(btn.dataset.page);
    render();
  });
  pageSizeSelect.addEventListener("change", function () {
    pageSize = Number(pageSizeSelect.value) || 10;
    currentPage = 1;
    render();
  });

  checkAll.addEventListener("change", function () {
    body.querySelectorAll("input[type=checkbox]").forEach(function (cb) {
      cb.checked = checkAll.checked;
    });
  });

  searchInput.addEventListener("input", function () {
    currentPage = 1;
    render();
  });

  document.addEventListener("click", function (e) {
    var demo = e.target.closest("[data-demo]");
    if (demo) say(demo.dataset.demo);
    closeMenu(false);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeMenu(true);
      closeModals();
    }
  });

  window.addEventListener("resize", function () { closeMenu(false); });
  window.addEventListener("scroll", function () { closeMenu(false); }, true);

  reloadAndRender();
})();