// A posable mannequin built on a Mixamo-rigged glTF figure.
// Poses are described with intuitive targets (where the hands and feet go, how the spine bends);
// two-bone IK with fixed hinge axes guarantees elbows and knees only bend the anatomical way,
// and validate() rejects poses where limbs pass through the body or joints over-bend.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const D2R = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Qe = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * D2R, y * D2R, z * D2R, order));
const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

export const MAT = {
  porcelain: () => new THREE.MeshPhysicalMaterial({ color: '#f3ede6', roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6 }),
  ghost: () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: true })
};

const cache = {};
export async function loadModel(url) {
  if (!cache[url]) cache[url] = new GLTFLoader().loadAsync(url);
  return cache[url];
}

export class Figure {
  constructor(gltf, material) {
    this.root = new THREE.Group();
    const sc = cloneSkinned(gltf.scene);
    this.root.add(sc);
    this.meshes = [];
    sc.traverse(o => {
      if (o.isSkinnedMesh || o.isMesh) {
        o.material = material; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.meshes.push(o);
      }
    });
    this.b = {};
    this.hasHair = /Ch03/.test(this.meshes.map(m => m.name).join(','));
    sc.traverse(o => { if (o.isBone) this.b[o.name.replace('mixamorig', '').replace(':', '')] = o; });
    this.root.updateMatrixWorld(true);
    // rest (bind) pose, world space, figure at origin facing +z
    this.rest = {};
    for (const k in this.b) {
      const o = this.b[k];
      this.rest[k] = { q: o.getWorldQuaternion(new THREE.Quaternion()), p: o.getWorldPosition(V()), lq: o.quaternion.clone(), lp: o.position.clone() };
    }
    const R = this.rest;
    this.k = R.Hips.p.y / 1.04;                       // size relative to the reference figure
    this.len = {
      upperArm: R.LeftArm.p.distanceTo(R.LeftForeArm.p), foreArm: R.LeftForeArm.p.distanceTo(R.LeftHand.p),
      thigh: R.LeftUpLeg.p.distanceTo(R.LeftLeg.p), shin: R.LeftLeg.p.distanceTo(R.LeftFoot.p), ankleH: R.LeftFoot.p.y,
      foot: Math.hypot(R.LeftToeBase.p.z - R.LeftFoot.p.z, 0)
    };
    this.len.arm = this.len.upperArm + this.len.foreArm;
    this.measure();
  }

  /* radii of body segments, measured from the mesh itself (for collision checks) */
  measure() {
    const segs = {
      torso: ['Hips', 'Spine2'], chest: ['Spine2', 'Neck'], head: ['Head', 'HeadTop_End'],
      uaL: ['LeftArm', 'LeftForeArm'], faL: ['LeftForeArm', 'LeftHand'], uaR: ['RightArm', 'RightForeArm'], faR: ['RightForeArm', 'RightHand'],
      thL: ['LeftUpLeg', 'LeftLeg'], shL: ['LeftLeg', 'LeftFoot'], thR: ['RightUpLeg', 'RightLeg'], shR: ['RightLeg', 'RightFoot']
    };
    const R = this.rest, rad = {};
    const pts = [];
    for (const m of this.meshes) {
      if (!m.isSkinnedMesh) continue;
      const pos = m.geometry.attributes.position, v = V();
      for (let i = 0; i < pos.count; i += 3) { m.getVertexPosition(i, v); pts.push(v.clone().applyMatrix4(m.matrixWorld)); }
    }
    const segD = (p, a, b) => { const ab = V().subVectors(b, a), t = THREE.MathUtils.clamp(V().subVectors(p, a).dot(ab) / ab.lengthSq(), 0, 1); return [p.distanceTo(a.clone().addScaledVector(ab, t)), t]; };
    for (const s in segs) {
      const a = R[segs[s][0]].p, b = R[segs[s][1]] ? R[segs[s][1]].p : a.clone().add(V(0, 0.2 * this.k, 0));
      const ds = [];
      for (const p of pts) {
        const [d, t] = segD(p, a, b); if (t <= 0.05 || t >= 0.95) continue;
        // the vertex belongs to this segment if no other segment is nearer
        let best = true;
        for (const s2 in segs) { if (s2 === s) continue; const a2 = R[segs[s2][0]].p, b2 = R[segs[s2][1]] ? R[segs[s2][1]].p : a2; if (segD(p, a2, b2)[0] < d) { best = false; break; } }
        if (best) ds.push(d);
      }
      ds.sort((x, y) => x - y);
      const cap = { torso: 0.13, chest: 0.13, head: 0.1, uaL: 0.055, uaR: 0.055, faL: 0.042, faR: 0.042, thL: 0.085, thR: 0.085, shL: 0.06, shR: 0.06 }[s] * this.k;
      rad[s] = Math.min(cap, ds.length ? ds[Math.floor(ds.length * 0.5)] : cap);
    }
    this.segs = segs; this.rad = rad;
  }

  /* -------- low-level helpers -------- */
  setWorldQ(name, qw) {
    const o = this.b[name]; o.parent.updateWorldMatrix(true, false);
    const pq = o.parent.getWorldQuaternion(new THREE.Quaternion());
    o.quaternion.copy(pq.invert().multiply(qw)); o.updateMatrixWorld(true);
  }
  wq(name) { return this.b[name].getWorldQuaternion(new THREE.Quaternion()); }
  wp(name) { return this.b[name].getWorldPosition(V()); }
  resetPose() { for (const k in this.b) { this.b[k].quaternion.copy(this.rest[k].lq); this.b[k].position.copy(this.rest[k].lp); } this.root.updateMatrixWorld(true); }

  /* two-bone IK: the hinge axis maps the rest hinge, so the joint never twists or bends backwards */
  ik(upper, lower, end, target, pole, restBend) {
    const R = this.rest, S = this.wp(upper);
    const l1 = R[upper].p.distanceTo(R[lower].p), l2 = R[lower].p.distanceTo(R[end].p);
    const toT = V().subVectors(target, S); let d = toT.length();
    const reach = (l1 + l2) * 0.999, minD = Math.abs(l1 - l2) + 0.02 * this.k;
    const miss = Math.max(0, d - reach);
    d = THREE.MathUtils.clamp(d, minD, reach); toT.normalize();
    const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    // bend plane contains the pole direction
    let pl = pole.clone().sub(toT.clone().multiplyScalar(pole.dot(toT)));
    if (pl.lengthSq() < 1e-6) pl = V(0, 0, 1).sub(toT.clone().multiplyScalar(toT.z));
    pl.normalize();
    const n = V().crossVectors(toT, pl).normalize();           // rotation axis
    const ud = toT.clone().applyAxisAngle(n, a);               // upper bone direction (toward the pole)
    const E = S.clone().addScaledVector(ud, l1);
    const T2 = S.clone().addScaledVector(toT, d);
    const fd = V().subVectors(T2, E).normalize();
    // hinge axis now and at rest
    let H = V().crossVectors(ud, fd);
    if (H.lengthSq() < 1e-8) H = n.clone().negate(); H.normalize();
    const dr = V().subVectors(R[lower].p, R[upper].p).normalize();
    const Hr = V().crossVectors(dr, restBend).normalize();
    const B = (x, h) => { const z = V().crossVectors(x, h).normalize(); const y = V().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z); };
    // bend sign: H must point the same way as the rest hinge, i.e. bending toward restBend
    if (V().crossVectors(ud, fd).dot(H) < 0) H.negate();
    const qSwing = new THREE.Quaternion().setFromRotationMatrix(B(ud, H).multiply(B(dr, Hr).invert()));
    this.setWorldQ(upper, qSwing.clone().multiply(R[upper].q));
    // lower bone: rest relation to upper + pure hinge rotation
    const curDir = V().subVectors(this.wp(end), this.wp(lower)).normalize();
    const qh = new THREE.Quaternion().setFromUnitVectors(curDir, fd);
    this.setWorldQ(lower, qh.multiply(this.wq(lower)));
    const bend = Math.acos(THREE.MathUtils.clamp(ud.dot(fd), -1, 1)) / D2R;
    return { miss, bend };
  }

  /* -------- the pose -------- */
  apply(spec, place = { x: 0, z: 0, turn: 0 }) {
    this.resetPose();
    const R = this.rest, k = this.k, p = spec || {};
    this.report = { miss: [], notes: [] };
    // whole-body placement
    this.root.position.set(place.x || 0, 0, place.z || 0);
    this.root.quaternion.copy(Qe(0, place.turn || 0, 0));
    this.root.updateMatrixWorld(true);
    const rootQ = this.root.quaternion.clone();
    const toW = v => v.clone().applyQuaternion(rootQ).add(this.root.position);  // body frame -> world
    const dirW = v => v.clone().applyQuaternion(rootQ);

    // pelvis
    const pel = p.pelvis || [0, 0, 0];
    const qPel = Qe(pel[0], pel[1], pel[2]);
    const drop = (p.drop || 0) * k, shift = p.shift || [0, 0];
    const hipsLocal = R.Hips.p.clone().add(V(shift[0] * k, -drop, shift[1] * k));
    const hipsW = toW(hipsLocal);
    const hb = this.b.Hips; hb.parent.updateWorldMatrix(true, false);
    hb.position.copy(hb.parent.worldToLocal(hipsW.clone()));
    const qBody = rootQ.clone().multiply(qPel);
    this.setWorldQ('Hips', qBody.clone().multiply(R.Hips.q));
    // spine, spread over three bones
    const sp = p.spine || [0, 0, 0];
    let acc = qBody.clone();
    for (const [name, f] of [['Spine', 0.3], ['Spine1', 0.35], ['Spine2', 0.35]]) {
      acc = acc.clone().multiply(Qe(sp[0] * f, sp[1] * f, sp[2] * f));
      this.setWorldQ(name, acc.clone().multiply(R[name].q));
    }
    const qChest = acc.clone();
    this.qChest = qChest;
    const nk = p.neck || [0, 0, 0];
    const qNeck = qChest.clone().multiply(Qe(nk[0] * 0.4, nk[1] * 0.4, nk[2] * 0.4));
    this.setWorldQ('Neck', qNeck.clone().multiply(R.Neck.q));
    this.setWorldQ('Head', qNeck.clone().multiply(Qe(nk[0] * 0.6, nk[1] * 0.6, nk[2] * 0.6)).multiply(R.Head.q));
    // shoulders
    for (const sd of ['Left', 'Right']) {
      const sh = (sd === 'Left' ? p.shrugL : p.shrugR) || 0, s = sd === 'Left' ? 1 : -1;
      this.setWorldQ(sd + 'Shoulder', qChest.clone().multiply(Qe(0, 0, sh * s)).multiply(R[sd + 'Shoulder'].q));
    }
    this.root.updateMatrixWorld(true);
    this.anchors = this.computeAnchors();

    // legs
    for (const sd of ['Left', 'Right']) {
      const L = (sd === 'Left' ? p.legL : p.legR) || {}, s = sd === 'Left' ? 1 : -1;
      const restFoot = R[sd + 'Foot'].p;
      const fx = L.foot ? L.foot[0] * k : restFoot.x, fz = L.foot ? L.foot[1] * k : restFoot.z;
      const toeA = Math.max(0, L.toe || 0) * D2R;
      const lift = (L.lift || 0) * k + this.len.foot * Math.sin(toeA) - this.len.ankleH * (1 - Math.cos(toeA)) * 0.5;
      const footW = L.footW ? L.footW.clone() : toW(V(fx, this.len.ankleH + lift, fz));
      const pole = L.pole ? dirW(V(...L.pole)).normalize() : dirW(V(s * 0.05, 0, 1)).normalize();
      const r = this.ik(sd + 'UpLeg', sd + 'Leg', sd + 'Foot', footW, pole, dirW(V(0, 0, -1)));
      if (r.miss > 0.015 * k) this.report.miss.push(`${sd} leg short by ${(r.miss * 100).toFixed(1)}cm`);
      this.report[sd + 'Knee'] = r.bend;
      // foot: flat on the ground, turned by yaw, optional tiptoe / point
      const yaw = (L.yaw || 0) * s, toe = L.toe || 0;
      this.setWorldQ(sd + 'Foot', rootQ.clone().multiply(Qe(toe, yaw, 0)).multiply(R[sd + 'Foot'].q));
      const tp = L.toeBend ?? (toe > 0 ? 0 : toe);
      this.setWorldQ(sd + 'ToeBase', rootQ.clone().multiply(Qe(tp, yaw, 0)).multiply(R[sd + 'ToeBase'].q));
    }
    this.root.updateMatrixWorld(true);
    this.anchors = this.computeAnchors();
    return this;
  }

  // arms come after anchors exist (also used for partner anchors in couple poses)
  applyArms(spec, partner) {
    const p = spec || {}, R = this.rest, k = this.k, rootQ = this.root.quaternion.clone();
    const qChest = this.qChest;
    const toChest = v => v.clone().applyQuaternion(qChest);
    this.arm = {};
    const order = (p.armL && /^(elbowR|handR)$/.test(p.armL.at)) ? ['Right', 'Left'] : ['Left', 'Right'];
    for (const sd of order) {
      const A = (sd === 'Left' ? p.armL : p.armR), s = sd === 'Left' ? 1 : -1;
      if (!A) { // relaxed arm hanging by the side
        const S = this.wp(sd + 'Arm');
        const tgt = S.clone().add(toChest(V(s * 0.1 * k, -0.52 * k, 0.04 * k)));
        const pole = toChest(V(s * 0.2, -0.2, -1)).normalize();
        this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', tgt, pole, toChest(V(0, 0, 1)));
        this.hand(sd, [0, 0, 0], 'relaxed');
        this.arm[sd] = { tgt, pole, wrist: [0, 0, 0], fingers: 'relaxed', free: true };
        continue;
      }
      let tgt;
      if (A.at) {
        const live = { elbowL: 'LeftForeArm', elbowR: 'RightForeArm', handL: 'LeftHand', handR: 'RightHand' };
        const nm = A.at.startsWith('p.') ? A.at.slice(2) : A.at, who = A.at.startsWith('p.') ? partner : this;
        const src = live[nm] ? who.wp(live[nm]) : who.anchors[nm];
        if (!src) throw new Error('unknown anchor ' + A.at);
        const frame = A.at.startsWith('p.') ? partner.qChest : qChest;
        tgt = src.clone().add(V(...(A.off || [0, 0, 0])).multiplyScalar(k).applyQuaternion(frame));
      } else if (A.w) {
        tgt = V(...A.w);
      } else if (A.pt) {
        tgt = V(...A.pt).multiplyScalar(k).applyQuaternion(rootQ).add(this.root.position);
      } else {
        const S = this.wp(sd + 'Arm');
        tgt = S.clone().add(toChest(V(...A.rel).multiplyScalar(this.len.arm / 0.561)));
      }
      const pole = toChest(V(...(A.pole || [s * 0.3, -0.3, -1]))).normalize();
      // hands placed on something (A.at / A.w) put the PALM on the point, not the wrist
      const contact = !!(A.at || A.w);
      this.arm[sd] = { tgt: tgt.clone(), goal: contact ? tgt.clone() : null, pole, wrist: A.wrist || [0, 0, 0], fingers: A.fingers || 'relaxed', miss: 0 };
      this.resolveArm(sd);
      if (!contact && this.arm[sd].miss > 0.02 * k) this.report.miss.push(`${sd} arm short by ${(this.arm[sd].miss * 100).toFixed(1)}cm`);
    }
    this.root.updateMatrixWorld(true);
  }

  palm(sd) { return this.wp(sd + 'Hand').lerp(this.wp(sd + 'HandMiddle1'), 0.6); }
  resolveArm(sd) {
    const a = this.arm[sd], q = this.qChest;
    let r;
    for (let i = 0; i < (a.goal ? 4 : 1); i++) {
      r = this.ik(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', a.tgt, a.pole, V(0, 0, 1).applyQuaternion(q));
      this.hand(sd, a.wrist, a.fingers); this.root.updateMatrixWorld(true);
      if (a.goal) a.tgt.add(V().subVectors(a.goal, this.palm(sd)));
    }
    this.report[sd + 'Elbow'] = r.bend;
    a.miss = a.goal ? this.palm(sd).distanceTo(a.goal) : r.miss;
  }

  /* the corrective pass: while an arm sinks into a body (own or partner's, or the hair),
     slide its hand target / elbow out of the other body along the contact normal and solve again */
  relax(others = [], rounds = 8) {
    const k = this.k;
    for (let it = 0; it < rounds; it++) {
      let moved = false;
      for (const sd of ['Left', 'Right']) {
        const a = this.arm[sd]; if (!a) continue;
        const t = sd === 'Left' ? 'L' : 'R';
        const mine = this.capsules();
        const obstacles = [];
        for (const n in mine) if (!['ua' + t, 'fa' + t, 'chest'].includes(n) && !(n === 'torso' && false)) obstacles.push([mine[n], 0]);
        obstacles.push([mine.chest, 0]);
        for (const h of this.hairBalls()) obstacles.push([{ a: h.a, b: h.a, r: h.r }, 0]);
        for (const o of others) { const c = o.capsules(); for (const n in c) obstacles.push([c[n], 1]); for (const h of o.hairBalls()) obstacles.push([{ a: h.a, b: h.a, r: h.r }, 1]); }
        let push = V(), poleP = V();
        for (const [seg, w] of [[mine['fa' + t], 1], [mine['ua' + t], 0.6]]) {
          for (const [ob, partner] of obstacles) {
            if (seg === ob) continue;
            // the chest/shoulder is the upper arm's own root, it may touch
            if (w === 0.6 && ob === mine.chest) continue;
            const [d, pA, pB] = segSegPts(seg.a, seg.b, ob.a, ob.b);
            const allow = (w === 1 ? 0.5 : 0.22) * Math.min(seg.r, ob.r) + (partner ? 0.015 * k : 0);
            const pen = seg.r + ob.r - d - allow;
            if (pen <= 0.002 * k) continue;
            let n = V().subVectors(pA, pB); if (n.lengthSq() < 1e-8) n = V(0, 0, 1); n.normalize();
            // a hand that rests on something keeps its palm there: move the elbow instead
            if (w === 1 && !a.goal) push.addScaledVector(n, pen * 0.7); else poleP.addScaledVector(n, pen * 4);
          }
        }
        if (push.lengthSq() > 0 || poleP.lengthSq() > 0) {
          a.tgt.add(push); if (poleP.lengthSq() > 0) a.pole.add(poleP).normalize();
          this.resolveArm(sd); moved = true;
        }
      }
      if (!moved) break;
    }
    this.report.miss = this.report.miss.filter(m => !/arm short/.test(m));
    for (const sd of ['Left', 'Right']) {
      const a = this.arm[sd]; if (!a || a.free) continue;
      if (a.goal && a.miss > 0.025 * k) this.report.miss.push(`${sd} hand off its target by ${(a.miss * 100).toFixed(1)}cm`);
      else if (!a.goal && a.miss > 0.02 * k) this.report.miss.push(`${sd} arm short by ${(a.miss * 100).toFixed(1)}cm`);
    }
  }

  /* hand keeps its rest relation to the forearm, plus a limited wrist rotation and a finger shape */
  hand(sd, wrist, shape) {
    const R = this.rest, s = sd === 'Left' ? 1 : -1;
    const fq = this.wq(sd + 'ForeArm');
    const rel = R[sd + 'ForeArm'].q.clone().invert().multiply(R[sd + 'Hand'].q);
    const lim = v => THREE.MathUtils.clamp(v, -55, 55);
    // wrist angles in the forearm's own rest frame: [flex(palm down/up), deviate, twist]
    const fr = R[sd + 'ForeArm'].q;
    const ax = (v) => v.clone().applyQuaternion(fr.clone().invert()); // world-rest axis -> forearm local
    const qw = new THREE.Quaternion()
      .setFromAxisAngle(ax(V(1, 0, 0)).normalize(), -lim(wrist[2] || 0) * D2R * s)     // twist about the arm (x at rest)
      .multiply(new THREE.Quaternion().setFromAxisAngle(ax(V(0, 0, 1)).normalize(), lim(wrist[0] || 0) * D2R * s)) // flex
      .multiply(new THREE.Quaternion().setFromAxisAngle(ax(V(0, 1, 0)).normalize(), lim(wrist[1] || 0) * D2R));  // deviation
    this.setWorldQ(sd + 'Hand', fq.clone().multiply(qw).multiply(rel));
    const curl = { relaxed: [12, 22, 16], open: [3, 5, 4], soft: [20, 30, 22], fist: [70, 90, 70], point: [12, 22, 16] }[shape] || [12, 22, 16];
    const hq = this.wq(sd + 'Hand'), hr = R[sd + 'Hand'].q;
    for (const f of FING) {
      let parentQ = hq, parentR = hr;
      for (let i = 1; i <= 3; i++) {
        const nm = `${sd}Hand${f}${i}`; if (!this.b[nm]) continue;
        const relF = parentR.clone().invert().multiply(R[nm].q);
        let ang = curl[i - 1];
        if (f === 'Thumb') ang = [8, 12, 10][i - 1] * (shape === 'fist' ? 3 : 1);
        if (shape === 'point' && f === 'Index') ang = 2;
        if (f === 'Pinky' || f === 'Ring') ang *= 1.15;
        // curl axis: at rest the fingers point along ±x with the palm down, so they curl about z (toward -y)
        const axisW = f === 'Thumb' ? V(0, -1, 0.6).normalize() : V(0, 0, 1);
        const axL = axisW.clone().applyQuaternion(R[nm].q.clone().invert()).normalize();
        const q = parentQ.clone().multiply(relF).multiply(new THREE.Quaternion().setFromAxisAngle(axL, -ang * D2R * s));
        this.setWorldQ(nm, q);
        parentQ = q; parentR = R[nm].q;
      }
    }
  }

  /* points on the body surface that hands can go to */
  computeAnchors() {
    const k = this.k, q = this.qChest || this.root.quaternion, A = {};
    const off = (name, x, y, z, frame = q) => this.wp(name).add(V(x * k, y * k, z * k).applyQuaternion(frame));
    const headQ = this.wq('Head').multiply(this.rest.Head.q.clone().invert());
    const hipQ = this.wq('Hips').multiply(this.rest.Hips.q.clone().invert());
    for (const [sd, s] of [['L', 1], ['R', -1]]) {
      const S = sd === 'L' ? 'Left' : 'Right';
      A['hip' + sd] = off('Hips', s * 0.17, 0.02, 0.0, hipQ);
      A['waist' + sd] = off('Spine', s * 0.15, 0.02, 0.0, hipQ);
      A['backPocket' + sd] = off('Hips', s * 0.1, -0.07, -0.13, hipQ);
      A['pocket' + sd] = off(S + 'UpLeg', s * 0.105, -0.03, 0.06, hipQ);
      A['thigh' + sd] = off(S + 'UpLeg', s * 0.03, -0.2, 0.11, hipQ);
      A['knee' + sd] = this.wp(S + 'Leg').add(V(0, 0.05 * k, 0.09 * k).applyQuaternion(hipQ));
      A['shoulder' + sd] = off(S + 'Arm', 0, 0.06, 0.0);
      A['hair' + sd] = off('Head', s * 0.1, 0.14, -0.04, headQ);
      A['ear' + sd] = off('Head', s * 0.1, 0.08, 0.0, headQ);
      A['cheek' + sd] = off('Head', s * 0.07, 0.04, 0.09, headQ);
      A['nape' + sd] = off('Head', s * 0.04, 0.0, -0.1, headQ);
      A['chestSide' + sd] = off('Spine2', s * 0.12, 0.04, 0.12);
    }
    A.chin = off('Head', 0, 0.0, 0.13, headQ);
    A.headTop = off('Head', 0, 0.24, 0.0, headQ);
    A.forehead = off('Head', 0, 0.15, 0.11, headQ);
    A.chest = off('Spine2', 0, 0.06, 0.15);
    A.belly = off('Spine', 0, 0.0, 0.15, hipQ);
    A.lowBack = off('Spine', 0, 0.0, -0.14, hipQ);
    return A;
  }

  /* landmarks in the same order MediaPipe uses for the joints we compare */
  landmarks() {
    const g = n => this.wp(n);
    const headQ = this.wq('Head').multiply(this.rest.Head.q.clone().invert());
    return {
      nose: this.wp('Head').add(V(0, 0.08 * this.k, 0.11 * this.k).applyQuaternion(headQ)),
      lShoulder: g('LeftArm'), rShoulder: g('RightArm'), lElbow: g('LeftForeArm'), rElbow: g('RightForeArm'),
      lWrist: g('LeftHand'), rWrist: g('RightHand'), lHip: g('LeftUpLeg'), rHip: g('RightUpLeg'),
      lKnee: g('LeftLeg'), rKnee: g('RightLeg'), lAnkle: g('LeftFoot'), rAnkle: g('RightFoot')
    };
  }

  /* collision and sanity checks; returns a list of problems (empty = good) */
  validate(others = []) {
    const probs = [...new Set(this.report?.miss || [])];
    const R = this.report || {};
    for (const j of ['LeftElbow', 'RightElbow']) if (R[j] > 150) probs.push(`${j} bent ${R[j].toFixed(0)}°`);
    for (const j of ['LeftKnee', 'RightKnee']) if (R[j] > 155) probs.push(`${j} bent ${R[j].toFixed(0)}°`);
    const caps = this.capsules();
    const adj = new Set(['torso|chest', 'chest|head', 'torso|thL', 'torso|thR', 'thL|shL', 'thR|shR', 'chest|uaL', 'chest|uaR', 'uaL|faL', 'uaR|faR', 'thL|thR']);
    const pairs = [];
    const keys = Object.keys(caps);
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i], b = keys[j]; if (adj.has(a + '|' + b) || adj.has(b + '|' + a)) continue;
      pairs.push([caps[a], caps[b], a, b, false]);
    }
    for (const o of others) { const c2 = o.capsules(); for (const a in caps) for (const b in c2) pairs.push([caps[a], c2[b], a, 'partner.' + b, true]); }
    for (const [A, B, a, b, partner] of pairs) {
      const d = segSeg(A.a, A.b, B.a, B.b), pen = A.r + B.r - d;
      const forearmOnBody = /^fa/.test(a) || /^fa/.test(b) || /fa[LR]$/.test(b);
      // a forearm may rest on the body (hand on hip etc.) but not sink into it
      const armOnTorso = /^(ua|fa)/.test(a) && /torso|chest/.test(b) || /^(ua|fa)/.test(b) && /torso|chest/.test(a);
      const legsTouch = /^(sh|th|ua)/.test(a) && /^(sh|th)/.test(b);
      const handOnHand = partner && /^fa/.test(a) && /fa[LR]$/.test(b);
      const allow = handOnHand ? 0.9 * Math.min(A.r, B.r) + 0.02 * this.k : Math.max((forearmOnBody ? 0.55 : armOnTorso || legsTouch ? 0.4 : 0.25) * Math.min(A.r, B.r), forearmOnBody ? 0.016 * this.k : 0) + (partner ? 0.02 * this.k : 0);
      if (pen > allow) probs.push(`${a} intersects ${b} by ${(pen * 100).toFixed(1)}cm`);
    }
    // hair volume (the female model's buns)
    const hair = this.hairBalls();
    for (const h of hair) {
      for (const c of ['uaL', 'uaR', 'faL', 'faR']) {
        const d = segSeg(h.a, h.a, caps[c].a, caps[c].b), pen = h.r + caps[c].r - d;
        if (pen > 0.55 * caps[c].r) probs.push(`${c} through hair by ${(pen * 100).toFixed(1)}cm`);
      }
      for (const o of others) { const c2 = o.capsules(); for (const b in c2) { const d = segSeg(h.a, h.a, c2[b].a, c2[b].b), pen = h.r + c2[b].r - d; if (pen > 0.45 * c2[b].r + 0.015 * this.k) probs.push(`hair intersects partner.${b} by ${(pen * 100).toFixed(1)}cm`); } }
    }
    // hands must not go through the floor
    for (const f of ['LeftHandMiddle3', 'RightHandMiddle3', 'LeftHandIndex3', 'RightHandIndex3']) if (this.b[f] && this.wp(f).y < 0.005) probs.push(`${f} below floor`);
    // feet: the lower foot must stand on the ground, none under it
    const yl = this.wp('LeftToeBase').y, yr = this.wp('RightToeBase').y;
    if (Math.min(yl, yr) < -0.02 * this.k) probs.push('foot below ground');
    return probs;
  }
  hairBalls() {
    if (!this.hasHair) return [];
    const k = this.k, hq = this.wq('Head').multiply(this.rest.Head.q.clone().invert());
    return [1, -1].map(s => ({ a: this.wp('Head').add(V(s * 0.13 * k, 0.16 * k, -0.03 * k).applyQuaternion(hq)), r: 0.075 * k }));
  }
  capsules() {
    const C = {};
    for (const s in this.segs) {
      const [a, b] = this.segs[s];
      const pa = this.wp(a), pb = this.b[b] ? this.wp(b) : pa.clone().add(V(0, 0.2 * this.k, 0));
      // shorten each capsule a little at the joints so neighbours don't count
      const ab = V().subVectors(pb, pa);
      C[s] = { a: pa.clone().addScaledVector(ab, 0.12), b: pa.clone().addScaledVector(ab, 0.88), r: this.rad[s] };
    }
    return C;
  }
}

function segSeg(p1, q1, p2, q2) { return segSegPts(p1, q1, p2, q2)[0]; }
function segSegPts(p1, q1, p2, q2) {
  const d1 = V().subVectors(q1, p1), d2 = V().subVectors(q2, p2), r = V().subVectors(p1, p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  s = den > 1e-9 ? THREE.MathUtils.clamp((b * f - c * e) / den, 0, 1) : 0;
  t = (b * s + f) / e;
  if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
  if (!(e > 1e-9)) { t = 0; s = a > 1e-9 ? THREE.MathUtils.clamp(-c / a, 0, 1) : 0; }
  const A = p1.clone().addScaledVector(d1, s), B = p2.clone().addScaledVector(d2, t);
  return [A.distanceTo(B), A, B];
}

/* build the figures of a pose: solo or several people */
export async function buildPose(pose, urls, matFn) {
  const figs = [];
  for (const f of pose.figures) {
    const g = await loadModel(urls[f.model]);
    const fig = new Figure(g, matFn());
    fig.apply(f.pose, { x: f.at ? f.at[0] : 0, z: f.at ? f.at[1] : 0, turn: f.turn || 0 });
    figs.push(fig);
  }
  pose.figures.forEach((f, i) => figs[i].applyArms(f.pose, figs[f.partner ?? (i === 0 ? 1 : 0)]));
  for (let pass = 0; pass < 2; pass++) figs.forEach((f, i) => { const r = pose.figures[i].pose.relax; if (r !== false) f.relax(r === 'self' ? [] : figs.filter((_, j) => j !== i)); });
  return figs;
}
