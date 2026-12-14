// v2 drops the old saved question bank, which could no longer distinguish
// questionnaire imports from manually added questions after older saves.
const STORAGE_KEY = "may-alam-ka-ba-game-v2";
const LEGACY_STORAGE_KEY = "may-alam-ka-ba-game-v1";
const AUTH_STORAGE_KEY = "may-alam-ka-ba-admin-auth-v1";
const DATABASE_PENDING_KEY = "may-alam-ka-ba-db-pending-v1";
const DATABASE_API = "/api";
const DEFAULT_PLAYER_NAMES = [
  "Jocelyn", "Andrea", "Roselyn", "Jerson", "Aris", "Leo Jay", "Rainier", "Enzo",
  "Renzo", "Christian", "Patrick", "Renan", "Kenny", "James", "Edgie", "Jan"
];
const DEFAULT_PLAYER_COUNT = DEFAULT_PLAYER_NAMES.length;
const MIN_PLAYER_COUNT = DEFAULT_PLAYER_COUNT;
const MAX_PLAYER_COUNT = DEFAULT_PLAYER_COUNT;
const stages = [1, 2, 3, 4, 5];
const groupSizes = count => ({ A: Math.ceil(count / 2), B: Math.floor(count / 2) });
const defaultState = () => ({
  playerCount: DEFAULT_PLAYER_COUNT,
  names: { A: DEFAULT_PLAYER_NAMES.slice(0, 8), B: DEFAULT_PLAYER_NAMES.slice(8) },
  playerImages: Object.create(null),
  questions: Object.fromEntries(stages.map(stage => [stage, []])),
  categories: Object.fromEntries(stages.map(stage => [stage, []])),
  uploads: []
});

const introScreen = document.querySelector("#introScreen");
const prizeScreen = document.querySelector("#prizeScreen");
const gameScreen = document.querySelector("#gameScreen");
const adminAuthScreen = document.querySelector("#adminAuthScreen");
const adminExitModal = document.querySelector("#adminExitModal");
const cancelAdminExitButton = document.querySelector("#cancelAdminExitButton");
const confirmAdminExitButton = document.querySelector("#confirmAdminExitButton");
const canvas = document.querySelector("#wheelCanvas");
const ctx = canvas.getContext("2d");
const palette = ["#c9343d", "#247a45", "#d8aa3f", "#e65b50", "#3b9154", "#b92c37", "#f0ca62", "#2d6943", "#da5148", "#3b8051", "#bc8a30", "#d63c45", "#4c9d5d", "#a92735", "#e2b94d"];

let state = loadState();
let databaseReady = false;
let localConfigChangedWhileConnecting = false;
let pendingConfigSnapshot = null;
let configWriteTimer = null;
let configWriteQueue = Promise.resolve();
const databaseStatus = document.querySelector("#databaseStatus");
const startTestGameButton = document.querySelector("#startTestGameButton");
const startLiveGameButton = document.querySelector("#startLiveGameButton");
const exportSettingsButton = document.querySelector("#exportSettingsButton");
const importSettingsInput = document.querySelector("#importSettingsInput");
const settingsBackupStatus = document.querySelector("#settingsBackupStatus");
const difficultyLabels = {
  1: "Easy Level 1",
  2: "Easy Level 2",
  3: "Medium",
  4: "Hard",
  5: "Insane - Final Battle"
};
let activeStage = 1;
let activeGroup = "A";
let wheelRotation = 0;
let isSpinning = false;
let drawnQuestionId = null;
let lastQuestionId = null;
let activeCategory = null;
let editingQuestionId = null;
let enterReturnsToMainGame = false;

function loadState(source = undefined) {
  try {
    const current = source === undefined ? localStorage.getItem(STORAGE_KEY) : null;
    const saved = source === undefined
      ? JSON.parse(current || localStorage.getItem(LEGACY_STORAGE_KEY))
      : source;
    if (!saved) return defaultState();
    const hasSavedState = source !== undefined || Boolean(current);
    const fallback = defaultState();
    const savedPlayerImages = saved.playerImages && typeof saved.playerImages === "object" ? saved.playerImages : {};
    for (const [name, image] of Object.entries(savedPlayerImages)) {
      if (name.trim() && typeof image === "string" && image.length <= 220000 &&
          /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) {
        fallback.playerImages[name] = image;
      }
    }
    const oldNames = ["A", "B"].flatMap(group => Array.isArray(saved.names?.[group]) ? saved.names[group] : []);
    const playerCount = DEFAULT_PLAYER_COUNT;
    fallback.playerCount = playerCount;
    const sizes = groupSizes(playerCount);
    const rosterNames = Number(saved.playerCount) === playerCount && oldNames.length === playerCount
      ? oldNames
      : DEFAULT_PLAYER_NAMES;
    let nameOffset = 0;
    const usedNames = new Set();
    for (const group of ["A", "B"]) {
      fallback.names[group] = Array.from({ length: sizes[group] }, (_, index) => {
        let name = String(rosterNames[nameOffset + index] || `Player ${nameOffset + index + 1}`).trim();
        if (usedNames.has(name.toLocaleLowerCase())) name = `Player ${nameOffset + index + 1}`;
        let suffix = 2;
        while (usedNames.has(name.toLocaleLowerCase())) name = `Player ${nameOffset + index + 1} (${suffix++})`;
        usedNames.add(name.toLocaleLowerCase());
        return name;
      });
      nameOffset += sizes[group];
    }
    // Only restore the current version's question bank. Legacy records may
    // contain imported questions whose upload marker was lost when saved.
    const hasAdminCategorySetup = saved.categorySetupVersion === 1;
    for (const stage of stages) {
      if (!hasSavedState) continue;
      if (Array.isArray(saved.questions?.[stage])) {
        fallback.questions[stage] = saved.questions[stage]
          .filter(item => item && typeof item.text === "string")
          .map(item => ({
            id: String(item.id),
            text: item.text,
            answer: String(item.answer || ""),
            category: hasAdminCategorySetup ? String(item.category || "") : "",
            ...(item.batchId ? { batchId: String(item.batchId) } : {})
          }));
      }
      const savedCategories = Array.isArray(saved.categories?.[stage]) ? saved.categories[stage] : [];
      const categories = hasAdminCategorySetup ? [...new Set([
        ...savedCategories,
        ...fallback.questions[stage].map(question => question.category)
      ].map(category => String(category || "").trim()).filter(Boolean))] : [];
      fallback.categories[stage] = categories;
      if (!hasAdminCategorySetup) fallback.questions[stage].forEach(question => { question.category = ""; });
    }
    const sharedCategories = [...new Set(stages.flatMap(stage => fallback.categories[stage]))];
    for (const stage of stages) fallback.categories[stage] = [...sharedCategories];
    fallback.uploads = Array.isArray(saved.uploads) ? saved.uploads.filter(item => item?.id && item?.fileName) : [];
    if (source === undefined && !current) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
      } catch (error) {
        console.warn("Unable to clear previously saved questionnaire uploads.", error);
      }
    }
    return fallback;
  } catch (error) {
    console.warn("Unable to load saved game data.", error);
    return defaultState();
  }
}

function buildSavedState() {
  const questions = Object.fromEntries(stages.map(stage => [
      stage,
      state.questions[stage].map(question => ({ ...question }))
    ]));
  return {
    ...state,
    categorySetupVersion: 1,
    questions,
    categories: Object.fromEntries(stages.map(stage => [stage, getAllCategories(questions)])),
    uploads: state.uploads
  };
}

function setDatabaseStatus(message, status) {
  databaseStatus.textContent = message;
  databaseStatus.dataset.state = status;
}

async function databaseRequest(path, options = {}) {
  const response = await fetch(`${DATABASE_API}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers
    }
  });
  let result;
  try { result = await response.json(); }
  catch { throw new Error(`SQLite server returned an invalid response (${response.status}).`); }
  if (!response.ok) throw new Error(result.error || `SQLite request failed (${response.status}).`);
  return result;
}

function flushDatabaseConfig(keepalive = false) {
  if (configWriteTimer) {
    clearTimeout(configWriteTimer);
    configWriteTimer = null;
  }
  const snapshot = pendingConfigSnapshot || buildSavedState();
  pendingConfigSnapshot = null;
  try { localStorage.setItem(DATABASE_PENDING_KEY, "1"); }
  catch (error) { console.warn("Unable to mark the local database backup as pending.", error); }
  const serializedSnapshot = JSON.stringify(snapshot);
  const request = configWriteQueue.catch(() => {}).then(() =>
    databaseRequest("/config", { method: "PUT", body: JSON.stringify({ config: snapshot }), keepalive })
  );
  configWriteQueue = request;
  request.then(() => {
    if (!pendingConfigSnapshot && !configWriteTimer &&
      JSON.stringify(buildSavedState()) === serializedSnapshot) {
      try { localStorage.removeItem(DATABASE_PENDING_KEY); }
      catch (error) { console.warn("Unable to clear the local database sync marker.", error); }
      setDatabaseStatus("SQLite connected · changes saved", "connected");
    }
  }).catch(error => {
    console.error("Unable to save game settings to SQLite.", error);
    setDatabaseStatus(`SQLite save failed: ${error.message}`, "error");
  });
  return request;
}

function queueDatabaseConfigSave(snapshot) {
  pendingConfigSnapshot = snapshot;
  try { localStorage.setItem(DATABASE_PENDING_KEY, "1"); }
  catch (error) { console.warn("Unable to mark the local database backup as pending.", error); }
  if (!databaseReady) {
    localConfigChangedWhileConnecting = true;
    return;
  }
  setDatabaseStatus("Saving settings to SQLite…", "saving");
  if (configWriteTimer) clearTimeout(configWriteTimer);
  configWriteTimer = setTimeout(() => {
    configWriteTimer = null;
    flushDatabaseConfig().catch(() => {});
  }, 100);
}

function saveState() {
  const savedState = buildSavedState();
  let browserSaved = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
  } catch (error) {
    console.warn("Unable to save game data in the browser.", error);
    browserSaved = false;
  }
  queueDatabaseConfigSave(savedState);
  return browserSaved || databaseReady;
}

function renderLoadedState() {
  renderParticipantSetup();
  renderNamesEditor();
  renderWheel();
  renderQuestions();
  renderCategories();
  renderPlayerImages();
}

async function initializeDatabase() {
  setDatabaseStatus("Connecting to SQLite…", "loading");
  try {
    const { config } = await databaseRequest("/config");
    let localHasPendingChanges = false;
    try {
      localHasPendingChanges = localStorage.getItem(DATABASE_PENDING_KEY) === "1" &&
        Boolean(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY));
    }
    catch (error) { console.warn("Unable to read the local database sync marker.", error); }
    if (config && !localConfigChangedWhileConnecting && !localHasPendingChanges) {
      state = loadState(config);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(buildSavedState()));
      } catch (error) {
        console.warn("Unable to refresh the browser backup from SQLite.", error);
      }
      renderLoadedState();
    }
    databaseReady = true;
    startTestGameButton.disabled = false;
    startLiveGameButton.disabled = false;
    pendingConfigSnapshot = buildSavedState();
    setDatabaseStatus("SQLite connected · saving changes automatically", "connected");
    await flushDatabaseConfig();
  } catch (error) {
    console.error("SQLite database is unavailable.", error);
    databaseReady = false;
    setDatabaseStatus("SQLite unavailable · run node server.mjs to save or start a game", "error");
  }
}

window.addEventListener("pagehide", () => {
  if (databaseReady && pendingConfigSnapshot) flushDatabaseConfig(true).catch(() => {});
});

function getAllCategories(questionBank = state.questions) {
  return [...new Set([
    ...stages.flatMap(stage => state.categories[stage] || []),
    ...stages.flatMap(stage => (questionBank[stage] || []).map(question => question.category))
  ].map(category => String(category || "").trim()).filter(Boolean))];
}

function bytesToHex(bytes) {
  return [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  return new Uint8Array((hex.match(/.{2}/g) || []).map(value => parseInt(value, 16)));
}

async function hashAdminPassword(password, salt) {
  if (!crypto?.subtle) throw new Error("Password setup requires a secure browser connection.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}

function readAdminCredential() {
  try { return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null"); }
  catch { return null; }
}

function createAdminCredential(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return hashAdminPassword(password, salt).then(hash => ({ salt: bytesToHex(salt), hash }));
}

async function passwordMatches(password, credential) {
  if (!credential?.salt || !credential?.hash) return false;
  return await hashAdminPassword(password, hexToBytes(credential.salt)) === credential.hash;
}

const authForm = document.querySelector("#adminAuthForm");
const authPasswordInput = document.querySelector("#authPassword");
const authConfirmWrap = document.querySelector("#authConfirmWrap");
const authPasswordConfirm = document.querySelector("#authPasswordConfirm");
const authStatus = document.querySelector("#authStatus");

function configureAuthScreen() {
  const hasPassword = Boolean(readAdminCredential());
  document.querySelector("#authTitle").textContent = hasPassword ? "Admin login" : "Create admin password";
  document.querySelector("#authDescription").textContent = hasPassword
    ? "Enter the admin password to manage players and questions."
    : "Set a password to protect the player and question settings.";
  document.querySelector("#authSubmitButton").textContent = hasPassword ? "Log in" : "Set password";
  authConfirmWrap.hidden = hasPassword;
  authPasswordConfirm.required = !hasPassword;
  authPasswordInput.autocomplete = hasPassword ? "current-password" : "new-password";
}

function renderParticipantSetup() {
  const sizes = groupSizes(state.playerCount);
  document.querySelector("#playerCountInput").value = state.playerCount;
  document.querySelector("#adminParticipantNames").value = [...state.names.A, ...state.names.B].join("\n");
  document.querySelector("#groupCountA").textContent = sizes.A;
  document.querySelector("#groupCountB").textContent = sizes.B;
  document.querySelector("#playerSetupHint").textContent = `${sizes.A} players in Group A · ${sizes.B} players in Group B.`;
  renderPlayerImages();
}

function renderPlayerImages() {
  const list = document.querySelector("#playerImageList");
  list.replaceChildren();

  [...state.names.A, ...state.names.B].forEach((name, index) => {
    const row = document.createElement("div");
    row.className = "player-image-row";

    const preview = document.createElement("div");
    preview.className = "player-image-preview";
    preview.setAttribute("aria-hidden", "true");
    const imageData = getPlayerImage(name);
    if (imageData) {
      const image = document.createElement("img");
      image.src = imageData;
      image.alt = "";
      preview.appendChild(image);
    } else {
      preview.textContent = name.trim().charAt(0).toLocaleUpperCase() || "?";
    }

    const fields = document.createElement("div");
    fields.className = "player-image-fields";

    const inputId = `playerPortraitInput${index}`;
    const label = document.createElement("label");
    label.htmlFor = inputId;
    label.textContent = `${index + 1}. ${name}`;

    const input = document.createElement("input");
    input.id = inputId;
    input.type = "file";
    input.accept = "image/png";
    input.setAttribute("aria-label", `Choose PNG portrait for ${name}`);
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      await savePlayerPortrait(name, file, input);
    });

    fields.append(label, input);
    if (imageData) {
      const removeButton = document.createElement("button");
      removeButton.className = "button button-small player-image-remove";
      removeButton.type = "button";
      removeButton.textContent = "Remove portrait";
      removeButton.addEventListener("click", () => removePlayerPortrait(name));
      fields.appendChild(removeButton);
    }

    row.append(preview, fields);
    list.appendChild(row);
  });
}

function createPlayerPortrait(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected PNG file."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The selected file is not a valid PNG image."));
      image.onload = () => {
        if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 10000 || image.naturalHeight > 10000) {
          reject(new Error("The PNG dimensions are too large to use as a portrait."));
          return;
        }

        const size = 160;
        const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Portrait processing is unavailable in this browser."));
          return;
        }

        context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        const portrait = canvas.toDataURL("image/png");
        if (portrait.length > 220000) {
          reject(new Error("This PNG is too detailed to save as a portrait. Try a simpler image."));
          return;
        }
        resolve(portrait);
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function getPlayerImage(name) {
  return Object.prototype.hasOwnProperty.call(state.playerImages, name) ? state.playerImages[name] : null;
}

async function savePlayerPortrait(name, file, input) {
  const status = document.querySelector("#playerImageStatus");
  if (file.type !== "image/png") {
    status.textContent = "Choose a PNG image for the player portrait.";
    input.value = "";
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    status.textContent = "Choose a PNG smaller than 8 MB.";
    input.value = "";
    return;
  }

  status.textContent = `Preparing ${name}'s portrait...`;
  try {
    const portrait = await createPlayerPortrait(file);
    const previousImage = getPlayerImage(name);
    state.playerImages[name] = portrait;
    if (!saveState()) {
      if (previousImage) state.playerImages[name] = previousImage;
      else delete state.playerImages[name];
      throw new Error("Could not save the portrait. Browser storage may be full.");
    }
    status.textContent = `Saved ${name}'s portrait.`;
    renderPlayerImages();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Could not process the selected PNG image.";
    input.value = "";
  }
}

function removePlayerPortrait(name) {
  const previousImage = getPlayerImage(name);
  delete state.playerImages[name];
  if (!saveState()) {
    state.playerImages[name] = previousImage;
    document.querySelector("#playerImageStatus").textContent = "Could not remove the portrait. Browser storage may be full.";
    return;
  }
  document.querySelector("#playerImageStatus").textContent = `Removed ${name}'s portrait.`;
  renderPlayerImages();
}

function retainPlayerImagesForNames(names) {
  const imagesByName = new Map(Object.entries(state.playerImages).map(([name, image]) => [name.toLocaleLowerCase(), image]));
  const retainedImages = Object.create(null);
  names.forEach(name => {
    const image = imagesByName.get(name.toLocaleLowerCase());
    if (image) retainedImages[name] = image;
  });
  state.playerImages = retainedImages;
}

function resizeParticipantNameList() {
  const count = Number(document.querySelector("#playerCountInput").value);
  if (!Number.isInteger(count) || count < MIN_PLAYER_COUNT || count > MAX_PLAYER_COUNT) return;
  const list = document.querySelector("#adminParticipantNames");
  const names = list.value.split(/\r?\n/).map(name => name.trim()).filter(Boolean).slice(0, count);
  while (names.length < count) {
    let name = `Player ${names.length + 1}`;
    let suffix = 2;
    while (names.some(existing => existing.toLocaleLowerCase() === name.toLocaleLowerCase())) name = `Player ${names.length + 1} (${suffix++})`;
    names.push(name);
  }
  list.value = names.join("\n");
}

function showAdminPanel() {
  enterReturnsToMainGame = false;
  adminAuthScreen.classList.add("is-hidden");
  gameScreen.classList.remove("is-hidden");
  document.body.classList.add("game-active");
  renderParticipantSetup();
  renderNamesEditor();
  renderWheel();
  selectStage(activeStage);
}

function lockAdminPanel() {
  gameScreen.classList.add("is-hidden");
  adminAuthScreen.classList.remove("is-hidden");
  authForm.reset();
  authStatus.textContent = "";
  document.querySelector("#passwordSettingsStatus").textContent = "";
  configureAuthScreen();
  enterReturnsToMainGame = true;
  authPasswordInput.focus();
}

function openAdminExitModal() {
  if (gameScreen.classList.contains("is-hidden")) return;
  adminExitModal.hidden = false;
  cancelAdminExitButton.focus();
}

function closeAdminExitModal() {
  adminExitModal.hidden = true;
}

function exitAdminPanel() {
  const returnGameId = new URLSearchParams(window.location.search).get("returnGameId");
  window.location.href = returnGameId
    ? `../game/index.html?gameId=${encodeURIComponent(returnGameId)}`
    : "../game/index.html";
}

document.addEventListener("keydown", event => {
  const target = event.target;
  const isTyping = target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  if (!isTyping && adminExitModal.hidden && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      window.history.back();
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      window.history.forward();
      return;
    }
  }
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "a") {
    event.preventDefault();
    if (adminExitModal.hidden) openAdminExitModal();
    else closeAdminExitModal();
    return;
  }
  if (!adminExitModal.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAdminExitModal();
    } else if (event.key === "Enter" && !event.repeat) {
      event.preventDefault();
      exitAdminPanel();
    }
    return;
  }
  if (!enterReturnsToMainGame || event.key !== "Enter" || adminAuthScreen.classList.contains("is-hidden")) return;
  event.preventDefault();
  window.location.href = "../index.html";
});

cancelAdminExitButton.addEventListener("click", closeAdminExitModal);
confirmAdminExitButton.addEventListener("click", exitAdminPanel);

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = document.querySelector("#authSubmitButton");
  const password = authPasswordInput.value;
  const credential = readAdminCredential();
  button.disabled = true;
  authStatus.textContent = "";
  try {
    if (!credential) {
      if (password.length < 8) throw new Error("Use at least 8 characters for the admin password.");
      if (password !== authPasswordConfirm.value) throw new Error("The passwords do not match.");
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(await createAdminCredential(password)));
    } else if (!await passwordMatches(password, credential)) {
      throw new Error("Incorrect password. Try again.");
    }
    showAdminPanel();
  } catch (error) {
    authStatus.textContent = error.message || "Unable to check the password.";
    authPasswordInput.select();
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#adminLogoutButton").addEventListener("click", lockAdminPanel);
document.querySelector("#playerCountInput").addEventListener("change", resizeParticipantNameList);
document.querySelector("#savePlayerSetupButton").addEventListener("click", () => {
  const count = Number(document.querySelector("#playerCountInput").value);
  const names = document.querySelector("#adminParticipantNames").value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
  const status = document.querySelector("#playerSetupStatus");
  if (count !== DEFAULT_PLAYER_COUNT) {
    status.textContent = `This tournament uses exactly ${DEFAULT_PLAYER_COUNT} players.`;
    return;
  }
  const uniqueNames = [...new Set(names.map(name => name.toLocaleLowerCase()))];
  if (names.length !== count || uniqueNames.length !== count) {
    status.textContent = `Enter exactly ${count} different player names, one per line.`;
    return;
  }
  const sizes = groupSizes(count);
  const previousNames = state.names;
  const previousPlayerImages = state.playerImages;
  state.playerCount = count;
  state.names = { A: names.slice(0, sizes.A), B: names.slice(sizes.A) };
  retainPlayerImagesForNames(names);
  const saved = saveState();
  if (!saved) {
    state.names = previousNames;
    state.playerImages = previousPlayerImages;
  }
  status.textContent = saved ? `Saved ${count} players.` : "Could not save the player setup.";
  renderParticipantSetup();
});

document.querySelector("#changePasswordForm").addEventListener("submit", async event => {
  event.preventDefault();
  const current = document.querySelector("#currentAdminPassword").value;
  const next = document.querySelector("#newAdminPassword").value;
  const confirm = document.querySelector("#confirmNewAdminPassword").value;
  const status = document.querySelector("#passwordSettingsStatus");
  const form = event.currentTarget;
  try {
    const credential = readAdminCredential();
    if (!await passwordMatches(current, credential)) throw new Error("Current password is incorrect.");
    if (next.length < 8) throw new Error("Use at least 8 characters for the new password.");
    if (next !== confirm) throw new Error("The new passwords do not match.");
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(await createAdminCredential(next)));
    form.reset();
    status.textContent = "Admin password updated.";
  } catch (error) {
    status.textContent = error.message || "Unable to update the password.";
  }
});

configureAuthScreen();

function showScreen(screen) {
  [introScreen, prizeScreen, gameScreen].forEach(item => item.classList.add("is-hidden"));
  screen.classList.remove("is-hidden");
  document.body.classList.toggle("game-active", screen === gameScreen);
}

document.querySelector("#showPrizeButton").addEventListener("click", () => showScreen(prizeScreen));
document.querySelector("#startGameButton").addEventListener("click", () => {
  showScreen(gameScreen);
  renderNamesEditor();
  renderWheel();
  renderQuestions();
  renderCategories();
});

async function startNewGame(mode) {
  if (!databaseReady) {
    setDatabaseStatus("SQLite is required to create a saved game session.", "error");
    return;
  }
  if (mode === "live" && !window.confirm("Start a new real-show game? This creates a separate live session.")) return;
  startTestGameButton.disabled = true;
  startLiveGameButton.disabled = true;
  setDatabaseStatus(`Creating ${mode === "test" ? "test" : "real-show"} game…`, "saving");
  try {
    saveState();
    await flushDatabaseConfig();
    const config = buildSavedState();
    const { id } = await databaseRequest("/games", {
      method: "POST",
      body: JSON.stringify({ mode, config })
    });
    window.location.href = `../game/index.html?gameId=${encodeURIComponent(id)}&mode=${mode}`;
  } catch (error) {
    console.error("Unable to create a new game session.", error);
    setDatabaseStatus(`Unable to start game: ${error.message}`, "error");
    startTestGameButton.disabled = false;
    startLiveGameButton.disabled = false;
  }
}

function exportSettingsBackup() {
  const backup = {
    format: "quizgame-settings",
    version: 1,
    exportedAt: new Date().toISOString(),
    config: buildSavedState()
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `quizgame-settings-${new Date().toISOString().slice(0, 10)}.json`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  settingsBackupStatus.textContent = "Settings backup exported.";
  settingsBackupStatus.classList.remove("is-error");
}

async function importSettingsBackup(file) {
  if (!file) return;
  try {
    if (file.size > 25 * 1024 * 1024) throw new Error("Choose a settings backup smaller than 25 MB.");
    const backup = JSON.parse(await file.text());
    const imported = backup?.config;
    if (backup?.format !== "quizgame-settings" || backup.version !== 1 ||
      !imported || typeof imported !== "object" || imported.playerCount !== DEFAULT_PLAYER_COUNT ||
      !Array.isArray(imported.names?.A) || !Array.isArray(imported.names?.B) ||
      !imported.questions || typeof imported.questions !== "object") {
      throw new Error("This file is not a supported Quiz Game settings backup.");
    }
    if (!window.confirm("Import this backup and replace the current players, portraits, categories, and questions?")) return;
    state = loadState(imported);
    activeStage = 1;
    activeCategory = getAllCategories()[0] || null;
    const saved = saveState();
    if (!saved) throw new Error("The backup was read, but neither SQLite nor the browser backup could save it.");
    renderLoadedState();
    if (databaseReady) {
      await flushDatabaseConfig();
      settingsBackupStatus.textContent = "Backup imported and saved to SQLite.";
    } else {
      settingsBackupStatus.textContent = "Backup imported to this browser. Run node server.mjs to save it to SQLite.";
    }
    settingsBackupStatus.classList.remove("is-error");
  } catch (error) {
    console.error("Unable to import settings backup.", error);
    settingsBackupStatus.textContent = error.message || "Unable to import this settings backup.";
    settingsBackupStatus.classList.add("is-error");
  } finally {
    importSettingsInput.value = "";
  }
}

startTestGameButton.addEventListener("click", () => startNewGame("test"));
startLiveGameButton.addEventListener("click", () => startNewGame("live"));
exportSettingsButton.addEventListener("click", exportSettingsBackup);
importSettingsInput.addEventListener("change", () => importSettingsBackup(importSettingsInput.files?.[0]));
document.querySelectorAll(".stage-tab").forEach(button => {
  button.addEventListener("click", () => selectStage(Number(button.dataset.stage)));
});

function selectStage(stage) {
  cancelQuestionEdit();
  activeStage = stage;
  const answerInput = document.querySelector("#answerInput");
  answerInput.required = stage <= 3;
  document.querySelector("#answerRequirementHint").textContent =
    stage <= 3 ? "(required for multiple choice)" : "(optional)";
  drawnQuestionId = null;
  document.querySelectorAll(".stage-tab").forEach(tab => tab.classList.toggle("is-active", Number(tab.dataset.stage) === stage));
  document.querySelector("#wheelStageNumber").textContent = stage;
  document.querySelector("#questionStageNumber").textContent = difficultyLabels[stage].toUpperCase();
  document.querySelector("#footerStageNumber").textContent = difficultyLabels[stage].toUpperCase();
  document.querySelector("#bankStageLabel").textContent = difficultyLabels[stage];
  document.querySelector("#drawnQuestionText").textContent = "Add questions first to get started.";
  document.querySelector("#revealAnswerButton").classList.add("is-hidden");
  document.querySelector("#answerText").classList.add("is-hidden");
  renderQuestions();
  renderCategories();
}

document.querySelectorAll(".group-button").forEach(button => {
  button.addEventListener("click", () => {
    activeGroup = button.dataset.group;
    document.querySelectorAll(".group-button").forEach(tab => tab.classList.toggle("is-active", tab === button));
    renderNamesEditor();
    renderWheel();
    document.querySelector("#winnerResult").textContent = `Spin the wheel to choose from Group ${activeGroup}.`;
  });
});

function renderNamesEditor() {
  document.querySelector("#editingGroupLabel").textContent = activeGroup;
  document.querySelector("#namesInput").value = state.names[activeGroup].join("\n");
}

document.querySelector("#saveNamesButton").addEventListener("click", () => {
  const parsed = document.querySelector("#namesInput").value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
  const expectedCount = groupSizes(state.playerCount)[activeGroup];
  if (parsed.length !== expectedCount) {
    document.querySelector("#winnerResult").textContent = `Enter exactly ${expectedCount} names for Group ${activeGroup}.`;
    return;
  }
  const allNames = activeGroup === "A"
    ? [...parsed, ...state.names.B]
    : [...state.names.A, ...parsed];
  if (new Set(allNames.map(name => name.toLocaleLowerCase())).size !== state.playerCount) {
    document.querySelector("#winnerResult").textContent = "Each player needs a unique name so portraits stay assigned correctly.";
    return;
  }
  const previousGroupNames = state.names[activeGroup];
  const previousPlayerImages = state.playerImages;
  state.names[activeGroup] = parsed;
  retainPlayerImagesForNames([...state.names.A, ...state.names.B]);
  const saved = saveState();
  if (!saved) {
    state.names[activeGroup] = previousGroupNames;
    state.playerImages = previousPlayerImages;
  }
  renderWheel();
  renderParticipantSetup();
  document.querySelector("#winnerResult").textContent = saved
    ? `Saved ${expectedCount} names for Group ${activeGroup}.`
    : "Could not save the player names.";
});

function renderWheel() {
  const names = state.names[activeGroup];
  const center = canvas.width / 2;
  const radius = center - 7;
  const slice = (Math.PI * 2) / names.length;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  names.forEach((name, index) => {
    const start = wheelRotation - Math.PI / 2 + index * slice;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = palette[index % palette.length];
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.72)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.font = "700 13px DM Sans, sans-serif";
    const label = name.length > 16 ? `${name.slice(0, 14)}…` : name;
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 3;
    ctx.fillText(label, radius - 15, 0, radius * .57);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 5;
  ctx.stroke();
}

document.querySelector("#spinButton").addEventListener("click", () => {
  if (isSpinning) return;
  const names = state.names[activeGroup];
  const winnerIndex = Math.floor(Math.random() * names.length);
  const slice = (Math.PI * 2) / names.length;
  const destination = wheelRotation + Math.PI * 2 * 6 + normalizeAngle(-slice * (winnerIndex + .5) - wheelRotation);
  const startingRotation = wheelRotation;
  const duration = 4200;
  const startTime = performance.now();
  const button = document.querySelector("#spinButton");
  isSpinning = true;
  button.disabled = true;
  document.querySelector("#winnerResult").textContent = "The wheel is spinning...";

  function animate(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 4);
    wheelRotation = startingRotation + (destination - startingRotation) * eased;
    renderWheel();
    if (progress < 1) {
      requestAnimationFrame(animate);
      return;
    }
    wheelRotation = normalizeAngle(destination);
    renderWheel();
    isSpinning = false;
    button.disabled = false;
    document.querySelector("#winnerResult").textContent = `Selected for ${difficultyLabels[activeStage]}: ${names[winnerIndex]} — Group ${activeGroup}!`;
  }

  requestAnimationFrame(animate);
});

function normalizeAngle(angle) {
  return ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

document.querySelector("#questionnaireFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  const status = document.querySelector("#importStatus");
  if (!file) return;
  status.classList.remove("is-error");
  status.textContent = "Reading questionnaire and sorting questions...";
  try {
    const imported = await parseQuestionnaireFile(file);
    if (!imported.length) throw new Error("No questions were found. Use numbered questions or a CSV/JSON question column.");
    const questions = imported
      .filter(item => item && typeof item.text === "string" && item.text.trim())
      .map(item => ({
        id: createId(),
        text: item.text.trim(),
        answer: String(item.answer || "").trim(),
        category: String(item.category || "").trim(),
        difficulty: normalizeDifficulty(item.difficulty) || inferDifficulty(item.text),
        stage: Number.isInteger(Number(item.stage)) && Number(item.stage) >= 1 && Number(item.stage) <= 5
          ? Number(item.stage)
          : null
      }));
    if (!questions.length) throw new Error("No readable questions were found in this file.");
    const batchId = createId();
    questions.forEach(question => { question.batchId = batchId; });

    const stagesByDifficulty = { Easy: [1, 2], Medium: [3], Hard: [4], Insane: [5] };
    const questionCounts = Object.fromEntries(stages.map(stage => [stage, state.questions[stage].length]));
    for (const question of questions) {
      const targetStages = stagesByDifficulty[question.difficulty];
      question.stage = question.stage || targetStages.reduce((best, stage) => questionCounts[stage] < questionCounts[best] ? stage : best, targetStages[0]);
      if (question.stage <= 3 && !question.answer) {
        throw new Error("Round 1 and 2 multiple-choice questions must include a correct answer.");
      }
      questionCounts[question.stage] += 1;
    }

    const questionsByStage = Object.fromEntries(stages.map(stage => [stage, questions.filter(question => question.stage === stage)]));
    cancelQuestionEdit();
    for (const stage of stages) {
      if (!questionsByStage[stage].length) continue;
      state.questions[stage].push(...questionsByStage[stage].map(({ id, text, answer, category, batchId }) => ({ id, text, answer, category, batchId })));
    }
    const sharedCategories = getAllCategories();
    for (const stage of stages) state.categories[stage] = [...sharedCategories];
    state.uploads.push({ id: batchId, fileName: file.name, questionCount: questions.length });
    activeStage = questions[0].stage;
    activeCategory = null;
    selectStage(activeStage);
    document.querySelector("#drawnQuestionText").textContent = "Questions imported. Randomize a category to get started.";
    const saved = saveState();
    const difficultySummary = ["Easy", "Medium", "Hard", "Insane"]
      .map(difficulty => `${difficulty}: ${questions.filter(question => question.difficulty === difficulty).length}`)
      .join(", ");
    const importedCategories = [...new Set(questions.map(question => question.category).filter(Boolean))];
    const unassignedCount = questions.filter(question => !question.category).length;
    const categorySummary = importedCategories.length
      ? `Categories: ${importedCategories.join(", ")}.`
      : `${unassignedCount} questions have no category and remain unassigned.`;
    status.textContent = saved
      ? `Imported ${questions.length} questions and saved them. Difficulty: ${difficultySummary}. ${categorySummary}`
      : `Imported ${questions.length} questions for this session, but SQLite is unavailable and the browser backup could not save them.`;
    status.classList.toggle("is-error", !saved);
  } catch (error) {
    console.error("Unable to import questionnaire.", error);
    status.classList.add("is-error");
    status.textContent = error instanceof Error ? error.message : "Unable to read this questionnaire file.";
  } finally {
    event.target.value = "";
  }
});

document.querySelector("#discardLastUploadButton").addEventListener("click", discardLastUpload);
document.querySelector("#saveQuestionnaireButton").addEventListener("click", () => {
  const status = document.querySelector("#importStatus");
  const saved = saveState();
  status.classList.toggle("is-error", !saved);
  status.textContent = saved
    ? "Questionnaire saved for all five rounds."
    : "Could not save the questionnaire. Check the SQLite connection and browser storage.";
});

function csvEscape(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

document.querySelector("#exportQuestionsButton").addEventListener("click", () => {
  const rows = [["stage", "category", "question", "answer"]];
  for (const stage of stages) {
    for (const question of state.questions[stage]) {
      rows.push([stage, question.category, question.text, question.answer]);
    }
  }
  if (rows.length === 1) {
    document.querySelector("#importStatus").textContent = "There are no questions to export yet.";
    return;
  }
  const csv = "\uFEFF" + rows.map(row => row.map(csvEscape).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `quiz-questions-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  document.querySelector("#importStatus").textContent = `Exported ${rows.length - 1} questions to CSV.`;
});

function renderImportControls() {
  const button = document.querySelector("#discardLastUploadButton");
  const saveButton = document.querySelector("#saveQuestionnaireButton");
  const latestUpload = state.uploads[state.uploads.length - 1];
  button.hidden = !latestUpload;
  saveButton.hidden = !latestUpload;
  button.title = latestUpload ? `Discard ${latestUpload.fileName}` : "";
  if (!latestUpload) {
    button.textContent = "Discard last upload";
    return;
  }
  const fileName = latestUpload.fileName.length > 36 ? `${latestUpload.fileName.slice(0, 33)}...` : latestUpload.fileName;
  button.textContent = `Discard last upload (${fileName})`;
}

function discardLastUpload() {
  const latestUpload = state.uploads[state.uploads.length - 1];
  if (!latestUpload) return;
  for (const stage of stages) {
    state.questions[stage] = state.questions[stage].filter(question => question.batchId !== latestUpload.id);
    const questionCategories = state.questions[stage].map(question => question.category).filter(Boolean);
    state.categories[stage] = [...new Set([...(state.categories[stage] || []), ...questionCategories])];
  }
  state.uploads.pop();
  activeStage = stages.find(stage => state.questions[stage].length) || 1;
  activeCategory = state.questions[activeStage][0]?.category || state.categories[activeStage][0] || null;
  drawnQuestionId = null;
  lastQuestionId = null;
  selectStage(activeStage);
  const status = document.querySelector("#importStatus");
  status.classList.toggle("is-error", !saveState());
  status.textContent = status.classList.contains("is-error")
    ? `Discarded ${latestUpload.fileName} for this session, but SQLite and the browser backup could not save the change.`
    : `Discarded ${latestUpload.fileName}. You can upload another questionnaire.`;
}

async function parseQuestionnaireFile(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error("Please upload a file smaller than 20 MB.");
  const extension = file.name.toLowerCase().split(".").pop();
  const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const isPdf = extension === "pdf" || String.fromCharCode(...signature) === "%PDF";
  const isZip = signature[0] === 0x50 && signature[1] === 0x4b;
  if (isPdf) return requireExtractedQuestions(parseQuestionText(await extractPdfText(file)), true);
  if (extension === "docx" || isZip) {
    try {
      return requireExtractedQuestions(parseQuestionText(await extractDocxText(file)));
    } catch (error) {
      if (extension === "docx") throw error;
      throw new Error("This file is an archive the browser cannot read as a Word questionnaire.");
    }
  }

  let text = await file.text();
  if (!isReadableText(text)) {
    throw new Error("This file was accepted, but its contents are not readable here. Scanned images and older binary formats need OCR or conversion.");
  }
  if (extension === "rtf" || /^\s*\{\\rtf/i.test(text)) text = extractRtfText(text);
  if (["html", "htm"].includes(extension) || /^\s*<!doctype html|^\s*<html/i.test(text)) {
    const html = new DOMParser().parseFromString(text, "text/html");
    html.querySelectorAll("script, style").forEach(element => element.remove());
    text = html.body.innerText;
  }
  if (extension === "csv" || looksLikeQuestionCsv(text)) return requireExtractedQuestions(parseQuestionCsv(text));
  if (extension === "json" || looksLikeQuestionJson(text)) return requireExtractedQuestions(parseQuestionJson(text));
  return requireExtractedQuestions(parseQuestionText(text));
}

function isReadableText(text) {
  if (!text.trim()) return false;
  const invalidCharacters = text.match(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/g)?.length || 0;
  return invalidCharacters / text.length < 0.01;
}

function looksLikeQuestionCsv(text) {
  const header = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  return header.includes(",") && /\b(?:question|prompt|tanong)\b/i.test(header);
}

function looksLikeQuestionJson(text) {
  return /^\s*(?:\{\s*"(?:questions|question|text|prompt|tanong)"|\[\s*(?:\{|"))/i.test(text);
}

function extractRtfText(contents) {
  return contents
    .replace(/\\par[d]?\b/g, "\n")
    .replace(/\\line\b/g, "\n")
    .replace(/\\'[0-9a-f]{2}/gi, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/\\([{}\\])/g, "$1")
    .replace(/[{}]/g, "");
}

function requireExtractedQuestions(questions, isPdf = false) {
  if (!questions.length) {
    throw new Error(isPdf
      ? "No selectable question text was found. Scanned/image-only PDFs need OCR before upload."
      : "No questions were found. Use numbered questions or a CSV/JSON question column.");
  }
  return questions;
}

function parseQuestionJson(contents) {
  let data;
  try {
    data = JSON.parse(contents.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("The JSON file is not valid.");
  }
  const records = Array.isArray(data) ? data : data?.questions;
  if (!Array.isArray(records)) throw new Error("JSON must contain a list of questions.");
  return records.map(item => typeof item === "string"
    ? { text: item }
    : {
        text: item?.question ?? item?.text ?? item?.prompt ?? item?.tanong,
        answer: item?.answer ?? item?.correct_answer ?? item?.sagot ?? "",
      category: item?.category ?? item?.kategoriya ?? "",
      difficulty: item?.difficulty ?? item?.level ?? item?.stage ??
        (item?.round == null ? "" : `round ${item.round}`)
      });
}

function parseQuestionCsv(contents) {
  contents = contents.replace(/^\uFEFF/, "");
  const firstLine = contents.split(/\r?\n/, 1)[0] || "";
  const delimiter = [",", "\t", ";"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < contents.length; index += 1) {
    const character = contents[index];
    if (character === '"' && quoted && contents[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      row.push(cell.trim());
      if (row.some(value => value)) rows.push(row);
      row = [];
      cell = "";
      if (character === "\r" && contents[index + 1] === "\n") index += 1;
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("The CSV file has an unfinished quoted field.");
  row.push(cell.trim());
  if (row.some(value => value)) rows.push(row);
  if (!rows.length) return [];

  const headers = rows[0].map(value => value.toLocaleLowerCase().replace(/[\s_-]/g, ""));
  const questionColumn = headers.findIndex(value => ["question", "questiontext", "text", "prompt", "tanong", "item"].includes(value));
  const hasHeader = questionColumn >= 0;
  const columns = hasHeader
    ? {
        question: questionColumn,
        answer: headers.findIndex(value => ["answer", "correctanswer", "answerkey", "key", "sagot"].includes(value)),
        category: headers.findIndex(value => ["category", "kategoriya", "subject"].includes(value)),
        difficulty: headers.findIndex(value => ["difficulty", "level"].includes(value)),
        stage: headers.findIndex(value => ["stage", "round"].includes(value))
      }
    : { question: 0, answer: 1, category: 2, difficulty: 3, stage: -1 };
  return rows.slice(hasHeader ? 1 : 0).map(values => ({
    text: values[columns.question] || "",
    answer: columns.answer >= 0 ? values[columns.answer] || "" : "",
    category: columns.category >= 0 ? values[columns.category] || "" : "",
    difficulty: columns.difficulty >= 0
      ? values[columns.difficulty] || ""
      : "",
    stage: columns.stage >= 0 ? values[columns.stage] || "" : ""
  }));
}

function parseQuestionText(contents) {
  const questions = [];
  const answerKeyEntries = [];
  let current = null;
  let currentCategory = "";
  let currentDifficulty = "";
  let readingAnswer = false;
  let readingAnswerKey = false;
  const lines = contents.replace(/^\uFEFF/, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const saveCurrent = () => {
    if (current?.text.trim()) questions.push(current);
    current = null;
    readingAnswer = false;
  };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const nextLine = lines[index + 1] || "";

    if (/^(?:answer\s+key|answers)\s*:?\s*$/i.test(line)) {
      saveCurrent();
      readingAnswerKey = true;
      continue;
    }
    if (readingAnswerKey) {
      const keyedAnswer = line.match(/^(\d+)\s*[.)-]\s*(.+)$/);
      if (keyedAnswer) {
        answerKeyEntries.push([Number(keyedAnswer[1]), keyedAnswer[2].trim()]);
        continue;
      }
      if (!/^(?:answer\s+key|answers)\s*:?\s*$/i.test(line)) readingAnswerKey = false;
    }

    const categoryMatch = line.match(/^\[([^\]]+)\]$|^(?:category|kategoriya|subject|topic)\s*[:=-]\s*(.+)$/i);
    const uppercaseHeading = !line.endsWith("?") && line.match(/^[A-Z][A-Z &/-]{2,}$/);
    const difficultyMatch = line.match(/^(difficulty|level|round|stage)\s*:\s*(.+)$/i);
    const difficultyHeading = difficultyMatch?.[1] || categoryMatch?.[1] || uppercaseHeading?.[0] || "";
    if (difficultyMatch || (difficultyHeading && normalizeDifficulty(difficultyHeading))) {
      saveCurrent();
      currentDifficulty = normalizeDifficulty(difficultyMatch?.[1].toLocaleLowerCase() === "round"
        ? `round ${difficultyMatch[2]}`
        : difficultyMatch?.[2] || difficultyHeading);
      if (currentDifficulty) continue;
    }
    if (categoryMatch || isLikelyCategoryHeading(line, nextLine)) {
      saveCurrent();
      currentCategory = (categoryMatch?.[1] || categoryMatch?.[2] || line.replace(/:$/, "").trim()).trim();
      continue;
    }

    const answerMatch = line.match(/^(?:(?:correct\s+)?answer(?:\s+key)?|ans|a|sagot)\s*\d*\s*[:.)-]\s*(.*)$/i);
    if (answerMatch && current) {
      current.answer = answerMatch[1].trim();
      readingAnswer = true;
      continue;
    }

    const questionMatch = line.match(/^(?:(?:question|q)\s*\d*\s*[:.)-]\s*(.*)|\d+\s*[.)-]\s*(.*))$/i);
    const questionContent = questionMatch ? (questionMatch[1] ?? questionMatch[2]) : line;
    const inlineAnswerMatch = questionContent.match(/\s+(?:correct\s+answer|answer(?:\s+key)?|ans|sagot|a)\s*[:.)-]\s*(.*)$/i);
    const plainQuestion = !questionMatch && (line.endsWith("?") || Boolean(inlineAnswerMatch));
    if (questionMatch || plainQuestion) {
      saveCurrent();
      const text = inlineAnswerMatch
        ? questionContent.slice(0, inlineAnswerMatch.index).trim()
        : questionContent.trim();
      current = { text, answer: "", category: currentCategory, difficulty: currentDifficulty };
      if (inlineAnswerMatch) {
        current.answer = inlineAnswerMatch[1].trim();
        readingAnswer = Boolean(current.answer);
      }
    } else if (current) {
      if (readingAnswer) current.answer = [current.answer, line].filter(Boolean).join(" ");
      else current.text = [current.text, line].filter(Boolean).join(" ");
    }
  }
  saveCurrent();
  answerKeyEntries.forEach(([number, answer]) => {
    if (number > 0 && number <= questions.length) questions[number - 1].answer ||= answer;
  });
  return questions;
}

function isLikelyCategoryHeading(line, nextLine) {
  const isQuestionLine = value =>
    /^(?:(?:question|q)\s*\d*\s*[:.)-]\s*|\d+[.)]\s*)/i.test(value) || value.endsWith("?");
  const isAnswerLabel = /^(?:(?:correct\s+)?answer(?:\s+key)?|ans|a|sagot)\s*\d*\s*[:.)-]/i.test(line);
  return line.length <= 60
    && !/[.!?;]$/.test(line)
    && !isQuestionLine(line)
    && !isAnswerLabel
    && isQuestionLine(nextLine);
}

async function extractDocxText(file) {
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 22) throw new Error("This Word file is incomplete or invalid.");
  const view = new DataView(buffer);
  let endOfDirectory = -1;
  for (let offset = buffer.byteLength - 22; offset >= Math.max(0, buffer.byteLength - 65557); offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endOfDirectory = offset;
      break;
    }
  }
  if (endOfDirectory < 0) throw new Error("Unable to read the Word document structure.");

  const entries = view.getUint16(endOfDirectory + 10, true);
  let cursor = view.getUint32(endOfDirectory + 16, true);
  let documentXml = null;
  for (let index = 0; index < entries; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("The Word document contains an invalid archive.");
    const compression = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, cursor + 46, nameLength));
    if (name === "word/document.xml") {
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = new Uint8Array(buffer, start, compressedSize);
      if (compression === 0) {
        documentXml = new TextDecoder().decode(compressed);
      } else if (compression === 8 && typeof DecompressionStream !== "undefined") {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        documentXml = await new Response(stream).text();
      } else {
        throw new Error("This browser cannot decompress the uploaded Word document.");
      }
      break;
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (!documentXml) throw new Error("No document text was found in the Word file.");
  const xml = new DOMParser().parseFromString(documentXml, "application/xml");
  if (xml.querySelector("parsererror")) throw new Error("Unable to read text from the Word document.");
  return [...xml.getElementsByTagNameNS("*", "p")].map(paragraph => {
    const text = [...paragraph.getElementsByTagNameNS("*", "t")].map(item => item.textContent).join("").trim();
    const style = paragraph.getElementsByTagNameNS("*", "pStyle")[0]?.getAttribute("w:val")
      || paragraph.getElementsByTagNameNS("*", "pStyle")[0]?.getAttribute("val")
      || "";
    return text && /^heading/i.test(style) ? `[${text}]` : text;
  }).filter(Boolean).join("\n");
}

let pdfJsPromise;
async function extractPdfText(file) {
  try {
    pdfJsPromise ||= import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
    const pdfjs = await pdfJsPromise;
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const lines = [];
      let previousY = null;
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const y = item.transform?.[5];
        if (previousY === null || (typeof y === "number" && Math.abs(y - previousY) > 2)) {
          lines.push(item.str);
          previousY = y ?? null;
        } else {
          lines[lines.length - 1] += ` ${item.str}`;
        }
      }
      pages.push(lines.join("\n"));
    }
    return pages.join("\n");
  } catch (error) {
    console.error("Unable to read the uploaded PDF.", error);
    throw new Error("Unable to read this PDF. Check that it contains selectable text and that your browser can load the PDF reader.");
  }
}

function inferCategory(question) {
  const text = question.toLocaleLowerCase();
  const categoryRules = [
    ["Biology", ["biology", "photosynthesis", "cell", "organism", "ecosystem", "plant", "animal", "human body", "hayop", "halaman", "katawan"]],
    ["Chemistry", ["chemistry", "chemical", "atom", "molecule", "element", "compound", "reaction", "periodic table"]],
    ["Physics", ["physics", "force", "motion", "gravity", "velocity", "electricity", "magnetism", "energy"]],
    ["Astronomy", ["astronomy", "planet", "solar system", "star", "galaxy", "moon", "outer space"]],
    ["Science", ["science", "scientific", "laboratory", "experiment"]],
    ["History", ["history", "historical", "world war", "revolution", "independence", "kasaysayan", "bayani", "ancient", "war"]],
    ["Geography", ["geography", "capital city", "capital of", "bansa", "ilog", "bundok", "karagatan", "continent", "ocean", "map", "klima", "lokasyon", "where is"]],
    ["Mathematics", ["math", "equation", "solve", "calculate", "sum", "product", "fraction", "percentage", "multiply", "divide", "subtract", "dagdag", "bawas"]],
    ["Sports", ["sport", "basketball", "volleyball", "football", "olympic", "athlete", "laro", "koponan"]],
    ["Arts & Entertainment", ["movie", "film", "music", "song", "artist", "painting", "actor", "television", "singer", "sining", "pelikula"]],
    ["Literature & Language", ["literature", "author", "novel", "poem", "grammar", "language", "panitikan", "nobela", "makata", "salita"]],
    ["Technology", ["technology", "computer", "internet", "software", "device", "digital", "teknolohiya", "programming"]]
  ];
  return categoryRules.find(([, keywords]) => keywords.some(keyword => text.includes(keyword)))?.[0] || "General Knowledge";
}

function normalizeDifficulty(value) {
  const text = String(value || "").toLocaleLowerCase().trim();
  const tournamentRound = text.match(/^round\s*(?:round\s*)?([1-4])$/);
  if (tournamentRound) {
    return ({ 1: "Easy", 2: "Medium", 3: "Hard", 4: "Insane" })[tournamentRound[1]];
  }
  if (/^(?:1|2)$/.test(text) || /\b(?:easy|basic|beginner|madali)\b/.test(text)) return "Easy";
  if (/^3$/.test(text) || /\b(?:medium|intermediate|katamtaman)\b/.test(text)) return "Medium";
  if (/^4$/.test(text) || /\b(?:hard|difficult|advanced|mahirap)\b/.test(text)) return "Hard";
  if (/^5$/.test(text) || /\b(?:insane|impossible|final)\b/.test(text)) return "Insane";
  return "";
}

function inferDifficulty(question) {
  const text = question.toLocaleLowerCase();
  if (/\b(?:analy[sz]e|evaluate|justify|derive|prove|multi[- ]step|suriin|ikumpara|kalkulahin|patunayan)\b/.test(text)) return "Insane";
  if (/\b(?:compare|contrast|calculate|solve|what would happen|ipaliwanag kung bakit)\b/.test(text)) return "Hard";
  if (/\b(?:why|how|explain|describe|cause|effect|difference|relationship|bakit|paano|ipaliwanag|ihambing)\b/.test(text)) return "Medium";
  const wordCount = text.match(/[a-z0-9]+/g)?.length || 0;
  if (wordCount > 28) return "Insane";
  if (wordCount > 22) return "Hard";
  if (wordCount > 15) return "Medium";
  return "Easy";
}

document.querySelector("#questionForm").addEventListener("submit", event => {
  event.preventDefault();
  const textInput = document.querySelector("#questionInput");
  const answerInput = document.querySelector("#answerInput");
  const text = textInput.value.trim();
  const category = document.querySelector("#questionCategoryInput").value.trim() || activeCategory || "";
  if (!category || !(state.categories[activeStage] || []).includes(category)) {
    document.querySelector("#questionCategoryInput").focus();
    document.querySelector("#categoryPickerHint").textContent = "Add and select a category before saving a question.";
    return;
  }
  if (!text) {
    textInput.focus();
    return;
  }
  if (editingQuestionId) {
    const question = state.questions[activeStage].find(item => item.id === editingQuestionId);
    if (question) {
      question.text = text;
      question.answer = answerInput.value.trim();
      question.category = category;
    }
    editingQuestionId = null;
    document.querySelector("#saveQuestionButton").textContent = "Save question";
    document.querySelector("#cancelQuestionEditButton").classList.add("is-hidden");
  } else {
    state.questions[activeStage].push({ id: createId(), text, answer: answerInput.value.trim(), category });
  }
  activeCategory = category;
  state.categories[activeStage] = [...new Set([...(state.categories[activeStage] || []), category])];
  const saved = saveState();
  textInput.value = "";
  answerInput.value = "";
  const saveStatus = document.querySelector("#questionSaveStatus");
  saveStatus.textContent = saved ? "Question saved." : "Question added for this session, but neither SQLite nor the browser backup could save it.";
  saveStatus.classList.toggle("is-error", !saved);
  renderCategories();
  textInput.focus();
});

document.querySelector("#drawQuestionButton").addEventListener("click", () => {
  const questions = state.questions[activeStage];
  const availableCategories = state.categories[activeStage];
  if (!availableCategories.length) {
    document.querySelector("#drawnQuestionText").textContent = "Add questions first to get started.";
    return;
  }
  const button = document.querySelector("#drawQuestionButton");
  button.disabled = true;
  let tick = 0;
  const chosenCategory = availableCategories[Math.floor(Math.random() * availableCategories.length)];
  const animation = setInterval(() => {
    const highlight = availableCategories[tick % availableCategories.length];
    document.querySelectorAll(".category-card").forEach(card => card.classList.toggle("is-randomizing", card.dataset.category === highlight));
    tick += 1;
  }, 110);
  setTimeout(() => {
    clearInterval(animation);
    activeCategory = chosenCategory;
    renderCategories();
    renderQuestions();
    document.querySelectorAll(".category-card").forEach(card => card.classList.toggle("is-picked", card.dataset.category === chosenCategory));
    const categoryQuestions = questions.filter(question => question.category === chosenCategory);
    if (!categoryQuestions.length) {
      drawnQuestionId = null;
      document.querySelector("#drawnCategoryLabel").textContent = `SELECTED: ${chosenCategory.toUpperCase()}`;
      document.querySelector("#drawnQuestionText").textContent = "There are no questions in this category yet.";
      document.querySelector("#revealAnswerButton").classList.add("is-hidden");
      document.querySelector("#answerText").classList.add("is-hidden");
    } else {
      const candidates = categoryQuestions.filter(question => question.id !== lastQuestionId);
      const selected = candidates[Math.floor(Math.random() * candidates.length)] || categoryQuestions[0];
      lastQuestionId = selected.id;
      drawnQuestionId = selected.id;
      document.querySelector("#drawnQuestionText").textContent = selected.text;
      document.querySelector("#drawnCategoryLabel").textContent = `SELECTED: ${chosenCategory.toUpperCase()}`;
      document.querySelector("#answerText").textContent = selected.answer ? `Answer: ${selected.answer}` : "No correct answer provided.";
      document.querySelector("#answerText").classList.add("is-hidden");
      document.querySelector("#revealAnswerButton").classList.remove("is-hidden");
    }
    button.disabled = false;
  }, 1000);
});

document.querySelector("#cancelQuestionEditButton").addEventListener("click", cancelQuestionEdit);

document.querySelector("#revealAnswerButton").addEventListener("click", () => {
  const selected = state.questions[activeStage].find(question => question.id === drawnQuestionId);
  if (!selected) return;
  document.querySelector("#answerText").textContent = selected.answer ? `Answer: ${selected.answer}` : "No correct answer provided.";
  document.querySelector("#answerText").classList.remove("is-hidden");
});

function renderQuestions() {
  const questions = state.questions[activeStage].filter(question => !question.category || question.category === activeCategory);
  const list = document.querySelector("#questionList");
  document.querySelector("#bankCategoryLabel").textContent = activeCategory || "Unassigned";
  list.replaceChildren();
  if (!questions.length) {
    const empty = document.createElement("li");
    empty.className = "empty-list";
    empty.textContent = activeCategory ? `There are no questions in the ${activeCategory} category yet.` : "Add a category, then edit these questions to assign them.";
    list.append(empty);
    return;
  }
  questions.forEach((question, index) => {
    const item = document.createElement("li");
    item.className = "question-item";
    const text = document.createElement("span");
    text.textContent = `${index + 1}. [${question.category || "Unassigned"}] ${question.text}`;
    const actions = document.createElement("div");
    actions.className = "question-item-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.setAttribute("aria-label", `Edit question ${index + 1}`);
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => {
      editingQuestionId = question.id;
      document.querySelector("#questionInput").value = question.text;
      document.querySelector("#answerInput").value = question.answer;
      document.querySelector("#questionCategoryInput").value = question.category || "";
      document.querySelector("#saveQuestionButton").textContent = "Save changes";
      document.querySelector("#cancelQuestionEditButton").classList.remove("is-hidden");
      document.querySelector("#questionInput").focus();
    });
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `Delete question ${index + 1}`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", () => {
      state.questions[activeStage] = state.questions[activeStage].filter(entry => entry.id !== question.id);
      if (drawnQuestionId === question.id) {
        drawnQuestionId = null;
        document.querySelector("#drawnQuestionText").textContent = "This question has been deleted.";
        document.querySelector("#revealAnswerButton").classList.add("is-hidden");
        document.querySelector("#answerText").classList.add("is-hidden");
      }
      saveState();
      renderCategories();
    });
    actions.append(editButton, removeButton);
    item.append(text, actions);
    list.append(item);
  });
}

function cancelQuestionEdit() {
  editingQuestionId = null;
  document.querySelector("#questionInput").value = "";
  document.querySelector("#answerInput").value = "";
  document.querySelector("#questionCategoryInput").value = activeCategory || "";
  document.querySelector("#saveQuestionButton").textContent = "Save question";
  document.querySelector("#cancelQuestionEditButton").classList.add("is-hidden");
}

function renderCategories() {
  // Categories are created only by the admin; uploaded questions remain unassigned.
  const categories = getAllCategories();
  for (const stage of stages) state.categories[stage] = [...categories];
  const hasQuestions = state.questions[activeStage].some(question => question.category);
  document.querySelector("#categoryPicker").hidden = false;
  document.querySelector("#questionForm").hidden = false;
  document.querySelector("#questionListWrap").hidden = false;
  document.querySelector("#questionDraw").hidden = !hasQuestions;
  if (!categories.includes(activeCategory)) activeCategory = categories[0] || null;
  document.querySelector("#questionCategoryInput").value = activeCategory || "";
  const cards = document.querySelector("#categoryCards");
  cards.replaceChildren();
  categories.forEach(category => {
    const tile = document.createElement("div");
    tile.className = "category-tile";
    const card = document.createElement("button");
    card.type = "button";
    card.className = "category-card";
    card.dataset.category = category;
    card.classList.toggle("is-active", category === activeCategory);
    card.setAttribute("aria-pressed", String(category === activeCategory));
    const name = document.createElement("strong");
    name.textContent = category;
    const count = document.createElement("span");
    const questionCount = state.questions[activeStage].filter(question => question.category === category).length;
    count.textContent = `${questionCount} ${questionCount === 1 ? "question" : "questions"}`;
    card.append(name, count);
    card.addEventListener("click", () => {
      cancelQuestionEdit();
      activeCategory = category;
      document.querySelectorAll(".category-card").forEach(tile => tile.classList.toggle("is-picked", false));
      renderCategories();
      renderQuestions();
    });
    const actions = document.createElement("div");
    actions.className = "category-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Rename";
    edit.setAttribute("aria-label", `Rename ${category}`);
    edit.addEventListener("click", () => renameCategory(category));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${category}`);
    remove.addEventListener("click", () => removeCategory(category));
    actions.append(edit, remove);
    tile.append(card, actions);
    cards.append(tile);
  });
  document.querySelector("#categoryPickerHint").textContent = activeCategory
    ? `Selected: ${activeCategory} · select to add or edit`
    : "No categories yet. Add one to get started.";
  renderQuestions();
  renderImportControls();
}

document.querySelector("#addCategoryButton").addEventListener("click", () => {
  const name = window.prompt("New category name:")?.trim();
  if (!name) return;
  const existing = getAllCategories();
  if (existing.some(category => category.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    window.alert("That category already exists.");
    return;
  }
  for (const stage of stages) state.categories[stage] = [...existing, name];
  activeCategory = name;
  saveState();
  renderCategories();
});

function renameCategory(oldName) {
  const name = window.prompt(`Rename category “${oldName}”:`, oldName)?.trim();
  if (!name || name === oldName) return;
  if (getAllCategories().some(category => category !== oldName && category.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    window.alert("That category already exists.");
    return;
  }
  for (const stage of stages) {
    state.categories[stage] = (state.categories[stage] || []).map(category => category === oldName ? name : category);
    state.questions[stage].forEach(question => { if (question.category === oldName) question.category = name; });
  }
  if (activeCategory === oldName) activeCategory = name;
  saveState();
  renderCategories();
}

function removeCategory(name) {
  if (!window.confirm(`Remove “${name}”? Its questions will become unassigned.`)) return;
  for (const stage of stages) {
    state.categories[stage] = (state.categories[stage] || []).filter(category => category !== name);
    state.questions[stage].forEach(question => { if (question.category === name) question.category = ""; });
  }
  if (activeCategory === name) activeCategory = getAllCategories()[0] || null;
  saveState();
  renderCategories();
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

renderCategories();
initializeDatabase();
