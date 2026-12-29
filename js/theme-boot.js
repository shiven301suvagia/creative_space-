/* Runs in <head> before first paint so the right theme is on the page from the start.
   Stored choice wins; otherwise follow the visitor's system setting. */
(function () {
  var theme = "light";
  try {
    var saved = localStorage.getItem("cs.theme");
    if (saved === "night" || saved === "light") theme = saved;
    else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) theme = "night";
  } catch (e) { /* storage blocked: stay on light */ }
  document.documentElement.setAttribute("data-theme", theme);
  try { if (sessionStorage.getItem("cs.landed")) document.documentElement.setAttribute("data-landed", ""); } catch (e) { /* ignore */ }
})();
