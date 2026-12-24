/* ==========================================================================
   CLEAN & COOL – KARACHI
   js/main.js — Shared UI Helpers, Navigation, Toasts, Modals & Home Stats
   ========================================================================== */

/* Safely escape HTML to prevent XSS when injecting user text */
function escapeHtml(str) {
  return String(str === null || str === undefined ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* Format ISO date into a readable string */
function formatDate(isoString) {
  if (!isoString) return "—";
  var date = new Date(isoString);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatShortDate(isoString) {
  if (!isoString) return "—";
  var date = new Date(isoString);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

/* User initials helper */
function getInitials(name) {
  var parts = String(name || "U").trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

/* Status badge HTML */
function getStatusBadgeHtml(status) {
  var safe = status || "Pending";
  var cls = "badge-pending";
  if (safe === "Accepted") cls = "badge-accepted";
  else if (safe === "Rejected") cls = "badge-rejected";
  return '<span class="badge ' + cls + '">' + escapeHtml(safe) + "</span>";
}

/* ---------- Toast Notifications ---------- */
function ensureToastContainer() {
  var existing = document.getElementById("toastContainer");
  if (existing) return existing;
  var div = document.createElement("div");
  div.id = "toastContainer";
  div.className = "toast-container";
  div.setAttribute("aria-live", "polite");
  document.body.appendChild(div);
  return div;
}

function showToast(title, message, type) {
  var container = ensureToastContainer();
  var kind = type || "success";
  var iconPath =
    kind === "error"
      ? '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'
      : kind === "warning"
      ? '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
      : kind === "info"
      ? '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
      : '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>';

  var iconColor =
    kind === "error" ? "#f87171" : kind === "warning" ? "#fbbf24" : kind === "info" ? "#38bdf8" : "#4ade80";

  var toast = document.createElement("div");
  toast.className = "toast " + kind;
  toast.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="' +
    iconColor +
    '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    iconPath +
    "</svg>" +
    '<div class="toast-body">' +
    '<div class="toast-title">' +
    escapeHtml(title) +
    "</div>" +
    (message ? '<div class="toast-msg">' + escapeHtml(message) + "</div>" : "") +
    "</div>" +
    '<button class="toast-close" type="button" aria-label="Close">&times;</button>';

  container.appendChild(toast);

  var closeBtn = toast.querySelector(".toast-close");
  var removeToast = function () {
    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  };
  closeBtn.addEventListener("click", removeToast);
  setTimeout(removeToast, 4200);
}

/* Check URL flash toast message after redirects */
function checkFlashMessage() {
  var params = new URLSearchParams(window.location.search);
  var msg = params.get("toast");
  var type = params.get("toastType") || "success";
  if (msg) {
    showToast(type === "error" ? "Notice" : "Success", msg, type);
    params.delete("toast");
    params.delete("toastType");
    var cleanUrl =
      window.location.pathname +
      (params.toString() ? "?" + params.toString() : "") +
      window.location.hash;
    window.history.replaceState({}, "", cleanUrl);
  }
}

/* ---------- Modal Helpers ---------- */
function openModal(modalId) {
  var el = document.getElementById(modalId);
  if (!el) return;
  el.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeModal(modalId) {
  var el = document.getElementById(modalId);
  if (!el) return;
  el.classList.remove("open");
  document.body.style.overflow = "";
}

function initModalCloseHandlers() {
  var backdrops = document.querySelectorAll(".modal-backdrop");
  for (var i = 0; i < backdrops.length; i++) {
    backdrops[i].addEventListener("click", function (e) {
      if (e.target === this) {
        this.classList.remove("open");
        document.body.style.overflow = "";
      }
    });
  }
  var closeBtns = document.querySelectorAll("[data-close-modal]");
  for (var j = 0; j < closeBtns.length; j++) {
    closeBtns[j].addEventListener("click", function () {
      closeModal(this.getAttribute("data-close-modal"));
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      var openModals = document.querySelectorAll(".modal-backdrop.open");
      for (var k = 0; k < openModals.length; k++) {
        openModals[k].classList.remove("open");
      }
      document.body.style.overflow = "";
    }
  });
}

/* ---------- Public Navbar ---------- */
function renderNavbarState() {
  var actionsEl = document.getElementById("navActions");
  if (!actionsEl) return;

  var user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (user) {
    var firstName = user.fullName.trim().split(/\s+/)[0];
    actionsEl.innerHTML =
      '<a href="profile.html" class="nav-user-pill" title="View Profile">' +
      '<span class="nav-avatar">' +
      escapeHtml(getInitials(user.fullName)) +
      "</span>" +
      "<span>" +
      escapeHtml(firstName) +
      "</span>" +
      "</a>" +
      '<button type="button" class="btn btn-outline btn-sm" id="navLogoutBtn">Logout</button>';

    var logoutBtn = document.getElementById("navLogoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (typeof handleUserLogout === "function") {
          handleUserLogout();
        }
      });
    }
  } else {
    actionsEl.innerHTML =
      '<a href="login.html" class="btn btn-outline btn-sm">Login</a>' +
      '<a href="register.html" class="btn btn-primary btn-sm">Register</a>';
  }
}

function initMobileNav() {
  var navbar = document.querySelector(".navbar");
  var toggle = document.getElementById("navToggle");
  var links = document.querySelector(".nav-links");
  if (!navbar || !toggle) return;

  toggle.addEventListener("click", function () {
    navbar.classList.toggle("menu-open");
    if (navbar.classList.contains("menu-open") && links) {
      navbar.style.setProperty("--drawer-links-h", links.offsetHeight + "px");
    }
    var expanded = navbar.classList.contains("menu-open");
    toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 860) {
      navbar.classList.remove("menu-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
}

function highlightActiveNav() {
  var page = window.location.pathname.split("/").pop() || "index.html";
  var navLinks = document.querySelectorAll(".nav-link");
  for (var i = 0; i < navLinks.length; i++) {
    var href = navLinks[i].getAttribute("href");
    if (href === page) {
      navLinks[i].classList.add("active");
    }
  }
}

/* ---------- Password Visibility Toggle ---------- */
function initPasswordToggles() {
  var buttons = document.querySelectorAll("[data-toggle-password]");
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function () {
      var targetId = this.getAttribute("data-toggle-password");
      var input = document.getElementById(targetId);
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
      this.setAttribute("aria-label", input.type === "password" ? "Show password" : "Hide password");
    });
  }
}

/* ---------- Home Page Live LocalStorage Statistics ---------- */
function renderHomeStats() {
  var nodes = document.querySelectorAll("[data-stat]");
  if (!nodes.length || typeof getReportStats !== "function") return;

  var stats = getReportStats();
  var usersCount = typeof getUsers === "function" ? getUsers().length : 0;

  for (var i = 0; i < nodes.length; i++) {
    var key = nodes[i].getAttribute("data-stat");
    if (key === "total") nodes[i].textContent = stats.total;
    else if (key === "accepted") nodes[i].textContent = stats.accepted;
    else if (key === "pending") nodes[i].textContent = stats.pending;
    else if (key === "rejected") nodes[i].textContent = stats.rejected;
    else if (key === "users") nodes[i].textContent = usersCount;
  }
}

/* ---------- Dynamic Footer Year ---------- */
function updateFooterYear() {
  var els = document.querySelectorAll("[data-year]");
  var year = new Date().getFullYear();
  for (var i = 0; i < els.length; i++) {
    els[i].textContent = year;
  }
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", function () {
  highlightActiveNav();
  renderNavbarState();
  initMobileNav();
  initPasswordToggles();
  initModalCloseHandlers();
  renderHomeStats();
  updateFooterYear();
  checkFlashMessage();
});
