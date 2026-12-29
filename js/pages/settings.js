(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var DEFAULT_AVATAR = "assets/decorative/placeholder-avatar-default.svg";
  var MAX_BYTES = 5 * 1024 * 1024;
  var AVATAR_PX = 256;
  var avatarValue = DEFAULT_AVATAR;

  function setAvatar(url) {
    avatarValue = url;
    U.qs("#avatarPreview").src = U.imageUrl(url);
    U.qs("#avatarRemove").hidden = (url === DEFAULT_AVATAR);
  }

  // Crop to a centred square and shrink, so the saved picture is small and sharp at any size.
  function cropToSquare(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight);
        var sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
        var canvas = document.createElement("canvas");
        canvas.width = AVATAR_PX; canvas.height = AVATAR_PX;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, AVATAR_PX, AVATAR_PX);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_PX, AVATAR_PX);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("That file could not be read as a picture.")); };
      img.src = url;
    });
  }

  function onAvatarChosen(e) {
    var input = e.target;
    var file = input.files && input.files[0];
    UI.fieldErrorFor("avatarFile", "");
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      UI.fieldErrorFor("avatarFile", "Choose a JPG, PNG or WebP picture.");
      input.value = ""; return;
    }
    if (file.size > MAX_BYTES) {
      UI.fieldErrorFor("avatarFile", "That picture is over 5 MB. Choose a smaller one.");
      input.value = ""; return;
    }
    cropToSquare(file).then(function (dataUrl) {
      setAvatar(dataUrl);
      UI.toast("Photo ready. Select Save profile to keep it.", "success");
    }).catch(function (err) {
      UI.fieldErrorFor("avatarFile", err.message);
    }).then(function () { input.value = ""; });
  }

  function fillForm(user) {
    U.qs("#settingsName").value = user.name || "";
    U.qs("#settingsBio").value = user.bio || "";
    setAvatar(user.avatar || DEFAULT_AVATAR);
    U.qs("#bioCount").textContent = (user.bio || "").length + " of 300 characters";
    U.qs("#settingsWho").textContent = user.email ? "Signed in as " + user.email : "";
  }

  function saveProfile(e) {
    e.preventDefault();
    if (!CS.Auth.requireAuth()) return;
    var me = CS.Auth.currentUser();
    var name = U.qs("#settingsName").value.trim();
    if (name.length < 2) { UI.fieldErrorFor("settingsName", "Name is too short."); return; }
    UI.fieldErrorFor("settingsName", "");
    var payload = {
      name: name,
      bio: U.qs("#settingsBio").value.trim(),
      avatar: avatarValue
    };
    var btn = U.qs("#settingsForm button[type=submit]");
    btn.disabled = true;
    API.users.update(me.id, payload).then(function (updated) {
      CS.Store.setUser(updated);
      UI.toast("Profile saved.", "success");
    }).catch(function (err) {
      UI.formError("settingsError", err.message || "Could not save.");
    }).then(function () { btn.disabled = false; });
  }

  function savePassword(e) {
    e.preventDefault();
    if (!CS.Auth.requireAuth()) return;
    var me = CS.Auth.currentUser();
    var current = U.qs("#currentPassword").value;
    var next = U.qs("#newPassword").value;
    if (!current) { UI.fieldErrorFor("currentPassword", "Enter your current password."); return; }
    if (!U.validatePassword(next)) { UI.fieldErrorFor("newPassword", "8+ chars, one capital, one number."); return; }
    UI.clearFormErrors(U.qs("#passwordForm"));
    var btn = U.qs("#passwordForm button[type=submit]");
    btn.disabled = true;
    API.users.updatePassword(me.id, { current_password: current, new_password: next }).then(function () {
      U.qs("#passwordForm").reset();
      UI.toast("Password updated.", "success");
    }).catch(function (err) {
      UI.formError("settingsError", err.message || "Could not update password.");
    }).then(function () { btn.disabled = false; });
  }

  function deleteAccount(e) {
    e.preventDefault();
    if (!CS.Auth.requireAuth()) return;
    var confirm = U.qs("#deleteConfirm").value;
    if (confirm !== "DELETE") { UI.fieldErrorFor("deleteConfirm", "Type DELETE to confirm."); return; }
    UI.fieldErrorFor("deleteConfirm", "");
    var me = CS.Auth.currentUser();
    var btn = U.qs("#deleteForm button[type=submit]");
    btn.disabled = true;
    API.users.remove(me.id).then(function () {
      CS.Store.clearSession();
      UI.toast("Account deleted.", "success");
      setTimeout(function () { window.location.href = "index.html"; }, 600);
    }).catch(function (err) {
      UI.formError("settingsError", err.message || "Could not delete account.");
    }).then(function () { btn.disabled = false; });
  }

  function init() {
    if (!CS.Auth.requireAuth()) return;
    var me = CS.Auth.currentUser();
    if (me) fillForm(me);
    U.qs("#settingsForm").addEventListener("submit", saveProfile);
    var bio = U.qs("#settingsBio");
    bio.addEventListener("input", function () { U.qs("#bioCount").textContent = bio.value.length + " of 300 characters"; });
    U.qs("#avatarFile").addEventListener("change", onAvatarChosen);
    U.qs("#avatarRemove").addEventListener("click", function () {
      UI.fieldErrorFor("avatarFile", "");
      setAvatar(DEFAULT_AVATAR);
    });
    // The label is the visible button, so make Enter and Space open the file picker too.
    U.qs("#avatarFileLabel").addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); U.qs("#avatarFile").click(); }
    });
    U.qs("#passwordForm").addEventListener("submit", savePassword);
    U.qs("#deleteForm").addEventListener("submit", deleteAccount);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});