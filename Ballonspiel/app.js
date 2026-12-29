const balloonColors = [
  { name: "Rot", hex: "#d62828" },
  { name: "Blau", hex: "#1269b0" },
  { name: "Gelb", hex: "#ffd166" },
  { name: "Grün", hex: "#2a9d8f" }
];

const extraBalloonColors = [
  { name: "Türkis", hex: "#00b4b4" },
  { name: "Lila", hex: "#8338ec" },
  { name: "Orange", hex: "#f77f00" },
  { name: "Rosa", hex: "#e85c9b" },
  { name: "Braun", hex: "#8d5524" }
];

const shadeBalloonColors = [
  { name: "Hellgrün", hex: "#95d5b2" },
  { name: "Dunkelgrün", hex: "#1b5e20" },
  { name: "Hellrot", hex: "#ff7b7b" },
  { name: "Dunkelrot", hex: "#8b1e2d" },
  { name: "Sonnengelb", hex: "#ffc82e" },
  { name: "Hellblau", hex: "#8ecae6" },
  { name: "Dunkelblau", hex: "#123c86" },
  { name: "Helllila", hex: "#cdb4db" }
];

const targetScore = 10;

const state = {
  score: 0,
  speed: 1,
  colorMode: "basic",
  colorBag: [],
  voices: [],
  speechUnlocked: false,
  pendingSpeech: null,
  intervalId: null,
  balloonId: 0,
  round: 0,
  finished: false,
  speechToken: 0
};

const panel = document.querySelector("#activity-panel");
const taskText = document.querySelector("#task-text");
const feedback = document.querySelector("#feedback");
const score = document.querySelector("#score");
const repeatButton = document.querySelector("#repeat");
const restartButton = document.querySelector("#restart");
const voiceTestButton = document.querySelector("#voice-test");
const autoSpeak = document.querySelector("#auto-speak");
document.querySelector(".intro").textContent = "Fange bunte Ballone. Wähle Grundfarben oder entdecke weitere Farben.";

function setFeedback(text, kind = "") {
  feedback.textContent = text;
  feedback.className = `feedback ${kind}`.trim();
}

function setScore(value) {
  state.score = value;
  score.textContent = value;
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function colorModeLabel() {
  return { basic: "Grundfarben", extended: "Mehr Farben", shades: "Farbtöne" }[state.colorMode];
}

function colorInstructions() {
  if (state.colorMode === "basic") return "Fange Ballone in Rot, Blau, Gelb und Grün.";
  if (state.colorMode === "shades") return "Fange Ballone in hellen und dunklen Farbtönen, zum Beispiel Hellgrün, Dunkelrot und Sonnengelb.";
  return "Fange bunte Ballone. Entdecke auch Türkis, Lila, Orange, Rosa und Braun.";
}

function nextBalloonColor() {
  if (!state.colorBag.length) {
    const palette = state.colorMode === "basic" ? balloonColors
      : state.colorMode === "shades" ? shadeBalloonColors
      : [...balloonColors, ...extraBalloonColors];
    state.colorBag = [...palette];
    for (let i = state.colorBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.colorBag[i], state.colorBag[j]] = [state.colorBag[j], state.colorBag[i]];
    }
  }
  return state.colorBag.pop();
}

function colorModeButtons() {
  return `<div class="color-mode-buttons" role="group" aria-label="Farbauswahl">
    <button type="button" data-color-mode="basic" aria-pressed="${state.colorMode === "basic"}">Grundfarben</button>
    <button type="button" data-color-mode="extended" aria-pressed="${state.colorMode === "extended"}">Mehr Farben</button>
    <button type="button" data-color-mode="shades" aria-pressed="${state.colorMode === "shades"}">Farbtöne</button>
  </div>`;
}

function updateColorMode(mode) {
  if (mode === state.colorMode) return;
  state.colorMode = mode;
  state.colorBag = [];
  document.querySelectorAll("[data-color-mode]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.colorMode === mode));
  });
  taskText.textContent = colorInstructions();
  const heading = panel.querySelector("#balloon-heading");
  if (heading) heading.textContent = `Fange die Ballone: ${colorModeLabel()}`;
  if (document.body.classList.contains("playing") && !state.finished) {
    panel.querySelectorAll(".balloon").forEach((balloon) => balloon.remove());
    spawnBalloon();
  }
  setFeedback(`Ausgewählt: ${colorModeLabel()}.`, "good");
  if (autoSpeak.checked) speak(colorInstructions());
}

const colorModeStyle = document.createElement("style");
colorModeStyle.textContent = `
  .color-mode-buttons { display: flex; flex-wrap: wrap; gap: 6px; }
  .color-mode-buttons button { min-height: 48px; padding: 8px 14px; border: 2px solid #1269b0; border-radius: 8px; background: #fff; color: #0b4f88; font: inherit; font-weight: 800; cursor: pointer; }
  .color-mode-buttons button[aria-pressed="true"] { background: #1269b0; color: #fff; }
  .balloon.shade-balloon span { max-width: 90%; padding: 2px 3px; border-radius: 4px; background: rgba(0, 0, 0, 0.7); font-size: 0.75rem; overflow-wrap: anywhere; }
  .color-mode-buttons button:focus-visible { outline: 3px solid #111827; outline-offset: 3px; }
`;
document.head.append(colorModeStyle);
const colorModeControl = document.createElement("div");
colorModeControl.innerHTML = colorModeButtons();
repeatButton.before(colorModeControl);
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-color-mode]");
  if (button) {
    unlockSpeech();
    updateColorMode(button.dataset.colorMode);
  }
});

function pickGermanVoice() {
  return state.voices.find((voice) => voice.lang?.toLowerCase() === "de-de")
    || state.voices.find((voice) => voice.lang?.toLowerCase().startsWith("de"))
    || null;
}

function loadVoices() {
  if ("speechSynthesis" in window) {
    state.voices = window.speechSynthesis.getVoices();
  }
}

function unlockSpeech() {
  if (!("speechSynthesis" in window)) return;
  state.speechUnlocked = true;
  loadVoices();
  if (state.pendingSpeech) {
    const pending = state.pendingSpeech;
    state.pendingSpeech = null;
    speak(pending.text, true, pending.options);
  }
}

function speak(text, bypassLock = false, options = {}) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    speechError();
    return;
  }
  if (!text) return;
  if (!state.speechUnlocked && !bypassLock) {
    state.pendingSpeech = { text, options };
    return;
  }

  // Invalidate callbacks before cancellation: an old utterance must never
  // restart and interrupt the new one.
  const token = ++state.speechToken;
  window.speechSynthesis.cancel();
  loadVoices();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.rate = 0.92;
  utterance.volume = 1;
  const voice = pickGermanVoice();
  if (voice) utterance.voice = voice;
  state.currentUtterance = utterance;
  utterance.onend = () => {
    if (token !== state.speechToken) return;
    state.currentUtterance = null;
    if (typeof options.onend === "function") options.onend();
  };
  utterance.onerror = (event) => {
    if (token !== state.speechToken) return;
    state.currentUtterance = null;
    if (!["interrupted", "canceled"].includes(event.error)) speechError();
    if (typeof options.onend === "function") options.onend();
  };
  window.speechSynthesis.resume();
  window.speechSynthesis.speak(utterance);
}

function speechError() {
  const message = "Sprachausgabe nicht verfügbar. Bitte Lautstärke und Browsereinstellungen prüfen.";
  setFeedback(message, "try");
  const gameMessage = document.querySelector("#balloon-color-text");
  if (gameMessage) gameMessage.textContent = message;
}

function playMouseBeep() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }
  const context = new AudioContextClass();
  [0, 0.12, 0.24].forEach((offset, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 1180 + index * 120;
    gain.gain.value = 0.0001;
    oscillator.connect(gain);
    gain.connect(context.destination);
    const start = context.currentTime + offset;
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
    oscillator.start(start);
    oscillator.stop(start + 0.14);
  });
}

function clearRound() {
  if (state.intervalId) {
    window.clearInterval(state.intervalId);
    state.intervalId = null;
  }
  panel.querySelectorAll(".balloon, .firework-burst, .balloon-pop-effect, .balloon-fragment, .mouse-finale").forEach((node) => node.remove());
  state.finished = false;
}

function updateCaughtText(text) {
  const label = document.querySelector("#balloon-color-text");
  if (!label) {
    return;
  }
  label.textContent = text;
  label.classList.remove("burst");
  void label.offsetWidth;
  label.classList.add("burst");
}

function createFireworkBurst(left, top, color) {
  const burst = document.createElement("div");
  burst.className = "firework-burst";
  burst.style.left = `${left}px`;
  burst.style.top = `${top}px`;
  burst.style.setProperty("--burst-color", color.hex);

  for (let index = 0; index < 14; index += 1) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.style.setProperty("--spark-angle", `${(360 / 14) * index}deg`);
    spark.style.setProperty("--spark-distance", `${56 + (index % 4) * 10}px`);
    burst.append(spark);
  }

  panel.querySelector("#balloon-board").append(burst);
  window.setTimeout(() => burst.remove(), 700);
}

function createBalloonFragments(left, top, color, width, height) {
  const board = document.querySelector("#balloon-board");
  if (!board) {
    return;
  }

  const effect = document.createElement("div");
  effect.className = "balloon-pop-effect";
  effect.style.left = `${left}px`;
  effect.style.top = `${top}px`;
  effect.style.setProperty("--fragment-color", color.hex);

  const ring = document.createElement("span");
  ring.className = "balloon-pop-ring";
  effect.append(ring);

  const fragmentShapes = [
    "polygon(0 10%, 100% 0, 86% 100%, 18% 84%)",
    "polygon(10% 0, 100% 24%, 78% 100%, 0 74%)",
    "polygon(0 0, 82% 6%, 100% 76%, 26% 100%)",
    "polygon(24% 0, 100% 18%, 82% 94%, 0 100%, 8% 32%)",
    "polygon(8% 12%, 72% 0, 100% 44%, 58% 100%, 0 82%)"
  ];

  for (let index = 0; index < 24; index += 1) {
    const angle = ((Math.PI * 2) / 24) * index + (Math.random() - 0.5) * 0.38;
    const distance = 95 + Math.random() * 155;
    const fragment = document.createElement("span");
    const fragmentWidth = 20 + Math.random() * 30;
    const fragmentHeight = 24 + Math.random() * 38;
    const startX = (Math.random() - 0.5) * width * 0.42;
    const startY = (Math.random() - 0.5) * height * 0.42;
    const driftX = Math.cos(angle) * distance;
    const driftY = Math.sin(angle) * distance + 42 + Math.random() * 36;

    fragment.className = "balloon-fragment";
    fragment.style.left = `${startX}px`;
    fragment.style.top = `${startY}px`;
    fragment.style.width = `${fragmentWidth}px`;
    fragment.style.height = `${fragmentHeight}px`;
    fragment.style.setProperty("--fragment-x", `${driftX}px`);
    fragment.style.setProperty("--fragment-y", `${driftY}px`);
    fragment.style.setProperty("--fragment-rotate", `${(Math.random() > 0.5 ? 1 : -1) * (260 + Math.random() * 520)}deg`);
    fragment.style.setProperty("--fragment-delay", `${Math.random() * 90}ms`);
    fragment.style.clipPath = fragmentShapes[index % fragmentShapes.length];
    effect.append(fragment);
  }

  board.append(effect);
  window.setTimeout(() => effect.remove(), 1500);
}

function finishRound() {
  if (state.finished) {
    return;
  }
  state.finished = true;
  if (state.intervalId) {
    window.clearInterval(state.intervalId);
    state.intervalId = null;
  }

  panel.querySelectorAll(".balloon").forEach((balloon) => {
    balloon.classList.add("is-fading");
    window.setTimeout(() => balloon.remove(), 260);
  });

  const board = document.querySelector("#balloon-board");
  const finale = document.createElement("div");
  finale.className = "mouse-finale";
  finale.innerHTML = `
    <div class="mouse-figure" aria-hidden="true">
      <span class="mouse-ear left"></span>
      <span class="mouse-ear right"></span>
      <span class="mouse-body"></span>
      <span class="mouse-eye"></span>
      <span class="mouse-nose"></span>
      <span class="mouse-tail"></span>
    </div>
    <p>Pieps!</p>
    <small>10 Punkte geschafft.</small>
  `;
  board.append(finale);
  taskText.textContent = "10 Punkte geschafft. Die Maus ist da.";
  setFeedback("Super. Du hast 10 Punkte erreicht. Die Maus macht pieps.", "good");
  updateCaughtText("Geschafft!");
  if (!autoSpeak.checked) {
    playMouseBeep();
    return;
  }
  speak("Super. Zehn Punkte geschafft. Pieps.", false, {
    onend: () => {
      playMouseBeep();
    }
  });
}

function addPoint() {
  setScore(state.score + 1);
  const progress = document.querySelector("#balloon-progress");
  if (progress) {
    progress.textContent = `${state.score} / ${targetScore} Punkte`;
  }
  if (state.score >= targetScore) {
    finishRound();
  }
}

function applyBalloonSpeed(balloon) {
  const animations = typeof balloon.getAnimations === "function" ? balloon.getAnimations() : [];
  const rise = animations.find((animation) => animation.animationName === "balloon-rise");
  if (rise) {
    if (typeof rise.updatePlaybackRate === "function") rise.updatePlaybackRate(state.speed);
    else rise.playbackRate = state.speed;
  } else {
    balloon.style.setProperty("--balloon-duration", `${Number(balloon.dataset.duration) / state.speed}s`);
  }
}

function spawnBalloon() {
  if (state.finished) {
    return;
  }
  const board = document.querySelector("#balloon-board");
  const color = nextBalloonColor();
  const balloon = document.createElement("button");
  const size = 84 + Math.round(Math.random() * 24);
  const boardWidth = board.clientWidth || 720;
  const left = Math.max(12, Math.round(Math.random() * Math.max(24, boardWidth - size - 24)));
  const duration = 4.8 + Math.random() * 2.8;

  balloon.type = "button";
  balloon.className = state.colorMode === "shades" ? "balloon shade-balloon" : "balloon";
  balloon.dataset.id = `${state.round}-${++state.balloonId}`;
  balloon.dataset.duration = duration;
  balloon.setAttribute("aria-label", color.name);
  balloon.style.left = `${left}px`;
  balloon.style.width = `${size}px`;
  balloon.style.height = `${Math.round(size * 1.15)}px`;
  balloon.style.setProperty("--balloon-color", color.hex);
  balloon.style.setProperty("--balloon-duration", `${duration}s`);
  balloon.innerHTML = `<span>${color.name}</span><i aria-hidden="true"></i>`;

  balloon.addEventListener("click", () => {
    if (balloon.classList.contains("is-popped") || state.finished) {
      return;
    }
    const balloonRect = balloon.getBoundingClientRect();
    const boardRect = board.getBoundingClientRect();
    const burstLeft = balloonRect.left - boardRect.left + balloonRect.width / 2;
    const burstTop = balloonRect.top - boardRect.top + balloonRect.height / 2;
    createFireworkBurst(burstLeft, burstTop, color);
    createBalloonFragments(burstLeft, burstTop, color, balloonRect.width, balloonRect.height);
    balloon.classList.add("is-popped");
    updateCaughtText(color.name);
    addPoint();
    if (!state.finished) {
      setFeedback(`Treffer. Das ist ${color.name}.`, "good");
      if (autoSpeak.checked) speak(color.name);
    }
    window.setTimeout(() => balloon.remove(), 360);
  });

  balloon.addEventListener("animationend", () => {
    balloon.remove();
  });

  board.append(balloon);
  applyBalloonSpeed(balloon);
}

function startRound() {
  clearRound();
  state.colorBag = [];
  document.body.classList.add("playing");
  state.round += 1;
  setScore(0);
  taskText.textContent = colorInstructions();
  setFeedback("Tippe die aufsteigenden Ballone an.", "good");
  panel.innerHTML = `
    <section class="balloon-shell">
      <div class="balloon-info">
        <div>
          <p class="status-label">Ballonspiel</p>
          <h2 id="balloon-heading">Fange die Ballone: ${colorModeLabel()}</h2>
          <p class="small-note">Tippe einen Ballon an. Er platzt mit Feuerwerk, Ballonteile fliegen weg, die Farbe wird gesagt und du sammelst Punkte bis 10.</p>
        </div>
        <div class="balloon-status">
          <strong id="balloon-progress">0 / ${targetScore} Punkte</strong>
          <span id="balloon-color-text">Los geht's!</span>
        </div>
      </div>
      <style>
        .speed-control { display: grid; grid-template-columns: auto minmax(100px, 180px) auto; align-items: center; gap: 8px; padding: 6px 12px; background: #fff; border: 1px solid var(--line); border-radius: 8px; font-weight: 800; }
        .speed-control input { width: 100%; accent-color: var(--accent); cursor: pointer; }
        .speed-control output { min-width: 3.5em; text-align: right; }
        @media (max-width: 480px) { .speed-control { width: 100%; grid-template-columns: auto minmax(80px, 1fr) auto; } }
      </style>
      <div class="game-controls">
        ${colorModeButtons()}
        <button class="primary-button" id="play-again" type="button"><svg class="button-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M26 16a10 10 0 1 1-3-7M26 4v7h-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Neu starten</span></button>
        <label class="speed-control" for="balloon-speed"><span>Geschwindigkeit</span><input id="balloon-speed" type="range" min="50" max="200" step="10" value="${Math.round(state.speed * 100)}" aria-valuetext="${Math.round(state.speed * 100)} Prozent"><output id="speed-value" for="balloon-speed">${Math.round(state.speed * 100)} %</output></label>
        <button class="secondary-button" id="leave-game" type="button"><svg class="button-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 15 16 5l12 10M8 13v13h16V13M13 26v-8h6v8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Zurück zur Übersicht</span></button>
      </div>
      <div class="balloon-board" id="balloon-board" aria-label="Ballonspielbereich"></div>
    </section>
  `;
  const speedSlider = panel.querySelector("#balloon-speed");
  speedSlider.addEventListener("input", () => {
    state.speed = Number(speedSlider.value) / 100;
    panel.querySelector("#speed-value").textContent = `${speedSlider.value} %`;
    speedSlider.setAttribute("aria-valuetext", `${speedSlider.value} Prozent`);
    panel.querySelectorAll(".balloon:not(.is-popped)").forEach(applyBalloonSpeed);
  });
  panel.querySelector("#play-again").addEventListener("click", startRound);
  panel.querySelector("#leave-game").addEventListener("click", leaveGame);
  panel.querySelector("#leave-game").focus();
  spawnBalloon();
  state.intervalId = window.setInterval(spawnBalloon, 950);
  if (autoSpeak.checked) {
    speak(`${colorInstructions()} Sammle bis zehn Punkte.`);
  }
}

function leaveGame() {
  clearRound();
  document.body.classList.remove("playing");
  state.pendingSpeech = null;
  state.speechToken += 1;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  panel.innerHTML = '<p class="small-note">Drücke auf „Spiel starten“, um loszulegen.</p>';
  setFeedback("Bereit.");
  restartButton.focus();
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("playing")) {
    leaveGame();
  }
});

repeatButton.addEventListener("click", () => {
  unlockSpeech();
  speak(colorInstructions());
});

restartButton.addEventListener("click", () => {
  unlockSpeech();
  startRound();
});

voiceTestButton.addEventListener("click", () => {
  unlockSpeech();
  speak("Hallo. Wir spielen jetzt das Ballonspiel mit bunten Farben.");
});

if ("speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
  window.addEventListener("pageshow", loadVoices);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      loadVoices();
      window.speechSynthesis.resume();
    }
  });
  window.addEventListener("pointerdown", unlockSpeech, { once: true });
  window.addEventListener("click", unlockSpeech, { once: true });
  window.addEventListener("keydown", unlockSpeech, { once: true });
  window.addEventListener("touchstart", unlockSpeech, { once: true });
}
