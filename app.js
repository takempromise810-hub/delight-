const $ = (id) => document.getElementById(id);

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
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function enterDashboard(labelText = "DELIGHT Member") {
  if (loginPage) loginPage.style.display = "none";
  if (dashPage) dashPage.style.display = "block";
  const topTitle = document.querySelector(".topText h2");
  if (topTitle) topTitle.textContent = labelText;
}

function openMenu() {
  menu?.classList.add("open");
  overlay?.classList.add("open");
  aiChat?.classList.remove("open");
}

function closeMenu() {
  menu?.classList.remove("open");
  overlay?.classList.remove("open");
}

function toggleAiChat() {
  if (!aiChat) return;
  aiChat.classList.toggle("open");
  if (aiChat.classList.contains("open")) {
    closeMenu();
    aiInput?.focus();
  }
}

function appendAiMsg(text, sender = "bot") {
  if (!aiMsgs || !text.trim()) return;
  const div = document.createElement("div");
  div.className = `aiMsg ${sender}`;
  div.textContent = text;
  aiMsgs.appendChild(div);
  aiMsgs.scrollTop = aiMsgs.scrollHeight;
}

// Login form demo handler
$("loginForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const emailVal = ($("loginEmail")?.value || $("emailInput")?.value || "Student").trim();
  const msgEl = $("msg");
  if (msgEl) msgEl.textContent = "Signing in...";
  setTimeout(() => {
    if (msgEl) msgEl.textContent = "";
    enterDashboard(emailVal);
    showToast("Welcome to DELIGHT");
  }, 250);
});

// Password visibility toggle
$("togglePassBtn")?.addEventListener("click", () => {
  const passInput = $("loginPassword") || $("passInput");
  if (!passInput) return;
  passInput.type = passInput.type === "password" ? "text" : "password";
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

  magicBtn.classList.add("holding");
  magicBtn.classList.remove("dimmed");
  magicBtn.classList.add("waking");
  longHint?.classList.add("show");

  holdTimer = setTimeout(() => {
    isLongPress = true;
    longHint?.classList.remove("show");
    openMenu();
  }, 600);
});

window.addEventListener("pointermove", (e) => {
  if (!magicBtn?.classList.contains("holding") && !isDragging) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (!isDragging && Math.hypot(dx, dy) > 8) {
    isDragging = true;
    clearTimeout(holdTimer);
    longHint?.classList.remove("show");
    magicBtn.classList.add("dragging");
  }

  if (isDragging) {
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

  const wasHolding = magicBtn.classList.contains("holding");
  magicBtn.classList.remove("holding", "dragging");

  if (wasHolding && !isDragging && !isLongPress) {
    toggleAiChat();
  }
});

$("closeMenuBtn")?.addEventListener("click", closeMenu);
$("closeAiBtn")?.addEventListener("click", () => aiChat?.classList.remove("open"));
overlay?.addEventListener("click", () => {
  closeMenu();
  aiChat?.classList.remove("open");
  document.querySelectorAll(".acctSheet.open, .notifSheet.open, .forumSheet.open").forEach((el) => {
    el.classList.remove("open");
  });
});

function sendAiMessage() {
  const val = (aiInput?.value || "").trim();
  if (!val) return;
  appendAiMsg(val, "me");
  aiInput.value = "";
  setTimeout(() => {
    appendAiMsg(`Got it — noted "${val}". Connect your AI model endpoint here for live replies.`);
  }, 300);
}

aiSend?.addEventListener("click", sendAiMessage);
aiInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendAiMessage();
  }
});

// Dim badge & button slightly after a few seconds of idle
setTimeout(() => {
  aiBadge?.classList.add("hide");
  if (!aiChat?.classList.contains("open")) {
    magicBtn?.classList.add("dimmed");
  }
}, 5000);
