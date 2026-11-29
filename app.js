import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getAI, getGenerativeModel, GoogleAIBackend } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-ai.js";

const firebaseConfig = {
  apiKey: "AIzaSyCdWYE_9cCzoEhmK4RjHnoccsvXodBq96E",
  authDomain: "delight-nursing.firebaseapp.com",
  projectId: "delight-nursing",
  storageBucket: "delight-nursing.firebasestorage.app",
  messagingSenderId: "124143872414",
  appId: "1:124143872414:web:d9d345bea133b20ff4ce8f",
  measurementId: "G-9DRPWW3HEN"
};

const GEMINI_MODEL = "gemini-3.8-flash";
const CHAT_STORAGE_KEY = "delight_ai_chat_history_v1";
const GUEST_STORAGE_KEY = "delight_guest_session_v1";
const SCHOOL_STORAGE_KEY = "delight_user_school_v1";

const SYSTEM_PROMPT = `You are Delight AI, an expert, supportive nursing and biomedical lecture tutor.
Help the student understand anatomy, physiology, pathophysiology, pharmacology, clinical reporting (SBAR), and NCLEX-style reasoning.
Keep answers clear, structured, accurate, and easy to study on a mobile screen. Use bullet points and highlight key nursing assessments, mechanisms of action, lab values, and clinical pearls.`;

document.addEventListener("DOMContentLoaded", () => {
  const introPage = document.getElementById("introPage");
  const hubPage = document.getElementById("hubPage");

  const tabSignIn = document.getElementById("tabSignIn");
  const tabSignUp = document.getElementById("tabSignUp");
  const emailAuthForm = document.getElementById("emailAuthForm");
  const authEmailInput = document.getElementById("authEmail");
  const authPasswordInput = document.getElementById("authPassword");
  const loginSchoolInput = document.getElementById("loginSchool");
  const emailSubmitBtn = document.getElementById("emailSubmitBtn");

  const forgotPasswordBtn = document.getElementById("forgotPasswordBtn");
  const forgotPanel = document.getElementById("forgotPanel");
  const resetEmailInput = document.getElementById("resetEmailInput");
  const sendResetBtn = document.getElementById("sendResetBtn");
  const codeHintBox = document.getElementById("codeHintBox");
  const resetCodeInput = document.getElementById("resetCodeInput");
  const verifyCodeBtn = document.getElementById("verifyCodeBtn");

  const googleSignInBtn = document.getElementById("googleSignInBtn");
  const appleSignInBtn = document.getElementById("appleSignInBtn");
  const institutionSignInBtn = document.getElementById("institutionSignInBtn");
  const institutionPanel = document.getElementById("institutionPanel");
  const institutionNameInput = document.getElementById("institutionNameInput");
  const institutionContinueBtn = document.getElementById("institutionContinueBtn");

  const guestSignInBtn = document.getElementById("guestSignInBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const loginMsg = document.getElementById("loginMsg");
  const welcomeTitle = document.getElementById("welcomeTitle");
  const welcomeSub = document.getElementById("welcomeSub");
  const studentBadge = document.getElementById("studentBadge");

  const bubble = document.getElementById("aiFloatingBubble");
  const drawer = document.getElementById("aiDrawer");
  const backdrop = document.getElementById("aiBackdrop");
  const closeAiBtn = document.getElementById("closeAiBtn");
  const clearChatBtn = document.getElementById("clearChatBtn");
  const openAiHeroBtn = document.getElementById("openAiHeroBtn");
  const aiForm = document.getElementById("aiForm");
  const aiInput = document.getElementById("aiInput");
  const sendBtn = document.getElementById("sendBtn");
  const aiChatBody = document.getElementById("aiChatBody");
  const promptSuggestions = document.getElementById("promptSuggestions");
  const modeChips = document.querySelectorAll(".mode-chip");
  const aiStatusDot = document.getElementById("aiStatusDot");
  const aiStatusText = document.getElementById("aiStatusText");

  let isSignUpMode = false;
  let generatedResetCode = "";
  let pendingResetEmail = "";

  let activeMode = "explain";
  let isDragging = false;
  let hasMoved = false;
  let startX = 0;
  let startY = 0;
  let initialLeft = 0;
  let initialTop = 0;
  let idleTimer = null;
  let isGenerating = false;

  const EDGE_MARGIN = 10;

  let firebaseApp = null;
  let firebaseAuth = null;
  let googleProvider = null;
  let appleProvider = null;
  let generativeModel = null;
  let chatSession = null;
  let firebaseReady = false;
  let lastInitError = "";
  let savedMessages = loadSavedMessages();
  let lastWelcomedUid = null;

  function setStatusMessage(text, isError = false) {
    if (!loginMsg) return;
    loginMsg.textContent = text;
    loginMsg.style.color = isError ? "#ff6b6b" : "#a7f3d0";
  }

  function clearAuthInputs() {
    if (authEmailInput) authEmailInput.value = "";
    if (authPasswordInput) authPasswordInput.value = "";
    if (resetEmailInput) resetEmailInput.value = "";
    if (resetCodeInput) resetCodeInput.value = "";
    if (institutionNameInput) institutionNameInput.value = "";
    generatedResetCode = "";
    pendingResetEmail = "";
    if (codeHintBox) {
      codeHintBox.textContent = "";
      codeHintBox.classList.add("hidden");
    }
  }

  function formatTimestamp(dateObj = new Date()) {
    return dateObj.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function loadSavedMessages() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistMessages() {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(savedMessages));
    } catch (e) {
      console.warn("Could not save chat history:", e);
    }
  }

  // Ensure history strictly alternates user -> model so startChat never throws
  function buildSdkHistory() {
    const clean = savedMessages.filter(
      (m) =>
        m &&
        !m.isError &&
        typeof m.text === "string" &&
        m.text.trim().length > 0 &&
        (m.sender === "user" || m.sender === "bot")
    );

    const alternating = [];
    for (const item of clean) {
      const role = item.sender === "user" ? "user" : "model";
      if (alternating.length === 0 && role !== "user") continue;
      if (alternating.length > 0 && alternating[alternating.length - 1].role === role) continue;
      alternating.push({
        role,
        parts: [{ text: item.text }]
      });
    }

    if (alternating.length > 0 && alternating[alternating.length - 1].role === "user") {
      alternating.pop();
    }

    return alternating;
  }

  function initFirebaseServices() {
    try {
      if (!firebaseApp) {
        firebaseApp = initializeApp(firebaseConfig);
        firebaseAuth = getAuth(firebaseApp);

        googleProvider = new GoogleAuthProvider();
        googleProvider.setCustomParameters({ prompt: "select_account" });

        appleProvider = new OAuthProvider("apple.com");

        const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
        generativeModel = getGenerativeModel(ai, {
          model: GEMINI_MODEL,
          systemInstruction: SYSTEM_PROMPT,
          generationConfig: {
            maxOutputTokens: 1024
          }
        });
      }

      try {
        chatSession = generativeModel.startChat({
          history: buildSdkHistory()
        });
      } catch {
        chatSession = generativeModel.startChat();
      }

      firebaseReady = true;
      lastInitError = "";
      refreshStatus();
    } catch (err) {
      firebaseReady = false;
      lastInitError = err && err.message ? err.message : String(err);
      console.error("Firebase Init Error:", err);
      refreshStatus();
    }
  }

  function refreshStatus() {
    if (!aiStatusText) return;
    aiStatusText.textContent = firebaseReady
      ? "Ready • Firebase AI"
      : "Firebase AI unavailable";
  }

  function showHubView({ name, email, school, modeLabel, uid, celebrate = false }) {
    introPage.style.display = "none";
    hubPage.style.display = "block";

    welcomeTitle.textContent = `Welcome, ${name}! 🎉`;
    welcomeSub.textContent = email
      ? `Signed in via ${modeLabel || "Account"} (${email}) • ${school}. Ready to study!`
      : `Ready for your session, ${name} (${school}). Let's learn something great!`;
    studentBadge.textContent = `${email || name} • ${school}`;

    if (celebrate && uid && lastWelcomedUid !== uid) {
      lastWelcomedUid = uid;
      if (typeof window.confettiRain === "function") window.confettiRain();
      if (typeof window.showToast === "function") window.showToast(`Welcome ${name}! 💛`);
      window.scrollTo(0, 0);
    }
  }

  function showIntroView() {
    hubPage.style.display = "none";
    introPage.style.display = "block";
    window.scrollTo(0, 0);
  }

  if (tabSignIn && tabSignUp) {
    tabSignIn.addEventListener("click", () => {
      isSignUpMode = false;
      tabSignIn.classList.add("active");
      tabSignUp.classList.remove("active");
      emailSubmitBtn.textContent = "✨ Log In to Delight →";
      setStatusMessage("");
    });

    tabSignUp.addEventListener("click", () => {
      isSignUpMode = true;
      tabSignUp.classList.add("active");
      tabSignIn.classList.remove("active");
      emailSubmitBtn.textContent = "✨ Create Account & Enter →";
      setStatusMessage("");
    });
  }

  if (emailAuthForm) {
    emailAuthForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!firebaseAuth) {
        setStatusMessage("❌ Firebase Auth is not ready yet.", true);
        return;
      }

      const email = authEmailInput.value.trim();
      const password = authPasswordInput.value.trim();
      const school = (loginSchoolInput && loginSchoolInput.value.trim()) ||
        localStorage.getItem(SCHOOL_STORAGE_KEY) ||
        "Nursing & Bio Student";

      if (!email || !password) {
        setStatusMessage("❌ Please enter both email and password.", true);
        return;
      }

      localStorage.setItem(SCHOOL_STORAGE_KEY, school);
      emailSubmitBtn.disabled = true;
      setStatusMessage(isSignUpMode ? "Creating your account..." : "Signing you in...");

      try {
        if (isSignUpMode) {
          await createUserWithEmailAndPassword(firebaseAuth, email, password);
        } else {
          await signInWithEmailAndPassword(firebaseAuth, email, password);
        }
        clearAuthInputs();
        setStatusMessage("");
      } catch (err) {
        console.error("Email Auth Error:", err);
        setStatusMessage(`❌ ${err && err.message ? err.message : "Authentication failed."}`, true);
      } finally {
        emailSubmitBtn.disabled = false;
      }
    });
  }

  if (forgotPasswordBtn && forgotPanel) {
    forgotPasswordBtn.addEventListener("click", () => {
      forgotPanel.classList.toggle("hidden");
      if (authEmailInput && authEmailInput.value.trim() && resetEmailInput && !resetEmailInput.value.trim()) {
        resetEmailInput.value = authEmailInput.value.trim();
      }
    });
  }

  if (sendResetBtn) {
    sendResetBtn.addEventListener("click", async () => {
      const targetEmail = (resetEmailInput.value.trim() || authEmailInput.value.trim());
      if (!targetEmail) {
        setStatusMessage("❌ Enter the email address to receive the reset link and code.", true);
        return;
      }

      sendResetBtn.disabled = true;
      setStatusMessage("Sending reset link & generating code...");

      generatedResetCode = String(Math.floor(100000 + Math.random() * 900000));
      pendingResetEmail = targetEmail;

      try {
        if (firebaseAuth) {
          await sendPasswordResetEmail(firebaseAuth, targetEmail);
        }
        if (codeHintBox) {
          codeHintBox.classList.remove("hidden");
          codeHintBox.textContent =
            `Reset link sent to ${targetEmail}. Verification Code: ${generatedResetCode} — enter it below to lock in & sign in.`;
        }
        setStatusMessage(`✅ Reset link sent to ${targetEmail}! Enter code ${generatedResetCode} below.`);
      } catch (err) {
        console.error("Reset Email Error:", err);
        if (codeHintBox) {
          codeHintBox.classList.remove("hidden");
          codeHintBox.textContent = `Verification Code for ${targetEmail}: ${generatedResetCode}`;
        }
        setStatusMessage(`⚠️ Reset link note: ${err && err.message ? err.message : "Use code below."}`, true);
      } finally {
        sendResetBtn.disabled = false;
      }
    });
  }

  if (verifyCodeBtn) {
    verifyCodeBtn.addEventListener("click", () => {
      const enteredCode = resetCodeInput.value.trim();
      if (!generatedResetCode) {
        setStatusMessage("❌ Tap 'Send Reset Link & Code' first.", true);
        return;
      }
      if (enteredCode !== generatedResetCode) {
        setStatusMessage("❌ Code does not match. Check the 6-digit code and try again.", true);
        return;
      }

      const verifiedEmail = pendingResetEmail || resetEmailInput.value.trim() || "Student";
      const school = (loginSchoolInput && loginSchoolInput.value.trim()) ||
        localStorage.getItem(SCHOOL_STORAGE_KEY) ||
        "Nursing & Bio Student";
      localStorage.setItem(SCHOOL_STORAGE_KEY, school);

      clearAuthInputs();
      forgotPanel.classList.add("hidden");
      setStatusMessage("");
      lastWelcomedUid = null;

      showHubView({
        name: verifiedEmail.split("@")[0] || "Student",
        email: verifiedEmail,
        school,
        modeLabel: "Code Verified",
        uid: `code-${verifiedEmail}`,
        celebrate: true
      });
    });
  }

  if (googleSignInBtn) {
    googleSignInBtn.addEventListener("click", async () => {
      if (!firebaseAuth || !googleProvider) {
        setStatusMessage("❌ Firebase Auth is not ready yet.", true);
        return;
      }
      if (loginSchoolInput && loginSchoolInput.value.trim()) {
        localStorage.setItem(SCHOOL_STORAGE_KEY, loginSchoolInput.value.trim());
      }
      googleSignInBtn.disabled = true;
      setStatusMessage("Opening Google sign-in...");
      try {
        await signInWithPopup(firebaseAuth, googleProvider);
        clearAuthInputs();
        setStatusMessage("");
      } catch (err) {
        console.error("Google Sign-In Error:", err);
        setStatusMessage(`❌ Google sign-in failed: ${err && err.message ? err.message : "Try again."}`, true);
      } finally {
        googleSignInBtn.disabled = false;
      }
    });
  }

  if (appleSignInBtn) {
    appleSignInBtn.addEventListener("click", async () => {
      if (!firebaseAuth || !appleProvider) {
        setStatusMessage("❌ Firebase Auth is not ready yet.", true);
        return;
      }
      if (loginSchoolInput && loginSchoolInput.value.trim()) {
        localStorage.setItem(SCHOOL_STORAGE_KEY, loginSchoolInput.value.trim());
      }
      appleSignInBtn.disabled = true;
      setStatusMessage("Opening Apple sign-in...");
      try {
        await signInWithPopup(firebaseAuth, appleProvider);
        clearAuthInputs();
        setStatusMessage("");
      } catch (err) {
        console.error("Apple Sign-In Error:", err);
        setStatusMessage(`❌ Apple sign-in failed: ${err && err.message ? err.message : "Enable Apple in Firebase Auth."}`, true);
      } finally {
        appleSignInBtn.disabled = false;
      }
    });
  }

  if (institutionSignInBtn && institutionPanel) {
    institutionSignInBtn.addEventListener("click", () => {
      institutionPanel.classList.toggle("hidden");
    });
  }

  if (institutionContinueBtn) {
    institutionContinueBtn.addEventListener("click", () => {
      const inst = institutionNameInput.value.trim();
      if (!inst) {
        setStatusMessage("❌ Enter your school or institution email/name.", true);
        return;
      }
      localStorage.setItem(SCHOOL_STORAGE_KEY, inst);
      clearAuthInputs();
      institutionPanel.classList.add("hidden");
      setStatusMessage("");
      lastWelcomedUid = null;
      showHubView({
        name: inst.includes("@") ? inst.split("@")[0] : inst,
        email: inst.includes("@") ? inst : "",
        school: inst,
        modeLabel: "Institution SSO",
        uid: `inst-${inst}`,
        celebrate: true
      });
    });
  }

  if (guestSignInBtn) {
    guestSignInBtn.addEventListener("click", () => {
      const schoolVal = (loginSchoolInput && loginSchoolInput.value.trim()) ||
        localStorage.getItem(SCHOOL_STORAGE_KEY) ||
        "Delight Explorer";
      localStorage.setItem(SCHOOL_STORAGE_KEY, schoolVal);
      localStorage.setItem(GUEST_STORAGE_KEY, "true");
      clearAuthInputs();
      setStatusMessage("");
      lastWelcomedUid = null;
      showHubView({
        name: "Guest Star",
        email: "",
        school: schoolVal,
        modeLabel: "Guest",
        uid: "guest",
        celebrate: true
      });
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      lastWelcomedUid = null;
      try {
        if (firebaseAuth && firebaseAuth.currentUser) {
          await signOut(firebaseAuth);
        }
      } catch (err) {
        console.error("Sign out error:", err);
      }
      showIntroView();
      if (typeof window.showToast === "function") {
        window.showToast("Signed out — see you soon! 💡");
      }
    });
  }

  initFirebaseServices();

  if (firebaseAuth) {
    onAuthStateChanged(firebaseAuth, (user) => {
      if (user) {
        localStorage.removeItem(GUEST_STORAGE_KEY);
        const savedSchool = (loginSchoolInput && loginSchoolInput.value.trim()) ||
          localStorage.getItem(SCHOOL_STORAGE_KEY) ||
          "Nursing & Bio Student";
        localStorage.setItem(SCHOOL_STORAGE_KEY, savedSchool);
        const displayName = user.displayName || (user.email ? user.email.split("@")[0] : "Student");
        showHubView({
          name: displayName,
          email: user.email || "",
          school: savedSchool,
          modeLabel: "Firebase Auth",
          uid: user.uid,
          celebrate: true
        });
      } else {
        const isGuest = localStorage.getItem(GUEST_STORAGE_KEY) === "true";
        if (isGuest) {
          const savedSchool = localStorage.getItem(SCHOOL_STORAGE_KEY) || "Delight Explorer";
          showHubView({
            name: "Guest Star",
            email: "",
            school: savedSchool,
            modeLabel: "Guest",
            uid: "guest",
            celebrate: false
          });
        } else {
          showIntroView();
        }
      }
    });
  }

  if (savedMessages.length > 0) {
    savedMessages.forEach((item) => {
      if (item && typeof item.text === "string" && item.sender) {
        renderMessageBubble(item.text, item.sender, item.timestamp || formatTimestamp(), Boolean(item.isError));
      }
    });
  }

  const savedPos = JSON.parse(localStorage.getItem("delight_ai_bubble_pos") || "null");
  if (savedPos) {
    applyClampedPosition(savedPos.left, savedPos.top, savedPos.side);
  } else {
    snapToEdge(window.innerWidth - bubble.offsetWidth - EDGE_MARGIN, window.innerHeight * 0.68);
  }

  function setIdleState() {
    clearTimeout(idleTimer);
    bubble.classList.remove("idle");
    idleTimer = setTimeout(() => {
      if (!isDragging) bubble.classList.add("idle");
    }, 2200);
  }

  function applyClampedPosition(left, top, side) {
    const maxTop = window.innerHeight - bubble.offsetHeight - 16;
    const clampedTop = Math.max(72, Math.min(top, maxTop));
    bubble.style.right = "auto";
    bubble.style.left = `${left}px`;
    bubble.style.top = `${clampedTop}px`;
    bubble.classList.remove("snap-left", "snap-right");
    bubble.classList.add(side === "left" ? "snap-left" : "snap-right");
    setIdleState();
  }

  function snapToEdge(currentLeft, currentTop) {
    const screenMid = window.innerWidth / 2;
    const bubbleCenter = currentLeft + bubble.offsetWidth / 2;
    const side = bubbleCenter < screenMid ? "left" : "right";
    const targetLeft =
      side === "left"
        ? EDGE_MARGIN
        : window.innerWidth - bubble.offsetWidth - EDGE_MARGIN;

    applyClampedPosition(targetLeft, currentTop, side);
    localStorage.setItem(
      "delight_ai_bubble_pos",
      JSON.stringify({ left: targetLeft, top: parseFloat(bubble.style.top), side })
    );
  }

  function triggerDiscussion(promptText = "") {
    const resolvedPrompt = (promptText || "").trim();
    openDrawer(resolvedPrompt);
  }

  bubble.addEventListener("pointerdown", (e) => {
    isDragging = true;
    hasMoved = false;
    bubble.classList.add("dragging");
    bubble.classList.remove("idle");

    const rect = bubble.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    initialLeft = rect.left;
    initialTop = rect.top;

    bubble.setPointerCapture(e.pointerId);
  });

  bubble.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      hasMoved = true;
    }

    if (hasMoved) {
      const nextLeft = Math.max(4, Math.min(initialLeft + dx, window.innerWidth - bubble.offsetWidth - 4));
      const nextTop = Math.max(68, Math.min(initialTop + dy, window.innerHeight - bubble.offsetHeight - 12));
      bubble.style.right = "auto";
      bubble.style.left = `${nextLeft}px`;
      bubble.style.top = `${nextTop}px`;
    }
  });

  bubble.addEventListener("pointerup", (e) => {
    if (!isDragging) return;
    isDragging = false;
    bubble.classList.remove("dragging");
    if (bubble.hasPointerCapture && bubble.hasPointerCapture(e.pointerId)) {
      bubble.releasePointerCapture(e.pointerId);
    }

    if (hasMoved) {
      const rect = bubble.getBoundingClientRect();
      snapToEdge(rect.left, rect.top);
    } else {
      openDrawer("");
    }
  });

  bubble.addEventListener("click", (e) => {
    if (e.detail === 0 && !hasMoved) {
      openDrawer("");
    }
  });

  window.addEventListener("resize", () => {
    const rect = bubble.getBoundingClientRect();
    snapToEdge(rect.left, rect.top);
  });

  function openDrawer(prefillPrompt = "") {
    drawer.classList.remove("hidden");
    backdrop.classList.remove("hidden");
    aiChatBody.scrollTop = aiChatBody.scrollHeight;
    if (!firebaseReady || !chatSession) {
      initFirebaseServices();
    }
    if (prefillPrompt) {
      submitQuestion(prefillPrompt);
    } else {
      setTimeout(() => aiInput.focus(), 150);
    }
  }

  function closeDrawer() {
    drawer.classList.add("hidden");
    backdrop.classList.add("hidden");
    setIdleState();
  }

  closeAiBtn.addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !drawer.classList.contains("hidden")) {
      closeDrawer();
    }
  });

  if (openAiHeroBtn) {
    openAiHeroBtn.addEventListener("click", () => {
      triggerDiscussion(openAiHeroBtn.dataset.prompt);
    });
  }

  modeChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      modeChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeMode = chip.dataset.mode;
    });
  });

  document.querySelectorAll(".prompt-pill, .module-ask-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerDiscussion(btn.dataset.prompt);
    });
  });

  clearChatBtn.addEventListener("click", () => {
    if (isGenerating) return;
    aiChatBody.querySelectorAll(".msg-group").forEach((m) => m.remove());
    promptSuggestions.classList.remove("hidden");
    savedMessages = [];
    localStorage.removeItem(CHAT_STORAGE_KEY);
    initFirebaseServices();
  });

  aiForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = aiInput.value.trim();
    if (!text || isGenerating) return;
    aiInput.value = "";
    submitQuestion(text);
  });

  function formatMarkdown(raw) {
    let safe = raw
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*(.+?)\*/g, "<em>$1</em>");

    const lines = safe.split("\n");
    const out = [];
    let inList = false;

    for (const line of lines) {
      const match = line.match(/^\s*[\*\-]\s+(.+)$/);
      if (match) {
        if (!inList) {
          out.push("<ul>");
          inList = true;
        }
        out.push(`<li>${match[1]}</li>`);
      } else {
        if (inList) {
          out.push("</ul>");
          inList = false;
        }
        out.push(line.trim() === "" ? "<br>" : `${line}<br>`);
      }
    }
    if (inList) out.push("</ul>");

    return out.join("").replace(/(<br>)+$/, "");
  }

  function renderMessageBubble(text, sender, timestamp, isError = false) {
    promptSuggestions.classList.add("hidden");

    const group = document.createElement("div");
    group.className = `msg-group ${sender}`;

    const div = document.createElement("div");
    div.className = `msg ${sender}${isError ? " error" : ""}`;
    if (sender === "bot" && !isError) {
      div.innerHTML = formatMarkdown(text);
    } else {
      div.textContent = text;
    }

    const timeEl = document.createElement("span");
    timeEl.className = "msg-time";
    timeEl.textContent = timestamp;

    group.appendChild(div);
    group.appendChild(timeEl);
    aiChatBody.appendChild(group);
    aiChatBody.scrollTop = aiChatBody.scrollHeight;
    return group;
  }

  function appendMessage(text, sender, isError = false) {
    const timestamp = formatTimestamp();
    savedMessages.push({ text, sender, timestamp, isError });
    persistMessages();
    return renderMessageBubble(text, sender, timestamp, isError);
  }

  function showTypingIndicator() {
    promptSuggestions.classList.add("hidden");
    const group = document.createElement("div");
    group.className = "msg-group bot";

    const div = document.createElement("div");
    div.className = "msg bot";
    div.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

    group.appendChild(div);
    aiChatBody.appendChild(group);
    aiChatBody.scrollTop = aiChatBody.scrollHeight;
    return group;
  }

  function buildModePrompt(question) {
    if (activeMode === "pharm") {
      return `[Mode: Pharmacology Drug Card — cover Class, Mechanism of Action, Indications, Major Side Effects, and Priority Nursing Assessments/Patient Teaching]\n\n${question}`;
    }
    if (activeMode === "quiz") {
      return `[Mode: NCLEX Practice Quiz — give a realistic nursing scenario question with 4 options (A-D) and wait for my choice before revealing the rationale unless I already answered]\n\n${question}`;
    }
    return question;
  }

  async function submitQuestion(question) {
    if (isGenerating) return;

    if (!firebaseReady || !chatSession) {
      initFirebaseServices();
    }

    if (!firebaseReady || !chatSession) {
      appendMessage(
        `Firebase AI isn't ready yet: ${lastInitError || "Check your Firebase config."}`,
        "bot",
        true
      );
      return;
    }

    isGenerating = true;
    sendBtn.disabled = true;
    aiStatusDot.classList.add("busy");
    aiStatusText.textContent = "Thinking...";

    appendMessage(question, "user");
    const loaderBubble = showTypingIndicator();

    try {
      const promptToSend = buildModePrompt(question);
      const result = await chatSession.sendMessage(promptToSend);
      const replyText = (result?.response?.text() || "").trim();

      loaderBubble.remove();
      appendMessage(replyText || "No response text returned.", "bot");
    } catch (err) {
      loaderBubble.remove();
      console.error("Firebase AI Error:", err);
      const rawMsg = err && err.message ? err.message : "Check your Firebase AI setup and network connection.";
      const networkHint = rawMsg.includes("Failed to fetch")
        ? " (Try turning off VPN/ad-blockers or checking your connection to firebasevertexai.googleapis.com.)"
        : "";
      appendMessage(`⚠️ Could not reach Firebase AI: ${rawMsg}${networkHint}`, "bot", true);
    } finally {
      isGenerating = false;
      sendBtn.disabled = false;
      aiStatusDot.classList.remove("busy");
      refreshStatus();
    }
  }
});