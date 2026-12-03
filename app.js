const $ = (id) => document.getElementById(id);

const ADMIN_PHONE_NUMBER = "695046761";
const SESSION_USER_KEY = "delight_active_user";
const SESSION_ADMIN_KEY = "delight_is_admin";
const SESSION_PROGRESS_KEY = "delight_study_progress";
const SESSION_DAILY_NOTE_KEY = "delight_daily_note";
const SESSION_THEME_KEY = "delight_theme";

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

function applyTheme(themeName) {
  const isLight = themeName === "light";
  document.body.classList.toggle("theme-light", isLight);
  localStorage.setItem(SESSION_THEME_KEY, isLight ? "light" : "dark");
}

function toggleTheme() {
  const isLight = document.body.classList.contains("theme-light");
  applyTheme(isLight ? "dark" : "light");
  showToast(isLight ? "Dark gold theme active" : "Light theme active");
}

function applyAdminState(isAdmin, displayIdentifier = "") {
  document.body.classList.toggle("is-admin", Boolean(isAdmin));
  localStorage.setItem(SESSION_ADMIN_KEY, isAdmin ? "true" : "false");

  document.querySelectorAll(".adminOnly, .adminSection, #adminPanel, #adminSection").forEach((el) => {
    el.classList.toggle("hidden", !isAdmin);
    if (el.style) {
      el.style.display = isAdmin ? "" : "none";
    }
  });

  $("dailyAdminEditor")?.classList.toggle("hidden", !isAdmin);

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

// Study progress & daily note helpers
function renderProgress() {
  const pct = Number(localStorage.getItem(SESSION_PROGRESS_KEY) || "65");
  const clamped = Math.max(10, Math.min(100, pct));
  const bar = $("continueBarFill");
  const sub = $("continueSubText");
  if (bar) bar.style.width = `${clamped}%`;
  if (sub) sub.textContent = `Session progress: ${clamped}% complete`;
}

function renderDailyNote() {
  const savedNote = localStorage.getItem(SESSION_DAILY_NOTE_KEY);
  const noteEl = $("dailyNoteText");
  const inputEl = $("dailyNoteInput");
  if (savedNote && noteEl) noteEl.textContent = savedNote;
  if (savedNote && inputEl) inputEl.value = savedNote;
}

$("saveDailyNoteBtn")?.addEventListener("click", () => {
  const val = ($("dailyNoteInput")?.value || "").trim();
  if (!val) return;
  localStorage.setItem(SESSION_DAILY_NOTE_KEY, val);
  renderDailyNote();
  showToast("Daily note updated");
});

$("continueStudyCard")?.addEventListener("click", () => {
  const current = Number(localStorage.getItem(SESSION_PROGRESS_KEY) || "65");
  const next = current >= 100 ? 25 : Math.min(100, current + 15);
  localStorage.setItem(SESSION_PROGRESS_KEY, String(next));
  renderProgress();
  showToast(`Progress updated to ${next}%`);
});

$("resetProgressSpan")?.addEventListener("click", () => {
  localStorage.setItem(SESSION_PROGRESS_KEY, "25");
  renderProgress();
  showToast("Progress reset");
});

document.querySelectorAll(".subj[data-ai-prompt]").forEach((card) => {
  card.addEventListener("click", () => {
    const prompt = card.getAttribute("data-ai-prompt") || "";
    toggleAiChat(true);
    if (aiInput && prompt) {
      aiInput.value = prompt;
      aiInput.focus();
    }
  });
});

// Login form & controls
$("loginForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const phoneOrId = ($("loginPhone")?.value || "").trim();
  if (!phoneOrId) {
    if ($("msg")) $("msg").textContent = "Please enter a phone number.";
    return;
  }
  if ($("msg")) $("msg").textContent = "";
  handleLoginWithIdentifier(phoneOrId);
});

$("togglePassBtn")?.addEventListener("click", () => {
  const passInput = $("loginPassword");
  if (!passInput) return;
  passInput.type = passInput.type === "password" ? "text" : "password";
});

$("logoutTopBtn")?.addEventListener("click", logoutToLogin);
$("menuLogoutOpt")?.addEventListener("click", logoutToLogin);
$("openMenuTopBtn")?.addEventListener("click", openMenu);
$("heroMenuBtn")?.addEventListener("click", openMenu);
$("closeMenuBtn")?.addEventListener("click", closeMenu);
$("heroAiBtn")?.addEventListener("click", () => toggleAiChat(true));
$("menuOpenAiOpt")?.addEventListener("click", () => toggleAiChat(true));
$("closeAiBtn")?.addEventListener("click", () => toggleAiChat(false));
$("themeToggleBtn")?.addEventListener("click", toggleTheme);
$("menuThemeOpt")?.addEventListener("click", toggleTheme);

overlay?.addEventListener("click", () => {
  closeMenu();
  toggleAiChat(false);
});

// AI request hook: connect window.delightAskAI(prompt) or your backend endpoint here
async function askTextAI(promptText) {
  if (typeof window.delightAskAI === "function") {
    return await window.delightAskAI(promptText);
  }
  return `No live AI model is connected yet. Define window.delightAskAI = async (prompt) => ... in your script to answer "${promptText}".`;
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
    appendAiMsg(err.message || "Could not reach AI right now.", "bot");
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

// Restore saved theme, notes, progress, and session
applyTheme(localStorage.getItem(SESSION_THEME_KEY) || "dark");
renderProgress();
renderDailyNote();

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
