const STORAGE_KEY = "wow_alliance_tracker_v3";
const PIN_STORAGE_KEY = "wow_alliance_pin_v1";
const ADMIN_SESSION_KEY = "wow_alliance_admin_session_v1";
const UI_STATE_KEY = "wow_alliance_ui_state_v1";
const IMPORT_DRAFT_KEY = "wow_alliance_import_draft_v1";
const EDITOR_DRAFT_KEY = "wow_alliance_editor_draft_v1";
const SUG_DRAFT_KEY = "wow_alliance_sug_draft_v1";
const PASSCODES_STORAGE_KEY = "wow_alliance_passcodes_v1";
const CUSTOM_HEROES_KEY = "wow_alliance_custom_heroes_v1";
const SUGGESTIONS_STORAGE_KEY = "wow_alliance_suggestions_v1";
const VOTED_SUG_STORAGE_KEY = "wow_alliance_sug_votes_v2";
const VOTER_ID_STORAGE_KEY = "wow_alliance_voter_id_v1";
const GEMINI_KEY_STORAGE = "wow_alliance_gemini_key";
const ENGINE_STORAGE_KEY = "wow_alliance_imp_engine_v1";
const IMP_NOTE_DRAFT_KEY = "wow_alliance_imp_note_v1";
const DEFAULT_PIN = "2026";

const POLL_HEROES = ["Renee", "Mia", "Hendrick", "Gatot", "Norah", "Reina", "Patrick"];
const HERO_LEGEND = [
  { gen: "S1",  inf: "Natalia / Jeronimo", lan: "Molly",   mm: "Zinman" },
  { gen: "S2",  inf: "Flint",              lan: "Philly",  mm: "Alonso" },
  { gen: "S3",  inf: "Logan",              lan: "Mia",     mm: "Greg" },
  { gen: "S4",  inf: "Ahmose",             lan: "Reina",   mm: "Lynn" },
  { gen: "S5",  inf: "Hector",             lan: "Norah",   mm: "Gwen" },
  { gen: "S6",  inf: "Wu Ming",            lan: "Renee",   mm: "Wayne" },
  { gen: "S7",  inf: "Edith",              lan: "Gordon",  mm: "Bradley" },
  { gen: "S8",  inf: "Gatot",              lan: "Sonya",   mm: "Hendrick" },
  { gen: "S9",  inf: "Magnus",             lan: "Fred",    mm: "Shura" },
  { gen: "S10", inf: "Gregory",            lan: "Freya",   mm: "Blanchette" },
  { gen: "S11", inf: "Eleonora",           lan: "Lloyd",   mm: "Rufus" },
  { gen: "S12", inf: "Hervor",             lan: "Karol",   mm: "Ligeia" },
  { gen: "S13", inf: "Gisela",             lan: "Flora",   mm: "Vulcanus" },
  { gen: "Epic", inf: "Sergey / Patrick",  lan: "Jessie / Walis Bokan", mm: "Bahiti / Gina / Jasser / Seo-yoon / Ling Xue" }
];
const HERO_ALIASES = {
  hendrik: "Hendrick",
  nora: "Norah",
  gato: "Gatot",
  xura: "Shura",
  nameless: "Wu Ming",
  lyon: "Lynn",
  seoyoon: "Seo-yoon",
  "seo-yoon": "Seo-yoon"
};
const BASE_HEROES = [
  "Renee", "Mia", "Hendrick", "Gatot", "Norah", "Reina", "Patrick",
  "Jessie/Jasser/Seo", "Blanchette", "Gordon", "Zinman", "Edith", "Ahmose", "Bradley", "Philly",
  "Natalia", "Jeronimo", "Molly", "Flint", "Alonso", "Logan", "Greg", "Lynn",
  "Hector", "Gwen", "Wu Ming", "Wayne", "Sonya", "Magnus", "Fred", "Shura",
  "Gregory", "Freya", "Eleonora", "Lloyd", "Rufus", "Hervor", "Karol", "Ligeia",
  "Gisela", "Flora", "Vulcanus", "Jessie", "Jasser", "Seo-yoon", "Gina", "Sergey", "Bahiti"
];

function canonicalHeroName(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const low = s.toLowerCase();
  if (HERO_ALIASES[low]) return HERO_ALIASES[low];
  const exact = ALL_HEROES.find(h => h.toLowerCase() === low);
  return exact || s;
}

function hasHeroVal(v) {
  return v === "Yes" || /^[1-5]★$/.test(String(v || ""));
}

function heroStarsNum(v) {
  const m = String(v || "").match(/^([1-5])★$/);
  if (m) return parseInt(m[1], 10);
  return v === "Yes" ? 5 : 0;
}

function fmtHeroTag(name, val) {
  if (/^[1-5]★$/.test(String(val || ""))) return `${name} ${val}`;
  return name;
}

function parseDetectedHeroesText(txt) {
  const out = [];
  for (const part of String(txt || "").split(/[,;]+/)) {
    const s = part.trim();
    if (!s) continue;
    const m = s.match(/^(.+?)\s+([1-5])\s*[★*]?$/);
    if (m) {
      out.push({ name: canonicalHeroName(m[1]), stars: parseInt(m[2], 10) });
    } else {
      out.push({ name: canonicalHeroName(s), stars: 0 });
    }
  }
  return out;
}

function fmtDetectedHeroesText(arr) {
  if (!Array.isArray(arr) || !arr.length) return "";
  return arr.map(h => h.stars >= 1 && h.stars <= 5 ? `${h.name} ${h.stars}★` : h.name).join(", ");
}
let customHeroes = loadLocalCustomHeroes();
let ALL_HEROES = [...BASE_HEROES];

function loadLocalCustomHeroes() {
  try {
    const arr = JSON.parse(localStorage.getItem(CUSTOM_HEROES_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function rebuildHeroList() {
  const seen = new Set(BASE_HEROES.map(h => h.toLowerCase()));
  const merged = [...BASE_HEROES];
  for (const h of customHeroes) {
    const clean = String(h || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      merged.push(clean);
    }
  }
  ALL_HEROES = merged;
  initDropdowns();
  // Refresh hero checkboxes in Add/Edit tab
  const edGrid = document.getElementById("edHeroesGrid");
  if (edGrid) {
    const checked = new Set(Array.from(document.querySelectorAll('input[name="edHero"]:checked')).map(c => c.value));
    edGrid.innerHTML = ALL_HEROES.map(h =>
      `<label class="check-pill"><input type="checkbox" name="edHero" value="${esc(h)}" ${checked.has(h) ? "checked" : ""} /> ${esc(h)}</label>`
    ).join("");
  }
}
const SVS_SLOTS = ["12-13", "13-14", "14-15", "15-16", "16-17"];
const RANK_ORDER = { R5: 1, R4: 2, R3: 3, R2: 4, R1: 5, Sheet: 6 };
const RANK_META = {
  R5: { label: "R5 · Leader", desc: "Alliance Leader" },
  R4: { label: "R4 · Da Bosses", desc: "Officers" },
  R3: { label: "R3 · Da Grunts", desc: "Core Members" },
  R2: { label: "R2 · Da Fodder", desc: "Members" },
  R1: { label: "R1 · Da Forgot", desc: "R1 / Alts" },
  Sheet: { label: "Sheet Only", desc: "In Google Sheet, not in roster screenshots" }
};

let players = loadPlayers();
let useLiveApi = false;
let liveClaimedIds = new Set();
let sessionAdminPin = "";
let selfVerifiedPasscode = "";
let isUnlocked = false;
let pendingProtectedAction = null;
let activeRankFilter = "ALL";
let activeHeroView = "by-hero";
let activeHeroChip = "Renee";
let activeTroopFilter = "ALL";
let activeSvsSlot = "ALL";
let activeSvsMonth = currentMonthIso();
let activeSugFilter = "ALL";
let suggestions = loadLocalSuggestions();
let currentModalPlayerId = null;

// Screenshot Importer state (restored from draft if user switched apps)
let uploadedFiles = [];
let extractedRows = loadImportDraft();

function saveAdminSession(pin) {
  if (!pin) {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    return;
  }
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({ pin, ts: Date.now() }));
}

function restoreAdminSession() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || "null");
    if (raw && raw.pin && Date.now() - raw.ts < 12 * 60 * 60 * 1000) {
      sessionAdminPin = raw.pin;
      isUnlocked = true;
    }
  } catch (e) {}
}

function saveUiTab(tabName) {
  try { localStorage.setItem(UI_STATE_KEY, JSON.stringify({ tab: tabName })); } catch (e) {}
}

function restoreUiTab() {
  try {
    const raw = JSON.parse(localStorage.getItem(UI_STATE_KEY) || "null");
    return raw && raw.tab ? raw.tab : "overview";
  } catch (e) { return "overview"; }
}

function saveImportDraft() {
  try { localStorage.setItem(IMPORT_DRAFT_KEY, JSON.stringify(extractedRows)); } catch (e) {}
}

function loadImportDraft() {
  try {
    const arr = JSON.parse(localStorage.getItem(IMPORT_DRAFT_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function saveEditorDraft() {
  try {
    const draft = {
      id: document.getElementById("edId").value,
      name: document.getElementById("edName").value,
      playerId: document.getElementById("edPlayerId").value,
      rank: document.getElementById("edRank").value,
      power: document.getElementById("edPower").value,
      fc: document.getElementById("edFc").value,
      svsStatus: document.getElementById("edSvsStatus").value,
      tInf: document.getElementById("edTInf").value,
      tLan: document.getElementById("edTLan").value,
      tMm: document.getElementById("edTMm").value,
      infCamp: document.getElementById("edInfCamp").value,
      lanCamp: document.getElementById("edLanCamp").value,
      mmCamp: document.getElementById("edMmCamp").value,
      notes: document.getElementById("edNotes").value,
      heroes: Array.from(document.querySelectorAll('input[name="edHero"]:checked')).map(c => c.value),
      slots: Array.from(document.querySelectorAll('input[name="edSlot"]:checked')).map(c => c.value)
    };
    localStorage.setItem(EDITOR_DRAFT_KEY, JSON.stringify(draft));
  } catch (e) {}
}

function restoreEditorDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(EDITOR_DRAFT_KEY) || "null");
    if (!d) return false;
    if (!d.id && !d.name && !d.playerId && !d.power && !d.notes) return false;
    document.getElementById("edId").value = d.id || "";
    document.getElementById("editorSelectExisting").value = d.id || "";
    document.getElementById("edName").value = d.name || "";
    document.getElementById("edPlayerId").value = d.playerId || "";
    document.getElementById("edRank").value = d.rank || "R3";
    document.getElementById("edPower").value = d.power || "";
    document.getElementById("edFc").value = d.fc || "";
    document.getElementById("edSvsStatus").value = d.svsStatus || "";
    document.getElementById("edTInf").value = d.tInf || "";
    document.getElementById("edTLan").value = d.tLan || "";
    document.getElementById("edTMm").value = d.tMm || "";
    document.getElementById("edInfCamp").value = d.infCamp || "";
    document.getElementById("edLanCamp").value = d.lanCamp || "";
    document.getElementById("edMmCamp").value = d.mmCamp || "";
    document.getElementById("edNotes").value = d.notes || "";
    const hSet = new Set(d.heroes || []);
    document.querySelectorAll('input[name="edHero"]').forEach(cb => { cb.checked = hSet.has(cb.value); });
    const sSet = new Set(d.slots || []);
    document.querySelectorAll('input[name="edSlot"]').forEach(cb => { cb.checked = sSet.has(cb.value); });
    toggleEdSvsWrap();
    return true;
  } catch (e) { return false; }
}

function clearEditorDraft() {
  localStorage.removeItem(EDITOR_DRAFT_KEY);
}

function saveSugDraft() {
  try {
    localStorage.setItem(SUG_DRAFT_KEY, JSON.stringify({
      category: document.getElementById("sugCategory").value,
      anon: document.getElementById("sugAnonymous").checked,
      gameId: document.getElementById("sugGameId").value,
      message: document.getElementById("sugMessage").value
    }));
  } catch (e) {}
}

function restoreSugDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(SUG_DRAFT_KEY) || "null");
    if (!d) return;
    if (d.category) document.getElementById("sugCategory").value = d.category;
    document.getElementById("sugAnonymous").checked = d.anon !== false;
    document.getElementById("sugVerifyRow").classList.toggle("hidden", d.anon !== false);
    if (d.gameId) document.getElementById("sugGameId").value = d.gameId;
    if (d.message) document.getElementById("sugMessage").value = d.message;
  } catch (e) {}
}

async function apiFetch(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (sessionAdminPin) headers["X-Admin-Pin"] = sessionAdminPin;
  const resp = await fetch(`/api/${path}`, { ...opts, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.error || `Request failed (${resp.status})`);
  return data;
}

let lastLiveSync = 0;

async function syncFromLiveApi(force = false) {
  const now = Date.now();
  if (!force && lastLiveSync && now - lastLiveSync < 15000) return useLiveApi;
  try {
    const resp = await fetch("/api/players", { cache: "no-store" });
    if (!resp.ok) return false;
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("application/json")) return false;
    const data = await resp.json();
    if (Array.isArray(data.players)) {
      useLiveApi = true;
      lastLiveSync = Date.now();
      players = data.players;
      liveClaimedIds = new Set((data.claimedIds || []).map(Number));
      if (Array.isArray(data.customHeroes)) {
        customHeroes = data.customHeroes;
        rebuildHeroList();
      }
      renderAll();
      return true;
    }
  } catch (e) {}
  return false;
}

function isPlayerClaimed(playerId) {
  if (useLiveApi) return liveClaimedIds.has(Number(playerId));
  return !!loadPasscodes()[String(playerId)];
}

function getPin() {
  return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
}

function loadPlayers() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(window.INITIAL_PLAYERS || []));
}

function savePlayers() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
}

function fmtPower(m) {
  if (!m || m <= 0) return "—";
  if (m >= 1000) return (m / 1000).toFixed(2).replace(/\.?0+$/, "") + "B";
  return Number(m).toFixed(1).replace(/\.0$/, "") + "M";
}

function fmtPowerInput(m) {
  if (!m || m <= 0) return "";
  if (m >= 1000) return (m / 1000).toFixed(2).replace(/\.?0+$/, "") + "B";
  return Number(m).toFixed(1).replace(/\.0$/, "") + "M";
}

function parsePowerInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return 0;
  const bMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*B$/i);
  if (bMatch) return Math.round(parseFloat(bMatch[1].replace(",", ".")) * 1000 * 10) / 10;
  const mMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*M$/i);
  if (mMatch) return Math.round(parseFloat(mMatch[1].replace(",", ".")) * 10) / 10;
  const num = parseFloat(s.replace(",", "."));
  return Number.isFinite(num) && num > 0 ? Math.round(num * 10) / 10 : 0;
}

function fcNum(fc) {
  const m = String(fc || "").match(/FC(\d+)/i);
  return m ? parseInt(m[1], 10) : 0;
}

function countMaxHeroes(p, list = ALL_HEROES) {
  const h = p.heroes || {};
  return list.filter(k => hasHeroVal(h[k])).length;
}

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, s => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[s]));
}

function currentMonthIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonthIso(monthIso, delta) {
  const [y, m] = String(monthIso || currentMonthIso()).split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fmtMonthLabel(monthIso) {
  const [y, m] = String(monthIso || currentMonthIso()).split("-").map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function getSvsForMonth(p, monthIso = currentMonthIso()) {
  const resolveEntry = (st, sl) => {
    const slots = sl || {};
    if (st === "Not Sure") return { status: "Not Sure", slots };
    if (st === "Available" || (st !== "Not Available" && SVS_SLOTS.some(s => slots[s] === "Yes"))) {
      return { status: "Available", slots };
    }
    return { status: "Not Available", slots: {} };
  };
  const byM = p && p.svsByMonth && p.svsByMonth[monthIso];
  if (byM) return resolveEntry(byM.status, byM.slots);
  if (p && p.svsUpdatedMonth === monthIso) return resolveEntry(p.svsStatus, p.svsSlots);
  if (p && !p.svsUpdatedMonth && !p.svsByMonth && monthIso === "2026-12") {
    return resolveEntry(p.svsStatus, p.svsSlots);
  }
  return { status: "Not Available", slots: {} };
}

function svsBadgeHtml(status) {
  if (status === "Available") return `<span class="tag tag-yes">✅ Available</span>`;
  if (status === "Not Sure") return `<span class="tag tag-unsure">🤔 Not Sure</span>`;
  return `<span class="tag tag-no">❌ Not Available</span>`;
}

function activeMembers() {
  return players.filter(p => p.rank !== "Sheet");
}

function troopBadges(p) {
  const items = [["Inf", p.tInf], ["Lan", p.tLan], ["MM", p.tMm]];
  const any = items.some(([, v]) => v && v !== "None");
  if (!any && !p.tInf && !p.tLan && !p.tMm) return `<span class="muted">—</span>`;
  return items.map(([lbl, v]) => {
    const cls = v === "T12" ? "tag tag-t12" : v === "T11" ? "tag tag-t11" : "tag";
    return `<span class="${cls}">${lbl}: ${esc(v || "—")}</span>`;
  }).join(" ");
}

/* ---------- PIN LOCK WALL ---------- */
function updateLockUI() {
  const btn = document.getElementById("btnPinToggle");
  if (isUnlocked) {
    btn.textContent = "🔓 Unlocked (Lock)";
    btn.classList.add("unlocked");
  } else {
    btn.textContent = "🔒 Locked (PIN)";
    btn.classList.remove("unlocked");
  }
  document.getElementById("editorLockBanner").classList.toggle("hidden", isUnlocked);
  document.getElementById("editorWorkspace").classList.toggle("hidden", !isUnlocked);
  document.getElementById("importLockBanner").classList.toggle("hidden", isUnlocked);
  document.getElementById("importWorkspace").classList.toggle("hidden", !isUnlocked);
  if (typeof renderSuggestions === "function") renderSuggestions();
}

function requirePin(onSuccess) {
  if (isUnlocked) {
    onSuccess();
    return;
  }
  pendingProtectedAction = onSuccess;
  document.getElementById("pinInput").value = "";
  document.getElementById("pinError").textContent = "";
  document.getElementById("pinModalHint").textContent = "Editing, deleting, and importing screenshots require the R4/R5 PIN code.";
  document.getElementById("pinModal").classList.remove("hidden");
  setTimeout(() => document.getElementById("pinInput").focus(), 40);
}

function closePinModal() {
  document.getElementById("pinModal").classList.add("hidden");
  pendingProtectedAction = null;
}

document.getElementById("btnPinToggle").addEventListener("click", () => {
  if (isUnlocked) {
    isUnlocked = false;
    sessionAdminPin = "";
    saveAdminSession("");
    updateLockUI();
  } else {
    requirePin(() => updateLockUI());
  }
});

document.addEventListener("click", e => {
  if (e.target.closest("[data-trigger-pin]")) {
    requirePin(() => updateLockUI());
  }
});

document.getElementById("pinForm").addEventListener("submit", async e => {
  e.preventDefault();
  const entered = document.getElementById("pinInput").value.trim();
  const errEl = document.getElementById("pinError");
  errEl.textContent = "";

  if (useLiveApi) {
    try {
      await apiFetch("pin/verify", { method: "POST", body: JSON.stringify({ pin: entered }) });
      sessionAdminPin = entered;
      isUnlocked = true;
      saveAdminSession(entered);
      updateLockUI();
      const cb = pendingProtectedAction;
      closePinModal();
      if (cb) cb();
    } catch (err) {
      errEl.textContent = "Incorrect PIN. Please try again.";
      document.getElementById("pinInput").select();
    }
    return;
  }

  if (entered === getPin()) {
    sessionAdminPin = entered;
    isUnlocked = true;
    saveAdminSession(entered);
    updateLockUI();
    const cb = pendingProtectedAction;
    closePinModal();
    if (cb) cb();
  } else {
    errEl.textContent = "Incorrect PIN. Please try again.";
    document.getElementById("pinInput").select();
  }
});

document.getElementById("pinModalClose").addEventListener("click", closePinModal);
document.getElementById("pinCancelBtn").addEventListener("click", closePinModal);
document.getElementById("pinModal").addEventListener("click", e => {
  if (e.target.id === "pinModal") closePinModal();
});

document.getElementById("btnChangePin").addEventListener("click", () => {
  requirePin(async () => {
    const nextPin = prompt("Enter a new PIN code (at least 4 digits/characters):");
    if (!nextPin) return;
    if (nextPin.trim().length < 4) {
      alert("PIN must be at least 4 characters.");
      return;
    }
    if (useLiveApi) {
      try {
        await apiFetch("pin/change", { method: "POST", body: JSON.stringify({ currentPin: sessionAdminPin, newPin: nextPin.trim() }) });
        sessionAdminPin = nextPin.trim();
        document.getElementById("editorSaveMsg").textContent = "✓ Live PIN updated!";
      } catch (err) {
        alert("Failed to update PIN: " + err.message);
      }
      return;
    }
    localStorage.setItem(PIN_STORAGE_KEY, nextPin.trim());
    document.getElementById("editorSaveMsg").textContent = "✓ PIN updated!";
  });
});

/* ---------- TAB NAVIGATION ---------- */
function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${tabName}`));
  saveUiTab(tabName);
  window.scrollTo({ top: 0, behavior: "instant" });
  updateLockUI();
  renderAll();
  syncFromLiveApi(false);
  if (tabName === "suggestions") syncSuggestions();
}

document.getElementById("mainTabs").addEventListener("click", e => {
  const btn = e.target.closest(".tab");
  if (btn) switchTab(btn.dataset.tab);
});

document.getElementById("btnHomeLogo").addEventListener("click", () => {
  closeModal();
  closeSelfPortal();
  switchTab("overview");
});

document.getElementById("btnQuickAdd").addEventListener("click", () => {
  requirePin(() => {
    loadPlayerIntoEditor(null);
    switchTab("editor");
  });
});

/* ---------- TAB 1: OVERVIEW ---------- */
function renderOverview() {
  const active = activeMembers();
  const totalPower = active.reduce((s, p) => s + (Number(p.power) || 0), 0);
  const fc10 = active.filter(p => p.fc === "FC10").length;
  const t12 = players.filter(p => p.tInf === "T12" || p.tLan === "T12" || p.tMm === "T12").length;
  const svsAvail = players.filter(p => getSvsForMonth(p).status === "Available").length;
  const avgPower = active.length ? totalPower / active.length : 0;

  document.getElementById("overviewKpis").innerHTML = `
    <div class="kpi"><div class="kpi-label">Active Members</div><div class="kpi-val">${active.length}</div><div class="kpi-sub">+${players.length - active.length} sheet-only</div></div>
    <div class="kpi"><div class="kpi-label">Combined Power</div><div class="kpi-val">${fmtPower(totalPower)}</div><div class="kpi-sub">Avg ${fmtPower(avgPower)} / member</div></div>
    <div class="kpi"><div class="kpi-label">Furnace FC10</div><div class="kpi-val">${fc10}</div><div class="kpi-sub">${Math.round((fc10 / Math.max(active.length, 1)) * 100)}% of alliance</div></div>
    <div class="kpi"><div class="kpi-label">T12 Players</div><div class="kpi-val">${t12}</div><div class="kpi-sub">Reported T12 troops</div></div>
    <div class="kpi"><div class="kpi-label">SVS Available</div><div class="kpi-val">${svsAvail}</div><div class="kpi-sub">Confirmed for SVS</div></div>
  `;

  const rankKeys = ["R5", "R4", "R3", "R2", "R1"];
  document.getElementById("overviewRankCards").innerHTML = rankKeys.map(rk => {
    const list = players.filter(p => p.rank === rk);
    const pwr = list.reduce((s, p) => s + (Number(p.power) || 0), 0);
    const rFc10 = list.filter(p => p.fc === "FC10").length;
    return `
      <div class="rank-card" data-jump-rank="${rk}">
        <div class="rank-card-top">
          <span class="rank-badge rank-${rk}">${rk}</span>
          <span class="rank-card-title">${esc(RANK_META[rk].label.split("·")[1].trim())}</span>
        </div>
        <div class="rank-card-stats">
          <div><strong>${list.length}</strong> ${list.length === 1 ? "member" : "members"} &middot; <strong>${fmtPower(pwr)}</strong></div>
          <div>${rFc10} FC10 &middot; ${list.filter(p => getSvsForMonth(p).status === "Available").length} SVS Ready</div>
        </div>
      </div>
    `;
  }).join("");

  document.querySelectorAll("[data-jump-rank]").forEach(el => {
    el.addEventListener("click", () => {
      activeRankFilter = el.dataset.jumpRank;
      document.querySelectorAll("#rankFilterPills .pill").forEach(b => b.classList.toggle("active", b.dataset.rank === activeRankFilter));
      switchTab("ranks");
    });
  });

  const maxHeroCount = Math.max(1, ...ALL_HEROES.map(h => players.filter(p => (p.heroes || {})[h] === "Yes").length));
  document.getElementById("overviewHeroBars").innerHTML = ALL_HEROES.map(h => {
    const cnt = players.filter(p => (p.heroes || {})[h] === "Yes").length;
    const pct = Math.round((cnt / maxHeroCount) * 100);
    const isPoll = POLL_HEROES.includes(h);
    return `
      <div class="bar-row">
        <div>${esc(h)} ${isPoll ? '<span class="muted">★</span>' : ''}</div>
        <div class="bar-track"><div class="bar-fill ${isPoll ? '' : 'gold'}" style="width:${pct}%"></div></div>
        <div class="bar-val">${cnt}</div>
      </div>
    `;
  }).join("");

  const fcLevels = ["FC10", "FC9", "FC8", "FC7", "FC6", "FC5"];
  const maxFc = Math.max(1, ...fcLevels.map(f => active.filter(p => p.fc === f).length));
  document.getElementById("overviewFcBars").innerHTML = fcLevels.map(f => {
    const cnt = active.filter(p => p.fc === f).length;
    const pct = Math.round((cnt / maxFc) * 100);
    return `
      <div class="bar-row">
        <div><span class="fc-badge fc-${f}">${f}</span></div>
        <div class="bar-track"><div class="bar-fill ${f === 'FC10' ? 'gold' : ''}" style="width:${pct}%"></div></div>
        <div class="bar-val">${cnt}</div>
      </div>
    `;
  }).join("");
}

/* ---------- TAB 2: RANKS ---------- */
function renderRanks() {
  const q = document.getElementById("rankSearch").value.trim().toLowerCase();
  const ranksToShow = activeRankFilter === "ALL" ? ["R5", "R4", "R3", "R2", "R1", "Sheet"] : [activeRankFilter];

  const html = ranksToShow.map(rk => {
    const list = players
      .filter(p => p.rank === rk)
      .filter(p => !q || p.name.toLowerCase().includes(q) || (p.playerId || "").includes(q))
      .sort((a, b) => (b.power || 0) - (a.power || 0));

    if (!list.length) return "";
    const pwr = list.reduce((s, p) => s + (Number(p.power) || 0), 0);
    const fc10 = list.filter(p => p.fc === "FC10").length;

    return `
      <div class="rank-section">
        <div class="rank-section-head">
          <div class="rank-section-title">
            <span class="rank-badge rank-${rk}">${rk}</span>
            <span>${esc(RANK_META[rk].label)}</span>
          </div>
          <div class="muted">${list.length} ${list.length === 1 ? "player" : "players"} &middot; ${fmtPower(pwr)} total &middot; ${fc10} FC10</div>
        </div>
        <div class="player-cards-grid">
          ${list.map(p => {
            const pollCnt = countMaxHeroes(p, POLL_HEROES);
            const hasT12 = p.tInf === "T12" || p.tLan === "T12" || p.tMm === "T12";
            return `
              <div class="p-card" data-open-player="${p.id}">
                <div class="p-card-top">
                  <div class="p-name">${esc(p.name)}</div>
                  ${p.fc ? `<span class="fc-badge fc-${esc(p.fc)}">${esc(p.fc)}</span>` : ""}
                </div>
                <div class="p-meta">
                  <span>⚡ ${fmtPower(p.power)}</span>
                  ${pollCnt > 0 ? `<span class="tag tag-yes">⚔️ ${pollCnt}/7</span>` : ""}
                  ${hasT12 ? `<span class="tag tag-t12">T12</span>` : ""}
                  ${getSvsForMonth(p).status === "Available" ? `<span class="tag tag-yes">SVS ✓</span>` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }).join("");

  document.getElementById("ranksContainer").innerHTML = html || `<div class="panel muted">No players match your filter.</div>`;
}

document.getElementById("rankFilterPills").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  activeRankFilter = btn.dataset.rank;
  document.querySelectorAll("#rankFilterPills .pill").forEach(b => b.classList.toggle("active", b === btn));
  renderRanks();
});
document.getElementById("rankSearch").addEventListener("input", renderRanks);

function normSearch(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[øØ]/g, "o")
    .replace(/[đĐ]/g, "d")
    .replace(/[łŁ]/g, "l")
    .replace(/[ıİ]/g, "i")
    .toLowerCase()
    .trim();
}

function matchesQuery(p, q) {
  if (!q) return true;
  const nq = normSearch(q);
  return normSearch(p.name).includes(nq)
    || normSearch(p.sheetName).includes(nq)
    || String(p.playerId || "").toLowerCase().includes(nq);
}

/* ---------- TAB 3: FULL ROSTER ---------- */
function renderRoster() {
  const q = document.getElementById("rosterSearch").value.trim();
  const r = document.getElementById("fRank").value;
  const fc = document.getElementById("fFc").value;
  const tr = document.getElementById("fTroop").value;
  const hr = document.getElementById("fHero").value;
  const sv = document.getElementById("fSvs").value;
  const sort = document.getElementById("fSort").value;

  let list = players.filter(p => {
    if (!matchesQuery(p, q)) return false;
    if (r && p.rank !== r) return false;
    if (fc && p.fc !== fc) return false;
    if (tr === "T12" && !(p.tInf === "T12" || p.tLan === "T12" || p.tMm === "T12")) return false;
    if (tr === "T11" && !["T11", "T12"].some(t => p.tInf === t || p.tLan === t || p.tMm === t)) return false;
    if (hr && !hasHeroVal((p.heroes || {})[hr])) return false;
    if (sv && getSvsForMonth(p).status !== sv) return false;
    return true;
  });

  list.sort((a, b) => {
    if (sort === "power-desc") return (b.power || 0) - (a.power || 0);
    if (sort === "rank-asc") return (RANK_ORDER[a.rank] - RANK_ORDER[b.rank]) || ((b.power || 0) - (a.power || 0));
    if (sort === "fc-desc") return (fcNum(b.fc) - fcNum(a.fc)) || ((b.power || 0) - (a.power || 0));
    if (sort === "heroes-desc") return (countMaxHeroes(b) - countMaxHeroes(a)) || ((b.power || 0) - (a.power || 0));
    if (sort === "name-asc") return a.name.localeCompare(b.name);
    return 0;
  });

  const pwrSum = list.reduce((s, p) => s + (Number(p.power) || 0), 0);
  document.getElementById("rosterMeta").textContent = `Showing ${list.length} of ${players.length} players · Combined power: ${fmtPower(pwrSum)}`;

  document.getElementById("rosterTbody").innerHTML = list.map((p, idx) => {
    const owned = ALL_HEROES.filter(h => hasHeroVal((p.heroes || {})[h]));
    const shownHeroes = owned.slice(0, 6);
    const extraCnt = owned.length - shownHeroes.length;
    const curSvs = getSvsForMonth(p);
    const svsTag = svsBadgeHtml(curSvs.status);
    return `
      <tr data-open-player="${p.id}">
        <td class="muted col-idx" data-label="#">${idx + 1}</td>
        <td data-label="Rank"><span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span></td>
        <td class="col-player" data-label="Player"><strong>${esc(p.name)}</strong>${p.playerId ? `<div class="muted" style="font-size:11px">ID: ${esc(p.playerId)}</div>` : ""}</td>
        <td data-label="Power"><strong>${fmtPower(p.power)}</strong></td>
        <td data-label="Furnace">${p.fc ? `<span class="fc-badge fc-${esc(p.fc)}">${esc(p.fc)}</span>` : "—"}</td>
        <td data-label="Troops">${troopBadges(p)}</td>
        <td data-label="Heroes">${shownHeroes.length ? shownHeroes.map(h => `<span class="tag tag-yes">${esc(fmtHeroTag(h, (p.heroes || {})[h]))}</span>`).join(" ") + (extraCnt > 0 ? ` <span class="muted">+${extraCnt}</span>` : "") : '<span class="muted">—</span>'}</td>
        <td data-label="SVS">${svsTag}</td>
      </tr>
    `;
  }).join("");
}

["rosterSearch", "fRank", "fFc", "fTroop", "fHero", "fSvs", "fSort"].forEach(id => {
  document.getElementById(id).addEventListener("input", renderRoster);
  document.getElementById(id).addEventListener("change", renderRoster);
});

document.getElementById("btnClearRosterFilters").addEventListener("click", () => {
  document.getElementById("rosterSearch").value = "";
  ["fRank", "fFc", "fTroop", "fHero", "fSvs"].forEach(id => {
    document.getElementById(id).value = "";
  });
  document.getElementById("fSort").value = "power-desc";
  renderRoster();
  document.getElementById("rosterSearch").focus();
});

/* ---------- TAB 4: HEROES ---------- */
function renderHeroChips() {
  document.getElementById("heroSelectorChips").innerHTML = ALL_HEROES
    .map(h => ({ h, cnt: players.filter(p => hasHeroVal((p.heroes || {})[h])).length }))
    .filter(x => x.cnt > 0 || POLL_HEROES.includes(x.h) || x.h === activeHeroChip)
    .map(x => `<button class="pill ${activeHeroChip === x.h ? "active" : ""}" data-hchip="${esc(x.h)}">${esc(x.h)} (${x.cnt})</button>`)
    .join("");
}

function renderHeroes() {
  renderHeroChips();
  const rk = document.getElementById("heroRankFilter").value;
  const q = document.getElementById("heroSearch").value.trim().toLowerCase();
  const filtered = players
    .filter(p => (!rk || p.rank === rk) && (!q || p.name.toLowerCase().includes(q)))
    .sort((a, b) => (b.power || 0) - (a.power || 0));

  const container = document.getElementById("heroesContent");

  if (activeHeroView === "legend") {
    document.getElementById("heroSelectorChips").style.display = "none";
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3>📖 Whiteout Survival Hero Legend (Gen S1–S13 + Epic)</h3>
            <div class="muted">Used automatically by Gemini Vision to identify hero portraits by face + class icon (🛡️ Infantry / 🔱 Lancer / 🏹 Marksman) + season badge (S1–S13) and star level (1★–5★).</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Season</th>
                <th>🛡️ Infantry</th>
                <th>🔱 Lancer</th>
                <th>🏹 Marksman</th>
              </tr>
            </thead>
            <tbody>
              ${HERO_LEGEND.map(row => `
                <tr>
                  <td><span class="tag tag-t11">${esc(row.gen)}</span></td>
                  <td><strong>${esc(row.inf)}</strong></td>
                  <td><strong>${esc(row.lan)}</strong></td>
                  <td><strong>${esc(row.mm)}</strong></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (activeHeroView === "by-hero") {
    document.getElementById("heroSelectorChips").style.display = "flex";
    const owners = filtered
      .filter(p => hasHeroVal((p.heroes || {})[activeHeroChip]))
      .sort((a, b) => (heroStarsNum((b.heroes || {})[activeHeroChip]) - heroStarsNum((a.heroes || {})[activeHeroChip])) || ((b.power || 0) - (a.power || 0)));
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>⚔️ ${esc(activeHeroChip)} — ${owners.length} players</h3>
          <span class="muted">Sorted by Stars &amp; Power ↓</span>
        </div>
        <div class="player-cards-grid">
          ${owners.map(p => {
            const hv = (p.heroes || {})[activeHeroChip];
            const starBadge = /^[1-5]★$/.test(String(hv || ""))
              ? `<span class="tag tag-t12">${esc(hv)}</span>`
              : `<span class="tag tag-yes">MAX</span>`;
            return `
            <div class="p-card" data-open-player="${p.id}">
              <div class="p-card-top">
                <div class="p-name">${esc(p.name)}</div>
                <span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span>
              </div>
              <div class="p-meta">
                ${starBadge}
                <span>⚡ ${fmtPower(p.power)}</span>
                ${p.fc ? `<span class="fc-badge fc-${esc(p.fc)}">${esc(p.fc)}</span>` : ""}
                ${p.svsStatus === "Available" ? `<span class="tag tag-yes">SVS ✓</span>` : ""}
              </div>
            </div>
          `;
          }).join("") || `<div class="muted">No players match this filter.</div>`}
        </div>
      </div>
    `;
  } else {
    document.getElementById("heroSelectorChips").style.display = "none";
    const withAny = filtered.filter(p => countMaxHeroes(p) > 0);
    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Power</th>
              <th class="c">Total</th>
              ${POLL_HEROES.map(h => `<th class="c">${esc(h)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${withAny.map(p => `
              <tr data-open-player="${p.id}">
                <td><span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span></td>
                <td><strong>${esc(p.name)}</strong></td>
                <td>${fmtPower(p.power)}</td>
                <td class="c"><strong>${countMaxHeroes(p, POLL_HEROES)}</strong></td>
                ${POLL_HEROES.map(h => {
                  const hv = (p.heroes || {})[h];
                  if (/^[1-5]★$/.test(String(hv || ""))) return `<td class="c chk-yes">${esc(hv)}</td>`;
                  return hv === "Yes" ? `<td class="c chk-yes">✓</td>` : `<td class="c chk-no">–</td>`;
                }).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }
}

document.getElementById("heroViewToggle").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  activeHeroView = btn.dataset.hview;
  document.querySelectorAll("#heroViewToggle .pill").forEach(b => b.classList.toggle("active", b === btn));
  renderHeroes();
});
document.getElementById("heroSelectorChips").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  activeHeroChip = btn.dataset.hchip;
  renderHeroes();
});
document.getElementById("heroRankFilter").addEventListener("change", renderHeroes);
document.getElementById("heroSearch").addEventListener("input", renderHeroes);

async function promptAddHero() {
  requirePin(async () => {
    const name = prompt("Enter the new Hero name to add (e.g. Hector, Gwen, Wu Ming):");
    if (!name) return;
    const clean = name.trim();
    if (clean.length < 2) { alert("Hero name must be at least 2 characters."); return; }
    if (ALL_HEROES.some(h => h.toLowerCase() === clean.toLowerCase())) {
      alert(`"${clean}" is already in the heroes list.`);
      return;
    }
    if (useLiveApi) {
      try {
        const res = await apiFetch("admin/heroes", { method: "POST", body: JSON.stringify({ name: clean }) });
        customHeroes = res.customHeroes || [...customHeroes, clean];
      } catch (err) {
        alert("Failed to add hero: " + err.message);
        return;
      }
    } else {
      customHeroes.push(clean);
      localStorage.setItem(CUSTOM_HEROES_KEY, JSON.stringify(customHeroes));
    }
    rebuildHeroList();
    activeHeroChip = clean;
    renderAll();
  });
}

document.getElementById("btnAddHero").addEventListener("click", promptAddHero);
document.getElementById("btnAddHeroFromEditor").addEventListener("click", promptAddHero);

/* ---------- TAB 5: TROOPS & CAMPS ---------- */
function renderTroops() {
  const t12Inf = players.filter(p => p.tInf === "T12").length;
  const t12Lan = players.filter(p => p.tLan === "T12").length;
  const t12Mm = players.filter(p => p.tMm === "T12").length;
  const t11Any = players.filter(p => ["T11", "T12"].some(t => p.tInf === t || p.tLan === t || p.tMm === t)).length;

  document.getElementById("troopsKpis").innerHTML = `
    <div class="kpi"><div class="kpi-label">T12 Infantry</div><div class="kpi-val">${t12Inf}</div><div class="kpi-sub">Reported</div></div>
    <div class="kpi"><div class="kpi-label">T12 Lancer</div><div class="kpi-val">${t12Lan}</div><div class="kpi-sub">Reported</div></div>
    <div class="kpi"><div class="kpi-label">T12 Marksman</div><div class="kpi-val">${t12Mm}</div><div class="kpi-sub">Reported</div></div>
    <div class="kpi"><div class="kpi-label">T11+ Players</div><div class="kpi-val">${t11Any}</div><div class="kpi-sub">At least one T11/T12</div></div>
  `;

  const q = document.getElementById("troopSearch").value.trim().toLowerCase();
  const list = players
    .filter(p => {
      if (q && !p.name.toLowerCase().includes(q)) return false;
      if (activeTroopFilter === "ANY_T12") return p.tInf === "T12" || p.tLan === "T12" || p.tMm === "T12";
      if (activeTroopFilter === "T12_INF") return p.tInf === "T12";
      if (activeTroopFilter === "T12_LAN") return p.tLan === "T12";
      if (activeTroopFilter === "T12_MM") return p.tMm === "T12";
      if (activeTroopFilter === "ALL_T11") return ["T11", "T12"].some(t => p.tInf === t || p.tLan === t || p.tMm === t);
      return true;
    })
    .sort((a, b) => (b.power || 0) - (a.power || 0));

  const tierTag = v => v === "T12" ? `<span class="tag tag-t12">T12</span>` : v === "T11" ? `<span class="tag tag-t11">T11</span>` : `<span class="muted">${esc(v || "—")}</span>`;

  document.getElementById("troopsTbody").innerHTML = list.map(p => `
    <tr data-open-player="${p.id}">
      <td data-label="Rank"><span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span></td>
      <td class="col-player" data-label="Player"><strong>${esc(p.name)}</strong></td>
      <td data-label="Power">${fmtPower(p.power)}</td>
      <td data-label="Furnace">${p.fc ? `<span class="fc-badge fc-${esc(p.fc)}">${esc(p.fc)}</span>` : "—"}</td>
      <td data-label="Infantry Camp">${esc(p.infCamp || "—")}</td>
      <td data-label="Lancer Camp">${esc(p.lanCamp || "—")}</td>
      <td data-label="Marksman Camp">${esc(p.mmCamp || "—")}</td>
      <td data-label="Infantry Tier">${tierTag(p.tInf)}</td>
      <td data-label="Lancer Tier">${tierTag(p.tLan)}</td>
      <td data-label="Marksman Tier">${tierTag(p.tMm)}</td>
    </tr>
  `).join("");
}

document.getElementById("troopQuickFilters").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  activeTroopFilter = btn.dataset.tfilter;
  document.querySelectorAll("#troopQuickFilters .pill").forEach(b => b.classList.toggle("active", b === btn));
  renderTroops();
});
document.getElementById("troopSearch").addEventListener("input", renderTroops);

/* ---------- TAB 6: SVS SCHEDULE ---------- */
function renderSvs() {
  const picker = document.getElementById("svsMonthPicker");
  if (picker && picker.value !== activeSvsMonth) picker.value = activeSvsMonth;
  const monthLabel = fmtMonthLabel(activeSvsMonth);

  const allAvail = players.filter(p => getSvsForMonth(p, activeSvsMonth).status === "Available");
  const allUnsure = players.filter(p => getSvsForMonth(p, activeSvsMonth).status === "Not Sure");
  const allUnavail = players.filter(p => getSvsForMonth(p, activeSvsMonth).status === "Not Available");
  const allPwr = allAvail.reduce((s, p) => s + (Number(p.power) || 0), 0);
  const unsurePwr = allUnsure.reduce((s, p) => s + (Number(p.power) || 0), 0);
  const unavailPwr = allUnavail.reduce((s, p) => s + (Number(p.power) || 0), 0);

  let cardsHtml = `
    <div class="svs-card svs-card-avail ${activeSvsSlot === "ALL" ? "active" : ""}" data-svs-slot="ALL">
      <div class="svs-hour">✅ Available (${esc(monthLabel)})</div>
      <div class="svs-count">${allAvail.length}</div>
      <div class="muted">${fmtPower(allPwr)} total power</div>
    </div>
    <div class="svs-card svs-card-unsure ${activeSvsSlot === "UNSURE" ? "active" : ""}" data-svs-slot="UNSURE">
      <div class="svs-hour">🤔 Not Sure</div>
      <div class="svs-count">${allUnsure.length}</div>
      <div class="muted">${fmtPower(unsurePwr)} power</div>
    </div>
    <div class="svs-card svs-card-unavail ${activeSvsSlot === "UNAVAILABLE" ? "active" : ""}" data-svs-slot="UNAVAILABLE">
      <div class="svs-hour">❌ Not Available</div>
      <div class="svs-count">${allUnavail.length}</div>
      <div class="muted">${fmtPower(unavailPwr)} · default if unset</div>
    </div>
  `;

  cardsHtml += SVS_SLOTS.map(slot => {
    const list = players.filter(p => {
      const sv = getSvsForMonth(p, activeSvsMonth);
      return (sv.status === "Available" || sv.status === "Not Sure") && sv.slots[slot] === "Yes";
    });
    const pwr = list.reduce((s, p) => s + (Number(p.power) || 0), 0);
    return `
      <div class="svs-card ${activeSvsSlot === slot ? "active" : ""}" data-svs-slot="${slot}">
        <div class="svs-hour">🕒 ${slot} UTC</div>
        <div class="svs-count">${list.length}</div>
        <div class="muted">${fmtPower(pwr)} power</div>
      </div>
    `;
  }).join("");

  document.getElementById("svsSlotCards").innerHTML = cardsHtml;

  const list = (activeSvsSlot === "ALL"
    ? allAvail
    : activeSvsSlot === "UNSURE"
    ? allUnsure
    : activeSvsSlot === "UNAVAILABLE"
    ? allUnavail
    : players.filter(p => {
        const sv = getSvsForMonth(p, activeSvsMonth);
        return (sv.status === "Available" || sv.status === "Not Sure") && sv.slots[activeSvsSlot] === "Yes";
      })
  ).sort((a, b) => (b.power || 0) - (a.power || 0));

  const pwr = list.reduce((s, p) => s + (Number(p.power) || 0), 0);
  document.getElementById("svsSelectedTitle").textContent = activeSvsSlot === "ALL"
    ? `✅ Available Players — ${monthLabel}`
    : activeSvsSlot === "UNSURE"
    ? `🤔 Not Sure — ${monthLabel}`
    : activeSvsSlot === "UNAVAILABLE"
    ? `❌ Not Available — ${monthLabel}`
    : `🕒 ${activeSvsSlot} UTC — ${monthLabel}`;
  document.getElementById("svsSelectedMeta").textContent = `${list.length} players · ${fmtPower(pwr)} combined power`;

  document.getElementById("svsTbody").innerHTML = list.map(p => {
    const svs = getSvsForMonth(p, activeSvsMonth);
    const rowCls = svs.status === "Available" ? "svs-row-avail" : svs.status === "Not Sure" ? "svs-row-unsure" : "svs-row-unavail";
    const topH = POLL_HEROES.filter(h => hasHeroVal((p.heroes || {})[h])).slice(0, 4).join(", ");
    return `
      <tr class="${rowCls}" data-open-player="${p.id}">
        <td data-label="Rank"><span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span></td>
        <td class="col-player" data-label="Player"><strong>${esc(p.name)}</strong></td>
        <td data-label="Status">${svsBadgeHtml(svs.status)}</td>
        <td data-label="Power">${fmtPower(p.power)}</td>
        <td data-label="Furnace">${p.fc ? `<span class="fc-badge fc-${esc(p.fc)}">${esc(p.fc)}</span>` : "—"}</td>
        <td data-label="Troops">${troopBadges(p)}</td>
        ${SVS_SLOTS.map(s => svs.slots[s] === "Yes" ? `<td class="c chk-yes" data-label="${s} UTC">✓</td>` : `<td class="c chk-no" data-label="${s} UTC">–</td>`).join("")}
        <td class="muted" data-label="Top Heroes">${esc(topH || "—")}</td>
        <td class="muted" data-label="Notes">${esc(p.notes || "—")}</td>
      </tr>
    `;
  }).join("");
}

document.getElementById("svsSlotCards").addEventListener("click", e => {
  const card = e.target.closest(".svs-card");
  if (!card) return;
  activeSvsSlot = card.dataset.svsSlot;
  renderSvs();
});
document.getElementById("svsMonthPicker").addEventListener("change", e => {
  activeSvsMonth = e.target.value || currentMonthIso();
  renderSvs();
});
document.getElementById("svsPrevMonth").addEventListener("click", () => {
  activeSvsMonth = shiftMonthIso(activeSvsMonth, -1);
  renderSvs();
});
document.getElementById("svsNextMonth").addEventListener("click", () => {
  activeSvsMonth = shiftMonthIso(activeSvsMonth, 1);
  renderSvs();
});

/* ---------- TAB 7: SCREENSHOT IMPORTER ---------- */
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");

document.getElementById("impEngine").addEventListener("change", e => {
  localStorage.setItem(ENGINE_STORAGE_KEY, e.target.value);
  document.getElementById("geminiKeyWrap").classList.toggle("hidden", e.target.value !== "gemini");
});

const savedGemKey = localStorage.getItem(GEMINI_KEY_STORAGE);
if (savedGemKey) document.getElementById("impGeminiKey").value = savedGemKey;
const savedEngine = localStorage.getItem(ENGINE_STORAGE_KEY) || (savedGemKey ? "gemini" : "ocr");
document.getElementById("impEngine").value = savedEngine;
document.getElementById("geminiKeyWrap").classList.toggle("hidden", savedEngine !== "gemini");

dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("dragover", e => { e.preventDefault(); dropzone.classList.add("dragover"); });
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", e => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  addUploadedFiles(e.dataTransfer.files);
});
fileInput.addEventListener("change", e => addUploadedFiles(e.target.files));

function addUploadedFiles(fileList) {
  const imgs = Array.from(fileList).filter(f => f.type.startsWith("image/"));
  uploadedFiles.push(...imgs);
  renderThumbs();
}

let thumbUrls = [];
let lightboxIdx = -1;

function renderThumbs() {
  const grid = document.getElementById("thumbGrid");
  thumbUrls.forEach(u => URL.revokeObjectURL(u));
  thumbUrls = [];
  grid.innerHTML = "";
  uploadedFiles.forEach((file, idx) => {
    const url = URL.createObjectURL(file);
    thumbUrls.push(url);
    const div = document.createElement("div");
    div.className = "thumb-item";
    div.title = "Click to view full screen";
    div.innerHTML = `<img src="${url}" alt="" /><div class="thumb-name">${esc(file.name)}</div>`;
    div.addEventListener("click", () => openShotLightbox(idx));
    grid.appendChild(div);
  });
  document.getElementById("btnAnalyzeShots").disabled = uploadedFiles.length === 0;
  document.getElementById("impStatus").textContent = uploadedFiles.length ? `${uploadedFiles.length} screenshot(s) ready to analyze (tap any thumbnail to view full screen).` : "";
}

function openShotLightbox(idx) {
  if (!uploadedFiles.length || idx < 0 || idx >= uploadedFiles.length) return;
  lightboxIdx = idx;
  const lb = document.getElementById("shotLightbox");
  const stage = document.getElementById("lightboxStage");
  const img = document.getElementById("lightboxImg");
  stage.classList.remove("zoomed");
  img.src = thumbUrls[idx];
  document.getElementById("lightboxTitle").textContent = `${idx + 1} / ${uploadedFiles.length} · ${uploadedFiles[idx].name}`;
  document.getElementById("lightboxPrev").classList.toggle("hidden", uploadedFiles.length <= 1);
  document.getElementById("lightboxNext").classList.toggle("hidden", uploadedFiles.length <= 1);
  document.getElementById("lightboxZoom").textContent = "🔍 Zoom";
  lb.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeShotLightbox() {
  document.getElementById("shotLightbox").classList.add("hidden");
  document.getElementById("lightboxStage").classList.remove("zoomed");
  document.body.style.overflow = "";
  lightboxIdx = -1;
}

function toggleShotLightboxZoom() {
  const stage = document.getElementById("lightboxStage");
  const zoomed = stage.classList.toggle("zoomed");
  document.getElementById("lightboxZoom").textContent = zoomed ? "🔎 Fit" : "🔍 Zoom";
}

document.getElementById("lightboxClose").addEventListener("click", closeShotLightbox);
document.getElementById("lightboxZoom").addEventListener("click", toggleShotLightboxZoom);
document.getElementById("lightboxImg").addEventListener("click", e => {
  e.stopPropagation();
  toggleShotLightboxZoom();
});
document.getElementById("lightboxStage").addEventListener("click", e => {
  if (e.target.id === "lightboxStage") closeShotLightbox();
});
document.getElementById("lightboxPrev").addEventListener("click", () => {
  if (!uploadedFiles.length) return;
  openShotLightbox((lightboxIdx - 1 + uploadedFiles.length) % uploadedFiles.length);
});
document.getElementById("lightboxNext").addEventListener("click", () => {
  if (!uploadedFiles.length) return;
  openShotLightbox((lightboxIdx + 1) % uploadedFiles.length);
});
document.addEventListener("keydown", e => {
  if (lightboxIdx < 0) return;
  if (e.key === "Escape") closeShotLightbox();
  else if (e.key === "ArrowLeft" && uploadedFiles.length > 1) openShotLightbox((lightboxIdx - 1 + uploadedFiles.length) % uploadedFiles.length);
  else if (e.key === "ArrowRight" && uploadedFiles.length > 1) openShotLightbox((lightboxIdx + 1) % uploadedFiles.length);
});

const impCustomPromptEl = document.getElementById("impCustomPrompt");
if (impCustomPromptEl) {
  impCustomPromptEl.value = localStorage.getItem(IMP_NOTE_DRAFT_KEY) || "";
  impCustomPromptEl.addEventListener("input", () => {
    localStorage.setItem(IMP_NOTE_DRAFT_KEY, impCustomPromptEl.value);
  });
}
const impSvsMonthEl = document.getElementById("impSvsMonth");
if (impSvsMonthEl && !impSvsMonthEl.value) {
  impSvsMonthEl.value = currentMonthIso();
}

document.getElementById("btnClearShots").addEventListener("click", () => {
  uploadedFiles = [];
  extractedRows = [];
  saveImportDraft();
  if (impCustomPromptEl) {
    impCustomPromptEl.value = "";
    localStorage.removeItem(IMP_NOTE_DRAFT_KEY);
  }
  fileInput.value = "";
  renderThumbs();
  document.getElementById("impPreviewPanel").classList.add("hidden");
});

function fileToBase64(file) {
  // Resize huge phone screenshots (>1400px) to crisp JPEG so mobile uploads & Gemini Vision finish in ~2s
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1400;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = c.toDataURL("image/jpeg", 0.88);
      resolve({ b64: dataUrl.split(",")[1], mime: "image/jpeg" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      const r = new FileReader();
      r.onload = () => resolve({ b64: r.result.split(",")[1], mime: file.type || "image/jpeg" });
      r.onerror = reject;
      r.readAsDataURL(file);
    };
    img.src = url;
  });
}

const NON_PLAYER_LABELS = /^(gift\s*showcase|chief\s*profile|chief\s*gear|hero\s*gear|island|pets?|likes?|kills?|alliance|power|furnace|state|voted\s*members|alliance\s*members|personal\s*info|troops?|arena|online|offline|da\s*(bosses|grunts|fodder|forgot)|copy|share|more|left\s*player|right\s*player|attacker|defender|enemy|unknown|player\s*\d+)$/i;

function isOtherAllianceTag(rawName) {
  const m = String(rawName || "").match(/\[([^\]]{1,8})\]/);
  if (!m) return false;
  return m[1] !== "WoW"; // strict case-sensitive: ONLY [WoW] belongs to our alliance, NOT [wOw] etc.
}

function stripAllianceTag(name) {
  let s = String(name || "").trim();
  // Rule: [WoW] (or any [TAG]) is the alliance tag — keep ONLY what comes AFTER it on the same line
  const tagIdx = s.search(/\[[^\]]{1,8}\]/);
  if (tagIdx >= 0) {
    const closeIdx = s.indexOf("]", tagIdx);
    if (closeIdx >= 0) s = s.slice(closeIdx + 1);
  }
  // Remove trailing OCR artifacts from the "..." menu button on Chief Profile cards
  s = s.replace(/\s*(\(\s*(?:see|eee|\.{2,3}|o{2,3})\s*\)|[•·\.]{3,}|[©®™])\s*$/gi, "");
  return s.replace(/\bR[1-5]\b/g, "").trim();
}

function findMatchingPlayer(name, gameId = "") {
  // 1. ALWAYS match by Player ID first (ID never changes even if nickname changes!)
  const cleanId = String(gameId || "").trim();
  if (cleanId) {
    const byId = players.find(p => p.playerId && String(p.playerId).trim() === cleanId);
    if (byId) return byId;
  }
  const clean = stripAllianceTag(name).toLowerCase();
  if (!clean) return null;
  let match = players.find(p =>
    stripAllianceTag(p.name).toLowerCase() === clean ||
    stripAllianceTag(p.sheetName || "").toLowerCase() === clean
  );
  if (match) return match;
  // Accent-insensitive & alpha-only fallback
  const norm = normSearch(clean);
  match = players.find(p => normSearch(stripAllianceTag(p.name)) === norm || normSearch(p.sheetName) === norm);
  if (match) return match;
  const alpha = norm.replace(/[^a-z0-9]/g, "");
  if (alpha.length >= 3) {
    match = players.find(p => {
      const pa = normSearch(stripAllianceTag(p.name)).replace(/[^a-z0-9]/g, "");
      const sa = normSearch(p.sheetName).replace(/[^a-z0-9]/g, "");
      return (pa && pa === alpha) || (sa && sa === alpha);
    });
    if (match) return match;

    // Substring match: if OCR added noise around an existing player's name (e.g. "0 BlingKingJunior", "YB Savage _")
    const candidates = players
      .map(p => ({ p, pa: normSearch(stripAllianceTag(p.name)).replace(/[^a-z0-9]/g, "") }))
      .filter(x => x.pa.length >= 4 && (alpha.includes(x.pa) || (alpha.length >= 5 && x.pa.includes(alpha))))
      .sort((a, b) => b.pa.length - a.pa.length);
    if (candidates.length) return candidates[0].p;
  }
  return match || null;
}

function parsePowerStr(raw) {
  const s = String(raw || "").trim();
  // 1. Billions (e.g. "1.2B", "1.3B", "1B"; also fix OCR-dropped dot like "12B" -> 1.2B = 1200M)
  const bMatch = s.match(/(\d+(?:[.,]\d+)?)\s*B\b/i);
  if (bMatch) {
    let val = parseFloat(bMatch[1].replace(",", "."));
    if (val >= 10 && !bMatch[1].includes(".") && !bMatch[1].includes(",")) {
      val = val / 10; // e.g. "12B" -> 1.2B (no player has >=10B)
    }
    return Math.round(val * 1000 * 10) / 10;
  }
  // 2. Millions (e.g. "542.1M", "493.2M", "707M", "7.3M"; WOS never shows >=1000M, so "4932M" -> 493.2M)
  const mMatch = s.match(/(\d+(?:[.,]\d+)?)\s*M\b/i);
  if (mMatch) {
    let val = parseFloat(mMatch[1].replace(",", "."));
    if (val >= 1000 && !mMatch[1].includes(".") && !mMatch[1].includes(",")) {
      val = val / 10; // e.g. OCR missed decimal dot in "493.2M" -> "4932M" -> 493.2
    }
    return Math.round(val * 10) / 10;
  }
  // 3. Full comma-separated power on Chief Profile (e.g. "493,215,000" -> 493.2M)
  const full = s.match(/\b(\d{1,3}(?:,\d{3}){2,3})\b/);
  if (full) {
    const n = parseInt(full[1].replace(/,/g, ""), 10);
    if (n >= 1_000_000 && n <= 9_999_999_999) {
      return Math.round((n / 1_000_000) * 10) / 10;
    }
  }
  // 4. Plain decimal million near fist icon (e.g. "542.1")
  const dec = s.match(/\b(\d{1,3}\.\d)\b/);
  if (dec) {
    const v = parseFloat(dec[1]);
    if (v >= 0.5 && v < 1000) return v;
  }
  return 0;
}

function applyTroopOverrideObj(troopOverride) {
  const res = { tInf: "", tLan: "", tMm: "" };
  if (troopOverride === "ALL_T12") { res.tInf = "T12"; res.tLan = "T12"; res.tMm = "T12"; }
  else if (troopOverride === "ALL_T11") { res.tInf = "T11"; res.tLan = "T11"; res.tMm = "T11"; }
  else if (troopOverride === "ALL_T10") { res.tInf = "T10"; res.tLan = "T10"; res.tMm = "T10"; }
  else if (troopOverride === "INF_T12") res.tInf = "T12";
  else if (troopOverride === "INF_T11") res.tInf = "T11";
  else if (troopOverride === "INF_T10") res.tInf = "T10";
  else if (troopOverride === "LAN_T12") res.tLan = "T12";
  else if (troopOverride === "LAN_T11") res.tLan = "T11";
  else if (troopOverride === "LAN_T10") res.tLan = "T10";
  else if (troopOverride === "MM_T12") res.tMm = "T12";
  else if (troopOverride === "MM_T11") res.tMm = "T11";
  else if (troopOverride === "MM_T10") res.tMm = "T10";
  else if (troopOverride === "INF_OTHER") res.tInf = "Other";
  else if (troopOverride === "LAN_OTHER") res.tLan = "Other";
  else if (troopOverride === "MM_OTHER") res.tMm = "Other";
  return res;
}

function troopRankVal(t) {
  return t === "T12" ? 5 : t === "T11" ? 4 : t === "T10" ? 3 : t === "Other" ? 2 : t === "None" ? 1 : 0;
}

function applySvsOverrideObj(svsOverride, customPrompt = "") {
  if (svsOverride === "AVAIL_12-13") return { svsStatus: "Available", svsSlot: "12-13" };
  if (svsOverride === "AVAIL_13-14") return { svsStatus: "Available", svsSlot: "13-14" };
  if (svsOverride === "AVAIL_14-15") return { svsStatus: "Available", svsSlot: "14-15" };
  if (svsOverride === "AVAIL_15-16") return { svsStatus: "Available", svsSlot: "15-16" };
  if (svsOverride === "AVAIL_16-17") return { svsStatus: "Available", svsSlot: "16-17" };
  if (svsOverride === "AVAIL_ALL")   return { svsStatus: "Available", svsSlot: "" };
  if (svsOverride === "UNSURE")      return { svsStatus: "Not Sure", svsSlot: "" };
  if (svsOverride === "UNAVAIL")     return { svsStatus: "Not Available", svsSlot: "" };
  // Also infer SVS intent directly from the custom instructions box if the user mentioned SvS / slot
  const note = String(customPrompt || "");
  if (/\bsvs\b|availability/i.test(note)) {
    const slotM = note.match(/\b(12\s*[-–]\s*13|13\s*[-–]\s*14|14\s*[-–]\s*15|15\s*[-–]\s*16|16\s*[-–]\s*17)\b/);
    const slot = slotM ? slotM[1].replace(/\s*[–-]\s*/, "-") : "";
    if (/not\s*sure|unsure|maybe/i.test(note)) return { svsStatus: "Not Sure", svsSlot: slot };
    if (/not\s*avail|unavail/i.test(note)) return { svsStatus: "Not Available", svsSlot: "" };
    return { svsStatus: "Available", svsSlot: slot };
  }
  return { svsStatus: "", svsSlot: "" };
}

function parsePollOptionLabel(label) {
  const s = String(label || "");
  const out = { tInf: "", tLan: "", tMm: "", hero: "", svsStatus: "", svsSlot: "" };
  // Check SVS time slots / availability first
  const slotM = s.match(/\b(12\s*[-–]\s*13|13\s*[-–]\s*14|14\s*[-–]\s*15|15\s*[-–]\s*16|16\s*[-–]\s*17)\b/);
  if (slotM) {
    out.svsSlot = slotM[1].replace(/\s*[–-]\s*/, "-");
    out.svsStatus = /not\s*sure|unsure|maybe/i.test(s) ? "Not Sure" : "Available";
  } else if (/not\s*sure|unsure|maybe/i.test(s)) {
    out.svsStatus = "Not Sure";
  } else if (/not\s*avail|unavail|cannot|can't/i.test(s)) {
    out.svsStatus = "Not Available";
  } else if (/\bsvs\b|\bavailable\b|\ball\s*hours?\b/i.test(s)) {
    out.svsStatus = "Available";
  }
  const tier = /T12|Exh?alted/i.test(s) ? "T12"
    : /T11|Helios/i.test(s) ? "T11"
    : /T10|Regular|Apex/i.test(s) ? "T10"
    : "";
  if (tier) {
    const hasInf = /Infantry|\bInf\b/i.test(s);
    const hasLan = /Lancer|\bLan\b/i.test(s);
    const hasMm  = /Marksman|\bMM\b/i.test(s);
    if (hasInf) out.tInf = tier;
    if (hasLan) out.tLan = tier;
    if (hasMm)  out.tMm  = tier;
    if (!hasInf && !hasLan && !hasMm && /all\s*troop/i.test(s)) {
      out.tInf = tier; out.tLan = tier; out.tMm = tier;
    }
  }
  if (!out.svsStatus && !tier) {
    const heroMatch = ALL_HEROES.find(h => s.toLowerCase().includes(h.toLowerCase()));
    if (heroMatch) out.hero = heroMatch;
  }
  return out;
}

async function pickGeminiModels(apiKey) {
  const preferred = [
    "gemini-3.1-flash-lite",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
    "gemini-flash-lite-latest",
    "gemini-flash-latest"
  ];
  try {
    const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey }
    });
    if (!resp.ok) return preferred;
    const data = await resp.json();
    const models = (data.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map(m => String(m.name || "").replace(/^models\//, ""));
    const flashModels = models.filter(id =>
      /^gemini-.*flash/i.test(id) && !/image|tts|audio|live|embedding|robotics|computer-use|omni/i.test(id)
    );
    const ordered = [];
    for (const pref of preferred) {
      if (flashModels.includes(pref) && !ordered.includes(pref)) ordered.push(pref);
    }
    for (const m of flashModels.reverse()) {
      if (!ordered.includes(m)) ordered.push(m);
    }
    if (ordered.length) return ordered;
  } catch (e) {}
  return preferred;
}

async function callGeminiWithFallback(models, apiKey, bodyObj, statusEl, shotLabel) {
  let lastErr = null;
  const maxTry = Math.min(models.length, 6);
  for (let mIdx = 0; mIdx < maxTry; mIdx++) {
    const modelId = models[mIdx];
    statusEl.textContent = mIdx === 0
      ? `Analyzing ${shotLabel} with ${modelId}...`
      : `Switching to ${modelId} for ${shotLabel}...`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify(bodyObj),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (resp.ok) return await resp.json();
      const errBody = await resp.json().catch(() => ({}));
      const detail = errBody?.error?.message || `HTTP ${resp.status}`;
      lastErr = new Error(`Gemini API error (${resp.status}): ${detail}`);
      if (resp.status === 503 || resp.status === 429 || resp.status === 404) {
        continue; // immediately try next available model
      }
      throw lastErr; // 400/401/403 etc. — stop immediately
    } catch (err) {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        lastErr = new Error(`${modelId} timed out — trying next model...`);
        continue;
      }
      if (err === lastErr) throw err;
      lastErr = err;
    }
  }
  throw lastErr || new Error("All Gemini models are temporarily busy. Please try again in a moment.");
}

async function analyzeWithGemini(files, apiKey, shotType, heroOverride, troopOverride, customPrompt = "", svsOverride = "") {
  const results = [];
  const status = document.getElementById("impStatus");
  const ov = applyTroopOverrideObj(troopOverride);
  const svsOv = applySvsOverrideObj(svsOverride, customPrompt);

  status.textContent = "Connecting to Gemini Vision...";
  const modelList = await pickGeminiModels(apiKey);

  const pollOptionMap = {};
  const parsedScreens = [];

  for (let i = 0; i < files.length; i++) {
    const { b64, mime } = await fileToBase64(files[i]);
    const heroLegendStr = HERO_LEGEND.map(g => `${g.gen}: Infantry=${g.inf} | Lancer=${g.lan} | Marksman=${g.mm}`).join("\n");
    const modeHint = shotType === "heroes_stars"
      ? "\nUSER SELECTED MODE: HERO PORTRAITS & STARS. Focus heavily on identifying EVERY visible [WoW] player's hero portraits (using face + top-left Shield/Spear/Bow class icon + bottom-right S1-S13 season badge) and counting ONLY the glowing cyan-blue stars (1-5) at the bottom of each portrait. Also capture any visible troop tiers and FC badges.\n"
      : shotType === "battle_report"
      ? "\nUSER SELECTED MODE: BATTLE REPORT. Set screenType=\"battle_report\". Match ONLY exact case-sensitive \"[WoW]\" (NEVER \"[wOw]\"), identify wowSide (\"left\" or \"right\") and wowName, and extract ONLY that side's heroes + stars, troop tiers, and FC badge.\n"
      : shotType === "svs"
      ? "\nUSER SELECTED MODE: SVS AVAILABILITY POLL. If this is an Alliance Vote options list (e.g. '2 12-13 UTC', '3 13-14', '4 14-15 UTC', 'Not Sure', 'Not Available'), set screenType=\"poll_options\" and fill pollOptions. If this is a Voted Members screen ('selected option N'), set screenType=\"poll\", pollOption=N, and extract EVERY player card (name, rank, power, fc). Do NOT assign Hero Poll votes.\n"
      : "";
    const customHint = String(customPrompt || "").trim()
      ? `\nHIGHEST-PRIORITY USER INSTRUCTION (FOLLOW THIS EXACTLY OVER ALL DEFAULTS): ${String(customPrompt).trim()}\n`
      : "";
    const prompt = `Extract Whiteout Survival player data from this screenshot as strict JSON:
{"screenType":"profile|roster|poll_options|poll|troops|battle_report","pollOption":null_or_number,"pollOptions":{"1":"option 1 text"},"battleReport":{"wowSide":"left|right|","wowName":"","left":{"tInf":"T12|T11|T10|Other|","tLan":"T12|T11|T10|Other|","tMm":"T12|T11|T10|Other|","fc":"FC10|FC9|...","heroes":[{"name":"HeroName","stars":5}]},"right":{"tInf":"T12|T11|T10|Other|","tLan":"T12|T11|T10|Other|","tMm":"T12|T11|T10|Other|","fc":"FC10|FC9|...","heroes":[{"name":"HeroName","stars":5}]}},"players":[{"playerId":"digits_or_empty","name":"string","rank":"R5|R4|R3|R2|R1|","powerM":number_in_millions,"fc":"FC10|FC9|...","tInf":"T12|T11|T10|Other|None|","tLan":"T12|T11|T10|Other|None|","tMm":"T12|T11|T10|Other|None|","svsStatus":"Available|Not Sure|Not Available|","svsSlot":"12-13|13-14|14-15|15-16|16-17|","heroes":[{"name":"HeroName","stars":5}]}]}${modeHint}${customHint}
HERO PORTRAIT LEGEND (use BOTH face + top-left class icon [Shield=Infantry, Spear/Lance=Lancer, Bow=Marksman] + bottom-right Season badge S2..S13 to identify EVERY hero portrait with 100% accuracy):
${heroLegendStr}
STAR LEVEL RULE: At the bottom of each hero portrait there are 5 snowflake/star slots. Count ONLY the glowing/lit cyan-blue stars (1 to 5). Unlit/dark/orange stars do NOT count (e.g. 4 lit blue stars + 1 dark/orange star = 4, 5 lit blue stars = 5).
CRITICAL RULES:
1. BATTLE REPORT (Mail / Chief Gear Comparison / Hero Comparison / Expert Comparison / Troop Power Comparison / Stat Bonuses):
   - Set screenType="battle_report" and leave "players": [].
   - CASE-SENSITIVE ALLIANCE CHECK: Our alliance tag is EXACTLY "[WoW]" (capital W, lowercase o, capital W). NEVER match "[wOw]", "[WOW]", "[wow]", or any other alliance!
   - If player names/avatars are visible at the top (left vs right), find which side has the EXACT case-sensitive "[WoW]" tag. Set battleReport.wowSide to "left" or "right" and battleReport.wowName to ONLY the name after "[WoW]" (e.g. "[WoW]Revan" -> "Revan"). Completely ignore the enemy player (e.g. "[wOw]Sion").
   - If "Hero Comparison" portraits are visible (left side vs right side), identify each side's heroes and star counts (1-5) using the HERO PORTRAIT LEGEND above into battleReport.left.heroes and battleReport.right.heroes.
   - If "Troop Power Comparison" troop portraits are visible (left side vs right side), read each side's troop tiers from the portraits ("Lv. 12.0" / XII -> "T12", "Lv. 11.0" / XI -> "T11", "Lv. 10.0" / X -> "T10"; if Lv. 9.0 / IX or lower, or unrecognized, or mixed tiers for the same troop type -> "Other") and their FC badge (e.g. 10 -> "FC10", 9 -> "FC9", 8 -> "FC8") into battleReport.left and battleReport.right.
2. BEAR RALLY / RALLY TEAM SCREEN (e.g. "Raging Bear", "Rallying", "Team: ...", showing players like "[WoW]Cruciatum ϟ", "[WoW]Annalafi", "[WoW]PaCo" with 3 hero portraits next to their name and optionally troop icons below):
   - Set screenType="troops" and extract EVERY visible "[WoW]" player (ONLY exact case-sensitive "[WoW]").
   - For EACH player, identify ALL 3 hero portraits next to their name using the HERO PORTRAIT LEGEND (face + Shield/Spear/Bow icon + S2..S13 badge) and count their lit cyan-blue stars (1-5) into "heroes": [{"name":"Hector","stars":5},{"name":"Mia","stars":4},{"name":"Rufus","stars":5}].
   - If troop icons are expanded under a player, also extract their Furnace Level badge (e.g. 9 -> "FC9", 10 -> "FC10") and troop tiers:
     - XII / Exalted / Exhalted -> "T12"
     - XI / Helios -> "T11"
     - X / Apex / Regular -> "T10"
     - MIXED tiers for the SAME troop type (e.g. BOTH "Helios Marksman" XI AND "Apex Marksman" X for the same player) OR IX or lower (IX, VIII, VII...) OR unrecognized Roman numeral -> "Other"!
3. If this is an "Alliance Vote" poll options screen (showing numbered options like "1 Infantry - T12 Exhalted", "2 Infantry - T11 Helios", "3 Infantry - T10 Regular", "4 Lancer - T12 Exhalted", etc.), set screenType="poll_options", fill "pollOptions" with every visible option number and its exact label, and leave "players": [].
4. If this is a "Voted Members" screen ("The following member(s) selected option N in this round of voting"), set screenType="poll", set "pollOption": N (the integer), and extract EVERY player card (including their rank badge R5/R4/R3/R2/R1 on the avatar, exact name, power, and furnace level).
5. If this is an Alliance Members 2-column grid screenshot, extract EVERY player card separately (both left and right columns). Assign the section rank banner above them (e.g. "R4 Da Bosses" -> "R4", "R3 Da Grunts" -> "R3", "R2 Da Fodder" -> "R2", "R1 Da Forgot" -> "R1", "R5" -> "R5") to every player below that banner until the next rank banner. If NO rank banner is visible above the top cards, leave rank as "" (empty string) for those top cards — do NOT guess!
6. If this is a Chief Profile screen (shows "Gift Showcase", "Chief Gear", "ID:", "Kills", etc.), there is ONLY ONE player on the entire screenshot. NEVER treat "Gift Showcase" or any UI label as a player!
7. Alliance tags like "[WoW]" are NOT part of the name — extract ONLY what comes AFTER "[WoW]" on the same line (e.g. "[WoW] Cruciatum ϟ" -> "Cruciatum ϟ").
8. NEVER translate, romanize, or invent characters in player names. Copy every player name verbatim in its exact original script (Korean Hangul, Japanese, Chinese, Arabic, Cyrillic, Latin, symbols, etc.). If a name is in Korean, keep it in Korean.
9. Power is shown next to a fist icon or under the "Power" label: billions convert to millions ("1.2B" = 1200, "1.3B" = 1300, "1B" = 1000), millions stay as numbers ("911.8M" = 911.8, "707M" = 707, "7.3M" = 7.3), full numbers like "456,512,340" convert to 456.5. CRITICAL: NEVER confuse "Kills" (sword/skull icon or under the "Kills" label) with Power — completely ignore Kills and extract ONLY Power.
10. Read the Furnace Level badge (e.g. golden 10 -> "FC10", orange 9 -> "FC9", purple 8 -> "FC8", etc.).
11. Always extract numeric playerId if visible next to "ID:".
Return ONLY valid JSON.`;

    const data = await callGeminiWithFallback(
      modelList,
      apiKey,
      {
        contents: [{
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mime, data: b64 } }
          ]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      },
      status,
      `screenshot ${i + 1} of ${files.length}`
    );
    const txt = (data.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(txt);
    if (parsed.pollOptions && typeof parsed.pollOptions === "object") {
      for (const [k, v] of Object.entries(parsed.pollOptions)) {
        if (v) pollOptionMap[String(k).trim()] = String(v).trim();
      }
    }
    parsedScreens.push(parsed);
  }

  const normHeroArr = arr => {
    if (!Array.isArray(arr)) return [];
    const map = new Map();
    for (const item of arr) {
      const name = canonicalHeroName(typeof item === "string" ? item : item?.name);
      if (!name) continue;
      const st = Math.max(0, Math.min(5, parseInt(item?.stars, 10) || 0));
      if (!map.has(name) || st > map.get(name)) map.set(name, st);
    }
    return Array.from(map.entries()).map(([name, stars]) => ({ name, stars }));
  };

  // Merge Battle Report screenshots in the batch (top header + Hero Comparison + scrolled Troop Power Comparison)
  const battleScreens = parsedScreens.filter(p => p.screenType === "battle_report" && p.battleReport);
  if (battleScreens.length) {
    let wowSide = "";
    let wowName = "";
    for (const bs of battleScreens) {
      const br = bs.battleReport;
      if (br.wowSide === "left" || br.wowSide === "right") wowSide = br.wowSide;
      if (br.wowName) wowName = stripAllianceTag(br.wowName);
    }
    if (wowSide && wowName) {
      let tInf = "", tLan = "", tMm = "", fc = "";
      const brHeroes = [];
      for (const bs of battleScreens) {
        const sideData = bs.battleReport?.[wowSide];
        if (!sideData) continue;
        if (sideData.tInf && troopRankVal(sideData.tInf) > troopRankVal(tInf)) tInf = sideData.tInf;
        if (sideData.tLan && troopRankVal(sideData.tLan) > troopRankVal(tLan)) tLan = sideData.tLan;
        if (sideData.tMm  && troopRankVal(sideData.tMm)  > troopRankVal(tMm))  tMm  = sideData.tMm;
        if (sideData.fc   && fcNum(sideData.fc) > fcNum(fc)) fc = sideData.fc;
        if (Array.isArray(sideData.heroes)) brHeroes.push(...sideData.heroes);
      }
      results.push({
        playerId: "",
        name: wowName,
        rank: "",
        power: 0,
        fc,
        tInf: ov.tInf || tInf,
        tLan: ov.tLan || tLan,
        tMm: ov.tMm || tMm,
        hero: "",
        detectedHeroes: normHeroArr(brHeroes)
      });
    }
  }

  for (const parsed of parsedScreens) {
    if (parsed.screenType === "poll_options" || parsed.screenType === "battle_report") continue;
    const optKey = parsed.pollOption != null ? String(parsed.pollOption).trim() : "";
    const mappedLabel = optKey ? (pollOptionMap[optKey] || "") : "";
    const mapped = mappedLabel ? parsePollOptionLabel(mappedLabel) : { tInf: "", tLan: "", tMm: "", hero: "", svsStatus: "", svsSlot: "" };
    const hasMappedTroops = !!(mapped.tInf || mapped.tLan || mapped.tMm);
    const hasMappedSvs = !!(mapped.svsStatus || mapped.svsSlot || svsOv.svsStatus || svsOv.svsSlot || shotType === "svs");

    const optHero = heroOverride || mapped.hero || (!hasMappedTroops && !hasMappedSvs && parsed.pollOption >= 1 && parsed.pollOption <= 7 ? POLL_HEROES[parsed.pollOption - 1] : "");
    const isHeroPoll = shotType === "poll" || (shotType === "auto" && parsed.screenType === "poll" && !troopOverride && !hasMappedTroops && !hasMappedSvs && !!optHero);
    const rawPlayers = (parsed.screenType === "profile" || shotType === "profile")
      ? (parsed.players || []).slice(0, 1)
      : (parsed.players || []);

    for (const pl of rawPlayers) {
      if (isOtherAllianceTag(pl.name)) continue;
      const cleanName = stripAllianceTag(pl.name || "");
      if (!cleanName || NON_PLAYER_LABELS.test(cleanName)) continue;
      const effSvsStatus = svsOv.svsStatus || mapped.svsStatus || (svsOv.svsSlot || mapped.svsSlot ? "Available" : "") || pl.svsStatus || (shotType === "svs" ? "Available" : "");
      const effSvsSlot   = svsOv.svsSlot   || mapped.svsSlot   || pl.svsSlot   || "";
      const cleanTier = (v) => (v && v !== "None") ? v : (parsed.screenType === "troops" && v === "None" ? "None" : "");
      results.push({
        playerId: String(pl.playerId || "").replace(/\D/g, ""),
        name: cleanName,
        rank: pl.rank || "",
        power: Number(pl.powerM) || 0,
        fc: pl.fc || "",
        tInf: ov.tInf || mapped.tInf || cleanTier(pl.tInf),
        tLan: ov.tLan || mapped.tLan || cleanTier(pl.tLan),
        tMm: ov.tMm || mapped.tMm || cleanTier(pl.tMm),
        svsStatus: effSvsStatus,
        svsSlot: effSvsSlot,
        hero: isHeroPoll ? optHero : "",
        detectedHeroes: normHeroArr(pl.heroes)
      });
    }
  }
  return results;
}

async function loadTesseract() {
  if (window.Tesseract) return window.Tesseract;
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    s.onload = () => resolve(window.Tesseract);
    s.onerror = () => reject(new Error("Could not load Tesseract.js OCR library"));
    document.head.appendChild(s);
  });
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function cropCanvasDataUrl(img, xFrac, yFrac, wFrac, hFrac, scale = 1.5, invertWhiteText = false) {
  const c = document.createElement("canvas");
  const sx = Math.floor(img.naturalWidth * xFrac);
  const sy = Math.floor(img.naturalHeight * yFrac);
  const sw = Math.floor(img.naturalWidth * wFrac);
  const sh = Math.floor(img.naturalHeight * hFrac);
  c.width = Math.max(1, Math.floor(sw * scale));
  c.height = Math.max(1, Math.floor(sh * scale));
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  if (invertWhiteText) {
    // Convert bright white game UI text on blue/purple cards -> crisp black ink on pure white background
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      let v;
      if (luma >= 215) v = 0;
      else if (luma <= 165) v = 255;
      else v = Math.round(255 * (215 - luma) / 50);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }
  return c.toDataURL("image/png");
}

function detectRankFromLine(line) {
  const s = String(line || "");
  const m = s.match(/\b(R[1-5])\b/i);
  if (m && /Boss|Grunt|Fodder|Forgot|Leader|\d+\s*\/\s*\d+/i.test(s)) {
    return m[1].toUpperCase();
  }
  if (/Da\s*Boss/i.test(s)) return "R4";
  if (/Da\s*Grunt/i.test(s)) return "R3";
  if (/Da\s*Fodder/i.test(s)) return "R2";
  if (/Da\s*Forgot/i.test(s)) return "R1";
  return "";
}

function parseColumnLines(lines, defaultRank, hero, ov, detInf, detLan, detMm) {
  const found = [];
  let currentRank = defaultRank || "";

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const rDetected = detectRankFromLine(line);
    if (rDetected) {
      currentRank = rDetected;
      continue;
    }

    if (/\bkills?\b/i.test(line)) continue;
    const pwrMatch = line.match(/(\d+(?:\.\d+)?)\s*([BM])\b/i);
    if (pwrMatch && li > 0) {
      const power = parsePowerStr(pwrMatch[0]);
      if (power < 0.5 || power > 5000) continue;

      // Look 1-2 lines above for the player name (skipping "Online", "hour(s) ago", etc.)
      let nameCandidate = "";
      for (let back = 1; back <= 2 && li - back >= 0; back++) {
        const rawPrev = lines[li - back];
        if (/Online|minute|hour|day|ago|Voted|Bosses|Grunts|Fodder|Forgot|Members|Search/i.test(rawPrev)) continue;
        if (/\d+(?:\.\d+)?\s*[BM]\b/i.test(rawPrev)) break;
        const cleaned = stripAllianceTag(rawPrev).replace(/^[\s.,:;|\-_=+*#@!%^&()[\]{}<>/\\]+/, "").trim();
        if (cleaned.length >= 2 && !NON_PLAYER_LABELS.test(cleaned)) {
          nameCandidate = cleaned;
          break;
        }
      }
      if (!nameCandidate) continue;

      // Look on same line or next line for Furnace Level (10, 9, 8, 7, 6, 5)
      const nextLine = lines[li + 1] || "";
      const fcMatch = (nextLine + " " + line).match(/\b(?:FC\s*)?(10|9|8|7|6|5)\b/i);
      const fc = fcMatch ? `FC${fcMatch[1]}` : "";

      found.push({
        playerId: "",
        name: nameCandidate,
        rank: currentRank,
        power,
        fc,
        tInf: ov.tInf || detInf,
        tLan: ov.tLan || detLan,
        tMm: ov.tMm || detMm,
        hero
      });
    }
  }
  return found;
}

function extractAllPowerCandidates(str) {
  const s = String(str || "");
  const matches = s.match(/\d+(?:[.,]\d+)?\s*[BM]\b|\b\d{1,3}(?:,\d{3}){2,3}\b|\b\d{1,3}\.\d\b/gi) || [];
  const vals = [];
  for (const m of matches) {
    const p = parsePowerStr(m);
    if (p >= 0.5 && p <= 5000) vals.push(p);
  }
  return vals;
}

function extractProfilePower(useLines, fullLines) {
  const lineSets = [fullLines, useLines];

  // 1. Explicit "Power" label on the same line (ignoring anything from "Kills" onward)
  for (const arr of lineSets) {
    for (const l of arr) {
      const pIdx = l.search(/\bpower\b/i);
      if (pIdx < 0) continue;
      let slice = l.slice(pIdx);
      const kIdx = slice.search(/\bkills?\b/i);
      if (kIdx >= 0) slice = slice.slice(0, kIdx);
      const p = parsePowerStr(slice);
      if (p >= 0.5 && p <= 5000) return p;
    }
  }

  // 2. "Power" header line followed by value line(s) (handles both stacked and "Power   Kills" side-by-side)
  for (const arr of lineSets) {
    for (let i = 0; i < arr.length; i++) {
      const l = arr[i];
      const pIdx = l.search(/\bpower\b/i);
      if (pIdx < 0) continue;
      const kIdx = l.search(/\bkills?\b/i);
      for (let off = 1; off <= 2 && i + off < arr.length; off++) {
        const nextL = arr[i + off];
        if (/\bkills?\b/i.test(nextL) && !/\bpower\b/i.test(nextL)) break;
        const cands = extractAllPowerCandidates(nextL);
        if (!cands.length) continue;
        // If "Kills" appeared before "Power" on the header line and there are 2 numbers, take the 2nd
        if (kIdx >= 0 && kIdx < pIdx && cands.length >= 2) return cands[1];
        return cands[0];
      }
    }
  }

  // 3. Fallback: scan unlabeled lines while strictly skipping Kills lines and values directly under a Kills label
  for (const arr of [useLines, fullLines]) {
    for (let i = 0; i < arr.length; i++) {
      const l = arr[i];
      if (/\bkills?\b/i.test(l)) continue;
      const prev = i > 0 ? arr[i - 1] : "";
      if (/\bkills?\b/i.test(prev) && !/\bpower\b/i.test(prev) && parsePowerStr(prev) === 0) continue;
      const p = parsePowerStr(l);
      if (p >= 0.5 && p <= 5000) return p;
    }
  }
  return 0;
}

async function analyzeWithOCR(files, shotType, heroOverride, troopOverride) {
  const status = document.getElementById("impStatus");
  status.textContent = "Loading built-in OCR engine (English + Korean)...";
  const Tesseract = await loadTesseract();
  const worker = await Tesseract.createWorker("eng+kor");
  const results = [];
  const ov = applyTroopOverrideObj(troopOverride);

  try {
  for (let i = 0; i < files.length; i++) {
    status.textContent = `Scanning screenshot ${i + 1} of ${files.length} (EN + KR)...`;
    const fullRes = await worker.recognize(files[i]);
    const text = fullRes.data.text || "";
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    const isProfile = shotType === "profile" ||
      (shotType === "auto" && (/gift\s*showcase|chief\s*profile|chief\s*gear|hero\s*gear/i.test(text) || /\bID\s*[:#]?\s*\d{7,11}\b/i.test(text)) && !/voted\s*members|alliance\s*members/i.test(text));

    const detInf = /T12.*Inf|Inf.*T12/i.test(text) ? "T12" : /T11.*Inf|Inf.*T11/i.test(text) ? "T11" : "";
    const detLan = /T12.*Lan|Lan.*T12/i.test(text) ? "T12" : /T11.*Lan|Lan.*T11/i.test(text) ? "T11" : "";
    const detMm  = /T12.*Mark|Mark.*T12/i.test(text) ? "T12" : /T11.*Mark|Mark.*T11/i.test(text) ? "T11" : "";

    // Single-player Chief Profile / Gift Showcase screenshot -> extract ONLY 1 player!
    if (isProfile) {
      // Crop the Chief Profile text area (excluding left avatar & right "..." button) and convert white text -> black on white
      const img = await loadImageFromFile(files[i]);
      const cardUrl = cropCanvasDataUrl(img, 0.37, 0.45, 0.39, 0.31, 2.5, true);
      const cardRes = await worker.recognize(cardUrl);
      const cardText = cardRes.data.text || "";
      const cardLines = cardText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const useText = cardLines.length >= 2 ? cardText : text;
      const useLines = cardLines.length >= 2 ? cardLines : lines;

      const idMatch = useText.match(/\bID\s*[:#]?\s*(\d{7,11})\b/i) || text.match(/\bID\s*[:#]?\s*(\d{7,11})\b/i) || useText.match(/\b(\d{8,10})\b/);
      const gameId = idMatch ? idMatch[1] : "";

      let name = "";
      const isGoodTagLine = l => {
        if (!/\[[^\]]{1,8}\]\s*\S+/.test(l)) return false;
        const c = stripAllianceTag(l);
        return c.length >= 1 && !NON_PLAYER_LABELS.test(c) && !/^\d+$/.test(c);
      };
      const tagLine = useLines.find(isGoodTagLine) || lines.find(isGoodTagLine);
      if (tagLine) {
        name = stripAllianceTag(tagLine);
      } else {
        for (const l of useLines) {
          const c = stripAllianceTag(l);
          if (c.length >= 2 && c.length <= 36 && !NON_PLAYER_LABELS.test(c) && !/^\d+$/.test(c) && !/\b(ID|Power|Kills|State|Alliance)\b/i.test(c)) {
            name = c;
            break;
          }
        }
      }

      const power = extractProfilePower(useLines, lines);

      const fcMatch = (useText + " " + text).match(/\bFC\s*(10|9|8|7|6|5)\b/i);
      const fc = fcMatch ? `FC${fcMatch[1]}` : "";

      if (gameId || name) {
        results.push({
          playerId: gameId,
          name: name || (gameId ? `ID ${gameId}` : ""),
          rank: "",
          power,
          fc,
          tInf: ov.tInf || detInf,
          tLan: ov.tLan || detLan,
          tMm: ov.tMm || detMm,
          hero: ""
        });
      }
      continue;
    }

    // 2-Column Roster or Alliance Poll screenshot -> split left & right columns cleanly!
    let detectedOption = null;
    const optMatch = text.match(/option\s*(\d)/i);
    if (optMatch) detectedOption = parseInt(optMatch[1], 10);
    const isHeroPoll = shotType === "poll" || (shotType === "auto" && !troopOverride && (detectedOption !== null || /voted members/i.test(text)));
    const hero = isHeroPoll ? (heroOverride || (detectedOption >= 1 && detectedOption <= 7 ? POLL_HEROES[detectedOption - 1] : "")) : "";

    // Find top rank banner from full-width scan (e.g., "R4 Da Bosses")
    let topBannerRank = "";
    for (const l of lines) {
      const r = detectRankFromLine(l);
      if (r) { topBannerRank = r; break; }
    }

    const img = await loadImageFromFile(files[i]);
    // Crop ONLY the text strips of Left cards (x: 20%..49%) and Right cards (x: 68%..97%),
    // excluding avatars and converting bright white text on blue cards -> crisp black on white!
    const leftUrl  = cropCanvasDataUrl(img, 0.20, 0.16, 0.29, 0.84, 2.0, true);
    const rightUrl = cropCanvasDataUrl(img, 0.68, 0.16, 0.29, 0.84, 2.0, true);

    const leftRes  = await worker.recognize(leftUrl);
    const rightRes = await worker.recognize(rightUrl);

    const leftLines  = (leftRes.data.text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const rightLines = (rightRes.data.text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    results.push(...parseColumnLines(leftLines, topBannerRank, hero, ov, detInf, detLan, detMm));
    results.push(...parseColumnLines(rightLines, topBannerRank, hero, ov, detInf, detLan, detMm));
  }
  } finally {
    await worker.terminate();
  }
  return results;
}

function computeRowDiff(r, match) {
  if (!match) return ["New player"];
  const diffs = [];
  if (r.playerId && !match.playerId) diffs.push(`+ID ${r.playerId}`);
  const newName = stripAllianceTag(r.name || "");
  if (newName && newName !== match.name && !/^ID\s*\d+$/i.test(newName) && r.playerId && match.playerId && String(r.playerId).trim() === String(match.playerId).trim()) {
    diffs.push(`Name ${match.name}→${newName}`);
  }
  if (r.rank && r.rank !== match.rank) diffs.push(`Rank ${match.rank}→${r.rank}`);
  if (r.power > 0 && Math.abs((r.power || 0) - (match.power || 0)) >= 0.1) {
    diffs.push(`Power ${fmtPower(match.power)}→${fmtPower(r.power)}`);
  }
  if (r.fc && fcNum(r.fc) > fcNum(match.fc)) diffs.push(`FC ${match.fc || "—"}→${r.fc}`);
  if (r.tInf && r.tInf !== match.tInf && (r.tInf === "Other" || troopRankVal(r.tInf) > troopRankVal(match.tInf))) diffs.push(`Inf ${r.tInf}`);
  if (r.tLan && r.tLan !== match.tLan && (r.tLan === "Other" || troopRankVal(r.tLan) > troopRankVal(match.tLan))) diffs.push(`Lan ${r.tLan}`);
  if (r.tMm  && r.tMm  !== match.tMm  && (r.tMm  === "Other" || troopRankVal(r.tMm)  > troopRankVal(match.tMm)))  diffs.push(`MM ${r.tMm}`);
  const rowSlots = Array.isArray(r.svsSlots) && r.svsSlots.length ? r.svsSlots : (r.svsSlot ? [r.svsSlot] : []);
  if (r.svsStatus || rowSlots.length) {
    const targetM = (document.getElementById("impSvsMonth")?.value || activeSvsMonth || currentMonthIso());
    const curSvs = getSvsForMonth(match, targetM);
    const addedSlots = rowSlots.filter(sl => curSvs.slots[sl] !== "Yes");
    if (addedSlots.length) {
      diffs.push(`+SVS ${addedSlots.join(", ")} UTC`);
    } else if (r.svsStatus && r.svsStatus !== curSvs.status) {
      diffs.push(`SVS ${r.svsStatus}`);
    }
  }
  if (r.hero && !hasHeroVal((match.heroes || {})[r.hero])) diffs.push(`+${r.hero} MAX`);
  for (const dh of (r.detectedHeroes || [])) {
    const cur = (match.heroes || {})[dh.name];
    const nextVal = dh.stars >= 1 && dh.stars <= 5 ? `${dh.stars}★` : "Yes";
    if (!cur || (cur !== nextVal && (dh.stars > heroStarsNum(cur) || cur === "Yes" && dh.stars >= 1))) {
      diffs.push(`+${dh.name} ${nextVal}`);
    }
  }
  return diffs;
}

document.getElementById("btnAnalyzeShots").addEventListener("click", async () => {
  requirePin(async () => {
    const engine = document.getElementById("impEngine").value;
    const shotType = document.getElementById("impType")?.value || "auto";
    const heroOverride = document.getElementById("impHeroOverride")?.value || "";
    const troopOverride = document.getElementById("impTroopOverride")?.value || "";
    const svsOverride = document.getElementById("impSvsOverride")?.value || "";
    const status = document.getElementById("impStatus");
    const btn = document.getElementById("btnAnalyzeShots");
    btn.disabled = true;

    try {
      let raw = [];
      if (engine === "gemini") {
        const key = document.getElementById("impGeminiKey").value.trim();
        if (!key) {
          status.textContent = "Please enter your Gemini API key (or switch to Built-in Browser OCR).";
          btn.disabled = false;
          return;
        }
        localStorage.setItem(GEMINI_KEY_STORAGE, key);
        const customPrompt = (document.getElementById("impCustomPrompt")?.value || "").trim();
        raw = await analyzeWithGemini(uploadedFiles, key, shotType, heroOverride, troopOverride, customPrompt, svsOverride);
      } else {
        if (shotType === "heroes_stars" || shotType === "battle_report") {
          status.textContent = "Hero Portrait & Battle Report recognition requires Gemini Vision AI. Switch Analysis Engine above to Gemini Vision AI.";
          btn.disabled = false;
          return;
        }
        raw = await analyzeWithOCR(uploadedFiles, shotType, heroOverride, troopOverride);
        const svsOv = applySvsOverrideObj(svsOverride, document.getElementById("impCustomPrompt")?.value || "");
        if (svsOv.svsStatus || svsOv.svsSlot || shotType === "svs") {
          raw = raw.map(x => ({
            ...x,
            svsStatus: svsOv.svsStatus || (shotType === "svs" ? "Available" : ""),
            svsSlot: svsOv.svsSlot || "",
            hero: ""
          }));
        }
      }

      // Deduplicate & MERGE across all screenshots in the batch so the same player NEVER appears twice!
      const mergedMap = new Map();
      const aliasToKey = new Map();
      const normNameKey = nm => {
        const clean = stripAllianceTag(nm);
        const a = normSearch(clean).replace(/[^a-z0-9]/g, "");
        return a.length >= 2 ? a : clean.toLowerCase();
      };

      for (const r of raw) {
        const cleanName = stripAllianceTag(r.name);
        if (!r.playerId && (!cleanName || NON_PLAYER_LABELS.test(cleanName))) continue;
        const match = findMatchingPlayer(cleanName, r.playerId);

        const keys = [];
        if (match) keys.push(`ex:${match.id}`);
        if (r.playerId) keys.push(`pid:${String(r.playerId).trim()}`);
        const nk = normNameKey(cleanName);
        if (nk) keys.push(`nm:${nk}`);

        let primaryKey = null;
        for (const k of keys) {
          if (aliasToKey.has(k)) { primaryKey = aliasToKey.get(k); break; }
        }
        if (!primaryKey) primaryKey = keys[0];
        for (const k of keys) aliasToKey.set(k, primaryKey);

        const incomingSlots = Array.isArray(r.svsSlots) ? r.svsSlots.filter(Boolean) : (r.svsSlot ? [r.svsSlot] : []);
        const incomingHeroes = [...(Array.isArray(r.detectedHeroes) ? r.detectedHeroes : [])];
        if (r.hero) incomingHeroes.push({ name: canonicalHeroName(r.hero), stars: 0 });

        if (mergedMap.has(primaryKey)) {
          const cur = mergedMap.get(primaryKey);
          if (r.playerId && !cur.playerId) cur.playerId = String(r.playerId).trim();
          if (r.rank && (!cur.rank || cur.rank === "R3")) cur.rank = r.rank;
          if (r.power > (cur.power || 0)) cur.power = r.power;
          if (r.fc && fcNum(r.fc) > fcNum(cur.fc)) cur.fc = r.fc;
          if (r.tInf && (r.tInf === "Other" || troopRankVal(r.tInf) > troopRankVal(cur.tInf))) cur.tInf = r.tInf;
          if (r.tLan && (r.tLan === "Other" || troopRankVal(r.tLan) > troopRankVal(cur.tLan))) cur.tLan = r.tLan;
          if (r.tMm  && (r.tMm  === "Other" || troopRankVal(r.tMm)  > troopRankVal(cur.tMm)))  cur.tMm  = r.tMm;
          if (r.svsStatus && (!cur.svsStatus || r.svsStatus === "Available")) cur.svsStatus = r.svsStatus;
          for (const sl of incomingSlots) {
            if (!cur.svsSlots.includes(sl)) cur.svsSlots.push(sl);
          }
          cur.svsSlot = cur.svsSlots[0] || "";
          if (cur.svsSlots.length && !cur.svsStatus) cur.svsStatus = "Available";
          if (r.hero && !cur.hero) cur.hero = r.hero;
          for (const ih of incomingHeroes) {
            const exH = cur.detectedHeroes.find(x => x.name.toLowerCase() === ih.name.toLowerCase());
            if (!exH) cur.detectedHeroes.push({ ...ih });
            else if (ih.stars > exH.stars) exH.stars = ih.stars;
          }
          if (!cur.matchedId && match) {
            cur.matchedId = match.id;
            cur.matchedName = match.name;
          }
        } else {
          const matchedById = !!(match && r.playerId && match.playerId && String(match.playerId).trim() === String(r.playerId).trim());
          const hasRealNewName = !!(cleanName && !/^ID\s*\d+$/i.test(cleanName));
          mergedMap.set(primaryKey, {
            playerId: r.playerId || (match ? (match.playerId || "") : ""),
            name: (matchedById && hasRealNewName) ? cleanName : (match ? match.name : cleanName),
            rawName: cleanName,
            rank: r.rank || (match ? match.rank : "R3"),
            power: r.power || (match ? match.power : 0),
            fc: r.fc || (match ? match.fc : ""),
            tInf: r.tInf || "",
            tLan: r.tLan || "",
            tMm: r.tMm || "",
            svsStatus: r.svsStatus || (incomingSlots.length ? "Available" : ""),
            svsSlot: incomingSlots[0] || "",
            svsSlots: [...new Set(incomingSlots)],
            hero: r.hero || "",
            detectedHeroes: incomingHeroes.filter(x => x.name),
            matchedId: match ? match.id : null,
            matchedName: match ? match.name : null
          });
        }
      }

      extractedRows = [];
      for (const rowObj of mergedMap.values()) {
        const match = rowObj.matchedId ? players.find(p => p.id === rowObj.matchedId) : null;
        // If only a single poll hero with 0 stars came from r.hero, keep it in r.hero (not duplicated in detectedHeroes)
        if (rowObj.hero && rowObj.detectedHeroes.length === 1 && rowObj.detectedHeroes[0].name === rowObj.hero && rowObj.detectedHeroes[0].stars === 0) {
          rowObj.detectedHeroes = [];
        }
        const diffs = computeRowDiff(rowObj, match);
        rowObj.diffs = diffs;
        rowObj.apply = diffs.length > 0;
        extractedRows.push(rowObj);
      }

      const changedCount = extractedRows.filter(x => x.diffs.length > 0).length;
      saveImportDraft();
      status.textContent = extractedRows.length
        ? `Done! Found ${extractedRows.length} player(s) — ${changedCount} with new/updated info. Review below and click Apply.`
        : (engine === "gemini"
          ? "No player entries detected by Gemini Vision AI. Check Screenshot Type or try a clearer screenshot."
          : "No player entries detected by Browser OCR. Switch Analysis Engine above to Gemini Vision AI.");
      renderImportPreview();
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
    } finally {
      btn.disabled = uploadedFiles.length === 0;
    }
  });
});

function renderImportPreview() {
  const panel = document.getElementById("impPreviewPanel");
  if (!extractedRows.length) {
    panel.classList.add("hidden");
    return;
  }
  panel.classList.remove("hidden");
  const updates = extractedRows.filter(r => r.matchedId && r.diffs.length > 0).length;
  const unchanged = extractedRows.filter(r => r.matchedId && r.diffs.length === 0).length;
  const adds = extractedRows.filter(r => !r.matchedId).length;
  document.getElementById("impPreviewSummary").textContent =
    `${updates} update(s) · ${adds} new player(s) · ${unchanged} already up-to-date (unchecked). Only checked changes will be applied.`;

  const tierSelect = (i, field, val) => `
    <select class="mini-select" data-imp-idx="${i}" data-imp-field="${field}">
      <option value="">—</option>
      ${["T12","T11","T10","Other","None"].map(t => `<option value="${t}" ${val === t ? "selected" : ""}>${t}</option>`).join("")}
    </select>
  `;

  document.getElementById("impPreviewTbody").innerHTML = extractedRows.map((r, i) => {
    const statusBadge = !r.matchedId
      ? '<span class="tag tag-yes">NEW</span>'
      : r.diffs.length > 0
      ? '<span class="tag tag-t11">UPDATE</span>'
      : '<span class="tag">UP TO DATE</span>';
    const diffText = r.diffs.length
      ? r.diffs.map(d => `<span class="tag tag-t12" style="margin:1px 2px;">${esc(d)}</span>`).join("")
      : '<span class="muted">No changes</span>';
    return `
      <tr style="${r.diffs.length === 0 ? "opacity:0.55;" : ""}">
        <td class="c"><input type="checkbox" data-imp-idx="${i}" data-imp-field="apply" ${r.apply ? "checked" : ""} /></td>
        <td>${statusBadge}</td>
        <td>${diffText}</td>
        <td><input class="mini-input num" style="width:96px;" data-imp-idx="${i}" data-imp-field="playerId" value="${esc(r.playerId || "")}" placeholder="ID" /></td>
        <td><input class="mini-input" data-imp-idx="${i}" data-imp-field="name" value="${esc(r.name)}" /></td>
        <td>
          <select class="mini-select" data-imp-idx="${i}" data-imp-field="rank">
            ${["R5","R4","R3","R2","R1","Sheet"].map(rk => `<option value="${rk}" ${r.rank === rk ? "selected" : ""}>${rk}</option>`).join("")}
          </select>
        </td>
        <td><input type="text" class="mini-input num" data-imp-idx="${i}" data-imp-field="power" value="${esc(fmtPowerInput(r.power))}" placeholder="e.g. 1B or 911.8M" /></td>
        <td>
          <select class="mini-select" data-imp-idx="${i}" data-imp-field="fc">
            <option value="">—</option>
            ${["FC10","FC9","FC8","FC7","FC6","FC5"].map(f => `<option value="${f}" ${r.fc === f ? "selected" : ""}>${f}</option>`).join("")}
          </select>
        </td>
        <td>${tierSelect(i, "tInf", r.tInf)}</td>
        <td>${tierSelect(i, "tLan", r.tLan)}</td>
        <td>${tierSelect(i, "tMm", r.tMm)}</td>
        <td>
          <select class="mini-select" data-imp-idx="${i}" data-imp-field="svsCombo">
            <option value="">—</option>
            ${[
              ["AVAIL_12-13", "✅ 12–13 UTC"],
              ["AVAIL_13-14", "✅ 13–14 UTC"],
              ["AVAIL_14-15", "✅ 14–15 UTC"],
              ["AVAIL_15-16", "✅ 15–16 UTC"],
              ["AVAIL_16-17", "✅ 16–17 UTC"],
              ["AVAIL_ALL",   "✅ Available"],
              ["UNSURE",      "🤔 Not Sure"],
              ["UNAVAIL",     "❌ Not Avail"]
            ].map(([val, lbl]) => {
              const curVal = r.svsStatus === "Not Sure" ? "UNSURE"
                : r.svsStatus === "Not Available" ? "UNAVAIL"
                : r.svsSlot ? `AVAIL_${r.svsSlot}`
                : r.svsStatus === "Available" ? "AVAIL_ALL" : "";
              return `<option value="${val}" ${curVal === val ? "selected" : ""}>${lbl}</option>`;
            }).join("")}
          </select>
        </td>
        <td>
          ${(r.detectedHeroes && r.detectedHeroes.length)
            ? `<input type="text" class="mini-input" style="min-width:170px;" data-imp-idx="${i}" data-imp-field="detectedHeroes" value="${esc(fmtDetectedHeroesText(r.detectedHeroes))}" placeholder="e.g. Hector 5★, Mia 4★" />`
            : `<select class="mini-select" data-imp-idx="${i}" data-imp-field="hero">
                <option value="">—</option>
                ${ALL_HEROES.map(h => `<option value="${esc(h)}" ${r.hero === h ? "selected" : ""}>${esc(h)}</option>`).join("")}
              </select>`}
        </td>
      </tr>
    `;
  }).join("");
}

document.getElementById("impPreviewTbody").addEventListener("input", e => {
  const el = e.target;
  if (el.dataset.impIdx === undefined) return;
  const idx = Number(el.dataset.impIdx);
  const field = el.dataset.impField;
  if (field === "apply") extractedRows[idx].apply = el.checked;
  else if (field === "power") extractedRows[idx].power = parsePowerInput(el.value);
  else if (field === "detectedHeroes") extractedRows[idx].detectedHeroes = parseDetectedHeroesText(el.value);
  else if (field === "svsCombo") {
    const parsedSvs = applySvsOverrideObj(el.value);
    extractedRows[idx].svsStatus = parsedSvs.svsStatus;
    extractedRows[idx].svsSlot = parsedSvs.svsSlot;
    extractedRows[idx].svsSlots = parsedSvs.svsSlot ? [parsedSvs.svsSlot] : [];
  }
  else extractedRows[idx][field] = el.value;

  // If user edits Player ID and it matches an existing player, link to that player & update status badge live!
  if (field === "playerId") {
    const cleanId = String(extractedRows[idx].playerId || "").trim();
    const byId = cleanId ? players.find(p => p.playerId && String(p.playerId).trim() === cleanId) : null;
    if (byId) {
      extractedRows[idx].matchedId = byId.id;
      extractedRows[idx].matchedName = byId.name;
      extractedRows[idx].diffs = computeRowDiff(extractedRows[idx], byId);
      extractedRows[idx].apply = extractedRows[idx].diffs.length > 0;
    } else {
      const byName = findMatchingPlayer(extractedRows[idx].name, "");
      extractedRows[idx].matchedId = byName ? byName.id : null;
      extractedRows[idx].matchedName = byName ? byName.name : null;
      extractedRows[idx].diffs = computeRowDiff(extractedRows[idx], byName);
      extractedRows[idx].apply = extractedRows[idx].diffs.length > 0;
    }
    const tr = el.closest("tr");
    if (tr) {
      const r = extractedRows[idx];
      const cells = tr.querySelectorAll("td");
      const chk = tr.querySelector('input[data-imp-field="apply"]');
      if (chk) chk.checked = r.apply;
      if (cells[1]) {
        cells[1].innerHTML = !r.matchedId
          ? '<span class="tag tag-yes">NEW</span>'
          : r.diffs.length > 0
          ? '<span class="tag tag-t11">UPDATE</span>'
          : '<span class="tag">UP TO DATE</span>';
      }
      if (cells[2]) {
        cells[2].innerHTML = r.diffs.length
          ? r.diffs.map(d => `<span class="tag tag-t12" style="margin:1px 2px;">${esc(d)}</span>`).join("")
          : '<span class="muted">No changes</span>';
      }
      tr.style.opacity = r.diffs.length === 0 ? "0.55" : "";
    }
    const updates = extractedRows.filter(r => r.matchedId && r.diffs.length > 0).length;
    const unchanged = extractedRows.filter(r => r.matchedId && r.diffs.length === 0).length;
    const adds = extractedRows.filter(r => !r.matchedId).length;
    document.getElementById("impPreviewSummary").textContent =
      `${updates} update(s) · ${adds} new player(s) · ${unchanged} already up-to-date (unchecked). Only checked changes will be applied.`;
  }
  saveImportDraft();
});

document.getElementById("btnApplyImport").addEventListener("click", () => {
  requirePin(async () => {
    let updatedCount = 0;
    let addedCount = 0;
    const touched = [];
    for (const r of extractedRows) {
      if (!r.apply || (!r.name.trim() && !r.playerId)) continue;
      const existing = r.matchedId
        ? players.find(p => p.id === r.matchedId)
        : findMatchingPlayer(r.name, r.playerId);
      if (existing) {
        if (r.playerId && !existing.playerId) existing.playerId = r.playerId.trim();
        const cleanedImportName = stripAllianceTag(r.name);
        if (cleanedImportName && !/^ID\s*\d+$/i.test(cleanedImportName) && r.playerId && existing.playerId && String(existing.playerId).trim() === String(r.playerId).trim()) {
          // Matched by authoritative Player ID: update name if player renamed in-game
          if (existing.name && existing.name !== cleanedImportName && !existing.sheetName) {
            existing.sheetName = existing.name;
          }
          existing.name = cleanedImportName;
        }
        if (r.rank) { existing.rank = r.rank; existing.rankTitle = RANK_META[r.rank]?.label || r.rank; }
        if (r.power > 0) existing.power = r.power;
        if (r.fc && fcNum(r.fc) >= fcNum(existing.fc)) existing.fc = r.fc;
        if (r.tInf && (r.tInf === "Other" || troopRankVal(r.tInf) >= troopRankVal(existing.tInf))) existing.tInf = r.tInf;
        if (r.tLan && (r.tLan === "Other" || troopRankVal(r.tLan) >= troopRankVal(existing.tLan))) existing.tLan = r.tLan;
        if (r.tMm && (r.tMm === "Other" || troopRankVal(r.tMm) >= troopRankVal(existing.tMm))) existing.tMm = r.tMm;
        const rowSlots = Array.isArray(r.svsSlots) && r.svsSlots.length ? r.svsSlots : (r.svsSlot ? [r.svsSlot] : []);
        if (r.svsStatus || rowSlots.length) {
          const targetM = document.getElementById("impSvsMonth")?.value || activeSvsMonth || currentMonthIso();
          const curSvs = getSvsForMonth(existing, targetM);
          const nextSlots = { ...(curSvs.slots || {}) };
          let nextStatus = r.svsStatus || curSvs.status || "Available";
          if (nextStatus === "Not Available") {
            SVS_SLOTS.forEach(s => { nextSlots[s] = "No"; });
          } else {
            for (const sl of rowSlots) nextSlots[sl] = "Yes";
          }
          existing.svsByMonth = { ...(existing.svsByMonth || {}), [targetM]: { status: nextStatus, slots: nextSlots } };
          existing.svsStatus = nextStatus;
          existing.svsSlots = nextSlots;
          existing.svsUpdatedMonth = targetM;
        }
        if (r.hero) {
          existing.heroes = existing.heroes || {};
          if (!hasHeroVal(existing.heroes[r.hero])) existing.heroes[r.hero] = "Yes";
        }
        if (Array.isArray(r.detectedHeroes) && r.detectedHeroes.length) {
          existing.heroes = existing.heroes || {};
          for (const dh of r.detectedHeroes) {
            const hName = canonicalHeroName(dh.name);
            if (!hName) continue;
            const nextVal = dh.stars >= 1 && dh.stars <= 5 ? `${dh.stars}★` : "Yes";
            const cur = existing.heroes[hName];
            if (!cur || cur === "No" || cur === "Yes" || dh.stars >= heroStarsNum(cur)) {
              existing.heroes[hName] = nextVal;
            }
          }
        }
        touched.push(existing);
        updatedCount++;
      } else {
        const heroesObj = {};
        if (r.hero) heroesObj[r.hero] = "Yes";
        for (const dh of (r.detectedHeroes || [])) {
          const hName = canonicalHeroName(dh.name);
          if (hName) heroesObj[hName] = dh.stars >= 1 && dh.stars <= 5 ? `${dh.stars}★` : "Yes";
        }
        const targetM = document.getElementById("impSvsMonth")?.value || activeSvsMonth || currentMonthIso();
        const rowSlots = Array.isArray(r.svsSlots) && r.svsSlots.length ? r.svsSlots : (r.svsSlot ? [r.svsSlot] : []);
        const newSvsSlots = {};
        for (const sl of rowSlots) newSvsSlots[sl] = "Yes";
        const newSvsStatus = r.svsStatus || (rowSlots.length ? "Available" : "");
        const newRec = {
          id: Math.max(0, ...players.map(p => p.id)) + 1,
          name: stripAllianceTag(r.name),
          sheetName: "",
          playerId: (r.playerId || "").trim(),
          rank: r.rank || "R3",
          rankTitle: RANK_META[r.rank || "R3"]?.label || "R3",
          power: r.power || 0,
          fc: r.fc || "",
          infCamp: "", mmCamp: "", lanCamp: "",
          tInf: r.tInf || "", tLan: r.tLan || "", tMm: r.tMm || "",
          heroes: heroesObj,
          svsStatus: newSvsStatus,
          svsUpdatedMonth: newSvsStatus ? targetM : "",
          svsSlots: newSvsSlots,
          svsByMonth: newSvsStatus ? { [targetM]: { status: newSvsStatus, slots: newSvsSlots } } : {},
          notes: "Imported from screenshot"
        };
        players.push(newRec);
        touched.push(newRec);
        addedCount++;
      }
    }
    if (useLiveApi) {
      try {
        await apiFetch("admin/bulk", { method: "POST", body: JSON.stringify({ players: touched }) });
        await syncFromLiveApi(true);
      } catch (err) {
        document.getElementById("impStatus").textContent = `Error saving live: ${err.message}`;
        return;
      }
    } else {
      savePlayers();
      renderAll();
    }
    document.getElementById("impStatus").textContent = `✅ Applied live! Updated ${updatedCount} player(s) and added ${addedCount} new player(s) across all tabs.`;
    extractedRows = [];
    saveImportDraft();
    document.getElementById("impPreviewPanel").classList.add("hidden");
  });
});

/* ---------- TAB 8: ADD / EDIT / DELETE PLAYER ---------- */
function populateEditorControls() {
  const sel = document.getElementById("editorSelectExisting");
  const prev = sel.value;
  sel.innerHTML = `<option value="">+ Create New Player</option>` +
    [...players].sort((a, b) => a.name.localeCompare(b.name))
      .map(p => `<option value="${p.id}">${esc(p.name)} (${esc(p.rank)})</option>`).join("");
  if (prev && players.some(p => String(p.id) === prev)) sel.value = prev;

  if (!document.getElementById("edHeroesGrid").children.length) {
    document.getElementById("edHeroesGrid").innerHTML = ALL_HEROES.map(h =>
      `<label class="check-pill"><input type="checkbox" name="edHero" value="${esc(h)}" /> ${esc(h)}</label>`
    ).join("");
  }
  if (!document.getElementById("edSvsGrid").children.length) {
    document.getElementById("edSvsGrid").innerHTML = SVS_SLOTS.map(s =>
      `<label class="check-pill"><input type="checkbox" name="edSlot" value="${s}" /> ${s} UTC</label>`
    ).join("");
  }
}

function loadPlayerIntoEditor(playerId) {
  populateEditorControls();
  const p = players.find(x => x.id === Number(playerId));
  document.getElementById("editorSaveMsg").textContent = "";
  document.getElementById("editorSelectExisting").value = p ? String(p.id) : "";
  document.getElementById("btnDeletePlayer").classList.toggle("hidden", !p);
  document.getElementById("btnResetPlayerPasscode").classList.toggle("hidden", !(p && isPlayerClaimed(p.id)));
  document.getElementById("editorHeading").textContent = p ? `Editing: ${p.name}` : "Add New Alliance Member";
  document.getElementById("edId").value = p ? p.id : "";
  document.getElementById("edName").value = p ? p.name : "";
  document.getElementById("edPlayerId").value = p ? (p.playerId || "") : "";
  document.getElementById("edRank").value = p ? p.rank : "R3";
  document.getElementById("edPower").value = p && p.power ? fmtPowerInput(p.power) : "";
  document.getElementById("edFc").value = p ? (p.fc || "") : "";
  const edMonth = activeSvsMonth || currentMonthIso();
  const edSvs = p ? getSvsForMonth(p, edMonth) : { status: "Not Available", slots: {} };
  document.getElementById("edSvsMonth").value = edMonth;
  document.getElementById("edSvsStatus").value = edSvs.status;
  document.getElementById("edTInf").value = p ? (p.tInf || "") : "";
  document.getElementById("edTLan").value = p ? (p.tLan || "") : "";
  document.getElementById("edTMm").value = p ? (p.tMm || "") : "";
  document.getElementById("edInfCamp").value = p ? (p.infCamp || "") : "";
  document.getElementById("edLanCamp").value = p ? (p.lanCamp || "") : "";
  document.getElementById("edMmCamp").value = p ? (p.mmCamp || "") : "";
  document.getElementById("edNotes").value = p ? (p.notes || "") : "";

  document.querySelectorAll('input[name="edHero"]').forEach(cb => {
    cb.checked = !!(p && p.heroes && hasHeroVal(p.heroes[cb.value]));
  });
  document.querySelectorAll('input[name="edSlot"]').forEach(cb => {
    cb.checked = edSvs.slots[cb.value] === "Yes";
  });
  toggleEdSvsWrap();
}

document.getElementById("edSvsMonth").addEventListener("change", () => {
  const idVal = document.getElementById("edId").value;
  const p = idVal ? players.find(x => x.id === Number(idVal)) : null;
  const m = document.getElementById("edSvsMonth").value || currentMonthIso();
  const svs = p ? getSvsForMonth(p, m) : { status: "Not Available", slots: {} };
  document.getElementById("edSvsStatus").value = svs.status;
  document.querySelectorAll('input[name="edSlot"]').forEach(cb => {
    cb.checked = svs.slots[cb.value] === "Yes";
  });
  toggleEdSvsWrap();
});

function toggleEdSvsWrap() {
  const st = document.getElementById("edSvsStatus").value;
  document.getElementById("edSvsWrap").classList.toggle("hidden", st !== "Available" && st !== "Not Sure");
}
document.getElementById("edSvsStatus").addEventListener("change", () => {
  toggleEdSvsWrap();
  const st = document.getElementById("edSvsStatus").value;
  if (st !== "Available" && st !== "Not Sure") {
    document.querySelectorAll('input[name="edSlot"]').forEach(cb => { cb.checked = false; });
  }
});

async function deletePlayerById(playerId) {
  const p = players.find(x => x.id === Number(playerId));
  if (!p) return;
  if (!confirm(`Delete "${p.name}" from the alliance roster?`)) return;
  if (useLiveApi) {
    try {
      await apiFetch(`admin/player/${p.id}`, { method: "DELETE" });
      await syncFromLiveApi();
    } catch (err) {
      alert("Delete failed: " + err.message);
      return;
    }
  } else {
    players = players.filter(x => x.id !== p.id);
    savePlayers();
    renderAll();
  }
  closeModal();
  loadPlayerIntoEditor(null);
  document.getElementById("editorSaveMsg").textContent = `🗑️ Deleted ${p.name}`;
}

document.getElementById("editorSelectExisting").addEventListener("change", e => {
  loadPlayerIntoEditor(e.target.value || null);
});

document.getElementById("btnDeletePlayer").addEventListener("click", () => {
  const idVal = document.getElementById("edId").value;
  if (!idVal) return;
  requirePin(() => deletePlayerById(Number(idVal)));
});

document.getElementById("btnResetPlayerPasscode").addEventListener("click", () => {
  const idVal = document.getElementById("edId").value;
  if (!idVal) return;
  requirePin(async () => {
    const p = players.find(x => x.id === Number(idVal));
    if (!p) return;
    if (!confirm(`Reset personal passcode for "${p.name}" so they can set a new one?`)) return;
    if (useLiveApi) {
      try {
        await apiFetch(`admin/reset-passcode/${p.id}`, { method: "POST" });
        liveClaimedIds.delete(Number(p.id));
      } catch (err) {
        alert("Reset failed: " + err.message);
        return;
      }
    } else {
      const passMap = loadPasscodes();
      delete passMap[String(p.id)];
      savePasscodes(passMap);
    }
    document.getElementById("btnResetPlayerPasscode").classList.add("hidden");
    document.getElementById("editorSaveMsg").textContent = `🔓 Passcode reset for ${p.name}`;
  });
});

document.getElementById("playerForm").addEventListener("submit", e => {
  e.preventDefault();
  requirePin(async () => {
    const idVal = document.getElementById("edId").value;
    const rank = document.getElementById("edRank").value;
    const heroesObj = {};
    document.querySelectorAll('input[name="edHero"]').forEach(cb => {
      heroesObj[cb.value] = cb.checked ? "Yes" : "No";
    });
    const svsStatus = document.getElementById("edSvsStatus").value || "Not Available";
    const svsMonth = document.getElementById("edSvsMonth").value || currentMonthIso();
    const slotsObj = {};
    document.querySelectorAll('input[name="edSlot"]').forEach(cb => {
      slotsObj[cb.value] = ((svsStatus === "Available" || svsStatus === "Not Sure") && cb.checked) ? "Yes" : "No";
    });

    const existingRec = idVal ? players.find(p => p.id === Number(idVal)) : null;
    const svsByMonth = { ...(existingRec?.svsByMonth || {}) };
    svsByMonth[svsMonth] = { status: svsStatus, slots: slotsObj };

    const record = {
      id: idVal ? Number(idVal) : (Math.max(0, ...players.map(p => p.id)) + 1),
      name: document.getElementById("edName").value.trim(),
      playerId: document.getElementById("edPlayerId").value.trim(),
      rank,
      rankTitle: RANK_META[rank]?.label || rank,
      power: parsePowerInput(document.getElementById("edPower").value),
      fc: document.getElementById("edFc").value,
      svsStatus,
      svsUpdatedMonth: svsMonth,
      svsByMonth,
      tInf: document.getElementById("edTInf").value,
      tLan: document.getElementById("edTLan").value,
      tMm: document.getElementById("edTMm").value,
      infCamp: document.getElementById("edInfCamp").value.trim(),
      lanCamp: document.getElementById("edLanCamp").value.trim(),
      mmCamp: document.getElementById("edMmCamp").value.trim(),
      heroes: heroesObj,
      svsSlots: slotsObj,
      notes: document.getElementById("edNotes").value.trim()
    };

    const idx = players.findIndex(p => p.id === record.id);
    const merged = idx >= 0 ? { ...players[idx], ...record } : record;

    if (useLiveApi) {
      try {
        await apiFetch("admin/player", { method: "POST", body: JSON.stringify(merged) });
        await syncFromLiveApi();
      } catch (err) {
        alert("Save failed: " + err.message);
        return;
      }
    } else {
      if (idx >= 0) players[idx] = merged;
      else players.push(merged);
      savePlayers();
      renderAll();
    }

    clearEditorDraft();
    loadPlayerIntoEditor(merged.id);
    document.getElementById("editorSaveMsg").textContent = useLiveApi ? "✓ Saved live for everyone!" : "✓ Saved locally!";
  });
});

document.getElementById("btnResetData").addEventListener("click", () => {
  requirePin(() => {
    if (!confirm("Reset all local edits back to the original imported screenshots & Google Sheet data?")) return;
    localStorage.removeItem(STORAGE_KEY);
    players = loadPlayers();
    renderAll();
    loadPlayerIntoEditor(null);
  });
});

/* ---------- PLAYER DETAIL MODAL ---------- */
function openPlayerModal(id) {
  const p = players.find(x => x.id === Number(id));
  if (!p) return;
  currentModalPlayerId = p.id;

  const badge = document.getElementById("modalRankBadge");
  badge.className = `rank-badge rank-${p.rank}`;
  badge.textContent = p.rank;
  document.getElementById("modalName").textContent = p.name;
  document.getElementById("modalSub").textContent = [
    RANK_META[p.rank]?.label,
    p.playerId ? `ID: ${p.playerId}` : null,
    p.sheetName && p.sheetName !== p.name ? `Previous/Sheet Name: ${p.sheetName}` : null
  ].filter(Boolean).join(" · ");

  const maxed = ALL_HEROES.filter(h => hasHeroVal((p.heroes || {})[h]));
  const modalSvs = getSvsForMonth(p, activeSvsMonth || currentMonthIso());
  const svsHours = SVS_SLOTS.filter(s => modalSvs.slots[s] === "Yes");

  document.getElementById("modalBody").innerHTML = `
    <div class="detail-grid">
      <div class="detail-box"><div class="k">Power</div><div class="v">${fmtPower(p.power)}</div></div>
      <div class="detail-box"><div class="k">Furnace</div><div class="v">${esc(p.fc || "—")}</div></div>
      <div class="detail-box"><div class="k">SVS (${esc(fmtMonthLabel(activeSvsMonth || currentMonthIso()))})</div><div class="v">${svsBadgeHtml(modalSvs.status)}</div></div>
      <div class="detail-box"><div class="k">Infantry</div><div class="v">${esc(p.tInf || "—")} <span class="muted">${esc(p.infCamp || "")}</span></div></div>
      <div class="detail-box"><div class="k">Lancer</div><div class="v">${esc(p.tLan || "—")} <span class="muted">${esc(p.lanCamp || "")}</span></div></div>
      <div class="detail-box"><div class="k">Marksman</div><div class="v">${esc(p.tMm || "—")} <span class="muted">${esc(p.mmCamp || "")}</span></div></div>
    </div>
    <div>
      <div class="field-label">Heroes (${maxed.length})</div>
      <div class="pill-group">${maxed.length ? maxed.map(h => `<span class="tag tag-yes">${esc(fmtHeroTag(h, (p.heroes || {})[h]))}</span>`).join("") : '<span class="muted">No heroes recorded</span>'}</div>
    </div>
    <div>
      <div class="field-label">SVS UTC Slots</div>
      <div class="pill-group">${svsHours.length ? svsHours.map(s => `<span class="tag tag-t11">${s} UTC</span>`).join("") : '<span class="muted">None recorded</span>'}</div>
    </div>
    ${p.notes ? `<div><div class="field-label">Notes</div><div>${esc(p.notes)}</div></div>` : ""}
  `;

  document.getElementById("modalDeleteBtn").classList.toggle("hidden", !isUnlocked);
  document.getElementById("modalEditBtn").classList.toggle("hidden", !isUnlocked);
  document.getElementById("playerModal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("playerModal").classList.add("hidden");
}

document.addEventListener("click", e => {
  const trigger = e.target.closest("[data-open-player]");
  if (trigger) openPlayerModal(trigger.dataset.openPlayer);
});
document.getElementById("modalClose").addEventListener("click", closeModal);
document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
document.getElementById("playerModal").addEventListener("click", e => {
  if (e.target.id === "playerModal") closeModal();
});
document.getElementById("modalEditBtn").addEventListener("click", () => {
  const targetId = currentModalPlayerId;
  closeModal();
  requirePin(() => {
    loadPlayerIntoEditor(targetId);
    switchTab("editor");
  });
});
document.getElementById("modalDeleteBtn").addEventListener("click", () => {
  const targetId = currentModalPlayerId;
  requirePin(() => deletePlayerById(targetId));
});

/* ---------- CSV EXPORT ---------- */
document.getElementById("btnExportCsv").addEventListener("click", () => {
  const headers = ["Rank", "Player", "Player ID", "Power", "Furnace", "Infantry", "Lancer", "Marksman", ...ALL_HEROES, "SVS Status", ...SVS_SLOTS, "Notes"];
  const csvEsc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.map(csvEsc).join(",")];
  players.forEach(p => {
    const row = [
      p.rank, p.name, p.playerId, p.power ? fmtPower(p.power) : "", p.fc, p.tInf, p.tLan, p.tMm,
      ...ALL_HEROES.map(h => (p.heroes || {})[h] || ""),
      p.svsStatus,
      ...SVS_SLOTS.map(s => (p.svsSlots || {})[s] || ""),
      p.notes
    ];
    lines.push(row.map(csvEsc).join(","));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "wow_alliance_roster.csv";
  a.click();
});

/* ---------- OPTION A: PLAYER SELF-SERVICE PORTAL (ID + PERSONAL PASSCODE) ---------- */
let selfTargetPlayer = null;
let selfPendingBindId = "";

function loadPasscodes() {
  try { return JSON.parse(localStorage.getItem(PASSCODES_STORAGE_KEY) || "{}"); }
  catch (e) { return {}; }
}

function savePasscodes(map) {
  localStorage.setItem(PASSCODES_STORAGE_KEY, JSON.stringify(map));
}

async function hashPasscode(playerId, pass) {
  const text = `wow_salt_${playerId}_${pass}`;
  if (window.crypto && window.crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  // Fallback simple hash for non-secure contexts
  let h = 0;
  for (let i = 0; i < text.length; i++) h = ((h << 5) - h + text.charCodeAt(i)) | 0;
  return "fb_" + h;
}

function showSelfStep(stepName) {
  ["Identify", "Register", "Passcode", "Edit"].forEach(s => {
    document.getElementById(`selfStep${s}`).classList.toggle("hidden", s !== stepName);
  });
}

function openSelfPortal() {
  selfTargetPlayer = null;
  selfPendingBindId = "";
  document.getElementById("selfLookupId").value = "";
  document.getElementById("selfLookupError").textContent = "";

  // Populate unclaimed profiles (those with no Player ID yet)
  const unclaimed = players
    .filter(p => !p.playerId)
    .sort((a, b) => a.name.localeCompare(b.name));
  document.getElementById("selfClaimSelect").innerHTML =
    `<option value="">— Select your name to bind your Player ID —</option>` +
    unclaimed.map(p => `<option value="${p.id}">${esc(p.name)} (${esc(p.rank)})</option>`).join("");

  showSelfStep("Identify");
  document.getElementById("selfModal").classList.remove("hidden");
  setTimeout(() => document.getElementById("selfLookupId").focus(), 40);
}

function closeSelfPortal() {
  document.getElementById("selfModal").classList.add("hidden");
  selfTargetPlayer = null;
  selfPendingBindId = "";
}

document.getElementById("btnMyProfile").addEventListener("click", openSelfPortal);
document.getElementById("selfModalClose").addEventListener("click", closeSelfPortal);
document.getElementById("selfCancel1").addEventListener("click", closeSelfPortal);
document.getElementById("selfModal").addEventListener("click", e => {
  if (e.target.id === "selfModal") closeSelfPortal();
});
document.getElementById("selfBackToId").addEventListener("click", () => showSelfStep("Identify"));

document.getElementById("btnOpenSelfRegister").addEventListener("click", () => {
  const prefillId = document.getElementById("selfLookupId").value.trim();
  document.getElementById("selfRegId").value = prefillId;
  document.getElementById("selfRegName").value = "";
  document.getElementById("selfRegPass1").value = "";
  document.getElementById("selfRegPass2").value = "";
  document.getElementById("selfRegError").textContent = "";
  showSelfStep("Register");
  setTimeout(() => document.getElementById(prefillId ? "selfRegName" : "selfRegId").focus(), 40);
});

document.getElementById("selfRegBack").addEventListener("click", () => showSelfStep("Identify"));

document.getElementById("selfRegisterForm").addEventListener("submit", async e => {
  e.preventDefault();
  const gameId = document.getElementById("selfRegId").value.trim();
  const name = document.getElementById("selfRegName").value.trim();
  const p1 = document.getElementById("selfRegPass1").value.trim();
  const p2 = document.getElementById("selfRegPass2").value.trim();
  const err = document.getElementById("selfRegError");
  const btn = document.getElementById("selfRegSubmit");
  err.textContent = "";

  if (gameId.length < 5) { err.textContent = "Please enter a valid in-game Player ID (at least 5 characters)."; return; }
  if (name.length < 2) { err.textContent = "Please enter your in-game nickname."; return; }
  if (p1.length < 4) { err.textContent = "Passcode must be at least 4 digits/characters."; return; }
  if (p1 !== p2) { err.textContent = "Passcodes do not match."; return; }

  const dup = players.find(p => p.playerId && String(p.playerId).trim() === gameId);
  if (dup) {
    err.textContent = `Player ID ${gameId} is already linked to "${dup.name}". Go back and sign in with your ID.`;
    return;
  }

  btn.disabled = true;
  try {
    let createdPlayer = null;
    if (useLiveApi) {
      const res = await apiFetch("self/register", {
        method: "POST",
        body: JSON.stringify({ gameId, name, passcode: p1 })
      });
      createdPlayer = res.player;
      await syncFromLiveApi(true);
      createdPlayer = players.find(x => x.id === createdPlayer.id) || createdPlayer;
    } else {
      const newId = Math.max(0, ...players.map(x => x.id)) + 1;
      createdPlayer = {
        id: newId, name, sheetName: "", playerId: gameId,
        rank: "R1", rankTitle: "R1 · Da Forgot", power: 0, fc: "",
        infCamp: "", mmCamp: "", lanCamp: "", tInf: "", tLan: "", tMm: "",
        heroes: {}, svsStatus: "", svsSlots: {}, notes: ""
      };
      players.push(createdPlayer);
      savePlayers();
      const passMap = loadPasscodes();
      passMap[String(newId)] = await hashPasscode(newId, p1);
      savePasscodes(passMap);
      renderAll();
    }

    selfTargetPlayer = createdPlayer;
    selfVerifiedPasscode = p1;
    openSelfEditStep(createdPlayer);
    document.getElementById("seSaveMsg").textContent = "✓ Profile created! Fill out your stats below and click Save.";
  } catch (ex) {
    err.textContent = ex.message || "Could not create profile.";
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("selfLookupForm").addEventListener("submit", e => {
  e.preventDefault();
  const idInput = document.getElementById("selfLookupId").value.trim();
  const claimId = document.getElementById("selfClaimSelect").value;
  const err = document.getElementById("selfLookupError");
  err.textContent = "";

  let found = null;
  if (claimId) {
    if (!idInput || idInput.length < 5) {
      err.textContent = "Please also enter your in-game Player ID above to bind it to your profile.";
      return;
    }
    const idTaken = players.find(p => p.playerId === idInput);
    if (idTaken) {
      err.textContent = `That Player ID is already linked to "${idTaken.name}". Clear the dropdown and continue with your ID.`;
      return;
    }
    found = players.find(p => p.id === Number(claimId));
    selfPendingBindId = idInput;
  } else {
    if (!idInput) {
      err.textContent = "Please enter your in-game Player ID.";
      return;
    }
    found = players.find(p => String(p.playerId || "").trim() === idInput);
    if (!found) {
      err.textContent = "Player ID not found yet. If you're in the alliance without an ID recorded, select your name below to bind your ID.";
      return;
    }
  }

  selfTargetPlayer = found;
  selfVerifiedPasscode = "";
  const hasPass = isPlayerClaimed(found.id);

  document.getElementById("selfPassBanner").innerHTML = `
    <div>
      <span class="rank-badge rank-${esc(found.rank)}">${esc(found.rank)}</span>
      <strong style="margin-left:8px;font-size:15px;">${esc(found.name)}</strong>
    </div>
    <span class="muted">ID: ${esc(selfPendingBindId || found.playerId)}</span>
  `;
  document.getElementById("selfPass1").value = "";
  document.getElementById("selfPass2").value = "";
  document.getElementById("selfPassError").textContent = "";

  if (hasPass) {
    document.getElementById("selfPassHint").textContent = "Your profile is protected. Enter your personal passcode to edit your stats.";
    document.getElementById("selfPassLabel1").textContent = "Your Personal Passcode";
    document.getElementById("selfPassConfirmWrap").classList.add("hidden");
    document.getElementById("selfPassSubmit").textContent = "🔓 Unlock My Profile";
  } else {
    document.getElementById("selfPassHint").textContent = "First time claiming your profile! Set a personal 4+ digit passcode so only you can edit your info.";
    document.getElementById("selfPassLabel1").textContent = "Create Personal Passcode";
    document.getElementById("selfPassConfirmWrap").classList.remove("hidden");
    document.getElementById("selfPassSubmit").textContent = "🔐 Set Passcode & Continue";
  }

  showSelfStep("Passcode");
  setTimeout(() => document.getElementById("selfPass1").focus(), 40);
});

document.getElementById("selfPassForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!selfTargetPlayer) return;
  const p1 = document.getElementById("selfPass1").value.trim();
  const p2 = document.getElementById("selfPass2").value.trim();
  const err = document.getElementById("selfPassError");
  err.textContent = "";

  const hasPass = isPlayerClaimed(selfTargetPlayer.id);

  if (useLiveApi) {
    try {
      if (hasPass) {
        await apiFetch("self/verify", {
          method: "POST",
          body: JSON.stringify({ playerIdNum: selfTargetPlayer.id, passcode: p1 })
        });
      } else {
        if (p1.length < 4) { err.textContent = "Passcode must be at least 4 digits/characters."; return; }
        if (p1 !== p2) { err.textContent = "Passcodes do not match."; return; }
        await apiFetch("self/claim", {
          method: "POST",
          body: JSON.stringify({ playerIdNum: selfTargetPlayer.id, bindGameId: selfPendingBindId, passcode: p1 })
        });
        await syncFromLiveApi();
        selfTargetPlayer = players.find(x => x.id === selfTargetPlayer.id) || selfTargetPlayer;
      }
      selfVerifiedPasscode = p1;
      openSelfEditStep(selfTargetPlayer);
    } catch (ex) {
      err.textContent = ex.message || "Incorrect passcode. Ask an R4/R5 to reset it if forgotten.";
      document.getElementById("selfPass1").select();
    }
    return;
  }

  const passMap = loadPasscodes();
  const existingHash = passMap[String(selfTargetPlayer.id)];

  if (existingHash) {
    const attempt = await hashPasscode(selfTargetPlayer.id, p1);
    if (attempt !== existingHash) {
      err.textContent = "Incorrect passcode. If you forgot it, ask an R4/R5 to reset your passcode.";
      document.getElementById("selfPass1").select();
      return;
    }
  } else {
    if (p1.length < 4) {
      err.textContent = "Passcode must be at least 4 digits/characters.";
      return;
    }
    if (p1 !== p2) {
      err.textContent = "Passcodes do not match.";
      return;
    }
    passMap[String(selfTargetPlayer.id)] = await hashPasscode(selfTargetPlayer.id, p1);
    savePasscodes(passMap);
    if (selfPendingBindId) {
      selfTargetPlayer.playerId = selfPendingBindId;
      savePlayers();
      renderAll();
    }
  }

  selfVerifiedPasscode = p1;
  openSelfEditStep(selfTargetPlayer);
});

function toggleSeSvsWrap() {
  const st = document.getElementById("seSvsStatus").value;
  document.getElementById("seSvsWrap").classList.toggle("hidden", st !== "Available" && st !== "Not Sure");
}

document.getElementById("seSvsStatus").addEventListener("change", () => {
  toggleSeSvsWrap();
  const st = document.getElementById("seSvsStatus").value;
  if (st !== "Available" && st !== "Not Sure") {
    document.querySelectorAll('input[name="seSlot"]').forEach(cb => { cb.checked = false; });
  }
});

document.getElementById("seSvsMonth").addEventListener("change", () => {
  if (!selfTargetPlayer) return;
  const m = document.getElementById("seSvsMonth").value || currentMonthIso();
  const svs = getSvsForMonth(selfTargetPlayer, m);
  document.getElementById("seSvsStatus").value = svs.status;
  document.querySelectorAll('input[name="seSlot"]').forEach(cb => {
    cb.checked = svs.slots[cb.value] === "Yes";
  });
  toggleSeSvsWrap();
});

function openSelfEditStep(p) {
  document.getElementById("seSaveMsg").textContent = "";
  document.getElementById("selfEditBanner").innerHTML = `
    <div>
      <span class="rank-badge rank-${esc(p.rank)}">${esc(p.rank)}</span>
      <strong style="margin-left:8px;font-size:15px;">${esc(p.name)}</strong>
    </div>
    <span class="muted">🔒 ID: ${esc(p.playerId)} &middot; Personal Edit Mode</span>
  `;

  const selMonth = currentMonthIso();
  const curSvs = getSvsForMonth(p, selMonth);
  document.getElementById("seName").value = p.name || "";
  document.getElementById("sePlayerIdLocked").value = p.playerId ? `🔒 ${p.playerId}` : "Not set";
  document.getElementById("sePower").value = p.power ? fmtPowerInput(p.power) : "";
  document.getElementById("seFc").value = p.fc || "";
  document.getElementById("seSvsMonth").value = selMonth;
  document.getElementById("seSvsStatus").value = curSvs.status;
  document.getElementById("seTInf").value = p.tInf || "";
  document.getElementById("seTLan").value = p.tLan || "";
  document.getElementById("seTMm").value = p.tMm || "";
  document.getElementById("seInfCamp").value = p.infCamp || "";
  document.getElementById("seLanCamp").value = p.lanCamp || "";
  document.getElementById("seMmCamp").value = p.mmCamp || "";
  document.getElementById("seNotes").value = p.notes || "";

  document.getElementById("seHeroesGrid").innerHTML = ALL_HEROES.map(h =>
    `<label class="check-pill"><input type="checkbox" name="seHero" value="${esc(h)}" ${hasHeroVal((p.heroes || {})[h]) ? "checked" : ""} /> ${esc(h)}</label>`
  ).join("");

  document.getElementById("seSvsGrid").innerHTML = SVS_SLOTS.map(s =>
    `<label class="check-pill"><input type="checkbox" name="seSlot" value="${s}" ${curSvs.slots[s] === "Yes" ? "checked" : ""} /> ${s} UTC</label>`
  ).join("");

  toggleSeSvsWrap();
  showSelfStep("Edit");
}

document.getElementById("selfEditForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!selfTargetPlayer) return;
  const p = players.find(x => x.id === selfTargetPlayer.id);
  if (!p) return;

  const newName = document.getElementById("seName").value.trim();
  if (newName.length < 2) {
    alert("Nickname must be at least 2 characters.");
    return;
  }

  const svsStatus = document.getElementById("seSvsStatus").value || "Not Available";
  const svsUpdatedMonth = document.getElementById("seSvsMonth").value || currentMonthIso();
  const heroesObj = { ...(p.heroes || {}) };
  document.querySelectorAll('input[name="seHero"]').forEach(cb => {
    heroesObj[cb.value] = cb.checked ? (hasHeroVal(heroesObj[cb.value]) ? heroesObj[cb.value] : "Yes") : "No";
  });
  const slotsObj = {};
  document.querySelectorAll('input[name="seSlot"]').forEach(cb => {
    slotsObj[cb.value] = ((svsStatus === "Available" || svsStatus === "Not Sure") && cb.checked) ? "Yes" : "No";
  });
  const svsByMonth = { ...(p.svsByMonth || {}) };
  svsByMonth[svsUpdatedMonth] = { status: svsStatus, slots: slotsObj };

  const updates = {
    name: newName,
    power: parsePowerInput(document.getElementById("sePower").value) || p.power,
    fc: document.getElementById("seFc").value,
    svsStatus,
    svsUpdatedMonth,
    svsByMonth,
    tInf: document.getElementById("seTInf").value,
    tLan: document.getElementById("seTLan").value,
    tMm: document.getElementById("seTMm").value,
    infCamp: document.getElementById("seInfCamp").value.trim(),
    lanCamp: document.getElementById("seLanCamp").value.trim(),
    mmCamp: document.getElementById("seMmCamp").value.trim(),
    notes: document.getElementById("seNotes").value.trim(),
    heroes: heroesObj,
    svsSlots: slotsObj
  };

  if (useLiveApi) {
    try {
      await apiFetch("self/update", {
        method: "POST",
        body: JSON.stringify({ playerIdNum: p.id, passcode: selfVerifiedPasscode, updates })
      });
      await syncFromLiveApi(true);
      selfTargetPlayer = players.find(x => x.id === p.id) || selfTargetPlayer;
      document.getElementById("seSaveMsg").textContent = "✓ Updated live for the whole alliance!";
    } catch (ex) {
      alert("Update failed: " + ex.message);
    }
    return;
  }

  Object.assign(p, updates);
  savePlayers();
  renderAll();
  document.getElementById("seSaveMsg").textContent = "✓ Your profile has been updated!";
});

document.getElementById("seChangePass").addEventListener("click", async () => {
  if (!selfTargetPlayer) return;
  const next = prompt("Enter your new personal passcode (at least 4 digits/characters):");
  if (!next) return;
  if (next.trim().length < 4) {
    alert("Passcode must be at least 4 characters.");
    return;
  }
  if (useLiveApi) {
    try {
      await apiFetch("self/change-passcode", {
        method: "POST",
        body: JSON.stringify({ playerIdNum: selfTargetPlayer.id, currentPasscode: selfVerifiedPasscode, newPasscode: next.trim() })
      });
      selfVerifiedPasscode = next.trim();
      document.getElementById("seSaveMsg").textContent = "🔑 Passcode updated live!";
    } catch (ex) {
      alert("Failed: " + ex.message);
    }
    return;
  }
  const passMap = loadPasscodes();
  passMap[String(selfTargetPlayer.id)] = await hashPasscode(selfTargetPlayer.id, next.trim());
  savePasscodes(passMap);
  selfVerifiedPasscode = next.trim();
  document.getElementById("seSaveMsg").textContent = "🔑 Passcode updated!";
});

/* ---------- TAB 7: SUGGESTIONS BOX (OPEN TO ALL PLAYERS) ---------- */
function loadLocalSuggestions() {
  try { return JSON.parse(localStorage.getItem(SUGGESTIONS_STORAGE_KEY) || "[]"); }
  catch (e) { return []; }
}

function saveLocalSuggestions() {
  localStorage.setItem(SUGGESTIONS_STORAGE_KEY, JSON.stringify(suggestions));
}

function getVoterId() {
  let vid = localStorage.getItem(VOTER_ID_STORAGE_KEY);
  if (!vid || !/^[a-zA-Z0-9_-]{8,80}$/.test(vid)) {
    vid = (typeof crypto !== "undefined" && crypto.randomUUID)
      ? crypto.randomUUID()
      : ("v_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 12));
    localStorage.setItem(VOTER_ID_STORAGE_KEY, vid);
  }
  return vid;
}

function getSugVotesMap() {
  try { return JSON.parse(localStorage.getItem(VOTED_SUG_STORAGE_KEY) || "{}"); }
  catch (e) { return {}; }
}

function markSugVote(id, dir) {
  const m = getSugVotesMap();
  if (dir === "up" || dir === "down") {
    m[String(id)] = dir;
  } else {
    delete m[String(id)];
  }
  localStorage.setItem(VOTED_SUG_STORAGE_KEY, JSON.stringify(m));
}

const pendingSugVotes = new Set();

async function syncSuggestions() {
  try {
    const resp = await fetch("/api/suggestions", {
      cache: "no-store",
      headers: { "X-Voter-Id": getVoterId() }
    });
    if (!resp.ok) return;
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("application/json")) return;
    const data = await resp.json();
    if (data.myVotes && typeof data.myVotes === "object") {
      const merged = getSugVotesMap();
      for (const [k, v] of Object.entries(data.myVotes)) {
        if (v === "up" || v === "down") merged[k] = v;
      }
      localStorage.setItem(VOTED_SUG_STORAGE_KEY, JSON.stringify(merged));
    }
    if (Array.isArray(data.suggestions)) {
      suggestions = data.suggestions;
      renderSuggestions();
    }
  } catch (e) {}
}

function fmtSugDate(dt) {
  if (!dt) return "Just now";
  const d = new Date(dt.includes("T") ? dt : dt.replace(" ", "T") + "Z");
  if (isNaN(d.getTime())) return dt;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function renderSuggestions() {
  const list = activeSugFilter === "ALL"
    ? suggestions
    : suggestions.filter(s => (s.status || "Open") === activeSugFilter);

  document.getElementById("sugCountMeta").textContent = `${list.length} ${list.length === 1 ? "suggestion" : "suggestions"}`;
  const votesMap = getSugVotesMap();

  const container = document.getElementById("sugList");
  if (!list.length) {
    container.innerHTML = `<div class="panel muted" style="text-align:center;padding:28px;">No suggestions yet — be the first to share an idea or request!</div>`;
    return;
  }

  container.innerHTML = list.map(s => {
    const isAnon = !!s.is_anonymous || s.author === "Anonymous";
    const status = s.status || "Open";
    const myVote = votesMap[String(s.id)] || "";
    return `
      <div class="sug-card">
        <div class="sug-card-head">
          <div class="sug-author-wrap">
            <span class="sug-author ${isAnon ? "anon" : ""}">${isAnon ? "🕵️ Anonymous" : "✅ " + esc(s.author)}</span>
            <span class="tag">${esc(s.category || "General")}</span>
            <span class="tag sug-status-${esc(status)}">${esc(status)}</span>
          </div>
          <span class="muted" style="font-size:11.5px;">${esc(fmtSugDate(s.created_at))}</span>
        </div>
        <div class="sug-message">${esc(s.message)}</div>
        <div class="sug-card-foot">
          <div class="sug-vote-group">
            <button type="button" class="sug-upvote-btn ${myVote === "up" ? "voted" : ""}" data-sug-vote="up" data-sug-id="${s.id}" aria-pressed="${myVote === "up" ? "true" : "false"}" title="${myVote === "up" ? "Click to remove upvote" : (myVote === "down" ? "Switch vote to upvote" : "Upvote")}">
              👍 ${Number(s.upvotes) || 0}
            </button>
            <button type="button" class="sug-upvote-btn ${myVote === "down" ? "voted-down" : ""}" data-sug-vote="down" data-sug-id="${s.id}" aria-pressed="${myVote === "down" ? "true" : "false"}" title="${myVote === "down" ? "Click to remove downvote" : (myVote === "up" ? "Switch vote to downvote" : "Downvote")}">
              👎 ${Number(s.downvotes) || 0}
            </button>
            ${myVote ? `<span class="sug-vote-hint">Click again to undo or switch</span>` : ""}
          </div>
          ${isUnlocked ? `
            <div class="sug-admin-bar">
              <select class="mini-select" data-sug-status="${s.id}" title="Update status">
                ${["Open", "Planned", "Done"].map(st => `<option value="${st}" ${status === st ? "selected" : ""}>${st}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-danger" style="padding:4px 9px;font-size:12px;" data-sug-delete="${s.id}">🗑️</button>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }).join("");
}

document.getElementById("sugAnonymous").addEventListener("change", e => {
  const row = document.getElementById("sugVerifyRow");
  row.classList.toggle("hidden", e.target.checked);
  if (!e.target.checked) document.getElementById("sugGameId").focus();
});

document.getElementById("sugFilterPills").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  activeSugFilter = btn.dataset.sfilter;
  document.querySelectorAll("#sugFilterPills .pill").forEach(b => b.classList.toggle("active", b === btn));
  renderSuggestions();
});

document.getElementById("sugForm").addEventListener("submit", async e => {
  e.preventDefault();
  const isAnonymous = document.getElementById("sugAnonymous").checked;
  const gameId = document.getElementById("sugGameId").value.trim();
  const passcode = document.getElementById("sugPasscode").value.trim();
  const category = document.getElementById("sugCategory").value;
  const message = document.getElementById("sugMessage").value.trim();
  const msgEl = document.getElementById("sugStatusMsg");
  const btn = document.getElementById("btnSubmitSug");

  if (message.length < 3) {
    msgEl.textContent = "Please write at least 3 characters.";
    return;
  }
  if (!isAnonymous && (!gameId || !passcode)) {
    msgEl.textContent = "Enter your Player ID and personal passcode (or check Post anonymously).";
    return;
  }

  btn.disabled = true;
  msgEl.textContent = "Submitting...";

  try {
    if (useLiveApi) {
      await apiFetch("suggestions", {
        method: "POST",
        body: JSON.stringify({ isAnonymous, gameId, passcode, category, message })
      });
      await syncSuggestions();
    } else {
      let author = "Anonymous";
      if (!isAnonymous) {
        const matched = players.find(p => p.playerId && String(p.playerId).trim() === gameId);
        if (!matched) throw new Error(`Player ID ${gameId} not found.`);
        const passMap = loadPasscodes();
        const existingHash = passMap[String(matched.id)];
        if (!existingHash) throw new Error(`Set a personal passcode in "Update My Info" first.`);
        if ((await hashPasscode(matched.id, passcode)) !== existingHash) throw new Error("Incorrect personal passcode.");
        author = matched.name;
      }
      suggestions.unshift({
        id: Math.max(0, ...suggestions.map(x => Number(x.id) || 0)) + 1,
        author,
        is_anonymous: isAnonymous ? 1 : 0,
        category,
        message,
        status: "Open",
        upvotes: 0,
        downvotes: 0,
        created_at: new Date().toISOString()
      });
      saveLocalSuggestions();
      renderSuggestions();
    }
    document.getElementById("sugMessage").value = "";
    document.getElementById("sugPasscode").value = "";
    localStorage.removeItem(SUG_DRAFT_KEY);
    msgEl.textContent = "✓ Suggestion posted!";
  } catch (err) {
    msgEl.textContent = "Error: " + err.message;
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("sugList").addEventListener("click", async e => {
  const vBtn = e.target.closest("[data-sug-vote]");
  if (vBtn) {
    const id = Number(vBtn.dataset.sugId);
    const dir = vBtn.dataset.sugVote;
    if (pendingSugVotes.has(id)) return;
    const votesMap = getSugVotesMap();
    const prev = votesMap[String(id)] || "";
    const next = prev === dir ? "" : dir;

    pendingSugVotes.add(id);
    markSugVote(id, next);

    const item = suggestions.find(s => Number(s.id) === id);
    const prevUp = item ? Number(item.upvotes) || 0 : 0;
    const prevDown = item ? Number(item.downvotes) || 0 : 0;
    if (item) {
      if (prev === "up") item.upvotes = Math.max(0, (Number(item.upvotes) || 0) - 1);
      if (prev === "down") item.downvotes = Math.max(0, (Number(item.downvotes) || 0) - 1);
      if (next === "up") item.upvotes = (Number(item.upvotes) || 0) + 1;
      if (next === "down") item.downvotes = (Number(item.downvotes) || 0) + 1;
    }
    renderSuggestions();

    try {
      if (useLiveApi) {
        const res = await apiFetch(`suggestions/${id}/vote`, {
          method: "POST",
          headers: { "X-Voter-Id": getVoterId() },
          body: JSON.stringify({ dir: next, prev })
        });
        if (res && typeof res.myVote === "string") {
          markSugVote(id, res.myVote);
        }
        await syncSuggestions();
      } else {
        saveLocalSuggestions();
      }
    } catch (err) {
      markSugVote(id, prev);
      if (item) {
        item.upvotes = prevUp;
        item.downvotes = prevDown;
      }
      renderSuggestions();
    } finally {
      pendingSugVotes.delete(id);
    }
    return;
  }

  const delBtn = e.target.closest("[data-sug-delete]");
  if (delBtn) {
    const id = Number(delBtn.dataset.sugDelete);
    requirePin(async () => {
      if (!confirm("Delete this suggestion?")) return;
      if (useLiveApi) {
        try {
          await apiFetch(`admin/suggestions/${id}`, { method: "DELETE" });
          await syncSuggestions();
        } catch (err) { alert("Delete failed: " + err.message); }
      } else {
        suggestions = suggestions.filter(s => Number(s.id) !== id);
        saveLocalSuggestions();
        renderSuggestions();
      }
    });
  }
});

document.getElementById("sugList").addEventListener("change", e => {
  const sel = e.target.closest("[data-sug-status]");
  if (!sel) return;
  const id = Number(sel.dataset.sugStatus);
  const status = sel.value;
  requirePin(async () => {
    if (useLiveApi) {
      try {
        await apiFetch(`admin/suggestions/${id}/status`, {
          method: "POST",
          body: JSON.stringify({ status })
        });
        await syncSuggestions();
      } catch (err) { alert("Update failed: " + err.message); }
    } else {
      const item = suggestions.find(s => Number(s.id) === id);
      if (item) item.status = status;
      saveLocalSuggestions();
      renderSuggestions();
    }
  });
});

/* ---------- INIT ---------- */
function initDropdowns() {
  const fHero = document.getElementById("fHero");
  const curHero = fHero.value;
  fHero.innerHTML = `<option value="">Any Hero (MAX)</option>` +
    ALL_HEROES.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join("");
  if (curHero) fHero.value = curHero;

  const impHero = document.getElementById("impHeroOverride");
  if (impHero) {
    const curImp = impHero.value;
    impHero.innerHTML = `<option value="">Auto from Option 1–7</option>` +
      ALL_HEROES.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join("");
    if (curImp) impHero.value = curImp;
  }
}

function renderAll() {
  renderOverview();
  renderRanks();
  renderRoster();
  renderHeroes();
  renderTroops();
  renderSvs();
  renderSuggestions();
  populateEditorControls();
}

document.getElementById("playerForm").addEventListener("input", saveEditorDraft);
document.getElementById("playerForm").addEventListener("change", saveEditorDraft);
document.getElementById("sugForm").addEventListener("input", saveSugDraft);
document.getElementById("sugForm").addEventListener("change", saveSugDraft);

restoreAdminSession();
rebuildHeroList();
updateLockUI();
renderAll();
restoreEditorDraft();
restoreSugDraft();
if (extractedRows.length > 0) renderImportPreview();
const savedTab = restoreUiTab();
if (savedTab && savedTab !== "overview") switchTab(savedTab);
syncFromLiveApi();
syncSuggestions();
