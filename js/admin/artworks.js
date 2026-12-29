(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var Data = CS.Admin.Data;

  var state = { q: "", page: 1 };

  function render(data) {
    var tbody = U.qs("#adminArtworksTable");
    if (!tbody) return;
    var table = tbody.closest("table");
    UI.setBusy(table, false);
    U.qsa("[data-skeleton]", tbody).forEach(function (s) { s.remove(); });
    tbody.textContent = "";
    var empty = U.qs(".admin [data-empty]");
    if (!data.items.length) { UI.emptyState(empty, true); return; }
    UI.emptyState(empty, false);
    data.items.forEach(function (a) {
      var actions = U.el("div", { class: "admin-table__actions" });
      var view = U.el("a", { class: "btn btn--ghost", href: "../artwork.html?id=" + a.id, text: "View" });
      var del = U.el("button", { type: "button", class: "btn btn--danger", text: "Delete", "data-action": "delete", "data-id": a.id });
      actions.appendChild(view);
      actions.appendChild(del);
      var reportsCell = a.open_reports
        ? CS.Admin.UI.badge(String(a.open_reports) + " open", "open")
        : CS.Admin.UI.badge("None");
      var tr = U.el("tr", null, [
        U.el("td", null, [U.el("strong", { text: a.title })]),
        U.el("td", null, [U.el("a", { href: "../artist-profile.html?id=" + a.artist.id, text: a.artist.name })]),
        U.el("td", { text: a.category }),
        U.el("td", null, [reportsCell]),
        U.el("td", null, [actions])
      ]);
      tbody.appendChild(tr);
    });
    UI.pager(U.qs("#adminArtworksPager"), data, function (p) { state.page = p; load(); });
  }

  function load() {
    var table = U.qs('#adminArtworksTable').closest("table");
    UI.setBusy(table, true);
    UI.formError("adminError", "");
    U.qsa("#adminArtworksTable [data-skeleton]").forEach(function (s) { s.hidden = false; });
    Data.artworks(state).then(render).catch(function (err) {
      UI.setBusy(table, false);
      UI.formError("adminError", err.message || "Could not load artwork.");
    });
  }

  function del(id) {
    CS.Admin.UI.confirm("Delete this artwork?", "This also resolves any reports on it. It cannot be undone.", "Delete").then(function (ok) {
      if (!ok) return;
      Data.deleteArtwork(id).then(function () {
        UI.toast("Artwork deleted.", "success");
        load();
      }).catch(function (err) {
        UI.toast(err.message || "Could not delete artwork.", "error");
      });
    });
  }

  function init() {
    var search = U.qs("#adminArtworksSearch");
    var filter = U.debounce(function () {
      state.q = search.value.trim();
      state.page = 1;
      load();
    }, 260);
    search.addEventListener("input", filter);
    U.qs("#adminArtworksTable").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action='delete']");
      if (btn) del(parseInt(btn.getAttribute("data-id"), 10));
    });
    load();
  }

  CS.Admin = CS.Admin || {};
  CS.Admin.Artworks = { init: init };
  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});