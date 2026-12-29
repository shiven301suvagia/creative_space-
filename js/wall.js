(function (CS) {
  "use strict";

  /* The wall: artwork hangs on a slanted 3D wall that rolls past as you scroll, and never ends.
     It is driven by the page's own scroll (a tall track with a sticky stage), so the wheel, touch, keyboard and
     scrollbar all work. Only the rows near the screen exist in the page, so it stays fast however far you go. */

  var U = CS.Utils, UI = CS.UI, API = CS.API;
  var PAGE_SIZE = 24;
  var TRAVEL = 1.06; /* wall pixels per scrolled pixel: a little over 1 makes up for the tilt foreshortening */

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function create(opts) {
    var root = opts.root, track = opts.track, stage = opts.stage, plane = opts.plane;
    var active = false, bound = false;
    var items = [], nextPage = 1, pages = 1, total = 0, loading = false, exhausted = false;
    var perms = {};
    var rows = new Map();
    var cfg = null, rowsTotal = 0, target = 0, cur = 0, raf = 0, introRaf = 0, skipping = false, skipY = 0;
    var hint = opts.hint;

    /* ---------- data ---------- */
    function loadMore() {
      if (loading || exhausted) return Promise.resolve();
      loading = true;
      return API.artworks.list({ page: nextPage, per_page: PAGE_SIZE }).then(function (d) {
        var fresh = shuffle((d.items || []).slice(), Math.random);
        items = items.concat(fresh);
        pages = d.pages || 1; total = d.total || items.length; nextPage++;
        if (nextPage > pages || !fresh.length) exhausted = true;
        loading = false;
      }, function (err) { loading = false; throw err; });
    }

    /* The piece at position k. Once everything is loaded the list repeats in a fresh order each lap. */
    function itemAt(k) {
      if (k < items.length) return items[k];
      if (!exhausted || !items.length) return null;
      var n = items.length, lap = Math.floor(k / n), pos = k % n;
      var perm = perms[lap];
      if (!perm) {
        perm = []; for (var i = 0; i < n; i++) perm.push(i);
        perm = perms[lap] = shuffle(perm, mulberry(lap * 7919 + 13));
      }
      return items[perm[pos]];
    }

    /* ---------- layout ---------- */
    function layout() {
      var header = U.qs(".site-header");
      var top = header ? header.offsetHeight : 64;
      root.style.setProperty("--wall-top", top + "px");
      var w = stage.clientWidth, h = stage.clientHeight;
      var small = w < 700;
      var cols = w >= 2200 ? 8 : w >= 1600 ? 7 : w >= 1100 ? 6 : w >= 800 ? 5 : w >= 520 ? 3 : 2;
      var planeW = Math.round(w * (small ? 1.06 : 1.3));
      var gap = small ? 14 : Math.round(clamp(w * 0.018, 16, 28));
      var pad = Math.round(planeW * 0.04);
      var colW = Math.floor((planeW - 2 * pad - gap * (cols - 1)) / cols);
      var cardH = Math.round((colW - 16) * 1.25) + 16 + 60;
      var rowH = cardH + Math.round(gap * 1.6);
      cfg = {
        top: top, w: w, h: h, cols: cols, planeW: planeW, gap: gap, pad: pad, colW: colW, cardH: cardH, rowH: rowH,
        topPad: Math.round(h * 0.1), stagger: Math.round(rowH * 0.3),
        rx: small ? 7 : 13, ry: small ? -9 : -19
      };
      plane.style.width = planeW + "px";
      plane.style.marginLeft = (-planeW / 2) + "px";
      plane.style.setProperty("--cols", String(cols));
      plane.style.setProperty("--col-w", colW + "px");
      plane.style.setProperty("--card-h", cardH + "px");
      plane.style.setProperty("--row-h", rowH + "px");
      plane.style.setProperty("--gap", gap + "px");
      plane.style.setProperty("--pad", pad + "px");
      plane.style.setProperty("--stagger", cfg.stagger + "px");
      stage.style.perspective = (small ? 1100 : 1500) + "px";
    }
    function rowTop(r) { return cfg.topPad + r * cfg.rowH; }
    function setTrackHeight() { track.style.height = Math.round(cfg.h + (rowsTotal * cfg.rowH) / TRAVEL) + "px"; }

    /* ---------- rows ---------- */
    function makeRow(r) {
      var row = U.el("div", { class: "spiral__row" });
      row.style.top = rowTop(r) + "px";
      row.setAttribute("data-row", String(r));
      for (var c = 0; c < cfg.cols; c++) {
        var k = r * cfg.cols + c;
        var a = itemAt(k);
        if (!a) return null; /* not loaded yet: try again when it arrives */
        var cell = U.el("div", { class: "spiral__cell" + (c % 2 ? " spiral__cell--drop" : "") });
        cell.style.setProperty("--z", ((k * 37) % 5) * 9 + "px");
        var card = UI.printCard(a);
        card.__k = k;
        var img = U.qs(".print-card__img", card);
        if (img) { img.loading = "eager"; img.decoding = "async"; }
        cell.appendChild(card);
        row.appendChild(cell);
      }
      UI.revealAll(row);
      return row;
    }

    function insertRow(r, row) {
      var before = null;
      for (var i = 0; i < plane.children.length; i++) {
        if (parseInt(plane.children[i].getAttribute("data-row"), 10) > r) { before = plane.children[i]; break; }
      }
      plane.insertBefore(row, before);
      rows.set(r, row);
    }

    function render() {
      if (!active || !cfg) return;
      plane.style.transform = "rotateX(" + cfg.rx + "deg) rotateY(" + cfg.ry + "deg) translate3d(0," + (-Math.round(cur * 10) / 10) + "px,0)";
      var first = Math.max(0, Math.floor((cur - cfg.topPad - cfg.rowH * 2.5) / cfg.rowH));
      var last = Math.ceil((cur + cfg.h * 1.6 + cfg.rowH * 2.5 - cfg.topPad) / cfg.rowH);
      var missing = false;
      for (var r = first; r <= last; r++) {
        if (rows.has(r)) continue;
        var row = makeRow(r);
        if (row) insertRow(r, row); else missing = true;
      }
      rows.forEach(function (row, r) {
        if ((r < first || r > last) && !row.contains(document.activeElement)) { row.remove(); rows.delete(r); }
      });
      if (missing || (!exhausted && last * cfg.cols > items.length - cfg.cols * 8)) {
        loadMore().then(function () { if (active) render(); }, function () { /* the next scroll tries again */ });
      }
      if (!skipping && last + 10 > rowsTotal) { rowsTotal = last + 24; setTrackHeight(); }
      if (hint && cur > 80 && !hint.hidden) hint.hidden = true;
    }

    /* ---------- scrolling ---------- */
    function onScroll() {
      if (!active || !cfg) return;
      var rect = track.getBoundingClientRect();
      var px = Math.max(0, cfg.top - rect.top);
      px = Math.min(px, Math.max(0, track.offsetHeight - cfg.h));
      target = px * TRAVEL;
      if (skipping && window.scrollY < skipY - cfg.h * 0.6) skipping = false; /* only scrolling back up resumes the endless wall */
      loop();
    }
    function loop() { if (!raf) raf = requestAnimationFrame(tick); }
    function tick() {
      raf = 0;
      var d = target - cur;
      if (Math.abs(d) < 0.4) cur = target; else cur += d * 0.16;
      render();
      if (cur !== target) loop();
    }

    function onResize() {
      if (!active) return;
      clearTimeout(onResize._t);
      onResize._t = setTimeout(function () {
        rows.forEach(function (row) { row.remove(); });
        rows.clear();
        layout();
        rowsTotal = Math.max(rowsTotal, Math.ceil(cfg.h / cfg.rowH) + 24);
        setTrackHeight();
        onScroll(); render();
      }, 160);
    }

    /* A focused print that is off screen scrolls the page to it, so keyboard users never lose their place. */
    function onFocusIn(e) {
      var row = e.target.closest ? e.target.closest(".spiral__row") : null;
      if (!row || !cfg) return;
      var r = parseInt(row.getAttribute("data-row"), 10);
      var y = rowTop(r);
      if (y >= cur && y + cfg.rowH <= cur + cfg.h * 0.92) return;
      var needed = Math.max(0, (y - cfg.topPad - cfg.h * 0.12) / TRAVEL);
      var absTop = track.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, absTop - cfg.top + needed);
    }

    /* ---------- the swirl ---------- */
    function intro() {
      cancelAnimationFrame(introRaf);
      var cells = [];
      rows.forEach(function (row, r) {
        if (rowTop(r) > cfg.h * 0.95) return;
        U.qsa(".spiral__cell", row).forEach(function (cell, c) { cells.push({ cell: cell, r: r, c: c }); });
      });
      if (!cells.length) return;
      shuffle(cells, Math.random);
      cells = cells.slice(0, 20);
      var vis = window.innerHeight - Math.max(0, stage.getBoundingClientRect().top);
      var cx = cfg.planeW / 2, cy = cfg.topPad + clamp(vis * 0.5, cfg.h * 0.18, cfg.h * 0.42);
      var unit = Math.min(cfg.w, cfg.h) * 0.017;
      cells.forEach(function (o, j) {
        o.fx = cfg.pad + o.c * (cfg.colW + cfg.gap) + cfg.colW / 2;
        o.fy = rowTop(o.r) + (o.c % 2 ? cfg.stagger : 0) + cfg.cardH / 2;
        o.th = j * 0.62 + Math.random() * 0.3;
        o.rad = 16 + j * unit;
        o.delay = j * 50;
        o.cell.style.opacity = "0";
        o.cell.style.willChange = "transform, opacity";
      });
      var D = 1150, total = cells[cells.length - 1].delay + D + 150, t0 = performance.now();
      function frame(now) {
        var t = now - t0;
        cells.forEach(function (o) {
          var u = clamp((t - o.delay) / D, 0, 1);
          var e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          var ang = o.th + t * 0.004;
          var sx = cx + o.rad * Math.cos(ang), sy = cy + o.rad * Math.sin(ang);
          var dx = (sx - o.fx) * (1 - e) , dy = (sy - o.fy) * (1 - e);
          var s = 0.2 + 0.8 * e, rot = (1 - e) * (o.c % 2 ? -220 : 220), z = -460 * (1 - e);
          o.cell.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px," + z.toFixed(1) + "px) rotate(" + rot.toFixed(1) + "deg) scale(" + s.toFixed(3) + ")";
          o.cell.style.opacity = String(clamp((t - o.delay + 140) / 240, 0, 1));
        });
        if (t < total) introRaf = requestAnimationFrame(frame);
        else cells.forEach(function (o) { o.cell.style.transform = ""; o.cell.style.opacity = ""; o.cell.style.willChange = ""; });
      }
      introRaf = requestAnimationFrame(frame);
    }

    /* ---------- on / off ---------- */
    function bind() {
      if (bound) return; bound = true;
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize);
      plane.addEventListener("focusin", onFocusIn);
    }
    function unbind() {
      if (!bound) return; bound = false;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      plane.removeEventListener("focusin", onFocusIn);
    }

    root.__viewerSource = function (card) {
      if (card.__k === undefined) return null;
      return {
        index: card.__k,
        source: {
          total: 0,
          at: function (k) {
            var a = itemAt(k);
            if (!a || (!exhausted && k > items.length - 6)) loadMore().catch(function () {});
            return a;
          },
          canPrev: function (k) { return k > 0; },
          canNext: function (k) { return itemAt(k + 1) !== null; }
        }
      };
    };

    return {
      start: function () {
        active = true; skipping = false;
        root.hidden = false;
        stage.setAttribute("aria-busy", "true");
        layout();
        rowsTotal = Math.ceil(cfg.h / cfg.rowH) + 24;
        setTrackHeight();
        cur = target = 0;
        if (hint) hint.hidden = false;
        return (items.length ? Promise.resolve() : loadMore()).then(function () {
          if (!active) return;
          if (!items.length) { if (opts.onEmpty) opts.onEmpty(); return; }
          bind();
          onScroll();
          cur = target;
          render();
          stage.setAttribute("aria-busy", "false");
          if (opts.onReady) opts.onReady(total);
          intro();
        });
      },
      stop: function () {
        active = false;
        unbind();
        cancelAnimationFrame(raf); raf = 0;
        cancelAnimationFrame(introRaf);
        rows.forEach(function (row) { row.remove(); });
        rows.clear();
        root.hidden = true;
        track.style.height = "";
      },
      skipToFooter: function () {
        skipping = true;
        var f = document.getElementById("siteFooter");
        if (!f) return;
        skipY = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: skipY, behavior: "instant" });
        var a = U.qs("a", f);
        if (a) a.focus({ preventScroll: true });
      },
      isActive: function () { return active; }
    };
  }

  CS.Wall = { create: create };
})(window.CS = window.CS || {});
