(function (CS) {
  "use strict";

  var NS = "cs.";
  var KEY_TOKEN = NS + "token";
  var KEY_USER = NS + "user";
  var KEY_THEME = NS + "theme";
  var KEY_LAST = NS + "lastActivity";
  var SESSION_MS = 30 * 60 * 1000;

  function read(k, parse) {
    try {
      var raw = window.localStorage.getItem(k);
      if (raw === null) return null;
      return parse ? JSON.parse(raw) : raw;
    } catch (e) { return null; }
  }

  function write(k, v) {
    try {
      if (v === null || v === undefined) window.localStorage.removeItem(k);
      else window.localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
    } catch (e) { /* storage disabled */ }
  }

  function now() { return Date.now(); }

  function touch() { write(KEY_LAST, String(now())); }

  function isExpired() {
    var last = parseInt(read(KEY_LAST) || "0", 10);
    if (!last) return false;
    return now() - last > SESSION_MS;
  }

  function session() {
    return { token: read(KEY_TOKEN), user: read(KEY_USER, true), expired: isExpired() };
  }

  function clear() {
    try {
      window.localStorage.removeItem(KEY_TOKEN);
      window.localStorage.removeItem(KEY_USER);
      window.localStorage.removeItem(KEY_LAST);
    } catch (e) { /* ignore */ }
  }

  CS.Store = {
    getToken: function () { return read(KEY_TOKEN); },
    setToken: function (t) { write(KEY_TOKEN, t); },
    getUser: function () { return read(KEY_USER, true); },
    setUser: function (u) { write(KEY_USER, u); },
    clearSession: clear,
    session: session,
    touchSession: touch,
    isSessionExpired: isExpired,
    getTheme: function () { return read(KEY_THEME) || "light"; },
    setTheme: function (t) { write(KEY_THEME, t); },
    getLastActivity: function () { return parseInt(read(KEY_LAST) || "0", 10); }
  };
})(window.CS = window.CS || {});