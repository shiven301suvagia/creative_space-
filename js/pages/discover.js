(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var PER_PAGE = 12;
  var CATEGORIES = { painting: "Painting", illustration: "Illustration", photography: "Photography", printmaking: "Printmaking", digital: "Digital", sketch: "Sketch", mixed: "Mixed media" };

  var state = { page: 1, q: "", category: "" };
  var ticket = 0; /* only the latest request may draw, so a slow answer never overwrites a newer one */

  function isFiltered() { return !!(state.q || state.category); }

  /* ---------- Wall or grid ----------
     The wall is for wandering through everything. Search and filters always show the plain grid, and so does
     anyone who has asked their device for less motion. */
  var VIEW_KEY = "cs.discover.view";
  var wall = null;
  var mode = "grid";
  var pref = "wall";
  try { pref = window.localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "wall"; } catch (e) { /* storage off */ }

  function wallAllowed() { return !!CS.Wall && !U.prefersReducedMotion(); }
  function wantWall() { return wallAllowed() && !isFiltered() && pref === "wall"; }

  function paintToggle() {
    var t = U.qs("#viewToggle");
    t.hidden = !wallAllowed() || isFiltered();
    U.qsa("[data-view]", t).forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-view") === (wantWall() ? "wall" : "grid") ? "true" : "false");
    });
  }

  function showWall() {
    mode = "wall";
    U.qs(".discover").classList.add("is-wall");
    ticket++; /* any grid request still in flight must not draw */
    var grid = U.qs("#discoverGrid");
    grid.hidden = true;
    U.qs("#discoverPager").textContent = "";
    UI.emptyState(U.qs("#discoverEmpty"), false);
    setStatus("Loading the wall…");
    wall.start().catch(function () { showGrid(); });
  }

  function showGrid() {
    if (wall && wall.isActive()) wall.stop();
    mode = "grid";
    U.qs(".discover").classList.remove("is-wall");
    U.qs("#discoverGrid").hidden = false;
    load(1);
  }

  function refresh() {
    paintToggle();
    if (wantWall()) { if (mode !== "wall" || !wall.isActive()) showWall(); }
    else showGrid();
  }

  function choose(view) {
    pref = view;
    try { window.localStorage.setItem(VIEW_KEY, view); } catch (e) { /* storage off */ }
    refresh();
    var top = U.qs(".discover__status");
    if (top) top.scrollIntoView({ behavior: "auto", block: "start" });
  }

  /* Keep the address in step with the filters, so a search can be shared and Back/Reload behave. */
  function syncUrl() {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.category) p.set("category", state.category);
    var qs = p.toString();
    history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
  }

  function describe(total) {
    if (!isFiltered()) return total + (total === 1 ? " artwork" : " artworks");
    var text = total + (total === 1 ? " result" : " results");
    if (state.q) text += " for “" + state.q + "”";
    if (state.category) text += " in " + (CATEGORIES[state.category] || state.category);
    return text;
  }

  function showEmpty(title, body) {
    U.qs("#emptyClear").hidden = !isFiltered();
    U.qs("#clearFilters").hidden = true; /* the empty state carries its own button */
    UI.emptyState(U.qs("#discoverEmpty"), true, title, body);
  }

  function setStatus(text) {
    U.qs("#discoverCount").textContent = text;
    U.qs("#clearFilters").hidden = !isFiltered();
  }

  function render(data) {
    var grid = U.qs("#discoverGrid");
    UI.setBusy(grid, false);
    U.qsa("[data-skeleton]", grid).forEach(function (s) { s.remove(); });
    grid.textContent = "";
    setStatus(describe(data.total));
    if (!data.items.length) {
      showEmpty("Nothing matches that", "Try a different word, or clear the filters.");
      return;
    }
    UI.emptyState(U.qs("#discoverEmpty"), false);
    data.items.forEach(function (a) { grid.appendChild(UI.printCard(a)); });
    UI.bindLikes(grid);
    UI.revealAll(grid);
    UI.pager(U.qs("#discoverPager"), data, function (p) {
      load(p);
      var top = U.qs(".discover__status");
      if (top) top.scrollIntoView({ behavior: U.prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });
  }

  function load(p) {
    state.page = p || 1;
    var mine = ++ticket;
    var grid = U.qs("#discoverGrid");
    UI.setBusy(grid, true);
    UI.skeleton(U.qsa("[data-skeleton]", grid), true);
    UI.emptyState(U.qs("#discoverEmpty"), false);
    U.qs("#discoverPager").textContent = "";
    var call = isFiltered()
      ? API.artworks.search({ q: state.q, category: state.category, page: state.page, per_page: PER_PAGE })
      : API.artworks.list({ page: state.page, per_page: PER_PAGE });
    call.then(function (data) {
      if (mine === ticket) render(data);
    }).catch(function (err) {
      if (mine !== ticket) return;
      UI.setBusy(grid, false);
      U.qsa("[data-skeleton]", grid).forEach(function (s) { s.hidden = true; });
      setStatus("");
      showEmpty("Artwork didn’t load", (err && err.message) || "Check your connection and try again.");
    });
  }

  function setChip(value) {
    var radio = U.qs('input[name="category"][value="' + value + '"]');
    if (radio) radio.checked = true;
  }

  function clearFilters() {
    state.q = ""; state.category = "";
    U.qs("#searchInput").value = "";
    setChip("");
    syncUrl();
    refresh();
  }

  function init() {
    var params = new URLSearchParams(window.location.search);
    var cat = params.get("category") || "";
    state.q = (params.get("q") || "").trim().slice(0, 80);
    state.category = CATEGORIES[cat] ? cat : "";
    var search = U.qs("#searchInput");
    search.value = state.q;
    setChip(state.category);

    var onSearch = U.debounce(function () {
      state.q = search.value.trim();
      syncUrl();
      refresh();
    }, 260);
    U.qs(".discover__filters").addEventListener("submit", function (e) { e.preventDefault(); });
    search.addEventListener("input", onSearch);
    U.qsa('input[name="category"]').forEach(function (r) {
      r.addEventListener("change", function () {
        state.category = r.value;
        syncUrl();
        refresh();
      });
    });
    U.qs("#clearFilters").addEventListener("click", clearFilters);
    U.qs("#emptyClear").addEventListener("click", clearFilters);

    if (CS.Wall) {
      wall = CS.Wall.create({
        root: U.qs("#wall"), track: U.qs("#wallTrack"), stage: U.qs("#wallStage"), plane: U.qs("#wallPlane"), hint: U.qs("#wallHint"),
        onReady: function (total) {
          setStatus(total + (total === 1 ? " artwork" : " artworks") + ", mixed up. Scroll to wander. Grid view is newest first.");
        },
        onEmpty: function () { showGrid(); }
      });
      U.qsa("[data-view]", U.qs("#viewToggle")).forEach(function (b) {
        b.addEventListener("click", function () { choose(b.getAttribute("data-view")); });
      });
      U.qs("#wallGrid").addEventListener("click", function () { choose("grid"); });
      U.qs("#wallSkip").addEventListener("click", function () { wall.skipToFooter(); });
    }
    refresh();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});
