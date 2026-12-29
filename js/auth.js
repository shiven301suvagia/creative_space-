(function (CS) {
  "use strict";

  var U = CS.Utils;
  var S = CS.Store;
  var A = CS.API;

  var MEMBER_PAGES = ["dashboard", "upload", "my-artwork", "profile", "settings"];
  var ADMIN_PAGES = ["admin-overview", "admin-users", "admin-artworks", "admin-reports"];

  function currentUser() { return S.getUser(); }
  function isLoggedIn() { return !!S.getToken() && !S.isSessionExpired(); }
  function isAdmin() { var u = currentUser(); return !!(u && u.is_admin); }

  function persistSession(token, user) {
    S.setToken(token); S.setUser(user); S.touchSession();
  }

  function login(email, password) {
    return A.auth.login({ email: email, password: password }).then(function (d) {
      persistSession(d.token, d.user);
      return d.user;
    });
  }

  function signup(name, email, password, consent) {
    return A.auth.signup({ name: name, email: email, password: password, consent: consent === true }).then(function (d) {
      persistSession(d.token, d.user);
      return d.user;
    });
  }

  function logout() {
    var p = A.auth.logout().catch(function () { return true; });
    return p.then(function () {
      S.clearSession();
      window.location.href = url("index.html");
    });
  }

  function url(path) { return (/\/admin\/[^/]*$/.test(window.location.pathname) ? "../" : "") + path; }

  function page() { return document.body.getAttribute("data-page") || ""; }

  function requireAuth() {
    if (!isLoggedIn()) { window.location.href = url("login.html"); return false; }
    return true;
  }
  function requireGuest() {
    if (isLoggedIn()) { window.location.href = url("dashboard.html"); return false; }
    return true;
  }
  function requireAdmin() {
    if (!isLoggedIn()) { window.location.href = url("login.html"); return false; }
    if (!isAdmin()) { window.location.href = url("dashboard.html"); return false; }
    return true;
  }

  function guard() {
    var p = page();
    if (MEMBER_PAGES.indexOf(p) !== -1) requireAuth();
    else if (ADMIN_PAGES.indexOf(p) !== -1) requireAdmin();
    else if (p === "login") requireGuest();
  }

  CS.Auth = {
    currentUser: currentUser,
    isLoggedIn: isLoggedIn,
    isAdmin: isAdmin,
    login: login,
    signup: signup,
    logout: logout,
    requireAuth: requireAuth,
    requireGuest: requireGuest,
    requireAdmin: requireAdmin,
    guard: guard,
    url: url
  };
})(window.CS = window.CS || {});