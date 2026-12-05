// Quiet Loop update check.
//
// The app is fully offline-capable. When it IS online, it fetches one tiny
// JSON file and compares the version there with APP_VERSION below. A newer
// version shows a dismissible in-app notice. A failed or offline check is
// silent by design. The check never reads or changes on-device state:
// sounds, mixes, settings, and the license all live in localStorage and
// carry over untouched when an update arrives.

// The version of THIS build. version.json (served next to the app) is the
// feed; when a build is published, bump APP_VERSION and version.json
// together.
export const APP_VERSION = "1.0.0";

// CONFIGURABLE: where the update feed lives. Today it sits next to the app
// itself ("./version.json"). For the public build this can point at the
// canonical copy, e.g. "https://gnoreman.com/quietloop/version.json" —
// note the Content-Security-Policy connect-src in index.html must allow
// that origin before a cross-origin feed will load. The service worker
// deliberately never caches version.json, so the check always sees the
// live feed.
export const UPDATE_FEED_URL =
  typeof document !== "undefined"
    ? new URL("./version.json", document.baseURI).href
    : "./version.json";

const DISMISS_KEY = "quietloop-update-dismissed-v1";
let dismissedMemory = "";

function dismissedVersion() {
  if (dismissedMemory) return dismissedMemory;
  try {
    return localStorage.getItem(DISMISS_KEY) || "";
  } catch {
    return "";
  }
}

function rememberDismissed(version) {
  dismissedMemory = version;
  try {
    localStorage.setItem(DISMISS_KEY, version);
  } catch {}
}

// Returns 1 when a is newer than b, -1 when older, 0 when equal.
// Versions are dotted numbers ("1.2.0"); anything else compares as 0s.
export function compareVersions(a, b) {
  const pa = String(a).split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  return 0;
}

// Runs one update check. Automatic checks (manual=false) stay silent on
// any failure; a manual check from Settings reports what happened in the
// status element. A found update fills and unhides the banner element.
export async function checkForUpdates({ banner, openModal, closeModal, statusEl, manual = false } = {}) {
  const report = (text) => {
    if (statusEl) statusEl.textContent = text;
  };
  if (typeof fetch !== "function") {
    if (manual) report("Update checks are not available in this browser.");
    return;
  }
  let info = null;
  try {
    const response = await fetch(UPDATE_FEED_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    info = await response.json();
  } catch {
    if (manual) report("Could not check for updates. You may be offline.");
    return;
  }
  if (!info || typeof info.version !== "string" || !/^[\d.]+$/.test(info.version)) {
    if (manual) report("Could not read the update feed.");
    return;
  }
  if (compareVersions(info.version, APP_VERSION) <= 0) {
    report("Version " + APP_VERSION + " · you are up to date. Quiet Loop checks again when you are online.");
    return;
  }
  report("Version " + APP_VERSION + " · version " + info.version + " is available.");
  if (!banner || dismissedVersion() === info.version) return;
  banner.innerHTML = "";
  const text = document.createElement("span");
  text.textContent = "A new version of Quiet Loop is available (version " + info.version + ").";
  const how = document.createElement("button");
  how.type = "button";
  how.className = "outline-button";
  how.textContent = "How to update";
  how.addEventListener("click", () =>
    openModal?.(
      "Update Quiet Loop",
      '<p class="modal-copy">Version ' + info.version + ' is ready.</p>' +
        '<p class="modal-copy">If you installed Quiet Loop on your device, close the app fully, then open it again. If you use it in a browser tab, reload the page.</p>' +
        '<p class="modal-copy">Your sounds, mixes, settings, and license stay on this device. Updating never removes them.</p>',
      [{ label: "Done", className: "primary-button", action: () => closeModal?.() }]
    )
  );
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "quiet-button";
  dismiss.textContent = "Dismiss";
  dismiss.addEventListener("click", () => {
    rememberDismissed(info.version);
    banner.hidden = true;
    banner.innerHTML = "";
  });
  banner.append(text, how, dismiss);
  banner.hidden = false;
}
