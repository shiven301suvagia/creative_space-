(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var page = document.body.getAttribute("data-page");
  var isArtistView = page === "artist-profile";
  var state = { userId: null, page: 1, isFollowing: false, followersCount: 0 };

  function getUserId() {
    if (isArtistView) {
      var q = new URLSearchParams(window.location.search);
      return parseInt(q.get("id") || "0", 10) || null;
    }
    var me = CS.Auth.currentUser();
    return me ? me.id : null;
  }

  function fillHeader(user) {
    if (isArtistView) {
      U.qs("#artistName").textContent = user.name;
      U.qs("#artistBio").textContent = user.bio || "";
      document.title = user.name + " — Creative Space";
      U.qs("#artistArtworksCount").textContent = String(user.artworks_count);
      U.qs("#artistFollowersCount").textContent = String(user.followers_count);
      U.qs("#artistFollowingCount").textContent = String(user.following_count);
      var av = U.qs(".artist__avatar");
      if (av && user.avatar) { av.src = U.imageUrl(user.avatar); av.alt = user.name + "’s profile picture"; }
      state.isFollowing = !!user.is_following;
      state.followersCount = user.followers_count;
      var followBtn = U.qs("#followBtn");
      followBtn.textContent = state.isFollowing ? "Following" : "Follow";
      followBtn.setAttribute("aria-pressed", state.isFollowing ? "true" : "false");
      followBtn.setAttribute("aria-label", (state.isFollowing ? "Unfollow " : "Follow ") + user.name);
      var me = CS.Auth.currentUser();
      if (!CS.Auth.isLoggedIn() || (me && me.id === user.id)) followBtn.hidden = true;
    } else {
      U.qs("#profileName").textContent = user.name;
      document.title = "Your profile — Creative Space";
      U.qs("#profileBio").textContent = user.bio || "";
      U.qs("#profileBio").hidden = !user.bio;
      U.qs("#profileArtworks").textContent = String(user.artworks_count);
      U.qs("#profileFollowers").textContent = String(user.followers_count);
      U.qs("#profileFollowing").textContent = String(user.following_count);
      var pav = U.qs(".profile__avatar");
      if (pav && user.avatar) { pav.src = U.imageUrl(user.avatar); pav.alt = "Your profile picture"; }
    }
  }

  function renderGrid(data) {
    var items = Array.isArray(data) ? data : (data && data.items) || [];
    var gridId = isArtistView ? "#artistGrid" : "#profileGrid";
    var grid = U.qs(gridId);
    UI.setBusy(grid, false);
    U.qsa("[data-skeleton]", grid).forEach(function (s) { s.remove(); });
    grid.textContent = "";
    var emptySel = isArtistView ? ".artist [data-empty]" : ".profile [data-empty]";
    if (!items.length) {
      UI.emptyState(U.qs(emptySel), true);
      return;
    }
    UI.emptyState(U.qs(emptySel), false);
    items.forEach(function (a) { grid.appendChild(UI.printCard(a)); });
    UI.bindLikes(grid);
    UI.revealAll(grid);
  }

  function loadArtworks(p) {
    state.page = p || 1;
    var gridId = isArtistView ? "#artistGrid" : "#profileGrid";
    var grid = U.qs(gridId);
    var emptySel = isArtistView ? ".artist [data-empty]" : ".profile [data-empty]";
    UI.setBusy(grid, true);
    UI.skeleton(U.qsa("[data-skeleton]", grid), true);
    UI.emptyState(U.qs(emptySel), false);
    API.users.artworks(state.userId, state.page).then(renderGrid).catch(function (err) {
      UI.setBusy(grid, false);
      UI.toast(err.message || "Could not load artwork.", "error");
    });
  }

  function toggleFollow() {
    if (!state.userId) return;
    if (!CS.Auth.isLoggedIn()) { UI.toast("Log in to follow artists.", "error"); return; }
    var btn = U.qs("#followBtn");
    btn.disabled = true;
    var call = state.isFollowing ? API.users.unfollow(state.userId) : API.users.follow(state.userId);
    call.then(function (res) {
      state.isFollowing = res.is_following;
      state.followersCount = res.followers_count;
      btn.textContent = res.is_following ? "Following" : "Follow";
      btn.setAttribute("aria-pressed", res.is_following ? "true" : "false");
      btn.setAttribute("aria-label", (res.is_following ? "Unfollow " : "Follow ") + U.qs("#artistName").textContent);
      U.qs("#artistFollowersCount").textContent = String(res.followers_count);
    }).catch(function (err) {
      UI.toast(err.message || "Could not update follow.", "error");
    }).then(function () { btn.disabled = false; });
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
    API.reports.create({ target_type: "user", target_id: state.userId, reason: reason }).then(function () {
      U.qs("#reportDialog").close();
      UI.toast("Report sent. Thank you.", "success");
    }).catch(function (err) {
      UI.formError("reportError", err.message || "Could not send report.");
    }).then(function () { btn.disabled = false; });
  }

  function init() {
    state.userId = getUserId();
    if (!state.userId) { window.location.href = "login.html"; return; }
    if (!isArtistView && !CS.Auth.requireAuth()) return;
    var header = U.qs(isArtistView ? "#artistHeader" : "#profileHeader");
    if (header) header.setAttribute("aria-busy", "true");
    API.users.get(state.userId).then(function (user) {
      if (header) header.setAttribute("aria-busy", "false");
      fillHeader(user);
      loadArtworks(1);
    }).catch(function (err) {
      if (header) header.setAttribute("aria-busy", "false");
      UI.loadFailed(err, isArtistView ? "artist" : "page");
    });

    if (isArtistView) {
      U.qs("#followBtn").addEventListener("click", toggleFollow);
      U.qs("#reportArtistBtn").addEventListener("click", openReport);
      U.qs("#reportForm").addEventListener("submit", submitReport);
      U.qs("#reportCancel").addEventListener("click", function () { U.qs("#reportDialog").close(); });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});