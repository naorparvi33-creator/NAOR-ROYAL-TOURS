// Classic (non-AI) exemplar inpainting: multi-scale PatchMatch + EM voting (Wexler et al. / Barnes et al.).
// img: Float32Array RGB (w*h*3, 0..255), hole: Uint8Array (1 = fill). Returns new Float32Array.
// avoid (optional Uint8Array): pixels that must never be used as source (e.g. the person being moved).

const P = 3; // patch radius -> 7x7

function down(img, hole, avoid, w, h) {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1);
  const o = new Float32Array(W * H * 3), oh = new Uint8Array(W * H), oa = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0, hh = 0, aa = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const X = Math.min(w - 1, 2 * x + dx), Y = Math.min(h - 1, 2 * y + dy), i = Y * w + X;
      if (hole[i]) { hh = 1; continue; }
      if (avoid && avoid[i]) aa = 1;
      r += img[i * 3]; g += img[i * 3 + 1]; b += img[i * 3 + 2]; n++;
    }
    const j = y * W + x;
    if (n) { o[j * 3] = r / n; o[j * 3 + 1] = g / n; o[j * 3 + 2] = b / n; }
    oh[j] = hh; oa[j] = aa;
  }
  return { img: o, hole: oh, avoid: oa, w: W, h: H };
}

export function inpaint(img0, hole0, w0, h0, avoid0 = null, opts = {}) {
  // build pyramid
  const pyr = [{ img: img0, hole: hole0, avoid: avoid0 || new Uint8Array(w0 * h0), w: w0, h: h0 }];
  while (true) {
    const L = pyr[pyr.length - 1];
    let holeN = 0; for (let i = 0; i < L.hole.length; i++) holeN += L.hole[i];
    if (Math.min(L.w, L.h) < 48 || holeN < 60) break;
    pyr.push(down(L.img, L.hole, L.avoid, L.w, L.h));
  }
  let nnf = null, prevW = 0, prevH = 0, cur = null;
  for (let lv = pyr.length - 1; lv >= 0; lv--) {
    const { img, hole, avoid, w, h } = pyr[lv];
    // valid source centers: whole patch inside image, no hole, no avoided pixel
    const bad = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (hole[i] || avoid[i]) bad[i] = 1;
    // erode-check via integral image
    const S = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += bad[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
    const okSrc = (x, y) => x >= P && y >= P && x < w - P && y < h - P &&
      (S[(y + P + 1) * (w + 1) + x + P + 1] - S[(y - P) * (w + 1) + x + P + 1] - S[(y + P + 1) * (w + 1) + x - P] + S[(y - P) * (w + 1) + x - P]) === 0;
    // search window: bbox of the hole expanded
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (hole[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return img0.slice();
    const mx = Math.max(24, (x1 - x0) * (opts.reach || 1.2)), my = Math.max(24, (y1 - y0) * (opts.reach || 1.2));
    const SX0 = Math.max(P, Math.floor(x0 - mx)), SX1 = Math.min(w - P - 1, Math.ceil(x1 + mx));
    const SY0 = Math.max(P, Math.floor(y0 - my)), SY1 = Math.min(h - P - 1, Math.ceil(y1 + my));
    const srcList = [];
    for (let y = SY0; y <= SY1; y++) for (let x = SX0; x <= SX1; x++) if (okSrc(x, y)) srcList.push(y * w + x);
    if (!srcList.length) return img0.slice();
    // target pixels: patch centers overlapping hole -> dilate hole by P
    const tgt = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (hole[y * w + x])
      for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) tgt[Y * w + X] = 1; }
    const tlist = []; for (let i = 0; i < w * h; i++) if (tgt[i]) tlist.push(i);
    // current estimate
    const est = img.slice();
    if (cur) { // upsample previous estimate into hole
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!hole[i]) continue;
        const X = Math.min(prevW - 1, x >> 1), Y = Math.min(prevH - 1, y >> 1), j = Y * prevW + X;
        est[i * 3] = cur[j * 3]; est[i * 3 + 1] = cur[j * 3 + 1]; est[i * 3 + 2] = cur[j * 3 + 2]; }
    } else { // init hole with mean of border
      let r = 0, g = 0, b = 0, n = 0;
      for (const i of tlist) if (!hole[i]) { r += img[i * 3]; g += img[i * 3 + 1]; b += img[i * 3 + 2]; n++; }
      for (let i = 0; i < w * h; i++) if (hole[i]) { est[i * 3] = r / n; est[i * 3 + 1] = g / n; est[i * 3 + 2] = b / n; }
    }
    // NNF init
    const nx = new Int32Array(w * h), ny = new Int32Array(w * h), nd = new Float32Array(w * h).fill(Infinity);
    const conf = new Float32Array(w * h); // pixel confidence: known=1, hole decays with distance
    for (let i = 0; i < w * h; i++) conf[i] = hole[i] ? 0.15 : 1;
    const dist = (tx, ty, sx, sy, cut) => {
      let d = 0, wsum = 0;
      for (let dy = -P; dy <= P; dy++) {
        const TY = ty + dy; if (TY < 0 || TY >= h) continue;
        const SYr = (sy + dy) * w;
        for (let dx = -P; dx <= P; dx++) {
          const TX = tx + dx; if (TX < 0 || TX >= w) continue;
          const ti = TY * w + TX, si = SYr + sx + dx, c = conf[ti];
          const a = est[ti * 3] - img[si * 3], b = est[ti * 3 + 1] - img[si * 3 + 1], e = est[ti * 3 + 2] - img[si * 3 + 2];
          d += c * (a * a + b * b + e * e); wsum += c;
        }
        if (d > cut * wsum) return Infinity;
      }
      return wsum ? d / wsum : Infinity;
    };
    const valid = (x, y) => x >= SX0 && x <= SX1 && y >= SY0 && y <= SY1 && okSrc(x, y);
    for (const i of tlist) {
      const x = i % w, y = (i / w) | 0;
      let sx, sy;
      if (nnf && nnf.has(((y >> 1) * prevW) + (x >> 1))) { const v = nnf.get(((y >> 1) * prevW) + (x >> 1)); sx = v[0] * 2 + (x & 1); sy = v[1] * 2 + (y & 1); }
      if (sx === undefined || !valid(sx, sy)) { const s = srcList[(Math.random() * srcList.length) | 0]; sx = s % w; sy = (s / w) | 0; }
      nx[i] = sx; ny[i] = sy; nd[i] = dist(x, y, sx, sy, Infinity);
    }
    const iters = lv === 0 ? (opts.fineIters || 3) : 5;
    const R = Math.max(SX1 - SX0, SY1 - SY0);
    for (let em = 0; em < iters; em++) {
      // PatchMatch passes
      for (let pass = 0; pass < 4; pass++) {
        const fwd = pass % 2 === 0, step = fwd ? 1 : -1;
        const order = fwd ? tlist : tlist.slice().reverse();
        for (const i of order) {
          const x = i % w, y = (i / w) | 0;
          let bx = nx[i], by = ny[i], bd = nd[i];
          // propagation
          for (const [ox, oy] of [[-step, 0], [0, -step]]) {
            const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            const j = Y * w + X; if (!tgt[j]) continue;
            const cx = nx[j] - ox, cy = ny[j] - oy;
            if (valid(cx, cy)) { const d = dist(x, y, cx, cy, bd); if (d < bd) { bd = d; bx = cx; by = cy; } }
          }
          // random search
          for (let r = R; r >= 1; r >>= 1) {
            const cx = Math.round(bx + (Math.random() * 2 - 1) * r), cy = Math.round(by + (Math.random() * 2 - 1) * r);
            if (valid(cx, cy)) { const d = dist(x, y, cx, cy, bd); if (d < bd) { bd = d; bx = cx; by = cy; } }
          }
          nx[i] = bx; ny[i] = by; nd[i] = bd;
        }
      }
      // EM vote (weighted by patch similarity)
      const acc = new Float32Array(w * h * 4);
      let med = 0; { const s = []; for (let k = 0; k < tlist.length; k += 7) s.push(nd[tlist[k]]); s.sort((a, b) => a - b); med = s[(s.length * 0.75) | 0] || 1; }
      const sig2 = Math.max(1, med) * (lv === 0 && em === iters - 1 ? 0.15 : 1);
      for (const i of tlist) {
        const x = i % w, y = (i / w) | 0, sx = nx[i], sy = ny[i];
        const wt = Math.exp(-nd[i] / (2 * sig2)) + 1e-4;
        for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const ti = Y * w + X; if (!hole[ti]) continue;
          const si = (sy + dy) * w + sx + dx;
          acc[ti * 4] += wt * img[si * 3]; acc[ti * 4 + 1] += wt * img[si * 3 + 1]; acc[ti * 4 + 2] += wt * img[si * 3 + 2]; acc[ti * 4 + 3] += wt;
        }
      }
      for (let i = 0; i < w * h; i++) if (hole[i] && acc[i * 4 + 3] > 0) {
        est[i * 3] = acc[i * 4] / acc[i * 4 + 3]; est[i * 3 + 1] = acc[i * 4 + 1] / acc[i * 4 + 3]; est[i * 3 + 2] = acc[i * 4 + 2] / acc[i * 4 + 3];
        conf[i] = Math.min(1, conf[i] + 0.25);
      }
      for (const i of tlist) nd[i] = dist(i % w, (i / w) | 0, nx[i], ny[i], Infinity);
    }
    // keep NNF for next level
    nnf = new Map(); for (const i of tlist) nnf.set(i, [nx[i], ny[i]]);
    prevW = w; prevH = h; cur = est;
    pyr[lv].img = est;
  }
  return cur;
}
