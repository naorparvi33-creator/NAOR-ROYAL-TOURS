// Free, open-source learned inpainting (LaMa, Apache-2.0) running on-device via onnxruntime-web.
import * as ort from 'onnxruntime-web/wasm';
let sess = null;
const LAMA_URL = 'https://huggingface.co/opencv/inpainting_lama/resolve/main/inpainting_lama_2025jan.onnx';
async function fetchModel(url, onProgress) {
  // cached after the first download (Cache Storage), so it works offline later
  let cache = null; try { cache = await caches.open('lama-v2'); const hit = await cache.match(url); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch (e) {}
  const r = await fetch(url); if (!r.ok) throw new Error('model download ' + r.status);
  const total = +r.headers.get('content-length') || 92591623; const rd = r.body.getReader(); const parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress && onProgress(got / total); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  try { cache && await cache.put(url, new Response(buf)); } catch (e) {}
  return buf;
}
export async function lamaReady(base = null, onProgress = null) {
  if (sess) return sess;
  ort.env.wasm.wasmPaths = new URL('ort/', location.href).href;
  ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
  const src = base ? base + 'lama_fp32.onnx' : await fetchModel(LAMA_URL, onProgress);
  try { await caches.delete('lama-v1'); } catch (e) {}
  sess = await ort.InferenceSession.create(src, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  return sess;
}
// rgb: Float32Array w*h*3 (0..255), hole Uint8Array; returns filled Float32Array
export async function lamaFill(rgb, hole, w, h, onProgress) {
  const s = await lamaReady(globalThis.LAMA_BASE || null, onProgress);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (hole[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return rgb.slice();
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const side = Math.max(bw, bh) * 2 + 64;
  const cw = Math.min(w, side), ch = Math.min(h, side);
  const cx0 = Math.max(0, Math.min(w - cw, Math.round((x0 + x1) / 2 - cw / 2))), cy0 = Math.max(0, Math.min(h - ch, Math.round((y0 + y1) / 2 - ch / 2)));
  const N = 512, img = new Float32Array(3 * N * N), msk = new Float32Array(N * N);
  const sample = (arr, ch3, X, Y, c) => { // bilinear in crop space
    const fx = Math.min(cw - 1.001, Math.max(0, X)), fy = Math.min(ch - 1.001, Math.max(0, Y)), ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const g = (xx, yy) => arr[((cy0 + yy) * w + cx0 + xx) * ch3 + c];
    return (g(ix, iy) * (1 - ax) + g(ix + 1, iy) * ax) * (1 - ay) + (g(ix, iy + 1) * (1 - ax) + g(ix + 1, iy + 1) * ax) * ay;
  };
  const hf = new Float32Array(w * h); for (let i = 0; i < w * h; i++) hf[i] = hole[i];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + 0.5) * cw / N - 0.5, Y = (y + 0.5) * ch / N - 0.5, k = y * N + x;
    const m = sample(hf, 1, X, Y, 0) > 0.01 ? 1 : 0; msk[k] = m;
    for (let c = 0; c < 3; c++) img[c * N * N + k] = m ? 0 : sample(rgb, 3, X, Y, c) / 255;
  }
  const out = await s.run({ image: new ort.Tensor('float32', img, [1, 3, N, N]), mask: new ort.Tensor('float32', msk, [1, 1, N, N]) });
  const o = out.output.data;
  const res = rgb.slice();
  for (let y = cy0; y < cy0 + ch; y++) for (let x = cx0; x < cx0 + cw; x++) {
    const i = y * w + x; if (!hole[i]) continue;
    const fx = Math.min(N - 1.001, Math.max(0, (x - cx0 + 0.5) * N / cw - 0.5)), fy = Math.min(N - 1.001, Math.max(0, (y - cy0 + 0.5) * N / ch - 0.5));
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    for (let c = 0; c < 3; c++) {
      const g = (xx, yy) => o[c * N * N + yy * N + xx];
      res[i * 3 + c] = Math.min(255, Math.max(0, (g(ix, iy) * (1 - ax) + g(ix + 1, iy) * ax) * (1 - ay) + (g(ix, iy + 1) * (1 - ax) + g(ix + 1, iy + 1) * ax) * ay));
    }
  }
  return res;
}
