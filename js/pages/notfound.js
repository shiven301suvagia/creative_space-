(function (CS) {
  "use strict";

  var U = CS.Utils;

  /* Why the person is here. Fixed wording only: the address never supplies any text. */
  var REASONS = {
    missing: { title: "Page not found", body: "The link may be broken, or the page may have moved." },
    artwork: { title: "That artwork isn’t on the wall", body: "Its artist may have taken it down, or the link may be wrong." },
    artist:  { title: "We couldn’t find that artist", body: "The profile may have been deleted, or the link may be wrong." },
    error:   { title: "This page didn’t load", body: "Something went wrong on our side. Try again in a moment." }
  };

  function init() {
    var params = new URLSearchParams(window.location.search);
    var key = params.get("reason");
    var reason = REASONS[key] || REASONS.missing;
    U.qs("#nfTitle").textContent = reason.title;
    U.qs("#nfBody").textContent = reason.body;
    document.title = reason.title + " — Creative Space";

    /* A failed load can be retried. Only plain page names from this site are accepted. */
    var from = params.get("from") || "";
    if (key === "error" && /^[a-z-]+\.html(\?[\w=&-]*)?$/i.test(from)) {
      var primary = U.qs("#nfPrimary");
      primary.textContent = "Try again";
      primary.setAttribute("href", from);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});
