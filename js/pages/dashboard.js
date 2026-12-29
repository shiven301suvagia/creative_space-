(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  function n(v) { return (typeof v === "number" ? v : 0).toLocaleString(); }

  function renderFeed() {
    var me = CS.Auth.currentUser();
    var panel = U.qs("#feedPanel"), grid = U.qs("#feedGrid"), empty = U.qs("[data-empty]", panel);
    function none() { UI.setBusy(grid, false); grid.hidden = true; UI.emptyState(empty, true); }
    if (!me) { none(); return; }
    API.users.following(me.id).then(function (d) {
      var people = (Array.isArray(d) ? d : (d && d.items) || []).slice(0, 12);
      if (!people.length) { none(); return; }
      return Promise.all(people.map(function (u) {
        return API.users.artworks(u.id, 1).then(function (r) {
          return (r.items || []).slice(0, 3).map(function (a) { if (!a.artist) a.artist = { id: u.id, name: u.name }; return a; });
        }).catch(function () { return []; });
      })).then(function (lists) {
        var all = [].concat.apply([], lists).sort(function (x, y) { return String(y.created_at).localeCompare(String(x.created_at)); }).slice(0, 8);
        UI.setBusy(grid, false);
        if (!all.length) { none(); UI.emptyState(empty, true, "Quiet for now", "The artists you follow haven’t posted anything yet."); return; }
        grid.hidden = false; UI.emptyState(empty, false);
        grid.textContent = "";
        all.forEach(function (a) { grid.appendChild(UI.printCard(a)); });
        UI.bindLikes(grid); UI.revealAll(grid);
      });
    }).catch(function () { none(); });
  }

  function renderStats(stats) {
    if (stats.followers > 0 && CS.Engage.once("followers")) {
      CS.Engage.celebrate(stats.followers === 1 ? "You have your first follower." : stats.followers + " people follow your work.");
    }
    U.qs("#statViews").textContent = n(stats.views);
    U.qs("#statLikes").textContent = n(stats.likes);
    U.qs("#statFollowers").textContent = n(stats.followers);
    U.qs("#statArtworks").textContent = n(stats.artworks);
    var lede = U.qs("#dashLede");
    if (!stats.artworks) lede.textContent = "Upload your first piece and your numbers will start here.";
  }

  function renderRecent(list) {
    var panel = U.qs("#recentPanel");
    var ul = U.qs("#recentComments");
    UI.setBusy(ul, false);
    U.qsa("[data-skeleton]", ul).forEach(function (s) { s.remove(); });
    ul.textContent = "";
    if (!list.length) { ul.hidden = true; UI.emptyState(U.qs("[data-empty]", panel), true); return; }
    ul.hidden = false;
    UI.emptyState(U.qs("[data-empty]", panel), false);
    list.forEach(function (c) {
      var who = c.user ? c.user.name : "Someone";
      var on = c.artwork ? c.artwork.title : "your work";
      var head = U.el("p", { class: "comment__head" }, [U.el("strong", { text: who }), U.el("span", { text: " on " }), null, U.el("span", { text: " " + U.timeAgo(c.created_at) })].filter(Boolean));
      if (c.artwork && c.artwork.id) {
        head.insertBefore(U.el("a", { href: "artwork.html?id=" + c.artwork.id, text: on }), head.children[2]);
      } else {
        head.insertBefore(document.createTextNode(on), head.children[2]);
      }
      ul.appendChild(U.el("li", { class: "comment" }, [head, U.el("p", { class: "comment__text", text: c.text })]));
    });
  }

  function shortDay(iso) {
    var d = new Date(iso + "T00:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  }

  function renderActivity(activity) {
    var panel = U.qs("#activityPanel");
    var chart = U.qs("#activityChart");
    var axis = U.qs("#activityAxis");
    var summary = U.qs("#activitySummary");
    UI.setBusy(chart, false);
    chart.textContent = ""; axis.textContent = "";
    var total = (activity || []).reduce(function (t, d) { return t + d.likes; }, 0);
    if (!activity || !activity.length || !total) {
      chart.hidden = true; axis.hidden = true; summary.textContent = "";
      UI.emptyState(U.qs("[data-empty]", panel), true);
      return;
    }
    chart.hidden = false; axis.hidden = false;
    UI.emptyState(U.qs("[data-empty]", panel), false);
    var best = activity.reduce(function (m, d) { return d.likes > m.likes ? d : m; }, activity[0]);
    var ties = activity.filter(function (d) { return d.likes === best.likes; }).length;
    summary.textContent = total + (total === 1 ? " like" : " likes") + " in 14 days." + (best.likes > 1 && ties === 1 ? " Most on " + shortDay(best.date) + " (" + best.likes + ")." : "");
    chart.setAttribute("aria-label", "Bar chart of likes per day. " + summary.textContent);
    var max = activity.reduce(function (m, d) { return Math.max(m, d.likes); }, 0) || 1;
    activity.forEach(function (d, idx) {
      var bar = U.el("div", { class: "activity-chart__bar" + (best.likes > 1 && ties === 1 && d === best ? " is-best" : ""), "data-h": String(Math.max(3, Math.round((d.likes / max) * 100))), "data-day": shortDay(d.date), "data-likes": String(d.likes), title: shortDay(d.date) + ": " + d.likes + (d.likes === 1 ? " like" : " likes") });
      chart.appendChild(bar);
    });
    /* heights are set from a data attribute after insertion so they can animate in once */
    requestAnimationFrame(function () {
      U.qsa(".activity-chart__bar", chart).forEach(function (bar) { bar.style.height = bar.getAttribute("data-h") + "%"; });
    });
    axis.appendChild(U.el("span", { text: shortDay(activity[0].date) }));
    axis.appendChild(U.el("span", { text: shortDay(activity[activity.length - 1].date) }));
  }

  function init() {
    if (!CS.Auth.requireAuth()) return;
    var cards = U.qs("#statsCards");
    UI.setBusy(cards, true);
    U.qs("#recentComments").setAttribute("aria-busy", "true");
    U.qs("#activityChart").setAttribute("aria-busy", "true");

    API.me.dashboard().then(function (d) {
      UI.setBusy(cards, false);
      renderStats(d.stats);
      renderRecent(d.recent_comments || []);
      renderActivity(d.activity || []);
      renderFeed();
    }).catch(function (err) {
      UI.setBusy(cards, false);
      UI.formError("dashError", err.message || "Could not load your dashboard.");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});