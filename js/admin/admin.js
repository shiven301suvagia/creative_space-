(function (CS) {
  "use strict";

  var U = CS.Utils;

  function blockToolbarSubmit() {
    U.qsa(".admin-toolbar").forEach(function (f) {
      f.addEventListener("submit", function (e) { e.preventDefault(); });
    });
  }

  function highlightNav() {
    var here = window.location.pathname.split("/").pop() || "index.html";
    U.qsa("#navMenu [data-nav-link]").forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var target = href.split("/").pop();
      if (target === here) link.setAttribute("aria-current", "page");
    });
  }

  function confirmDialog(title, body, confirmLabel) {
    return CS.UI.confirm({ title: title, body: body, confirmLabel: confirmLabel, danger: /^(Delete|Ban|Remove)/.test(confirmLabel || "") });
  }

  function badge(text, kind) {
    return U.el("span", { class: "admin-table__badge" + (kind ? " admin-table__badge--" + kind : ""), text: text });
  }

  /* A wide table scrolls sideways inside its own labelled region, so the page itself never does. */
  function wrapTables() {
    var h1 = U.qs("main h1");
    U.qsa(".admin-table").forEach(function (t) {
      if (t.parentNode.classList.contains("admin-table-wrap")) return;
      var w = U.el("div", { class: "admin-table-wrap", role: "region", tabindex: "0", "aria-label": (h1 ? h1.textContent : "Admin") + " table" });
      t.parentNode.insertBefore(w, t);
      w.appendChild(t);
    });
  }

  function init() {
    if (!CS.Admin.Guard.init()) return;
    wrapTables();
    highlightNav();
    blockToolbarSubmit();
  }

  CS.Admin.UI = { confirm: confirmDialog, badge: badge };
  CS.Admin.init = init;
  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});