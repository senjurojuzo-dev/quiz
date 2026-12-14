const $ = id => document.getElementById(id);
const canvas = $("wheel");
const ctx = canvas.getContext("2d");
const STORE = "xmas-wheel";
const COLORS = ["#fffaf0", "#fbdcdc", "#d9eee0"];

let state = load() || freshState();
let rotation = 0;
let spinning = false;

/* Saved progress */
function freshState() {
  return { round: 1, pool: [...PARTY.players], next: [], match: [], history: [] };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    return saved && saved.key === JSON.stringify(PARTY.players) ? saved.state : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ key: JSON.stringify(PARTY.players), state }));
  } catch {}
}

function remember() {
  const { history, ...snapshot } = state;
  history.push(JSON.stringify(snapshot));
}

/* Game rules */
function phase() {
  if (state.match.length === 2) return "duel";
  if (state.pool.length === 0 && state.match.length === 0) {
    return state.next.length === 1 ? "champion" : "roundOver";
  }
  if (state.pool.length === 1 && state.match.length === 0) return "bye";
  return "spin";
}

function pickWinner(index) {
  if (phase() !== "duel") return;
  remember();
  state.next.push(state.match[index]);
  state.match = [];
  state.question = (state.question || 0) + 1;
  update();
  confetti(phase() === "champion" ? 300 : 90);
}

function handleAction() {
  const current = phase();
  if (current === "spin") return spin();
  if (current === "duel") return openQuiz();
  if (current === "champion") return closeModal();

  if (current === "bye") {
    remember();
    state.next.push(state.pool.pop());
  } else if (current === "roundOver") {
    remember();
    state.pool = state.next;
    state.next = [];
    state.round++;
  }
  update();
}

/* Wheel */
function drawWheel() {
  const size = canvas.width;
  const center = size / 2;
  const names = state.pool;
  ctx.clearRect(0, 0, size, size);

  if (!names.length) {
    ctx.fillStyle = "#0f5132";
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const arc = (Math.PI * 2) / names.length;
  const fontSize = Math.max(13, Math.min(30, 560 / names.length));

  names.forEach((name, i) => {
    const start = rotation + i * arc;
    let color = COLORS[i % COLORS.length];
    if (i === names.length - 1 && i % COLORS.length === 0 && i > 0) color = COLORS[1];

    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, center, start, start + arc);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(start + arc / 2);
    ctx.fillStyle = "#14472f";
    ctx.font = `600 ${fontSize}px Poppins, sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(name.length > 16 ? name.slice(0, 15) + "…" : name, center - 18, 0);
    ctx.restore();
  });
}

function spin() {
  if (spinning) return;
  spinning = true;
  update();

  const full = Math.PI * 2;
  const arc = full / state.pool.length;
  const chosen = Math.floor(Math.random() * state.pool.length);
  const target = -Math.PI / 2 - (chosen + 0.15 + Math.random() * 0.7) * arc;
  const distance = ((((target - rotation) % full) + full) % full) + full * 6;
  const from = rotation;
  const duration = 4500;
  const begin = performance.now();

  function frame(now) {
    const t = Math.min((now - begin) / duration, 1);
    rotation = from + distance * (1 - Math.pow(1 - t, 4));
    drawWheel();
    if (t < 1) return requestAnimationFrame(frame);

    $("status").textContent = `🎉 ${state.pool[chosen]}!`;
    confetti(50);
    setTimeout(() => {
      remember();
      state.match.push(...state.pool.splice(chosen, 1));
      spinning = false;
      update();
    }, 1300);
  }

  requestAnimationFrame(frame);
}

/* Display */
function fillChips(id, names) {
  $(id).replaceChildren(...names.map(name => {
    const chip = document.createElement("span");
    chip.textContent = name;
    return chip;
  }));
}

function update() {
  const current = phase();
  const champion = current === "champion";
  const title = champion ? "🏆 Champion" : `Round ${state.round}`;

  $("roundTitle").textContent = title;
  $("modalTitle").textContent = title;
  $("roundInfo").textContent = champion
    ? `${state.next[0]} wins the game!`
    : `${state.pool.length} left on the wheel, ${state.next.length} moving on`;

  fillChips("poolList", state.pool);
  fillChips("nextList", state.next);

  [0, 1].forEach(i => {
    const fighter = $(`fighter${i}`);
    fighter.textContent = state.match[i] || "?";
    fighter.disabled = current !== "duel";
    fighter.classList.toggle("pickable", current === "duel");
  });

  const messages = {
    spin: state.match.length ? "Spin for the opponent!" : "Spin for the first player!",
    duel: "Quiz time! Click the name of the winner.",
    bye: `${state.pool[0]} has no opponent and gets a free pass.`,
    roundOver: `Round ${state.round} complete! ${state.next.length} players advance.`,
    champion: `🎄 ${state.next[0]} 🎄`
  };

  const labels = {
    spin: "Spin the Wheel",
    duel: "Open the Quiz",
    bye: "Advance to Next Round",
    roundOver: `Start Round ${state.round + 1}`,
    champion: "Close"
  };

  $("status").textContent = spinning ? "Spinning..." : messages[current];
  $("action").textContent = labels[current];
  $("action").disabled = spinning;
  $("closeWheel").disabled = spinning;
  $("undo").disabled = !state.history.length;
  $("modal").classList.toggle("champion", champion);

  if (!spinning) save();
  drawWheel();
  renderQuiz();
}

/* Navigation and events */
function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
}

function closeModal() {
  if (!spinning) $("modal").classList.remove("open");
}

let ruleGroups = [];
let ruleGroupIndex = 0;

function renderRules() {
  const groups = [];
  PARTY.rules.forEach(rule => {
    const last = groups[groups.length - 1];
    if (last && last.title === rule.title) last.items.push(rule.text);
    else groups.push({ title: rule.title, items: [rule.text] });
  });

  ruleGroups = groups;
  ruleGroupIndex = 0;
  renderRuleGroup();
}

function renderRuleGroup() {
  const group = ruleGroups[ruleGroupIndex];
  if (!group) return;

  $("ruleTitle").textContent = group.title;
  $("ruleProgress").textContent = `SECTION ${ruleGroupIndex + 1} OF ${ruleGroups.length}`;
  $("rulesBody").replaceChildren(...group.items.map(text => {
    const match = text.match(/^(\d+)\.\s+([\s\S]*)$/);
    const item = document.createElement("p");
    item.className = "rule-item";
    if (match) {
      const number = document.createElement("span");
      number.className = "rule-num";
      number.textContent = match[1];
      const body = document.createElement("span");
      body.textContent = match[2];
      item.append(number, body);
    } else {
      item.textContent = text;
    }
    return item;
  }));
}

function narrateRuleGroup() {
  if (!window.Narrator) return;
  Narrator.speakSection(ruleGroupIndex);
}

function advanceRuleGroup() {
  if (ruleGroupIndex < ruleGroups.length - 1) {
    ruleGroupIndex++;
    renderRuleGroup();
    narrateRuleGroup();
  } else {
    startGame();
  }
}

function startGame() {
  if (window.Narrator) Narrator.stop();
  if (window.playCinematic) {
    return window.playCinematic(() => {
      window.location.href = "../game/index.html";
    });
  }
  window.location.href = "../game/index.html";
}

function beginInstructions() {
  renderRules();
  show("rules");
  narrateRuleGroup();
}

document.querySelectorAll("[data-letter-line]").forEach((line, lineIndex) => {
  let letterIndex = lineIndex * 9;
  Array.from(line.dataset.letterLine).forEach(character => {
    const letter = document.createElement("span");
    letter.className = character === " " ? "title-letter space" : "title-letter";
    letter.textContent = character === " " ? "\u00a0" : character;
    letter.style.setProperty("--letter-index", letterIndex++);
    line.appendChild(letter);
  });
});

$("intro").addEventListener("click", beginInstructions);
$("rules").addEventListener("click", advanceRuleGroup);

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.go;
    if (target === "rules") {
      renderRules();
      show(target);
      narrateRuleGroup();
      return;
    }
    if (window.Narrator) Narrator.stop();
    if (target === "game" && window.playCinematic) return window.playCinematic(() => show("game"));
    show(target);
  });
});

document.addEventListener("keydown", event => {
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "a") {
    event.preventDefault();
    window.location.href = "../admin/index.html";
    return;
  }
  if (event.key === "F11") {
    return;
  }
  if (event.key === "Escape") {
    if (document.fullscreenElement) {
      event.preventDefault();
      document.exitFullscreen();
    }
    return;
  }
  if (window.cinematic) {
    event.preventDefault();
    return;
  }
  if (event.repeat) return;
  if ($("intro").classList.contains("active")) {
    event.preventDefault();
    beginInstructions();
  } else if ($("rules").classList.contains("active") && event.key === "Enter") {
    event.preventDefault();
    advanceRuleGroup();
  }
});

$("openWheel").addEventListener("click", () => {
  $("modal").classList.add("open");
  update();
});

$("closeWheel").addEventListener("click", closeModal);
$("action").addEventListener("click", handleAction);
$("fighter0").addEventListener("click", () => pickWinner(0));
$("fighter1").addEventListener("click", () => pickWinner(1));

$("undo").addEventListener("click", () => {
  if (!state.history.length) return;
  const history = state.history;
  state = { ...JSON.parse(history.pop()), history };
  update();
});

$("reset").addEventListener("click", () => {
  if (!confirm("Restart the whole game?")) return;
  state = freshState();
  update();
});

/* Setup */
renderRules();
if (window.Narrator) {
  Narrator.attachButton($("voiceToggle"), narrateRuleGroup);
  window.addEventListener("pagehide", () => Narrator.stop());
  document.addEventListener("keydown", event => {
    if (event.key.toLowerCase() === "m" && !event.repeat && $("rules").classList.contains("active")) {
      Narrator.setEnabled(!Narrator.isEnabled(), narrateRuleGroup);
    }
  });
}

for (let i = 0; i < 40; i++) {
  const flake = document.createElement("div");
  flake.className = "flake";
  flake.textContent = "❄";
  flake.style.left = `${Math.random() * 100}%`;
  flake.style.fontSize = `${8 + Math.random() * 14}px`;
  flake.style.opacity = 0.3 + Math.random() * 0.5;
  flake.style.animationDuration = `${7 + Math.random() * 9}s`;
  flake.style.animationDelay = `${-Math.random() * 16}s`;
  $("snow").appendChild(flake);
}

const bulbs = ["#ff4d4d", "#ffd24d", "#4dff88", "#4dc3ff"];
for (let i = 0; i < 20; i++) {
  const bulb = document.createElement("i");
  bulb.style.color = bulbs[i % bulbs.length];
  bulb.style.animationDelay = `${(i % 4) * 0.4}s`;
  $("lights").appendChild(bulb);
}

update();
document.fonts.ready.then(drawWheel);

window.addEventListener("storage", event => {
  if (event.key === "may-alam-ka-ba-game-v2") window.location.reload();
});
