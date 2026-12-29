(function (CS) {
  "use strict";

  /* Quick look: a print opens large, in place, with arrows to the next and previous piece.
     A "source" says how to find the artwork at a position, so the same viewer works for a normal grid
     (a fixed list that wraps round) and for the endless wall (a list that keeps growing). */

  var U = CS.Utils, UI = CS.UI, API = CS.API;
  var dlg = null, refs = null, source = null, index = 0, current = null;

  var X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var LEFT = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>';
  var RIGHT = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>';

  function listSource(list) {
    var n = list.length;
    return {
      total: n,
      at: function (i) { return list[((i % n) + n) % n]; },
      canPrev: function () { return n > 1; },
      canNext: function () { return n > 1; }
    };
  }

  function build() {
    if (dlg) return;
    dlg = U.el("dialog", { class: "viewer", "aria-label": "Quick look" });
    refs = {};
    refs.count = U.el("p", { class: "viewer__count", "aria-live": "polite" });
    refs.close = U.el("button", { class: "viewer__close", type: "button", "aria-label": "Close quick look" });
    refs.close.innerHTML = X;
    refs.prev = U.el("button", { class: "viewer__nav viewer__nav--prev", type: "button", "aria-label": "Previous artwork" });
    refs.prev.innerHTML = LEFT;
    refs.next = U.el("button", { class: "viewer__nav viewer__nav--next", type: "button", "aria-label": "Next artwork" });
    refs.next.innerHTML = RIGHT;
    refs.img = U.el("img", { class: "viewer__img", alt: "" });
    refs.stage = U.el("div", { class: "viewer__stage" }, [U.el("div", { class: "viewer__mat" }, [refs.img]), refs.prev, refs.next]);

    refs.title = U.el("h2", { class: "viewer__title" });
    refs.artist = U.el("a", { class: "viewer__artist" });
    refs.desc = U.el("p", { class: "viewer__desc" });

    var heart = U.el("span", { class: "like-btn__icon", "aria-hidden": "true" });
    heart.innerHTML = UI.heart;
    refs.likeCount = U.el("span", { class: "like-btn__count", text: "0" });
    refs.like = U.el("button", { class: "like-btn like-btn--large", type: "button", "aria-pressed": "false" }, [heart, refs.likeCount]);

    var mark = U.el("span", { class: "save-btn__icon", "aria-hidden": "true" });
    mark.innerHTML = UI.bookmark;
    refs.saveLabel = U.el("span", { text: "Save" });
    refs.save = U.el("button", { class: "save-btn save-btn--large", type: "button", "aria-pressed": "false" }, [mark, refs.saveLabel]);

    refs.open = U.el("a", { class: "viewer__open", text: "Open full page" });

    var info = U.el("div", { class: "viewer__info" }, [
      refs.title, refs.artist, refs.desc,
      U.el("div", { class: "viewer__actions" }, [refs.like, refs.save]),
      refs.open
    ]);
    var bar = U.el("div", { class: "viewer__bar" }, [refs.count, refs.close]);
    var panel = U.el("div", { class: "viewer__panel" }, [bar, refs.stage, info]);
    dlg.appendChild(panel);
    document.body.appendChild(dlg);

    refs.close.addEventListener("click", function () { dlg.close(); });
    refs.prev.addEventListener("click", function () { step(-1); });
    refs.next.addEventListener("click", function () { step(1); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    });
    dlg.addEventListener("close", function () { current = null; source = null; });

    /* swipe on touch */
    var sx = 0, sy = 0, tracking = false;
    refs.stage.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") return; tracking = true; sx = e.clientX; sy = e.clientY; });
    refs.stage.addEventListener("pointerup", function (e) {
      if (!tracking) return; tracking = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    });
    refs.stage.addEventListener("pointercancel", function () { tracking = false; });

    refs.like.addEventListener("click", onLike);
    refs.save.addEventListener("click", function () {
      if (!current) return;
      UI.toggleSave(current.id, refs.save);
      paintSave(current);
    });
  }

  function paintLike(a) {
    refs.like.setAttribute("aria-pressed", a.liked_by_me ? "true" : "false");
    refs.like.setAttribute("aria-label", (a.liked_by_me ? "Unlike " : "Like ") + (a.title || "this artwork"));
    refs.likeCount.textContent = String(a.likes_count || 0);
  }

  function paintSave(a) {
    var on = CS.Engage.Saved.has(a.id);
    refs.save.setAttribute("aria-pressed", on ? "true" : "false");
    refs.save.setAttribute("aria-label", (on ? "Remove from saved: " : "Save: ") + (a.title || "this artwork"));
    refs.saveLabel.textContent = on ? "Saved" : "Save";
  }

  function onLike() {
    var a = current;
    if (!a) return;
    if (!CS.Auth.isLoggedIn()) { UI.toast("Log in to like artwork.", "error"); return; }
    var pressed = refs.like.getAttribute("aria-pressed") === "true";
    refs.like.disabled = true;
    (pressed ? API.artworks.unlike(a.id) : API.artworks.like(a.id)).then(function (res) {
      a.liked_by_me = res.liked; a.likes_count = res.likes_count;
      UI.syncLike(a.id, res.liked, res.likes_count);
      if (current === a) paintLike(a);
      UI.likeStamp(refs.like);
      if (res.liked) CS.Engage.firstLike();
    }).catch(function (err) {
      UI.toast((err && err.message) || "Could not update like.", "error");
    }).then(function () { refs.like.disabled = false; });
  }

  function preload(i) {
    var a = source && source.at(i);
    if (a && a.image_url) { var im = new Image(); im.src = U.imageUrl(a.image_url); }
  }

  function show(i) {
    var a = source.at(i);
    if (!a) return;
    index = i; current = a;
    refs.img.classList.remove("is-in");
    refs.img.alt = a.title || "Artwork";
    var done = function () { refs.img.classList.add("is-in"); };
    refs.img.onload = done; refs.img.onerror = done;
    refs.img.src = U.imageUrl(a.image_url);
    if (refs.img.complete) requestAnimationFrame(done);
    refs.title.textContent = a.title || "Untitled";
    refs.artist.textContent = a.artist ? a.artist.name : "Artist";
    refs.artist.href = "artist-profile.html?id=" + a.user_id;
    var d = (a.description || "").trim();
    refs.desc.textContent = d.length > 240 ? d.slice(0, 237).trim() + "…" : d;
    refs.desc.hidden = !d;
    refs.open.href = "artwork.html?id=" + a.id;
    refs.open.setAttribute("aria-label", "Open " + (a.title || "this artwork") + " on its own page");
    paintLike(a); paintSave(a);
    if (source.total) {
      var n = source.total;
      refs.count.textContent = (((i % n) + n) % n + 1) + " of " + n;
    } else { refs.count.textContent = ""; }
    refs.prev.disabled = !source.canPrev(i);
    refs.next.disabled = !source.canNext(i);
    preload(i + 1); preload(i - 1);
  }

  function step(dir) {
    if (!source) return;
    var ok = dir < 0 ? source.canPrev(index) : source.canNext(index);
    if (ok) show(index + dir);
  }

  function open(src, i) {
    build();
    source = src;
    if (!dlg.open) dlg.showModal();
    show(i);
    refs.close.focus({ preventScroll: true });
  }

  /* Any print card on any page opens in the viewer, in the order the cards appear. */
  document.addEventListener("click", function (e) {
    var hit = e.target.closest(".print-card__look, .print-card__media");
    if (!hit || e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; /* let "open in new tab" work */
    var card = hit.closest(".print-card");
    if (!card || !card.__artwork) return;
    e.preventDefault();
    var scope = card.closest("[data-viewer-scope]");
    if (scope && scope.__viewerSource) {
      var r = scope.__viewerSource(card);
      if (r) open(r.source, r.index);
      return;
    }
    var host = card.closest(".grid") || card.parentNode;
    var cards = U.qsa(".print-card", host).filter(function (c) { return c.__artwork; });
    open(listSource(cards.map(function (c) { return c.__artwork; })), Math.max(0, cards.indexOf(card)));
  });

  CS.Viewer = { open: open, listSource: listSource };
})(window.CS = window.CS || {});
