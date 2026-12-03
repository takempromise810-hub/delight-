const $ = (id) => document.getElementById(id);

const ADMIN_PHONE_NUMBER = "695046761";
const SESSION_USER_KEY = "delight_active_user";
const SESSION_ADMIN_KEY = "delight_is_admin";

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

const loginPage = $("loginPage");
const dashPage = $("dashPage");
const magicBtn = $("magicBtn");
const aiBadge = $("aiBadge");
const longHint = $("longHint");
const aiChat = $("aiChat");
const aiMsgs = $("aiMsgs");
const aiInput = $("aiInput");
const aiSend = $("aiSend");
const menu = $("menu");
const overlay = $("overlay");
const toastEl = $("toast");

function showToast(text) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function applyAdminState(isAdmin, displayIdentifier = "") {
  document.body.classList.toggle("is-admin", Boolean(isAdmin));
  localStorage.setItem(SESSION_ADMIN_KEY, isAdmin ? "true" : "false");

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

  const roleSub = $("roleSubLabel");
  if (roleSub) {
    roleSub.textContent = isAdmin ? "Administrator • Full Access" : "Standard Member";
  }

  const menuTitle = $("menuUserTitle");
  if (menuTitle) {
    menuTitle.textContent = isAdmin ? "DELIGHT Admin" : "DELIGHT Member";
  }

  const menuRole = $("menuRoleBadge");
  if (menuRole) {
    menuRole.textContent = isAdmin ? "ADMIN (695046761)" : "MEMBER";
  }

  const menuPhone = $("menuPhoneText");
  if (menuPhone && displayIdentifier) {
    menuPhone.textContent = displayIdentifier;
  }
}

function enterDashboard(labelText = "DELIGHT Member") {
  if (loginPage) loginPage.style.display = "none";
  if (dashPage) dashPage.style.display = "block";
  const topTitle = document.querySelector(".topText h2");
  if (topTitle) topTitle.textContent = labelText;
}

function handleLoginWithIdentifier(identifierInput) {
  const rawVal = (identifierInput || "").trim();
  const normalized = normalizePhone(rawVal);
  const admin = isAdminNumber(rawVal);

  const label = normalized || rawVal || "DELIGHT Member";
  localStorage.setItem(SESSION_USER_KEY, label);
  applyAdminState(admin, label);

  enterDashboard(admin ? `${label} • Admin` : label);
  showToast(admin ? "Admin access granted (695046761)" : "Signed in to DELIGHT");
}

function logoutToLogin() {
  localStorage.removeItem(SESSION_USER_KEY);
  localStorage.removeItem(SESSION_ADMIN_KEY);
  menu?.classList.remove("open");
  aiChat?.classList.remove("open");
  overlay?.classList.remove("open");
  if (dashPage) dashPage.style.display = "none";
  if (loginPage) loginPage.style.display = "flex";
  if ($("loginPhone")) $("loginPhone").value = "";
  if ($("loginPassword")) $("loginPassword").value = "";
  if ($("msg")) $("msg").textContent = "";
}

function openMenu() {
  menu?.classList.add("open");
  overlay?.classList.add("open");
  aiChat?.classList.remove("open");
}

function closeMenu() {
  menu?.classList.remove("open");
  if (!aiChat?.classList.contains("open")) {
    overlay?.classList.remove("open");
  }
}

function toggleAiChat(forceOpen = null) {
  if (!aiChat) return;
  const nextState = typeof forceOpen === "boolean" ? forceOpen : !aiChat.classList.contains("open");
  aiChat.classList.toggle("open", nextState);
  if (nextState) {
    closeMenu();
    overlay?.classList.add("open");
    magicBtn?.classList.remove("dimmed");
    aiBadge?.classList.add("hide");
    aiInput?.focus();
  } else if (!menu?.classList.contains("open")) {
    overlay?.classList.remove("open");
  }
}

function appendAiMsg(text, sender = "bot") {
  if (!aiMsgs || !String(text).trim()) return;
  const div = document.createElement("div");
  div.className = `aiMsg ${sender}`;
  div.textContent = text;
  aiMsgs.appendChild(div);
  aiMsgs.scrollTop = aiMsgs.scrollHeight;
}

// Login form handler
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

// Password visibility toggle
$("togglePassBtn")?.addEventListener("click", () => {
  const passInput = $("loginPassword") || $("passInput");
  if (!passInput) return;
  passInput.type = passInput.type === "password" ? "text" : "password";
});

$("logoutTopBtn")?.addEventListener("click", logoutToLogin);
$("menuLogoutOpt")?.addEventListener("click", logoutToLogin);
$("openMenuTopBtn")?.addEventListener("click", openMenu);
$("heroMenuBtn")?.addEventListener("click", openMenu);
$("closeMenuBtn")?.addEventListener("click", closeMenu);
$("heroAiBtn")?.addEventListener("click", () => toggleAiChat(true));
$("closeAiBtn")?.addEventListener("click", () => toggleAiChat(false));

overlay?.addEventListener("click", () => {
  closeMenu();
  toggleAiChat(false);
});

// Text-only AI request hook
async function askTextAI(promptText) {
  if (typeof window.delightAskAI === "function") {
    return await window.delightAskAI(promptText);
  }
  return `Got it — "${promptText}". Connect window.delightAskAI(prompt) in your app to return live replies.`;
}

async function sendAiMessage() {
  const typedText = (aiInput?.value || "").trim();
  if (!typedText) return;

  appendAiMsg(typedText, "me");
  if (aiInput) aiInput.value = "";

  appendAiMsg("Thinking...", "bot");
  const loadingBubble = aiMsgs?.lastElementChild;

  try {
    const reply = await askTextAI(typedText);
    loadingBubble?.remove();
    appendAiMsg(reply, "bot");
  } catch (err) {
    loadingBubble?.remove();
    appendAiMsg(err.message || "Could not get a response right now.", "bot");
  }
}

aiSend?.addEventListener("click", sendAiMessage);
aiInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendAiMessage();
  }
});

// Floating button: tap for AI chat, long-press for menu, drag to reposition
let holdTimer = null;
let isLongPress = false;
let isDragging = false;
let startX = 0;
let startY = 0;
let origRight = 16;
let origBottom = 20;

magicBtn?.addEventListener("pointerdown", (e) => {
  isLongPress = false;
  isDragging = false;
  startX = e.clientX;
  startY = e.clientY;

  const rect = magicBtn.getBoundingClientRect();
  origRight = Math.max(8, window.innerWidth - rect.right);
  origBottom = Math.max(8, window.innerHeight - rect.bottom);

  magicBtn.classList.remove("dimmed");
  longHint?.classList.add("show");

  holdTimer = setTimeout(() => {
    isLongPress = true;
    longHint?.classList.remove("show");
    openMenu();
  }, 600);
});

window.addEventListener("pointermove", (e) => {
  if (!longHint?.classList.contains("show") && !isDragging) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (!isDragging && Math.hypot(dx, dy) > 8) {
    isDragging = true;
    clearTimeout(holdTimer);
    longHint?.classList.remove("show");
    magicBtn?.classList.add("dragging");
  }

  if (isDragging && magicBtn) {
    const nextRight = Math.min(Math.max(8, origRight - dx), window.innerWidth - 70);
    const nextBottom = Math.min(Math.max(8, origBottom - dy), window.innerHeight - 70);
    magicBtn.style.right = `${nextRight}px`;
    magicBtn.style.bottom = `${nextBottom}px`;
  }
});

window.addEventListener("pointerup", () => {
  clearTimeout(holdTimer);
  longHint?.classList.remove("show");
  if (!magicBtn) return;

  const wasDragging = isDragging;
  isDragging = false;
  magicBtn.classList.remove("dragging");

  if (!wasDragging && !isLongPress) {
    toggleAiChat();
  }
});

// Restore saved session & admin role on page load
const savedUser = localStorage.getItem(SESSION_USER_KEY);
if (savedUser) {
  const admin = isAdminNumber(savedUser);
  applyAdminState(admin, savedUser);
  enterDashboard(admin ? `${savedUser} • Admin` : savedUser);
}

setTimeout(() => {
  aiBadge?.classList.add("hide");
  if (!aiChat?.classList.contains("open")) {
    magicBtn?.classList.add("dimmed");
  }
}, 5000);
