// Chakra Map for Quiet Loop.
// Tap a glowing spot: hear that chakra's tone, read its saying.
// One tap fires once. A revisit encouragement returns later, at the
// time the user picked, to bring them back to the present.
(function () {
  "use strict";

  var CHAKRAS = [
    { id: "crown",  name: "Crown",        freq: 963, color: "#8b5cf6", saying: "I am connected. I trust the flow of life and the universe." },
    { id: "eye",    name: "Third Eye",    freq: 852, color: "#4b5cc4", saying: "I see clearly. I trust my intuition." },
    { id: "throat", name: "Throat",       freq: 741, color: "#2f7bff", saying: "I speak my truth. I am heard." },
    { id: "heart",  name: "Heart",        freq: 639, color: "#3ddc84", saying: "I give and receive love. I am enough." },
    { id: "solar",  name: "Solar Plexus", freq: 528, color: "#f2c14a", saying: "I am strong. I choose my path." },
    { id: "sacral", name: "Sacral",       freq: 417, color: "#ff8c42", saying: "I embrace pleasure. I create and flow." },
    { id: "root",   name: "Root",         freq: 396, color: "#e5484d", saying: "I am safe. I am grounded." }
  ];

  var MOUTH = [
    "Mouth shut, Scott. Not everybody deserves your words.",
    "Your silence is worth more than their noise.",
    "Keep it zipped. Save your words for people who have earned them.",
    "Let them wonder. You do not owe anybody an explanation.",
    "Quiet Scott is powerful Scott.",
    "Your words are gold. Do not hand them out for free.",
    "Breathe first. Speak only if it serves you.",
    "Not every fool deserves an answer.",
    "Stay quiet, stay strong. They cannot steal what you do not say.",
    "Your tongue is yours. Guard it.",
    "Smile, nod, keep walking. That is enough.",
    "Save your breath for the people who matter.",
    "Silence cannot be quoted against you.",
    "You do not have to attend every argument you are invited to.",
    "Keep your words close today. They are precious.",
    "Quiet is a shield. Wear it.",
    "Let your work talk. You stay silent.",
    "Zip it with love, Scott. Your peace comes first."
  ];

  // Spot positions per character, in percent of the picture.
  // Order follows CHAKRAS: crown, eye, throat, heart, solar, sacral, root.
  var CHARS = {
    gnome:   { name: "The Wizard Gnome", file: "assets/chakra/gnome.jpg",
               spots: [[50.3,15.3],[50.3,26.3],[50.3,42.2],[50.3,52.7],[50.3,63.1],[50.3,75.1],[50.3,85.5]] },
    troll:   { name: "The Troll", file: "assets/chakra/troll.jpg",
               spots: [[50.1,9.0],[50.1,19.8],[50.1,37.7],[50.1,45.2],[50.1,53.8],[50.1,61.6],[50.1,79.5]] },
    fairy:   { name: "The Fairy", file: "assets/chakra/fairy.jpg",
               spots: [[50.0,6.3],[50.0,14.1],[50.0,24.2],[50.0,32.9],[50.0,40.5],[50.0,49.0],[50.0,88.2]] },
    unicorn: { name: "The Unicorn", file: "assets/chakra/unicorn.jpg",
               spots: [[50.4,11.6],[50.4,21.2],[50.4,40.4],[50.4,50.4],[50.4,60.6],[50.4,71.6],[50.4,83.6]] },
    dragon:  { name: "The Dragon", file: "assets/chakra/dragon.jpg",
               spots: [[49.8,12.9],[49.8,21.8],[49.8,41.9],[49.8,52.7],[49.8,63.2],[49.8,73.4],[49.8,83.1]] },
    ogre:    { name: "The Ogre", file: "assets/chakra/ogre.jpg",
               spots: [[50.0,6.3],[50.0,14.8],[50.0,33.8],[50.0,43.5],[50.0,54.2],[50.0,66.5],[50.0,89.4]] }
  };

  var K_CHAR = "ql-chakra-character";
  var K_MINS = "ql-chakra-revisit-mins";
  var K_WORDS = "ql-chakra-words";
  var K_PENDING = "ql-chakra-revisit-pending";

  function get(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var audioCtx = null;
  var liveNodes = [];
  function stopTone() {
    liveNodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
    liveNodes = [];
  }
  function playTone(freq, soft) {
    stopTone();
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var t = audioCtx.currentTime;
      var peak = soft ? 0.10 : 0.22;
      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.5);
      gain.gain.setValueAtTime(peak, t + 2.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      var osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      var osc2 = audioCtx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, t);
      var gain2 = audioCtx.createGain();
      gain2.gain.value = 0.18;
      osc.connect(gain); osc2.connect(gain2); gain2.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t); osc2.start(t);
      osc.stop(t + 4.6); osc2.stop(t + 4.6);
      liveNodes = [osc, osc2];
    } catch (e) {}
  }

  function $(id) { return document.getElementById(id); }

  var charRow = $("chakra-char-row");
  var img = $("chakra-img");
  var spotsBox = $("chakra-spots");
  var panelName = $("chakra-panel-name");
  var panelSaying = $("chakra-panel-saying");
  var panelPersonal = $("chakra-panel-personal");
  var panelMouth = $("chakra-panel-mouth");
  var banner = $("chakra-revisit-banner");
  var bannerSaying = $("chakra-revisit-saying");
  var revisitStatus = $("chakra-revisit-status");
  var wordSelect = $("chakra-word-select");
  var wordText = $("chakra-word-text");
  var wordStatus = $("chakra-word-status");
  if (!charRow || !img || !spotsBox) return;

  var currentChar = get(K_CHAR, "gnome");
  if (!CHARS[currentChar]) currentChar = "gnome";

  function renderPicker() {
    charRow.innerHTML = "";
    Object.keys(CHARS).forEach(function (key) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "theme-pick";
      b.textContent = CHARS[key].name;
      b.setAttribute("aria-pressed", String(key === currentChar));
      b.addEventListener("click", function () {
        currentChar = key;
        set(K_CHAR, key);
        renderPicker();
        renderMap();
      });
      charRow.appendChild(b);
    });
  }

  function renderMap() {
    var c = CHARS[currentChar];
    img.src = c.file;
    img.alt = c.name + " with seven glowing chakra spots";
    spotsBox.innerHTML = "";
    CHAKRAS.forEach(function (chakra, i) {
      var pos = c.spots[i];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chakra-spot";
      b.style.left = pos[0] + "%";
      b.style.top = pos[1] + "%";
      b.style.setProperty("--spot", chakra.color);
      b.setAttribute("aria-label", chakra.name + " chakra. " + chakra.saying);
      b.addEventListener("click", function () { tap(chakra); });
      spotsBox.appendChild(b);
    });
  }

  function mouthLine() {
    var now = new Date();
    var start = new Date(now.getFullYear(), 0, 0);
    var day = Math.floor((now - start) / 86400000);
    return MOUTH[day % MOUTH.length];
  }

  function fmtClock(ts) {
    var d = new Date(ts);
    var h = d.getHours(), m = d.getMinutes();
    var ap = h >= 12 ? "PM" : "AM";
    h = h % 12; if (h === 0) h = 12;
    return h + ":" + (m < 10 ? "0" : "") + m + " " + ap;
  }

  function refreshRevisitStatus() {
    var mins = get(K_MINS, 10);
    document.querySelectorAll("[data-revisit-mins]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.revisitMins) === mins));
    });
    var pending = get(K_PENDING, null);
    if (pending && pending.at > Date.now()) {
      revisitStatus.textContent = "A revisit is set for " + fmtClock(pending.at) + ".";
    } else {
      revisitStatus.textContent = "No revisit waiting. Tap a spot and one will follow.";
    }
  }

  function tap(chakra) {
    playTone(chakra.freq, false);
    panelName.textContent = chakra.name;
    panelSaying.textContent = chakra.saying;
    var words = get(K_WORDS, {});
    panelPersonal.textContent = words[chakra.id] ? words[chakra.id] : "";
    panelMouth.textContent = chakra.id === "throat" ? mouthLine() : "";
    banner.hidden = true;
    var mins = get(K_MINS, 10);
    set(K_PENDING, { chakra: chakra.id, at: Date.now() + mins * 60000 });
    refreshRevisitStatus();
  }

  function fireRevisit() {
    var pending = get(K_PENDING, null);
    if (!pending) { refreshRevisitStatus(); return; }
    if (pending.at > Date.now()) { refreshRevisitStatus(); return; }
    set(K_PENDING, null);
    var chakra = null;
    CHAKRAS.forEach(function (c) { if (c.id === pending.chakra) chakra = c; });
    if (chakra) {
      bannerSaying.textContent = chakra.saying;
      banner.hidden = false;
      playTone(chakra.freq, true);
      if (banner.scrollIntoView) banner.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    refreshRevisitStatus();
  }

  document.querySelectorAll("[data-revisit-mins]").forEach(function (b) {
    b.addEventListener("click", function () {
      set(K_MINS, Number(b.dataset.revisitMins));
      refreshRevisitStatus();
    });
  });

  var doneBtn = $("chakra-revisit-done");
  if (doneBtn) doneBtn.addEventListener("click", function () { banner.hidden = true; stopTone(); });

  // My words editor
  CHAKRAS.forEach(function (c) {
    var o = document.createElement("option");
    o.value = c.id;
    o.textContent = c.name;
    wordSelect.appendChild(o);
  });
  function loadWordEditor() {
    var words = get(K_WORDS, {});
    wordText.value = words[wordSelect.value] || "";
    wordStatus.textContent = "";
  }
  wordSelect.addEventListener("change", loadWordEditor);
  $("chakra-word-save").addEventListener("click", function () {
    var words = get(K_WORDS, {});
    var v = wordText.value.trim();
    if (v) words[wordSelect.value] = v; else delete words[wordSelect.value];
    set(K_WORDS, words);
    wordStatus.textContent = "Saved on this device.";
  });
  loadWordEditor();

  renderPicker();
  renderMap();
  refreshRevisitStatus();
  fireRevisit();
  setInterval(fireRevisit, 15000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) fireRevisit();
  });
})();
