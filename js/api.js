(function (CS) {
  "use strict";

  var DEFAULT_AVATAR = "assets/decorative/placeholder-avatar-default.svg";

  CS.Config = { USE_MOCK: true, API_BASE: "http://localhost:5000/api" };

  function prefixImage(aw) {
    if (!aw) return aw;
    if (aw.image_url) aw.image_url = CS.Utils.imageUrl(aw.image_url);
    return aw;
  }

  function listify(data) { return data && typeof data === "object" ? data : { items: [], total: 0, page: 1, per_page: 0, pages: 0 }; }

  function request(method, path, body, opts) {
    opts = opts || {};
    if (CS.Config.USE_MOCK && CS.API && CS.API._mock) {
      return CS.API._mock(method, path, body, opts);
    }
    var headers = {};
    var token = CS.Store.getToken();
    if (token && !opts.noAuth) headers["Authorization"] = "Bearer " + token;
    var init = { method: method, headers: headers };
    if (body !== undefined && body !== null) {
      if (opts.multipart) init.body = body;
      else { headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    }
    return fetch(CS.Config.API_BASE + path, init).then(function (res) {
      return res.json().catch(function () { return { success: false, error: "Unexpected response", code: res.status }; })
        .then(function (json) {
          if (!json || json.success !== true) {
            var err = new Error((json && json.error) || "Request failed");
            err.code = (json && json.code) || res.status;
            throw err;
          }
          return json.data;
        });
    });
  }

  function unwrap(p) { return p; }

  function asArtwork(a) { return prefixImage(a); }
  function asArtworkList(d) { d = listify(d); d.items = (d.items || []).map(asArtwork); return d; }
  function asUser(u) { return u; }

  CS.API = {
    _request: request,

    resetDemo: function () { if (CS.API._resetDemo) CS.API._resetDemo(); },

    auth: {
      signup: function (payload) { return request("POST", "/auth/signup", payload).then(function (d) { return { token: d.token, user: asUser(d.user) }; }); },
      login: function (payload) { return request("POST", "/auth/login", payload).then(function (d) { return { token: d.token, user: asUser(d.user) }; }); },
      logout: function () { return request("POST", "/auth/logout", null).then(function () { return true; }); }
    },

    me: {
      dashboard: function () {
        return request("GET", "/me/dashboard").then(function (d) {
          d.recent_comments = (d.recent_comments || []).map(function (c) {
            c.user = c.user ? asUser(c.user) : c.user;
            return c;
          });
          return d;
        });
      }
    },

    users: {
      get: function (id) { return request("GET", "/users/" + id).then(asUser); },
      update: function (id, payload) { return request("PUT", "/users/" + id, payload).then(asUser); },
      updatePassword: function (id, payload) { return request("PUT", "/users/" + id + "/password", payload).then(function () { return true; }); },
      remove: function (id) { return request("DELETE", "/users/" + id).then(function () { return true; }); },
      artworks: function (id, page) { return request("GET", "/users/" + id + "/artworks?page=" + (page || 1) + "&per_page=12").then(asArtworkList); },
      followers: function (id, page) { return request("GET", "/users/" + id + "/followers?page=" + (page || 1)).then(function (d) { return listify(d); }); },
      following: function (id, page) { return request("GET", "/users/" + id + "/following?page=" + (page || 1)).then(function (d) { return listify(d); }); },
      follow: function (id) { return request("POST", "/users/" + id + "/follow", null).then(function (d) { return { is_following: !!d.is_following, followers_count: d.followers_count }; }); },
      unfollow: function (id) { return request("DELETE", "/users/" + id + "/follow").then(function (d) { return { is_following: !!d.is_following, followers_count: d.followers_count }; }); }
    },

    artworks: {
      list: function (q) { q = q || {}; var p = new URLSearchParams(); if (q.page) p.set("page", q.page); if (q.per_page) p.set("per_page", q.per_page); if (q.category) p.set("category", q.category); return request("GET", "/artworks" + (p.toString() ? "?" + p.toString() : "")).then(asArtworkList); },
      search: function (q) { q = q || {}; var p = new URLSearchParams(); if (q.q) p.set("q", q.q); if (q.category) p.set("category", q.category); if (q.page) p.set("page", q.page); if (q.per_page) p.set("per_page", q.per_page); return request("GET", "/artworks/search?" + p.toString()).then(asArtworkList); },
      get: function (id) { return request("GET", "/artworks/" + id).then(asArtwork); },
      upload: function (formData, onProgress) {
        if (CS.Config.USE_MOCK && CS.API && CS.API._mockUpload) return CS.API._mockUpload(formData, onProgress);
        return new Promise(function (resolve, reject) {
          var xhr = new XMLHttpRequest();
          xhr.open("POST", CS.Config.API_BASE + "/artworks/upload");
          var t = CS.Store.getToken(); if (t) xhr.setRequestHeader("Authorization", "Bearer " + t);
          xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
          xhr.onload = function () {
            var json = {}; try { json = JSON.parse(xhr.responseText || "{}"); } catch (e) { json = {}; }
            if (xhr.status >= 200 && xhr.status < 300 && json.success) resolve(asArtwork(json.data));
            else { var err = new Error(json.error || "Upload failed"); err.code = json.code || xhr.status; reject(err); }
          };
          xhr.onerror = function () { var err = new Error("Network error"); err.code = 0; reject(err); };
          xhr.send(formData);
        });
      },
      update: function (id, payload) { return request("PUT", "/artworks/" + id, payload).then(asArtwork); },
      remove: function (id) { return request("DELETE", "/artworks/" + id).then(function () { return true; }); },
      like: function (id) { return request("POST", "/artworks/" + id + "/like", null).then(function (d) { return { liked: !!d.liked, likes_count: d.likes_count }; }); },
      unlike: function (id) { return request("DELETE", "/artworks/" + id + "/like").then(function (d) { return { liked: !!d.liked, likes_count: d.likes_count }; }); },
      comments: function (id) { return request("GET", "/artworks/" + id + "/comments").then(function (d) { return listify(d); }); },
      addComment: function (id, text) { return request("POST", "/artworks/" + id + "/comments", { text: text }).then(function (c) { return c; }); },
      deleteComment: function (cid) { return request("DELETE", "/comments/" + cid).then(function () { return true; }); }
    },

    reports: {
      create: function (payload) { return request("POST", "/reports", payload).then(function () { return true; }); }
    },

    admin: {
      analytics: function () { return request("GET", "/admin/analytics"); },
      users: function (q) { q = q || {}; var p = new URLSearchParams(); if (q.q) p.set("q", q.q); if (q.status) p.set("status", q.status); if (q.page) p.set("page", q.page); return request("GET", "/admin/users?" + p.toString()).then(function (d) { return listify(d); }); },
      ban: function (id) { return request("POST", "/admin/users/" + id + "/ban", null).then(function () { return true; }); },
      unban: function (id) { return request("POST", "/admin/users/" + id + "/unban", null).then(function () { return true; }); },
      artworks: function (q) { q = q || {}; var p = new URLSearchParams(); if (q.q) p.set("q", q.q); if (q.page) p.set("page", q.page); return request("GET", "/admin/artworks?" + p.toString()).then(function (d) { return listify(d); }); },
      deleteArtwork: function (id) { return request("DELETE", "/admin/artworks/" + id).then(function () { return true; }); },
      reports: function (q) { q = q || {}; var p = new URLSearchParams(); if (q.status) p.set("status", q.status); if (q.page) p.set("page", q.page); return request("GET", "/admin/reports?" + p.toString()).then(function (d) { return listify(d); }); },
      resolveReport: function (id) { return request("POST", "/admin/reports/" + id + "/resolve", null).then(function () { return true; }); }
    }
  };

  /* =========================================================
     DEMO BACKEND — delete this block before connecting the real API.
     ========================================================= */
  var DB_KEY = "cs.demo.db.v2";
  var DB_VERSION = 1;

  function seed() {
    var nowMs = Date.now();
    var day = 24 * 60 * 60 * 1000;
    function iso(offsetDays) { return new Date(nowMs - offsetDays * day).toISOString(); }

    var artSlug = function (t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
    var categories = ["painting", "illustration", "photography", "printmaking", "digital", "sketch", "mixed"];
    var titles = ["Harbour at dusk", "Ink field", "Studio cat", "Paper bloom", "Quiet grid", "Field notes", "Clay study", "Still life on the desk", "Morning light", "Chalk map", "Rough outline", "Two pencils", "Late sketch", "Torn edges", "Warm study", "Cardboard sun", "Thread lines", "Small map", "Blue hour", "Studio corner"];

    var users = [
      { id: 1, name: "Maya", email: "maya@example.com", password: "Maya1234", avatar: DEFAULT_AVATAR, bio: "Ink, paper, harbour air.", is_admin: false, is_banned: false, created_at: iso(90) },
      { id: 2, name: "Studio Admin", email: "admin@creativespace.art", password: "Admin1234", avatar: DEFAULT_AVATAR, bio: "Keeping the studio tidy.", is_admin: true, is_banned: false, created_at: iso(120) },
      { id: 3, name: "Ivo", email: "ivo@example.com", password: "Ivo12345", avatar: DEFAULT_AVATAR, bio: "Printmaker.", is_admin: false, is_banned: false, created_at: iso(70) },
      { id: 4, name: "Lena", email: "lena@example.com", password: "Lena1234", avatar: DEFAULT_AVATAR, bio: "Sketchbooks and tea.", is_admin: false, is_banned: false, created_at: iso(60) },
      { id: 5, name: "Ravi", email: "ravi@example.com", password: "Ravi1234", avatar: DEFAULT_AVATAR, bio: "Photographs of small things.", is_admin: false, is_banned: false, created_at: iso(50) },
      { id: 6, name: "Ada", email: "ada@example.com", password: "Ada12345", avatar: DEFAULT_AVATAR, bio: "Chalk on paper.", is_admin: false, is_banned: false, created_at: iso(40) },
      { id: 7, name: "Sol", email: "sol@example.com", password: "Sol12345", avatar: DEFAULT_AVATAR, bio: "Colour, mostly.", is_admin: false, is_banned: false, created_at: iso(30) },
      { id: 8, name: "Nia", email: "nia@example.com", password: "Nia12345", avatar: DEFAULT_AVATAR, bio: "Mixing oils slowly.", is_admin: false, is_banned: false, created_at: iso(20) },
      { id: 9, name: "Theo", email: "theo@example.com", password: "Theo1234", avatar: DEFAULT_AVATAR, bio: "Draws boats.", is_admin: false, is_banned: false, created_at: iso(15) },
      { id: 10, name: "June", email: "june@example.com", password: "June1234", avatar: DEFAULT_AVATAR, bio: "Night photographer.", is_admin: false, is_banned: true, created_at: iso(10) }
    ];

    var artworks = [];
    for (var i = 0; i < 20; i++) {
      var owner = users[[0, 2, 3, 4, 5, 6, 7, 8][i % 8]];
      artworks.push({
        id: i + 1,
        user_id: owner.id,
        title: titles[i],
        description: "A small study, still warm from the desk.",
        image_url: "assets/artworks/" + artSlug(titles[i]) + ".svg",
        width: 800,
        height: 1000,
        category: categories[i % categories.length],
        views_count: 40 + i * 7,
        likes_count: 0,
        comments_count: 0,
        created_at: iso(20 - i)
      });
    }

    var likes = [];
    var comments = [];
    var cId = 1;
    users.forEach(function (u) {
      if (u.is_banned) return;
      artworks.slice(0, 8).forEach(function (a, idx) {
        if (a.user_id === u.id) return;
        if ((u.id + idx) % 3 === 0) {
          likes.push({ user_id: u.id, artwork_id: a.id, at: iso((u.id * 3 + idx * 2) % 13) });
          a.likes_count++;
        }
      });
    });
    [1, 3, 5, 8].forEach(function (uid, k) {
      var aid = ((k * 3) % 20) + 1;
      comments.push({ id: cId++, user_id: uid, artwork_id: aid, text: "This feels like a warm room.", created_at: iso(6 - k) });
    });
    comments.forEach(function (c) { var a = artworks.find(function (x) { return x.id === c.artwork_id; }); if (a) a.comments_count++; });

    var follows = [
      { follower_id: 1, followee_id: 3 }, { follower_id: 1, followee_id: 4 },
      { follower_id: 3, followee_id: 1 }, { follower_id: 4, followee_id: 1 },
      { follower_id: 5, followee_id: 1 }, { follower_id: 6, followee_id: 3 }
    ];

    var reports = [
      { id: 1, reporter_id: 5, target_type: "artwork", target_id: 12, reason: "copyright", status: "open", created_at: iso(3) },
      { id: 2, reporter_id: 6, target_type: "user", target_id: 10, reason: "harassment", status: "open", created_at: iso(2) },
      { id: 3, reporter_id: 7, target_type: "artwork", target_id: 12, reason: "spam", status: "resolved", created_at: iso(8) }
    ];

    return { version: DB_VERSION, nextUserId: 11, nextArtworkId: 21, nextCommentId: cId, nextReportId: 4, users: users, artworks: artworks, comments: comments, likes: likes, follows: follows, reports: reports };
  }

  function loadDb() {
    try {
      var raw = window.localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === DB_VERSION) return parsed;
      }
    } catch (e) { /* fall through */ }
    var db = seed();
    saveDb(db);
    return db;
  }

  function saveDb(db) {
    try { window.localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* ignore */ }
  }

  function fail(code, msg) { var e = new Error(msg); e.code = code; throw e; }

  function pickUser(u) { return { id: u.id, name: u.name, avatar: u.avatar, bio: u.bio, created_at: u.created_at, is_admin: !!u.is_admin, is_banned: !!u.is_banned }; }
  function pickSelf(u) { return { id: u.id, name: u.name, email: u.email, avatar: u.avatar, bio: u.bio, is_admin: !!u.is_admin, created_at: u.created_at }; }
  function pickArtwork(db, a, viewerId) {
    var artist = db.users.find(function (u) { return u.id === a.user_id; });
    return {
      id: a.id, user_id: a.user_id, title: a.title, description: a.description,
      image_url: a.image_url, category: a.category,
      views_count: a.views_count, likes_count: a.likes_count, comments_count: a.comments_count,
      created_at: a.created_at,
      artist: artist ? { id: artist.id, name: artist.name, avatar: artist.avatar } : null,
      liked_by_me: !!db.likes.find(function (l) { return l.user_id === viewerId && l.artwork_id === a.id; })
    };
  }
  function auth(db, token) {
    if (!token) fail(401, "Please log in to continue.");
    var userId = parseInt(String(token).replace(/^tok-/, ""), 10);
    var user = db.users.find(function (u) { return u.id === userId; });
    if (!user) fail(401, "Session expired. Please log in again.");
    if (user.is_banned) fail(403, "This account has been suspended.");
    return user;
  }
  function tokenFor(u) { return "tok-" + u.id; }

  function list(items, page, perPage) {
    page = Math.max(1, page || 1); perPage = perPage || 12;
    var total = items.length;
    var pages = Math.max(1, Math.ceil(total / perPage));
    var slice = items.slice((page - 1) * perPage, page * perPage);
    return { items: slice, total: total, page: page, per_page: perPage, pages: pages };
  }

  CS.API._resetDemo = function () {
    try { window.localStorage.removeItem(DB_KEY); } catch (e) { /* ignore */ }
    loadDb();
  };

  // Demo only: shrink the chosen picture to a small JPEG so it can live in localStorage.
  CS.API._mockUpload = function (formData, onProgress) {
    if (formData.get("rights") !== "true") return Promise.reject(Object.assign(new Error("Please confirm you have the right to share this work."), { code: 400 }));
    var file = formData.get("image");
    var ready = !file || !/^image\/(jpeg|png|webp)$/.test(file.type) ? Promise.resolve() : new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 720 / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        formData.set("demo_image", canvas.toDataURL("image/jpeg", 0.75));
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(); };
      img.src = url;
    });
    return ready.then(function () { return CS.API._mock("POST", "/artworks/upload", formData, { onProgress: onProgress }); });
  };

  CS.API._mock = function (method, path, body, opts) {
    return new Promise(function (resolve) {
      var db = loadDb();
      var url = path.split("?");
      var p = url[0];
      var params = new URLSearchParams(url[1] || "");
      var token = CS.Store.getToken();
      var m = method.toUpperCase();
      var viewer = null;
      try { viewer = token ? auth(db, token) : null; } catch (e) { viewer = null; }

      function ok(data) { saveDb(db); resolve(data); }
      function err(code, msg) { fail(code, msg); }
      function needAuth() { if (!viewer) err(401, "Please log in to continue."); return viewer; }

      try {
        if (m === "POST" && p === "/auth/login") {
          var email = String(body && body.email || "").toLowerCase();
          var pw = String(body && body.password || "");
          var u = db.users.find(function (x) { return x.email.toLowerCase() === email; });
          db.loginFails = db.loginFails || {};
          var recent = (db.loginFails[email] || []).filter(function (t) { return Date.now() - t < 15 * 60 * 1000; });
          if (recent.length >= 5) { db.loginFails[email] = recent; saveDb(db); err(429, "Too many attempts. Please wait 15 minutes and try again."); }
          if (!u || u.password !== pw) { recent.push(Date.now()); db.loginFails[email] = recent; saveDb(db); err(401, "Email or password is incorrect."); }
          if (u.is_banned) err(403, "This account has been suspended.");
          db.loginFails[email] = [];
          ok({ token: tokenFor(u), user: pickSelf(u) });
          return;
        }
        if (m === "POST" && p === "/auth/signup") {
          var name = String(body && body.name || "").trim();
          var sEmail = String(body && body.email || "").trim().toLowerCase();
          var sPw = String(body && body.password || "");
          if (name.length < 2) err(400, "Please enter your name.");
          if (!CS.Utils.validateEmail(sEmail)) err(400, "That email doesn’t look right.");
          if (!CS.Utils.validatePassword(sPw)) err(400, "Password needs 8+ characters, a capital letter and a number.");
          if (!body || body.consent !== true) err(400, "Please agree to the terms and the privacy policy.");
          if (db.users.some(function (x) { return x.email.toLowerCase() === sEmail; })) err(409, "An account with that email already exists.");
          var nu = { id: db.nextUserId++, name: name, email: sEmail, password: sPw, avatar: "assets/decorative/placeholder-avatar-default.svg", bio: "", is_admin: false, is_banned: false, created_at: new Date().toISOString() };
          db.users.push(nu);
          ok({ token: tokenFor(nu), user: pickSelf(nu) });
          return;
        }
        if (m === "POST" && p === "/auth/logout") { ok({}); return; }

        if (m === "GET" && p === "/me/dashboard") {
          var me = needAuth();
          var myArt = db.artworks.filter(function (a) { return a.user_id === me.id; });
          var myLikes = myArt.reduce(function (s, a) { return s + a.likes_count; }, 0);
          var myViews = myArt.reduce(function (s, a) { return s + a.views_count; }, 0);
          var myFollowers = db.follows.filter(function (f) { return f.followee_id === me.id; }).length;
          var recentComments = db.comments
            .filter(function (c) { return myArt.some(function (a) { return a.id === c.artwork_id; }); })
            .sort(function (a, b) { return b.created_at.localeCompare(a.created_at); })
            .slice(0, 5)
            .map(function (c) {
              var u = db.users.find(function (x) { return x.id === c.user_id; });
              var a = db.artworks.find(function (x) { return x.id === c.artwork_id; });
              return { id: c.id, text: c.text, created_at: c.created_at, user: u ? pickUser(u) : null, artwork: a ? { id: a.id, title: a.title } : null };
            });
          var activity = [];
          for (var d = 13; d >= 0; d--) {
            var dayIso = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
            var count = myArt.reduce(function (s, a) {
              return s + db.likes.filter(function (l) {
                var at = l.at || new Date(Date.now() - (((l.user_id || 0) * 3 + l.artwork_id) % 13) * 864e5).toISOString(); /* likes saved before dates existed get a steady stand-in date */
                return l.artwork_id === a.id && at.slice(0, 10) === dayIso;
              }).length;
            }, 0);
            activity.push({ date: dayIso, likes: count });
          }
          ok({ stats: { views: myViews, likes: myLikes, followers: myFollowers, artworks: myArt.length }, recent_comments: recentComments, activity: activity });
          return;
        }

        if (m === "GET" && /^\/users\/\d+$/.test(p)) {
          var uid = parseInt(p.split("/")[2], 10);
          var target = db.users.find(function (x) { return x.id === uid; });
          if (!target || target.is_banned) err(404, "Artist not found.");
          var followers = db.follows.filter(function (f) { return f.followee_id === uid; }).length;
          var following = db.follows.filter(function (f) { return f.follower_id === uid; }).length;
          var works = db.artworks.filter(function (a) { return a.user_id === uid; }).length;
          ok({ id: target.id, name: target.name, avatar: target.avatar, bio: target.bio, created_at: target.created_at, followers_count: followers, following_count: following, artworks_count: works, is_following: viewer ? db.follows.some(function (f) { return f.follower_id === viewer.id && f.followee_id === uid; }) : false });
          return;
        }
        if (m === "PUT" && /^\/users\/\d+$/.test(p)) {
          var puid = parseInt(p.split("/")[2], 10);
          var meU = needAuth();
          if (meU.id !== puid) err(403, "You can only edit your own profile.");
          if (body && body.name !== undefined) meU.name = String(body.name).slice(0, 60);
          if (body && body.bio !== undefined) meU.bio = String(body.bio).slice(0, 300);
          if (body && body.avatar !== undefined) {
            var av = String(body.avatar);
            // Mirror the real API: accept only the default icon or a small JPEG we produced.
            if (av !== DEFAULT_AVATAR && !(av.indexOf("data:image/jpeg;base64,") === 0 && av.length < 150000)) err(400, "That profile picture is not valid.");
            meU.avatar = av;
          }
          ok(pickSelf(meU));
          return;
        }
        if (m === "PUT" && /^\/users\/\d+\/password$/.test(p)) {
          var meP = needAuth();
          if (meP.password !== (body && body.current_password)) err(401, "Current password is incorrect.");
          var np = String(body && body.new_password || "");
          if (!CS.Utils.validatePassword(np)) err(400, "New password needs 8+ characters, a capital letter and a number.");
          meP.password = np;
          ok({});
          return;
        }
        if (m === "DELETE" && /^\/users\/\d+$/.test(p)) {
          var meD = needAuth();
          var did = parseInt(p.split("/")[2], 10);
          if (meD.id !== did) err(403, "You can only delete your own account.");
          var myArtIds = db.artworks.filter(function (a) { return a.user_id === did; }).map(function (a) { return a.id; });
          db.artworks = db.artworks.filter(function (a) { return a.user_id !== did; });
          db.likes = db.likes.filter(function (l) { return l.user_id !== did && myArtIds.indexOf(l.artwork_id) === -1; });
          db.comments = db.comments.filter(function (c) { return c.user_id !== did && myArtIds.indexOf(c.artwork_id) === -1; });
          db.follows = db.follows.filter(function (f) { return f.follower_id !== did && f.followee_id !== did; });
          db.users = db.users.filter(function (u) { return u.id !== did; });
          ok({});
          return;
        }
        if (m === "GET" && /^\/users\/\d+\/artworks$/.test(p)) {
          var auid = parseInt(p.split("/")[2], 10);
          var page = parseInt(params.get("page") || "1", 10);
          var mine = db.artworks.filter(function (a) { return a.user_id === auid; }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(function (a) { return pickArtwork(db, a, viewer ? viewer.id : null); });
          ok(list(mine, page, 12));
          return;
        }
        if (m === "GET" && /^\/users\/\d+\/followers$/.test(p)) {
          var fuid = parseInt(p.split("/")[2], 10);
          var fl = db.follows.filter(function (f) { return f.followee_id === fuid; }).map(function (f) { var u = db.users.find(function (x) { return x.id === f.follower_id; }); return u ? pickUser(u) : null; }).filter(Boolean);
          ok(list(fl, parseInt(params.get("page") || "1", 10), 20));
          return;
        }
        if (m === "GET" && /^\/users\/\d+\/following$/.test(p)) {
          var gu = parseInt(p.split("/")[2], 10);
          var gl = db.follows.filter(function (f) { return f.follower_id === gu; }).map(function (f) { var u = db.users.find(function (x) { return x.id === f.followee_id; }); return u ? pickUser(u) : null; }).filter(Boolean);
          ok(list(gl, parseInt(params.get("page") || "1", 10), 20));
          return;
        }
        if ((m === "POST" || m === "DELETE") && /^\/users\/\d+\/follow$/.test(p)) {
          var fme = needAuth();
          var fid = parseInt(p.split("/")[2], 10);
          if (fid === fme.id) err(400, "You can’t follow yourself.");
          var followee = db.users.find(function (u) { return u.id === fid; });
          if (!followee || followee.is_banned) err(404, "Artist not found.");
          var exists = db.follows.find(function (f) { return f.follower_id === fme.id && f.followee_id === fid; });
          if (m === "POST" && !exists) db.follows.push({ follower_id: fme.id, followee_id: fid });
          if (m === "DELETE" && exists) db.follows = db.follows.filter(function (f) { return !(f.follower_id === fme.id && f.followee_id === fid); });
          var count = db.follows.filter(function (f) { return f.followee_id === fid; }).length;
          ok({ is_following: m === "POST", followers_count: count });
          return;
        }

        if (m === "GET" && p === "/artworks") {
          var cat = params.get("category");
          var pageN = parseInt(params.get("page") || "1", 10);
          var bannedIds = db.users.filter(function (u) { return u.is_banned; }).map(function (u) { return u.id; });
          var all = db.artworks.filter(function (a) { return bannedIds.indexOf(a.user_id) === -1 && (!cat || a.category === cat); }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(function (a) { return pickArtwork(db, a, viewer ? viewer.id : null); });
          ok(list(all, pageN, 12));
          return;
        }
        if (m === "GET" && p === "/artworks/search") {
          var q = (params.get("q") || "").toLowerCase();
          var catS = params.get("category");
          var pageS = parseInt(params.get("page") || "1", 10);
          var bannedS = db.users.filter(function (u) { return u.is_banned; }).map(function (u) { return u.id; });
          var results = db.artworks.filter(function (a) {
            if (bannedS.indexOf(a.user_id) !== -1) return false;
            if (catS && a.category !== catS) return false;
            var artist = db.users.find(function (u) { return u.id === a.user_id; }) || {};
            return !q || a.title.toLowerCase().indexOf(q) !== -1 || (artist.name || "").toLowerCase().indexOf(q) !== -1;
          }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(function (a) { return pickArtwork(db, a, viewer ? viewer.id : null); });
          ok(list(results, pageS, 12));
          return;
        }
        if (m === "GET" && /^\/artworks\/\d+$/.test(p)) {
          var aidG = parseInt(p.split("/")[2], 10);
          var aw = db.artworks.find(function (a) { return a.id === aidG; });
          if (!aw) err(404, "Artwork not found.");
          var owner = db.users.find(function (u) { return u.id === aw.user_id; });
          if (owner && owner.is_banned) err(404, "Artwork not found.");
          if (!viewer || viewer.id !== aw.user_id) aw.views_count++;
          ok(pickArtwork(db, aw, viewer ? viewer.id : null));
          return;
        }
        if (m === "POST" && p === "/artworks/upload") {
          var up = needAuth();
          var fd = body;
          var file = fd && fd.get ? fd.get("image") : null;
          var title = fd && fd.get ? fd.get("title") : "";
          var description = fd && fd.get ? fd.get("description") : "";
          var category = fd && fd.get ? fd.get("category") : "";
          var demoImage = fd && fd.get ? String(fd.get("demo_image") || "") : "";
          if (demoImage.indexOf("data:image/jpeg;base64,") !== 0) demoImage = "";
          if (!file) err(400, "Please choose an image.");
          if (file.size > 25 * 1024 * 1024) err(413, "File is too large. Maximum is 25 MB.");
          if (!title || String(title).trim().length < 1) err(400, "Please add a title.");
          var allowed = ["painting", "illustration", "photography", "printmaking", "digital", "sketch", "mixed"];
          if (allowed.indexOf(category) === -1) err(400, "Please choose a category.");
          if (opts && opts.onProgress) opts.onProgress(100);
          var na = { id: db.nextArtworkId++, user_id: up.id, title: String(title).slice(0, 120), description: String(description || "").slice(0, 1000), image_url: demoImage || "assets/decorative/artwork-blank.svg", category: category, views_count: 0, likes_count: 0, comments_count: 0, created_at: new Date().toISOString() };
          db.artworks.push(na);
          ok(pickArtwork(db, na, up.id));
          return;
        }
        if (m === "PUT" && /^\/artworks\/\d+$/.test(p)) {
          var ed = needAuth();
          var eid = parseInt(p.split("/")[2], 10);
          var ea = db.artworks.find(function (a) { return a.id === eid; });
          if (!ea) err(404, "Artwork not found.");
          if (ea.user_id !== ed.id && !ed.is_admin) err(403, "You can’t edit this artwork.");
          if (body && body.title !== undefined) ea.title = String(body.title).slice(0, 120);
          if (body && body.description !== undefined) ea.description = String(body.description).slice(0, 1000);
          if (body && body.category !== undefined) ea.category = String(body.category);
          ok(pickArtwork(db, ea, ed.id));
          return;
        }
        if (m === "DELETE" && /^\/artworks\/\d+$/.test(p)) {
          var dd = needAuth();
          var didA = parseInt(p.split("/")[2], 10);
          var da = db.artworks.find(function (a) { return a.id === didA; });
          if (!da) err(404, "Artwork not found.");
          if (da.user_id !== dd.id && !dd.is_admin) err(403, "You can’t delete this artwork.");
          db.artworks = db.artworks.filter(function (a) { return a.id !== didA; });
          db.comments = db.comments.filter(function (c) { return c.artwork_id !== didA; });
          db.likes = db.likes.filter(function (l) { return l.artwork_id !== didA; });
          db.reports = db.reports.filter(function (r) { return !(r.target_type === "artwork" && r.target_id === didA); });
          ok({});
          return;
        }
        if ((m === "POST" || m === "DELETE") && /^\/artworks\/\d+\/like$/.test(p)) {
          var lme = needAuth();
          var lid = parseInt(p.split("/")[2], 10);
          var la = db.artworks.find(function (a) { return a.id === lid; });
          if (!la) err(404, "Artwork not found.");
          var existing = db.likes.find(function (l) { return l.user_id === lme.id && l.artwork_id === lid; });
          if (m === "POST" && !existing) { db.likes.push({ user_id: lme.id, artwork_id: lid, at: new Date().toISOString() }); la.likes_count++; }
          if (m === "DELETE" && existing) { db.likes = db.likes.filter(function (l) { return !(l.user_id === lme.id && l.artwork_id === lid); }); la.likes_count = Math.max(0, la.likes_count - 1); }
          ok({ liked: m === "POST", likes_count: la.likes_count });
          return;
        }
        if (m === "GET" && /^\/artworks\/\d+\/comments$/.test(p)) {
          var cad = parseInt(p.split("/")[2], 10);
          var cList = db.comments.filter(function (c) { return c.artwork_id === cad; }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(function (c) { var u = db.users.find(function (x) { return x.id === c.user_id; }); return { id: c.id, user_id: c.user_id, artwork_id: c.artwork_id, text: c.text, created_at: c.created_at, user: u ? pickUser(u) : null }; });
          ok(list(cList, 1, 200));
          return;
        }
        if (m === "POST" && /^\/artworks\/\d+\/comments$/.test(p)) {
          var cme = needAuth();
          var caddId = parseInt(p.split("/")[2], 10);
          var txt = String(body && body.text || "").trim();
          if (!txt || txt.length > 1000) err(400, "Comments must be 1–1000 characters.");
          var caw = db.artworks.find(function (a) { return a.id === caddId; });
          if (!caw) err(404, "Artwork not found.");
          var nc = { id: db.nextCommentId++, user_id: cme.id, artwork_id: caddId, text: txt, created_at: new Date().toISOString() };
          db.comments.push(nc); caw.comments_count++;
          ok({ id: nc.id, user_id: nc.user_id, artwork_id: nc.artwork_id, text: nc.text, created_at: nc.created_at, user: pickUser(cme) });
          return;
        }
        if (m === "DELETE" && /^\/comments\/\d+$/.test(p)) {
          var dcme = needAuth();
          var cidDel = parseInt(p.split("/")[2], 10);
          var dc = db.comments.find(function (c) { return c.id === cidDel; });
          if (!dc) err(404, "Comment not found.");
          if (dc.user_id !== dcme.id && !dcme.is_admin) err(403, "You can’t delete this comment.");
          db.comments = db.comments.filter(function (c) { return c.id !== cidDel; });
          var dca = db.artworks.find(function (a) { return a.id === dc.artwork_id; });
          if (dca) dca.comments_count = Math.max(0, dca.comments_count - 1);
          ok({});
          return;
        }
        if (m === "POST" && p === "/reports") {
          var rme = needAuth();
          var type = body && body.target_type;
          var tid = body && body.target_id;
          var reason = body && body.reason;
          if (type !== "artwork" && type !== "user") err(400, "Invalid report target.");
          if (!reason) err(400, "Please add a reason.");
          if (db.reports.some(function (r) { return r.reporter_id === rme.id && r.target_type === type && r.target_id === tid && r.status === "open"; })) err(409, "You already have an open report on this.");
          var nr = { id: db.nextReportId++, reporter_id: rme.id, target_type: type, target_id: tid, reason: String(reason), status: "open", created_at: new Date().toISOString() };
          db.reports.push(nr);
          ok({});
          return;
        }

        if (m === "GET" && p === "/admin/analytics") {
          var adm = needAuth(); if (!adm.is_admin) err(403, "Admin only.");
          var cutoff = Date.now() - 7 * 864e5;
          ok({
            total_users: db.users.length,
            total_artworks: db.artworks.length,
            open_reports: db.reports.filter(function (r) { return r.status === "open"; }).length,
            new_users_7d: db.users.filter(function (u) { return new Date(u.created_at).getTime() > cutoff; }).length,
            new_artworks_7d: db.artworks.filter(function (a) { return new Date(a.created_at).getTime() > cutoff; }).length
          });
          return;
        }
        if (m === "GET" && p === "/admin/users") {
          var admU = needAuth(); if (!admU.is_admin) err(403, "Admin only.");
          var qU = (params.get("q") || "").toLowerCase();
          var statusU = params.get("status") || "all";
          var listU = db.users.filter(function (u) {
            if (qU && u.name.toLowerCase().indexOf(qU) === -1 && u.email.toLowerCase().indexOf(qU) === -1) return false;
            if (statusU === "banned" && !u.is_banned) return false;
            if (statusU === "active" && u.is_banned) return false;
            return true;
          }).map(function (u) { return { id: u.id, name: u.name, email: u.email, avatar: u.avatar, is_banned: u.is_banned, is_admin: u.is_admin, artworks_count: db.artworks.filter(function (a) { return a.user_id === u.id; }).length, created_at: u.created_at }; });
          ok(list(listU, parseInt(params.get("page") || "1", 10), 20));
          return;
        }
        if ((m === "POST") && /^\/admin\/users\/\d+\/(ban|unban)$/.test(p)) {
          var admB = needAuth(); if (!admB.is_admin) err(403, "Admin only.");
          var banId = parseInt(p.split("/")[3], 10);
          var act = p.split("/")[4];
          var bu = db.users.find(function (u) { return u.id === banId; });
          if (!bu) err(404, "Member not found.");
          if (bu.is_admin) err(403, "Admins cannot be banned.");
          bu.is_banned = act === "ban";
          if (act === "ban") db.reports = db.reports.map(function (r) {
            if (r.target_type === "user" && r.target_id === banId && r.status === "open") r.status = "resolved";
            return r;
          });
          ok({});
          return;
        }
        if (m === "GET" && p === "/admin/artworks") {
          var admA = needAuth(); if (!admA.is_admin) err(403, "Admin only.");
          var qA = (params.get("q") || "").toLowerCase();
          var listA = db.artworks.map(function (a) {
            var owner = db.users.find(function (u) { return u.id === a.user_id; }) || {};
            var openR = db.reports.filter(function (r) { return r.target_type === "artwork" && r.target_id === a.id && r.status === "open"; }).length;
            return { id: a.id, title: a.title, artist: { id: owner.id, name: owner.name, avatar: owner.avatar }, category: a.category, open_reports: openR, created_at: a.created_at };
          }).filter(function (a) { return !qA || a.title.toLowerCase().indexOf(qA) !== -1 || (a.artist.name || "").toLowerCase().indexOf(qA) !== -1; });
          ok(list(listA, parseInt(params.get("page") || "1", 10), 20));
          return;
        }
        if (m === "DELETE" && /^\/admin\/artworks\/\d+$/.test(p)) {
          var admD = needAuth(); if (!admD.is_admin) err(403, "Admin only.");
          var delAid = parseInt(p.split("/")[3], 10);
          db.artworks = db.artworks.filter(function (a) { return a.id !== delAid; });
          db.comments = db.comments.filter(function (c) { return c.artwork_id !== delAid; });
          db.likes = db.likes.filter(function (l) { return l.artwork_id !== delAid; });
          db.reports = db.reports.map(function (r) {
            if (r.target_type === "artwork" && r.target_id === delAid && r.status === "open") r.status = "resolved";
            return r;
          });
          ok({});
          return;
        }
        if (m === "GET" && p === "/admin/reports") {
          var admR = needAuth(); if (!admR.is_admin) err(403, "Admin only.");
          var statusR = params.get("status") || "open";
          var listR = db.reports.filter(function (r) { return statusR === "all" ? true : r.status === statusR; }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }).map(function (r) {
            var reporter = db.users.find(function (u) { return u.id === r.reporter_id; }) || {};
            var label = "";
            if (r.target_type === "artwork") { var t = db.artworks.find(function (a) { return a.id === r.target_id; }); label = t ? t.title : "(deleted)"; }
            else { var tu = db.users.find(function (u) { return u.id === r.target_id; }); label = tu ? tu.name : "(deleted)"; }
            return { id: r.id, reporter: { id: reporter.id, name: reporter.name }, target_type: r.target_type, target_id: r.target_id, target_label: label, reason: r.reason, status: r.status, created_at: r.created_at };
          });
          ok(list(listR, parseInt(params.get("page") || "1", 10), 20));
          return;
        }
        if (m === "POST" && /^\/admin\/reports\/\d+\/resolve$/.test(p)) {
          var admRes = needAuth(); if (!admRes.is_admin) err(403, "Admin only.");
          var rid = parseInt(p.split("/")[3], 10);
          var rr = db.reports.find(function (r) { return r.id === rid; });
          if (!rr) err(404, "Report not found.");
          rr.status = "resolved";
          ok({});
          return;
        }

        err(404, "Not found.");
      } catch (e) {
        throw e;
      }
    });
  };

  loadDb();
})(window.CS = window.CS || {});