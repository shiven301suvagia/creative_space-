(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var Data = CS.Admin.Data;

  function setStat(key, value) {
    var el = U.qs('[data-stat="' + key + '"]');
    if (el) el.textContent = String(value);
  }

  function load() {
    var box = U.qs("#analyticsCards");
    if (box) UI.setBusy(box, true);
    UI.formError("adminError", "");
    Data.analytics().then(function (d) {
      if (box) UI.setBusy(box, false);
      setStat("total_users", d.total_users);
      setStat("total_artworks", d.total_artworks);
      setStat("open_reports", d.open_reports);
      setStat("new_users_7d", d.new_users_7d);
      setStat("new_artworks_7d", d.new_artworks_7d);
    }).catch(function (err) {
      if (box) UI.setBusy(box, false);
      UI.formError("adminError", err.message || "Could not load analytics.");
    });
  }

  function init() {
    load();
  }

  CS.Admin = CS.Admin || {};
  CS.Admin.Overview = { init: init };
  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});