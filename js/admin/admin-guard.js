(function (CS) {
  "use strict";

  // Server must also verify `is_admin` on every admin endpoint — this client check is UX only.
  function guard() {
    if (!CS.Auth.isLoggedIn()) { window.location.href = "../login.html"; return false; }
    if (!CS.Auth.isAdmin()) { window.location.href = "../dashboard.html"; return false; }
    return true;
  }

  CS.Admin = CS.Admin || {};
  CS.Admin.Guard = { init: guard };
})(window.CS = window.CS || {});