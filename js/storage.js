/* ==========================================================================
   CLEAN & COOL – KARACHI
   js/storage.js — LocalStorage Database Layer
   Beginner-friendly CRUD helpers for users, reports, and sessions.
   ========================================================================== */

var STORAGE_KEYS = {
  USERS: "cc_users",
  REPORTS: "cc_reports",
  USER_SESSION: "cc_user_session",
  ADMIN_SESSION: "cc_admin_session",
  ADMIN_ACCOUNT: "cc_admin_account"
};

/* Default Demo Administrator Credentials (prototype demonstration only) */
var DEFAULT_ADMIN = {
  id: "ADMIN-001",
  fullName: "Karachi Cleanliness Admin",
  email: "admin@cleanandcool.pk",
  password: "Admin@123",
  role: "admin"
};

/* Initialize default keys safely */
function initStorage() {
  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    saveJSON(STORAGE_KEYS.USERS, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.REPORTS)) {
    saveJSON(STORAGE_KEYS.REPORTS, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.ADMIN_ACCOUNT)) {
    saveJSON(STORAGE_KEYS.ADMIN_ACCOUNT, DEFAULT_ADMIN);
  }
}

/* Safe JSON read */
function readJSON(key, fallback) {
  try {
    var raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to read LocalStorage key:", key, err);
    return fallback;
  }
}

/* Safe JSON write (handles quota errors cleanly) */
function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    console.error("LocalStorage write error:", err);
    return {
      ok: false,
      error: "Storage limit reached. Try removing or using a smaller image."
    };
  }
}

/* ---------- USERS ---------- */
function getUsers() {
  return readJSON(STORAGE_KEYS.USERS, []);
}

function saveUsers(users) {
  return saveJSON(STORAGE_KEYS.USERS, users);
}

function findUserByEmail(email) {
  var normalized = String(email || "").trim().toLowerCase();
  var users = getUsers();
  for (var i = 0; i < users.length; i++) {
    if (users[i].email.toLowerCase() === normalized) {
      return users[i];
    }
  }
  return null;
}

function findUserById(userId) {
  var users = getUsers();
  for (var i = 0; i < users.length; i++) {
    if (users[i].id === userId) {
      return users[i];
    }
  }
  return null;
}

function generateUserId() {
  return "USR-" + Date.now().toString().slice(-6) + "-" + Math.floor(100 + Math.random() * 900);
}

/* ---------- REPORTS ---------- */
function getReports() {
  return readJSON(STORAGE_KEYS.REPORTS, []);
}

function saveReports(reports) {
  return saveJSON(STORAGE_KEYS.REPORTS, reports);
}

function findReportById(reportId) {
  var reports = getReports();
  for (var i = 0; i < reports.length; i++) {
    if (reports[i].id === reportId) {
      return reports[i];
    }
  }
  return null;
}

function getReportsByUserId(userId) {
  var reports = getReports();
  var mine = [];
  for (var i = 0; i < reports.length; i++) {
    if (reports[i].userId === userId) {
      mine.push(reports[i]);
    }
  }
  return mine;
}

function generateReportId() {
  var reports = getReports();
  var nextNum = reports.length + 1;
  var pad = String(nextNum);
  while (pad.length < 4) {
    pad = "0" + pad;
  }
  var rand = Math.floor(10 + Math.random() * 89);
  return "CC-" + pad + rand;
}

function updateReportRecord(reportId, status, adminResponse) {
  var reports = getReports();
  var updated = null;
  for (var i = 0; i < reports.length; i++) {
    if (reports[i].id === reportId) {
      reports[i].status = status;
      reports[i].adminResponse = adminResponse;
      reports[i].responseDate = new Date().toISOString();
      updated = reports[i];
      break;
    }
  }
  if (!updated) {
    return { ok: false, error: "Report not found." };
  }
  var res = saveReports(reports);
  if (!res.ok) return res;
  return { ok: true, report: updated };
}

function deleteReportById(reportId, userId) {
  var reports = getReports();
  var kept = [];
  var removed = false;
  for (var i = 0; i < reports.length; i++) {
    var r = reports[i];
    if (r.id === reportId && (!userId || r.userId === userId)) {
      removed = true;
      continue;
    }
    kept.push(r);
  }
  if (!removed) return { ok: false, error: "Report not found." };
  var res = saveReports(kept);
  return res.ok ? { ok: true } : res;
}

/* ---------- STATISTICS ---------- */
function getReportStats(list) {
  var reports = Array.isArray(list) ? list : getReports();
  var stats = {
    total: reports.length,
    pending: 0,
    accepted: 0,
    rejected: 0
  };
  for (var i = 0; i < reports.length; i++) {
    var s = reports[i].status;
    if (s === "Accepted") stats.accepted++;
    else if (s === "Rejected") stats.rejected++;
    else stats.pending++;
  }
  return stats;
}

/* ---------- SESSIONS ---------- */
function getUserSession() {
  return readJSON(STORAGE_KEYS.USER_SESSION, null);
}

function setUserSession(user) {
  return saveJSON(STORAGE_KEYS.USER_SESSION, {
    userId: user.id,
    loginAt: new Date().toISOString()
  });
}

function clearUserSession() {
  localStorage.removeItem(STORAGE_KEYS.USER_SESSION);
}

function getCurrentUser() {
  var session = getUserSession();
  if (!session || !session.userId) return null;
  var user = findUserById(session.userId);
  if (!user) {
    clearUserSession();
    return null;
  }
  return user;
}

function getAdminAccount() {
  return readJSON(STORAGE_KEYS.ADMIN_ACCOUNT, DEFAULT_ADMIN);
}

function getAdminSession() {
  return readJSON(STORAGE_KEYS.ADMIN_SESSION, null);
}

function setAdminSession(admin) {
  return saveJSON(STORAGE_KEYS.ADMIN_SESSION, {
    id: admin.id,
    fullName: admin.fullName,
    email: admin.email,
    role: "admin",
    loginAt: new Date().toISOString()
  });
}

function clearAdminSession() {
  localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
}

initStorage();
