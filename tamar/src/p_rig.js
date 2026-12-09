/* ================= materials ================= */
const M = {
  fur: plush('#c58650', '#ffd7ab'), cream: plush('#f2d3ad', '#fff2df'), pink: plush('#f3a1a3', '#ffd9de'),
  nose: new THREE.MeshPhysicalMaterial({ color: '#2a1913', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2 }),
  eye: new THREE.MeshPhysicalMaterial({ color: '#0b0706', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
  glint: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  thread: new THREE.MeshStandardMaterial({ color: '#3a2219', roughness: 0.9 }),
  bow: new THREE.MeshPhysicalMaterial({ color: '#d0123a', roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#ff86a3'), sheenRoughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  blush: new THREE.MeshStandardMaterial({ color: '#ff7f99', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }),
  heartPatch: plush('#ff6f93', '#ffc4d3'),
  mouth: new THREE.MeshStandardMaterial({ color: '#5a1424', roughness: 0.6 }),
  tongue: new THREE.MeshPhysicalMaterial({ color: '#ff6d86', roughness: 0.35, clearcoat: 0.6 }),
  sweat: new THREE.MeshPhysicalMaterial({ color: '#cfeeff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 })
};
const SPH = new THREE.SphereGeometry(1, 40, 28);
function ball(mat, sx, sy, sz, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(SPH, mat); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
function capsule(mat, r, len, parent, y) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 10, 20), mat); o.position.y = y; o.castShadow = o.receiveShadow = true; parent.add(o); return o; }

/* ================= teddy bear rig (hips, knees, ankles, shoulders, elbows) ================= */
const bear = new THREE.Group(); scene.add(bear);
const rig = new THREE.Group(); bear.add(rig);
const torso = new THREE.Group(); torso.position.y = 0.4; rig.add(torso);
ball(M.fur, 0.4, 0.44, 0.34, 0, 0.3, 0, torso);
ball(M.cream, 0.28, 0.3, 0.13, 0, 0.27, 0.225, torso);
{ const hp = new THREE.Mesh(smallHeartGeo, M.heartPatch); hp.scale.setScalar(0.16); hp.position.set(0, 0.3, 0.352); hp.rotation.x = -0.1; hp.castShadow = true; torso.add(hp); }
const LEGS = [-1, 1].map(sd => {
  const hip = new THREE.Group(); hip.position.set(sd * 0.17, 0.42, 0); rig.add(hip);
  capsule(M.fur, 0.12, 0.06, hip, -0.09);
  const knee = new THREE.Group(); knee.position.y = -0.17; hip.add(knee);
  capsule(M.fur, 0.108, 0.05, knee, -0.075);
  const ankle = new THREE.Group(); ankle.position.y = -0.16; knee.add(ankle);
  ball(M.fur, 0.13, 0.085, 0.17, 0, -0.025, 0.055, ankle);
  ball(M.cream, 0.085, 0.062, 0.03, 0, -0.02, 0.205, ankle, -0.35);
  return { sd, hip, knee, ankle };
});
const L1 = 0.24, L2 = 0.25, DOWN = new THREE.Vector3(0, -1, 0);
const ARMS = [-1, 1].map(sd => {
  const sh = new THREE.Group(); sh.position.set(sd * 0.36, 0.55, 0.03); torso.add(sh);
  const up = new THREE.Group(); sh.add(up);
  capsule(M.fur, 0.094, 0.11, up, -0.11);
  const el = new THREE.Group(); el.position.y = -L1; up.add(el);
  capsule(M.fur, 0.087, 0.1, el, -0.11);
  ball(M.cream, 0.088, 0.088, 0.078, 0, -L2, 0.012, el);
  return { sd, sh, up, el, S: sh.position.clone() };
});
const bowG = new THREE.Group(); bowG.position.set(0, 0.62, 0.27); torso.add(bowG);
const bowT = new THREE.Group(); bowT.rotation.x = -0.25; bowG.add(bowT);
ball(M.bow, 0.12, 0.075, 0.05, -0.11, 0.01, 0, bowT, 0, 0.3, 0.35); ball(M.bow, 0.12, 0.075, 0.05, 0.11, 0.01, 0, bowT, 0, -0.3, -0.35);
ball(M.bow, 0.045, 0.05, 0.04, 0, 0, 0.03, bowT);
ball(M.bow, 0.03, 0.09, 0.02, -0.05, -0.1, 0, bowT, 0, 0, -0.35); ball(M.bow, 0.03, 0.09, 0.02, 0.05, -0.1, 0, bowT, 0, 0, 0.35);
const head = new THREE.Group(); head.position.set(0, 0.66, 0); torso.add(head);
const HY = 0.25;
ball(M.fur, 0.4, 0.365, 0.36, 0, HY, 0.02, head);
const ears = [-1, 1].map(sd => {
  const g = new THREE.Group(); g.position.set(sd * 0.26, HY + 0.24, -0.03); g.rotation.z = -sd * 0.35; head.add(g);
  ball(M.fur, 0.155, 0.145, 0.085, sd * 0.015, 0.06, 0, g); ball(M.pink, 0.095, 0.09, 0.035, sd * 0.01, 0.055, 0.065, g);
  return g;
});
ball(M.cream, 0.175, 0.13, 0.135, 0, HY - 0.085, 0.31, head);
ball(M.nose, 0.068, 0.05, 0.046, 0, HY - 0.035, 0.435, head);
const eyes = [];
[-1, 1].forEach(sd => {
  const eg = new THREE.Group(); eg.position.set(sd * 0.135, HY + 0.06, 0.33); head.add(eg); eyes.push(eg);
  ball(M.eye, 0.05, 0.056, 0.045, 0, 0, 0, eg);
  const gl = new THREE.Mesh(SPH, M.glint); gl.scale.setScalar(0.013); gl.position.set(0.016, 0.02, 0.042); eg.add(gl);
  const gl2 = new THREE.Mesh(SPH, M.glint); gl2.scale.setScalar(0.006); gl2.position.set(-0.015, -0.018, 0.043); eg.add(gl2);
  const bl = ball(M.blush, 0.07, 0.042, 0.03, sd * 0.215, HY - 0.07, 0.29, head); bl.castShadow = false;
});
{ const path = (pts, r = 0.0065) => head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 20, r, 6), M.thread));
  const y0 = HY - 0.085;
  path([[0, y0 + 0.02, 0.442], [0, y0 - 0.005, 0.445], [0, y0 - 0.03, 0.441]]);
  path([[-0.07, y0 - 0.01, 0.42], [-0.04, y0 - 0.042, 0.436], [0, y0 - 0.03, 0.443], [0.04, y0 - 0.042, 0.436], [0.07, y0 - 0.01, 0.42]]); }
const mouth = new THREE.Group(); mouth.position.set(0, HY - 0.15, 0.415); head.add(mouth);
ball(M.mouth, 0.05, 0.042, 0.022, 0, 0, 0, mouth); ball(M.tongue, 0.032, 0.02, 0.014, 0, -0.016, 0.01, mouth);
mouth.scale.y = 0.001;
const sweat = new THREE.Mesh(SPH, M.sweat); sweat.scale.set(0.022, 0.032, 0.022); head.add(sweat); sweat.visible = false;
const mouthWorld = new THREE.Object3D(); mouthWorld.position.set(0, HY - 0.15, 0.5); head.add(mouthWorld);
const temple = new THREE.Object3D(); temple.position.set(0.37, HY + 0.07, 0.12); head.add(temple);

/* two-bone IK: put the paw at a point (torso space), elbow bending toward a pole */
const _d = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3(), _iq = new THREE.Quaternion();
function solveArm(A, target, pole) {
  _d.subVectors(target, A.S); let d = _d.length();
  const st = clamp(d / ((L1 + L2) * 0.97), 1, 1.16), l1 = L1 * st, l2 = L2 * st;
  d = clamp(d, Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.985);
  _d.normalize();
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  _n.crossVectors(_d, pole); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0); _n.normalize();
  _e.copy(_d).applyAxisAngle(_n, a);
  A.up.quaternion.setFromUnitVectors(DOWN, _e); A.up.scale.setScalar(st);
  _f.copy(A.S).addScaledVector(_e, l1); _f.subVectors(target, _f).normalize().applyQuaternion(_iq.copy(A.up.quaternion).invert());
  A.el.quaternion.setFromUnitVectors(DOWN, _f);
}

/* ================= the course props: log, stone wall, stream with stepping stones ================= */
const gAt = v => ground(v.x, v.z);
function rockGeo(seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(0.82 + 0.3 * fbm(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3, 3)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const WALL_TOP = gAt(F_WALL.c) + 0.92;
{ // a dry-stone wall across the course
  const geo = rockGeo(3.1), N = 170, stones = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), N);
  const basis = new THREE.Matrix4().makeBasis(F_WALL.n, new THREE.Vector3(0, 1, 0), F_WALL.t.clone().negate());
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), v = new THREE.Vector3();
  let k = 0, seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rows = [[0.06, 0.15, 0.2], [0.29, 0.13, 0.19], [0.5, 0.12, 0.18], [0.7, 0.11, 0.17], [0.86, 0.07, 0.21]];
  rows.forEach(([y, hy, hw], ri) => {
    for (let x = -2.85 + rnd() * hw; x < 2.85 && k < N;) {
      const w = hw * (0.6 + rnd() * 0.9); x += w * 0.95;
      v.set(x, WALL_TOP - 0.92 + y, (rnd() - 0.5) * 0.04).applyMatrix4(basis).add(new THREE.Vector3(F_WALL.c.x, 0, F_WALL.c.z));
      e.set((rnd() - 0.5) * 0.35, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.45); q.setFromEuler(e).premultiply(new THREE.Quaternion().setFromRotationMatrix(basis));
      m.compose(v.add(new THREE.Vector3(0, (rnd() - 0.5) * 0.05, 0)), q, new THREE.Vector3(w, hy * (0.75 + rnd() * 0.5), 0.26 + rnd() * 0.04)); stones.setMatrixAt(k, m); x += w * 0.95;
      stones.setColorAt(k, c.setHSL(0.07 + rnd() * 0.06, 0.1 + rnd() * 0.12, 0.2 + rnd() * 0.15).lerp(new THREE.Color('#5f7a3a'), ri === 4 ? rnd() * 0.35 : rnd() * 0.12)); k++;
    }
  });
  stones.count = k; stones.castShadow = stones.receiveShadow = true; scene.add(stones);
  const core = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.86, 0.34), new THREE.MeshStandardMaterial({ color: '#24221d', roughness: 1 }));
  core.position.set(F_WALL.c.x, WALL_TOP - 0.47, F_WALL.c.z); core.quaternion.setFromRotationMatrix(basis); core.receiveShadow = true; scene.add(core);
}
{ // a fallen log
  const bark = document.createElement('canvas'); bark.width = 256; bark.height = 256; const x = bark.getContext('2d');
  x.fillStyle = '#5d3f27'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${30 + Math.random() * 40},${18 + Math.random() * 20},10,${0.3 + Math.random() * 0.4})`; x.lineWidth = 1 + Math.random() * 3; const xx = Math.random() * 256; x.beginPath(); x.moveTo(xx, 0); x.bezierCurveTo(xx + 8, 80, xx - 8, 170, xx + 4, 256); x.stroke(); }
  const ring = document.createElement('canvas'); ring.width = ring.height = 128; const y = ring.getContext('2d');
  y.fillStyle = '#c9a272'; y.fillRect(0, 0, 128, 128); for (let r = 60; r > 2; r -= 5 + Math.random() * 3) { y.strokeStyle = 'rgba(120,80,40,.5)'; y.lineWidth = 1.5; y.beginPath(); y.arc(64, 64, r, 0, 7); y.stroke(); }
  y.strokeStyle = '#4a3020'; y.lineWidth = 8; y.beginPath(); y.arc(64, 64, 60, 0, 7); y.stroke();
  const tb = new THREE.CanvasTexture(bark), tr = new THREE.CanvasTexture(ring); tb.colorSpace = tr.colorSpace = THREE.SRGBColorSpace; tb.wrapS = tb.wrapT = THREE.RepeatWrapping; tb.repeat.set(3, 2);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 2.5, 24, 1), [new THREE.MeshStandardMaterial({ map: tb, roughness: 1 }), new THREE.MeshStandardMaterial({ map: tr, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: tr, roughness: 0.9 })]);
  log.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), F_LOG.n); log.rotateY(0.6);
  log.position.set(F_LOG.c.x, gAt(F_LOG.c) + 0.17, F_LOG.c.z); log.castShadow = log.receiveShadow = true; scene.add(log);
}
const STONES = OB.stones.map(s => { const c = cP(s); return { s, c, top: gAt(c) + 0.13 }; });
const waterMat = new THREE.MeshPhysicalMaterial({ color: '#12303a', roughness: 0.2, metalness: 0, envMapIntensity: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.12, normalScale: new THREE.Vector2(0.3, 0.3) });
{ // the stream
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), img = x.createImageData(256, 256);
  const hgt = (i, j) => fbm(i / 24, j / 24, 4);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const dx = hgt(i + 1, j) - hgt(i - 1, j), dy = hgt(i, j + 1) - hgt(i, j - 1), o = (j * 256 + i) * 4;
    img.data[o] = 128 + dx * 500; img.data[o + 1] = 128 + dy * 500; img.data[o + 2] = 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const nt = new THREE.CanvasTexture(cv); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(2, 10); waterMat.normalMap = nt;
  const NX = 6, NY = 90, pos = [], uv = [], idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const b = -11.5 + 23 * j / NY, a = streamBend(b) + (i / NX - 0.5) * 2.75;
    const px = F_STR.c.x + F_STR.t.x * a + F_STR.n.x * b, pz = F_STR.c.z + F_STR.t.z * a + F_STR.n.z * b;
    pos.push(px, ground(px, pz) + 0.03, pz); uv.push(i / NX, j / NY);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const water = new THREE.Mesh(g, waterMat); water.receiveShadow = true; scene.add(water);
  // pebbles and reeds on the banks, and the stepping stones
  const peb = new THREE.InstancedMesh(rockGeo(9.3), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), 150);
  const reedGeo = new THREE.ConeGeometry(0.018, 1, 4); reedGeo.translate(0, 0.5, 0);
  const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshStandardMaterial({ color: '#4d6b2a', roughness: 0.8 }), 260);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < 150; i++) {
    const b = -11 + Math.random() * 22, side = Math.random() < 0.5 ? -1 : 1, a = streamBend(b) + side * (1.3 + Math.random() * 0.25);
    const px = F_STR.c.x + F_STR.t.x * a + F_STR.n.x * b, pz = F_STR.c.z + F_STR.t.z * a + F_STR.n.z * b, s = 0.06 + Math.random() * 0.12;
    m.compose(new THREE.Vector3(px, ground(px, pz) + 0.01, pz), q.setFromEuler(e.set(Math.random(), Math.random() * 6, Math.random())), new THREE.Vector3(s * 1.3, s * 0.6, s)); peb.setMatrixAt(i, m);
    peb.setColorAt(i, c.setHSL(0.08, 0.08, 0.38 + Math.random() * 0.25));
  }
  for (let i = 0; i < 260; i++) {
    const b = -11 + Math.random() * 22, side = Math.random() < 0.5 ? -1 : 1, a = streamBend(b) + side * (1.38 + Math.random() * 0.4);
    if (Math.abs(b) < 1.3) { i--; continue; } // keep the crossing clear
    const px = F_STR.c.x + F_STR.t.x * a + F_STR.n.x * b, pz = F_STR.c.z + F_STR.t.z * a + F_STR.n.z * b, h = 0.35 + Math.random() * 0.55;
    m.compose(new THREE.Vector3(px, ground(px, pz), pz), q.setFromEuler(e.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)), new THREE.Vector3(1, h, 1)); reeds.setMatrixAt(i, m);
  }
  peb.castShadow = peb.receiveShadow = true; scene.add(peb, reeds);
  const sg = rockGeo(5.5, 2), sm2 = new THREE.MeshStandardMaterial({ color: '#8d8578', roughness: 0.85, flatShading: true });
  STONES.forEach((S, i) => { const r = new THREE.Mesh(sg, sm2); r.scale.set(0.3, 0.16, 0.27); r.rotation.y = i * 1.7; r.position.set(S.c.x, S.top - 0.13, S.c.z); r.castShadow = r.receiveShadow = true; scene.add(r); });
}
