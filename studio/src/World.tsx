import { Billboard, Environment, Lightformer, Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Assets, PORTRAIT_H, PORTRAIT_W } from "./assets";
import { T, clamp01, easeInOut, easeOut, prog, rng, smooth } from "./timeline";

/* ---------- layout of the world ---------- */
const GLOBE_POS = new THREE.Vector3(0, -0.6, -26);
const GLOBE_R = 5;
const PORTRAIT_POS = new THREE.Vector3(0, 1.25, -112);
const CROWN_B = new THREE.Vector3(0, 1.55, -112);
const BG = "#0d0a08";
const GOLD = new THREE.Color("#e8c690");
const N = PORTRAIT_W * PORTRAIT_H;

/* ---------- globe helpers ---------- */
const ll = (lat: number, lon: number, r = GLOBE_R) => {
  const phi = (lat * Math.PI) / 180;
  const a = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.cos(phi) * Math.cos(a), r * Math.sin(phi), r * Math.cos(phi) * Math.sin(a));
};
const TLV = { lat: 32.0, lon: 34.9 };
const ROUTES = [
  { lat: 37.9, lon: 23.7 },
  { lat: 50.1, lon: 14.4 },
  { lat: 47.5, lon: 19.0 },
  { lat: 25.2, lon: 55.3 },
  { lat: 41.8, lon: 12.2 },
  { lat: 34.9, lon: 33.6 },
  { lat: 51.5, lon: -0.4 },
  { lat: 52.5, lon: 13.4 },
  { lat: 40.6, lon: -73.8 },
];
const tlvLocal = ll(TLV.lat, TLV.lon);
const BASE_ROT_Y = Math.atan2(-tlvLocal.x, tlvLocal.z);
const BASE_ROT_X = ((TLV.lat * Math.PI) / 180) * 0.72;
const globeEuler = (f: number) =>
  new THREE.Euler(BASE_ROT_X, BASE_ROT_Y + 0.22 - (f - 150) * 0.0009, 0, "XYZ");
const globeToWorld = (v: THREE.Vector3, f: number) => v.clone().applyEuler(globeEuler(f)).add(GLOBE_POS);

/* ---------- plane path ---------- */
const PLANE_START_F = T.planeFly[0];
const israelWorld = globeToWorld(ll(TLV.lat, TLV.lon, GLOBE_R * 1.01), PLANE_START_F);
const PLANE_CURVE = new THREE.CatmullRomCurve3(
  [
    israelWorld,
    israelWorld.clone().add(new THREE.Vector3(0.15, 1.3, 1.4)),
    new THREE.Vector3(0.2, 5.2, -20.5),
    new THREE.Vector3(0, 7.6, -26.5),
    new THREE.Vector3(-0.2, 5.4, -33),
    new THREE.Vector3(0, 2.2, -41),
    new THREE.Vector3(0.25, 1.75, -54),
    new THREE.Vector3(-0.25, 1.85, -68),
    new THREE.Vector3(0, 2.0, -84),
    new THREE.Vector3(0, 4.6, -96),
    new THREE.Vector3(0, 10.5, -103),
  ],
  false,
  "centripetal",
);
// arc-length progress over time: gentle takeoff, slower glide through the destination corridor
const U_TABLE = (() => {
  const S = 2000;
  const speed = (t: number) => {
    const takeoff = 0.12 + 0.88 * smooth(t / 0.1);
    const corridor = 1 - 0.42 * smooth((t - 0.22) / 0.12) * (1 - smooth((t - 0.82) / 0.1));
    return takeoff * corridor;
  };
  const acc = new Float32Array(S + 1);
  for (let i = 1; i <= S; i++) acc[i] = acc[i - 1] + speed(i / S);
  for (let i = 0; i <= S; i++) acc[i] /= acc[S];
  return acc;
})();
const planeU = (f: number) => {
  const t = prog(f, T.planeFly) * 2000;
  const i = Math.floor(t);
  if (i >= 2000) return 1;
  return U_TABLE[i] + (U_TABLE[i + 1] - U_TABLE[i]) * (t - i);
};
const CARD_U = [0.36, 0.43, 0.5, 0.57, 0.64, 0.71];

/* ---------- camera ---------- */
type Key = { f: number; p: [number, number, number]; t: [number, number, number] };
const KEYS: Key[] = [
  { f: 0, p: [0, 1.0, 10.5], t: [0, -0.75, 0] },
  { f: 120, p: [0.3, 0.6, 6.1], t: [0, -0.55, 0] },
  { f: 175, p: [0.15, 0.25, 5.0], t: [0, -0.15, 0] },
  { f: 228, p: [0, 0.0, 0.9], t: [0, 0.0, -10] },
  { f: 262, p: [0, 0.4, -6.5], t: [0, -0.4, -26] },
  { f: 300, p: [0.4, 1.3, -12.6], t: [0, -0.2, -26] },
  { f: 340, p: [0.7, 1.6, -13.6], t: [0, 0.2, -23] },
  { f: 640, p: [0, 1.6, -94], t: [0, 0.6, -112] },
  { f: 730, p: [0.4, 0.55, -103.0], t: [0, 0.15, -112] },
  { f: 830, p: [-0.2, 0.5, -103.5], t: [0, 0.15, -112] },
  { f: 940, p: [0.2, 0.75, -103.2], t: [0, 0.45, -112] },
  { f: 1080, p: [0, 0.8, -102.6], t: [0, 0.55, -112] },
];
const keyCurveP = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.p)), false, "centripetal");
const keyCurveT = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k.t)), false, "centripetal");
const keyParam = (f: number) => {
  // map frame → spline parameter, eased between neighbouring keys (velocity continuous enough with smooth)
  const n = KEYS.length - 1;
  for (let i = 0; i < n; i++) {
    if (f <= KEYS[i + 1].f) {
      const local = (f - KEYS[i].f) / (KEYS[i + 1].f - KEYS[i].f);
      // gentle ease only at the very start and very end of the film; linear-ish elsewhere keeps motion continuous
      const l = i === 0 ? easeOut(local) * 0.5 + local * 0.5 : i === n - 1 ? 1 - Math.pow(1 - local, 2) : local;
      return (i + clamp01(l)) / n;
    }
  }
  return 1;
};

const cameraAt = (f: number) => {
  const kp = keyParam(f);
  const pos = keyCurveP.getPoint(kp);
  const tgt = keyCurveT.getPoint(kp);
  // follow the plane between the globe and the portrait
  const wIn = smooth((f - 318) / 70);
  const wOut = 1 - smooth((f - 575) / 75);
  const w = Math.min(wIn, wOut);
  if (w > 0) {
    const u = planeU(f);
    const planeP = PLANE_CURVE.getPointAt(u);
    const back = PLANE_CURVE.getPointAt(Math.max(0, u - 0.045));
    const followP = back.add(new THREE.Vector3(0.6 * Math.sin(f * 0.012), 0.9, 0));
    const ahead = PLANE_CURVE.getPointAt(Math.min(1, u + 0.02));
    const followT = planeP.clone().lerp(ahead, 0.5);
    pos.lerp(followP, w);
    tgt.lerp(followT, w);
  }
  return { pos, tgt };
};

const CameraRig = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const { pos, tgt } = cameraAt(f);
  camera.position.copy(pos);
  camera.up.set(Math.sin(f * 0.006) * 0.03, 1, 0);
  camera.lookAt(tgt);
  (camera as THREE.PerspectiveCamera).fov = 50;
  (camera as THREE.PerspectiveCamera).near = 0.05;
  (camera as THREE.PerspectiveCamera).far = 400;
  camera.updateProjectionMatrix();
  return null;
};

/* ---------- materials ---------- */
const useGold = () =>
  useMemo(
    () => ({
      gold: new THREE.MeshStandardMaterial({ color: "#e3bd7f", metalness: 1, roughness: 0.22, transparent: true }),
      goldDark: new THREE.MeshStandardMaterial({ color: "#b07a45", metalness: 1, roughness: 0.32, transparent: true }),
      ruby: new THREE.MeshStandardMaterial({ color: "#9e1b2c", metalness: 0.3, roughness: 0.08, emissive: "#3a0510", transparent: true }),
      sapphire: new THREE.MeshStandardMaterial({ color: "#1d3f8f", metalness: 0.3, roughness: 0.08, emissive: "#06102a", transparent: true }),
      pearl: new THREE.MeshStandardMaterial({ color: "#fff6e8", metalness: 0.15, roughness: 0.18, transparent: true }),
    }),
    [],
  );

/* ---------- crown ---------- */
const SPIKES = 8;
const crownPoints = (seed: number) => {
  const r = rng(seed);
  const out = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const k = r();
    let x: number, y: number, z: number;
    if (k < 0.5) {
      const a = r() * Math.PI * 2;
      const rad = 1 + (r() - 0.5) * 0.04;
      y = -0.27 + r() * 0.44;
      x = Math.cos(a) * rad;
      z = Math.sin(a) * rad;
    } else if (k < 0.92) {
      const s = Math.floor(r() * SPIKES);
      const a0 = (s / SPIKES) * Math.PI * 2;
      const h = Math.pow(r(), 0.8);
      const w = (1 - h) * 0.3 * (r() - 0.5) * 2;
      const a = a0 + w;
      y = 0.17 + h * 0.66;
      const rad = 1 - h * 0.06;
      x = Math.cos(a) * rad;
      z = Math.sin(a) * rad;
    } else {
      const s = Math.floor(r() * SPIKES);
      const a = (s / SPIKES) * Math.PI * 2;
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.075);
      x = Math.cos(a) * 0.94 + v.x;
      y = 0.9 + v.y;
      z = Math.sin(a) * 0.94 + v.z;
    }
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }
  return out;
};

const Crown: React.FC<{ opacity: number } & JSX.IntrinsicElements["group"]> = ({ opacity, ...props }) => {
  const m = useGold();
  const spike = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.26, 0);
    s.quadraticCurveTo(-0.08, 0.25, 0, 0.66);
    s.quadraticCurveTo(0.08, 0.25, 0.26, 0);
    s.lineTo(-0.26, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 24 });
    g.translate(0, 0, -0.025);
    return g;
  }, []);
  Object.values(m).forEach((mat) => {
    mat.opacity = opacity;
    mat.visible = opacity > 0.002;
  });
  return (
    <group {...props}>
      <mesh material={m.gold}>
        <cylinderGeometry args={[1, 1, 0.42, 96, 1, true]} />
      </mesh>
      <mesh material={m.goldDark} position={[0, -0.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.045, 16, 128]} />
      </mesh>
      <mesh material={m.gold} position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.035, 16, 128]} />
      </mesh>
      {Array.from({ length: SPIKES }).map((_, i) => {
        const a = (i / SPIKES) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 0.985, 0.17, Math.sin(a) * 0.985]} rotation={[0, -a + Math.PI / 2, 0]}>
            <mesh geometry={spike} material={m.gold} />
            <mesh material={m.pearl} position={[0, 0.73, 0]}>
              <sphereGeometry args={[0.075, 32, 32]} />
            </mesh>
            <mesh material={i % 2 ? m.sapphire : m.ruby} position={[0, -0.05, 0.045]} rotation={[0, 0, Math.PI / 4]}>
              <octahedronGeometry args={[0.075, 0]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/* ---------- particles: crown birth + portrait explosion ---------- */
const sprite = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.45, "rgba(255,255,255,0.85)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
})();

const Particles: React.FC<{ assets: Assets }> = ({ assets }) => {
  const f = useCurrentFrame();
  const data = useMemo(() => {
    const r = rng(7);
    const start = new Float32Array(N * 3);
    const dir = new Float32Array(N * 3);
    const goldCol = new Float32Array(N * 3);
    const delay = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      const rad = 4 + r() * 7;
      start[i * 3] = v.x * rad;
      start[i * 3 + 1] = v.y * rad * 0.8 + 0.5;
      start[i * 3 + 2] = v.z * rad - 2;
      const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      dir[i * 3] = d.x;
      dir[i * 3 + 1] = d.y;
      dir[i * 3 + 2] = d.z * 0.6 + 0.35;
      const c = GOLD.clone().offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.2, (r() - 0.5) * 0.25);
      goldCol[i * 3] = c.r;
      goldCol[i * 3 + 1] = c.g;
      goldCol[i * 3 + 2] = c.b;
      delay[i] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new THREE.PointsMaterial({
      size: 0.05,
      map: sprite,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
    });
    return { start, dir, goldCol, delay, crownA: crownPoints(11), crownB: crownPoints(23), geo, mat };
  }, []);

  const pos = data.geo.attributes.position.array as Float32Array;
  const col = data.geo.attributes.color.array as Float32Array;
  let visible = false;
  let opacity = 0;

  if (f < 160) {
    visible = true;
    opacity = 1 - smooth((f - 112) / 40);
    data.mat.size = 0.035;
    data.mat.blending = THREE.AdditiveBlending;
    for (let i = 0; i < N; i++) {
      const e = easeInOut(clamp01(f / 118 - data.delay[i] * 0.18));
      const ang = (1 - e) * (2.6 + data.delay[i]);
      const sx = data.start[i * 3];
      const sz = data.start[i * 3 + 2];
      const rx = sx * Math.cos(ang) - sz * Math.sin(ang);
      const rz = sx * Math.sin(ang) + sz * Math.cos(ang);
      pos[i * 3] = rx + (data.crownA[i * 3] - rx) * e;
      pos[i * 3 + 1] = data.start[i * 3 + 1] + (data.crownA[i * 3 + 1] - data.start[i * 3 + 1]) * e;
      pos[i * 3 + 2] = rz + (data.crownA[i * 3 + 2] - rz) * e;
      const glow = 1 + (1 - e) * 0.6;
      col[i * 3] = data.goldCol[i * 3] * glow;
      col[i * 3 + 1] = data.goldCol[i * 3 + 1] * glow;
      col[i * 3 + 2] = data.goldCol[i * 3 + 2] * glow;
    }
  } else if (f >= 822 && f < 1015) {
    visible = true;
    opacity = smooth((f - 822) / 10) * (1 - smooth((f - 958) / 36));
    const e1 = easeOut(prog(f, T.explode));
    const spin = (f - 900) * 0.012;
    data.mat.blending = THREE.NormalBlending;
    data.mat.size = 0.072 - 0.012 * e1;
    for (let i = 0; i < N; i++) {
      const px = i % PORTRAIT_W;
      const py = Math.floor(i / PORTRAIT_W);
      const bx = PORTRAIT_POS.x + (px / (PORTRAIT_W - 1) - 0.5) * 3;
      const by = PORTRAIT_POS.y + (0.5 - py / (PORTRAIT_H - 1)) * 4;
      const bz = PORTRAIT_POS.z + 0.03;
      const d = 0.6 * (1 - py / (PORTRAIT_H - 1)) + 0.4 * data.delay[i];
      const local = easeOut(clamp01((f - T.explode[0] - d * 30) / (T.explode[1] - T.explode[0] - 14)));
      const mag = local * (1.6 + d * 2.6);
      const swirl = local * 1.4;
      const ex = bx + data.dir[i * 3] * mag + Math.sin(by * 2 + swirl) * 0.25 * local;
      const ey = by + data.dir[i * 3 + 1] * mag + 0.6 * local;
      const ez = bz + data.dir[i * 3 + 2] * mag;
      const e2 = easeInOut(clamp01((f - T.reform[0] - d * 18) / (T.reform[1] - T.reform[0] - 18)));
      const cx0 = data.crownB[i * 3] * 1.25;
      const cz0 = data.crownB[i * 3 + 2] * 1.25;
      const cx = CROWN_B.x + cx0 * Math.cos(spin) - cz0 * Math.sin(spin);
      const cy = CROWN_B.y + data.crownB[i * 3 + 1] * 1.25;
      const cz = CROWN_B.z + cx0 * Math.sin(spin) + cz0 * Math.cos(spin);
      pos[i * 3] = ex + (cx - ex) * e2;
      pos[i * 3 + 1] = ey + (cy - ey) * e2;
      pos[i * 3 + 2] = ez + (cz - ez) * e2;
      const pc = assets.portraitPixels;
      const B = 1.45;
      const k = clamp01(e2 * 1.4 + local * 0.25);
      col[i * 3] = pc[i * 3] * B + (data.goldCol[i * 3] * 1.2 - pc[i * 3] * B) * k;
      col[i * 3 + 1] = pc[i * 3 + 1] * B + (data.goldCol[i * 3 + 1] * 1.2 - pc[i * 3 + 1] * B) * k;
      col[i * 3 + 2] = pc[i * 3 + 2] * B + (data.goldCol[i * 3 + 2] * 1.2 - pc[i * 3 + 2] * B) * k;
    }
    if (e1 > 0.6) data.mat.blending = THREE.AdditiveBlending;
  }
  data.mat.opacity = opacity;
  data.geo.attributes.position.needsUpdate = true;
  data.geo.attributes.color.needsUpdate = true;
  data.geo.computeBoundingSphere();
  return <points geometry={data.geo} material={data.mat} visible={visible && opacity > 0.001} frustumCulled={false} />;
};

/* ---------- floating gold dust through the whole world ---------- */
const Dust = () => {
  const f = useCurrentFrame();
  const { geo, base, mat } = useMemo(() => {
    const r = rng(99);
    const M = 2600;
    const base = new Float32Array(M * 4);
    for (let i = 0; i < M; i++) {
      base[i * 4] = (r() - 0.5) * 26;
      base[i * 4 + 1] = (r() - 0.5) * 20 + 2;
      base[i * 4 + 2] = 12 - r() * 138;
      base[i * 4 + 3] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M * 3), 3));
    const mat = new THREE.PointsMaterial({ size: 0.035, color: "#f1d29d", map: sprite, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    return { geo, base, mat };
  }, []);
  const p = geo.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length / 3; i++) {
    const s = base[i * 4 + 3];
    p[i * 3] = base[i * 4] + Math.sin(f * 0.01 + s * 20) * 0.3;
    p[i * 3 + 1] = base[i * 4 + 1] + ((f * 0.004 * (0.5 + s)) % 3);
    p[i * 3 + 2] = base[i * 4 + 2] + Math.cos(f * 0.008 + s * 13) * 0.3;
  }
  geo.attributes.position.needsUpdate = true;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};

/* ---------- globe ---------- */
const GLOW_SCALE = 1.45;
const glowTex = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const edge = 1 / GLOW_SCALE;
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, "rgba(232,198,144,0)");
  gr.addColorStop(edge * 0.9, "rgba(232,198,144,0.0)");
  gr.addColorStop(edge, "rgba(240,205,150,0.55)");
  gr.addColorStop(edge + 0.05, "rgba(232,180,120,0.22)");
  gr.addColorStop(1, "rgba(176,122,69,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(c);
})();

const Globe: React.FC<{ assets: Assets }> = ({ assets }) => {
  const f = useCurrentFrame();
  const arcs = useMemo(
    () =>
      ROUTES.map((d) => {
        const a = ll(TLV.lat, TLV.lon, GLOBE_R * 1.005);
        const b = ll(d.lat, d.lon, GLOBE_R * 1.005);
        const dist = a.distanceTo(b);
        const mid = a.clone().add(b).normalize().multiplyScalar(GLOBE_R * 1.005 + dist * 0.32);
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        return { pts: curve.getPoints(64), end: b };
      }),
    [],
  );
  const visible = f > 150 && f < 520;
  if (!visible) return null;
  const rot = globeEuler(f);
  return (
    <>
    <Billboard position={GLOBE_POS}>
      <mesh>
        <planeGeometry args={[GLOBE_R * 2 * GLOW_SCALE, GLOBE_R * 2 * GLOW_SCALE]} />
        <meshBasicMaterial map={glowTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </Billboard>
    <group position={GLOBE_POS} rotation={rot}>
      <mesh>
        <sphereGeometry args={[GLOBE_R, 128, 96]} />
        <meshStandardMaterial map={assets.globe} emissiveMap={assets.globe} emissive="#ffffff" emissiveIntensity={0.75} roughness={0.65} metalness={0.25} />
      </mesh>
      {/* Tel Aviv beacon */}
      <mesh position={ll(TLV.lat, TLV.lon, GLOBE_R * 1.01)}>
        <sphereGeometry args={[0.07, 24, 24]} />
        <meshBasicMaterial color="#fff2d6" toneMapped={false} />
      </mesh>
      {[0, 1].map((k) => {
        const t = ((f + k * 22) % 44) / 44;
        const p = ll(TLV.lat, TLV.lon, GLOBE_R * 1.012);
        return (
          <mesh key={k} position={p} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize())} scale={0.1 + t * 0.55}>
            <ringGeometry args={[0.8, 1, 48]} />
            <meshBasicMaterial color="#e8c690" transparent opacity={(1 - t) * 0.8} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        );
      })}
      {arcs.map((arc, i) => {
        const p = easeInOut(clamp01((f - T.arcs[0] - i * 7) / 52));
        const n = Math.max(2, Math.ceil(p * arc.pts.length));
        if (p <= 0) return null;
        return (
          <group key={i}>
            <Line points={arc.pts.slice(0, n)} color="#f0cf96" lineWidth={3.2} transparent opacity={0.95} toneMapped={false} />
            {p >= 1 && (
              <mesh position={arc.end}>
                <sphereGeometry args={[0.055 + 0.02 * Math.sin(f * 0.2 + i), 16, 16]} />
                <meshBasicMaterial color="#fff2d6" toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
    </>
  );
};

/* ---------- plane ---------- */
const Plane = () => {
  const f = useCurrentFrame();
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#f7f1e6", metalness: 0.55, roughness: 0.25 }),
      gold: new THREE.MeshStandardMaterial({ color: "#e3bd7f", metalness: 1, roughness: 0.2 }),
      glass: new THREE.MeshStandardMaterial({ color: "#1d1813", metalness: 0.8, roughness: 0.1 }),
    }),
    [],
  );
  if (f < PLANE_START_F || f > 640) return null;
  const u = planeU(f);
  const p = PLANE_CURVE.getPointAt(u);
  const ahead = PLANE_CURVE.getPointAt(Math.min(1, u + 0.004));
  const tangent = PLANE_CURVE.getTangentAt(u);
  const tangent2 = PLANE_CURVE.getTangentAt(Math.min(1, u + 0.02));
  const bank = THREE.MathUtils.clamp((tangent2.x - tangent.x) * -25, -0.6, 0.6) + Math.sin(f * 0.05) * 0.06;
  const takeoff = smooth((f - PLANE_START_F) / 25);
  const obj = new THREE.Object3D();
  obj.position.copy(p);
  obj.lookAt(ahead.lengthSq() ? ahead : p.clone().add(tangent));
  obj.rotateZ(bank);
  const trail: THREE.Vector3[] = [];
  const colors: [number, number, number][] = [];
  const bg = new THREE.Color(BG);
  for (let k = 0; k <= 30; k++) {
    const uu = Math.max(0, u - 0.025 + (0.025 * k) / 30);
    trail.push(PLANE_CURVE.getPointAt(uu).add(new THREE.Vector3(0, -0.02, 0)));
    const c = bg.clone().lerp(GOLD, Math.pow(k / 30, 1.5));
    colors.push([c.r, c.g, c.b]);
  }
  return (
    <>
      <group position={obj.position} quaternion={obj.quaternion} scale={0.42 * takeoff}>
        <mesh material={mats.body} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.11, 0.95, 12, 32]} />
        </mesh>
        <mesh material={mats.glass} position={[0, 0.06, 0.5]} scale={[0.75, 0.5, 1]}>
          <sphereGeometry args={[0.1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh material={mats.body} position={[0, -0.02, 0.02]} rotation={[0, 0, 0]}>
          <boxGeometry args={[1.5, 0.025, 0.26]} />
        </mesh>
        <mesh material={mats.gold} position={[0, -0.02, -0.11]}>
          <boxGeometry args={[1.5, 0.03, 0.03]} />
        </mesh>
        <mesh material={mats.body} position={[0, 0.17, -0.5]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[0.025, 0.3, 0.2]} />
        </mesh>
        <mesh material={mats.gold} position={[0, 0.02, -0.52]}>
          <boxGeometry args={[0.5, 0.02, 0.14]} />
        </mesh>
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} material={mats.gold} position={[x, -0.09, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.04, 0.22, 20]} />
          </mesh>
        ))}
        <pointLight color="#ffd9a0" intensity={3} distance={4} position={[0, 0.4, 0.4]} />
      </group>
    </>
  );
};

/* ---------- destination cards ---------- */
const Cards: React.FC<{ assets: Assets }> = ({ assets }) => {
  const f = useCurrentFrame();
  const edges = useMemo(() => CARD_U.map(() => new THREE.MeshStandardMaterial({ color: "#d6ad6e", metalness: 1, roughness: 0.25, transparent: true })), []);
  if (f < 330 || f > 700) return null;
  return (
    <>
      {CARD_U.map((cu, i) => {
        const side = i % 2 === 0 ? 1 : -1;
        const appear = smooth((f - 350 - i * 22) / 40);
        const c = PLANE_CURVE.getPointAt(cu);
        const edge = edges[i];
        edge.opacity = appear;
        if (appear < 0.01) return null;
        return (
          <group
            key={i}
            position={[side * 1.95, c.y + 0.15 + Math.sin(f * 0.025 + i) * 0.1 - (1 - appear) * 1.2, c.z]}
            rotation={[0, -side * 0.5 + Math.sin(f * 0.018 + i) * 0.05, side * 0.03]}
            scale={0.5 + appear * 0.62}
          >
            <mesh material={edge}>
              <boxGeometry args={[2.3, 3.3, 0.06]} />
            </mesh>
            <mesh position={[0, 0, 0.032]}>
              <planeGeometry args={[2.22, 3.21]} />
              <meshBasicMaterial map={assets.cards[i]} toneMapped={false} transparent opacity={appear} />
            </mesh>
          </group>
        );
      })}
    </>
  );
};

/* ---------- portrait ---------- */
const Portrait: React.FC<{ assets: Assets }> = ({ assets }) => {
  const f = useCurrentFrame();
  const m = useGold();
  if (f < 560 || f > 900) return null;
  const fade = 1 - smooth((f - 826) / 12);
  const appear = smooth((f - 600) / 80);
  Object.values(m).forEach((mat) => (mat.opacity = fade));
  const W = 3;
  const H = 4;
  const t = 0.16;
  return (
    <group position={PORTRAIT_POS} rotation={[0, Math.sin(f * 0.012) * 0.07, 0]}>
      {/* halo rings */}
      {[0, 1].map((k) => (
        <mesh key={k} position={[0, 0, -0.6 - k * 0.3]} rotation={[0, 0, f * (k ? -0.004 : 0.006)]} material={m.gold}>
          <torusGeometry args={[3.0 + k * 0.6, 0.018, 12, 200, Math.PI * 2 * appear]} />
        </mesh>
      ))}
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[W + 0.1, H + 0.1, 0.06]} />
        <meshStandardMaterial color="#0d0a08" transparent opacity={fade} />
      </mesh>
      <mesh position={[0, 0, 0.0]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial map={assets.portrait} toneMapped={false} transparent opacity={fade} />
      </mesh>
      {[
        [0, H / 2 + t / 2, W + 2 * t, t],
        [0, -H / 2 - t / 2, W + 2 * t, t],
        [W / 2 + t / 2, 0, t, H],
        [-W / 2 - t / 2, 0, t, H],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.03]} material={m.gold}>
          <boxGeometry args={[w, h, 0.16]} />
        </mesh>
      ))}
    </group>
  );
};

const FinalCrown = () => {
  const f = useCurrentFrame();
  if (f < T.finalCrown[0]) return null;
  const o = smooth(prog(f, T.finalCrown));
  const spin = (f - 900) * 0.012;
  return <Crown opacity={o} position={CROWN_B} rotation={[0.12, spin, 0]} scale={1.25} />;
};

const OpeningCrown = () => {
  const f = useCurrentFrame();
  if (f > 300) return null;
  const o = smooth(prog(f, T.crownSolid));
  const tilt = easeInOut(prog(f, T.portalTilt)) * (Math.PI / 2);
  return <Crown opacity={o} position={[0, 0, 0]} rotation={[tilt, 0, 0]} />;
};

export const World: React.FC<{ assets: Assets }> = ({ assets }) => {
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 16, 46]} />
      <CameraRig />
      <ambientLight intensity={0.35} color="#ffe6c4" />
      <directionalLight position={[4, 6, 5]} intensity={1.6} color="#ffe2b8" />
      <directionalLight position={[-5, 2, -3]} intensity={0.6} color="#b4c8ff" />
      <pointLight position={[0, 3, -108]} intensity={25} distance={14} color="#ffd59a" />
      <pointLight position={[2, 2, 2]} intensity={6} distance={8} color="#ffd59a" />
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.2} position={[0, 5, -6]} scale={[10, 2, 1]} color="#ffe7c2" />
        <Lightformer intensity={1.4} position={[-6, 1, 1]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color="#ffd08a" />
        <Lightformer intensity={1.0} position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#fff5e6" />
        <Lightformer intensity={0.6} position={[0, -4, 3]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} color="#7a4a2a" />
      </Environment>
      <Dust />
      <OpeningCrown />
      <Particles assets={assets} />
      <Globe assets={assets} />
      <Plane />
      <Cards assets={assets} />
      <Portrait assets={assets} />
      <FinalCrown />
    </>
  );
};
