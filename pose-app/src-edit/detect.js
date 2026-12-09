import { FilesetResolver, PoseLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';

let fs = null, pose = null, seg = null;
async function init(base = 'mp/') {
  fs ||= await FilesetResolver.forVisionTasks(base);
  const mk = async (Cls, opts) => { try { return await Cls.createFromOptions(fs, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } }); } catch (e) { return await Cls.createFromOptions(fs, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } }); } };
  pose ||= await mk(PoseLandmarker, { baseOptions: { modelAssetPath: base + 'pose_full.task' }, runningMode: 'IMAGE', numPoses: 1, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.3 });
  seg ||= await mk(ImageSegmenter, { baseOptions: { modelAssetPath: base + 'selfie_multiclass.tflite' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
}

// returns { lm (normalized landmarks), mask Float32Array(w*h) person probability }
export async function detect(canvas) {
  await init();
  const w = canvas.width, h = canvas.height;
  const r = pose.detect(canvas);
  if (!r.landmarks || !r.landmarks.length) return null;
  const lm = r.landmarks[0];
  // person mask from the multiclass segmenter (1 - background), at full res via bilinear upscale
  const s = seg.segment(canvas);
  const bgM = s.confidenceMasks[0]; const mw = bgM.width, mh = bgM.height; const bgArr = bgM.getAsFloat32Array();
  const pm = r.segmentationMasks && r.segmentationMasks[0]; const pArr = pm ? pm.getAsFloat32Array() : null; const pw = pm ? pm.width : 0, ph = pm ? pm.height : 0;
  const mask = new Float32Array(w * h);
  const samp = (arr, W, H, x, y) => { const fx = x * (W - 1), fy = y * (H - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    return (arr[y0 * W + x0] * (1 - ax) + arr[y0 * W + x1] * ax) * (1 - ay) + (arr[y1 * W + x0] * (1 - ax) + arr[y1 * W + x1] * ax) * ay; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / (w - 1), v = y / (h - 1);
    const a = 1 - samp(bgArr, mw, mh, u, v);
    const b = pArr ? samp(pArr, pw, ph, u, v) : a;
    mask[y * w + x] = a; void b;
  }
  s.confidenceMasks.forEach(m => m.close()); if (pm) pm.close();
  return { lm, mask: refineMask(canvas, mask), rawMask: mask };
}

// Edge-aware refinement of a soft mask using the photo as guide (guided filter, He et al. 2010).
function boxF(a, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += a[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      o[y * w + x] = (S[(y1 + 1) * (w + 1) + x1 + 1] - S[y0 * (w + 1) + x1 + 1] - S[(y1 + 1) * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((y1 - y0 + 1) * (x1 - x0 + 1)); } }
  return o;
}
export function refineMask(canvas, m, r = 6, eps = 2e-3) {
  const w = canvas.width, h = canvas.height, d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const I = new Float32Array(w * h); for (let i = 0; i < w * h; i++) I[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
  const mI = boxF(I, w, h, r), mp = boxF(m, w, h, r);
  const II = new Float32Array(w * h), Ip = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { II[i] = I[i] * I[i]; Ip[i] = I[i] * m[i]; }
  const mII = boxF(II, w, h, r), mIp = boxF(Ip, w, h, r);
  const A = new Float32Array(w * h), B = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const v = mII[i] - mI[i] * mI[i], cv = mIp[i] - mI[i] * mp[i]; A[i] = cv / (v + eps); B[i] = mp[i] - A[i] * mI[i]; }
  const mA = boxF(A, w, h, r), mB = boxF(B, w, h, r);
  const o = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const q = mA[i] * I[i] + mB[i]; const t = Math.min(1, Math.max(0, (q - 0.3) / 0.4)); o[i] = t * t * (3 - 2 * t); }
  return o;
}
