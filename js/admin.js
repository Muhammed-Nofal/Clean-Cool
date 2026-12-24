/* ==========================================================================
   CLEAN & COOL – KARACHI
   js/admin.js — Admin Dashboard, Reports Management & Users View
   Reads and updates the EXACT SAME LocalStorage reports submitted by users.
   ========================================================================== */

var CATEGORIES = [
  "Garbage Dump",
  "Overflowing Dustbin",
  "Dirty Street",
  "Blocked Drain",
  "Water Pollution",
  "Other"
];

var RESPONSE_TEMPLATES = {
  Accepted:
    "Your cleanliness complaint has been reviewed and accepted. Thank you for reporting this issue. Our team has logged it for cleanup action.",
  Rejected:
    "Your report could not be accepted because the submitted information is insufficient. Please submit a new report with clearer location details.",
  Pending:
    "Your report is currently under review by the Clean & Cool Karachi team. We will update you shortly."
};

/* Shared Admin Shell Setup (sidebar toggle, logout, live counts) */
function initAdminShell() {
  var session = requireAdminAuth();
  if (!session) return null;

  var adminNameEl = document.getElementById("adminUserName");
  if (adminNameEl) adminNameEl.textContent = session.fullName;

  var logoutBtn = document.getElementById("adminLogoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", handleAdminLogout);

  var menuBtn = document.getElementById("adminMenuBtn");
  var sidebar = document.getElementById("adminSidebar");
  var backdrop = document.getElementById("sidebarBackdrop");
  if (menuBtn && sidebar && backdrop) {
    menuBtn.addEventListener("click", function () {
      sidebar.classList.toggle("open");
      backdrop.classList.toggle("open");
    });
    backdrop.addEventListener("click", function () {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
    });
  }

  refreshSidebarCounts();
  return session;
}

function refreshSidebarCounts() {
  var stats = getReportStats();
  var usersCount = getUsers().length;

  var map = {
    sideCountAll: stats.total,
    sideCountPending: stats.pending,
    sideCountAccepted: stats.accepted,
    sideCountRejected: stats.rejected,
    sideCountUsers: usersCount
  };
  for (var id in map) {
    var el = document.getElementById(id);
    if (el) el.textContent = map[id];
  }
}

/* ---------- Admin Dashboard (admin-dashboard.html) ---------- */
function initAdminDashboard() {
  var marker = document.getElementById("adminDashboardRoot");
  if (!marker) return;

  var session = initAdminShell();
  if (!session) return;

  function renderDashboard() {
    var reports = getReports();
    var users = getUsers();
    var stats = getReportStats(reports);

    document.getElementById("dashTotal").textContent = stats.total;
    document.getElementById("dashPending").textContent = stats.pending;
    document.getElementById("dashAccepted").textContent = stats.accepted;
    document.getElementById("dashRejected").textContent = stats.rejected;
    document.getElementById("dashUsers").textContent = users.length;

    refreshSidebarCounts();

    /* Status Vertical Bar Chart */
    var maxStatus = Math.max(stats.pending, stats.accepted, stats.rejected, 1);
    var pendPct = Math.round((stats.pending / maxStatus) * 100);
    var accPct = Math.round((stats.accepted / maxStatus) * 100);
    var rejPct = Math.round((stats.rejected / maxStatus) * 100);

    document.getElementById("barValPending").textContent = stats.pending;
    document.getElementById("barValAccepted").textContent = stats.accepted;
    document.getElementById("barValRejected").textContent = stats.rejected;

    document.getElementById("barFillPending").style.height = (stats.pending ? Math.max(pendPct, 10) : 2) + "%";
    document.getElementById("barFillAccepted").style.height = (stats.accepted ? Math.max(accPct, 10) : 2) + "%";
    document.getElementById("barFillRejected").style.height = (stats.rejected ? Math.max(rejPct, 10) : 2) + "%";

    /* Category Horizontal Bar Chart */
    var catCounts = {};
    for (var c = 0; c < CATEGORIES.length; c++) {
      catCounts[CATEGORIES[c]] = 0;
    }
    for (var r = 0; r < reports.length; r++) {
      var cat = reports[r].category || "Other";
      catCounts[cat] = (catCounts[cat] || 0) + 1;
    }

    var catMax = 1;
    for (var k in catCounts) {
      if (catCounts[k] > catMax) catMax = catCounts[k];
    }

    var catContainer = document.getElementById("categoryChart");
    var catHtml = "";
    for (var i = 0; i < CATEGORIES.length; i++) {
      var label = CATEGORIES[i];
      var count = catCounts[label] || 0;
      var widthPct = stats.total > 0 ? Math.round((count / catMax) * 100) : 0;
      catHtml +=
        '<div class="h-bar-item">' +
        '<div class="h-bar-meta"><span>' +
        escapeHtml(label) +
        "</span><span>" +
        count +
        "</span></div>" +
        '<div class="h-bar-track"><div class="h-bar-fill" style="width:' +
        widthPct +
        '%"></div></div>' +
        "</div>";
    }
    catContainer.innerHTML = catHtml;

    /* Recent Submitted Reports Table */
    var tbody = document.getElementById("recentReportsBody");
    var recent = reports.slice(0, 6);
    if (recent.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="table-empty">No cleanliness complaints have been submitted yet. When residents submit reports, they will appear here live.</td></tr>';
      return;
    }

    var rowsHtml = "";
    for (var m = 0; m < recent.length; m++) {
      var rep = recent[m];
      var reporter = findUserById(rep.userId);
      rowsHtml +=
        "<tr>" +
        '<td><span class="id-chip">' +
        escapeHtml(rep.id) +
        "</span></td>" +
        "<td>" +
        escapeHtml(reporter ? reporter.fullName : "Unknown User") +
        "</td>" +
        "<td>" +
        escapeHtml(rep.category) +
        "</td>" +
        "<td>" +
        escapeHtml(rep.location) +
        "</td>" +
        "<td>" +
        escapeHtml(formatShortDate(rep.createdAt)) +
        "</td>" +
        "<td>" +
        getStatusBadgeHtml(rep.status) +
        "</td>" +
        "</tr>";
    }
    tbody.innerHTML = rowsHtml;
  }

  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEYS.REPORTS || e.key === STORAGE_KEYS.USERS) {
      renderDashboard();
    }
  });

  renderDashboard();
}

/* ---------- Admin Reports & Users Management (admin-reports.html) ---------- */
function initAdminReportsPage() {
  var marker = document.getElementById("adminReportsRoot");
  if (!marker) return;

  var session = initAdminShell();
  if (!session) return;

  var params = new URLSearchParams(window.location.search);
  var viewMode = params.get("view") === "users" ? "users" : "reports";
  var statusFilter = params.get("status") || "All";

  var reportsSection = document.getElementById("reportsManagementSection");
  var usersSection = document.getElementById("usersManagementSection");
  var pageTitle = document.getElementById("adminPageTitle");

  /* Highlight active sidebar link based on query string */
  var sidebarLinks = document.querySelectorAll(".sidebar-link[data-side-key]");
  for (var s = 0; s < sidebarLinks.length; s++) {
    sidebarLinks[s].classList.remove("active");
    var key = sidebarLinks[s].getAttribute("data-side-key");
    if (viewMode === "users" && key === "users") {
      sidebarLinks[s].classList.add("active");
    } else if (viewMode === "reports" && key === statusFilter) {
      sidebarLinks[s].classList.add("active");
    }
  }

  /* Users View */
  if (viewMode === "users") {
    reportsSection.style.display = "none";
    usersSection.style.display = "block";
    if (pageTitle) pageTitle.textContent = "Registered Users";

    function renderUsersTable() {
      var users = getUsers();
      var tbody = document.getElementById("usersTableBody");
      var search = (document.getElementById("adminUserSearch").value || "").trim().toLowerCase();

      var filtered = [];
      for (var i = 0; i < users.length; i++) {
        var u = users[i];
        if (search) {
          var text = (u.id + " " + u.fullName + " " + u.email + " " + u.phone).toLowerCase();
          if (text.indexOf(search) === -1) continue;
        }
        filtered.push(u);
      }

      if (filtered.length === 0) {
        tbody.innerHTML =
          '<tr><td colspan="6" class="table-empty">' +
          (users.length === 0 ? "No residents have registered yet." : "No users matched your search.") +
          "</td></tr>";
        return;
      }

      var html = "";
      for (var j = 0; j < filtered.length; j++) {
        var usr = filtered[j];
        var userReports = getReportsByUserId(usr.id);
        var uStats = getReportStats(userReports);
        html +=
          "<tr>" +
          '<td><span class="id-chip">' +
          escapeHtml(usr.id) +
          "</span></td>" +
          "<td><strong>" +
          escapeHtml(usr.fullName) +
          "</strong></td>" +
          "<td>" +
          escapeHtml(usr.email) +
          "</td>" +
          "<td>" +
          escapeHtml(usr.phone) +
          "</td>" +
          "<td>" +
          escapeHtml(formatShortDate(usr.createdAt)) +
          "</td>" +
          "<td><strong>" +
          uStats.total +
          '</strong> <span style="font-size:0.78rem;color:var(--slate-500);">(' +
          uStats.accepted +
          " accepted, " +
          uStats.pending +
          " pending)</span></td>" +
          "</tr>";
      }
      tbody.innerHTML = html;
      refreshSidebarCounts();
    }

    document.getElementById("adminUserSearch").addEventListener("input", renderUsersTable);
    renderUsersTable();
    return;
  }

  /* Reports View */
  reportsSection.style.display = "block";
  usersSection.style.display = "none";

  var titleMap = {
    All: "All Reports",
    Pending: "Pending Reports",
    Accepted: "Accepted Reports",
    Rejected: "Rejected Reports"
  };
  if (pageTitle) pageTitle.textContent = titleMap[statusFilter] || "All Reports";

  var searchInput = document.getElementById("adminReportSearch");
  var categorySelect = document.getElementById("adminCategoryFilter");
  var filterPills = document.querySelectorAll("[data-admin-status]");

  var activeReportId = null;
  var selectedModalStatus = "Pending";

  function updateStatusButtons() {
    var btnPending = document.getElementById("btnStatusPending");
    var btnAccepted = document.getElementById("btnStatusAccepted");
    var btnRejected = document.getElementById("btnStatusRejected");

    btnPending.className = "status-btn" + (selectedModalStatus === "Pending" ? " selected-pending" : "");
    btnAccepted.className = "status-btn" + (selectedModalStatus === "Accepted" ? " selected-accepted" : "");
    btnRejected.className = "status-btn" + (selectedModalStatus === "Rejected" ? " selected-rejected" : "");
  }

  function openManageModal(reportId) {
    var report = findReportById(reportId);
    if (!report) {
      showToast("Not Found", "Could not locate this report in LocalStorage.", "error");
      return;
    }

    var reporter = findUserById(report.userId);
    activeReportId = report.id;
    selectedModalStatus = report.status || "Pending";

    document.getElementById("adminModalTitle").textContent = "Review Report " + report.id;

    var imgWrap = document.getElementById("adminModalImageWrap");
    if (report.imageData) {
      imgWrap.innerHTML =
        '<img class="modal-report-img" src="' + report.imageData + '" alt="Submitted report evidence">';
      imgWrap.style.display = "block";
    } else {
      imgWrap.innerHTML = "";
      imgWrap.style.display = "none";
    }

    document.getElementById("adminModalInfoGrid").innerHTML =
      '<div class="detail-item"><label>Report ID</label><span>' +
      escapeHtml(report.id) +
      "</span></div>" +
      '<div class="detail-item"><label>Current Status</label><span>' +
      getStatusBadgeHtml(report.status) +
      "</span></div>" +
      '<div class="detail-item"><label>Submitted By</label><span>' +
      escapeHtml(reporter ? reporter.fullName : "Unknown User") +
      "</span></div>" +
      '<div class="detail-item"><label>User Email / Phone</label><span>' +
      escapeHtml(reporter ? reporter.email + " • " + reporter.phone : "N/A") +
      "</span></div>" +
      '<div class="detail-item"><label>Category</label><span>' +
      escapeHtml(report.category) +
      "</span></div>" +
      '<div class="detail-item"><label>Area / Location</label><span>' +
      escapeHtml(report.location) +
      "</span></div>" +
      '<div class="detail-item"><label>Submission Date</label><span>' +
      escapeHtml(formatDate(report.createdAt)) +
      "</span></div>" +
      '<div class="detail-item"><label>Last Updated</label><span>' +
      escapeHtml(report.responseDate ? formatDate(report.responseDate) : "Not reviewed yet") +
      "</span></div>";

    document.getElementById("adminModalReportTitle").textContent = report.title;
    document.getElementById("adminModalReportDesc").textContent = report.description;
    document.getElementById("adminResponseInput").value = report.adminResponse || "";

    updateStatusButtons();
    openModal("adminDetailModal");
  }

  document.getElementById("btnStatusPending").addEventListener("click", function () {
    selectedModalStatus = "Pending";
    updateStatusButtons();
  });
  document.getElementById("btnStatusAccepted").addEventListener("click", function () {
    selectedModalStatus = "Accepted";
    updateStatusButtons();
  });
  document.getElementById("btnStatusRejected").addEventListener("click", function () {
    selectedModalStatus = "Rejected";
    updateStatusButtons();
  });

  var templateChips = document.querySelectorAll("[data-template]");
  for (var t = 0; t < templateChips.length; t++) {
    templateChips[t].addEventListener("click", function () {
      var kind = this.getAttribute("data-template");
      selectedModalStatus = kind;
      updateStatusButtons();
      document.getElementById("adminResponseInput").value = RESPONSE_TEMPLATES[kind] || "";
    });
  }

  document.getElementById("adminSaveReportBtn").addEventListener("click", function () {
    if (!activeReportId) return;
    var responseText = document.getElementById("adminResponseInput").value.trim();

    if (!responseText) {
      responseText = RESPONSE_TEMPLATES[selectedModalStatus] || "";
    }

    var result = updateReportRecord(activeReportId, selectedModalStatus, responseText);
    if (!result.ok) {
      showToast("Save Failed", result.error, "error");
      return;
    }

    closeModal("adminDetailModal");
    renderReportsTable();
    refreshSidebarCounts();
    showToast(
      "Report Updated",
      "Report " + activeReportId + " set to " + selectedModalStatus + ". Synced to user account.",
      "success"
    );
  });

  function syncFilterPills() {
    for (var i = 0; i < filterPills.length; i++) {
      var st = filterPills[i].getAttribute("data-admin-status");
      if (st === statusFilter) filterPills[i].classList.add("active");
      else filterPills[i].classList.remove("active");
    }
  }

  function renderReportsTable() {
    var reports = getReports();
    var query = (searchInput.value || "").trim().toLowerCase();
    var catVal = categorySelect.value;

    var filtered = [];
    for (var i = 0; i < reports.length; i++) {
      var r = reports[i];
      if (statusFilter !== "All" && r.status !== statusFilter) continue;
      if (catVal !== "All" && r.category !== catVal) continue;
      var reporter = findUserById(r.userId);
      var reporterName = reporter ? reporter.fullName : "Unknown User";
      if (query) {
        var hay = (r.id + " " + reporterName + " " + r.title + " " + r.category + " " + r.location).toLowerCase();
        if (hay.indexOf(query) === -1) continue;
      }
      filtered.push({ report: r, userName: reporterName });
    }

    var tbody = document.getElementById("adminReportsBody");
    if (filtered.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="table-empty">' +
        (reports.length === 0
          ? "No reports have been submitted by users yet."
          : "No reports match the current filter criteria.") +
        "</td></tr>";
      refreshSidebarCounts();
      return;
    }

    var html = "";
    for (var j = 0; j < filtered.length; j++) {
      var item = filtered[j];
      var rep = item.report;
      html +=
        "<tr>" +
        '<td><span class="id-chip">' +
        escapeHtml(rep.id) +
        "</span></td>" +
        "<td><strong>" +
        escapeHtml(item.userName) +
        "</strong></td>" +
        "<td>" +
        escapeHtml(rep.category) +
        "</td>" +
        "<td>" +
        escapeHtml(rep.location) +
        "</td>" +
        "<td>" +
        escapeHtml(formatShortDate(rep.createdAt)) +
        "</td>" +
        "<td>" +
        getStatusBadgeHtml(rep.status) +
        "</td>" +
        '<td><button type="button" class="btn btn-navy btn-sm" data-manage-id="' +
        escapeHtml(rep.id) +
        '">View Details</button></td>' +
        "</tr>";
    }
    tbody.innerHTML = html;

    var manageBtns = tbody.querySelectorAll("[data-manage-id]");
    for (var m = 0; m < manageBtns.length; m++) {
      manageBtns[m].addEventListener("click", function () {
        openManageModal(this.getAttribute("data-manage-id"));
      });
    }

    refreshSidebarCounts();
  }

  for (var p = 0; p < filterPills.length; p++) {
    filterPills[p].addEventListener("click", function () {
      statusFilter = this.getAttribute("data-admin-status");
      if (pageTitle) pageTitle.textContent = titleMap[statusFilter] || "All Reports";
      syncFilterPills();
      renderReportsTable();
    });
  }

  searchInput.addEventListener("input", renderReportsTable);
  categorySelect.addEventListener("change", renderReportsTable);

  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEYS.REPORTS || e.key === STORAGE_KEYS.USERS) {
      renderReportsTable();
    }
  });

  syncFilterPills();
  renderReportsTable();
}

document.addEventListener("DOMContentLoaded", function () {
  initAdminDashboard();
  initAdminReportsPage();
});
