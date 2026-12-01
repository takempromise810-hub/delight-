// app.js — Complete modular code for DELIGHT:
// 1) Auth / Session shell & password visibility toggle
// 2) Long-press #magicBtn -> Menu -> Professional Features hub
// 3) Delight Dictionary (offline medical terms + optional AI Deep Dive)
// 4) Delight Doctor (interactive clinical case dialogue + weight-based dose math)

const OFFLINE_MEDICAL_DICTIONARY = {
  "vomitus": {
    term: "Vomitus",
    definition: "Material ejected from the stomach through the mouth during vomiting (emesis).",
    whereFound: "Clinical notes, gastroenterology, emergency/pediatric assessments, and nursing charts.",
    whenUsed: "Used when documenting gastric contents (e.g., bilious, bloody/hematemesis, or undigested food) or describing vomited matter.",
    explanation: "Helps clinicians distinguish upper GI bleeding, pyloric obstruction, or medication/toxin irritation based on appearance and timing."
  },
  "sickle cell anemia": {
    term: "Sickle Cell Anemia",
    definition: "An inherited hemoglobin disorder (typically homozygous HbSS) where abnormal hemoglobin S polymerizes under low oxygen, causing red blood cells to stiffen into a sickle shape.",
    whereFound: "Hematology, pediatrics, emergency medicine (vaso-occlusive crises), and genetics.",
    whenUsed: "Used when discussing chronic hemolytic anemia, acute pain crises, splenic sequestration, infection risk, or hydroxyurea/hydration care.",
    explanation: "Sickled cells obstruct microcirculation and break down early, leading to anemia, jaundice, acute pain, and organ vulnerability."
  },
  "meningitis": {
    term: "Meningitis",
    definition: "Inflammation of the meninges—the protective membranes surrounding the brain and spinal cord.",
    whereFound: "Infectious diseases, neurology, emergency medicine, and lumbar puncture / CSF workups.",
    whenUsed: "Used when evaluating fever, headache, neck stiffness (nuchal rigidity), photophobia, or altered mental status.",
    explanation: "Can be bacterial, viral, or fungal; prompt clinical assessment, targeted diagnostics, and timely antimicrobial therapy are critical in suspected acute bacterial cases."
  },
  "edema": {
    term: "Edema",
    definition: "Excess accumulation of interstitial fluid in body tissues causing visible swelling.",
    whereFound: "Cardiology, nephrology, hepatology, pharmacology (diuretics), and physical exams.",
    whenUsed: "Used when noting peripheral pitting swelling, pulmonary crackles, or fluid shifts linked to low plasma oncotic pressure (e.g., low albumin) or elevated hydrostatic pressure.",
    explanation: "Reflects an imbalance in Starling forces across capillaries or impaired lymphatic/renal fluid handling."
  }
};

// Connect this to your existing Delight AI function in the app.
async function callDelightAI(promptText) {
  if (typeof window.delightAskAI === "function") {
    return await window.delightAskAI(promptText);
  }
  if (!navigator.onLine) {
    throw new Error("You are currently offline. Local dictionary entries still work.");
  }
  return "AI connector hook ready: set window.delightAskAI(promptText) to connect live responses from Delight's AI.";
}

// --- DOM References ---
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
const openProHubBtn = document.getElementById("openProHubBtn");
const proBackToMenuBtn = document.getElementById("proBackToMenuBtn");
const proCloseAllBtn = document.getElementById("proCloseAllBtn");

const proHubView = document.getElementById("proFeaturesHubView");
const dictView = document.getElementById("delightDictionaryView");
const docView = document.getElementById("delightDoctorView");

const openDictBtn = document.getElementById("openDelightDictionaryBtn");
const openDocBtn = document.getElementById("openDelightDoctorBtn");
const dictBackBtn = document.getElementById("dictBackBtn");
const docBackBtn = document.getElementById("docBackBtn");

const dictSearchInput = document.getElementById("dictSearchInput");
const dictAiExpandBtn = document.getElementById("dictAiExpandBtn");
const dictResultCard = document.getElementById("dictResultCard");
const dictNetworkBadge = document.getElementById("dictNetworkBadge");

const doseWeightInput = document.getElementById("doseWeightKg");
const doseMgKgInput = document.getElementById("doseMgPerKg");
const doseFreqInput = document.getElementById("doseFreqPerDay");
const doseOutput = document.getElementById("doseOutput");

const docChatLog = document.getElementById("docChatLog");
const docChatForm = document.getElementById("docChatForm");
const docChatInput = document.getElementById("docChatInput");
const docResetBtn = document.getElementById("docResetBtn");

// --- Session & Login Helpers ---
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
  hideAllProViews();
  closeMenuDrawer();
  setAuthenticatedState("");
});

// Restore saved local session if present
const savedEmail = localStorage.getItem(SESSION_KEY);
if (savedEmail) {
  setAuthenticatedState(savedEmail);
}

// --- Navigation & Menu Helpers ---
function hideAllProViews() {
  [proHubView, dictView, docView].forEach((el) => el?.classList.add("hidden"));
}

function openMenuDrawer() {
  menuDrawer?.classList.remove("hidden");
  if (typeof window.openDelightMenu === "function") {
    window.openDelightMenu();
  }
  document.getElementById("professionalFeaturesMenuSection")?.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}

function closeMenuDrawer() {
  menuDrawer?.classList.add("hidden");
}

function showProHub() {
  closeMenuDrawer();
  hideAllProViews();
  proHubView?.classList.remove("hidden");
}

function showDelightDictionary() {
  closeMenuDrawer();
  hideAllProViews();
  dictView?.classList.remove("hidden");
  updateNetworkBadge();
  renderDictionaryLookup(dictSearchInput?.value || "");
}

function showDelightDoctor() {
  closeMenuDrawer();
  hideAllProViews();
  docView?.classList.remove("hidden");
  if (docChatLog && docChatLog.children.length === 0) {
    startNewCaseSimulation();
  }
}

openMenuBtn?.addEventListener("click", openMenuDrawer);
closeMenuBtn?.addEventListener("click", closeMenuDrawer);

menuDrawer?.addEventListener("click", (e) => {
  if (e.target === menuDrawer) {
    closeMenuDrawer();
  }
});

// --- Long-Press on #magicBtn ---
let longPressTimer = null;
let triggeredLongPress = false;
const LONG_PRESS_MS = 550;

function startLongPress() {
  triggeredLongPress = false;
  clearTimeout(longPressTimer);
  longPressTimer = setTimeout(() => {
    triggeredLongPress = true;
    openMenuDrawer();
  }, LONG_PRESS_MS);
}

function cancelLongPress() {
  clearTimeout(longPressTimer);
}

magicBtn?.addEventListener("pointerdown", startLongPress);
magicBtn?.addEventListener("pointerup", cancelLongPress);
magicBtn?.addEventListener("pointerleave", cancelLongPress);
magicBtn?.addEventListener("pointercancel", cancelLongPress);

magicBtn?.addEventListener("click", async () => {
  if (triggeredLongPress) {
    triggeredLongPress = false;
    return;
  }
  if (typeof window.onDelightMagicTap === "function") {
    window.onDelightMagicTap();
  } else {
    openMenuDrawer();
  }
});

openProHubBtn?.addEventListener("click", showProHub);
proBackToMenuBtn?.addEventListener("click", () => {
  hideAllProViews();
  openMenuDrawer();
});
proCloseAllBtn?.addEventListener("click", hideAllProViews);

openDictBtn?.addEventListener("click", showDelightDictionary);
openDocBtn?.addEventListener("click", showDelightDoctor);
dictBackBtn?.addEventListener("click", showProHub);
docBackBtn?.addEventListener("click", showProHub);

// --- Delight Dictionary (Offline + AI Deep Dive) ---
function updateNetworkBadge() {
  if (!dictNetworkBadge) return;
  const online = navigator.onLine;
  dictNetworkBadge.textContent = online ? "Offline + AI Online" : "Offline Mode";
}

window.addEventListener("online", updateNetworkBadge);
window.addEventListener("offline", updateNetworkBadge);

function findOfflineEntry(rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return null;
  if (OFFLINE_MEDICAL_DICTIONARY[q]) return OFFLINE_MEDICAL_DICTIONARY[q];

  const matchKey = Object.keys(OFFLINE_MEDICAL_DICTIONARY).find(
    (k) => k.includes(q) || OFFLINE_MEDICAL_DICTIONARY[k].definition.toLowerCase().includes(q)
  );
  return matchKey ? OFFLINE_MEDICAL_DICTIONARY[matchKey] : null;
}

function renderDictionaryLookup(query) {
  if (!dictResultCard) return;
  const trimmed = query.trim();
  if (!trimmed) {
    dictResultCard.innerHTML = `<p class="pro-muted">Search a medical term such as <strong>vomitus</strong>, <strong>sickle cell anemia</strong>, <strong>meningitis</strong>, or <strong>edema</strong>.</p>`;
    return;
  }

  const entry = findOfflineEntry(trimmed);
  if (entry) {
    dictResultCard.innerHTML = `
      <h3 style="margin:0 0 8px;color:#00D2FF;">${entry.term}</h3>
      <p style="margin:0 0 8px;"><strong>Definition:</strong> ${entry.definition}</p>
      <p style="margin:0 0 8px;"><strong>Where Found:</strong> ${entry.whereFound}</p>
      <p style="margin:0 0 8px;"><strong>When Used:</strong> ${entry.whenUsed}</p>
      <p style="margin:0;"><strong>Explanation:</strong> ${entry.explanation}</p>
    `;
  } else {
    dictResultCard.innerHTML = `
      <p class="pro-muted" style="margin:0 0 8px;">No local offline match for "<strong>${trimmed}</strong>" yet.</p>
      <p class="pro-muted" style="margin:0;">Tap <strong>AI Deep Dive</strong> above to look up a medical definition when online.</p>
    `;
  }
}

dictSearchInput?.addEventListener("input", (e) => {
  renderDictionaryLookup(e.target.value);
});

dictAiExpandBtn?.addEventListener("click", async () => {
  const term = (dictSearchInput?.value || "").trim();
  if (!term) {
    renderDictionaryLookup("");
    return;
  }
  renderDictionaryLookup(term);
  const aiBox = document.createElement("div");
  aiBox.style.marginTop = "10px";
  aiBox.style.paddingTop = "10px";
  aiBox.style.borderTop = "1px solid rgba(255,255,255,0.12)";
  aiBox.innerHTML = `<span class="pro-muted">Consulting Delight AI for "${term}"...</span>`;
  dictResultCard?.appendChild(aiBox);

  try {
    const prompt = `Act strictly as a medical dictionary study assistant for the term "${term}". Provide: 1) Definition, 2) Where it is clinically found/used, 3) Clear educational explanation. Keep it accurate and concise.`;
    const reply = await callDelightAI(prompt);
    aiBox.innerHTML = `<strong style="color:#FF2A85;">Delight AI Note:</strong><div style="margin-top:4px;white-space:pre-wrap;">${reply}</div>`;
  } catch (err) {
    aiBox.innerHTML = `<span class="pro-muted">${err.message || "Could not fetch AI explanation right now."}</span>`;
  }
});

// --- Delight Doctor (Interactive Case Simulation + Dose Math) ---
let caseHistory = [];

function appendDoctorMessage(role, text) {
  if (!docChatLog) return;
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role === "student" ? "student" : "doctor"}`;
  bubble.textContent = text;
  docChatLog.appendChild(bubble);
  docChatLog.scrollTop = docChatLog.scrollHeight;
}

function startNewCaseSimulation() {
  if (!docChatLog) return;
  docChatLog.innerHTML = "";
  caseHistory = [];

  const opening =
    "Welcome to Delight Doctor (Study Case Mode).\n" +
    "A patient arrives with fever, severe headache, and stiff neck. Ask about history/symptoms, request physical exam steps or lab/diagnostic tests, report the findings you want to test, or propose a working diagnosis and management plan.";

  caseHistory.push({ role: "assistant", content: opening });
  appendDoctorMessage("doctor", opening);
}

docResetBtn?.addEventListener("click", startNewCaseSimulation);

docChatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const userMsg = (docChatInput?.value || "").trim();
  if (!userMsg) return;

  docChatInput.value = "";
  caseHistory.push({ role: "user", content: userMsg });
  appendDoctorMessage("student", userMsg);

  const thinkingBubble = document.createElement("div");
  thinkingBubble.className = "chat-bubble doctor pro-muted";
  thinkingBubble.textContent = "Delight Doctor is reviewing your clinical step...";
  docChatLog?.appendChild(thinkingBubble);
  docChatLog.scrollTop = docChatLog.scrollHeight;

  try {
    const transcript = caseHistory
      .slice(-8)
      .map((m) => `${m.role === "user" ? "Student" : "Delight Doctor"}: ${m.content}`)
      .join("\n");

    const prompt = [
      "You are Delight Doctor, an interactive clinical case tutor for medical/nursing students.",
      "Conduct a realistic back-and-forth consultation: respond to history questions, give expected physical exam or lab/diagnostic findings when asked or ordered, evaluate the student's reasoning/diagnosis (such as meningitis when supported by findings), and explain general drug classes, administration routes, and dosing principles clearly for learning.",
      "Always keep the tone educational and concise, and remind that real clinical care requires licensed supervision.",
      "",
      transcript,
      "Delight Doctor:"
    ].join("\n");

    const reply = await callDelightAI(prompt);
    thinkingBubble.remove();
    caseHistory.push({ role: "assistant", content: reply });
    appendDoctorMessage("doctor", reply);
  } catch (err) {
    thinkingBubble.remove();
    appendDoctorMessage("doctor", err.message || "Unable to reach Delight AI right now.");
  }
});

// Deterministic weight-based dose math (mg/kg)
function updateDoseCalculation() {
  if (!doseOutput) return;
  const weightKg = parseFloat(doseWeightInput?.value);
  const mgPerKg = parseFloat(doseMgKgInput?.value);
  const freqPerDay = Math.max(1, parseInt(doseFreqInput?.value, 10) || 1);

  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(mgPerKg) || mgPerKg <= 0) {
    doseOutput.textContent = "Enter weight (kg) and mg/kg to calculate dose.";
    return;
  }

  const totalMg = weightKg * mgPerKg;
  const perDoseMg = totalMg / freqPerDay;

  doseOutput.textContent =
    `Total: ${totalMg.toFixed(1)} mg/day  •  Per dose (${freqPerDay}x/day): ${perDoseMg.toFixed(1)} mg`;
}

[doseWeightInput, doseMgKgInput, doseFreqInput].forEach((input) => {
  input?.addEventListener("input", updateDoseCalculation);
});
