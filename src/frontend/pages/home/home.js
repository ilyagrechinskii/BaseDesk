(function () {
  "use strict";

  var workspaceData = window.HOME_WORKSPACE_MOCK || {
    userName: "Илья",
    sections: window.HOME_SECTIONS_MOCK || []
  };

  var state = {
    userName: workspaceData.userName || "Илья",
    sections: (workspaceData.sections || []).map(function (s) {
      return Object.assign({ enabled: true }, s);
    })
  };

  // Поддержка проверки через URL: ?sections=clients,orders или ?sections=none
  var queryMatch = location.search.match(/[?&]sections=([^&]+)/);
  if (queryMatch) {
    var allowed = decodeURIComponent(queryMatch[1])
      .split(",")
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
    state.sections.forEach(function (s) {
      s.enabled = allowed.indexOf(s.id) !== -1;
    });
  }

  var welcomeTitle = document.getElementById("welcome-title");
  var grid = document.getElementById("sections-grid");
  var emptyWorkspace = document.getElementById("empty-workspace");
  var addBtn = document.getElementById("add-section-btn");
  var emptyAddBtn = document.getElementById("empty-add-section-btn");
  var aiBtn = document.getElementById("ai-btn");
  var modalSections = document.getElementById("modal-sections");
  var sectionsPicker = document.getElementById("sections-picker");
  var saveSectionsBtn = document.getElementById("save-sections-btn");
  var toast = document.getElementById("toast");
  var toastTimer = null;

  var ICON_ARROW = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var ICON_DOC = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6"/></svg>';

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

  function render() {
    welcomeTitle.textContent = "Добро пожаловать, " + state.userName + "!";

    var activeSections = state.sections.filter(function (s) {
      return Boolean(s.enabled);
    });

    var hasSections = activeSections.length > 0;
    grid.hidden = !hasSections;
    emptyWorkspace.hidden = hasSections;

    grid.innerHTML = activeSections.map(function (s) {
      return (
        '<article class="section-card" tabindex="0" role="link" data-section="' + esc(s.id) + '" data-route="' + esc(s.route) + '">' +
          '<div>' +
            '<div class="section-card__top">' +
              '<span class="section-card__icon section-card__icon--' + esc(s.theme) + '">' + s.icon + '</span>' +
              '<span class="section-card__arrow">' + ICON_ARROW + '</span>' +
            '</div>' +
            '<h2 class="section-card__title">' + esc(s.title) + '</h2>' +
            '<p class="section-card__desc">' + esc(s.desc) + '</p>' +
          '</div>' +
          '<div class="section-card__meta">' + ICON_DOC + '<span>' + esc(s.countText) + '</span></div>' +
        '</article>'
      );
    }).join("");
  }

  function openSection(card) {
    var section = card.dataset.section;
    var route = card.dataset.route;
    var title = card.querySelector(".section-card__title").textContent;

    window.dispatchEvent(new CustomEvent("basedesk:navigate", {
      detail: { section: section, route: route }
    }));

    if (typeof window.onBaseDeskNavigate === "function") {
      window.onBaseDeskNavigate(section, route);
      return;
    }

    if (section === "clients" && route) {
      window.location.href = route;
      return;
    }

    say("Раздел «" + title + "» в разработке");
  }

  function openSectionsModal() {
    if (typeof window.onBaseDeskAddSection === "function") {
      window.onBaseDeskAddSection(state.sections.slice());
      return;
    }

    window.dispatchEvent(new CustomEvent("basedesk:add-section", {
      detail: { sections: state.sections.slice() }
    }));

    sectionsPicker.innerHTML = state.sections.map(function (s) {
      var checked = s.enabled ? " checked" : "";
      return (
        '<label class="picker-item">' +
          '<input type="checkbox" value="' + esc(s.id) + '"' + checked + '>' +
          '<div class="picker-item__info">' +
            '<div class="picker-item__title">' + esc(s.title) + '</div>' +
            '<div class="picker-item__desc">' + esc(s.desc) + '</div>' +
          '</div>' +
        '</label>'
      );
    }).join("");

    modalSections.hidden = false;
  }

  function closeSectionsModal() {
    modalSections.hidden = true;
  }

  // Публичный сервис для подключения API Ильёй
  window.HomeService = {
    setWorkspace: function (payload) {
      if (payload.userName) state.userName = payload.userName;
      if (Array.isArray(payload.enabledSections)) {
        state.sections.forEach(function (s) {
          s.enabled = payload.enabledSections.indexOf(s.id) !== -1;
        });
      }
      if (payload.counts && typeof payload.counts === "object") {
        state.sections.forEach(function (s) {
          if (payload.counts[s.id] != null) s.countText = String(payload.counts[s.id]);
        });
      }
      render();
    },
    getEnabledSectionIds: function () {
      return state.sections.filter(function (s) { return s.enabled; }).map(function (s) { return s.id; });
    }
  };

  grid.addEventListener("click", function (e) {
    var card = e.target.closest(".section-card");
    if (card) openSection(card);
  });

  grid.addEventListener("keydown", function (e) {
    var card = e.target.closest(".section-card");
    if (card && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openSection(card);
    }
  });

  addBtn.addEventListener("click", openSectionsModal);
  emptyAddBtn.addEventListener("click", openSectionsModal);

  saveSectionsBtn.addEventListener("click", function () {
    var checkedIds = Array.prototype.slice.call(
      sectionsPicker.querySelectorAll("input[type=checkbox]:checked")
    ).map(function (cb) { return cb.value; });

    state.sections.forEach(function (s) {
      s.enabled = checkedIds.indexOf(s.id) !== -1;
    });

    closeSectionsModal();
    render();
    say("Состав разделов обновлён");
  });

  aiBtn.addEventListener("click", function () {
    say("ИИ-помощник — скоро");
  });

  document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
    btn.addEventListener("click", closeSectionsModal);
  });

  modalSections.addEventListener("click", function (e) {
    if (e.target === modalSections) closeSectionsModal();
  });

  document.addEventListener("click", function (e) {
    var demo = e.target.closest("[data-demo]");
    if (demo) say(demo.dataset.demo);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSectionsModal();
  });

  if (typeof window.initBaseDeskSidebar === "function") {
    window.initBaseDeskSidebar(document.getElementById("sidebar-root"), { active: "home" });
  }

  render();
})();