
/* ================= poses ================= */
const KEYS = ['rootY', 'pitch', 'roll', 'twist', 'hipL', 'hipR', 'kneeL', 'kneeR', 'spread', 'headX', 'headY', 'headZ', 'mouth', 'squash', 'breath',
  'kneesL', 'kneesR', 'wall', 'wipe', 'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'plx', 'ply', 'plz', 'prx', 'pry', 'prz', 'earL', 'earR'];
const newPose = () => { const p = {}; KEYS.forEach(k => p[k] = 0); p.squash = 1; return p; };
const PT = newPose(), PS = newPose(), PX = newPose();
function mix(a, b, w) { if (w <= 0) return; if (w >= 1) { KEYS.forEach(k => a[k] = b[k]); return; } KEYS.forEach(k => a[k] += (b[k] - a[k]) * w); }
function hands(P, x, y, z, x2 = -x, y2 = y, z2 = z) { P.lx = -x; P.ly = y; P.lz = z; P.rx = -x2; P.ry = y2; P.rz = z2; } // mirrored: give the +x hand as (x2..)
function handsSym(P, x, y, z) { P.lx = -x; P.ly = y; P.lz = z; P.rx = x; P.ry = y; P.rz = z; }
function polesSym(P, x, y, z) { P.plx = -x; P.ply = y; P.plz = z; P.prx = x; P.pry = y; P.prz = z; }
function setR(P, x, y, z) { P.rx = x; P.ry = y; P.rz = z; }
function setL(P, x, y, z) { P.lx = x; P.ly = y; P.lz = z; }

function poseIdle(P, t) {
  KEYS.forEach(k => P[k] = 0); P.squash = 1;
  P.breath = Math.sin(t * 2.2) * 0.012; P.pitch = 0.02;
  P.headX = Math.sin(t * 0.9) * 0.03; P.headY = Math.sin(t * 0.5) * 0.06; P.headZ = Math.sin(t * 0.7) * 0.05;
  handsSym(P, 0.5, 0.13, 0.1); polesSym(P, 0.7, 0.1, -0.7);
}
function poseRun(P, ph, k = 1) {
  const s1 = Math.sin(ph), c1 = Math.cos(ph), c2 = Math.cos(2 * ph);
  P.hipL = 0.82 * s1 * k + 0.06; P.hipR = -0.82 * s1 * k + 0.06;
  P.kneeL = 0.18 + 1.4 * Math.pow(Math.max(0, c1), 1.2) * k; P.kneeR = 0.18 + 1.4 * Math.pow(Math.max(0, -c1), 1.2) * k;
  P.rootY = (0.035 - 0.045 * c2) * k; P.squash = 1 - 0.035 * c2 * k;
  P.pitch = 0.24 * k + 0.035 * c2 * k; P.twist = -0.16 * s1 * k; P.roll = 0.05 * s1 * k;
  P.headX = -0.22 * k + 0.06 * Math.cos(2 * ph - 0.9) * k; P.headZ = -P.roll * 0.7; P.headY = 0;
  P.earL = P.earR = 0.12 * Math.cos(2 * ph - 1.4) * k;
  for (const sd of [-1, 1]) {
    const a = sd * 1.0 * s1 * k + 0.45, x = sd * 0.36 + sd * 0.07, y = 0.55 - Math.cos(a) * 0.33, z = 0.03 + Math.sin(a) * 0.33;
    if (sd < 0) { setL(P, x, y, z); P.plx = -0.35; P.ply = -0.2; P.plz = -1; } else { setR(P, x, y, z); P.prx = 0.35; P.pry = -0.2; P.prz = -1; }
  }
  P.mouth = 0.32; P.breath = 0;
}
function poseAir(P, u, lead = 1) { // a leap: legs split, arms up
  P.hipL = lead > 0 ? 1.0 : -0.5; P.hipR = lead > 0 ? -0.5 : 1.0; P.kneeL = lead > 0 ? 0.9 : 1.3; P.kneeR = lead > 0 ? 1.3 : 0.9;
  P.pitch = 0.12; P.rootY = 0; P.squash = 1.04; P.twist = 0; P.roll = 0;
  handsSym(P, 0.42, 0.86, 0.26); polesSym(P, 1, -0.3, -0.5);
  P.headX = -0.28; P.mouth = 0.65; P.earL = P.earR = -0.25;
}
function poseTuck(P) { // a hop with feet together, arms out for balance
  P.hipL = P.hipR = 0.55; P.kneeL = P.kneeR = 1.05; P.pitch = 0.18; P.rootY = 0; P.squash = 1; P.twist = 0; P.roll = 0;
  handsSym(P, 0.66, 0.5, 0.08); polesSym(P, 0.4, -1, -0.3); P.headX = -0.2; P.mouth = 0.5; P.earL = P.earR = -0.15;
}

/* ================= the run: a fixed choreography along the course ================= */
const V = 3.2, STRIDE = 1.25;
const SEG = []; let tAcc = 0;
function seg(kind, s0, s1, dur) { SEG.push({ kind, s0, s1, t0: tAcc, t1: tAcc + dur, i: SEG.length }); tAcc += dur; }
const WF = OB.wall - 0.25;
seg('run', 0, OB.log - 0.95, (OB.log - 0.95) / V);
seg('jump', OB.log - 0.95, OB.log + 0.95, 0.62);
seg('run', OB.log + 0.95, WF - 0.75, (WF - 0.75 - OB.log - 0.95) / V);
seg('climb', WF - 0.75, OB.wall + 1.15, 1.95);
seg('run', OB.wall + 1.15, OB.stones[0] - 0.7, (OB.stones[0] - 0.7 - OB.wall - 1.15) / V);
seg('hops', OB.stones[0] - 0.7, OB.stones[2] + 0.8, 1.95);
seg('run', OB.stones[2] + 0.8, LEN - 1.7, (LEN - 1.7 - OB.stones[2] - 0.8) / V);
seg('skid', LEN - 1.7, LEN, 1.0);
const R = tAcc;
const segT = k => SEG.filter(q => q.kind === k)[0];
const T_WALL0 = segT('climb').t0, T_WALL1 = segT('climb').t1, T_HOP0 = segT('hops').t0, T_HOP1 = segT('hops').t1;
// after the run
const WIPE0 = R + 3.1, WIPE1 = R + 4.5, UP0 = R + 4.4, BOW0 = R + 5.5, BOW1 = R + 7.6, READY = R + 8.9;
const RISE = READY + 4.3, SCROLL1 = RISE + 8.3, NIGHT = SCROLL1, FW0 = NIGHT + 0.8, CLOUD = NIGHT + 3.0, DONE = NIGHT + 8.0;

let T = -1, started = false, last = performance.now(), clockT = 0, nextFw = 0, launches = 0, firstPose = true, lastStep = 0, heading = 0;
const fired = new Set();
const once = (k, fn) => { if (!fired.has(k)) { fired.add(k); fn(); } };
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
let camInit = false;
const heldAt = new THREE.Vector3(), bodyPos = new THREE.Vector3(), _c1 = new THREE.Vector3(), _c2 = new THREE.Vector3(), _c4 = new THREE.Vector3();
const DAY = { hor: HOR.clone(), mid: MID.clone(), zen: ZEN.clone() };
const NIGHTC = { hor: new THREE.Vector3(0.92, 0.42, 0.3), mid: new THREE.Vector3(0.42, 0.2, 0.42), zen: new THREE.Vector3(0.035, 0.045, 0.16) };
const fogDay = HAZE.clone(), fogNight = new THREE.Color().setRGB(0.32, 0.17, 0.2);
const hemi = scene.children.find(o => o.isHemisphereLight);
const END = cP(LEN), END_HEAD = (() => { const t = cT(LEN); return Math.atan2(t.x, t.z); })();

function reset() {
  fired.clear(); T = 0; nextFw = FW0; launches = 0; firstPose = true; lastStep = 0;
  balloon.visible = false; balloon.scale.setScalar(0.0001); scroll.visible = false; setInk(0);
  nameMat && (nameMat.opacity = 0);
  SP.forEach(q => q.life = 0); fwLife.fill(0); rockets.length = 0; puffs.forEach(p => p.life = 0);
  $('again').classList.remove('on'); camInit = false;
}
const dust = (x, y, z, n = 1, big = 0) => { for (let i = 0; i < n; i++) puff(_w.set(x + (Math.random() - 0.5) * 0.2, y + 0.05, z + (Math.random() - 0.5) * 0.2), _u.set((Math.random() - 0.5) * 0.6, 0.25 + Math.random() * 0.3, (Math.random() - 0.5) * 0.6), 0.08 + big * 0.1, 0.35 + big * 0.4, 0.7 + big * 0.4, '#e6d8bd', 0.4); };
const footDust = (sd, n = 1, big = 0) => { LEGS[sd < 0 ? 0 : 1].ankle.getWorldPosition(_v); dust(_v.x, _v.y - 0.06, _v.z, n, big); };
const land = (t, tl, P, amt = 1) => { const d = Math.exp(-(((t - tl) / 0.09) ** 2)) * amt; P.rootY -= 0.09 * d; P.squash -= 0.13 * d; P.kneeL += 0.7 * d; P.kneeR += 0.7 * d; P.hipL += 0.35 * d; P.hipR += 0.35 * d; P.pitch += 0.18 * d; };

/* ---------- everything the bear does while running, as a function of time ---------- */
function runStep(t, P, out) { // returns s along the course and the height of the feet
  const g = SEG.find(q => t < q.t1) || SEG[SEG.length - 1];
  const u = clamp((t - g.t0) / (g.t1 - g.t0), 0, 1), lt = t - g.t0;
  let s = lerp(g.s0, g.s1, u), y = null;
  const ph = () => Math.PI * 2 * s / STRIDE;
  if (g.kind === 'run') {
    poseRun(P, ph(), 1);
    const prev = SEG[g.i - 1];
    if (prev && (prev.kind === 'jump' || prev.kind === 'hops')) land(t, g.t0, P, prev.kind === 'hops' ? 0.6 : 1);
    if (g.i === 0) { const k = sm(0, 0.01, t); P.rootY *= k; }
  } else if (g.kind === 'jump') {
    s = lerp(g.s0, g.s1, u);
    poseRun(PX, ph(), 1); poseAir(P, u, 1); mix(PX, P, sm(0.0, 0.25, u) * (1 - sm(0.82, 1, u))); Object.assign(P, PX);
    y = gAt(cP(s, _c1)) + 4 * 0.62 * u * (1 - u);
    once('hup' + g.i, () => { sfx2('hup'); footDust(1, 3); });
    if (u > 0.96) once('land' + g.i, () => { sfx2('step', 2); footDust(-1, 3, 1); footDust(1, 2, 1); });
  } else if (g.kind === 'climb') {
    const top = WALL_TOP, A = 0.3, B = 0.8, C = 1.15, D = 1.38, E = 1.82;
    if (lt < A) { // leap at the wall, reach for the top
      const k = lt / A, e = 1 - (1 - k) ** 2; s = lerp(g.s0, WF - 0.38, e); y = lerp(gAt(cP(s, _c1)), top - 0.38, e);
      poseRun(PX, ph(), 1); poseAir(P, k, 1); mix(PX, P, sm(0, 0.5, k)); Object.assign(P, PX);
      P.wall = sm(0.25, 0.9, k); P.headX = -0.5; P.pitch = 0.2;
      once('climbhup', () => { sfx2('hup'); footDust(1, 3); });
    } else if (lt < B) { // pull up, feet scrambling
      const k = (lt - A) / (B - A); s = lerp(WF - 0.38, WF - 0.1, k); y = lerp(top - 0.38, top - 0.15, sm(0, 1, k));
      P.wall = 1; P.pitch = lerp(0.25, 0.92, sm(0, 1, k)); P.rootY = 0;
      const sc = Math.sin(k * Math.PI * 6);
      P.hipL = 0.55 + 0.55 * sc; P.hipR = 0.55 - 0.55 * sc; P.kneeL = 1.0 + 0.5 * Math.max(0, -sc); P.kneeR = 1.0 + 0.5 * Math.max(0, sc);
      P.headX = lerp(-0.5, -0.75, k); P.mouth = 0.85; P.squash = 1 - 0.04 * Math.abs(sc);
      once('grunt', () => sfx2('grunt'));
      if (Math.floor(k * 6) !== lastStep) { lastStep = Math.floor(k * 6); sfx2('step', 1); }
    } else if (lt < C) { // knee up onto the top, then stand
      const k = (lt - B) / (C - B); s = lerp(WF - 0.1, OB.wall - 0.02, k); y = lerp(top - 0.15, top, sm(0, 0.7, k));
      P.wall = 1 - sm(0.35, 0.9, k); P.pitch = lerp(0.92, 0.12, sm(0.2, 1, k));
      P.hipL = lerp(1.3, 0.05, sm(0.3, 1, k)); P.kneeL = lerp(1.8, 0.15, sm(0.3, 1, k)); P.hipR = lerp(0.6, 0.05, sm(0, 0.8, k)); P.kneeR = lerp(1.3, 0.15, sm(0, 0.8, k));
      P.headX = lerp(-0.75, -0.1, k); P.mouth = 0.6;
    } else if (lt < D) { // ta-da on top of the wall
      const k = (lt - C) / (D - C); s = lerp(OB.wall - 0.02, OB.wall + 0.05, k); y = top + Math.sin(k * Math.PI) * 0.08;
      handsSym(P, 0.5, 0.9, 0.12); polesSym(P, 1, -0.4, -0.3); P.pitch = -0.06; P.headX = -0.18; P.mouth = 0.7; P.squash = 1 + Math.sin(k * Math.PI) * 0.05;
      once('yay', () => { sfx2('yay'); sfx('sparkle'); });
    } else if (lt < E) { // jump down
      const k = (lt - D) / (E - D); s = lerp(OB.wall + 0.05, OB.wall + 0.98, k); y = lerp(top, gAt(cP(s, _c1)), k) + 4 * 0.28 * k * (1 - k) - gAt(cP(s, _c1));
      y += gAt(cP(s, _c1)); poseAir(P, k, -1);
      once('hup2', () => sfx2('hup'));
    } else { // landing, back into the run
      const k = (lt - E) / (1.95 - E); s = lerp(OB.wall + 0.98, g.s1, k);
      poseRun(P, ph(), sm(0, 1, k)); land(t, g.t0 + E, P, 1.2);
      once('land2', () => { sfx2('step', 2); footDust(-1, 4, 1); footDust(1, 3, 1); });
    }
    if (y !== null && lt < E) y = y; // absolute height already
  } else if (g.kind === 'hops') {
    const H = [[0, 0.33, g.s0, STONES[0].s, 0, 1], [0.45, 0.78, STONES[0].s, STONES[1].s, 1, 2], [1.28, 1.6, STONES[1].s, STONES[2].s, 2, 3], [1.62, 1.95, STONES[2].s, g.s1, 3, 0]];
    const hgt = i => i === 0 ? null : STONES[i - 1].top;
    poseTuck(P);
    let done = false;
    for (const [a, b, sa, sb, ia, ib] of H) {
      if (lt >= a && lt < b) {
        const k = (lt - a) / (b - a); s = lerp(sa, sb, k);
        const ya = ia ? hgt(ia) : gAt(cP(sa, _c1)), yb = ib ? hgt(ib) : gAt(cP(sb, _c1));
        y = lerp(ya, yb, k) + 4 * 0.3 * k * (1 - k);
        once('hop' + a, () => { sfx2('hup'); });
        if (k > 0.9) once('tap' + a, () => { sfx2('step', ib ? 1 : 2); if (ib) { sfx2('splash'); for (let j = 0; j < 4; j++) puff(_w.set(...STONES[ib - 1].c.toArray()).setY(STONES[ib - 1].top), _u.set((Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 1.2), 0.04, 0.16, 0.6, '#e8f6ff', 0.6); } });
        done = true; break;
      }
    }
    if (!done) { // standing on a stone between hops
      const on = lt < 0.45 ? 0 : lt < 1.28 ? 1 : 2, st = STONES[on]; s = st.s; y = st.top;
      const k = on === 1 ? clamp((lt - 0.78) / 0.5, 0, 1) : 0;
      P.hipL = P.hipR = 0.25; P.kneeL = P.kneeR = 0.45; P.rootY = -0.02;
      land(t, on === 0 ? g.t0 + 0.33 : on === 1 ? g.t0 + 0.78 : g.t0 + 1.6, P, 0.7);
      if (on === 1) { // whoa! wobble and windmill the arms
        const w = Math.sin(k * Math.PI * 3.2) * (1 - k);
        P.roll = 0.3 * w; P.headZ = -0.25 * w; P.spread = 0.12;
        for (const sd of [-1, 1]) { const a = clockT * 15 * sd; const x = sd * 0.6, yy = 0.55 + 0.22 * Math.sin(a), z = 0.08 + 0.22 * Math.cos(a); sd < 0 ? setL(P, x, yy, z) : setR(P, x, yy, z); }
        P.mouth = 0.9; P.headX = -0.1;
        if (k > 0.05) once('whoa', () => sfx2('whoa'));
      }
    }
  } else if (g.kind === 'skid') {
    const e = 1 - (1 - u) ** 2; s = g.s0 + (g.s1 - g.s0) * e;
    poseRun(PX, ph(), 1 - u);
    P.pitch = -0.28; P.hipL = 0.75; P.kneeL = 0.08; P.hipR = -0.05; P.kneeR = 0.7; P.rootY = -0.04; P.twist = 0.15;
    handsSym(P, 0.55, 0.8, -0.05); polesSym(P, 1, -0.5, 0.2); P.headX = -0.05; P.mouth = 0.8; P.earL = P.earR = 0.3;
    mix(PX, P, sm(0, 0.25, u)); Object.assign(P, PX);
    once('skid', () => sfx2('skid'));
    if (u < 0.75 && Math.random() < 0.6) footDust(1, 1, 0.5);
  }
  if (g.kind === 'run' || (g.kind === 'climb' && t - g.t0 > 1.82)) { // footsteps + dust
    const n = Math.floor(ph() / Math.PI + 0.25);
    if (n !== lastStep) { lastStep = n; sfx2('step'); if (Math.random() < 0.7) footDust(n % 2 ? 1 : -1, 1); }
  }
  out.s = s; out.y = y; return out;
}

/* ---------- the whole story ---------- */
const RS = { s: 0, y: null };
function story(dt) {
  const t = T, P = PT;
  poseIdle(P, clockT); KEYS.forEach(k => PX[k] = P[k]);
  /* ---------- where the bear is ---------- */
  let s = LEN, y = null;
  if (t < R) { runStep(t, P, RS); s = RS.s; y = RS.y; }
  const p = cP(s, _c1);
  bear.position.set(p.x, y === null ? gAt(p) : y, p.z);
  const tg = cT(Math.min(s, LEN - 0.01), _c2), hd = Math.atan2(tg.x, tg.z);
  const want = t < R ? hd : lerp(END_HEAD, 0.12, sm(R, R + 1.2, t));
  heading = firstPose ? want : heading + (want - heading) * (1 - Math.exp(-dt * 10));
  bear.rotation.y = heading;

  let bowTilt = 0.18 + 0.36 * sm(0, R * 0.7, t);
  if (t >= R - 0.2) {
    /* ---------- pant: hands on knees ---------- */
    const wP = sm(R - 0.2, R + 0.3, t) * (1 - sm(UP0, UP0 + 0.6, t));
    if (wP > 0) {
      const tau = clamp(t - R, 0, 5), phB = Math.PI * 2 * (2.1 * tau - 0.12 * tau * tau), b = Math.sin(phB), amp = lerp(1, 0.55, tau / 5);
      PX.rootY = -0.03; PX.pitch = 0.8 + 0.08 * b * amp; PX.roll = 0; PX.twist = 0; PX.hipL = PX.hipR = 0.45; PX.kneeL = PX.kneeR = 0.8; PX.spread = 0.05;
      PX.kneesL = PX.kneesR = 1; PX.wall = 0; PX.wipe = 0; PX.breath = 0.06 * b * amp; PX.squash = 1;
      PX.headX = -0.62 + 0.12 * b * amp; PX.headY = Math.sin(t * 0.8) * 0.12; PX.headZ = 0.06 * b; PX.mouth = 0.55 + 0.45 * Math.max(0, -b) * amp + 0.2 * amp;
      PX.earL = PX.earR = 0.1 * b;
      handsSym(PX, 0.3, 0.2, 0.3); polesSym(PX, 1, 0.4, -0.2);
      mix(P, PX, wP);
      const half = Math.floor(phB / Math.PI);
      if (half !== lastStep && t > R + 0.05 && t < UP0 - 0.4) {
        lastStep = half; sfx2('pant', half % 2);
        if (half % 2 === 0) { mouthWorld.getWorldPosition(_w); _u.set(Math.sin(heading) * 0.5, 0.1, Math.cos(heading) * 0.5); _w.addScaledVector(_u, 0.75); _w.y -= 0.06; puff(_w, _u, 0.03, 0.2, 0.9, '#ffffff', 0.28 * amp); }
      }
    }
    /* ---------- wipe the sweat off his head, flick it away ---------- */
    const wW = sm(WIPE0, WIPE0 + 0.4, t) * (1 - sm(WIPE1 - 0.35, WIPE1, t));
    if (wW > 0) {
      P.kneesR = 1 - wW; P.wipe = wW; P.pitch = lerp(P.pitch, 0.42, wW); P.headX = lerp(P.headX, -0.32, wW); P.headZ = lerp(P.headZ, 0.22, wW); P.headY = lerp(P.headY, 0.1, wW);
      P.prx = 1; P.pry = 0.2; P.prz = 0.2; P.mouth = lerp(P.mouth, 0.35, wW);
      once('phew', () => setTimeout(() => sfx2('phew'), 350));
    }
    const fl = sm(WIPE1 - 0.4, WIPE1 - 0.2, t) * (1 - sm(WIPE1 - 0.05, WIPE1 + 0.25, t));
    if (fl > 0) { setR(PX, 0.75, 0.6, 0.35); P.rx = lerp(P.rx, 0.75, fl); P.ry = lerp(P.ry, 0.6, fl); P.rz = lerp(P.rz, 0.35, fl); P.wipe *= 1 - fl; }
    const sw = clamp((t - R - 0.5) / 3.0, 0, 1);
    sweat.visible = sw > 0 && t < WIPE1 - 0.3;
    if (sweat.visible) sweat.position.set(0.33 + sw * 0.04, HY + 0.22 - sw * 0.2, 0.16 + sw * 0.06);
    if (t > WIPE1 - 0.3) once('drop', () => { temple.getWorldPosition(_w); puff(_w, _u.set(Math.cos(heading) * 1.5, 0.8, -Math.sin(heading) * 1.5), 0.03, 0.08, 0.5, '#cfeeff', 0.9); });
    /* ---------- straighten up, big breath ---------- */
    const wU = sm(UP0, UP0 + 0.5, t) * (1 - sm(BOW0, BOW0 + 0.35, t));
    if (wU > 0) {
      const inh = sm(UP0 + 0.1, UP0 + 0.6, t) * (1 - sm(UP0 + 0.8, UP0 + 1.1, t));
      PX.rootY = 0.02 * inh; PX.pitch = -0.1 * inh; PX.breath = 0.07 * inh; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05; PX.spread = 0; PX.squash = 1;
      PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0; PX.headX = -0.2 * inh; PX.headY = 0; PX.headZ = 0; PX.mouth = 0.4 * sm(UP0 + 0.85, UP0 + 0.95, t);
      handsSym(PX, 0.52 + 0.08 * inh, 0.13 + 0.12 * inh, 0.05); polesSym(PX, 0.7, 0.1, -0.7); PX.earL = PX.earR = 0;
      mix(P, PX, wU);
      if (t > UP0 + 0.85) once('exhale', () => sfx2('phew'));
    }
    /* ---------- fix the bow tie ---------- */
    const wB = sm(BOW0, BOW0 + 0.4, t) * (1 - sm(BOW1 - 0.35, BOW1, t));
    const grab = BOW0 + 0.4, tug = BOW0 + 1.35;
    if (t > grab) {
      const k = t - tug;
      bowTilt = t < tug ? bowTilt + Math.sin((t - grab) * 17) * 0.2 * sm(grab, grab + 0.15, t) : bowTilt * Math.exp(-k * 7) * Math.cos(k * 16);
      if (t > tug) once('ding', () => { sfx2('ding'); bowG.getWorldPosition(_w); emit(_w.add(_u.set(0, 0.05, 0.1)), 10, 0.9, 0.03, -0.5, 0.8, 0.7); });
    }
    if (wB > 0) {
      const tugOut = sm(tug - 0.08, tug, t) * (1 - sm(tug + 0.05, tug + 0.25, t));
      const dyy = 0.11 * Math.sin(bowTilt);
      PX.rootY = 0; PX.pitch = 0.05; PX.breath = 0; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05; PX.spread = 0; PX.squash = 1;
      PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0; PX.headX = t < tug + 0.3 ? 0.32 : -0.12; PX.headY = 0; PX.headZ = 0; PX.mouth = 0;
      PX.lx = -0.13 - 0.05 * tugOut; PX.ly = 0.63 - dyy; PX.lz = 0.33; PX.rx = 0.13 + 0.05 * tugOut; PX.ry = 0.63 + dyy; PX.rz = 0.33;
      polesSym(PX, 1, -0.6, -0.1); PX.earL = PX.earR = 0;
      mix(P, PX, wB);
    }
    /* ---------- ready: hands on hips, ahem ---------- */
    const wR = sm(BOW1 - 0.3, BOW1 + 0.1, t) * (1 - sm(READY - 0.15, READY + 0.2, t));
    if (wR > 0) {
      const ahem = sm(BOW1 + 0.25, BOW1 + 0.45, t) * (1 - sm(BOW1 + 0.85, BOW1 + 1.05, t)), proud = sm(BOW1 + 0.95, BOW1 + 1.15, t);
      PX.rootY = 0; PX.pitch = -0.06 * proud; PX.breath = 0.05 * proud; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05; PX.spread = 0.04; PX.squash = 1;
      PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0;
      const nod = Math.exp(-(((t - (BOW1 + 0.5)) / 0.07) ** 2)) + Math.exp(-(((t - (BOW1 + 0.7)) / 0.07) ** 2));
      PX.headX = 0.12 * ahem + nod * 0.16 - 0.12 * proud; PX.headY = 0; PX.headZ = 0.08 * proud; PX.mouth = 0;
      handsSym(PX, 0.42, 0.24, 0.02); polesSym(PX, 1, 0.1, -0.2);
      PX.rx = lerp(0.42, 0.07, ahem); PX.ry = lerp(0.24, 0.7, ahem); PX.rz = lerp(0.02, 0.36, ahem); PX.earL = PX.earR = 0;
      mix(P, PX, wR);
      if (t > BOW1 + 0.4) once('ahem', () => sfx2('ahem'));
    }
  }
  bowT.rotation.z = bowTilt; bowG.position.x = bowTilt * 0.05;

  /* ---------- the heart blooms out of him and flies up ---------- */
  const wO = sm(READY - 0.1, READY + 0.3, t) * (1 - sm(RISE - 0.3, RISE + 0.1, t));
  if (wO > 0) {
    handsSym(PX, 0.55, 0.92, 0.3); polesSym(PX, 1, -0.6, -0.3);
    PX.rootY = Math.max(0, Math.sin(clamp((t - READY) / 0.45, 0, 1) * Math.PI)) * 0.14; PX.pitch = -0.05; PX.breath = 0; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05;
    PX.spread = 0.05; PX.squash = 1; PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0; PX.headY = 0; PX.headZ = 0; PX.earL = PX.earR = 0;
    PX.headX = lerp(-0.1, -0.5, sm(READY + 0.8, READY + 1.6, t)); PX.mouth = 0.5;
    mix(P, PX, wO);
  }
  if (t > READY) {
    balloon.visible = true;
    once('bloom', () => { sfx('pop'); bear.localToWorld(heldAt.set(0, 1.02, 0.55)); emit(heldAt, 22, 2.2, 0.05, -1, 1.2, 0.6); });
    const k = clamp((t - READY) / 0.45, 0, 1), rise = clamp((t - READY - 0.8) / 3.4, 0, 1);
    const e = rise < 0.5 ? 4 * rise ** 3 : 1 - Math.pow(-2 * rise + 2, 3) / 2;
    if (rise > 0) once('whoosh', () => sfx('whoosh'));
    balloon.position.copy(heldAt).lerp(_w.copy(F.hPos).lerp(F.nPos, sm(NIGHT, NIGHT + 3, t)), e);
    balloon.position.x += Math.sin(rise * Math.PI * 2) * 0.5 * (1 - rise);
    balloon.position.y += Math.sin(rise * Math.PI) * 0.6 + (rise >= 1 ? Math.sin(clockT * 1.1) * 0.1 : Math.sin(clockT * 2) * 0.03 * (1 - rise));
    const sc = easeOutBack(k) * lerp(0.45, F.hScale, e) * (rise >= 1 ? 1 + Math.max(0, Math.sin(clockT * 5.2)) ** 6 * 0.04 : 1);
    balloon.scale.setScalar(Math.max(sc, 0.0001));
    balloon.rotation.set(0, Math.sin(rise * Math.PI * 3) * 0.6 * (1 - rise) + Math.sin(clockT * 0.8) * 0.12 + (1 - k) * 2, Math.sin(clockT * 1.1) * 0.05);
    updateString(_v.set(0.1 + Math.sin(clockT * 1.8) * 0.12, -1.1, 0.05), clockT);
    if (rise >= 1) once('arrive', () => { sfx('sparkle'); balloon.getWorldPosition(_w); emit(_w, 40, F.hScale * 1.3, 0.13, -1.2, 2.0, 0.5); });
    if (nameMat) nameMat.opacity = sm(READY + 0.2, READY + 0.8, t);
  }

  /* ---------- read from the scroll ---------- */
  const wS = sm(RISE - 0.1, RISE + 0.35, t) * (1 - sm(SCROLL1 - 0.2, SCROLL1 + 0.3, t));
  const unroll = sm(RISE + 0.15, RISE + 0.75, t) * (1 - sm(SCROLL1 - 0.5, SCROLL1 - 0.05, t));
  scroll.visible = t > RISE && t < SCROLL1;
  let readLine = 0, readF = 0;
  if (scroll.visible) {
    once('scrollpop', () => { sfx('pop'); setTimeout(() => sfx2('unroll'), 150); });
    const k = Math.max(unroll, 0.02), pop = easeOutBack(clamp((t - RISE) / 0.3, 0, 1));
    scroll.scale.set(pop, 1, pop); paper.scale.y = k;
    rods[0].position.y = SCH / 2 * k; rods[1].position.y = -SCH / 2 * k;
    scroll.position.set(0, 0.84 + Math.sin(clockT * 2.2) * 0.008, 0.46);
    scroll.rotation.set(-0.08 + Math.sin(clockT * 1.3) * 0.015, 0, Math.sin(clockT * 0.9) * 0.02);
    const W0 = RISE + 1.0, W1 = W0 + 5.4, pr = clamp((t - W0) / (W1 - W0), 0, 1);
    [readLine, readF] = setInk(pr);
    if (pr > 0 && pr < 1 && Math.random() < dt * 14) sfx2('scratch');
    if (pr >= 1) once('readdone', () => { sfx('sparkle'); bear.localToWorld(_w.set(0, 1.0, 0.6)); emit(_w, 16, 1.4, 0.04, -1, 1.2, 0.7); });
  }
  if (wS > 0) {
    handsSym(PX, 0.45, 0.46, 0.43); polesSym(PX, 1, -0.6, -0.4);
    PX.rootY = 0; PX.pitch = 0.02; PX.breath = Math.sin(clockT * 2.2) * 0.01; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05; PX.spread = 0.03; PX.squash = 1;
    PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0; PX.earL = PX.earR = 0;
    const reading = t > RISE + 1 && t < RISE + 6.6;
    PX.headX = reading ? 0.2 : -0.05; PX.headY = reading ? lerp(0.2, -0.2, readF) + 0.03 * readLine : Math.sin(clockT * 1.4) * 0.1; PX.headZ = 0;
    PX.mouth = reading ? 0.25 + 0.35 * Math.abs(Math.sin(clockT * 9)) : 0.1;
    mix(P, PX, wS);
  }

  /* ---------- night, fireworks, words in the clouds ---------- */
  const n = sm(NIGHT, NIGHT + 2.8, t), wN = sm(NIGHT, NIGHT + 0.6, t);
  if (wN > 0) {
    const wave = Math.sin(clockT * 6);
    PX.rootY = 0; PX.pitch = -0.04; PX.breath = 0; PX.hipL = PX.hipR = 0; PX.kneeL = PX.kneeR = 0.05; PX.spread = 0.04; PX.squash = 1;
    PX.kneesL = PX.kneesR = 0; PX.wipe = 0; PX.wall = 0; PX.earL = PX.earR = 0;
    PX.headX = -0.55 + Math.sin(clockT * 0.8) * 0.04; PX.headY = Math.sin(clockT * 0.4) * 0.2; PX.headZ = 0; PX.mouth = 0.45;
    setR(PX, 0.48 + wave * 0.12, 0.98, 0.15); setL(PX, -0.5, 0.13, 0.12); polesSym(PX, 1, -0.5, -0.3);
    if (t > CLOUD + 2) setL(PX, -0.48 + wave * 0.12, 0.98, 0.15);
    mix(P, PX, wN);
  }
  if (t >= nextFw && t > FW0) {
    launches++; launch(launches === 4 || launches === 9 || launches % 7 === 0);
    if (Math.random() < 0.35 && t < DONE) launch();
    nextFw = t + (t < DONE ? 0.55 + Math.random() * 0.5 : 1.3 + Math.random() * 1.2);
  }
  stepCloudText(t - CLOUD);
  const su2 = skyMat.uniforms;
  su2.hor.value.copy(DAY.hor).lerp(NIGHTC.hor, n); su2.mid.value.copy(DAY.mid).lerp(NIGHTC.mid, n); su2.zen.value.copy(DAY.zen).lerp(NIGHTC.zen, n);
  su2.uNight.value = n; su2.uI.value = lerp(SKY_I, 1.0, n);
  scene.fog.color.copy(fogDay).lerp(fogNight, n);
  sun.intensity = lerp(3.2, 0.35, n); hemi.intensity = lerp(0.8, 0.3, n); fill.intensity = lerp(1.0, 1.25, n);
  scene.environmentIntensity = lerp(0.6, 0.25, n);
  if (t > DONE) once('done', () => $('again').classList.add('on'));

  applyPose(dt);
  camWishes(t, s);
}

/* ---------- smooth the pose and put it on the rig ---------- */
const FAST = new Set(['hipL', 'hipR', 'kneeL', 'kneeR', 'rootY', 'squash', 'pitch', 'twist', 'roll']), SLOW = new Set(['headX', 'headY', 'headZ', 'earL', 'earR']);
const _tg = new THREE.Vector3(), _pole = new THREE.Vector3(), _inv = new THREE.Matrix4(), _k = new THREE.Vector3();
function applyPose(dt) {
  if (firstPose) { KEYS.forEach(k => PS[k] = PT[k]); firstPose = false; }
  else KEYS.forEach(k => { const r = FAST.has(k) ? 38 : SLOW.has(k) ? 9 : 20; PS[k] += (PT[k] - PS[k]) * (1 - Math.exp(-dt * r)); });
  const P = PS;
  rig.position.y = P.rootY; rig.scale.set(1 / Math.sqrt(P.squash), P.squash, 1 / Math.sqrt(P.squash)); rig.rotation.y = -P.twist * 0.5;
  torso.rotation.set(P.pitch, P.twist * 1.5, P.roll);
  torso.scale.set(1 + P.breath * 0.5, 1 + P.breath, 1 + P.breath * 0.6);
  LEGS.forEach((L, i) => { const h = i ? P.hipR : P.hipL, k = i ? P.kneeR : P.kneeL; L.hip.rotation.set(-h, 0, L.sd * P.spread); L.knee.rotation.x = k; L.ankle.rotation.x = (h - k) * 0.75; });
  head.rotation.set(P.headX, P.headY, P.headZ);
  ears[0].rotation.x = P.earL; ears[1].rotation.x = P.earR;
  mouth.scale.y = Math.max(0.001, P.mouth);
  const bp = clockT % 3.4; eyes.forEach(e => e.scale.y = bp < 0.13 ? Math.max(0.08, Math.abs(bp - 0.065) / 0.065) : 1);
  // arms: blend the pose's hand points with targets on the knees, the wall, the head
  bear.updateMatrixWorld(true); _inv.copy(torso.matrixWorld).invert();
  ARMS.forEach((A, i) => {
    const sd = A.sd;
    if (sd < 0) { _tg.set(P.lx, P.ly, P.lz); _pole.set(P.plx, P.ply, P.plz); } else { _tg.set(P.rx, P.ry, P.rz); _pole.set(P.prx, P.pry, P.prz); }
    const wk = sd < 0 ? P.kneesL : P.kneesR;
    if (wk > 0.001) { LEGS[i].knee.localToWorld(_k.set(0, 0.07, 0.11)).applyMatrix4(_inv); _tg.lerp(_k, wk); }
    if (P.wall > 0.001) { _k.copy(F_WALL.c).addScaledVector(F_WALL.n, -sd * 0.22).addScaledVector(F_WALL.t, -0.17); _k.y = WALL_TOP + 0.04; _k.applyMatrix4(_inv); _tg.lerp(_k, P.wall); }
    if (sd > 0 && P.wipe > 0.001) { temple.getWorldPosition(_k); _k.y += Math.sin(clockT * 11) * 0.03; _k.applyMatrix4(_inv); _tg.lerp(_k, P.wipe); }
    if (_pole.lengthSq() < 1e-4) _pole.set(sd, 0, -1);
    solveArm(A, _tg, _pole.normalize());
  });
}

/* ================= camera ================= */
function camWishes(t, s) {
  const bp0 = bear.position;
  if (t < R + 0.5) {
    const p = cP(Math.min(s, LEN), _c1), tg = cT(Math.min(s, LEN - 0.01), _c2), nx = -tg.z, nz = tg.x;
    const crane = 1 - sm(0, 2.4, t), far = F.portrait ? 1.25 : 1;
    wantPos.set(p.x + nx * (5.6 + crane * 2.5) * far + tg.x * 3.2, gAt(p) + 1.3 + crane * 1.1, p.z + nz * (5.6 + crane * 2.5) * far + tg.z * 3.2);
    wantLook.set(p.x + tg.x * 0.8, bp0.y + 0.8 + crane * 0.4, p.z + tg.z * 0.8);
    const w2 = sm(T_WALL0 - 1.3, T_WALL0 - 0.3, t) * (1 - sm(T_WALL1 - 0.1, T_WALL1 + 0.9, t));
    _c4.copy(F_WALL.c).addScaledVector(F_WALL.n, 3.6 * far).addScaledVector(F_WALL.t, 2.5); _c4.y = WALL_TOP + 0.35;
    wantPos.lerp(_c4, w2);
    const w3 = sm(T_HOP0 - 1.3, T_HOP0 - 0.35, t) * (1 - sm(T_HOP1 - 0.2, T_HOP1 + 0.7, t));
    _c4.copy(F_STR.c).addScaledVector(F_STR.t, 3.3).addScaledVector(F_STR.n, 2.5 * far); _c4.y = gAt(F_STR.c) + 0.7;
    wantPos.lerp(_c4, w3);
    const w4 = sm(T_HOP1 + 0.3, T_HOP1 + 1.4, t);
    wantPos.lerp(_c4.set(F.portrait ? 1.3 : 1.8, 0.95, F.pant * 1.15), w4);
  }
  const wPc = sm(R - 0.4, R + 0.9, t);
  wantPos.lerp(_u.set(F.portrait ? 1.0 : 1.45, 0.92, F.pant * 0.85), wPc); wantLook.lerp(_w.set(0, 0.8, 0), wPc);
  const wWc = sm(WIPE0 - 0.2, WIPE0 + 0.6, t) * (1 - sm(UP0 + 0.4, UP0 + 1.2, t));
  wantPos.lerp(_u.set(F.portrait ? 0.8 : 1.1, 1.05, F.pant * 0.72), wWc); wantLook.lerp(_w.set(0, 0.95, 0), wWc);
  const wBc = sm(BOW0 - 0.3, BOW0 + 0.5, t) * (1 - sm(BOW1 + 0.2, BOW1 + 0.9, t));
  wantPos.lerp(_u.set(0.7, 1.15, F.bow * 0.92), wBc); wantLook.lerp(_w.set(0, 1.0, 0), wBc);
  const wOc = sm(READY, READY + 1.2, t);
  balloon.getWorldPosition(_w);
  wantPos.lerp(_u.set(0.2, 0.7, F.night * 0.75), wOc); wantLook.lerp(_v.set(0, 1.1, 0).lerp(_w, 0.7 * sm(READY + 0.8, READY + 2.5, t)), wOc);
  const wSc = sm(RISE - 0.2, RISE + 0.8, t);
  wantPos.lerp(_u.set(0, 1.08, F.scrollD), wSc); wantLook.lerp(_w.set(0, 1.08, 0), wSc);
  const wNc = sm(NIGHT - 0.2, NIGHT + 2.5, t);
  wantPos.lerp(_u.set(Math.sin(clockT * 0.15) * 0.6, 0.75, F.night), wNc); wantLook.lerp(_w.set(0, F.portrait ? 6.2 : 5.6, -10), wNc);
}
function cameraRig(dt) {
  if (!started) {
    wantPos.set(Math.sin(clockT * 0.07) * 3 + 1.5, 1.25 + Math.sin(clockT * 0.11) * 0.1, 6.8 + Math.cos(clockT * 0.07) * 0.8); wantLook.set(0, 0.9, 0);
  }
  if (!camInit) { camPos.copy(wantPos); camLook.copy(wantLook); camInit = true; }
  const running = started && T < R;
  camPos.lerp(wantPos, 1 - Math.exp(-dt * (running ? 2.6 : 1.9)));
  camLook.lerp(wantLook, 1 - Math.exp(-dt * (running ? 6 : 2.4)));
}

/* ================= loop ================= */
let pr = renderer.getPixelRatio(), ftAcc = 0, ftN = 0, qualityLocked = false;
function adapt(dt) { // drop resolution if the device can't keep up (avoids the stutter)
  if (qualityLocked) return;
  ftAcc += dt; ftN++;
  if (ftN >= 45) {
    const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
    if (avg > 0.024 && pr > 1.0) { pr = Math.max(1.0, pr - 0.25); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); frame(); }
    else if (avg > 0.03 && bloom.enabled) { bloom.enabled = false; }
    else if (avg < 0.019) qualityLocked = true;
  }
}
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clockT += dt;
  if (started && !Q.has('freeze')) T += dt;
  adapt(dt);
  windUniform.value = clockT; skyMat.uniforms.uT.value = clockT;
  if (waterMat.normalMap) { waterMat.normalMap.offset.y = -clockT * 0.08; }
  if (started) story(dt); else bear.position.y = -50;
  stepParts(dt); stepPuffs(dt); stepFireworks(dt);
  for (let i = 0; i < pollen.N; i++) {
    const s = pollen.seed[i];
    pollen.p[i * 3] = pollen.base[i * 3] + Math.sin(clockT * 0.3 + s) * 0.5;
    pollen.p[i * 3 + 1] = (pollen.base[i * 3 + 1] + clockT * 0.05 * (0.5 + (s % 1))) % 4;
    pollen.p[i * 3 + 2] = pollen.base[i * 3 + 2] + Math.cos(clockT * 0.25 + s) * 0.4;
  }
  pollen.g.attributes.position.needsUpdate = true;
  cameraRig(dt);
  camera.position.copy(camPos); camera.lookAt(camLook);
  sky.position.copy(camera.position);
  // the sun's shadow box travels with the bear
  const bx = started ? bear.position.x : 0, bz = started ? bear.position.z : 0;
  sun.target.position.set(bx, 0.5, bz); sun.position.set(bx + sunDir.x * 40, sunDir.y * 40 + 0.5, bz + sunDir.z * 40);
  composer.render();
  requestAnimationFrame(tick);
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); frame(); });

/* ================= start ================= */
const go = $('go'), intro = $('intro');
function begin() {
  initAudio(); startMusic();
  intro.classList.add('off'); started = true; reset();
  $('snd').classList.add('on');
}
go.addEventListener('click', begin);
$('again').addEventListener('click', () => { initAudio(); reset(); });
$('snd').addEventListener('click', () => { initAudio(); setMuted(!isMuted()); $('snd').classList.toggle('muted', isMuted()); });
canvas.addEventListener('click', () => { if (started && T > R) { bear.localToWorld(_w.set(0, 1.2, 0.4)); emit(_w, 10, 1.8, 0.05, -2, 1.1, 0.8); sfx('pop'); } });

function warmUp() { // compile every shader and upload every texture before the show, so nothing hitches later
  const hidden = []; scene.traverse(o => { if (!o.visible) { o.visible = true; hidden.push(o); } });
  const bs = balloon.scale.x; balloon.scale.setScalar(1); bear.position.set(0, 0, 0);
  renderer.compile(scene, camera); composer.render();
  hidden.forEach(o => o.visible = false); balloon.scale.setScalar(bs);
}
const fontsReady = document.fonts ? Promise.race([Promise.all([document.fonts.load('290px "Secular One"', NAME), document.fonts.load('700 140px "Amatic SC"', 'תמר')]), new Promise(r => setTimeout(r, 3000))]) : Promise.resolve();
fontsReady.then(() => {
  makeName(); buildPaper(); buildCloudText(); stepCloudText(-1);
  reset(); started = false;
  camPos.set(1.5, 1.25, 6.8); camLook.set(0, 0.9, 0); camera.position.copy(camPos); camera.lookAt(camLook);
  warmUp();
  requestAnimationFrame(t => { last = t; tick(t); });
  go.disabled = false; go.querySelector('span').textContent = 'לפתוח';
  document.body.classList.add('ready');
  if (Q.has('autoplay')) begin();
  const seek = target => { const step = 1 / 30; if (target < T) reset(); while (T < target) { T += step; clockT += step; story(step); cameraRig(step); stepFireworks(step); stepPuffs(step); stepParts(step); } };
  if (Q.has('t')) { begin(); seek(parseFloat(Q.get('t'))); window.__seek = seek; }
});
