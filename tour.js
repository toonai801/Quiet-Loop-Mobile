// --- Guided tour -------------------------------------------------------------
// A guided walk through the REAL Quiet Loop interface. The tour dims the app
// and cuts a spotlight around one real control at a time, with a short
// plain-words caption beside it. On "tap" stops the tour only moves on when
// the user taps the lit control itself; on other stops a Next button moves
// on. Every stop has Back and End tour. The tour runs once on first open and
// can be replayed any time from Settings ("Take the tour").
//
// The tour never fights the app's modals: while any modal is open (the
// hearing-safety note before first play, the sleep-timer picker, the
// save-mix dialog) the tour hides itself, and when the modal closes it picks
// up exactly where it left off — a tap that opened a modal counts once the
// modal is gone.
//
// Accessibility: focus moves to the caption on every stop and the stop is
// announced in a live region; Esc ends the tour; Back/Next work from the
// keyboard (arrow keys too); a "Focus that button" helper puts keyboard
// focus on the lit control so Enter/Space can tap it; the lit control keeps
// its own accessible name; reduced-motion turns off the tour's transitions.

const TOUR_KEY = "quietloop-tour-v1";
const OLD_TUTORIAL_KEY = "quietloop-tutorial-v1";
let tourSeenMemory = false;
function tourSeen() {
  if (tourSeenMemory) return true;
  try { return localStorage.getItem(TOUR_KEY) === "1"; } catch { return false; }
}
function markTourSeen() {
  tourSeenMemory = true;
  try { localStorage.setItem(TOUR_KEY, "1"); } catch {}
}

let hooks = { setScreen() {}, showBoard() {}, layerCount: () => 0 };
const NAV = (name) => [
  ".sidebar [data-screen-link=\"" + name + "\"]",
  ".mobile-nav [data-screen-link=\"" + name + "\"]"
];

// mode "tap": advance only when the user activates the lit control (a tap
// that opens a modal advances once that modal closes).
// mode "modal": the lit control opens a dialog; advance when it closes.
// mode "next": advance with the Next button. mode "done": final stop.
const STOPS = [
  {
    targets: NAV("sounds"), mode: "tap",
    text: "Welcome to Quiet Loop. This tour walks the real app with you — you tap the real buttons as we go. First, open Sounds, where every sound lives."
  },
  {
    before: () => { hooks.setScreen("sounds"); hooks.showBoard("calm"); },
    targets: ["#sound-grid .sound-card:not(.active)", "#sound-grid .sound-card"], mode: "tap",
    text: "Tap a sound card to add it to your mix. It starts playing right away. The very first time, a short hearing-safety note appears before the sound — tap I understand and the sound begins."
  },
  {
    targets: NAV("mix"), mode: "tap",
    text: "Your sound is in the mix. Now open the Mixer to shape it."
  },
  {
    before: () => hooks.setScreen("mix"),
    targets: ["#stage-play"], mode: "tap",
    text: "This round button is Play and Pause for the whole mix. Tap it now — if the mix is playing it rests, and the next tap plays it again."
  },
  {
    targets: NAV("sounds"), mode: "tap",
    text: "One sound is a start. Two or three layered together is where it gets good. Open Sounds again."
  },
  {
    before: () => { hooks.setScreen("sounds"); hooks.showBoard("calm"); },
    targets: ["#sound-grid .sound-card:not(.active)", "#sound-grid .sound-card"], mode: "tap",
    text: "Tap one more sound to layer it in with the first."
  },
  {
    before: () => hooks.setScreen("mix"),
    targets: [".layer-row .layer-gain input", "#master-volume"], mode: "next",
    text: "Every layer gets its own volume slider. Slide this one and listen to the balance change. The big slider by the picture is the master volume for the whole mix."
  },
  {
    before: () => hooks.showBoard("patterns"),
    targets: ["#sound-grid .sound-card"], mode: "next",
    text: "Sounds has a second board: Beats & Patterns. Gentle tones, pulses, and slow stereo movement. Add one the same way — tap a card — whenever you like. In the Mixer you can set its tone, speed, and depth."
  },
  {
    before: () => hooks.setScreen("listen"),
    targets: ["#screen-listen [data-to=\"Words & Chanting\"]"], mode: "next",
    text: "Words & Chanting lives here on Home. It speaks short phrases in a calm voice, with pauses between them. You write the phrases and set the pace, then add the practice to your mix."
  },
  {
    before: () => hooks.setScreen("mix"),
    targets: ["#stage-timer"], mode: "modal",
    text: "This clock is the sleep timer. Tap it and pick a length, from 10 to 60 minutes. When the time runs out, your mix fades away on its own."
  },
  {
    before: () => hooks.setScreen("mix"),
    targets: ["#save-mix"], mode: "modal",
    text: "When a mix feels right, save it. Tap Save this mix and give it a name. Saved mixes live under Saved, on this device only."
  },
  {
    targets: NAV("settings"), mode: "done",
    text: "That is the whole app: Sounds, Mixer, Saved, Settings. You can replay this tour any time from Settings. Enjoy the quiet."
  }
];

let root = null, dims = {}, ring = null, caption = null, progressEl = null,
    textEl = null, hintEl = null, actionsEl = null, liveEl = null;
let active = false, index = 0, timer = null, returnFocus = null;
let actedAt = 0, sawModal = false, advancing = false;

const reducedMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function build() {
  root = document.createElement("div");
  root.id = "tour-root";
  root.hidden = true;
  root.innerHTML =
    "<div class=\"tour-dim\" data-side=\"top\"></div>" +
    "<div class=\"tour-dim\" data-side=\"bottom\"></div>" +
    "<div class=\"tour-dim\" data-side=\"left\"></div>" +
    "<div class=\"tour-dim\" data-side=\"right\"></div>" +
    "<div class=\"tour-ring\" aria-hidden=\"true\"></div>" +
    "<section class=\"tour-caption\" role=\"dialog\" aria-label=\"Guided tour\" tabindex=\"-1\">" +
      "<p class=\"tour-progress\"></p>" +
      "<p class=\"tour-text\"></p>" +
      "<p class=\"tour-hint\"></p>" +
      "<div class=\"tour-actions\"></div>" +
    "</section>" +
    "<div class=\"visually-hidden\" aria-live=\"polite\"></div>";
  document.body.append(root);
  root.querySelectorAll(".tour-dim").forEach((el) => { dims[el.dataset.side] = el; });
  ring = root.querySelector(".tour-ring");
  caption = root.querySelector(".tour-caption");
  progressEl = root.querySelector(".tour-progress");
  textEl = root.querySelector(".tour-text");
  hintEl = root.querySelector(".tour-hint");
  actionsEl = root.querySelector(".tour-actions");
  liveEl = root.querySelector("[aria-live]");
  document.addEventListener("click", onDocumentClick, true);
  document.addEventListener("keydown", onKeydown, true);
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  // Modals (safety note, timer, save) live in #overlay-root: while one is
  // open the tour steps aside; when it closes the tour resumes.
  const overlay = document.querySelector("#overlay-root");
  if (overlay) new MutationObserver(() => tick()).observe(overlay, { childList: true });
}

function modalOpen() {
  return !!document.querySelector("#overlay-root .modal-backdrop, #overlay-root .slideshow");
}

function resolveTarget(stop) {
  for (const selector of stop.targets) {
    const el = document.querySelector(selector);
    if (el && el.getClientRects().length) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return el;
    }
  }
  return document.querySelector(".screen.active h1");
}

function position() {
  if (!active || !root || root.hidden) return;
  const stop = STOPS[index], target = resolveTarget(stop);
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const pad = 6, vw = window.innerWidth, vh = window.innerHeight;
  const hole = {
    left: Math.max(0, rect.left - pad), right: Math.min(vw, rect.right + pad),
    top: Math.max(0, rect.top - pad), bottom: Math.min(vh, rect.bottom + pad)
  };
  const set = (el, left, top, width, height) => {
    el.style.left = left + "px"; el.style.top = top + "px";
    el.style.width = Math.max(0, width) + "px"; el.style.height = Math.max(0, height) + "px";
  };
  set(dims.top, 0, 0, vw, hole.top);
  set(dims.bottom, 0, hole.bottom, vw, vh - hole.bottom);
  set(dims.left, 0, hole.top, hole.left, hole.bottom - hole.top);
  set(dims.right, hole.right, hole.top, vw - hole.right, hole.bottom - hole.top);
  set(ring, hole.left, hole.top, hole.right - hole.left, hole.bottom - hole.top);
  // Caption: below the lit control when there is room, otherwise above it,
  // kept on screen and roughly centred on the control.
  const capWidth = Math.min(340, vw - 16);
  caption.style.width = capWidth + "px";
  const capHeight = caption.offsetHeight || 170;
  let top = hole.bottom + 12;
  if (top + capHeight > vh - 8) top = Math.max(8, hole.top - capHeight - 12);
  let left = Math.min(Math.max(8, (hole.left + hole.right) / 2 - capWidth / 2), vw - capWidth - 8);
  caption.style.left = left + "px";
  caption.style.top = top + "px";
}

function makeButton(label, className, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function showStop(nextIndex) {
  index = nextIndex;
  advancing = false; actedAt = 0; sawModal = false;
  const stop = STOPS[index];
  if (stop.before) stop.before();
  progressEl.textContent = "Stop " + (index + 1) + " of " + STOPS.length;
  textEl.textContent = stop.text;
  liveEl.textContent = "Stop " + (index + 1) + " of " + STOPS.length + ". " + stop.text;
  hintEl.textContent = (stop.mode === "tap" || stop.mode === "modal")
    ? "Tap the lit button to go on." : "";
  actionsEl.innerHTML = "";
  if (index > 0) actionsEl.append(makeButton("Back", "quiet-button", () => showStop(index - 1)));
  actionsEl.append(makeButton("End tour", "quiet-button", () => endTour()));
  if (stop.mode === "tap" || stop.mode === "modal") {
    actionsEl.append(makeButton("Focus that button", "quiet-button", () => {
      const target = resolveTarget(stop);
      if (target) target.focus();
    }));
  }
  if (stop.mode === "next") actionsEl.append(makeButton("Next", "primary-button", () => advance()));
  if (stop.mode === "done") actionsEl.append(makeButton("Done", "primary-button", () => endTour(true)));
  root.hidden = false;
  root.classList.remove("tour-paused");
  const target = resolveTarget(stop);
  if (target) target.scrollIntoView({ block: "center", inline: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
  requestAnimationFrame(() => { position(); caption.focus({ preventScroll: true }); });
}

function advance() {
  if (!active || advancing) return;
  advancing = true;
  if (index + 1 < STOPS.length) showStop(index + 1);
  else endTour(true);
}

// A tap on the lit control: record it; the tick loop advances once no modal
// is in the way (the safety note can sit between the tap and the advance).
function onDocumentClick(event) {
  if (!active || !root || root.hidden || modalOpen()) return;
  const stop = STOPS[index];
  if (stop.mode !== "tap" && stop.mode !== "modal") return;
  const target = resolveTarget(stop);
  if (target && (event.target === target || target.contains(event.target))) actedAt = Date.now();
}

function onKeydown(event) {
  if (!active || !root || root.hidden) return;
  if (event.key === "Escape") { event.preventDefault(); endTour(); return; }
  if (modalOpen()) return;
  const tag = (event.target && event.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  if (event.key === "ArrowRight" && (STOPS[index].mode === "next" || STOPS[index].mode === "done")) {
    event.preventDefault();
    if (STOPS[index].mode === "done") endTour(true); else advance();
  }
  if (event.key === "ArrowLeft" && index > 0) { event.preventDefault(); showStop(index - 1); }
}

function tick() {
  if (!active || !root) return;
  const open = modalOpen();
  root.classList.toggle("tour-paused", open);
  if (open) { sawModal = true; return; }
  if (actedAt) {
    // Give a modal a moment to appear (e.g. the safety note right after a
    // sound is tapped); if one is coming it pauses the advance, and the
    // advance lands when it closes. A control that opens no modal advances
    // after a short beat so the app can settle.
    const wait = STOPS[index].mode === "modal" ? 900 : 300;
    if (sawModal || Date.now() - actedAt > wait) { actedAt = 0; advance(); return; }
  }
  position();
}

function startTour() {
  if (!root) build();
  if (active) return;
  active = true;
  returnFocus = document.activeElement;
  root.classList.toggle("tour-no-motion", reducedMotion());
  showStop(0);
  timer = setInterval(tick, 200);
}

function endTour() {
  if (!active) return;
  active = false;
  markTourSeen();
  if (timer) { clearInterval(timer); timer = null; }
  if (root) { root.hidden = true; root.classList.remove("tour-paused"); }
  if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  returnFocus = null;
}

export function initTour(provided) {
  hooks = { ...hooks, ...(provided || {}) };
  if (!root) build();
  // Migrate the old reading-tutorial flag away: the tour is a different
  // thing, so the old key is removed and this key alone decides.
  try { localStorage.removeItem(OLD_TUTORIAL_KEY); } catch {}
}

export function maybeStartTour() {
  if (!tourSeen()) startTour();
}

export { startTour };
