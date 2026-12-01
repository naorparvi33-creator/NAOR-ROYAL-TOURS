import { Environment, Lightformer } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Building, Suitcase, Taxi, Traveler, clamp01, rng, smooth, useRoadTex, useWindowsTex } from "./models";

export type Tex = { naor: THREE.Texture; wink: THREE.Texture; bud: THREE.Texture; budTall: THREE.Texture };

/* ---------- shared helpers ---------- */
const Cam: React.FC<{ p: (f: number) => [number, number, number]; t: (f: number) => [number, number, number]; fov?: number }> = ({ p, t, fov = 42 }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  camera.position.set(...p(f));
  camera.lookAt(...t(f));
  const c = camera as THREE.PerspectiveCamera;
  c.fov = fov;
  c.near = 0.05;
  c.far = 600;
  c.updateProjectionMatrix();
  return null;
};
const lerp3 = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k) as [number, number, number];

const Lights: React.FC<{ warm?: boolean; dim?: boolean }> = ({ warm = true, dim = false }) => (
  <>
    <ambientLight intensity={dim ? 0.55 : 0.45} color={warm ? "#ffe6c8" : "#cfd6e0"} />
    <directionalLight position={[-6, 8, 6]} intensity={dim ? 0.9 : 2.2} color={warm ? "#ffd29a" : "#e3e8ef"} />
    <directionalLight position={[6, 3, -4]} intensity={0.5} color={warm ? "#a9c2ff" : "#b8c2cf"} />
    <Environment resolution={128} frames={1}>
      <Lightformer intensity={warm ? 2 : 1} position={[0, 6, -4]} scale={[12, 3, 1]} color={warm ? "#ffe2b6" : "#e6ebf2"} />
      <Lightformer intensity={1} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} color={warm ? "#ffcf8a" : "#d4dae3"} />
      <Lightformer intensity={0.8} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} color="#ffffff" />
    </Environment>
  </>
);

const Sky: React.FC<{ top: string; bottom: string }> = ({ top, bottom }) => {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 256;
    const g = c.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [top, bottom]);
  return <primitive attach="background" object={tex} />;
};

/** The animated character of Naor as a cut-out card standing in the 3D world. */
const NaorCard: React.FC<{ tex: THREE.Texture; height?: number } & JSX.IntrinsicElements["group"]> = ({ tex, height = 1.15, ...p }) => {
  const w = height * (708 / 528);
  return (
    <group {...p}>
      <mesh position={[0, height / 2, 0]}>
        <planeGeometry args={[w, height]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} alphaTest={0.02} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/* ================= 1 · airport ================= */
export const AirportScene: React.FC<{ tex: Tex; w: number; h: number }> = ({ tex, w, h }) => {
  const glass = useWindowsTex("#a9bccb", "#fff1d2", 0.7, 6, 3, 4);
  const road = useRoadTex();
  return (
    <ThreeCanvas width={w} height={h} dpr={1}>
      <Sky top="#7fb0e0" bottom="#f6d7a8" />
      <fog attach="fog" args={["#f2d6ae", 25, 80]} />
      <Lights />
      <Cam p={(f) => lerp3([2.4, 1.85, 4.6], [1.7, 2.0, 6.2], smooth(f / 150))} t={(f) => lerp3([1.7, 1.55, 0], [1.9, 1.7, -1], smooth(f / 150))} fov={44} />
      <AirportBody glass={glass} road={road} />
      <AirportAction tex={tex} />
    </ThreeCanvas>
  );
};
const AirportBody: React.FC<{ glass: THREE.Texture; road: THREE.Texture }> = ({ glass, road }) => (
  <>
    {/* pavement + road */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
      <planeGeometry args={[60, 12]} />
      <meshStandardMaterial color="#d9d2c4" roughness={0.9} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.01, 3]}>
      <planeGeometry args={[6, 60]} />
      <meshStandardMaterial map={road} roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.08, 0.1]}>
      <boxGeometry args={[60, 0.16, 0.3]} />
      <meshStandardMaterial color="#bfb6a6" />
    </mesh>
    {/* terminal facade */}
    <mesh position={[0, 4, -6]}>
      <boxGeometry args={[40, 8, 1]} />
      <meshStandardMaterial map={glass} metalness={0.15} roughness={0.25} />
    </mesh>
    <mesh position={[0, 8.3, -5.4]}>
      <boxGeometry args={[42, 0.6, 2.6]} />
      <meshStandardMaterial color="#e8e2d6" metalness={0.3} roughness={0.4} />
    </mesh>
    {[-12, -6, 0, 6, 12].map((x) => (
      <mesh key={x} position={[x, 4, -5.3]}>
        <cylinderGeometry args={[0.18, 0.18, 8, 16]} />
        <meshStandardMaterial color="#d8d2c4" metalness={0.5} roughness={0.3} />
      </mesh>
    ))}
    {/* palms in planters */}
    {[-9, 4.5, 9].map((x, i) => (
      <group key={i} position={[x, 0, -3.5]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.5, 0.42, 0.7, 20]} />
          <meshStandardMaterial color="#e9dfcf" />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.08, 0.12, 2.2, 8]} />
          <meshStandardMaterial color="#7a5a3a" />
        </mesh>
        {Array.from({ length: 7 }).map((_, k) => (
          <mesh key={k} position={[0, 2.7, 0]} rotation={[0.9, (k / 7) * Math.PI * 2, 0]}>
            <coneGeometry args={[0.18, 1.5, 4]} />
            <meshStandardMaterial color="#3f7d3a" />
          </mesh>
        ))}
      </group>
    ))}
    <Taxi position={[-6.5, 0, 3]} rotation={[0, Math.PI / 2, 0]} />
  </>
);
const AirportAction: React.FC<{ tex: Tex }> = ({ tex }) => {
  const f = useCurrentFrame();
  const doors = smooth((f - 10) / 25);
  const walkT = clamp01((f - 18) / 120);
  return (
    <>
      {/* sliding doors (right) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[3.2 + s * (0.55 + doors * 0.9), 1.3, -5.4]}>
          <boxGeometry args={[1.1, 2.6, 0.05]} />
          <meshStandardMaterial color="#9fc3dd" transparent opacity={0.45} metalness={0.8} roughness={0.05} />
        </mesh>
      ))}
      {/* the other traveler walks out of the terminal */}
      <Traveler position={[3.2 + walkT * 1.2, 0, -5 + walkT * 4.2]} rotation={[0, 0.25, 0]} walk={f * 0.22} scale={0.95} phone={smooth((f - 90) / 30)} />
      <Suitcase gold={false} eyeOpen={0.7} position={[3.75 + walkT * 1.2, 0, -5.2 + walkT * 4.2]} scale={0.42} />
      {/* Naor stands behind his taxi, waving */}
      <Taxi position={[0.1, 0, 1.6]} rotation={[0, Math.PI / 2, 0]} />
      <NaorCard tex={tex.naor} position={[1.45, 0.86 + Math.sin(f * 0.08) * 0.01, 0.35]} height={1.2} />
      <Suitcase position={[2.85, 0, 1.4]} scale={0.38} rotation={[0, -0.5, 0]} eyeOpen={0} />
    </>
  );
};

/* ================= 2 · the drive (split) ================= */
export const DriveCity: React.FC<{ tex: Tex; w: number; h: number }> = ({ tex, w, h }) => {
  const cream = useWindowsTex("#e9d7b8", "#ffe7b5", 0.55, 4, 5, 7, true);
  const peach = useWindowsTex("#e5c1a0", "#ffe7b5", 0.55, 4, 5, 8, true);
  const ochre = useWindowsTex("#d9b36d", "#fff0c8", 0.5, 4, 5, 9, true);
  const road = useRoadTex();
  const blocks = useMemo(() => {
    const r = rng(3);
    const out: { x: number; z: number; w: number; h: number; d: number; t: number; roof: string }[] = [];
    for (let z = -10; z > -150; z -= 7) {
      for (const side of [-1, 1]) {
        const dense = clamp01((-z - 10) / 60);
        if (r() > 0.25 + dense * 0.75) continue;
        out.push({ x: side * (7 + r() * 2), z, w: 5 + r() * 2, h: 6 + dense * 8 + r() * 4, d: 6, t: Math.floor(r() * 3), roof: ["#9a4a35", "#6e7f86", "#4f6b5d"][Math.floor(r() * 3)] });
      }
    }
    return out;
  }, []);
  const texs = [cream, peach, ochre];
  return (
    <ThreeCanvas width={w} height={h} dpr={1}>
      <Sky top="#6ea3d8" bottom="#ffd9a1" />
      <fog attach="fog" args={["#f6d8ae", 40, 160]} />
      <Lights />
      <DriveCityRig tex={tex} road={road} />
      {blocks.map((b, i) => (
        <Building key={i} position={[b.x, 0, b.z]} w={b.w} h={b.h} d={b.d} tex={texs[b.t]} roof={b.roof} />
      ))}
      {/* Budapest skyline: the real Parliament photo far ahead over the Danube */}
      <mesh position={[0, 26, -175]}>
        <planeGeometry args={[100, 62.5]} />
        <meshBasicMaterial map={tex.bud} toneMapped={false} fog={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -60]}>
        <planeGeometry args={[200, 300]} />
        <meshStandardMaterial color="#cdbfa6" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -60]}>
        <planeGeometry args={[8, 300]} />
        <meshStandardMaterial map={road} />
      </mesh>
    </ThreeCanvas>
  );
};
const DriveCityRig: React.FC<{ tex: Tex; road: THREE.Texture }> = ({ tex }) => {
  const f = useCurrentFrame();
  const z = -f * 0.32; // taxi drives into the city
  return (
    <>
      <Cam p={() => [4.4, 2.1, z + 5]} t={() => [0, 2.4, z - 14]} fov={48} />
      <group position={[1.2, 0, z]}>
        <Taxi wheelSpin={-f * 0.35} glassOpacity={0.3} />
        <NaorCard tex={tex.naor} position={[0.05, 0.7, -0.5]} height={0.58} rotation={[0, Math.PI / 2 - 0.35, 0]} />
      </group>
    </>
  );
};

export const DriveHighway: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const road = useRoadTex();
  const grey = useWindowsTex("#9a9c9f", "#d6d9dc", 0.2, 6, 2, 11);
  return (
    <ThreeCanvas width={w} height={h} dpr={1}>
      <Sky top="#aab4bf" bottom="#d8d9d4" />
      <fog attach="fog" args={["#cfd2d2", 30, 120]} />
      <Lights warm={false} dim />
      <HighwayRig grey={grey} road={road} />
    </ThreeCanvas>
  );
};
const HighwayRig: React.FC<{ grey: THREE.Texture; road: THREE.Texture }> = ({ grey, road }) => {
  const f = useCurrentFrame();
  const z = -f * 0.55;
  return (
    <>
      <Cam p={() => [6.2, 2.6, z + 6.5]} t={() => [0, 1.2, z - 5]} fov={46} />
      <group position={[1.2, 0, z]}>
        <Taxi wheelSpin={-f * 0.6} glassOpacity={0.3} />
        <Traveler position={[0.15, 0.1, -0.5]} rotation={[0, Math.PI / 2 - 0.3, 0]} scale={0.5} sad={0.7} phone={1} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, z - 60]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#a8a98f" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, z - 60]}>
        <planeGeometry args={[9, 400]} />
        <meshStandardMaterial map={road} />
      </mesh>
      {/* guard rail + power poles pass by, warehouses far away */}
      {Array.from({ length: 40 }).map((_, i) => {
        const pz = -i * 12 + ((f * 0.55) % 12) * 0 - 6;
        return (
          <group key={i} position={[-6, 0, pz]}>
            <mesh position={[0, 4, 0]}>
              <cylinderGeometry args={[0.08, 0.1, 8, 8]} />
              <meshStandardMaterial color="#6b6b66" />
            </mesh>
            <mesh position={[0, 7.6, 0]}>
              <boxGeometry args={[2, 0.08, 0.08]} />
              <meshStandardMaterial color="#6b6b66" />
            </mesh>
          </group>
        );
      })}
      <mesh position={[4.8, 0.45, z - 60]}>
        <boxGeometry args={[0.1, 0.3, 400]} />
        <meshStandardMaterial color="#b9bcbf" metalness={0.6} roughness={0.4} />
      </mesh>
      {[-40, -95, -150, -210].map((wz, i) => (
        <mesh key={i} position={[i % 2 ? 30 : -34, 4, wz]}>
          <boxGeometry args={[22, 8, 14]} />
          <meshStandardMaterial map={grey} />
        </mesh>
      ))}
    </>
  );
};

/* ================= 3 · suitcases wake up (split) ================= */
const CarInterior: React.FC<{ view: THREE.Texture | null; tint: string; speed: number }> = ({ view, tint, speed }) => {
  const f = useCurrentFrame();
  const t = useMemo(() => {
    if (!view) return null;
    const c = view.clone();
    c.wrapS = THREE.RepeatWrapping;
    c.needsUpdate = true;
    return c;
  }, [view]);
  if (t) t.offset.x = (f * speed) % 1;
  return (
    <>
      {/* back seat */}
      <mesh position={[0, 0.45, -0.35]}>
        <boxGeometry args={[3, 0.5, 1.1]} />
        <meshStandardMaterial color="#2c2622" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.15, -0.85]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[3, 1.3, 0.25]} />
        <meshStandardMaterial color="#3a322c" roughness={0.9} />
      </mesh>
      {/* window behind the seat */}
      <mesh position={[0, 2.05, -1.05]}>
        <planeGeometry args={[2.8, 0.9]} />
        {t ? <meshBasicMaterial map={t} toneMapped={false} /> : <meshBasicMaterial color={tint} />}
      </mesh>
      <mesh position={[0, 2.55, -1.04]}>
        <boxGeometry args={[3, 0.12, 0.05]} />
        <meshStandardMaterial color="#1b1816" />
      </mesh>
    </>
  );
};

export const GoldCaseScene: React.FC<{ tex: Tex; w: number; h: number }> = ({ tex, w, h }) => (
  <ThreeCanvas width={w} height={h} dpr={1}>
    <color attach="background" args={["#1a1512"]} />
    <Lights />
    <pointLight position={[0, 2.2, 0.8]} intensity={6} distance={5} color="#ffd59a" />
    <Cam p={(f) => [0.15, 1.35, 3.1 - smooth(f / 150) * 0.6]} t={() => [0, 1.15, 0]} fov={40} />
    <CarInterior view={tex.bud} tint="#000" speed={0.0016} />
    <GoldCase />
  </ThreeCanvas>
);
const GoldCase = () => {
  const f = useCurrentFrame();
  // closed → blink open (f 18) → glance at the window → huge smile and a happy bounce
  const open = f < 18 ? 0 : f < 24 ? smooth((f - 18) / 6) : f > 52 && f < 58 ? 0.15 : 1;
  const lookUp = smooth((f - 40) / 15) * (1 - smooth((f - 95) / 15));
  const smile = smooth((f - 70) / 18);
  const bounce = f > 80 ? Math.abs(Math.sin((f - 80) * 0.25)) * Math.exp(-(f - 80) / 50) : 0;
  return <Suitcase position={[0, 0.7 + bounce * 0.25, -0.1]} scale={0.62} eyeOpen={open} look={[lookUp * -0.3, lookUp * 1]} smile={smile} squash={bounce > 0.05 ? 0 : smooth((f - 76) / 4) * (1 - smooth((f - 80) / 4))} />;
};

export const GreyCaseScene: React.FC<{ w: number; h: number }> = ({ w, h }) => (
  <ThreeCanvas width={w} height={h} dpr={1}>
    <color attach="background" args={["#1d1e20"]} />
    <Lights warm={false} dim />
    <Cam p={() => [0.15, 1.35, 2.8]} t={() => [0, 1.15, 0]} fov={40} />
    <CarInterior view={null} tint="#9ea3a6" speed={0} />
    <GreyCase />
  </ThreeCanvas>
);
const GreyCase = () => {
  const f = useCurrentFrame();
  const yawn = f > 30 && f < 85 ? Math.sin(((f - 30) / 55) * Math.PI) : 0;
  const open = 0.55 - 0.35 * smooth((f - 85) / 40) + Math.sin(f * 0.05) * 0.05;
  return <Suitcase gold={false} position={[0, 0.7, -0.1]} scale={0.62} eyeOpen={open} look={[0, -0.6]} yawn={yawn} rotation={[0, 0, -smooth((f - 90) / 50) * 0.12]} />;
};

/* ================= 4 · arrival (split) ================= */
export const HotelGood: React.FC<{ tex: Tex; w: number; h: number }> = ({ tex, w, h }) => {
  const facade = useWindowsTex("#efe2c8", "#ffd98f", 0.85, 5, 5, 21, true);
  const side = useWindowsTex("#e6cfa9", "#ffd98f", 0.6, 4, 5, 22, true);
  return (
    <ThreeCanvas width={w} height={h} dpr={1}>
      <Sky top="#f3b27a" bottom="#ffe2b2" />
      <fog attach="fog" args={["#f7d9b0", 30, 110]} />
      <Lights />
      <pointLight position={[0, 3, 1]} intensity={8} distance={10} color="#ffcf88" />
      <Cam p={(f) => lerp3([2.6, 1.4, 7.5], [1.4, 3.2, 8.8], smooth(f / 240))} t={(f) => lerp3([0, 1.6, 0], [0, 3.2, -2], smooth(f / 240))} fov={44} />
      {/* classical hotel facade */}
      <mesh position={[0, 6, -4]}>
        <boxGeometry args={[14, 12, 4]} />
        <meshStandardMaterial map={facade} roughness={0.8} />
      </mesh>
      <mesh position={[0, 12.4, -3.8]}>
        <boxGeometry args={[14.6, 0.8, 4.4]} />
        <meshStandardMaterial color="#f3e7d0" />
      </mesh>
      <mesh position={[0, 14, -4]}>
        <sphereGeometry args={[2.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#3f6f63" metalness={0.4} roughness={0.4} />
      </mesh>
      {[-2.4, -0.8, 0.8, 2.4].map((x) => (
        <mesh key={x} position={[x, 1.9, -1.8]}>
          <cylinderGeometry args={[0.22, 0.26, 3.8, 20]} />
          <meshStandardMaterial color="#f5ecdc" />
        </mesh>
      ))}
      <mesh position={[0, 3.9, -1.6]}>
        <boxGeometry args={[6.4, 0.3, 1.2]} />
        <meshStandardMaterial color="#d6ad6e" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.4, -1.95]}>
        <boxGeometry args={[1.6, 2.8, 0.1]} />
        <meshStandardMaterial color="#ffd38a" emissive="#ffb85a" emissiveIntensity={0.6} />
      </mesh>
      <Building position={[-11, 0, -5]} w={7} h={11} d={6} tex={side} />
      <Building position={[11, 0, -5]} w={7} h={10} d={6} tex={side} roof="#6e7f86" />
      {/* the real Budapest skyline behind the street */}
      <mesh position={[0, 16, -60]}>
        <planeGeometry args={[80, 50]} />
        <meshBasicMaterial map={tex.bud} toneMapped={false} fog={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#c9b79a" roughness={0.9} />
      </mesh>
      {/* red carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.2]}>
        <planeGeometry args={[1.6, 4]} />
        <meshStandardMaterial color="#8e1b25" />
      </mesh>
      <HotelGoodAction tex={tex} />
    </ThreeCanvas>
  );
};
const HotelGoodAction: React.FC<{ tex: Tex }> = ({ tex }) => {
  const f = useCurrentFrame();
  const arrive = smooth(f / 60);
  return (
    <>
      <Taxi position={[-3.2 + arrive * 3.2 - 3.2, 0, 2.6]} rotation={[0, Math.PI / 2, 0]} wheelSpin={-arrive * 12} />
      {f > 55 && (
        <>
          <NaorCard tex={tex.naor} position={[1.1, 0.92 + (1 - smooth((f - 55) / 20)) * -0.4, 1.9]} height={1.2} />
          <Suitcase position={[2.1, 0, 2.4]} scale={0.48} eyeOpen={1} smile={1} look={[-0.6, 0.6]} rotation={[0, -0.4, 0]} />
        </>
      )}
      {/* low hedge in front hides his legs */}
      <mesh position={[1.3, 0.45, 2.7]}>
        <boxGeometry args={[3.2, 0.9, 0.6]} />
        <meshStandardMaterial color="#4c7a3f" roughness={0.9} />
      </mesh>
      <mesh position={[1.3, 0.92, 2.7]}>
        <boxGeometry args={[3.3, 0.06, 0.65]} />
        <meshStandardMaterial color="#d6ad6e" metalness={1} roughness={0.25} />
      </mesh>
    </>
  );
};

export const HotelBad: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const concrete = useWindowsTex("#8f9194", "#c9cfd4", 0.25, 6, 6, 31);
  const ware = useWindowsTex("#a3a39a", "#c9cfd4", 0.05, 3, 2, 32);
  return (
    <ThreeCanvas width={w} height={h} dpr={1}>
      <Sky top="#8e979f" bottom="#c3c6c4" />
      <fog attach="fog" args={["#bfc2c1", 20, 90]} />
      <Lights warm={false} dim />
      <Cam p={(f) => lerp3([2.4, 1.6, 8.5], [2.0, 1.7, 7.4], smooth(f / 240))} t={() => [0, 1.8, 0]} fov={44} />
      <mesh position={[-1, 5, -5]}>
        <boxGeometry args={[12, 10, 5]} />
        <meshStandardMaterial map={concrete} roughness={0.95} />
      </mesh>
      <BadSign />
      {[-22, 16, 30].map((x, i) => (
        <mesh key={i} position={[x, 3.5, -16 - i * 6]}>
          <boxGeometry args={[16, 7, 10]} />
          <meshStandardMaterial map={ware} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#8d8e86" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 6]}>
        <planeGeometry args={[120, 5]} />
        <meshStandardMaterial color="#55575b" />
      </mesh>
      <HotelBadAction />
    </ThreeCanvas>
  );
};
const BadSign = () => {
  const f = useCurrentFrame();
  const on = Math.sin(f * 1.7) + Math.sin(f * 0.43) > -0.4;
  return (
    <mesh position={[-1, 9.2, -2.4]}>
      <boxGeometry args={[4, 0.8, 0.2]} />
      <meshStandardMaterial color="#5a1a1a" emissive="#ff3b30" emissiveIntensity={on ? 1.4 : 0.05} />
    </mesh>
  );
};
const HotelBadAction = () => {
  const f = useCurrentFrame();
  const arrive = smooth(f / 70);
  return (
    <>
      <Taxi position={[-9 + arrive * 6, 0, 5.2]} rotation={[0, Math.PI / 2, 0]} wheelSpin={-arrive * 14} />
      {f > 60 && <Traveler position={[1.6, 0, 3.3]} rotation={[0, -0.5, 0]} sad={smooth((f - 120) / 30)} phone={smooth((f - 70) / 25)} />}
      {f > 60 && <Suitcase gold={false} position={[2.4, 0, 3.4]} scale={0.42} eyeOpen={0.35} yawn={0} rotation={[0, -0.5, 0]} />}
    </>
  );
};

/* ================= 5 · balcony + wink ================= */
export const BalconyScene: React.FC<{ tex: Tex; w: number; h: number }> = ({ tex, w, h }) => (
  <ThreeCanvas width={w} height={h} dpr={1}>
    <Sky top="#f19a5c" bottom="#ffd39b" />
    <Lights />
    <pointLight position={[2, 2.5, 2]} intensity={7} distance={8} color="#ffbf73" />
    <Cam p={(f) => lerp3([0.6, 1.55, 4.6], [0.15, 1.6, 3.3], smooth(f / 200))} t={() => [-0.1, 1.45, 0]} fov={42} />
    <BalconyBody tex={tex} />
  </ThreeCanvas>
);
const BalconyBody: React.FC<{ tex: Tex }> = ({ tex }) => {
  const f = useCurrentFrame();
  const winking = f > 118 && f < 136;
  const sun = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,226,170,0.95)");
    gr.addColorStop(0.3, "rgba(255,170,90,0.35)");
    gr.addColorStop(1, "rgba(255,140,60,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <>
      {/* Budapest at golden hour: the real Parliament photo as the view */}
      <mesh position={[0, 3.2, -14]}>
        <planeGeometry args={[30, 18.75]} />
        <meshBasicMaterial map={tex.bud} color="#ffd2a8" toneMapped={false} />
      </mesh>
      <mesh position={[8, 8, -13.5]}>
        <planeGeometry args={[14, 14]} />
        <meshBasicMaterial map={sun} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* balcony floor + balustrade */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]}>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color="#d8c3a0" roughness={0.6} />
      </mesh>
      <NaorCard tex={winking ? tex.wink : tex.naor} position={[-0.25, 0.98, 0.15]} height={1.25} rotation={[0, 0, winking ? -0.03 : 0]} />
      <Suitcase position={[1.05, 0, 0.35]} scale={0.5} eyeOpen={f > 120 && f < 132 ? 0.1 : 1} smile={1} look={[-0.7, 0.3]} rotation={[0, -0.35, 0]} />
      <group position={[0, 0, 0.95]}>
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[6, 0.1, 0.22]} />
          <meshStandardMaterial color="#d6ad6e" metalness={1} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[6, 0.12, 0.26]} />
          <meshStandardMaterial color="#efe4d1" />
        </mesh>
        {Array.from({ length: 21 }).map((_, i) => (
          <mesh key={i} position={[-3 + i * 0.3, 0.55, 0]}>
            <cylinderGeometry args={[0.055, 0.075, 0.9, 12]} />
            <meshStandardMaterial color="#f3e9d8" roughness={0.5} />
          </mesh>
        ))}
        {/* frosted panel behind the balusters so the cut-out's waist never shows */}
        <mesh position={[0, 0.55, -0.06]}>
          <planeGeometry args={[6, 0.95]} />
          <meshStandardMaterial color="#e9dcc6" transparent opacity={0.92} roughness={0.3} />
        </mesh>
      </group>
    </>
  );
};
