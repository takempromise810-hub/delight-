import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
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

const SYSTEM_PROMPT = `You are Delight AI, an expert, supportive nursing and biomedical lecture tutor.
Help the student understand anatomy, physiology, pathophysiology, pharmacology, clinical reporting (SBAR), and NCLEX-style reasoning.
Keep answers clear, structured, accurate, and easy to study on a mobile screen. Use bullet points and highlight key nursing assessments, mechanisms of action, lab values, and clinical pearls.`;

document.addEventListener("DOMContentLoaded", () => {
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
  let generativeModel = null;
  let chatSession = null;
  let firebaseReady = false;
  let lastInitError = "";
  let savedMessages = loadSavedMessages();

  function formatTimestamp(dateObj = new Date()) {
    return dateObj.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function loadSavedMessages() {
    try {
      return JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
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

  function buildSdkHistory() {
    return savedMessages
      .filter((m) => !m.isError)
      .map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text }]
      }));
  }

  function initFirebaseAI() {
    try {
      if (!firebaseApp) {
        firebaseApp = initializeApp(firebaseConfig);
        const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
        generativeModel = getGenerativeModel(ai, {
          model: GEMINI_MODEL,
          systemInstruction: SYSTEM_PROMPT,
          generationConfig: {
            maxOutputTokens: 1024
          }
        });
      }
      chatSession = generativeModel.startChat({
        history: buildSdkHistory()
      });
      firebaseReady = true;
      lastInitError = "";
      refreshStatus();
    } catch (err) {
      firebaseReady = false;
      lastInitError = err && err.message ? err.message : String(err);
      console.error("Firebase AI Init Error:", err);
      aiStatusText.textContent = "Firebase AI unavailable";
    }
  }

  function refreshStatus() {
    aiStatusText.textContent = firebaseReady
      ? "Ready • Firebase AI"
      : "Firebase AI unavailable";
  }

  initFirebaseAI();

  if (savedMessages.length > 0) {
    savedMessages.forEach((item) => {
      renderMessageBubble(item.text, item.sender, item.timestamp, item.isError);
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
      // Tapping the yellow AI bubble opens the AI dashboard directly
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

  openAiHeroBtn.addEventListener("click", () => {
    triggerDiscussion(openAiHeroBtn.dataset.prompt);
  });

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
    initFirebaseAI();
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
      initFirebaseAI();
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
      const msg = err && err.message ? err.message : "Check your Firebase AI setup and network connection.";
      appendMessage(`⚠️ Could not reach Firebase AI: ${msg}`, "bot", true);
    } finally {
      isGenerating = false;
      sendBtn.disabled = false;
      aiStatusDot.classList.remove("busy");
      refreshStatus();
    }
  }
});
