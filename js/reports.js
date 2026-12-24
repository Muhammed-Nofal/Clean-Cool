/* ==========================================================================
   CLEAN & COOL – KARACHI
   js/reports.js — Submit Cleanliness Report & My Reports Dashboard
   Uses FileReader + Canvas compression to store optional images safely.
   ========================================================================== */

var selectedImageData = "";
var selectedImageName = "";

/* Compress uploaded image using Canvas so it fits comfortably in LocalStorage */
function compressImageFile(file, callback) {
  var reader = new FileReader();
  reader.onerror = function () {
    callback(new Error("Could not read the selected image file."));
  };
  reader.onload = function (event) {
    var img = new Image();
    img.onerror = function () {
      callback(new Error("Invalid image format."));
    };
    img.onload = function () {
      var maxWidth = 900;
      var maxHeight = 900;
      var width = img.width;
      var height = img.height;

      if (width > maxWidth || height > maxHeight) {
        var ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);

      try {
        var dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        callback(null, dataUrl);
      } catch (err) {
        callback(err);
      }
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

/* ---------- Report Submission Page (report.html) ---------- */
function initReportFormPage() {
  var form = document.getElementById("reportForm");
  if (!form) return;

  var user = requireUserAuth();
  if (!user) return;

  var reporterNameEl = document.getElementById("reporterNameDisplay");
  if (reporterNameEl) {
    reporterNameEl.textContent = user.fullName + " (" + user.email + ")";
  }

  var uploadBox = document.getElementById("uploadBox");
  var fileInput = document.getElementById("reportImage");
  var previewWrap = document.getElementById("imagePreviewWrap");
  var previewImg = document.getElementById("imagePreviewImg");
  var previewInfo = document.getElementById("imagePreviewInfo");
  var removeImgBtn = document.getElementById("removeImageBtn");
  var descInput = document.getElementById("reportDescription");
  var descCount = document.getElementById("descCharCount");

  if (descInput && descCount) {
    descInput.addEventListener("input", function () {
      descCount.textContent = descInput.value.length + " / 1000";
    });
  }

  function handleSelectedFile(file) {
    if (!file) return;
    if (!file.type || file.type.indexOf("image/") !== 0) {
      showToast("Invalid File", "Please select a JPG, PNG, or WebP image.", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("File Too Large", "Please choose an image smaller than 10 MB.", "error");
      return;
    }

    compressImageFile(file, function (err, dataUrl) {
      if (err) {
        showToast("Image Error", err.message, "error");
        return;
      }
      selectedImageData = dataUrl;
      selectedImageName = file.name;
      previewImg.src = dataUrl;
      var approxKb = Math.round((dataUrl.length * 0.75) / 1024);
      previewInfo.textContent = file.name + " (~" + approxKb + " KB compressed)";
      previewWrap.classList.add("visible");
    });
  }

  if (uploadBox && fileInput) {
    uploadBox.addEventListener("click", function () {
      fileInput.click();
    });
    uploadBox.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener("change", function () {
      if (this.files && this.files[0]) {
        handleSelectedFile(this.files[0]);
      }
    });
    uploadBox.addEventListener("dragover", function (e) {
      e.preventDefault();
      uploadBox.classList.add("dragover");
    });
    uploadBox.addEventListener("dragleave", function () {
      uploadBox.classList.remove("dragover");
    });
    uploadBox.addEventListener("drop", function (e) {
      e.preventDefault();
      uploadBox.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleSelectedFile(e.dataTransfer.files[0]);
      }
    });
  }

  if (removeImgBtn) {
    removeImgBtn.addEventListener("click", function () {
      selectedImageData = "";
      selectedImageName = "";
      fileInput.value = "";
      previewImg.src = "";
      previewWrap.classList.remove("visible");
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showFormAlert("reportAlert", "");

    var title = document.getElementById("reportTitle").value.trim();
    var category = document.getElementById("reportCategory").value;
    var location = document.getElementById("reportLocation").value.trim();
    var description = document.getElementById("reportDescription").value.trim();

    var valid = true;
    if (title.length < 5) {
      setFieldError("reportTitle", "reportTitleError", "Please enter a clear report title (at least 5 characters).");
      valid = false;
    } else {
      setFieldError("reportTitle", "reportTitleError", "");
    }

    if (!category) {
      setFieldError("reportCategory", "reportCategoryError", "Please select a problem category.");
      valid = false;
    } else {
      setFieldError("reportCategory", "reportCategoryError", "");
    }

    if (location.length < 4) {
      setFieldError("reportLocation", "reportLocationError", "Please specify the area / location in Karachi.");
      valid = false;
    } else {
      setFieldError("reportLocation", "reportLocationError", "");
    }

    if (description.length < 15) {
      setFieldError("reportDescription", "reportDescriptionError", "Please provide a detailed description (at least 15 characters).");
      valid = false;
    } else {
      setFieldError("reportDescription", "reportDescriptionError", "");
    }

    if (!valid) {
      showFormAlert("reportAlert", "Please complete all required fields properly.", "error");
      return;
    }

    var newReport = {
      id: generateReportId(),
      userId: user.id,
      title: title,
      category: category,
      location: location,
      description: description,
      imageData: selectedImageData || "",
      imageName: selectedImageName || "",
      status: "Pending",
      adminResponse: "",
      responseDate: "",
      createdAt: new Date().toISOString()
    };

    var reports = getReports();
    reports.unshift(newReport);
    var res = saveReports(reports);

    if (!res.ok) {
      /* If quota hit with image, inform user cleanly */
      showFormAlert(
        "reportAlert",
        "Browser storage is nearly full because of images. Try removing the photo or using a smaller image.",
        "error"
      );
      showToast("Storage Limit", "Please try submitting with a smaller image or without an image.", "warning");
      return;
    }

    window.location.href =
      "my-reports.html?toast=" +
      encodeURIComponent("Report " + newReport.id + " submitted with Pending status!") +
      "&toastType=success";
  });
}

/* ---------- My Reports Page (my-reports.html) ---------- */
function initMyReportsPage() {
  var listEl = document.getElementById("myReportsList");
  if (!listEl) return;

  var user = requireUserAuth();
  if (!user) return;

  var activeStatus = "All";
  var searchInput = document.getElementById("mySearchInput");
  var categorySelect = document.getElementById("myCategoryFilter");
  var filterPills = document.querySelectorAll("[data-status-filter]");

  function updateSummary() {
    var mine = getReportsByUserId(user.id);
    var stats = getReportStats(mine);
    document.getElementById("myStatTotal").textContent = stats.total;
    document.getElementById("myStatPending").textContent = stats.pending;
    document.getElementById("myStatAccepted").textContent = stats.accepted;
    document.getElementById("myStatRejected").textContent = stats.rejected;
  }

  function openUserDetailModal(report) {
    var body = document.getElementById("userDetailModalBody");
    var titleEl = document.getElementById("userDetailModalTitle");
    if (!body || !titleEl) return;

    titleEl.textContent = "Report " + report.id;

    var imgHtml = report.imageData
      ? '<img class="modal-report-img" src="' + report.imageData + '" alt="Submitted cleanliness photo">'
      : "";

    var responseBlockCls =
      report.status === "Accepted" ? "accepted" : report.status === "Rejected" ? "rejected" : "pending";

    var responseText = report.adminResponse
      ? escapeHtml(report.adminResponse)
      : report.status === "Pending"
      ? "Your report is waiting for administrator review."
      : "No additional message was provided.";

    body.innerHTML =
      imgHtml +
      '<div class="detail-grid">' +
      '<div class="detail-item"><label>Report ID</label><span>' +
      escapeHtml(report.id) +
      "</span></div>" +
      '<div class="detail-item"><label>Status</label><span>' +
      getStatusBadgeHtml(report.status) +
      "</span></div>" +
      '<div class="detail-item"><label>Category</label><span>' +
      escapeHtml(report.category) +
      "</span></div>" +
      '<div class="detail-item"><label>Location</label><span>' +
      escapeHtml(report.location) +
      "</span></div>" +
      '<div class="detail-item"><label>Submitted On</label><span>' +
      escapeHtml(formatDate(report.createdAt)) +
      "</span></div>" +
      '<div class="detail-item"><label>Last Admin Update</label><span>' +
      escapeHtml(report.responseDate ? formatDate(report.responseDate) : "Awaiting review") +
      "</span></div>" +
      "</div>" +
      '<h4 style="margin-bottom:6px;">' +
      escapeHtml(report.title) +
      "</h4>" +
      '<p style="color:var(--slate-600);margin-bottom:18px;white-space:pre-line;">' +
      escapeHtml(report.description) +
      "</p>" +
      '<div class="admin-response-box ' +
      responseBlockCls +
      '">' +
      '<div class="admin-response-head"><span>Administrator Response</span><span>' +
      escapeHtml(report.responseDate ? formatDate(report.responseDate) : "") +
      "</span></div>" +
      '<div style="white-space:pre-line;">' +
      responseText +
      "</div>" +
      "</div>";

    openModal("userDetailModal");
  }

  function renderReports() {
    var allMine = getReportsByUserId(user.id);
    var query = (searchInput ? searchInput.value : "").trim().toLowerCase();
    var categoryVal = categorySelect ? categorySelect.value : "All";

    var filtered = [];
    for (var i = 0; i < allMine.length; i++) {
      var r = allMine[i];
      if (activeStatus !== "All" && r.status !== activeStatus) continue;
      if (categoryVal !== "All" && r.category !== categoryVal) continue;
      if (query) {
        var haystack = (
          r.id +
          " " +
          r.title +
          " " +
          r.category +
          " " +
          r.location +
          " " +
          r.description
        ).toLowerCase();
        if (haystack.indexOf(query) === -1) continue;
      }
      filtered.push(r);
    }

    updateSummary();

    if (allMine.length === 0) {
      listEl.innerHTML =
        '<div class="empty-state" style="grid-column:1 / -1;">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>' +
        "<h3>No Reports Submitted Yet</h3>" +
        "<p>Help keep Karachi clean and cool by submitting your first garbage or cleanliness complaint.</p>" +
        '<a href="report.html" class="btn btn-primary">Report a Problem</a>' +
        "</div>";
      return;
    }

    if (filtered.length === 0) {
      listEl.innerHTML =
        '<div class="empty-state" style="grid-column:1 / -1;">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
        "<h3>No Matching Reports</h3>" +
        "<p>No reports matched your current search or filter. Try resetting your filters.</p>" +
        "</div>";
      return;
    }

    var html = "";
    for (var j = 0; j < filtered.length; j++) {
      var rep = filtered[j];
      var respCls =
        rep.status === "Accepted" ? "accepted" : rep.status === "Rejected" ? "rejected" : "pending";
      var respMsg = rep.adminResponse
        ? escapeHtml(rep.adminResponse)
        : "Waiting for administrator review.";

      var mediaHtml = rep.imageData
        ? '<img src="' + rep.imageData + '" alt="' + escapeHtml(rep.title) + '">'
        : '<div class="report-card-placeholder">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
          "<span>No Photo Attached</span>" +
          "</div>";

      html +=
        '<article class="report-card">' +
        '<div class="report-card-media">' +
        mediaHtml +
        '<span class="report-card-id-pos">' +
        escapeHtml(rep.id) +
        "</span>" +
        '<div class="report-card-badge-pos">' +
        getStatusBadgeHtml(rep.status) +
        "</div>" +
        "</div>" +
        '<div class="report-card-body">' +
        '<div><span class="badge-category">' +
        escapeHtml(rep.category) +
        "</span></div>" +
        '<h3 class="report-card-title">' +
        escapeHtml(rep.title) +
        "</h3>" +
        '<div class="report-meta">' +
        '<span class="report-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' +
        escapeHtml(rep.location) +
        "</span>" +
        '<span class="report-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>' +
        escapeHtml(formatDate(rep.createdAt)) +
        "</span>" +
        "</div>" +
        '<p class="report-desc">' +
        escapeHtml(rep.description) +
        "</p>" +
        '<div class="admin-response-box ' +
        respCls +
        '">' +
        '<div class="admin-response-head"><span>Admin Response</span><span>' +
        escapeHtml(rep.responseDate ? formatShortDate(rep.responseDate) : "Pending review") +
        "</span></div>" +
        "<div>" +
        respMsg +
        "</div>" +
        "</div>" +
        "</div>" +
        '<div class="report-card-footer">' +
        '<button type="button" class="btn btn-outline btn-sm" data-view-report="' +
        escapeHtml(rep.id) +
        '">View Full Details</button>' +
        (rep.status === "Pending"
          ? '<button type="button" class="btn btn-danger-outline btn-sm" data-delete-report="' +
            escapeHtml(rep.id) +
            '">Withdraw</button>'
          : '<span style="font-size:0.78rem;color:var(--slate-500);font-weight:600;">Reviewed by Admin</span>') +
        "</div>" +
        "</article>";
    }

    listEl.innerHTML = html;

    var viewBtns = listEl.querySelectorAll("[data-view-report]");
    for (var v = 0; v < viewBtns.length; v++) {
      viewBtns[v].addEventListener("click", function () {
        var id = this.getAttribute("data-view-report");
        var repObj = findReportById(id);
        if (repObj && repObj.userId === user.id) {
          openUserDetailModal(repObj);
        }
      });
    }

    var delBtns = listEl.querySelectorAll("[data-delete-report]");
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener("click", function () {
        var id = this.getAttribute("data-delete-report");
        if (confirm("Are you sure you want to withdraw pending report " + id + "?")) {
          var res = deleteReportById(id, user.id);
          if (res.ok) {
            showToast("Report Withdrawn", "Report " + id + " was removed.", "info");
            renderReports();
          }
        }
      });
    }
  }

  for (var p = 0; p < filterPills.length; p++) {
    filterPills[p].addEventListener("click", function () {
      for (var k = 0; k < filterPills.length; k++) {
        filterPills[k].classList.remove("active");
      }
      this.classList.add("active");
      activeStatus = this.getAttribute("data-status-filter");
      renderReports();
    });
  }

  if (searchInput) searchInput.addEventListener("input", renderReports);
  if (categorySelect) categorySelect.addEventListener("change", renderReports);

  /* Live sync across browser tabs when Admin updates a report! */
  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEYS.REPORTS) {
      renderReports();
      showToast("Status Updated", "Your report list refreshed with the latest admin update.", "info");
    }
  });

  renderReports();
}

document.addEventListener("DOMContentLoaded", function () {
  initReportFormPage();
  initMyReportsPage();
});
