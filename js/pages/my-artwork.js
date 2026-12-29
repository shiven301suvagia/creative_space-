(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var state = { page: 1, items: [] };
  var editing = null;

  function render(items, total) {
    var grid = U.qs("#myGrid");
    UI.setBusy(grid, false);
    U.qsa("[data-skeleton]", grid).forEach(function (s) { s.remove(); });
    grid.textContent = "";
    U.qs("#myCount").textContent = total + (total === 1 ? " artwork" : " artworks");
    if (!items.length) { UI.emptyState(U.qs("#myEmpty"), true); return; }
    UI.emptyState(U.qs("#myEmpty"), false);
    items.forEach(function (a) {
      var card = UI.printCard(a);
      var body = U.qs(".print-card__body", card);
      var actions = U.el("div", { class: "print-card__actions" });
      actions.appendChild(U.el("button", { class: "print-card__action", type: "button", text: "Edit", "aria-label": "Edit " + (a.title || "artwork"), "data-edit": a.id }));
      actions.appendChild(U.el("button", { class: "print-card__action print-card__action--danger", type: "button", text: "Delete", "aria-label": "Delete " + (a.title || "artwork"), "data-delete": a.id }));
      body.appendChild(actions);
      grid.appendChild(card);
    });
    UI.revealAll(grid);
  }

  function load(page) {
    state.page = page || 1;
    var grid = U.qs("#myGrid");
    UI.setBusy(grid, true);
    UI.skeleton(U.qsa("[data-skeleton]", grid), true);
    UI.emptyState(U.qs("#myEmpty"), false);
    var me = CS.Auth.currentUser();
    if (!me) return;
    API.users.artworks(me.id, state.page).then(function (data) {
      state.items = data.items;
      render(data.items, data.total);
      UI.pager(U.qs("#myPager"), data, function (p) { load(p); });
    }).catch(function (err) {
      UI.setBusy(grid, false);
      UI.toast(err.message || "Could not load artwork.", "error");
    });
  }

  function openEdit(id) {
    var aw = state.items.find(function (a) { return a.id === id; });
    if (!aw) return;
    editing = aw;
    U.qs("#editTitle").value = aw.title || "";
    U.qs("#editDescription").value = aw.description || "";
    U.qs("#editCategory").value = aw.category || "painting";
    UI.formError("editError", "");
    U.qs("#editDialog").showModal();
    U.qs("#editTitle").focus();
  }

  function saveEdit(e) {
    e.preventDefault();
    if (!editing) return;
    var title = U.qs("#editTitle").value.trim();
    if (!title) { UI.fieldErrorFor("editTitle", "Title is required."); return; }
    UI.fieldErrorFor("editTitle", "");
    var payload = {
      title: title,
      description: U.qs("#editDescription").value.trim(),
      category: U.qs("#editCategory").value
    };
    var btn = U.qs("#editForm button[type=submit]");
    btn.disabled = true;
    API.artworks.update(editing.id, payload).then(function (updated) {
      UI.toast("Changes saved.", "success");
      U.qs("#editDialog").close();
      load(state.page);
    }).catch(function (err) {
      UI.formError("editError", err.message || "Could not save.");
    }).then(function () { btn.disabled = false; });
  }

  function removeArtwork(id) {
    var aw = state.items.find(function (a) { return a.id === id; });
    var name = aw && aw.title ? "“" + aw.title + "”" : "this artwork";
    UI.confirm({
      title: "Delete " + name + "?",
      body: "This removes the artwork along with its likes and notes. You can’t undo this.",
      confirmLabel: "Delete artwork",
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      API.artworks.remove(id).then(function () {
        UI.toast("Artwork deleted.", "success");
        /* if that was the last piece on this page, step back one page */
        load(state.items.length === 1 && state.page > 1 ? state.page - 1 : state.page);
      }).catch(function (err) {
        UI.toast(err.message || "Could not delete.", "error");
      });
    });
  }

  function init() {
    if (!CS.Auth.requireAuth()) return;
    load(1);
    var grid = U.qs("#myGrid");
    UI.bindLikes(grid);
    grid.addEventListener("click", function (e) {
      var edit = e.target.closest("[data-edit]");
      if (edit) { openEdit(parseInt(edit.getAttribute("data-edit"), 10)); return; }
      var del = e.target.closest("[data-delete]");
      if (del) removeArtwork(parseInt(del.getAttribute("data-delete"), 10));
    });
    U.qs("#editForm").addEventListener("submit", saveEdit);
    U.qs("#editCancel").addEventListener("click", function () { U.qs("#editDialog").close(); });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});