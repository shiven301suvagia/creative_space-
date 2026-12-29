(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var Data = CS.Admin.Data;

  var state = { status: "open", page: 1 };

  function targetCell(r) {
    if (r.target_type === "artwork") {
      return U.el("a", { href: "../artwork.html?id=" + r.target_id, text: r.target_label });
    }
    return U.el("a", { href: "../artist-profile.html?id=" + r.target_id, text: r.target_label });
  }

  function actionButtons(r) {
    var wrap = U.el("div", { class: "admin-table__actions" });
    if (r.status === "open") {
      var resolve = U.el("button", { type: "button", class: "btn btn--ghost", text: "Resolve", "data-action": "resolve", "data-id": r.id });
      wrap.appendChild(resolve);
    }
    if (r.target_type === "user") {
      wrap.appendChild(U.el("button", { type: "button", class: "btn btn--danger", text: "Ban member", "data-action": "ban", "data-target": r.target_id }));
    } else {
      wrap.appendChild(U.el("button", { type: "button", class: "btn btn--danger", text: "Delete artwork", "data-action": "delete", "data-target": r.target_id }));
    }
    return wrap;
  }

  function render(data) {
    var tbody = U.qs("#reportsTable");
    if (!tbody) return;
    var table = tbody.closest("table");
    UI.setBusy(table, false);
    U.qsa("[data-skeleton]", tbody).forEach(function (s) { s.remove(); });
    tbody.textContent = "";
    var empty = U.qs(".admin [data-empty]");
    if (!data.items.length) { UI.emptyState(empty, true); return; }
    UI.emptyState(empty, false);
    data.items.forEach(function (r) {
      var tr = U.el("tr", null, [
        U.el("td", null, [U.el("strong", { text: r.reporter.name })]),
        U.el("td", { class: "admin-table__target" }, [targetCell(r)]),
        U.el("td", { class: "admin-table__reason", text: r.reason }),
        U.el("td", null, [CS.Admin.UI.badge(r.status, r.status === "open" ? "open" : "resolved")]),
        U.el("td", { text: U.timeAgo(r.created_at) }),
        U.el("td", null, [actionButtons(r)])
      ]);
      tbody.appendChild(tr);
    });
    UI.pager(U.qs("#reportsPager"), data, function (p) { state.page = p; load(); });
  }

  function load() {
    var table = U.qs('#reportsTable').closest("table");
    UI.setBusy(table, true);
    UI.formError("adminError", "");
    U.qsa("#reportsTable [data-skeleton]").forEach(function (s) { s.hidden = false; });
    Data.reports(state).then(render).catch(function (err) {
      UI.setBusy(table, false);
      UI.formError("adminError", err.message || "Could not load reports.");
    });
  }

  function resolve(id) {
    Data.resolveReport(id).then(function () {
      UI.toast("Report resolved.", "success");
      load();
    }).catch(function (err) {
      UI.toast(err.message || "Could not resolve report.", "error");
    });
  }

  function ban(targetId) {
    CS.Admin.UI.confirm("Ban this member?", "They will lose access. Open reports on them will be resolved.", "Ban").then(function (ok) {
      if (!ok) return;
      Data.banUser(targetId).then(function () {
        UI.toast("Member banned.", "success");
        load();
      }).catch(function (err) {
        UI.toast(err.message || "Could not ban member.", "error");
      });
    });
  }

  function del(targetId) {
    CS.Admin.UI.confirm("Delete this artwork?", "This also resolves its reports. It cannot be undone.", "Delete").then(function (ok) {
      if (!ok) return;
      Data.deleteArtwork(targetId).then(function () {
        UI.toast("Artwork deleted.", "success");
        load();
      }).catch(function (err) {
        UI.toast(err.message || "Could not delete artwork.", "error");
      });
    });
  }

  function init() {
    var sel = U.qs("#reportsStatus");
    sel.addEventListener("change", function () {
      state.status = sel.value;
      state.page = 1;
      load();
    });
    U.qs("#reportsTable").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (action === "resolve") resolve(parseInt(btn.getAttribute("data-id"), 10));
      else if (action === "ban") ban(parseInt(btn.getAttribute("data-target"), 10));
      else if (action === "delete") del(parseInt(btn.getAttribute("data-target"), 10));
    });
    load();
  }

  CS.Admin = CS.Admin || {};
  CS.Admin.Reports = { init: init };
  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});