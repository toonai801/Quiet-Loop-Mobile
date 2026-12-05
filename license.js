// Quiet Loop license gate — SKELETON ONLY.
//
// ============================================================================
// FEATURE FLAG: LICENSE_GATE_ENABLED
// ----------------------------------------------------------------------------
//   false (default): the license gate is completely off. The app starts
//     exactly as it always has — this is the build Scott uses day to day.
//   true: on first run the app shows an activation screen and asks for a
//     license key before anything else can be used. Activation is stored
//     on this device only.
// Flip this flag only when the real checkout (Lemon Squeezy) is wired up.
// ============================================================================
export const LICENSE_GATE_ENABLED = false;

// Where a real key check would be configured later. Deliberately unused by
// the stub: the Lemon Squeezy license API replaces validateLicenseKey()
// wholesale when the sales phase starts.
export const LICENSE_VALIDATION_URL = "";

// === STUB — REPLACE BEFORE LAUNCH ==========================================
// validateLicenseKey() is a local placeholder. It performs NO network call
// and proves nothing about a real purchase. It exists so the activation
// screen, on-device storage, and Settings wiring can be built and tested
// now, with the real check dropping in later behind the same interface.
//
// Test-key format accepted by this stub:
//   QLTEST-XXXX-XXXX-XXXX   (each X is A–Z or 0–9, case-insensitive)
// Canonical test key:  QLTEST-0000-0000-0001
// Any other shape is rejected with a plain-words message.
// ============================================================================
export function validateLicenseKey(rawKey) {
  const key = String(rawKey || "").trim().toUpperCase();
  if (!key) return { ok: false, message: "Enter your license key to continue." };
  if (!/^QLTEST(?:-[A-Z0-9]{4}){3}$/.test(key)) {
    return { ok: false, message: "That key does not look right. Check the key and try again." };
  }
  return { ok: true, key };
}

const LICENSE_STORAGE_KEY = "quietloop-license-v1";
let licenseMemory = null;

export function getLicense() {
  if (licenseMemory) return licenseMemory;
  try {
    const parsed = JSON.parse(localStorage.getItem(LICENSE_STORAGE_KEY) || "null");
    if (parsed && typeof parsed.key === "string") {
      licenseMemory = parsed;
      return parsed;
    }
  } catch {}
  return null;
}

export function isActivated() {
  return Boolean(getLicense());
}

function saveLicense(key) {
  licenseMemory = { key, activatedAt: Date.now() };
  try {
    localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(licenseMemory));
  } catch {}
  return licenseMemory;
}

export function clearLicense() {
  licenseMemory = null;
  try {
    localStorage.removeItem(LICENSE_STORAGE_KEY);
  } catch {}
}

export function licenseStatusText() {
  const license = getLicense();
  if (!license) return "Not activated on this device.";
  return "Activated on this device · key ending " + license.key.slice(-4);
}

// Builds the full-screen activation gate over the app. Returns true when
// the gate is BLOCKING (flag on, not yet activated), false when the app
// may proceed as normal. While the gate is up, the app shell is inert.
export function mountLicenseGate({ toast, onActivated } = {}) {
  if (!LICENSE_GATE_ENABLED || isActivated()) return false;
  if (document.getElementById("license-gate")) return true;
  const shell = document.querySelector(".app-shell");
  if (shell) shell.inert = true;
  const root = document.getElementById("overlay-root");
  const gate = document.createElement("div");
  gate.className = "license-gate";
  gate.id = "license-gate";
  gate.innerHTML =
    '<section class="license-card" role="dialog" aria-modal="true" aria-labelledby="license-title">' +
    '<h2 id="license-title">Activate Quiet Loop</h2>' +
    '<p class="modal-copy">Enter the license key from your purchase email. The key is checked and kept on this device only.</p>' +
    '<label class="field-label" for="license-key">License key</label>' +
    '<input id="license-key" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="QLTEST-0000-0000-0001">' +
    '<p class="license-error" id="license-error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button class="primary-button" id="license-activate" type="button">Activate</button></div>' +
    "</section>";
  root.append(gate);
  const input = gate.querySelector("#license-key");
  const error = gate.querySelector("#license-error");
  const submit = () => {
    const result = validateLicenseKey(input.value);
    if (!result.ok) {
      error.textContent = result.message;
      error.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }
    saveLicense(result.key);
    gate.remove();
    if (shell) shell.inert = false;
    toast?.("Quiet Loop is activated on this device.");
    onActivated?.();
  };
  gate.querySelector("#license-activate").addEventListener("click", submit);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    }
  });
  input.focus();
  return true;
}
