/* ==========================================================================
   CLEAN & COOL – KARACHI
   js/auth.js — User Authentication, Profile & Separate Admin Auth
   NOTE: LocalStorage authentication is for prototype demonstration only.
   ========================================================================== */

/* Simple email regex validation */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

/* Inline field error helper */
function setFieldError(inputId, errorId, message) {
  var input = document.getElementById(inputId);
  var error = document.getElementById(errorId);
  if (input) {
    if (message) input.classList.add("is-invalid");
    else input.classList.remove("is-invalid");
  }
  if (error) {
    error.textContent = message || "";
    if (message) error.classList.add("visible");
    else error.classList.remove("visible");
  }
}

function showFormAlert(id, message, type) {
  var el = document.getElementById(id);
  if (!el) return;
  if (!message) {
    el.style.display = "none";
    el.innerHTML = "";
    return;
  }
  el.className = "alert alert-" + (type || "error");
  el.style.display = "flex";
  el.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    (type === "success"
      ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
      : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>') +
    "</svg>" +
    "<span>" +
    escapeHtml(message) +
    "</span>";
}

/* ---------- Route Guards ---------- */
function requireUserAuth() {
  var user = getCurrentUser();
  if (!user) {
    var currentPage = window.location.pathname.split("/").pop() || "index.html";
    window.location.href =
      "login.html?next=" +
      encodeURIComponent(currentPage) +
      "&toast=" +
      encodeURIComponent("Please log in to access this page.") +
      "&toastType=warning";
    return null;
  }
  return user;
}

function requireAdminAuth() {
  var session = getAdminSession();
  if (!session || session.role !== "admin") {
    window.location.href =
      "admin-login.html?toast=" +
      encodeURIComponent("Administrator login required.") +
      "&toastType=warning";
    return null;
  }
  return session;
}

/* ---------- User Logout ---------- */
function handleUserLogout() {
  clearUserSession();
  window.location.href =
    "index.html?toast=" +
    encodeURIComponent("You have been logged out safely.") +
    "&toastType=info";
}

/* ---------- Admin Logout ---------- */
function handleAdminLogout() {
  clearAdminSession();
  window.location.href =
    "admin-login.html?toast=" +
    encodeURIComponent("Administrator signed out.") +
    "&toastType=info";
}

/* ---------- Registration Form ---------- */
function initRegisterForm() {
  var form = document.getElementById("registerForm");
  if (!form) return;

  if (getCurrentUser()) {
    window.location.href = "my-reports.html";
    return;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showFormAlert("registerAlert", "");

    var fullName = document.getElementById("regFullName").value.trim();
    var email = document.getElementById("regEmail").value.trim().toLowerCase();
    var phone = document.getElementById("regPhone").value.trim();
    var password = document.getElementById("regPassword").value;
    var confirmPassword = document.getElementById("regConfirmPassword").value;

    var valid = true;

    if (fullName.length < 3) {
      setFieldError("regFullName", "regFullNameError", "Please enter your full name (at least 3 characters).");
      valid = false;
    } else {
      setFieldError("regFullName", "regFullNameError", "");
    }

    if (!isValidEmail(email)) {
      setFieldError("regEmail", "regEmailError", "Please enter a valid email address.");
      valid = false;
    } else if (email === getAdminAccount().email.toLowerCase()) {
      setFieldError("regEmail", "regEmailError", "This email is reserved and cannot be used for public registration.");
      valid = false;
    } else if (findUserByEmail(email)) {
      setFieldError("regEmail", "regEmailError", "An account with this email already exists. Please log in instead.");
      valid = false;
    } else {
      setFieldError("regEmail", "regEmailError", "");
    }

    if (phone.replace(/\D/g, "").length < 10) {
      setFieldError("regPhone", "regPhoneError", "Please enter a valid phone number (at least 10 digits).");
      valid = false;
    } else {
      setFieldError("regPhone", "regPhoneError", "");
    }

    if (password.length < 6) {
      setFieldError("regPassword", "regPasswordError", "Password must be at least 6 characters long.");
      valid = false;
    } else {
      setFieldError("regPassword", "regPasswordError", "");
    }

    if (confirmPassword !== password) {
      setFieldError("regConfirmPassword", "regConfirmPasswordError", "Passwords do not match.");
      valid = false;
    } else {
      setFieldError("regConfirmPassword", "regConfirmPasswordError", "");
    }

    if (!valid) {
      showFormAlert("registerAlert", "Please fix the highlighted fields before continuing.", "error");
      return;
    }

    var users = getUsers();
    var newUser = {
      id: generateUserId(),
      fullName: fullName,
      email: email,
      phone: phone,
      password: password,
      role: "user",
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    var saveResult = saveUsers(users);
    if (!saveResult.ok) {
      showFormAlert("registerAlert", saveResult.error, "error");
      return;
    }

    setUserSession(newUser);
    window.location.href =
      "my-reports.html?toast=" +
      encodeURIComponent("Account created! Welcome, " + newUser.fullName + ".") +
      "&toastType=success";
  });
}

/* ---------- User Login Form ---------- */
function initLoginForm() {
  var form = document.getElementById("loginForm");
  if (!form) return;

  if (getCurrentUser()) {
    window.location.href = "my-reports.html";
    return;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showFormAlert("loginAlert", "");

    var email = document.getElementById("loginEmail").value.trim().toLowerCase();
    var password = document.getElementById("loginPassword").value;

    var valid = true;
    if (!isValidEmail(email)) {
      setFieldError("loginEmail", "loginEmailError", "Please enter a valid email address.");
      valid = false;
    } else {
      setFieldError("loginEmail", "loginEmailError", "");
    }

    if (!password) {
      setFieldError("loginPassword", "loginPasswordError", "Please enter your password.");
      valid = false;
    } else {
      setFieldError("loginPassword", "loginPasswordError", "");
    }

    if (!valid) return;

    var user = findUserByEmail(email);
    if (!user || user.password !== password) {
      showFormAlert("loginAlert", "Invalid email or password. Please check your credentials and try again.", "error");
      return;
    }

    setUserSession(user);

    var params = new URLSearchParams(window.location.search);
    var nextPage = params.get("next");
    var allowedPages = ["report.html", "my-reports.html", "profile.html", "index.html", "about.html"];
    var target = allowedPages.indexOf(nextPage) !== -1 ? nextPage : "my-reports.html";

    window.location.href =
      target +
      "?toast=" +
      encodeURIComponent("Welcome back, " + user.fullName + "!") +
      "&toastType=success";
  });
}

/* ---------- Admin Login Form ---------- */
function initAdminLoginForm() {
  var form = document.getElementById("adminLoginForm");
  if (!form) return;

  var existingAdmin = getAdminSession();
  if (existingAdmin && existingAdmin.role === "admin") {
    window.location.href = "admin-dashboard.html";
    return;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showFormAlert("adminLoginAlert", "");

    var email = document.getElementById("adminEmail").value.trim().toLowerCase();
    var password = document.getElementById("adminPassword").value;

    if (!email || !password) {
      showFormAlert("adminLoginAlert", "Please enter both administrator email and password.", "error");
      return;
    }

    var adminAccount = getAdminAccount();
    if (email !== adminAccount.email.toLowerCase() || password !== adminAccount.password) {
      showFormAlert(
        "adminLoginAlert",
        "Invalid administrator credentials. Normal resident accounts cannot access the admin portal.",
        "error"
      );
      return;
    }

    setAdminSession(adminAccount);
    window.location.href =
      "admin-dashboard.html?toast=" +
      encodeURIComponent("Signed in to Clean & Cool Admin Portal.") +
      "&toastType=success";
  });
}

/* ---------- Profile Page ---------- */
function initProfilePage() {
  var profileForm = document.getElementById("profileForm");
  if (!profileForm) return;

  var user = requireUserAuth();
  if (!user) return;

  var myReports = getReportsByUserId(user.id);
  var stats = getReportStats(myReports);

  document.getElementById("profileAvatar").textContent = getInitials(user.fullName);
  document.getElementById("profileDisplayName").textContent = user.fullName;
  document.getElementById("profileDisplayEmail").textContent = user.email;
  document.getElementById("profileJoined").textContent = formatShortDate(user.createdAt);
  document.getElementById("profileUserId").textContent = user.id;

  document.getElementById("profileStatTotal").textContent = stats.total;
  document.getElementById("profileStatAccepted").textContent = stats.accepted;
  document.getElementById("profileStatPending").textContent = stats.pending;
  document.getElementById("profileStatRejected").textContent = stats.rejected;

  document.getElementById("profFullName").value = user.fullName;
  document.getElementById("profEmail").value = user.email;
  document.getElementById("profPhone").value = user.phone;

  var logoutBtn = document.getElementById("profileLogoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", handleUserLogout);
  }

  profileForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var newName = document.getElementById("profFullName").value.trim();
    var newPhone = document.getElementById("profPhone").value.trim();

    if (newName.length < 3) {
      showFormAlert("profileAlert", "Full name must be at least 3 characters.", "error");
      return;
    }
    if (newPhone.replace(/\D/g, "").length < 10) {
      showFormAlert("profileAlert", "Please enter a valid phone number.", "error");
      return;
    }

    var users = getUsers();
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === user.id) {
        users[i].fullName = newName;
        users[i].phone = newPhone;
        user = users[i];
        break;
      }
    }
    var res = saveUsers(users);
    if (!res.ok) {
      showFormAlert("profileAlert", res.error, "error");
      return;
    }

    document.getElementById("profileDisplayName").textContent = user.fullName;
    document.getElementById("profileAvatar").textContent = getInitials(user.fullName);
    renderNavbarState();
    showFormAlert("profileAlert", "Your profile details have been updated.", "success");
    showToast("Profile Updated", "Changes saved successfully.", "success");
  });

  var pwForm = document.getElementById("passwordForm");
  if (pwForm) {
    pwForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var currentPw = document.getElementById("currentPassword").value;
      var newPw = document.getElementById("newPassword").value;
      var confirmNewPw = document.getElementById("confirmNewPassword").value;

      if (currentPw !== user.password) {
        showFormAlert("passwordAlert", "Current password is incorrect.", "error");
        return;
      }
      if (newPw.length < 6) {
        showFormAlert("passwordAlert", "New password must be at least 6 characters.", "error");
        return;
      }
      if (newPw !== confirmNewPw) {
        showFormAlert("passwordAlert", "New passwords do not match.", "error");
        return;
      }

      var users = getUsers();
      for (var i = 0; i < users.length; i++) {
        if (users[i].id === user.id) {
          users[i].password = newPw;
          user = users[i];
          break;
        }
      }
      saveUsers(users);
      pwForm.reset();
      showFormAlert("passwordAlert", "Password changed successfully.", "success");
      showToast("Password Updated", "Use your new password on next login.", "success");
    });
  }
}

document.addEventListener("DOMContentLoaded", function () {
  initRegisterForm();
  initLoginForm();
  initAdminLoginForm();
  initProfilePage();
});
