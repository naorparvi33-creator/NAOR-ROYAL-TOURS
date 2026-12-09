// Skeleton-driven 2D photo warp (no AI): per-bone rigid transforms, joint-blended skinning on a mesh,
// rendered with WebGL; vacated areas are filled with classic PatchMatch inpainting.
import { inpaint } from './inpaint.js';
import { lamaFill } from './lama.js';

const V = (x, y) => ({ x, y });
const sub = (a, b) => V(a.x - b.x, a.y - b.y), add = (a, b) => V(a.x + b.x, a.y + b.y), mul = (a, s) => V(a.x * s, a.y * s);
const len = a => Math.hypot(a.x, a.y), mid = (a, b) => mul(add(a, b), 0.5);

// MediaPipe indices
export const J = { nose: 0, earL: 7, earR: 8, sL: 11, sR: 12, eL: 13, eR: 14, wL: 15, wR: 16, iL: 19, iR: 20, hL: 23, hR: 24, kL: 25, kR: 26, aL: 27, aR: 28, heelL: 29, heelR: 30, fL: 31, fR: 32 };

// Build the joint set (pixel coordinates) from landmarks
export function joints(lm, w, h) {
  const p = i => V(lm[i].x * w, lm[i].y * h);
  const o = {};
  for (const k in J) o[k] = p(J[k]);
  o.neck = mid(o.sL, o.sR); o.pelvis = mid(o.hL, o.hR); o.head = mid(o.earL, o.earR);
  // hand tips: extend wrist along index direction
  o.tL = add(o.wL, mul(sub(o.iL, o.wL), 1.6)); o.tR = add(o.wR, mul(sub(o.iR, o.wR), 1.6));
  o.toeL = o.fL; o.toeR = o.fR;
  return o;
}

// bones: [name, from, to, parent, radiusFactor (x shoulder width)]
export const BONES = [
  ['torso', 'pelvis', 'neck', null, 0.62],
  ['head', 'neck', 'head', 'torso', 0.5],
  ['uaL', 'sL', 'eL', 'torso', 0.24], ['faL', 'eL', 'wL', 'uaL', 0.2], ['hdL', 'wL', 'tL', 'faL', 0.2],
  ['uaR', 'sR', 'eR', 'torso', 0.24], ['faR', 'eR', 'wR', 'uaR', 0.2], ['hdR', 'wR', 'tR', 'faR', 0.2],
  ['thL', 'hL', 'kL', 'torso', 0.34], ['shL', 'kL', 'aL', 'thL', 0.25], ['ftL', 'aL', 'toeL', 'shL', 0.2],
  ['thR', 'hR', 'kR', 'torso', 0.34], ['shR', 'kR', 'aR', 'thR', 0.25], ['ftR', 'aR', 'toeR', 'shR', 0.2]
];
const IDX = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
const CHILDREN = BONES.map(b => BONES.map((c, j) => c[3] === b[0] ? j : -1).filter(j => j >= 0));
const PARENT = BONES.map(b => b[3] ? IDX[b[3]] : -1);

function segDist(p, a, b) {
  const ab = sub(b, a), t = Math.max(-0.25, Math.min(1.25, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / Math.max(1e-6, ab.x * ab.x + ab.y * ab.y)));
  const tc = Math.max(0, Math.min(1, t));
  return { d: len(sub(p, add(a, mul(ab, tc)))), t };
}

// rigid transform (rotation about the bone start, then translate to the new start). Length is kept.
function boneXf(a, b, A, B) {
  const ang = Math.atan2(B.y - A.y, B.x - A.x) - Math.atan2(b.y - a.y, b.x - a.x);
  const c = Math.cos(ang), s = Math.sin(ang);
  return p => { const x = p.x - a.x, y = p.y - a.y; return V(A.x + c * x - s * y, A.y + s * x + c * y); };
}

// Forward kinematics: given original joints and requested new joint positions (only for some joints),
// produce new positions for all joints keeping bone lengths (directions taken from the request).
export function solve(J0, req) {
  const N = { ...J0 };
  const order = ['torso', 'head', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
  // torso root: pelvis may move, neck direction may change
  const pel = req.pelvis || J0.pelvis; const dPel = sub(pel, J0.pelvis);
  const neckWant = req.neck || add(J0.neck, dPel);
  const tLen = len(sub(J0.neck, J0.pelvis)); const tDir = sub(neckWant, pel);
  N.pelvis = pel; N.neck = add(pel, mul(tDir, tLen / len(tDir)));
  const tX = boneXf(J0.pelvis, J0.neck, N.pelvis, N.neck);
  for (const k of ['sL', 'sR', 'hL', 'hR']) N[k] = tX(J0[k]);
  for (const name of order.slice(1)) {
    const b = BONES[IDX[name]], from = b[1], to = b[2];
    const L = len(sub(J0[to], J0[from]));
    // default: child keeps its angle relative to parent (rigidly carried)
    const pb = BONES[PARENT[IDX[name]]];
    const pX = boneXf(J0[pb[1]], J0[pb[2]], N[pb[1]], N[pb[2]]);
    if (name === 'head') { N.head = req.head ? add(N.neck, mul(sub(req.head, N.neck), L / len(sub(req.head, N.neck)))) : pX(J0.head); continue; }
    if (req[to]) { const d = sub(req[to], N[from]); N[to] = add(N[from], mul(d, L / Math.max(1e-6, len(d)))); }
    else { const carried = pX(J0[to]); const d = sub(carried, N[from]); N[to] = add(N[from], mul(d, L / Math.max(1e-6, len(d)))); }
  }
  return N;
}

// per-point skin weights: nearest bone (normalised by radius), blended with parent/child near joints
function skin(p, J0, S, mask, w) {
  let best = -1, bs = Infinity, bt = 0;
  for (let i = 0; i < BONES.length; i++) {
    const b = BONES[i]; const { d, t } = segDist(p, J0[b[1]], J0[b[2]]);
    const s = d / (b[4] * S);
    if (s < bs) { bs = s; best = i; bt = t; }
  }
  const W = new Map([[best, 1]]);
  const zone = 0.22;
  if (bt < zone && PARENT[best] >= 0) { const f = 0.5 * (1 - Math.max(0, bt) / zone); W.set(best, 1 - f); W.set(PARENT[best], f); }
  else if (bt > 1 - zone && CHILDREN[best].length) {
    // child whose start joint is nearest
    let c = CHILDREN[best][0], cd = Infinity;
    for (const j of CHILDREN[best]) { const dd = len(sub(p, J0[BONES[j][1]])); if (dd < cd) { cd = dd; c = j; } }
    if (BONES[c][1] === BONES[best][2]) { const f = 0.5 * (1 - Math.max(0, 1 - bt) / zone); W.set(best, 1 - f); W.set(c, f); }
  }
  return { W, best };
}

// ---------- WebGL mesh renderer ----------
function glRender(texCanvas, w, h, verts, uvs, tris) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const gl = c.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
  const vs = `attribute vec2 p; attribute vec2 uv; varying vec2 v; uniform vec2 sz;
    void main(){ v = uv; gl_Position = vec4(p.x / sz.x * 2.0 - 1.0, 1.0 - p.y / sz.y * 2.0, 0.0, 1.0); }`;
  const fs = `precision highp float; varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, v); }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
  const pos = [], uv = [];
  for (const [a, b, d] of tris) for (const k of [a, b, d]) { pos.push(verts[k * 2], verts[k * 2 + 1]); uv.push(uvs[k * 2], uvs[k * 2 + 1]); }
  const buf = (arr, name) => { const bb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); };
  buf(pos, 'p'); buf(uv, 'uv'); gl.uniform2f(gl.getUniformLocation(pr, 'sz'), w, h);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.BLEND);
  gl.drawArrays(gl.TRIANGLES, 0, pos.length / 2);
  return c;
}

// main: img (canvas), mask Float32Array(w*h) 0..1 person, J0 joints, N new joints
export async function warpPhoto(img, mask, J0, N, opts = {}) {
  const w = img.width, h = img.height;
  const S = len(sub(J0.sL, J0.sR)) || w * 0.2;
  const X = BONES.map(b => boneXf(J0[b[1]], J0[b[2]], N[b[1]], N[b[2]]));
  const moved = BONES.map((b, i) => { const t = X[i](J0[b[1]]), u = X[i](J0[b[2]]); return len(sub(t, J0[b[1]])) + len(sub(u, J0[b[2]])) > 1.0; });
  // mesh
  const step = opts.step || 4, gw = Math.ceil(w / step) + 1, gh = Math.ceil(h / step) + 1;
  const verts = new Float32Array(gw * gh * 2), uvs = new Float32Array(gw * gh * 2), owner = new Int16Array(gw * gh), mo = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const x = Math.min(w, gx * step), y = Math.min(h, gy * step), k = gy * gw + gx;
    const { W, best } = skin(V(x, y), J0, S);
    let px = 0, py = 0, m = 0;
    for (const [bi, wt] of W) { const q = X[bi](V(x, y)); px += q.x * wt; py += q.y * wt; if (moved[bi]) m += wt; }
    verts[k * 2] = px; verts[k * 2 + 1] = py; uvs[k * 2] = x / w; uvs[k * 2 + 1] = y / h; owner[k] = best; mo[k] = m;
  }
  // per-pixel moved ownership (bilinear from the grid)
  const moP = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / step, fy = y / step, ix = Math.min(gw - 2, Math.floor(fx)), iy = Math.min(gh - 2, Math.floor(fy)), ax = fx - ix, ay = fy - iy, k = iy * gw + ix;
    moP[y * w + x] = (mo[k] * (1 - ax) + mo[k + 1] * ax) * (1 - ay) + (mo[k + gw] * (1 - ax) + mo[k + gw + 1] * ax) * ay;
  }
  const sst = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mkTex = alphaFn => { const tc = document.createElement('canvas'); tc.width = w; tc.height = h; const tx = tc.getContext('2d');
    tx.drawImage(img, 0, 0); const id = tx.getImageData(0, 0, w, h);
    for (let i = 0; i < w * h; i++) id.data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, alphaFn(i))));
    tx.putImageData(id, 0, 0); return tc; };
  const texStatic = mkTex(i => mask[i] * (1 - sst(0.2, 0.5, moP[i])));
  const texMoved = mkTex(i => mask[i] * sst(0.2, 0.5, moP[i]));
  // triangles; for the moved layer drop triangles that bridge unrelated bones (prevents smearing where a hand touches a thigh)
  const related = (a, b) => a === b || PARENT[a] === b || PARENT[b] === a;
  const trisAll = [], trisMoved = [];
  for (let gy = 0; gy < gh - 1; gy++) for (let gx = 0; gx < gw - 1; gx++) {
    const a = gy * gw + gx, b = a + 1, c = a + gw, d = c + 1;
    for (const t of [[a, b, c], [b, d, c]]) {
      trisAll.push(t);
      if (mo[t[0]] + mo[t[1]] + mo[t[2]] < 0.05) continue;
      const o = t.map(k => owner[k]);
      if (related(o[0], o[1]) && related(o[1], o[2]) && related(o[0], o[2])) trisMoved.push(t);
    }
  }
  const layerStatic = glRender(texStatic, w, h, verts, uvs, trisAll);
  const layerMoved = glRender(texMoved, w, h, verts, uvs, trisMoved);
  const tx = texStatic.getContext('2d');
  // hole = original person pixels that belong to moved bones, dilated
  const holeSrc = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i] > 0.2 && moP[i] > 0.2) holeSrc[i] = 1;
  const dil = opts.dilate ?? Math.max(4, Math.round(S * 0.04));
  const hole = dilate(holeSrc, w, h, dil);
  // avoid copying person pixels into the background fill
  const avoid = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (mask[i] > 0.3) avoid[i] = 1;
  const rgb = new Float32Array(w * h * 3); const od = tx.getImageData(0, 0, w, h);
  const orig = img.getContext ? img.getContext('2d').getImageData(0, 0, w, h) : (() => { const cc = document.createElement('canvas'); cc.width = w; cc.height = h; const x2 = cc.getContext('2d'); x2.drawImage(img, 0, 0); return x2.getImageData(0, 0, w, h); })();
  for (let i = 0; i < w * h; i++) { rgb[i * 3] = orig.data[i * 4]; rgb[i * 3 + 1] = orig.data[i * 4 + 1]; rgb[i * 3 + 2] = orig.data[i * 4 + 2]; }
  const t0 = performance.now();
  const filled = opts.noInpaint ? rgb : opts.fill === 'patch' ? inpaint(rgb, hole, w, h, opts.avoidPerson ? avoid : null, opts) : await lamaFill(rgb, hole, w, h, opts.onProgress).catch(e => { console.warn('lama failed, using built-in fill', e); return inpaint(rgb, hole, w, h, avoid, opts); });
  const tInp = performance.now() - t0;
  // composite: background plate (filled) -> static layer -> moved layer
  const out = document.createElement('canvas'); out.width = w; out.height = h; const ox = out.getContext('2d');
  const bg = ox.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { bg.data[i * 4] = filled[i * 3]; bg.data[i * 4 + 1] = filled[i * 3 + 1]; bg.data[i * 4 + 2] = filled[i * 3 + 2]; bg.data[i * 4 + 3] = 255; }
  ox.putImageData(bg, 0, 0);
  ox.drawImage(layerStatic, 0, 0); ox.drawImage(layerMoved, 0, 0);
  return { canvas: out, hole, tInp, layerMoved, layerStatic };
}

export function dilate(m, w, h, r) {
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; t[y * w + x] = x - last <= r ? 1 : 0; }
    last = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) t[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (t[y * w + x]) last = y; o[y * w + x] = y - last <= r ? 1 : 0; }
    last = 1e9; for (let y = h - 1; y >= 0; y--) { if (t[y * w + x]) last = y; if (last - y <= r) o[y * w + x] = 1; } }
  return o;
}
