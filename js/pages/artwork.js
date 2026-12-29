(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var state = { id: null, artwork: null };

  function fillDetail(a) {
    var img = U.qs("#artworkImage");
    img.src = U.imageUrl(a.image_url);
    img.alt = a.title || "Artwork";
    
    UI.reveal(img);
    U.qs("#artworkTitle").textContent = a.title;
    var artist = U.qs("#artworkArtist");
    artist.textContent = a.artist ? a.artist.name : "Artist";
    artist.href = "artist-profile.html?id=" + a.user_id;
    U.qs("#artworkDesc").textContent = a.description || "";
    U.qs("#artworkCategory").textContent = a.category ? a.category.charAt(0).toUpperCase() + a.category.slice(1) : "Not set";
    U.qs("#artworkViews").textContent = String(a.views_count);
    var date = U.qs("#artworkDate");
    date.setAttribute("datetime", a.created_at);
    date.textContent = U.formatDate(a.created_at);

    var btn = U.qs("#likeBtn");
    btn.setAttribute("aria-pressed", a.liked_by_me ? "true" : "false");
    btn.setAttribute("aria-label", "Like " + (a.title || "this artwork"));
    U.qs("#likeIcon").innerHTML = UI.heart; /* fixed markup from ui.js, never built from artwork data */
    U.qs("#likeCount").textContent = String(a.likes_count);

    document.title = (a.title || "Artwork") + " — Creative Space";
    U.qs("#artworkDetail").setAttribute("aria-busy", "false");
  }

  function paintSave() {
    var on = CS.Engage.Saved.has(state.id);
    var b = U.qs("#saveBtn");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Remove from saved" : "Save this artwork");
    U.qs("#saveLabel").textContent = on ? "Saved" : "Save";
  }

  function toggleSaveHere() {
    UI.toggleSave(state.id, U.qs("#saveBtn"));
    paintSave();
  }

  function share() {
    var url = window.location.href;
    var title = (state.artwork && state.artwork.title) || "Artwork";
    if (navigator.share) {
      navigator.share({ title: title + " — Creative Space", url: url }).catch(function () { /* cancelled */ });
      return;
    }
    var done = function () { UI.toast("Link copied."); };
    var fail = function () { UI.toast("Copy the link from the address bar.", "error"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fail);
    else fail();
  }

  /* More to look at, so the next click is always ready. */
  function loadRelated(a) {
    var section = U.qs("#related");
    var name = a.artist ? a.artist.name : "this artist";
    var mine = API.users.artworks(a.user_id, 1).then(function (d) { return d.items || []; }).catch(function () { return []; });
    var similar = API.artworks.list({ category: a.category || "", per_page: 12 }).then(function (d) { return d.items || []; }).catch(function () { return []; });
    Promise.all([mine, similar]).then(function (r) {
      var fromArtist = r[0].filter(function (x) { return x.id !== a.id; }).slice(0, 4);
      var taken = {}; fromArtist.forEach(function (x) { taken[x.id] = true; });
      var others = r[1].filter(function (x) { return x.id !== a.id && x.user_id !== a.user_id && !taken[x.id]; }).slice(0, 4);
      if (others.length < 4) {
        /* not enough in the same category: top up from everything */
        return API.artworks.list({ per_page: 12 }).then(function (d) {
          (d.items || []).forEach(function (x) {
            if (others.length < 4 && x.id !== a.id && x.user_id !== a.user_id && !taken[x.id] && !others.some(function (o) { return o.id === x.id; })) others.push(x);
          });
          return [fromArtist, others, others.length && r[1].filter(function (x) { return x.id !== a.id && x.user_id !== a.user_id; }).length >= 4];
        }).catch(function () { return [fromArtist, others, false]; });
      }
      return [fromArtist, others, true];
    }).then(function (res) {
      var fromArtist = res[0], others = res[1], sameCategory = res[2];
      function fill(blockId, gridId, items) {
        var block = U.qs("#" + blockId), grid = U.qs("#" + gridId);
        grid.textContent = "";
        if (!items.length) { block.hidden = true; return; }
        items.forEach(function (x) { grid.appendChild(UI.printCard(x)); });
        UI.bindLikes(grid); UI.revealAll(grid);
        block.hidden = false;
      }
      fill("relatedArtist", "relatedArtistGrid", fromArtist);
      var link = U.qs("#relatedArtistLink");
      link.textContent = name; link.href = "artist-profile.html?id=" + a.user_id;
      U.qs("#relatedSimilarTitle").textContent = sameCategory && a.category ? "More " + a.category : "You might also like";
      fill("relatedSimilar", "relatedSimilarGrid", others);
      section.hidden = !(fromArtist.length || others.length);
    });
  }

  function renderComments(list) {
    var ul = U.qs("#commentList");
    var root = U.qs(".comments [data-empty]");
    U.qsa("[data-skeleton]", ul).forEach(function (s) { s.remove(); });
    ul.textContent = "";
    UI.setBusy(ul, false);
    if (!list.length) { UI.emptyState(root, true); return; }
    UI.emptyState(root, false);
    var me = CS.Auth.currentUser();
    list.forEach(function (c) {
      var name = c.user ? c.user.name : "Someone";
      var head = U.el("p", { class: "comment__head" }, [
        U.el("strong", { text: name }),
        U.el("span", { text: " " + U.timeAgo(c.created_at) })
      ]);
      var li = U.el("li", { class: "comment" }, [head, U.el("p", { class: "comment__text", text: c.text })]);
      if (me && (me.id === c.user_id || me.is_admin)) {
        li.appendChild(U.el("button", { class: "comment__delete", type: "button", text: "Delete", "aria-label": "Delete note by " + name, "data-comment-delete": c.id }));
      }
      ul.appendChild(li);
    });
  }

  function loadComments() {
    var ul = U.qs("#commentList");
    UI.setBusy(ul, true);
    UI.emptyState(U.qs(".comments [data-empty]"), false);
    API.artworks.comments(state.id).then(function (d) {
      renderComments(d.items);
    }).catch(function (err) {
      UI.setBusy(ul, false);
      UI.toast(err.message || "Could not load notes.", "error");
    });
  }

  function toggleLike() {
    if (!CS.Auth.isLoggedIn()) { UI.toast("Log in to like artwork.", "error"); return; }
    var btn = U.qs("#likeBtn");
    var pressed = btn.getAttribute("aria-pressed") === "true";
    btn.disabled = true;
    var call = pressed ? API.artworks.unlike(state.id) : API.artworks.like(state.id);
    call.then(function (res) {
      btn.setAttribute("aria-pressed", res.liked ? "true" : "false");
      U.qs("#likeCount").textContent = String(res.likes_count);
      UI.likeStamp(btn);
      if (res.liked) CS.Engage.firstLike();
    }).catch(function (err) {
      UI.toast(err.message || "Could not update like.", "error");
    }).then(function () { btn.disabled = false; });
  }

  function submitComment(e) {
    e.preventDefault();
    if (!CS.Auth.isLoggedIn()) { UI.toast("Log in to leave a note.", "error"); return; }
    var ta = U.qs("#commentText");
    var text = ta.value.trim();
    if (!text || text.length > 1000) { UI.fieldErrorFor("commentText", "1–1000 characters."); return; }
    UI.fieldErrorFor("commentText", "");
    var btn = U.qs("#commentForm button[type=submit]");
    btn.disabled = true;
    API.artworks.addComment(state.id, text).then(function () {
      ta.value = "";
      UI.toast("Note posted.", "success");
      loadComments();
    }).catch(function (err) {
      UI.toast(err.message || "Could not post note.", "error");
    }).then(function () { btn.disabled = false; });
  }

  function deleteComment(cid) {
    API.artworks.deleteComment(cid).then(function () {
      UI.toast("Note removed.", "success");
      loadComments();
    }).catch(function (err) {
      UI.toast(err.message || "Could not delete.", "error");
    });
  }

  function openReport() {
    if (!CS.Auth.isLoggedIn()) { UI.toast("Log in to report.", "error"); return; }
    UI.formError("reportError", "");
    U.qs("#reportDialog").showModal();
  }

  function submitReport(e) {
    e.preventDefault();
    var reason = U.qs("#reportReason").value;
    if (!reason) { UI.fieldErrorFor("reportReason", "Choose a reason."); return; }
    var btn = U.qs("#reportForm button[type=submit]");
    btn.disabled = true;
    API.reports.create({ target_type: "artwork", target_id: state.id, reason: reason }).then(function () {
      U.qs("#reportDialog").close();
      UI.toast("Report sent. Thank you.", "success");
    }).catch(function (err) {
      UI.formError("reportError", err.message || "Could not send report.");
    }).then(function () { btn.disabled = false; });
  }

  function init() {
    var q = new URLSearchParams(window.location.search);
    state.id = parseInt(q.get("id") || "0", 10);
    if (!state.id) { window.location.href = "discover.html"; return; }

    API.artworks.get(state.id).then(function (a) {
      state.artwork = a;
      fillDetail(a);
      U.qs("#saveIcon").innerHTML = UI.bookmark; /* fixed markup from ui.js */
      paintSave();
      loadComments();
      loadRelated(a);
    }).catch(function (err) {
      UI.loadFailed(err, "artwork");
    });

    U.qs("#likeBtn").addEventListener("click", toggleLike);
    U.qs("#saveBtn").addEventListener("click", toggleSaveHere);
    U.qs("#shareBtn").addEventListener("click", share);
    U.qs("#commentForm").addEventListener("submit", submitComment);
    U.qs("#reportBtn").addEventListener("click", openReport);
    U.qs("#reportForm").addEventListener("submit", submitReport);
    U.qs("#reportCancel").addEventListener("click", function () { U.qs("#reportDialog").close(); });

    U.qs("#commentList").addEventListener("click", function (e) {
      var del = e.target.closest("[data-comment-delete]");
      if (del) deleteComment(parseInt(del.getAttribute("data-comment-delete"), 10));
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});