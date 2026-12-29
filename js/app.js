(function (CS) {
  "use strict";

  var U = CS.Utils;
  var S = CS.Store;
  var Auth = CS.Auth;
  var UI = CS.UI;

  /* ---------- Theme ---------- */
  var META_COLOR = { light: "#F6F5F0", night: "#0A0B0E" };

  function applyTheme(theme) {
    var t = theme === "night" ? "night" : "light";
    document.documentElement.setAttribute("data-theme", t);
    var meta = U.qs('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", META_COLOR[t]);
    var ft = U.qs("#footerTheme");
    if (ft) ft.textContent = t === "night" ? "Dark theme" : "Light theme";
    var btn = U.qs("#themeToggle");
    if (btn) {
      btn.setAttribute("aria-pressed", t === "night" ? "true" : "false");
      btn.setAttribute("aria-label", t === "night" ? "Switch to light theme" : "Switch to dark theme");
    }
  }

  function initTheme() {
    applyTheme(document.documentElement.getAttribute("data-theme"));
    var btn = U.qs("#themeToggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "night" ? "light" : "night";
      S.setTheme(next);
      var run = function () { applyTheme(next); };
      if (CS.Motion) CS.Motion.switchTheme(run, btn); else run();
    });
  }

  /* ---------- Nav ---------- */
  function updateNav() {
    var nav = U.qs("#siteNav");
    if (!nav) return;
    if (!Auth.isLoggedIn()) nav.setAttribute("data-nav-state", "guest");
    else if (Auth.isAdmin()) nav.setAttribute("data-nav-state", "admin");
    else nav.setAttribute("data-nav-state", "member");

    var logoutBtn = U.qs("#navLogout");
    if (logoutBtn) logoutBtn.addEventListener("click", function () { Auth.logout(); });

    var year = U.qs("[data-year]");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  function initMobileMenu() {
    var toggle = U.qs("#navToggle");
    var menu = U.qs("#navMenu");
    if (!toggle || !menu) return;
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      toggle.setAttribute("aria-label", open ? "Open menu" : "Close menu");
      menu.classList.toggle("is-open", !open);
    });
  }

  /* ---------- Pinboard drag ---------- */
  var PIN_KEY = "cs.pinboard.";
  function place(print, x, y) {
    print.style.setProperty("--tx", x + "px");
    print.style.setProperty("--ty", y + "px");
  }
  function initPinboard() {
    U.qsa("[data-pinboard]").forEach(function (board) {
      var prints = U.qsa("[data-draggable]", board);
      prints.forEach(function (print) {
        var id = print.getAttribute("data-artwork-id") || "";
        var saved = null;
        try { saved = JSON.parse(window.localStorage.getItem(PIN_KEY + id) || "null"); } catch (e) { saved = null; }
        var hasSaved = !!saved && typeof saved.x === "number" && typeof saved.y === "number";
        if (hasSaved) {
          place(print, saved.x, saved.y);
        }

        var startX = 0, startY = 0, curX = hasSaved ? saved.x : 0, curY = hasSaved ? saved.y : 0, dragging = false;

        function onDown(e) {
          var t = e.touches ? e.touches[0] : e;
          dragging = true;
          print.classList.add("is-dragging");
          print.setAttribute("aria-grabbed", "true");
          startX = t.clientX - curX;
          startY = t.clientY - curY;
          document.addEventListener("mousemove", onMove);
          document.addEventListener("touchmove", onMove, { passive: false });
          document.addEventListener("mouseup", onUp);
          document.addEventListener("touchend", onUp);
        }
        function onMove(e) {
          if (!dragging) return;
          if (e.cancelable) e.preventDefault();
          var t = e.touches ? e.touches[0] : e;
          curX = t.clientX - startX;
          curY = t.clientY - startY;
          place(print, curX, curY);
        }
        function onUp() {
          if (!dragging) return;
          dragging = false;
          print.classList.remove("is-dragging");
          print.setAttribute("aria-grabbed", "false");
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("touchmove", onMove);
          document.removeEventListener("mouseup", onUp);
          document.removeEventListener("touchend", onUp);
          try { window.localStorage.setItem(PIN_KEY + id, JSON.stringify({ x: curX, y: curY })); } catch (e) { /* ignore */ }
        }

        // Mouse can grab anywhere on the print. Touch uses the handle, so the page can still scroll past it.
        print.addEventListener("mousedown", function (e) {
          if (e.button !== 0) return;
          e.preventDefault();
          board.__z = (board.__z || 10) + 1;
          print.style.zIndex = String(board.__z);
          onDown(e);
        });
        var grip = U.qs(".pinboard__handle", print);
        if (grip) grip.addEventListener("touchstart", function (e) {
          board.__z = (board.__z || 10) + 1;
          print.style.zIndex = String(board.__z);
          onDown(e);
        }, { passive: true });

        print.addEventListener("keydown", function (e) {
          var step = e.shiftKey ? 24 : 8;
          var dx = 0, dy = 0;
          if (e.key === "ArrowLeft") dx = -step;
          else if (e.key === "ArrowRight") dx = step;
          else if (e.key === "ArrowUp") dy = -step;
          else if (e.key === "ArrowDown") dy = step;
          else return;
          e.preventDefault();
          curX += dx; curY += dy;
          place(print, curX, curY);
          try { window.localStorage.setItem(PIN_KEY + id, JSON.stringify({ x: curX, y: curY })); } catch (err) { /* ignore */ }
        });
      });
    });
  }

  /* ---------- Idle timeout ---------- */
  var IDLE_CHECK_MS = 60 * 1000;
  var lastTouch = 0;
  function initIdle() {
    if (!Auth.isLoggedIn()) return;
    S.touchSession();
    ["click", "keydown", "scroll", "pointerdown"].forEach(function (ev) {
      document.addEventListener(ev, function () {
        var now = Date.now();
        if (now - lastTouch > 5000) { lastTouch = now; S.touchSession(); }
      }, { passive: true });
    });
    setInterval(function () {
      if (!Auth.isLoggedIn()) return;
      if (S.isSessionExpired()) {
        S.clearSession();
        UI.toast("You were signed out after 30 minutes of inactivity.", "error");
        setTimeout(function () { window.location.href = Auth.url("login.html"); }, 1200);
      }
    }, IDLE_CHECK_MS);
  }

  function boot() {
    initTheme();
    updateNav();
    initMobileMenu();
    initPinboard();
    initIdle();
    Auth.guard();
    UI.initPasswordToggles();
    UI.initFieldErrorClearing();
    UI.revealAll();
  }

  CS.App = { init: boot };
  document.addEventListener("DOMContentLoaded", boot);
})(window.CS = window.CS || {});