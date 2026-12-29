(function (CS) {
  "use strict";

  CS.Admin = CS.Admin || {};

  CS.Admin.Data = {
    analytics: function () {
      return CS.API.admin.analytics();
    },
    users: function (opts) {
      opts = opts || {};
      return CS.API.admin.users({ q: opts.q || "", status: opts.status || "all", page: opts.page || 1 });
    },
    artworks: function (opts) {
      opts = opts || {};
      return CS.API.admin.artworks({ q: opts.q || "", page: opts.page || 1 });
    },
    reports: function (opts) {
      opts = opts || {};
      return CS.API.admin.reports({ status: opts.status || "open", page: opts.page || 1 });
    },
    banUser: function (id) { return CS.API.admin.ban(id); },
    unbanUser: function (id) { return CS.API.admin.unban(id); },
    deleteArtwork: function (id) { return CS.API.admin.deleteArtwork(id); },
    resolveReport: function (id) { return CS.API.admin.resolveReport(id); }
  };
})(window.CS = window.CS || {});