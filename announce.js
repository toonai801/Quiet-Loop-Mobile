// Quiet Loop announcements: spoken reminders in the app's own recorded
// voice (Charles), scheduled as local notifications that carry the line's
// audio. Chakra sayings at their seven times; mouth-shut lines at their
// six times with the same day rotation Home Assistant used:
// idx = (dayOfYear * 6 + slot) % 18. Off by default; Settings toggles it.
// Outside the app (plain web) this does nothing.
(function () {
  var CHAKRA = [
    { name: "Root chakra", time: "09:47", file: "chakra_root", text: "I am safe. I am grounded." },
    { name: "Sacral chakra", time: "11:28", file: "chakra_sacral", text: "I embrace pleasure. I create and flow." },
    { name: "Solar Plexus chakra", time: "13:41", file: "chakra_solar", text: "I am strong. I choose my path." },
    { name: "Heart chakra", time: "15:37", file: "chakra_heart", text: "I give and receive love. I am enough." },
    { name: "Throat chakra", time: "17:13", file: "chakra_throat", text: "I speak my truth. I am heard." },
    { name: "Third Eye chakra", time: "18:47", file: "chakra_thirdeye", text: "I see clearly. I trust my intuition." },
    { name: "Crown chakra", time: "20:14", file: "chakra_crown", text: "I am connected. I trust the flow of life and the universe." }
  ];
  var MOUTH_TIMES = ["10:17", "12:38", "14:43", "16:24", "17:57", "19:29"];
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
  var KEY = "ql-announce";
  var ID_BASE = 4700;
  var SLOTS_PER_DAY = 13;
  var DAYS = 7;

  function plugin() {
    try { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; }
    catch (e) { return null; }
  }
  function enabled() {
    try { return localStorage.getItem(KEY) === "on"; } catch (e) { return false; }
  }
  function dayOfYear(d) {
    return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  }
  function atTime(date, time) {
    var p = time.split(":");
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), +p[0], +p[1], 0, 0);
  }
  function buildSchedule() {
    var out = [];
    var now = new Date();
    for (var day = 0; day < DAYS; day++) {
      var date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
      var doy = dayOfYear(date);
      CHAKRA.forEach(function (c, i) {
        var when = atTime(date, c.time);
        if (when > now) out.push({ id: ID_BASE + day * SLOTS_PER_DAY + i, title: c.name, body: c.text, sound: c.file + ".wav", at: when });
      });
      MOUTH_TIMES.forEach(function (t, slot) {
        var when = atTime(date, t);
        if (when > now) {
          var idx = (doy * 6 + slot) % 18;
          out.push({ id: ID_BASE + day * SLOTS_PER_DAY + 7 + slot, title: "Quiet Loop", body: MOUTH[idx], sound: "mouth_" + String(idx).padStart(2, "0") + ".wav", at: when });
        }
      });
    }
    return out;
  }
  function paintToggle() {
    var btn = document.getElementById("settings-announce-toggle");
    if (btn) btn.textContent = enabled() ? "Turn announcements off" : "Turn announcements on";
    var state = document.getElementById("announce-state");
    if (state) state.textContent = enabled()
      ? "Announcements are on. Charles speaks your chakra sayings and mouth-shut lines at their times."
      : "Announcements are off. Turn them on and Charles speaks your chakra sayings and mouth-shut lines at their times.";
  }
  async function refresh() {
    var ln = plugin();
    if (!ln) { paintToggle(); return; }
    var ids = [];
    for (var i = 0; i < DAYS * SLOTS_PER_DAY; i++) ids.push({ id: ID_BASE + i });
    try { await ln.cancel({ notifications: ids }); } catch (e) {}
    if (enabled()) {
      try { await ln.requestPermissions(); } catch (e) {}
      var list = buildSchedule().map(function (n) {
        return { id: n.id, title: n.title, body: n.body, sound: n.sound, schedule: { at: n.at, allowWhileIdle: true } };
      });
      if (list.length) { try { await ln.schedule({ notifications: list }); } catch (e) {} }
    }
    paintToggle();
  }
  window.QLAnnounce = { refresh: refresh, enabled: enabled };
  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("settings-announce-toggle");
    if (btn) btn.addEventListener("click", function () {
      try { localStorage.setItem(KEY, enabled() ? "off" : "on"); } catch (e) {}
      refresh();
    });
    paintToggle();
    if (enabled()) refresh();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && enabled()) refresh();
  });
})();
