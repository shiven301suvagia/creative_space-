(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  /* The prints drop in once per visit; remember it so coming back to the home page stays calm. */
  function markLanded() {
    try { window.sessionStorage.setItem("cs.landed", "1"); } catch (e) { /* ignore */ }
  }

  function renderFeatured(data) {
    var grid = U.qs("#featuredGrid");
    if (!grid) return;
    U.qsa("[data-skeleton]", grid).forEach(function (s) { s.remove(); });
    grid.textContent = "";
    if (!data.items.length) {
      UI.emptyState(U.qs(".featured [data-empty]"), true);
      return;
    }
    data.items.slice(0, 8).forEach(function (a) {
      grid.appendChild(UI.printCard(a));
    });
    UI.revealAll(grid);
  }

  function loadFeatured() {
    var grid = U.qs("#featuredGrid");
    if (!grid) return;
    UI.setBusy(grid, true);
    UI.skeleton(U.qsa("[data-skeleton]", grid), true);
    UI.emptyState(U.qs(".featured [data-empty]"), false);
    API.artworks.list({ page: 1, per_page: 10 }).then(function (data) {
      renderFeatured(data);
      UI.setBusy(grid, false);
    }).catch(function (err) {
      UI.setBusy(grid, false);
      UI.emptyState(U.qs(".featured [data-empty]"), true, "The wall is quiet", err.message || "Could not load artwork.");
    });
  }

  function init() {
    setTimeout(markLanded, 1400);
    loadFeatured();
    var grid = U.qs("#featuredGrid");
    UI.bindLikes(grid);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});