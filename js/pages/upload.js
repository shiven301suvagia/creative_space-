(function (CS) {
  "use strict";

  var U = CS.Utils;
  var UI = CS.UI;
  var API = CS.API;

  var MAX_BYTES = 25 * 1024 * 1024;

  var TYPES = ["image/jpeg", "image/png", "image/webp"];

  function sizeText(bytes) {
    return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  /* Shows the chosen image in the frame and says what was chosen, or goes back to the empty frame. */
  function setPreview(file) {
    var img = U.qs("#preview");
    var zone = U.qs("#dropZone");
    var meta = U.qs("#fileMeta");
    if (img.src && img.src.indexOf("blob:") === 0) URL.revokeObjectURL(img.src);
    if (!file) {
      img.hidden = true; img.removeAttribute("src");
      zone.classList.remove("has-image");
      meta.textContent = "No image chosen yet.";
      return;
    }
    img.src = URL.createObjectURL(file);
    img.hidden = false;
    zone.classList.add("has-image");
    meta.textContent = file.name + ", " + sizeText(file.size) + ". Choose again to replace it.";
  }

  /* Check a picked or dropped file straight away, so a wrong file is explained before the rest of the form is filled in. */
  function acceptFile(file) {
    var input = U.qs("#imageInput");
    UI.fieldErrorFor("imageInput", "");
    if (!file) { setPreview(null); return false; }
    if (TYPES.indexOf(file.type) === -1) {
      UI.fieldErrorFor("imageInput", "Use a JPG, PNG or WebP image.");
      input.value = ""; setPreview(null); return false;
    }
    if (file.size > MAX_BYTES) {
      UI.fieldErrorFor("imageInput", "That image is over 25 MB. Choose a smaller one.");
      input.value = ""; setPreview(null); return false;
    }
    setPreview(file);
    return true;
  }

  function validate(file, title, category, rights) {
    UI.clearFormErrors(U.qs("#uploadForm"));
    var ok = true;
    if (!file) { UI.fieldErrorFor("imageInput", "Choose an image."); ok = false; }
    else if (file.size > MAX_BYTES) { UI.fieldErrorFor("imageInput", "That image is over 25 MB. Choose a smaller one."); ok = false; }
    else if (TYPES.indexOf(file.type) === -1) { UI.fieldErrorFor("imageInput", "Use a JPG, PNG or WebP image."); ok = false; }
    if (!title.trim()) { UI.fieldErrorFor("uploadTitleInput", "Add a title."); ok = false; }
    if (!category) { UI.fieldErrorFor("uploadCategory", "Choose a category."); ok = false; }
    if (!rights) { UI.fieldErrorFor("rightsInput", "Please confirm you have the right to share this work."); ok = false; }
    return ok;
  }

  function submit(e) {
    e.preventDefault();
    var fileInput = U.qs("#imageInput");
    var file = fileInput.files && fileInput.files[0];
    var title = U.qs("#uploadTitleInput").value;
    var description = U.qs("#uploadDescription").value;
    var category = U.qs("#uploadCategory").value;
    var rights = U.qs("#rightsInput").checked;
    if (!validate(file, title, category, rights)) return;

    var fd = new FormData();
    fd.append("image", file);
    fd.append("title", title.trim());
    fd.append("description", description.trim());
    fd.append("category", category);
    fd.append("rights", "true");

    var btn = U.qs("#uploadSubmit");
    var prog = U.qs("#uploadProgress");
    btn.disabled = true;
    btn.textContent = "Uploading…";
    if (prog) { prog.hidden = false; prog.value = 0; }

    API.artworks.upload(fd, function (p) { if (prog) prog.value = p; }).then(function (aw) {
      UI.toast("Artwork uploaded.", "success");
      CS.Engage.firstUpload();
      setTimeout(function () { window.location.href = "artwork.html?id=" + aw.id; }, 400);
    }).catch(function (err) {
      UI.formError("uploadError", err.message || "Upload failed.");
    }).then(function () {
      btn.disabled = false;
      btn.textContent = "Upload artwork";
      if (prog) prog.hidden = true;
    });
  }

  function init() {
    if (!CS.Auth.requireAuth()) return;
    var dropZone = U.qs("#dropZone");
    var fileInput = U.qs("#imageInput");
    fileInput.addEventListener("change", function () {
      acceptFile(fileInput.files && fileInput.files[0]);
    });
    var desc = U.qs("#uploadDescription");
    desc.addEventListener("input", function () { U.qs("#descCount").textContent = desc.value.length + " of 1000 characters"; });
    ["dragenter", "dragover"].forEach(function (ev) {
      dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      dropZone.addEventListener(ev, function (e) { e.preventDefault(); dropZone.classList.remove("is-over"); });
    });
    dropZone.addEventListener("drop", function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) { fileInput.files = files; acceptFile(files[0]); }
    });
    ["dragover", "drop"].forEach(function (ev) { window.addEventListener(ev, function (e) { if (!dropZone.contains(e.target)) e.preventDefault(); }); });
    U.qs("#uploadForm").addEventListener("submit", submit);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window.CS = window.CS || {});