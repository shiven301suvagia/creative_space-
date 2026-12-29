(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var Auth = CS.Auth;

  /* Switch between Log in and Sign up. Focus moves into the form only when the person chose the tab,
     never on page load, so the page doesn't grab the keyboard from them. */
  function activateTab(name, moveFocus) {
    var isLogin = name !== "signup";
    var loginTab = U.qs("#tabLogin"), signupTab = U.qs("#tabSignup");
    loginTab.setAttribute("aria-selected", isLogin ? "true" : "false");
    signupTab.setAttribute("aria-selected", isLogin ? "false" : "true");
    loginTab.tabIndex = isLogin ? 0 : -1;
    signupTab.tabIndex = isLogin ? -1 : 0;
    U.qs("#panelLogin").hidden = !isLogin;
    U.qs("#panelSignup").hidden = isLogin;
    var key = isLogin ? "login" : "signup";
    var h1 = U.qs("#authTitle"), lede = U.qs("#authLede");
    h1.textContent = h1.getAttribute("data-title-" + key);
    lede.textContent = lede.getAttribute("data-lede-" + key);
    document.title = h1.textContent + " — Creative Space";
    UI.formError("formError", "");
    if (moveFocus) {
      var first = U.qs(isLogin ? "#loginEmail" : "#signupName");
      if (first) first.focus();
    }
  }

  /* Arrow keys, Home and End move between tabs, as people expect from a tab list. */
  function onTabKey(e) {
    var order = ["login", "signup"];
    var current = U.qs("#tabLogin").getAttribute("aria-selected") === "true" ? 0 : 1;
    var next = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (current + 1) % 2;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (current + 1) % 2;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 1;
    if (next === null) return;
    e.preventDefault();
    activateTab(order[next], false);
    U.qs(next === 0 ? "#tabLogin" : "#tabSignup").focus();
  }

  function collectLogin() {
    return { email: U.qs("#loginEmail").value.trim(), password: U.qs("#loginPassword").value };
  }

  function collectSignup() {
    return {
      name: U.qs("#signupName").value.trim(),
      email: U.qs("#signupEmail").value.trim(),
      password: U.qs("#signupPassword").value,
      consent: U.qs("#signupConsent").checked
    };
  }

  function validateLogin(v) {
    UI.clearFormErrors(U.qs("#loginForm"));
    var ok = true;
    if (!U.validateEmail(v.email)) { UI.fieldErrorFor("loginEmail", "Enter a valid email."); ok = false; }
    if (!v.password) { UI.fieldErrorFor("loginPassword", "Enter your password."); ok = false; }
    return ok;
  }

  function validateSignup(v) {
    UI.clearFormErrors(U.qs("#signupForm"));
    var ok = true;
    if (v.name.length < 2) { UI.fieldErrorFor("signupName", "Name is too short."); ok = false; }
    if (!U.validateEmail(v.email)) { UI.fieldErrorFor("signupEmail", "Enter a valid email."); ok = false; }
    if (!U.validatePassword(v.password)) {
      UI.fieldErrorFor("signupPassword", "At least 8 characters, one capital and one number.");
      ok = false;
    }
    if (!v.consent) { UI.fieldErrorFor("signupConsent", "Please tick this box to create an account."); ok = false; }
    return ok;
  }

  function submitLogin(e) {
    e.preventDefault();
    var v = collectLogin();
    if (!validateLogin(v)) return;
    var btn = U.qs("#loginSubmit");
    btn.disabled = true; btn.textContent = "Logging in…";
    Auth.login(v.email, v.password).then(function () {
      UI.toast("Logged in.", "success");
      setTimeout(function () { window.location.href = "dashboard.html"; }, 300);
    }).catch(function (err) {
      UI.formError("formError", err.message || "Could not log in.");
    }).then(function () { btn.disabled = false; btn.textContent = "Log in"; });
  }

  function submitSignup(e) {
    e.preventDefault();
    var v = collectSignup();
    if (!validateSignup(v)) return;
    var btn = U.qs("#signupSubmit");
    btn.disabled = true; btn.textContent = "Creating account…";
    Auth.signup(v.name, v.email, v.password, v.consent).then(function () {
      UI.toast("Account created.", "success");
      setTimeout(function () { window.location.href = "dashboard.html"; }, 300);
    }).catch(function (err) {
      UI.formError("formError", err.message || "Could not create account.");
    }).then(function () { btn.disabled = false; btn.textContent = "Create account"; });
  }

  function init() {
    U.qs("#tabLogin").addEventListener("click", function () { activateTab("login", true); });
    U.qs("#tabSignup").addEventListener("click", function () { activateTab("signup", true); });
    U.qs("#authTabs").addEventListener("keydown", onTabKey);
    U.qs("#loginForm").addEventListener("submit", submitLogin);
    U.qs("#signupForm").addEventListener("submit", submitSignup);

    activateTab(window.location.hash === "#signup" ? "signup" : "login", false);
    window.addEventListener("hashchange", function () { activateTab(window.location.hash === "#signup" ? "signup" : "login", false); });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});