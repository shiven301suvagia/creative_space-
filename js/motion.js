(function (CS) {
  "use strict";

  var U = CS.Utils;
  var html = document.documentElement;
  var reduce = U.prefersReducedMotion();

  /* Theme change as a circular reveal from the button. Falls back to an instant switch. */
  function switchTheme(apply, origin) {
    if (reduce || typeof document.startViewTransition !== "function") { apply(); return; }
    var r = origin ? origin.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 0, height: 0 };
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    html.classList.add("theme-vt");
    var vt = document.startViewTransition(function () { apply(); });
    vt.ready.then(function () {
      html.animate(
        { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + radius + "px at " + x + "px " + y + "px)"] },
        { duration: 640, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(function () { /* transition skipped: the theme is already applied */ });
    vt.finished.then(done, done);
    function done() { html.classList.remove("theme-vt"); }
  }

  /* A thin line across the top, shown only if leaving for the next page takes a moment. */
  function initLoader() {
    var bar = document.createElement("div");
    bar.className = "page-loader";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var timer = null;
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      var u;
      try { u = new URL(a.href, location.href); } catch (err) { return; }
      if (u.origin !== location.origin) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      clearTimeout(timer);
      timer = setTimeout(function () { bar.classList.add("is-loading"); }, 150);
    });
    window.addEventListener("pageshow", function () { clearTimeout(timer); bar.classList.remove("is-loading"); });
  }


  /* ---------- Ring cursor ---------- */
  function initRing() {
    var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || reduce) return; /* touch screens and reduced motion keep the normal pointer */

    var ring = document.createElement("div");
    ring.className = "ring";
    ring.setAttribute("aria-hidden", "true");
    var body = document.createElement("div"); body.className = "ring__body";
    var label = document.createElement("div"); label.className = "ring__label"; label.textContent = "Drag";
    ring.appendChild(body); ring.appendChild(label);
    var dot = document.createElement("div");
    dot.className = "ring-dot";
    dot.setAttribute("aria-hidden", "true");
    document.body.appendChild(ring);
    document.body.appendChild(dot);

    var tx = -100, ty = -100, x = -100, y = -100, raf = 0, live = false;

    function loop() {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      ring.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      raf = (Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1) ? requestAnimationFrame(loop) : 0;
    }

    function kind(el) {
      if (!el || !el.closest) return "";
      if (el.closest("[data-draggable]")) return "drag";
      if (el.closest('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]), textarea, [contenteditable="true"]')) return "text";
      if (el.closest("a[href], button, select, summary, label, [role='button'], [role='tab'], [role='radio'], input[type='checkbox'], input[type='radio'], input[type='file']")) return "link";
      return "";
    }

    function setKind(k) {
      ring.classList.toggle("is-link", k === "link");
      ring.classList.toggle("is-drag", k === "drag");
      ring.classList.toggle("is-text", k === "text");
      dot.classList.toggle("is-link", k === "link" || k === "drag");
      dot.classList.toggle("is-text", k === "text");
    }

    document.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY;
      dot.style.translate = tx + "px " + ty + "px"; /* the translate property, so the dot's scale never shrinks its position */
      if (!live) {
        /* first real mouse movement: snap the ring to the pointer, show both, and only now hide the real cursor */
        live = true; x = tx; y = ty;
        ring.classList.add("is-on"); dot.classList.add("is-on");
        html.classList.add("has-ring");
      }
      setKind(kind(e.target));
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });

    document.addEventListener("pointerdown", function (e) { if (e.button === 0) ring.classList.add("is-down"); }, { passive: true });
    ["pointerup", "pointercancel", "dragend"].forEach(function (n) {
      document.addEventListener(n, function () { ring.classList.remove("is-down"); }, { passive: true });
    });

    /* Leaving the window or switching tabs: give the real pointer back and hide the ring. */
    function away() { ring.classList.remove("is-on", "is-down"); dot.classList.remove("is-on"); live = false; html.classList.remove("has-ring"); }
    document.documentElement.addEventListener("mouseleave", away);
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", function () { if (document.hidden) away(); });
  }

  initRing();

  initLoader();
  CS.Motion = { switchTheme: switchTheme };
})(window.CS = window.CS || {});
