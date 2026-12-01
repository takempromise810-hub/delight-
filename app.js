// app.js — Clean baseline logic for DELIGHT

const loginScreen = document.getElementById("loginScreen");
const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const loginStatusMsg = document.getElementById("loginStatusMsg");

const appShell = document.getElementById("appShell");
const activeUserLabel = document.getElementById("activeUserLabel");
const accountSummaryBox = document.getElementById("accountSummaryBox");
const logoutBtn = document.getElementById("logoutBtn");

const openMenuBtn = document.getElementById("openMenuBtn");
const closeMenuBtn = document.getElementById("closeMenuBtn");
const menuDrawer = document.getElementById("delightMenuDrawer");
const magicBtn = document.getElementById("magicBtn");

const SESSION_KEY = "delight_active_session_v1";

function setAuthenticatedState(email) {
  const cleanEmail = (email || "").trim();
  if (!cleanEmail) {
    appShell?.classList.add("hidden");
    loginScreen?.classList.remove("hidden");
    return;
  }
  loginScreen?.classList.add("hidden");
  appShell?.classList.remove("hidden");
  if (activeUserLabel) activeUserLabel.textContent = cleanEmail;
  if (accountSummaryBox) accountSummaryBox.textContent = `Signed in: ${cleanEmail}`;
}

togglePasswordBtn?.addEventListener("click", () => {
  if (!loginPassword) return;
  const isHidden = loginPassword.type === "password";
  loginPassword.type = isHidden ? "text" : "password";
  togglePasswordBtn.textContent = isHidden ? "Hide" : "Show";
});

loginForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const emailVal = (loginEmail?.value || "").trim();
  if (!emailVal) {
    if (loginStatusMsg) loginStatusMsg.textContent = "Please enter a valid email address.";
    return;
  }
  localStorage.setItem(SESSION_KEY, emailVal);
  if (loginStatusMsg) loginStatusMsg.textContent = "";
  setAuthenticatedState(emailVal);
});

logoutBtn?.addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  closeMenuDrawer();
  setAuthenticatedState("");
});

const savedEmail = localStorage.getItem(SESSION_KEY);
if (savedEmail) {
  setAuthenticatedState(savedEmail);
}

function openMenuDrawer() {
  menuDrawer?.classList.remove("hidden");
}

function closeMenuDrawer() {
  menuDrawer?.classList.add("hidden");
}

openMenuBtn?.addEventListener("click", openMenuDrawer);
closeMenuBtn?.addEventListener("click", closeMenuDrawer);

menuDrawer?.addEventListener("click", (e) => {
  if (e.target === menuDrawer) {
    closeMenuDrawer();
  }
});

magicBtn?.addEventListener("click", () => {
  openMenuDrawer();
});
