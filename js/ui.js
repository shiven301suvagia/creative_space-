(function (CS) {
  "use strict";

  var U = CS.Utils;

  function toast(msg, kind) {
    var box = U.qs("#toast");
    if (!box) return;
    box.textContent = msg;
    box.className = "toast is-visible" + (kind ? " toast--" + kind : "");
    clearTimeout(box._t);
    box._t = setTimeout(function () { box.className = "toast"; box.textContent = ""; }, 3200);
  }

  function formError(id, msg) {
    var box = U.qs("#" + id);
    if (!box) return;
    if (msg) { box.textContent = msg; box.hidden = false; }
    else { box.textContent = ""; box.hidden = true; }
  }

  function fieldErrorFor(inputId, msg) {
    var p = U.qs('[data-error-for="' + inputId + '"]');
    if (!p) return;
    p.textContent = msg || "";
    var input = document.getElementById(inputId);
    if (input) { if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid"); }
  }

  /* A field's error goes away as soon as the person starts fixing it, not only on the next submit. */
  function initFieldErrorClearing() {
    function clear(e) {
      var t = e.target;
      if (!t || !t.id || t.type === "file") return; /* file pickers set and clear their own errors */
      var p = U.qs('[data-error-for="' + t.id + '"]');
      if (p && p.textContent) fieldErrorFor(t.id, "");
    }
    document.addEventListener("input", clear);
    document.addEventListener("change", clear);
  }

  function clearFormErrors(root) {
    U.qsa(".field__error", root).forEach(function (p) { p.textContent = ""; });
    U.qsa("[aria-invalid]", root).forEach(function (i) { i.removeAttribute("aria-invalid"); });
    U.qsa(".form-error", root).forEach(function (p) { p.textContent = ""; p.hidden = true; });
  }

  function setBusy(node, busy) {
    if (!node) return;
    node.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function skeleton(list, on) {
    (list || []).forEach(function (s) { s.hidden = !on; });
  }

  function emptyState(root, show, title, body) {
    if (!root) return;
    var t = U.qs("[data-empty-title]", root);
    var b = U.qs("[data-empty-body]", root);
    if (t && title) t.textContent = title;
    if (b && body) b.textContent = body;
    root.hidden = !show;
  }

  function reveal(node) {
    if (!node || !node.hasAttribute("data-develop")) return;
    if (U.prefersReducedMotion()) { node.classList.add("is-developed"); return; }
    if (node.complete && node.naturalWidth > 0) {
      requestAnimationFrame(function () { node.classList.add("is-developed"); });
    } else {
      node.addEventListener("load", function () { node.classList.add("is-developed"); }, { once: true });
      node.addEventListener("error", function () { node.classList.add("is-developed"); }, { once: true });
    }
  }

  function revealAll(root) {
    U.qsa("[data-develop]", root || document).forEach(reveal);
  }

  function likeStamp(btn) {
    if (!btn) return;
    btn.classList.remove("is-stamping");
    void btn.offsetWidth;
    btn.classList.add("is-stamping");
    setTimeout(function () { btn.classList.remove("is-stamping"); }, 480);
  }

  var HEART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.8 3.3 4.8 6.6 4.8c1.9 0 3.5 1 5.4 2.9 1.9-1.9 3.5-2.9 5.4-2.9 3.3 0 5.2 3 3.9 6.3-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>';

  var BOOKMARK = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6.5 3.75h11v16.5L12 16.4l-5.5 3.85z"/></svg>';
  var EXPAND = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';

  /* One place that keeps every copy of an artwork's like/save buttons in step: the grid, the quick look, a duplicate on the wall. */
  function syncLike(id, liked, count) {
    U.qsa('[data-artwork-id="' + id + '"]').forEach(function (card) {
      var b = U.qs("[data-like-btn]", card);
      if (b) {
        b.setAttribute("aria-pressed", liked ? "true" : "false");
        var c = U.qs(".like-btn__count", b);
        if (c) c.textContent = String(count);
      }
      if (card.__artwork) { card.__artwork.liked_by_me = liked; card.__artwork.likes_count = count; }
    });
  }

  function syncSave(id, saved) {
    U.qsa('[data-artwork-id="' + id + '"] [data-save-btn]').forEach(function (b) { b.setAttribute("aria-pressed", saved ? "true" : "false"); });
  }

  /* Returns true/false for the new state, or null if nothing changed. */
  function toggleSave(id, btn) {
    var now = CS.Engage.Saved.toggle(id);
    if (now === null) { toast("Could not save. Your list may be full (200 pieces).", "error"); return null; }
    syncSave(id, now);
    if (btn) likeStamp(btn);
    if (now) CS.Engage.firstSave();
    return now;
  }

  function printCard(artwork) {
    var card = U.el("article", { class: "print-card", "data-artwork-id": artwork.id });
    var img = U.el("img", {
      class: "print-card__img",
      src: U.imageUrl(artwork.image_url),
      alt: "",
      width: 400, height: 500,
      loading: "lazy",
      "data-develop": ""
    });
    var artHref = "artwork.html?id=" + artwork.id;
    var media = U.el("a", { class: "print-card__media", href: artHref, tabindex: "-1", "aria-hidden": "true" }, [img]);

    var title = U.el("h3", { class: "print-card__title" }, [U.el("a", { href: artHref, text: artwork.title || "Untitled" })]);
    var artist = U.el("a", { class: "print-card__artist", href: "artist-profile.html?id=" + artwork.user_id, text: artwork.artist ? artwork.artist.name : "Artist" });
    var text = U.el("div", { class: "print-card__text" }, [title, artist]);

    var icon = U.el("span", { class: "like-btn__icon", "aria-hidden": "true" });
    icon.innerHTML = HEART; /* fixed markup defined above, never built from artwork data */
    var like = U.el("button", {
      class: "like-btn", type: "button", "data-like-btn": "",
      "aria-pressed": artwork.liked_by_me ? "true" : "false",
      "aria-label": "Like " + (artwork.title || "this artwork")
    }, [icon, U.el("span", { class: "like-btn__count", text: String(artwork.likes_count || 0) })]);

    var saved = !!(CS.Engage && CS.Engage.Saved.has(artwork.id));
    var save = U.el("button", {
      class: "save-btn", type: "button", "data-save-btn": "",
      "aria-pressed": saved ? "true" : "false",
      "aria-label": "Save " + (artwork.title || "this artwork")
    });
    save.innerHTML = BOOKMARK; /* fixed markup defined above */

    var look = U.el("button", { class: "print-card__look", type: "button", "aria-label": "Quick look at " + (artwork.title || "this artwork") });
    look.innerHTML = EXPAND; /* fixed markup defined above */

    var actions = U.el("div", { class: "print-card__tools" }, [like, save]);
    var row = U.el("div", { class: "print-card__row" }, [text, actions]);
    var body = U.el("div", { class: "print-card__body" }, [row]);
    var frame = U.el("div", { class: "print-card__frame" }, [media, look]);
    card.appendChild(frame);
    card.appendChild(body);
    card.__artwork = artwork;
    return card;
  }

  /* One click handler per grid, shared by every page that shows cards. */
  function bindLikes(root) {
    if (!root || root.__likesBound) return;
    root.__likesBound = true;
    root.addEventListener("click", function (e) {
      var sv = e.target.closest("[data-save-btn]");
      if (sv) {
        var scard = sv.closest("[data-artwork-id]");
        if (scard) toggleSave(parseInt(scard.getAttribute("data-artwork-id"), 10), sv);
        return;
      }
      var btn = e.target.closest("[data-like-btn]");
      if (!btn) return;
      var card = btn.closest("[data-artwork-id]");
      if (!card) return;
      var id = parseInt(card.getAttribute("data-artwork-id"), 10);
      if (!CS.Auth.isLoggedIn()) { toast("Log in to like artwork.", "error"); return; }
      var pressed = btn.getAttribute("aria-pressed") === "true";
      btn.disabled = true;
      var call = pressed ? CS.API.artworks.unlike(id) : CS.API.artworks.like(id);
      call.then(function (res) {
        syncLike(id, res.liked, res.likes_count);
        likeStamp(btn);
        if (res.liked) CS.Engage.firstLike();
      }).catch(function (err) {
        toast(err.message || "Could not update like.", "error");
      }).then(function () { btn.disabled = false; });
    });
  }


  function pager(container, data, onGo) {
    if (!container) return;
    container.textContent = "";
    if (!data || !data.pages || data.pages <= 1) return;
    var mk = function (label, page, current, disabled) {
      var b = U.el("button", { type: "button", text: label, "aria-current": current ? "page" : null, disabled: disabled || false });
      if (!current && !disabled) b.addEventListener("click", function () { onGo(page); });
      return b;
    };
    container.appendChild(mk("Prev", data.page - 1, false, data.page <= 1));
    var start = Math.max(1, data.page - 2), end = Math.min(data.pages, data.page + 2);
    for (var i = start; i <= end; i++) container.appendChild(mk(String(i), i, i === data.page));
    container.appendChild(mk("Next", data.page + 1, false, data.page >= data.pages));
  }

  /* ---------- Show / hide password ---------- */
  var EYE_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_SHUT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.5 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4.3-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  function initPasswordToggles(root) {
    U.qsa('input[type="password"]', root || document).forEach(function (input) {
      if (input.hasAttribute("data-pw-ready")) return;
      input.setAttribute("data-pw-ready", "");

      var wrap = U.el("div", { class: "pw" });
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);

      var btn = U.el("button", { type: "button", class: "pw__toggle", "aria-pressed": "false", "aria-label": "Show password" });
      btn.innerHTML = EYE_OPEN;
      wrap.appendChild(btn);

      btn.addEventListener("click", function () {
        var show = input.type === "password";
        var start = input.selectionStart, end = input.selectionEnd;
        input.type = show ? "text" : "password";
        btn.setAttribute("aria-pressed", show ? "true" : "false");
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
        btn.innerHTML = show ? EYE_SHUT : EYE_OPEN;
        input.focus();
        try { input.setSelectionRange(start, end); } catch (err) { /* ignore */ }
      });

      /* Never leave a password visible after the form is sent or the page is restored. */
      var form = input.form;
      if (form) {
        form.addEventListener("submit", function () {
          if (input.type === "text") btn.click();
        });
      }
    });
  }

  /* A page could not load its main content: show the 404 page, with the reason, instead of a half-built page. */
  function loadFailed(err, kind) {
    var missing = !!err && err.code === 404;
    var reason = missing ? (kind === "artwork" ? "artwork" : kind === "artist" ? "artist" : "missing") : "error";
    var page = window.location.pathname.split("/").pop() || "index.html";
    var target = CS.Auth.url("404.html") + "?reason=" + reason + "&from=" + encodeURIComponent(page + window.location.search);
    window.location.replace(target);
  }

  /* A confirmation in the page's own style, on a native <dialog>: focus stays inside, Escape cancels,
     and destructive actions start with Cancel focused so a stray Enter can't delete anything. */
  function confirmAction(opts) {
    return new Promise(function (resolve) {
      var dlg = U.el("dialog", { class: "modal", "aria-labelledby": "csConfirmTitle" });
      var ok = U.el("button", { type: "button", class: "btn " + (opts.danger ? "btn--danger" : "btn--primary"), text: opts.confirmLabel || "Confirm" });
      var cancel = U.el("button", { type: "button", class: "btn btn--ghost", text: opts.cancelLabel || "Cancel" });
      var panel = U.el("div", { class: "modal__panel" }, [
        U.el("h2", { id: "csConfirmTitle", text: opts.title || "Are you sure?" }),
        U.el("p", { class: "modal__body", text: opts.body || "" }),
        U.el("div", { class: "modal__actions" }, [ok, cancel])
      ]);
      dlg.appendChild(panel);
      document.body.appendChild(dlg);
      ok.addEventListener("click", function () { dlg.close("ok"); });
      cancel.addEventListener("click", function () { dlg.close("cancel"); });
      dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close("cancel"); });
      dlg.addEventListener("close", function () {
        var yes = dlg.returnValue === "ok";
        if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
        resolve(yes);
      });
      dlg.showModal();
      (opts.danger ? cancel : ok).focus();
    });
  }

  CS.UI = {
    toast: toast,
    formError: formError,
    fieldErrorFor: fieldErrorFor,
    clearFormErrors: clearFormErrors,
    setBusy: setBusy,
    skeleton: skeleton,
    emptyState: emptyState,
    reveal: reveal,
    revealAll: revealAll,
    likeStamp: likeStamp,
    syncLike: syncLike,
    syncSave: syncSave,
    toggleSave: toggleSave,
    bookmark: BOOKMARK,
    printCard: printCard,
    heart: HEART,
    confirm: confirmAction,
    bindLikes: bindLikes,
    pager: pager,
    initPasswordToggles: initPasswordToggles,
    initFieldErrorClearing: initFieldErrorClearing,
    loadFailed: loadFailed
  };
})(window.CS = window.CS || {});