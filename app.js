const $ = (id) => document.getElementById(id);

const ADMIN_PHONE_NUMBER = "695046761";
const SESSION_PHONE_KEY = "delight_session_phone_v1";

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
const loginForm = $("loginForm");
const loginPhone = $("loginPhone");
const loginPassword = $("loginPassword");
const togglePassBtn = $("togglePassBtn");
const msgEl = $("msg");

const menu = $("menu");
const overlay = $("overlay");
const magicBtn = $("magicBtn");
const longHint = $("longHint");
const aiChat = $("aiChat");
const aiMsgs = $("aiMsgs");
const aiInput = $("aiInput");
const aiSend = $("aiSend");
const toastEl = $("toast");

const aiGalleryBtn = $("aiGalleryBtn");
const aiCameraBtn = $("aiCameraBtn");
const aiGalleryInput = $("aiGalleryInput");
const aiCameraInput = $("aiCameraInput");
const aiImagePreviewWrap = $("aiImagePreviewWrap");
const aiImagePreview = $("aiImagePreview");
const aiClearImageBtn = $("aiClearImageBtn");

let attachedImage = null; // { mimeType: "image/jpeg", data: "<base64>" }

function showToast(text) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function applyAdminUI(admin, displayPhone) {
  document.body.classList.toggle("is-admin", Boolean(admin));

  document.querySelectorAll(".adminOnly, #adminPanel").forEach((el) => {
    el.classList.toggle("hidden", !admin);
  });

  const topTitle = document.querySelector(".topText h2");
  const roleSub = $("roleSubLabel");
  const menuTitle = $("menuUserTitle");
  const menuRole = $("menuRoleBadge");
  const menuPhone = $("menuPhoneText");
  const menuSession = $("menuSessionDetail");

  if (topTitle) {
    topTitle.textContent = admin ? `${displayPhone} (Admin)` : displayPhone;
  }
  if (roleSub) {
    roleSub.textContent = admin ? "Administrator • Full Access" : "Standard Member";
  }
  if (menuTitle) {
    menuTitle.textContent = admin ? "DELIGHT Admin" : "DELIGHT Member";
  }
  if (menuRole) {
    menuRole.textContent = admin ? "ADMIN (695046761)" : "MEMBER";
  }
  if (menuPhone) {
    menuPhone.textContent = displayPhone || "Signed in";
  }
  if (menuSession) {
    menuSession.textContent = admin ? "Admin session active" : "Member session active";
  }
}

function enterDashboard(rawPhone) {
  const normalized = normalizePhone(rawPhone);
  const displayPhone = normalized || rawPhone.trim() || "Member";
  const admin = isAdminNumber(rawPhone);

  localStorage.setItem(SESSION_PHONE_KEY, displayPhone);
  applyAdminUI(admin, displayPhone);

  if (loginPage) loginPage.style.display = "none";
  if (dashPage) dashPage.style.display = "block";
}

function logoutToLogin() {
  localStorage.removeItem(SESSION_PHONE_KEY);
  closeMenu();
  aiChat?.classList.remove("open");
  if (dashPage) dashPage.style.display = "none";
  if (loginPage) loginPage.style.display = "flex";
  if (loginPhone) loginPhone.value = "";
  if (loginPassword) loginPassword.value = "";
  if (msgEl) msgEl.textContent = "";
}

togglePassBtn?.addEventListener("click", () => {
  if (!loginPassword) return;
  loginPassword.type = loginPassword.type === "password" ? "text" : "password";
});

loginForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const phoneVal = (loginPhone?.value || "").trim();
  if (!phoneVal) {
    if (msgEl) msgEl.textContent = "Please enter a phone number.";
    return;
  }
  if (msgEl) msgEl.textContent = "";
  enterDashboard(phoneVal);
  showToast(isAdminNumber(phoneVal) ? "Admin access enabled (695046761)" : "Signed in");
});

$("logoutTopBtn")?.addEventListener("click", logoutToLogin);
$("menuLogoutOpt")?.addEventListener("click", logoutToLogin);

// Drawer & AI Chat Controls
function openMenu() {
  menu?.classList.add("open");
  overlay?.classList.add("open");
  aiChat?.classList.remove("open");
}

function closeMenu() {
  menu?.classList.remove("open");
  overlay?.classList.remove("open");
}

function toggleAiChat(forceOpen = null) {
  if (!aiChat) return;
  const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : !aiChat.classList.contains("open");
  aiChat.classList.toggle("open", shouldOpen);
  if (shouldOpen) {
    closeMenu();
    aiInput?.focus();
  }
}

$("openMenuTopBtn")?.addEventListener("click", openMenu);
$("heroMenuBtn")?.addEventListener("click", openMenu);
$("closeMenuBtn")?.addEventListener("click", closeMenu);
$("heroAiBtn")?.addEventListener("click", () => toggleAiChat(true));
$("closeAiBtn")?.addEventListener("click", () => toggleAiChat(false));

overlay?.addEventListener("click", () => {
  closeMenu();
  toggleAiChat(false);
});

// Tap for AI Chat, Long-Press for Menu
let holdTimer = null;
let longPressed = false;

magicBtn?.addEventListener("pointerdown", () => {
  longPressed = false;
  clearTimeout(holdTimer);
  longHint?.classList.add("show");
  holdTimer = setTimeout(() => {
    longPressed = true;
    longHint?.classList.remove("show");
    openMenu();
  }, 550);
});

const clearHold = () => {
  clearTimeout(holdTimer);
  longHint?.classList.remove("show");
};

magicBtn?.addEventListener("pointerup", clearHold);
magicBtn?.addEventListener("pointerleave", clearHold);
magicBtn?.addEventListener("pointercancel", clearHold);

magicBtn?.addEventListener("click", () => {
  if (longPressed) {
    longPressed = false;
    return;
  }
  toggleAiChat();
});

// Gallery & Camera Image Attachment
function fileToBase64Parts(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      resolve({
        mimeType: file.type || "image/jpeg",
        data: commaIdx >= 0 ? result.slice(commaIdx + 1) : result,
        dataUrl: result
      });
    };
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.readAsDataURL(file);
  });
}

async function onPhotoChosen(e) {
  const file = e.target?.files?.[0];
  if (!file) return;
  try {
    const parsed = await fileToBase64Parts(file);
    attachedImage = { mimeType: parsed.mimeType, data: parsed.data };
    if (aiImagePreview) aiImagePreview.src = parsed.dataUrl;
    aiImagePreviewWrap?.classList.remove("hidden");
    showToast("Photo attached");
  } catch (err) {
    showToast(err.message || "Photo error");
  }
}

aiGalleryBtn?.addEventListener("click", () => aiGalleryInput?.click());
aiCameraBtn?.addEventListener("click", () => aiCameraInput?.click());
aiGalleryInput?.addEventListener("change", onPhotoChosen);
aiCameraInput?.addEventListener("change", onPhotoChosen);

function clearAttachedPhoto() {
  attachedImage = null;
  if (aiGalleryInput) aiGalleryInput.value = "";
  if (aiCameraInput) aiCameraInput.value = "";
  if (aiImagePreview) aiImagePreview.src = "";
  aiImagePreviewWrap?.classList.add("hidden");
}

aiClearImageBtn?.addEventListener("click", clearAttachedPhoto);

function appendAiMessage(text, sender = "bot") {
  if (!aiMsgs) return;
  const bubble = document.createElement("div");
  bubble.className = `aiMsg ${sender}`;
  bubble.textContent = text;
  aiMsgs.appendChild(bubble);
  aiMsgs.scrollTop = aiMsgs.scrollHeight;
}

async function askMultimodalAI(promptText, imageObj) {
  // Hook your server/backend or existing AI helper here
  if (typeof window.delightAskAIWithImage === "function") {
    return await window.delightAskAIWithImage({ prompt: promptText, image: imageObj });
  }

  if (window.GEMINI_API_KEY) {
    const parts = [{ text: promptText }];
    if (imageObj) {
      parts.push({
        inlineData: {
          mimeType: imageObj.mimeType,
          data: imageObj.data
        }
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(window.GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts }] })
      }
    );
    const data = await res.json();
    return (
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "No response returned by the AI model."
    );
  }

  return imageObj
    ? `Photo received (${imageObj.mimeType}). Connect window.delightAskAIWithImage or your server AI endpoint to analyze images and solve problems like "${promptText}".`
    : `Message received: "${promptText}". Connect window.delightAskAIWithImage or your server AI endpoint for live replies.`;
}

async function handleSendAi() {
  const typedText = (aiInput?.value || "").trim();
  const currentImage = attachedImage;

  if (!typedText && !currentImage) return;

  const displayUserText = currentImage
    ? (typedText ? `${typedText} [Photo attached]` : "[Photo attached — analyze & answer]")
    : typedText;

  appendAiMessage(displayUserText, "me");
  if (aiInput) aiInput.value = "";
  clearAttachedPhoto();

  const promptForAI =
    typedText ||
    "Carefully examine this image. If there is math (such as 1 + 1), a question, or text on paper, read it accurately and provide the answer clearly.";

  appendAiMessage("Analyzing...", "bot");
  const loadingBubble = aiMsgs?.lastElementChild;

  try {
    const reply = await askMultimodalAI(promptForAI, currentImage);
    loadingBubble?.remove();
    appendAiMessage(reply, "bot");
  } catch (err) {
    loadingBubble?.remove();
    appendAiMessage(err.message || "Could not analyze the image right now.", "bot");
  }
}

aiSend?.addEventListener("click", handleSendAi);
aiInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleSendAi();
  }
});

// Restore saved login session on reload
const savedPhone = localStorage.getItem(SESSION_PHONE_KEY);
if (savedPhone) {
  enterDashboard(savedPhone);
}
