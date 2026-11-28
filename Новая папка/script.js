const app = document.querySelector("#app");
const screens = document.querySelectorAll(".screen");
const navigationButtons = document.querySelectorAll(".navigation button");
const alarmsElement = document.querySelector("#alarms");
const selectedDays = new Set();
const storageKey = "clock-app-alarms";

const defaultAlarms = [
  { hour: 5, minute: 0, days: ["ср"], enabled: true },
  { hour: 6, minute: 0, days: ["пн"], enabled: true }
];

let alarms;
try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  alarms = Array.isArray(stored) ? stored : defaultAlarms;
} catch (error) {
  alarms = defaultAlarms;
}

function saveAlarms() {
  localStorage.setItem(storageKey, JSON.stringify(alarms));
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function renderAlarms() {
  if (!alarms.length) {
    alarmsElement.innerHTML = '<div class="empty">Будильников пока нет</div>';
    return;
  }
  alarmsElement.innerHTML = alarms.map((alarm, index) => `
    <article class="alarm ${alarm.enabled ? "" : "off"}">
      <div><div class="alarm-time">${pad(alarm.hour)}:${pad(alarm.minute)}</div><div class="alarm-days">${alarm.days.join(", ")}</div></div>
      <button class="switch ${alarm.enabled ? "on" : ""}" data-index="${index}" type="button" aria-label="Переключить будильник"></button>
    </article>`).join("");
  alarmsElement.querySelectorAll(".switch").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.index);
      alarms[index].enabled = !alarms[index].enabled;
      saveAlarms();
      renderAlarms();
    });
  });
}

function showScreen(id, isAdding = false) {
  screens.forEach((screen) => screen.classList.toggle("active", screen.id === id));
  navigationButtons.forEach((button) => button.classList.toggle("active", button.dataset.screen === id));
  app.classList.toggle("adding", isAdding);
}

navigationButtons.forEach((button) => button.addEventListener("click", () => showScreen(button.dataset.screen)));
document.querySelector("#addButton").addEventListener("click", () => {
  document.querySelector("#hourInput").value = "00";
  document.querySelector("#minuteInput").value = "00";
  selectedDays.clear();
  document.querySelectorAll("#weekdays button").forEach((button) => button.classList.remove("selected"));
  showScreen("addScreen", true);
});
document.querySelector("#cancelAdd").addEventListener("click", () => showScreen("alarmsScreen"));
document.querySelector("#saveAdd").addEventListener("click", () => {
  const hour = Math.max(0, Math.min(23, Number(document.querySelector("#hourInput").value) || 0));
  const minute = Math.max(0, Math.min(59, Number(document.querySelector("#minuteInput").value) || 0));
  alarms.push({ hour, minute, days: selectedDays.size ? [...selectedDays] : ["каждый день"], enabled: true });
  saveAlarms();
  renderAlarms();
  showScreen("alarmsScreen");
});
document.querySelector("#alarmForm").addEventListener("submit", (event) => event.preventDefault());
document.querySelectorAll("#weekdays button").forEach((button) => button.addEventListener("click", () => {
  const day = button.dataset.day;
  if (selectedDays.has(day)) selectedDays.delete(day);
  else selectedDays.add(day);
  button.classList.toggle("selected");
}));

function updateClock() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  document.querySelector("#clockTime").textContent = `${values.hour}:${values.minute}:${values.second}`;
  const seconds = Number(values.hour) * 3600 + Number(values.minute) * 60 + Number(values.second);
  document.querySelector(".hour-hand").style.transform = `rotate(${seconds / 120}deg)`;
  document.querySelector(".minute-hand").style.transform = `rotate(${seconds / 10}deg)`;
  document.querySelector(".second-hand").style.transform = `rotate(${seconds * 6}deg)`;
}

let stopwatchRunning = false;
let stopwatchElapsed = 0;
let stopwatchStartedAt = 0;
function getStopwatchValue() {
  return stopwatchElapsed + (stopwatchRunning ? Date.now() - stopwatchStartedAt : 0);
}
function renderStopwatch() {
  const value = getStopwatchValue();
  document.querySelector("#stopwatchTime").textContent = `${pad(Math.floor(value / 60000))}:${pad(Math.floor(value / 1000) % 60)}.${pad(Math.floor(value / 10) % 100)}`;
}
function startStopwatch() {
  if (!stopwatchRunning) {
    stopwatchStartedAt = Date.now();
    stopwatchRunning = true;
    document.querySelector("#startButton").textContent = "Ⅱ";
  }
}
document.querySelector("#startButton").addEventListener("click", () => {
  if (stopwatchRunning) {
    stopwatchElapsed += Date.now() - stopwatchStartedAt;
    stopwatchRunning = false;
    document.querySelector("#startButton").textContent = "▶";
  } else startStopwatch();
  renderStopwatch();
});
document.querySelector("#resetButton").addEventListener("click", () => {
  stopwatchRunning = false;
  stopwatchElapsed = 0;
  stopwatchStartedAt = 0;
  document.querySelector("#startButton").textContent = "▶";
  renderStopwatch();
});

let timerRunning = false;
let timerRemaining = 20 * 60 * 1000;
let timerStartedAt = 0;
let timerAudioContext;

function getTimerValue() {
  return Math.max(0, timerRemaining - (timerRunning ? Date.now() - timerStartedAt : 0));
}

function formatTimer(value) {
  const totalSeconds = Math.ceil(value / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  return `${pad(hours)}ч&nbsp;&nbsp;${pad(minutes)}м&nbsp;&nbsp;${pad(seconds)}с`;
}

function renderTimer() {
  document.querySelector("#timerTime").innerHTML = formatTimer(getTimerValue());
}

function playTimerSound() {
  timerAudioContext = timerAudioContext || new (window.AudioContext || window.webkitAudioContext)();
  const now = timerAudioContext.currentTime;
  [0, 0.22, 0.44, 0.66].forEach((offset) => {
    const oscillator = timerAudioContext.createOscillator();
    const gain = timerAudioContext.createGain();
    oscillator.frequency.value = offset % 0.44 === 0 ? 880 : 660;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
    oscillator.connect(gain).connect(timerAudioContext.destination);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + 0.2);
  });
}

function setTimerFromInputs() {
  const hours = Math.max(0, Math.min(99, Number(document.querySelector("#timerHours").value) || 0));
  const minutes = Math.max(0, Math.min(59, Number(document.querySelector("#timerMinutes").value) || 0));
  const seconds = Math.max(0, Math.min(59, Number(document.querySelector("#timerSeconds").value) || 0));
  timerRemaining = (hours * 3600 + minutes * 60 + seconds) * 1000;
  timerRunning = false;
  document.querySelector("#timerStartButton").textContent = "▶";
  renderTimer();
}

document.querySelector("#timerForm").addEventListener("submit", (event) => {
  event.preventDefault();
  setTimerFromInputs();
});
document.querySelectorAll(".timer-presets button").forEach((button) => button.addEventListener("click", () => {
  document.querySelector("#timerHours").value = "0";
  document.querySelector("#timerMinutes").value = button.dataset.minutes;
  document.querySelector("#timerSeconds").value = "0";
  setTimerFromInputs();
}));
document.querySelector("#timerStartButton").addEventListener("click", () => {
  if (timerRunning) {
    timerRemaining = getTimerValue();
    timerRunning = false;
    document.querySelector("#timerStartButton").textContent = "▶";
  } else if (timerRemaining > 0) {
    timerStartedAt = Date.now();
    timerRunning = true;
    document.querySelector("#timerStartButton").textContent = "Ⅱ";
  }
  renderTimer();
});

renderAlarms();
updateClock();
renderStopwatch();
renderTimer();
setInterval(updateClock, 1000);
setInterval(renderStopwatch, 20);
setInterval(() => {
  if (timerRunning && getTimerValue() === 0) {
    timerRemaining = 0;
    timerRunning = false;
    document.querySelector("#timerStartButton").textContent = "▶";
    playTimerSound();
  }
  renderTimer();
}, 200);
