(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var Data = CS.Admin.Data;

  var state = { q: "", status: "all", page: 1 };

  function rowActions(user) {
    var wrap = U.el("div", { class: "admin-table__actions" });
    if (user.is_admin) {
      wrap.appendChild(CS.Admin.UI.badge("Admin", "active"));
      return wrap;
    }
    if (user.is_banned) {
      var unban = U.el("button", { type: "button", class: "btn btn--ghost", text: "Unban", "data-action": "unban", "data-id": user.id });
      wrap.appendChild(unban);
    } else {
      var ban = U.el("button", { type: "button", class: "btn btn--danger", text: "Ban", "data-action": "ban", "data-id": user.id });
      wrap.appendChild(ban);
    }
    return wrap;
  }

  function render(data) {
    var tbody = U.qs("#usersTable");
    if (!tbody) return;
    var table = tbody.closest("table");
    UI.setBusy(table, false);
    U.qsa("[data-skeleton]", tbody).forEach(function (s) { s.remove(); });
    tbody.textContent = "";
    var empty = U.qs(".admin [data-empty]");
    if (!data.items.length) { UI.emptyState(empty, true); return; }
    UI.emptyState(empty, false);
    data.items.forEach(function (u) {
      var tr = U.el("tr", null, [
        U.el("td", null, [U.el("strong", { text: u.name })]),
        U.el("td", { text: u.email }),
        U.el("td", { text: String(u.artworks_count) }),
        U.el("td", null, [CS.Admin.UI.badge(u.is_banned ? "Banned" : "Active", u.is_banned ? "banned" : "active")]),
        U.el("td", null, [rowActions(u)])
      ]);
      tbody.appendChild(tr);
    });
    UI.pager(U.qs("#usersPager"), data, function (p) { state.page = p; load(); });
  }

  function load() {
    var table = U.qs('#usersTable').closest("table");
    UI.setBusy(table, true);
    UI.formError("adminError", "");
    U.qsa("#usersTable [data-skeleton]").forEach(function (s) { s.hidden = false; });
    Data.users(state).then(render).catch(function (err) {
      UI.setBusy(table, false);
      UI.formError("adminError", err.message || "Could not load members.");
    });
  }

  function act(id, action) {
    var isBan = action === "ban";
    var label = isBan ? "Ban this member?" : "Unban this member?";
    var body = isBan
      ? "They will lose access and their artwork will be hidden. This also resolves any open reports on them."
      : "They will be able to log in and post again.";
    CS.Admin.UI.confirm(label, body, isBan ? "Ban" : "Unban").then(function (ok) {
      if (!ok) return;
      var call = isBan ? Data.banUser(id) : Data.unbanUser(id);
      call.then(function () {
        UI.toast(isBan ? "Member banned." : "Member unbanned.", "success");
        load();
      }).catch(function (err) {
        UI.toast(err.message || "Could not update member.", "error");
      });
    });
  }

  function init() {
    var search = U.qs("#usersSearch");
    var status = U.qs("#usersStatus");
    var filter = U.debounce(function () {
      state.q = search.value.trim();
      state.status = status.value;
      state.page = 1;
      load();
    }, 260);
    search.addEventListener("input", filter);
    status.addEventListener("change", filter);

    U.qs("#usersTable").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var id = parseInt(btn.getAttribute("data-id"), 10);
      act(id, btn.getAttribute("data-action"));
    });

    load();
  }

  CS.Admin = CS.Admin || {};
  CS.Admin.Users = { init: init };
  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});