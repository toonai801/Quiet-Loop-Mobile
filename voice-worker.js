// Chant voice worker: Pocket TTS (Kyutai) on the PocketTTS-RAVEN TypeScript
// engine + onnxruntime-web. Same message contract as the previous worker:
//   in:  {id, text, pace, voice} — voice is "charles" or "eve". Pocket TTS has
//        no speed parameter, so pace is applied by the player (playbackRate).
//   out: {id, bytes} — WAV (24 kHz 16-bit PCM) ArrayBuffer, or {id, error}.
import * as ort from "./voice-pocket/ort/ort.wasm.min.mjs";
import { PocketTTS, SR } from "./voice-pocket/engine/synth.js";

ort.env.wasm.wasmPaths = new URL("./voice-pocket/ort/", import.meta.url).href;
const MODELS_URL = new URL("./voice-pocket/models/", import.meta.url).href.replace(/\/$/, "");
const VOICES = ["charles", "eve"];

function loadEmb(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x31424d45) throw Error("Bad voice data"); // "EMB1"
  const ndims = dv.getUint32(4, true);
  const dims = [];
  for (let i = 0; i < ndims; i++) dims.push(Number(dv.getBigInt64(8 + i * 8, true)));
  return { dims, data: new Float32Array(buf.slice(8 + ndims * 8)) };
}

let readyPromise = null;
function ready() {
  if (!readyPromise) {
    readyPromise = (async () => {
      // Single-threaded WASM: no cross-origin-isolation headers required.
      const tts = await PocketTTS.create({ ort, modelsUrl: MODELS_URL, threads: 1 });
      for (const key of VOICES) {
        const url = new URL(`./voice-pocket/presets/${key}.emb`, import.meta.url);
        const buf = await (await fetch(url)).arrayBuffer();
        await tts.prepareVoice(key, loadEmb(buf));
      }
      return tts;
    })();
    // A failed first load (e.g. offline before models cached) may retry later.
    readyPromise.catch(() => { readyPromise = null; });
  }
  return readyPromise;
}

function encodeWav(samples) {
  const n = samples.length;
  const bytes = new Uint8Array(44 + n * 2);
  const dv = new DataView(bytes.buffer);
  const ascii = (off, s) => { for (let i = 0; i < s.length; i++) bytes[off + i] = s.charCodeAt(i); };
  ascii(0, "RIFF"); dv.setUint32(4, 36 + n * 2, true); ascii(8, "WAVE");
  ascii(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  ascii(36, "data"); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++)
    dv.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  return bytes.buffer;
}

// The engine shares session state, so syntheses run one at a time.
let chain = Promise.resolve();
self.onmessage = ({ data }) => {
  const run = async () => {
    try {
      const tts = await ready();
      const voice = VOICES.includes(data.voice) ? data.voice : "charles";
      const chunks = [];
      await tts.speak(data.text, voice, (chunk) => chunks.push(chunk));
      let total = 0;
      for (const c of chunks) total += c.length;
      if (total < SR / 4) throw Error("Could not render phrase");
      const all = new Float32Array(total);
      let off = 0;
      for (const c of chunks) { all.set(c, off); off += c.length; }
      const bytes = encodeWav(all);
      self.postMessage({ id: data.id, bytes }, [bytes]);
    } catch (error) {
      self.postMessage({ id: data.id, error: String(error) });
    }
  };
  chain = chain.then(run, run);
};
