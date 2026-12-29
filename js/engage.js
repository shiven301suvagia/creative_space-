(function (CS) {
  "use strict";

  /* Things that bring people back: a private saved collection, and small one-time celebrations.
     Everything here lives in this browser's storage. When the back end exists, Saved becomes
     GET/POST/DELETE /saved and nothing else in the pages has to change. */

  var U = CS.Utils;
  var NS = "cs.";
  var MAX_SAVED = 200;

  function read(k) { try { return JSON.parse(window.localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { try { window.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function who() { var u = CS.Store.getUser(); return u && u.id ? String(u.id) : "guest"; }
  function savedKey(owner) { return NS + "saved." + (owner || who()); }

  /* ---------- Saved ---------- */
  function ids() {
    var a = read(savedKey());
    return Array.isArray(a) ? a.filter(function (n) { return typeof n === "number" && isFinite(n); }) : [];
  }

  function emit(id, saved) {
    try { document.dispatchEvent(new CustomEvent("cs:saved", { detail: { id: id, saved: saved } })); } catch (e) { /* old browser */ }
  }

  var Saved = {
    ids: ids,
    count: function () { return ids().length; },
    has: function (id) { return ids().indexOf(id) !== -1; },
    /* Returns true if now saved, false if now removed, null if the list is full or storage is off. */
    toggle: function (id) {
      var list = ids();
      var at = list.indexOf(id);
      if (at !== -1) { list.splice(at, 1); if (!write(savedKey(), list)) return null; emit(id, false); return false; }
      if (list.length >= MAX_SAVED) return null;
      list.push(id);
      if (!write(savedKey(), list)) return null;
      emit(id, true);
      return true;
    },
    remove: function (id) {
      var list = ids().filter(function (n) { return n !== id; });
      write(savedKey(), list);
    }
  };

  /* Artwork saved while logged out is kept when the person logs in. */
  function mergeGuest() {
    if (who() === "guest") return;
    var guest = read(savedKey("guest"));
    if (!Array.isArray(guest) || !guest.length) return;
    var mine = ids();
    guest.forEach(function (n) { if (typeof n === "number" && mine.indexOf(n) === -1 && mine.length < MAX_SAVED) mine.push(n); });
    write(savedKey(), mine);
    try { window.localStorage.removeItem(savedKey("guest")); } catch (e) { /* ignore */ }
  }

  /* ---------- One-time moments ---------- */
  function once(name) {
    var k = NS + "milestone." + who() + "." + name;
    try {
      if (window.localStorage.getItem(k)) return false;
      window.localStorage.setItem(k, "1");
    } catch (e) { return false; }
    return true;
  }

  function celebrate(message) {
    if (CS.UI && CS.UI.toast) CS.UI.toast(message, "celebrate");
    if (U.prefersReducedMotion()) return;
    var burst = U.el("div", { class: "burst", "aria-hidden": "true" });
    for (var i = 0; i < 14; i++) {
      var dot = U.el("i", { class: "burst__dot" });
      dot.style.setProperty("--a", Math.round((360 / 14) * i + (i % 2 ? 8 : -8)) + "deg");
      dot.style.setProperty("--d", (46 + (i % 3) * 16) + "px");
      burst.appendChild(dot);
    }
    document.body.appendChild(burst);
    setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 1100);
  }

  /* A moment that should appear on the next page, such as after an upload redirects. */
  function later(message) {
    try { window.sessionStorage.setItem(NS + "celebrate", message); } catch (e) { /* ignore */ }
  }

  function showPending() {
    var m = null;
    try { m = window.sessionStorage.getItem(NS + "celebrate"); window.sessionStorage.removeItem(NS + "celebrate"); } catch (e) { return; }
    if (m) setTimeout(function () { celebrate(m); }, 600);
  }

  CS.Engage = {
    Saved: Saved,
    once: once,
    celebrate: celebrate,
    later: later,
    firstLike: function () { if (once("firstLike")) celebrate("Your first like. The artist will feel that."); },
    firstSave: function () { if (once("firstSave")) CS.UI.toast("Saved. Everything you keep is under Saved in the menu."); },
    firstUpload: function () { if (once("firstUpload")) later("Your first piece is on the wall. Welcome."); }
  };

  document.addEventListener("DOMContentLoaded", function () { mergeGuest(); showPending(); });
})(window.CS = window.CS || {});
