(function (CS) {
  "use strict";

  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = String(v);
        else if (k === "dataset") { for (var d in v) { if (Object.prototype.hasOwnProperty.call(v, d)) node.dataset[d] = String(v[d]); } }
        else if (k === "on") { for (var e in v) { if (Object.prototype.hasOwnProperty.call(v, e)) node.addEventListener(e, v[e]); } }
        else if (k.indexOf("aria-") === 0 || k === "role" || k === "hidden" || k === "open" || k === "disabled") node.setAttribute(k, v === true ? "true" : String(v));
        else node.setAttribute(k, String(v));
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
      });
    }
    return node;
  }

  function on(target, type, handler, opts) { target.addEventListener(type, handler, opts || false); }

  function debounce(fn, wait) {
    var t = null;
    return function () {
      var ctx = this, args = arguments;
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; fn.apply(ctx, args); }, wait);
    };
  }

  function formatDate(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function timeAgo(iso) {
    if (!iso) return "—";
    var then = new Date(iso).getTime();
    if (isNaN(then)) return "—";
    var diff = Math.max(0, Date.now() - then);
    var s = Math.floor(diff / 1000);
    if (s < 60) return s + "s ago";
    var m = Math.floor(s / 60);
    if (m < 60) return m + "m ago";
    var h = Math.floor(m / 60);
    if (h < 24) return h + "h ago";
    var d = Math.floor(h / 24);
    if (d < 30) return d + "d ago";
    var mo = Math.floor(d / 30);
    if (mo < 12) return mo + "mo ago";
    return Math.floor(mo / 12) + "y ago";
  }

  function validateEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));
  }

  function validatePassword(v) {
    var s = String(v || "");
    return s.length >= 8 && /[A-Z]/.test(s) && /\d/.test(s);
  }

  function imageUrl(u) {
    if (!u) return "assets/decorative/artwork-blank.svg";
    if (u.indexOf("data:") === 0 || u.indexOf("assets/") === 0 || u.indexOf("http") === 0) return u;
    if (u.charAt(0) === "/") return CS.Config.API_BASE.replace(/\/api\/?$/, "") + u;
    return u;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function nextTick(fn) { setTimeout(fn, 0); }

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }

  function isoDay(d) { return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate()); }

  CS.Utils = {
    qs: qs, qsa: qsa, el: el, on: on, debounce: debounce,
    formatDate: formatDate, timeAgo: timeAgo,
    validateEmail: validateEmail, validatePassword: validatePassword,
    imageUrl: imageUrl, prefersReducedMotion: prefersReducedMotion,
    nextTick: nextTick, isoDay: isoDay
  };
})(window.CS = window.CS || {});