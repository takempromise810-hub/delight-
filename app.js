const ADMIN_PHONE_NUMBER = "695046761";

// Strips spaces, dashes, plus signs, and optional Cameroon code (237) if entered
function normalizePhone(rawPhone = "") {
  const digits = String(rawPhone).replace(/\D/g, "");
  if (digits.startsWith("237") && digits.length > 9) {
    return digits.slice(3);
  }
  return digits;
}

function isAdminNumber(rawPhone = "") {
  return normalizePhone(rawPhone) === ADMIN_PHONE_NUMBER;
}

function applyAdminState(isAdmin, displayIdentifier = "") {
  document.body.classList.toggle("is-admin", Boolean(isAdmin));
  localStorage.setItem("delight_is_admin", isAdmin ? "true" : "false");

  const adminPanels = document.querySelectorAll(".adminOnly, .adminSection, #adminPanel, #adminSection");
  adminPanels.forEach((el) => {
    el.classList.toggle("hidden", !isAdmin);
    if (el.style) {
      el.style.display = isAdmin ? "" : "none";
    }
  });

  const topTitle = document.querySelector(".topText h2");
  if (topTitle && displayIdentifier) {
    topTitle.textContent = isAdmin ? `${displayIdentifier} (Admin)` : displayIdentifier;
  }
}

// Hook this into your login submit / verification handler:
function handleLoginWithIdentifier(identifierInput) {
  const rawVal = (identifierInput || "").trim();
  const normalized = normalizePhone(rawVal);
  const admin = isAdminNumber(rawVal);

  const label = normalized || rawVal || "DELIGHT Member";
  localStorage.setItem("delight_active_user", label);
  applyAdminState(admin, label);

  if (typeof enterDashboard === "function") {
    enterDashboard(admin ? `${label} • Admin` : label);
  }
  if (typeof showToast === "function") {
    showToast(admin ? "Admin access granted (695046761)" : "Signed in to DELIGHT");
  }
}

// Example wiring if your login form has a phone/ID input (#loginPhone or #loginEmail)
$("loginForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const phoneOrId = (
    $("loginPhone")?.value ||
    $("phoneInput")?.value ||
    $("loginEmail")?.value ||
    $("emailInput")?.value ||
    ""
  ).trim();

  if (!phoneOrId) {
    const msgEl = $("msg") || $("loginStatusMsg");
    if (msgEl) msgEl.textContent = "Please enter your number or login ID.";
    return;
  }

  handleLoginWithIdentifier(phoneOrId);
});

// Restore saved session & admin role on page load
const savedUser = localStorage.getItem("delight_active_user");
if (savedUser) {
  applyAdminState(isAdminNumber(savedUser), savedUser);
}
