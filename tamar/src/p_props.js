/* ================= puffs (breath, dust) ================= */
function puffTex() {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const px = S / 2 + (Math.random() - 0.5) * S * 0.35, py = S / 2 + (Math.random() - 0.5) * S * 0.3, r = S * (0.18 + Math.random() * 0.16);
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const PUFF = puffTex();
const puffs = Array.from({ length: 40 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; scene.add(s); return { s, life: 0, max: 1, v: new THREE.Vector3(), g0: 0.1, g1: 0.4 };
});
let puffI = 0;
function puff(at, vel, size0, size1, life, color = '#ffffff', op = 0.8) {
  const p = puffs[puffI]; puffI = (puffI + 1) % puffs.length;
  p.s.position.copy(at); p.v.copy(vel); p.g0 = size0; p.g1 = size1; p.life = p.max = life; p.op = op; p.s.material.color.set(color); p.s.visible = true;
}
function stepPuffs(dt) {
  puffs.forEach(p => {
    if (p.life <= 0) { p.s.visible = false; return; }
    p.life -= dt; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - 1.5 * dt);
    const k = 1 - p.life / p.max; p.s.scale.setScalar(lerp(p.g0, p.g1, Math.sqrt(k)));
    p.s.material.opacity = p.op * Math.sin(Math.min(1, k * 1.2) * Math.PI) ;
  });
}

/* ================= heart balloon ================= */
const balloon = new THREE.Group(); scene.add(balloon);
const balloonMat = new THREE.MeshPhysicalMaterial({ color: '#c8002e', roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#3a000f', emissiveIntensity: 0.4, envMapIntensity: 0.5 });
const heartMesh = new THREE.Mesh(balloonGeo, balloonMat); heartMesh.castShadow = true; balloon.add(heartMesh);
{ const knot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.06, 16), balloonMat); knot.position.set(0, -0.475, 0); knot.rotation.x = Math.PI; balloon.add(knot); }
let nameMat;
function makeName() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d');
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '290px "Secular One", "Varela Round", sans-serif';
  x.shadowColor = 'rgba(110,0,30,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 8; x.fillStyle = '#fff6f8'; x.fillText(NAME, 512, 270);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  nameMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const pg = new THREE.PlaneGeometry(0.66, 0.33, 40, 20), pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, pillowZ(pp.getX(i), pp.getY(i) + 0.06) + 0.006);
  const pl = new THREE.Mesh(pg, nameMat); pl.position.set(0, 0.06, 0); balloon.add(pl);
}

const stringMat = new THREE.MeshStandardMaterial({ color: '#f4ecee', roughness: 0.6 });
const STR_T = 24, STR_R = 5;
const stringGeo = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, -1.6, 0)), STR_T, 0.006, STR_R);
const stringMesh = new THREE.Mesh(stringGeo, stringMat); stringMesh.frustumCulled = false; balloon.add(stringMesh);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const strCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
const _sp = new THREE.Vector3(), _st = new THREE.Vector3(), _sn = new THREE.Vector3(), _sb = new THREE.Vector3(), _X = new THREE.Vector3(1, 0, 0);
function updateString(e, t) { // bend the same tube in place: no new geometry each frame
  const P4 = strCurve.points; P4[0].set(0, -0.5, 0); P4[3].copy(e);
  P4[1].copy(P4[0]).lerp(e, 0.33).x += Math.sin(t * 2.1) * 0.05; P4[2].copy(P4[0]).lerp(e, 0.66); P4[2].x += Math.sin(t * 2.1 + 1.3) * 0.07; P4[2].y -= 0.03;
  const pos = stringGeo.attributes.position, nor = stringGeo.attributes.normal;
  for (let i = 0; i <= STR_T; i++) {
    strCurve.getPoint(i / STR_T, _sp); strCurve.getTangent(i / STR_T, _st);
    _sn.crossVectors(_st, _X).normalize(); _sb.crossVectors(_st, _sn);
    for (let j = 0; j <= STR_R; j++) {
      const a = j / STR_R * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), k = i * (STR_R + 1) + j;
      nor.setXYZ(k, cx * _sn.x + cy * _sb.x, cx * _sn.y + cy * _sb.y, cx * _sn.z + cy * _sb.z);
      pos.setXYZ(k, _sp.x + 0.006 * nor.getX(k), _sp.y + 0.006 * nor.getY(k), _sp.z + 0.006 * nor.getZ(k));
    }
  }
  pos.needsUpdate = nor.needsUpdate = true;
}

/* ================= heart sparkle particles ================= */
const PN = 90;
const parts = new THREE.InstancedMesh(smallHeartGeo, new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }), PN);
parts.frustumCulled = false; scene.add(parts);
const SP = Array.from({ length: PN }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), s: 0.1, g: -2 }));
const PCOL = ['#e8123f', '#ff4f7d', '#ff8fb0', '#ffffff', '#ff2d62'].map(c => new THREE.Color(c));
SP.forEach((_, i) => parts.setColorAt(i, PCOL[i % PCOL.length]));
let pi = 0;
function emit(at, n, speed, size, grav = -2.2, life = 1.6, up = 0.6) {
  for (let k = 0; k < n; k++) {
    const q = SP[pi]; pi = (pi + 1) % PN;
    q.p.copy(at); q.v.set(Math.random() - 0.5, Math.random() * up + (1 - up) * (Math.random() - 0.5), Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random() * 0.7));
    q.r.set(Math.random() * 0.6, Math.random() * 6, (Math.random() - 0.5) * 0.6); q.rv.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2);
    q.s = size * (0.6 + Math.random() * 0.8); q.g = grav; q.life = q.max = life * (0.7 + Math.random() * 0.6);
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
function stepParts(dt) {
  SP.forEach((q, i) => {
    if (q.life > 0) {
      q.life -= dt; q.v.y += q.g * dt; q.v.multiplyScalar(1 - 1.2 * dt); q.p.addScaledVector(q.v, dt);
      q.r.x += q.rv.x * dt; q.r.y += q.rv.y * dt; q.r.z += q.rv.z * dt;
      const k = q.life / q.max, sc = q.s * Math.min(1, k * 3) * Math.min(1, (1 - k) * 8 + 0.2);
      _m.compose(q.p, _q.setFromEuler(q.r), _s.setScalar(Math.max(sc, 0.0001)));
    } else _m.compose(q.p, _q.identity(), _s.setScalar(0.0001));
    parts.setMatrixAt(i, _m);
  });
  parts.instanceMatrix.needsUpdate = true;
}

/* ================= glowing point clouds (fireworks + cloud letters) ================= */
const pointScale = { value: 1 };
function glowPoints(N, blending, soft) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending, uniforms: { uScale: pointScale, uTex: { value: soft ? PUFF : null } },
    vertexShader: `attribute vec3 aCol; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
      void main(){ vC = aCol; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: soft
      ? `uniform sampler2D uTex; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA * 1.6); }`
      : `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a *= a; gl_FragColor = vec4(vC * a * vA, 1.0); }`
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  return { pts, g, pos, col, size, alpha, N };
}

// fireworks
const FW = glowPoints(mobile ? 4500 : 7000, THREE.AdditiveBlending, false);
const fwV = new Float32Array(FW.N * 3), fwLife = new Float32Array(FW.N), fwMax = new Float32Array(FW.N), fwBase = new Float32Array(FW.N * 3), fwTw = new Float32Array(FW.N);
let fwI = 0;
const rockets = [];
const FWC = [['#ff3b6b', '#ffd0dc'], ['#ffc94a', '#fff3c4'], ['#ff6fd1', '#ffe0f6'], ['#7fd6ff', '#e8f8ff'], ['#ffffff', '#ffe9c8'], ['#ff5a36', '#ffd6a6'], ['#c98bff', '#f1e2ff']].map(a => a.map(c => new THREE.Color(c)));
function spark(p, v, c, life, size, tw = 0) {
  const i = fwI; fwI = (fwI + 1) % FW.N;
  FW.pos.set([p.x, p.y, p.z], i * 3); fwV.set([v.x, v.y, v.z], i * 3);
  fwBase.set([c.r * 2.4, c.g * 2.4, c.b * 2.4], i * 3); fwLife[i] = fwMax[i] = life; FW.size[i] = size; fwTw[i] = tw;
}
function launch(heartShaped = false) {
  const x = (Math.random() - 0.5) * (F.portrait ? 16 : 40), z = -34 - Math.random() * 10;
  rockets.push({ p: new THREE.Vector3(x, 1.5, z), v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 16 + Math.random() * 4, 0), fuse: 1.0 + Math.random() * 0.35, heart: heartShaped, c: FWC[(Math.random() * FWC.length) | 0] });
  sfx2('launch');
}
function burst(r) {
  const [c1, c2] = r.heart ? [new THREE.Color('#ff2a5f'), new THREE.Color('#ffc2d4')] : r.c, n = r.heart ? 260 : 170 + ((Math.random() * 80) | 0);
  const cc = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let v;
    if (r.heart) {
      const a = (i / n) * Math.PI * 2, hx = 16 * Math.sin(a) ** 3, hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      v = new THREE.Vector3(hx, hy + 2, (Math.random() - 0.5) * 2).multiplyScalar(0.42 * (0.96 + Math.random() * 0.08));
    } else v = new THREE.Vector3().randomDirection().multiplyScalar(6 + Math.random() * 3.5);
    cc.copy(c1).lerp(c2, Math.random() * 0.6);
    spark(r.p, v, cc, 1.7 + Math.random() * 0.9, 0.42 + Math.random() * 0.25, Math.random() < 0.35 ? 1 : 0);
  }
  for (let i = 0; i < 30; i++) spark(r.p, new THREE.Vector3().randomDirection().multiplyScalar(2), new THREE.Color('#fff6e0'), 0.35, 1.2);
  sfx2('boom', Math.max(0.4, 1 - Math.abs(r.p.x) / 20));
}
function stepFireworks(dt) {
  for (let k = rockets.length - 1; k >= 0; k--) {
    const r = rockets[k]; r.fuse -= dt; r.v.y -= 6 * dt; r.p.addScaledVector(r.v, dt);
    spark(r.p, new THREE.Vector3((Math.random() - 0.5) * 0.4, -1 - Math.random(), (Math.random() - 0.5) * 0.4), new THREE.Color('#ffcf8a'), 0.5, 0.25);
    if (r.fuse <= 0) { burst(r); rockets.splice(k, 1); }
  }
  for (let i = 0; i < FW.N; i++) {
    if (fwLife[i] <= 0) { FW.alpha[i] = 0; continue; }
    fwLife[i] -= dt;
    const i3 = i * 3, drag = 1 - 1.6 * dt;
    fwV[i3] *= drag; fwV[i3 + 1] = fwV[i3 + 1] * drag - 3.2 * dt; fwV[i3 + 2] *= drag;
    FW.pos[i3] += fwV[i3] * dt; FW.pos[i3 + 1] += fwV[i3 + 1] * dt; FW.pos[i3 + 2] += fwV[i3 + 2] * dt;
    const k = fwLife[i] / fwMax[i];
    let a = Math.min(1, k * 2.2) * Math.min(1, (1 - k) * 25 + 0.3);
    if (fwTw[i] && k < 0.6) a *= 0.4 + 0.6 * (Math.sin(clockT * 40 + i) > 0 ? 1 : 0.1);
    FW.alpha[i] = Math.max(0, a);
    FW.col[i3] = fwBase[i3]; FW.col[i3 + 1] = fwBase[i3 + 1] * (0.75 + 0.25 * k); FW.col[i3 + 2] = fwBase[i3 + 2] * (0.6 + 0.4 * k);
  }
  ['position', 'aCol', 'aAlpha', 'aSize'].forEach(n => FW.g.attributes[n].needsUpdate = true);
}

// "אוהב, בעלך" written in the sky with soft clouds
const SKY_TEXT = 'אוהב, בעלך';
let CL = null, clTarget = null, clStart = null, clSeed = null, glowMat = null;
const CL_CENTER = new THREE.Vector3(0, 17, -30);
let CL_W = 17;
function buildCloudText() {
  CL_W = F.portrait ? 17 : 23;
  const W = 1600, H = 420, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '270px "Secular One", "Varela Round", sans-serif';
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 10; x.lineJoin = 'round';
  x.fillText(SKY_TEXT, W / 2 + 70, H / 2 + 10); x.strokeText(SKY_TEXT, W / 2 + 70, H / 2 + 10);
  const tw = x.measureText(SKY_TEXT).width;
  // a little heart at the end of the line (left side in Hebrew)
  { const hx = W / 2 + 70 - tw / 2 - 110, hy = H / 2 + 6; x.save(); x.translate(hx, hy); x.scale(5.2, 5.2); x.beginPath(); x.moveTo(0, 8); x.bezierCurveTo(-14, -2, -10, -14, 0, -6); x.bezierCurveTo(10, -14, 14, -2, 0, 8); x.fill(); x.restore(); }
  const d = x.getImageData(0, 0, W, H).data, pts = [];
  const step = mobile ? 6 : 5;
  for (let y = 0; y < H; y += step) for (let i = 0; i < W; i += step) if (d[(y * W + i) * 4 + 3] > 140) pts.push([i + (Math.random() - 0.5) * step, y + (Math.random() - 0.5) * step]);
  const s = CL_W / W;
  CL = glowPoints(pts.length, THREE.NormalBlending, true);
  clTarget = new Float32Array(pts.length * 3); clStart = new Float32Array(pts.length * 3); clSeed = new Float32Array(pts.length);
  const pinkA = new THREE.Color('#ffd9e6'), pinkB = new THREE.Color('#ffffff'), c = new THREE.Color();
  pts.forEach(([px, py], i) => {
    const tx = CL_CENTER.x + (px - W / 2) * s, ty = CL_CENTER.y - (py - H / 2) * s, tz = CL_CENTER.z + (Math.random() - 0.5) * 0.6;
    clTarget.set([tx, ty, tz], i * 3);
    const r = 7 + Math.random() * 10, a = Math.random() * Math.PI * 2;
    clStart.set([tx * 2.2 + Math.cos(a) * r, ty + Math.sin(a) * r * 0.5 - 3, tz - 6 - Math.random() * 10], i * 3);
    clSeed[i] = Math.random();
    c.copy(pinkA).lerp(pinkB, Math.random()).multiplyScalar(1.25 + (1 - py / H) * 0.35);
    CL.col.set([c.r, c.g, c.b], i * 3); CL.size[i] = (0.34 + Math.random() * 0.3) * CL_W / 17;
  });
  ['aCol', 'aSize'].forEach(n => CL.g.attributes[n].needsUpdate = true);
  // soft glow behind the letters so they read from far away
  const gc = document.createElement('canvas'); gc.width = W; gc.height = H; const gx = gc.getContext('2d');
  gx.filter = 'blur(18px)'; gx.drawImage(cv, 0, 0);
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace;
  glowMat = new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb3cc', fog: false });
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(CL_W, CL_W * H / W), glowMat); gp.position.copy(CL_CENTER).add(new THREE.Vector3(0, 0, -0.8)); scene.add(gp);
}
function stepCloudText(t) {
  if (!CL) return;
  const n = CL.alpha.length;
  for (let i = 0; i < n; i++) {
    const sd = clSeed[i], u = clamp((t - sd * 1.4) / 3.2, 0, 1), e = 1 - Math.pow(1 - u, 3), i3 = i * 3;
    const wob = Math.sin(clockT * 0.6 + sd * 30) * 0.08;
    CL.pos[i3] = lerp(clStart[i3], clTarget[i3], e) + wob;
    CL.pos[i3 + 1] = lerp(clStart[i3 + 1], clTarget[i3 + 1], e) + Math.cos(clockT * 0.5 + sd * 20) * 0.06;
    CL.pos[i3 + 2] = lerp(clStart[i3 + 2], clTarget[i3 + 2], e);
    CL.alpha[i] = t <= 0 ? 0 : sm(0, 0.35, u) * 0.5;
  }
  ['position', 'aAlpha'].forEach(k => CL.g.attributes[k].needsUpdate = true);
  glowMat.opacity = sm(2.2, 4.2, t) * 0.7;
}


/* ================= scroll: the words are revealed on the GPU, no texture uploads while writing ================= */
const SCW = 0.92, SCH = 0.6;
const scroll = new THREE.Group(); bear.add(scroll); scroll.position.set(0, 0.84, 0.46); scroll.visible = false;
const paperGeo = new THREE.PlaneGeometry(SCW, SCH, 24, 1);
{ const p = paperGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (SCW / 2); p.setZ(i, -0.05 * x * x); } paperGeo.computeVertexNormals(); }
const inkU = { uInk: { value: null }, uF: { value: new THREE.Vector3() }, uX0: { value: new THREE.Vector3() }, uX1: { value: new THREE.Vector3() } };
const paperMat = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
paperMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, inkU);
  sh.fragmentShader = 'uniform sampler2D uInk; uniform vec3 uF, uX0, uX1;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 iv = vMapUv; float yy = 1.0 - iv.y;
      float f = yy < 0.404 ? uF.x : (yy < 0.629 ? uF.y : uF.z);
      float x0 = yy < 0.404 ? uX0.x : (yy < 0.629 ? uX0.y : uX0.z);
      float x1 = yy < 0.404 ? uX1.x : (yy < 0.629 ? uX1.y : uX1.z);
      float edge = x1 - (x1 - x0) * f;
      float vis = smoothstep(edge - 0.004, edge + 0.014, iv.x) * step(0.001, f);
      vec4 ink = texture2D(uInk, iv);
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a * vis); }`);
};
const paper = new THREE.Mesh(paperGeo, paperMat); paper.castShadow = true; scroll.add(paper);
const rodMat = new THREE.MeshPhysicalMaterial({ color: '#8a4b26', roughness: 0.45, clearcoat: 0.6 });
const knobMat = new THREE.MeshPhysicalMaterial({ color: '#e7b74a', roughness: 0.3, metalness: 0.7 });
const rods = [1, -1].map(sd => {
  const g = new THREE.Group(); scroll.add(g);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, SCW + 0.08, 20), rodMat); r.rotation.z = Math.PI / 2; r.position.z = -0.045; g.add(r);
  [-1, 1].forEach(k => { const kb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), knobMat); kb.position.set(k * (SCW / 2 + 0.06), 0, -0.045); g.add(kb); });
  g.children.forEach(c => c.castShadow = true); return g;
});
const LINES = [
  { t: 'תמר,', font: '700 168px "Amatic SC", "Secular One", sans-serif', col: '#c8102e', y: 190 },
  { t: 'את האישה הכי', font: '700 138px "Amatic SC", "Secular One", sans-serif', col: '#4a2318', y: 345 },
  { t: 'מיוחדת בעולם', font: '700 138px "Amatic SC", "Secular One", sans-serif', col: '#4a2318', y: 490 }
];
let inkLens = [1, 1, 1];
function buildPaper() {
  const base = document.createElement('canvas'); base.width = 1024; base.height = 668;
  const x = base.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 668); g.addColorStop(0, '#f3e3c4'); g.addColorStop(0.5, '#fbf2de'); g.addColorStop(1, '#efdcb8');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 668);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${150 + Math.random() * 60},${110 + Math.random() * 40},60,${Math.random() * 0.06})`; x.fillRect(Math.random() * 1024, Math.random() * 668, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  const v = x.createRadialGradient(512, 334, 250, 512, 334, 640); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(120,70,20,.22)'); x.fillStyle = v; x.fillRect(0, 0, 1024, 668);
  x.strokeStyle = 'rgba(200,16,46,.55)'; x.lineWidth = 4; x.strokeRect(40, 46, 944, 576); x.lineWidth = 1.5; x.strokeRect(52, 58, 920, 552);
  const hh = (c, cx, cy, s) => { c.save(); c.translate(cx, cy); c.scale(s, s); c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-14, -2, -10, -14, 0, -6); c.bezierCurveTo(10, -14, 14, -2, 0, 8); c.fillStyle = '#d81b45'; c.fill(); c.restore(); };
  [[78, 84], [946, 84], [78, 584], [946, 584]].forEach(([a, b]) => hh(x, a, b, 1.3));
  const ink = document.createElement('canvas'); ink.width = 1024; ink.height = 668; const y = ink.getContext('2d');
  LINES.forEach((L, i) => {
    y.direction = 'rtl'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.font = L.font; y.fillStyle = L.col;
    y.shadowColor = 'rgba(80,30,10,.18)'; y.shadowBlur = 2; y.fillText(L.t, 512, L.y); y.shadowBlur = 0;
    const w = y.measureText(L.t).width; let x0 = 512 - w / 2 - 10; const x1 = 512 + w / 2 + 10;
    if (i === 2) { hh(y, x0 - 44, L.y - 4, 3.2); x0 -= 80; }
    inkU.uX0.value.setComponent(i, x0 / 1024); inkU.uX1.value.setComponent(i, x1 / 1024); inkLens[i] = L.t.length + (i === 2 ? 2 : 0);
  });
  const tb = new THREE.CanvasTexture(base), ti = new THREE.CanvasTexture(ink); tb.colorSpace = ti.colorSpace = THREE.SRGBColorSpace; tb.anisotropy = ti.anisotropy = 8;
  paperMat.map = tb; inkU.uInk.value = ti; paperMat.needsUpdate = true;
}
function setInk(p) { // p in [0,1]: how much has been written; returns [line, progress in line]
  let budget = p * (inkLens[0] + inkLens[1] + inkLens[2]), li = 0, lf = 0;
  for (let i = 0; i < 3; i++) { const f = clamp(budget / inkLens[i], 0, 1); inkU.uF.value.setComponent(i, f); if (f > 0 && f < 1) { li = i; lf = f; } if (f >= 1) { li = i; lf = 1; } budget -= inkLens[i]; }
  return [li, lf];
}

/* ================= post ================= */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.16, 0.45, 1.1);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ================= framing ================= */
let F = {};
function frame() {
  const a = innerWidth / innerHeight, portrait = a < 1;
  camera.fov = portrait ? clamp(52 + (0.75 - a) * 22, 48, 64) : clamp(44 - (a - 1) * 8, 34, 44);
  camera.aspect = a; camera.updateProjectionMatrix();
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fitW = (w, d0) => Math.max(d0, (w / 2) / (tanH * a));
  F = {
    portrait, a,
    pant: fitW(1.6, 3.0), bow: fitW(1.3, 2.4),
    scrollD: Math.max(fitW(SCW + 0.3, 0), (1.35 / 2) / tanH) + 0.46,
    night: fitW(3.2, 7.2),
    hPos: new THREE.Vector3(portrait ? 1.5 : 3.6, portrait ? 4.6 : 4.4, -6.5), hScale: portrait ? 2.6 : 3.0,
    nPos: new THREE.Vector3(portrait ? 1.9 : 4.6, portrait ? 3.0 : 3.4, portrait ? -2.5 : -5)
  };
  pointScale.value = innerHeight * renderer.getPixelRatio() / (2 * tanH);
}
frame();
