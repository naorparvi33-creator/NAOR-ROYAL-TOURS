// Free "smart edit": calls the public FLUX.1-Kontext-dev demo on Hugging Face straight from the user's browser
// (free daily GPU quota per visitor, no account). The result is then merged back into the ORIGINAL photo:
// only the area that really changed is taken from the model; face/background elsewhere stay the original pixels.
import { Client } from '@gradio/client';

const SPACE = 'black-forest-labs/FLUX.1-Kontext-Dev';
let client = null;

export async function aiEdit(blob, prompt, seed) {
  if (globalThis.MOCK_AI) return await (await fetch(globalThis.MOCK_AI)).blob();
  try { client ||= await Client.connect(SPACE); } catch (e) { client = null; throw e; }
  const r = await client.predict('/infer', { input_image: blob, prompt, seed, randomize_seed: false, guidance_scale: 2.5, steps: 28 });
  const out = r.data[0]; const url = out.url || out;
  const res = await fetch(url); if (!res.ok) throw new Error('result ' + res.status);
  return await res.blob();
}

export function quotaMessage(e) {
  const m = String(e && (e.message || e)).toLowerCase();
  if (m.includes('quota') || m.includes('gpu duration') || m.includes('exceeded')) return 'המכסה החינמית של העריכה החכמה נגמרה לבינתיים. היא מתמלאת שוב אחרי כמה שעות – או נסו את המצב העדין.';
  if (m.includes('nsfw') || m.includes('safety')) return 'השרת החינמי סירב לערוך את התמונה הזאת. נסו תמונה אחרת.';
  return 'העריכה החכמה לא זמינה כרגע (השרת החינמי עמוס). נסו שוב בעוד כמה דקות.';
}

// Merge: resize model output to the original size, find where it really differs, keep original elsewhere.
// Returns { canvas, changedFrac, aligned }
export function mergeBack(origCanvas, aiImg, keepMask /* optional Float32Array: 1 = must come from AI */) {
  const w = origCanvas.width, h = origCanvas.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.drawImage(aiImg, 0, 0, w, h);
  const A = x.getImageData(0, 0, w, h), O = origCanvas.getContext('2d').getImageData(0, 0, w, h);
  // difference map (luma + chroma), blurred
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const r = A.data[i * 4] - O.data[i * 4], g = A.data[i * 4 + 1] - O.data[i * 4 + 1], b = A.data[i * 4 + 2] - O.data[i * 4 + 2]; d[i] = Math.sqrt(r * r + g * g + b * b) / 1.732; }
  const bl = blur(d, w, h, Math.max(2, Math.round(w / 160)));
  let changed = 0; const m = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const v = bl[i] > 28 ? 1 : 0; m[i] = Math.max(v, keepMask ? keepMask[i] : 0); changed += m[i]; }
  const changedFrac = changed / (w * h);
  // the model sometimes shifts/rescales the whole picture; then pixel merging is not possible
  const aligned = changedFrac < 0.45;
  if (!aligned) return { canvas: c, changedFrac, aligned };
  const grow = Math.round(w / 60), feather = Math.round(w / 90);
  const mm = blur(dilateF(m, w, h, grow), w, h, feather);
  for (let i = 0; i < w * h; i++) { const a = Math.min(1, mm[i] * 1.6);
    for (let k = 0; k < 3; k++) A.data[i * 4 + k] = Math.round(O.data[i * 4 + k] * (1 - a) + A.data[i * 4 + k] * a); }
  x.putImageData(A, 0, 0);
  return { canvas: c, changedFrac, aligned, mask: mm };
}

function blur(a, w, h, r) { // separable box blur x2 (approx gaussian)
  let src = a;
  for (let pass = 0; pass < 2; pass++) {
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0; const row = y * w;
      for (let x = -r; x <= r; x++) s += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { t[row + x] = s / (2 * r + 1); s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0;
      for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    src = o;
  }
  return src;
}
function dilateF(m, w, h, r) { const b = blur(m, w, h, r); const o = new Float32Array(w * h); for (let i = 0; i < w * h; i++) o[i] = b[i] > 0.02 ? 1 : 0; return o; }
