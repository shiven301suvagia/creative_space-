(function (CS) {
  "use strict";

  var U = CS.Utils, UI = CS.UI, API = CS.API;

  function paintCount(n) {
    U.qs("#savedCount").textContent = n + (n === 1 ? " piece saved" : " pieces saved");
  }

  function showEmpty(on) { UI.emptyState(U.qs("#savedEmpty"), on); }

  function init() {
    var grid = U.qs("#savedGrid");
    var ids = CS.Engage.Saved.ids().slice().reverse(); /* newest saved first */
    if (!ids.length) { UI.setBusy(grid, false); showEmpty(true); return; }

    Promise.all(ids.map(function (id) {
      return API.artworks.get(id).catch(function (err) {
        if (err && err.code === 404) CS.Engage.Saved.remove(id); /* the piece was deleted: forget it */
        return null;
      });
    })).then(function (list) {
      var items = list.filter(Boolean);
      UI.setBusy(grid, false);
      if (!items.length) { showEmpty(true); paintCount(0); return; }
      items.forEach(function (a) { grid.appendChild(UI.printCard(a)); });
      UI.bindLikes(grid);
      UI.revealAll(grid);
      paintCount(items.length);
    }).catch(function () {
      UI.setBusy(grid, false);
      UI.emptyState(U.qs("#savedEmpty"), true, "Saved art didn’t load", "Check your connection and try again.");
    });

    /* Un-saving here takes the print off this page. */
    document.addEventListener("cs:saved", function (e) {
      if (e.detail.saved) return;
      var card = U.qs('[data-artwork-id="' + e.detail.id + '"]', grid);
      if (!card) return;
      card.remove();
      var left = U.qsa(".print-card", grid).length;
      paintCount(left);
      if (!left) showEmpty(true);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});
