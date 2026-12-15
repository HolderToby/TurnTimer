import { generateScramble } from "./scramble.js";
import { loadSessions, saveSessions, exportSessions, importSessions } from "./storage.js";

const $ = id => document.getElementById(id);
const sessions = loadSessions();
let mode = "standard";
let scramble = generateScramble();
let state = "idle"; // idle | holding | running
let holdStarted = 0;
let startedAt = 0;
let raf = 0;
let stageMarks = [];
let lastPaint = 0;
let toastTimer;

const format = ms => {
  if (ms == null || !Number.isFinite(ms)) return "—";
  return (ms / 1000).toFixed(2);
};
const currentSolves = () => sessions[mode];
const persist = () => saveSessions(sessions);

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2300);
}
function setScramble() {
  scramble = generateScramble();
  $("scramble").textContent = scramble;
}
function setStatus(text, kind = "") {
  $("timer-status").className = `timer-status ${kind}`;
  $("timer-status").innerHTML = `<span class="status-dot"></span><span>${text}</span>`;
}
function paintTimer(ms) {
  $("timer").textContent = format(ms);
}
function elapsed() { return performance.now() - startedAt; }
function tick(now) {
  if (state !== "running") return;
  if (now - lastPaint > 25) {
    paintTimer(elapsed());
    lastPaint = now;
  }
  raf = requestAnimationFrame(tick);
}
function startTimer() {
  state = "running";
  startedAt = performance.now();
  stageMarks = [];
  $("timer").className = "timer-display running";
  $("ready-button").textContent = mode === "stages" ? "Space = Cross split" : "Running…";
  $("ready-button").disabled = true;
  setStatus("Timing", "running");
  updateStageIndicators();
  lastPaint = 0;
  raf = requestAnimationFrame(tick);
}
function armTimer() {
  if (state !== "idle") return;
  state = "holding";
  holdStarted = performance.now();
  $("timer").className = "timer-display ready";
  setStatus("Release when ready", "armed");
  $("ready-button").textContent = "Ready… release to start";
}
function releaseHold() {
  if (state !== "holding") return;
  if (performance.now() - holdStarted >= 250) startTimer();
  else {
    state = "idle";
    $("timer").className = "timer-display";
    $("ready-button").textContent = "Hold space to start";
    setStatus("Ready");
  }
}
function finishStandard() {
  if (state !== "running" || mode !== "standard") return;
  const totalMs = elapsed();
  cancelAnimationFrame(raf);
  paintTimer(totalMs);
  sessions.standard.unshift({ id: crypto.randomUUID(), totalMs, scramble, date: new Date().toISOString() });
  persist();
  state = "idle";
  $("timer").className = "timer-display";
  $("ready-button").disabled = false;
  $("ready-button").textContent = "Hold space to start";
  setStatus("Solve recorded");
  setScramble();
  render();
}
function markStage() {
  if (state !== "running" || mode !== "stages") return;
  stageMarks.push(elapsed());
  if (stageMarks.length === 1) {
    setStatus("Cross recorded · press SPACE after F2L", "running");
    $("ready-button").textContent = "Space = F2L split";
  } else if (stageMarks.length === 2) {
    setStatus("F2L recorded · press SPACE after last layer", "running");
    $("ready-button").textContent = "Space = Last layer split";
  } else if (stageMarks.length === 3) {
    const [crossEnd, f2lEnd, totalMs] = stageMarks;
    const solve = {
      id: crypto.randomUUID(), scramble, date: new Date().toISOString(),
      crossMs: crossEnd, f2lMs: f2lEnd - crossEnd, llMs: totalMs - f2lEnd, totalMs
    };
    sessions.stages.unshift(solve);
    persist();
    cancelAnimationFrame(raf);
    paintTimer(totalMs);
    state = "idle";
    $("timer").className = "timer-display";
    $("ready-button").disabled = false;
    $("ready-button").textContent = "Hold space to start";
    setStatus("Solve recorded");
    setScramble();
    render();
  }
  updateStageIndicators();
}
function updateStageIndicators() {
  document.querySelectorAll(".stage-chip").forEach((chip, i) => {
    chip.classList.toggle("active", i === stageMarks.length && state === "running");
  });
}
function resetTimer() {
  cancelAnimationFrame(raf);
  state = "idle";
  stageMarks = [];
  paintTimer(0);
  $("timer").className = "timer-display";
  $("ready-button").disabled = false;
  $("ready-button").textContent = "Hold space to start";
  setStatus("Ready");
  updateStageIndicators();
}
function switchMode(next) {
  if (state !== "idle") resetTimer();
  mode = next;
  document.querySelectorAll(".mode-tab").forEach(tab => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $("mode-label").textContent = mode === "standard" ? "STANDARD SESSION" : "STAGE SPLIT SESSION";
  $("stage-indicators").classList.toggle("hidden", mode !== "stages");
  $("stage-averages").classList.toggle("hidden", mode !== "stages");
  $("timer-instructions").innerHTML = mode === "standard"
    ? '<kbd>Hold SPACE</kbd> for 0.25s, release to start <span>·</span> Any key stops'
    : '<kbd>Hold SPACE</kbd> for 0.25s, release to start <span>·</span> SPACE after Cross, F2L and LL';
  $("ready-button").textContent = "Hold space to start";
  setStatus("Ready");
  setScramble();
  paintTimer(0);
  render();
}
let averageWindow = "ao5";

function averageSample(solves) {
  if (averageWindow === "all") return solves;
  const count = Number(averageWindow.slice(2));
  if (solves.length < count) return [];
  const latestWindow = solves.slice(0, count);
  const sorted = [...latestWindow].sort((a, b) => a.totalMs - b.totalMs);
  const trim = count === 100 ? 5 : 1;
  return sorted.slice(trim, count - trim);
}
function average(list, key) {
  return list.length ? list.reduce((sum, s) => sum + s[key], 0) / list.length : null;
}
function percentage(part, total) {
  return total > 0 && Number.isFinite(part) ? `${(part / total * 100).toFixed(1)}%` : "—";
}
function splitValue(solve, key) {
  return `${format(solve[key])} (${percentage(solve[key], solve.totalMs)})`;
}
function render() {
  const solves = currentSolves();
  const sample = averageSample(solves);
  const totals = solves.map(s => s.totalMs);
  const label = averageWindow === "all" ? "All" : averageWindow.toUpperCase();
  $("stat-count").textContent = solves.length;
  $("stat-best").textContent = solves.length ? format(Math.min(...totals)) : "—";
  $("stat-average-label").textContent = label;
  $("stat-mean").textContent = sample.length ? format(average(sample, "totalMs")) : "—";
  $("stat-last").textContent = solves.length ? format(solves[0].totalMs) : "—";
  $("history-count").textContent = solves.length;
  $("delete-last-button").disabled = solves.length === 0;

  if (mode === "stages") {
    const cross = average(sample, "crossMs");
    const f2l = average(sample, "f2lMs");
    const ll = average(sample, "llMs");
    const total = average(sample, "totalMs");
    $("avg-cross").textContent = cross == null ? "—" : `${format(cross)} (${percentage(cross, total)})`;
    $("avg-f2l").textContent = f2l == null ? "—" : `${format(f2l)} (${percentage(f2l, total)})`;
    $("avg-ll").textContent = ll == null ? "—" : `${format(ll)} (${percentage(ll, total)})`;
    $("avg-total").textContent = format(total);
    $("history-head").innerHTML = "<tr><th>#</th><th>Total</th><th>Cross</th><th>F2L</th><th>Last layer</th><th>Scramble</th><th>Date</th></tr>";
  } else {
    $("history-head").innerHTML = "<tr><th>#</th><th>Time</th><th>Scramble</th><th>Date</th></tr>";
  }
  $("history-body").innerHTML = "";
  if (!solves.length) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = mode === "stages" ? 7 : 4;
    cell.textContent = "Your solves will appear here.";
    row.append(cell);
    $("history-body").append(row);
    return;
  }
  solves.slice(0, 100).forEach((s, i) => {
    const row = document.createElement("tr");
    const values = mode === "stages"
      ? [i + 1, format(s.totalMs), splitValue(s, "crossMs"), splitValue(s, "f2lMs"), splitValue(s, "llMs"), s.scramble, new Date(s.date).toLocaleDateString()]
      : [i + 1, format(s.totalMs), s.scramble, new Date(s.date).toLocaleDateString()];
    values.forEach((value, j) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      if ((mode === "stages" && j >= 1 && j <= 4) || (mode === "standard" && j === 1)) cell.className = "time-cell";
      if ((mode === "stages" && j === 5) || (mode === "standard" && j === 2)) cell.className = "scramble-cell";
      row.append(cell);
    });
    $("history-body").append(row);
  });
}

document.addEventListener("keydown", event => {
  if (event.code === "Space") {
    event.preventDefault();
    if (event.repeat) return;
    if (state === "running") {
      if (mode === "stages") markStage();
      else finishStandard();
    } else if (state === "idle") armTimer();
    return;
  }
  if (state === "running" && mode === "standard") finishStandard();
});
document.addEventListener("keyup", event => {
  if (event.code === "Space") {
    event.preventDefault();
    releaseHold();
  } else if (state === "running" && mode === "standard") {
    finishStandard();
  }
});
window.addEventListener("blur", () => {
  if (state === "holding") resetTimer();
  else if (state === "running" && mode === "standard") finishStandard();
});
document.querySelectorAll(".mode-tab").forEach(tab => tab.addEventListener("click", () => switchMode(tab.dataset.mode)));
$("new-scramble").addEventListener("click", () => {
  if (state !== "idle") resetTimer();
  setScramble();
});
$("ready-button").addEventListener("click", () => {
  if (state === "idle") { armTimer(); setTimeout(releaseHold, 260); }
});
$("reset-button").addEventListener("click", resetTimer);
$("export-button").addEventListener("click", () => { exportSessions(sessions); toast("Backup exported."); });
$("delete-last-button").addEventListener("click", () => {
  if (!currentSolves().length) return;
  if (!confirm("Delete the most recent solve from this session? This cannot be undone.")) return;
  currentSolves().shift();
  persist();
  render();
  toast("Last solve deleted.");
});
$("clear-button").addEventListener("click", () => {
  if (!currentSolves().length) return;
  if (!confirm(`Clear all ${mode === "standard" ? "3×3 timer" : "stage split"} solves? This cannot be undone unless you exported a backup.`)) return;
  sessions[mode] = [];
  persist(); render(); toast("Session cleared.");
});
$("import-button").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const incoming = await importSessions(file);
    if (!confirm("Replace both local sessions with the data in this backup?")) return;
    sessions.standard = incoming.standard;
    sessions.stages = incoming.stages;
    persist(); render(); toast("Backup imported.");
  } catch (error) { alert(error.message || "Could not import that file."); }
  finally { event.target.value = ""; }
});

$("scramble").textContent = scramble;
$("average-window").addEventListener("change", event => {
  averageWindow = event.target.value;
  render();
});
render();
