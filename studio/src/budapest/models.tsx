// Stylised 3D props for the Budapest film. Everything animates only from props driven by useCurrentFrame().
import { RoundedBox } from "@react-three/drei";
import React, { useMemo } from "react";
import * as THREE from "three";

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---------- canvas textures ---------- */
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};

export const useWindowsTex = (wall: string, win: string, lit: number, cols = 4, rows = 6, seed = 1, arch = false) =>
  useMemo(() => {
    const r = rng(seed);
    return canvasTex(256, 384, (g) => {
      g.fillStyle = wall;
      g.fillRect(0, 0, 256, 384);
      const cw = 256 / cols;
      const rh = 384 / rows;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const on = r() < lit;
          g.fillStyle = on ? win : "rgba(30,34,42,0.85)";
          const wx = x * cw + cw * 0.25;
          const wy = y * rh + rh * 0.2;
          const ww = cw * 0.5;
          const wh = rh * 0.55;
          g.beginPath();
          if (arch) {
            g.moveTo(wx, wy + wh);
            g.lineTo(wx, wy + ww / 2);
            g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
            g.lineTo(wx + ww, wy + wh);
          } else g.rect(wx, wy, ww, wh);
          g.fill();
          g.fillStyle = "rgba(255,255,255,0.18)";
          g.fillRect(wx - 3, wy + wh, ww + 6, 4);
        }
    });
  }, [wall, win, lit, cols, rows, seed, arch]);

export const useRoadTex = (dash = "#f4f1e6") =>
  useMemo(
    () =>
      canvasTex(
        128,
        512,
        (g) => {
          g.fillStyle = "#3b3d42";
          g.fillRect(0, 0, 128, 512);
          for (let i = 0; i < 3000; i++) {
            g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
            g.fillRect(Math.random() * 128, Math.random() * 512, 2, 2);
          }
          g.fillStyle = dash;
          g.fillRect(60, 0, 8, 220);
          g.fillStyle = "#e9e3cf";
          g.fillRect(4, 0, 5, 512);
          g.fillRect(119, 0, 5, 512);
        },
        [1, 20],
      ),
    [dash],
  );

/* ---------- taxi ---------- */
export const Taxi: React.FC<{ wheelSpin?: number; glassOpacity?: number } & JSX.IntrinsicElements["group"]> = ({ wheelSpin = 0, glassOpacity = 1, ...p }) => {
  const m = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#f2c230", metalness: 0.35, roughness: 0.3 }),
      glass: new THREE.MeshStandardMaterial({ color: "#1c2630", metalness: 0.8, roughness: 0.08, transparent: glassOpacity < 1, opacity: glassOpacity, depthWrite: glassOpacity >= 1 }),
      tyre: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.8 }),
      rim: new THREE.MeshStandardMaterial({ color: "#c9c9c9", metalness: 0.9, roughness: 0.25 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#e6e6e6", metalness: 1, roughness: 0.2 }),
      light: new THREE.MeshStandardMaterial({ color: "#fff6da", emissive: "#fff2c4", emissiveIntensity: 1.2 }),
      tail: new THREE.MeshStandardMaterial({ color: "#b3121e", emissive: "#7a0610", emissiveIntensity: 0.8 }),
    }),
    [glassOpacity],
  );
  return (
    <group {...p}>
      <RoundedBox args={[1.9, 0.55, 4.2]} radius={0.18} smoothness={4} position={[0, 0.55, 0]} material={m.body} />
      <RoundedBox args={[1.7, 0.55, 2.2]} radius={0.22} smoothness={4} position={[0, 1.05, -0.2]} material={m.glass} />
      <RoundedBox args={[1.72, 0.12, 2.0]} radius={0.05} smoothness={2} position={[0, 1.33, -0.2]} material={m.body} />
      <mesh position={[0, 1.5, -0.2]} material={m.light}>
        <boxGeometry args={[0.6, 0.2, 0.25]} />
      </mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 0.6, 2.11]} material={m.light}>
          <boxGeometry args={[0.35, 0.14, 0.04]} />
        </mesh>
      ))}
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.62, -2.11]} material={m.tail}>
          <boxGeometry args={[0.35, 0.12, 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, 0.32, 2.12]} material={m.chrome}>
        <boxGeometry args={[1.6, 0.1, 0.06]} />
      </mesh>
      {[
        [-0.95, 1.35],
        [0.95, 1.35],
        [-0.95, -1.35],
        [0.95, -1.35],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.34, z]} rotation={[wheelSpin, 0, Math.PI / 2]}>
          <mesh material={m.tyre}>
            <cylinderGeometry args={[0.34, 0.34, 0.26, 28]} />
          </mesh>
          <mesh material={m.rim} position={[0, x > 0 ? 0.135 : -0.135, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.02, 20]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/* ---------- suitcase character ---------- */
export const Suitcase: React.FC<
  {
    gold?: boolean;
    eyeOpen?: number; // 0 closed .. 1 open
    look?: [number, number]; // pupil offset
    smile?: number; // 0 neutral .. 1 big smile
    yawn?: number; // 0..1 mouth open (grey sleepy case)
    squash?: number;
  } & JSX.IntrinsicElements["group"]
> = ({ gold = true, eyeOpen = 1, look = [0, 0], smile = 0, yawn = 0, squash = 0, ...p }) => {
  const m = useMemo(
    () => ({
      shell: new THREE.MeshPhysicalMaterial({
        color: gold ? "#f0c977" : "#8b9097",
        metalness: gold ? 0.95 : 0.35,
        roughness: gold ? 0.22 : 0.45,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      }),
      rib: new THREE.MeshStandardMaterial({ color: gold ? "#b98a3e" : "#6f747b", metalness: gold ? 1 : 0.4, roughness: 0.3 }),
      dark: new THREE.MeshStandardMaterial({ color: "#1d1a17", roughness: 0.6 }),
      white: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25 }),
      pupil: new THREE.MeshStandardMaterial({ color: "#1a120c", roughness: 0.2 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#3a0f12", roughness: 0.6 }),
    }),
    [gold],
  );
  const lid = 1 - clamp01(eyeOpen);
  return (
    <group {...p} scale={[1 + squash * 0.06, 1 - squash * 0.08, 1 + squash * 0.06]}>
      <RoundedBox args={[1.0, 1.4, 0.48]} radius={0.12} smoothness={5} position={[0, 0.95, 0]} material={m.shell} />
      {[-0.28, 0, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.95, 0.245]} material={m.rib}>
          <boxGeometry args={[0.05, 1.3, 0.02]} />
        </mesh>
      ))}
      {/* telescopic handle */}
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} position={[x, 1.9, -0.1]} material={m.dark}>
          <cylinderGeometry args={[0.025, 0.025, 0.55, 10]} />
        </mesh>
      ))}
      <RoundedBox args={[0.62, 0.08, 0.08]} radius={0.03} position={[0, 2.18, -0.1]} material={m.dark} />
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} position={[x, 0.18, 0.12]} material={m.dark}>
          <sphereGeometry args={[0.07, 12, 12]} />
        </mesh>
      ))}
      {/* face */}
      {[-0.2, 0.2].map((x, i) => (
        <group key={i} position={[x, 1.15, 0.26]}>
          <mesh material={m.white} scale={[1, 1.15, 0.45]}>
            <sphereGeometry args={[0.13, 24, 24]} />
          </mesh>
          <mesh material={m.pupil} position={[look[0] * 0.05, look[1] * 0.05 - 0.01, 0.05]} scale={[1, 1, 0.5]}>
            <sphereGeometry args={[0.065, 20, 20]} />
          </mesh>
          <mesh material={m.shine} position={[look[0] * 0.05 + 0.025, look[1] * 0.05 + 0.03, 0.085]}>
            <sphereGeometry args={[0.018, 10, 10]} />
          </mesh>
          {/* eyelid slides down to close */}
          {lid > 0.01 && (
            <mesh material={m.shell} position={[0, 0.15 * (1 - lid), 0.03]} scale={[1.1, lid * 1.2 + 0.001, 0.55]}>
              <sphereGeometry args={[0.135, 24, 16]} />
            </mesh>
          )}
        </group>
      ))}
      {/* smile arc or yawning mouth */}
      {yawn > 0.02 ? (
        <mesh material={m.mouth} position={[0, 0.78, 0.25]} scale={[0.8 + yawn * 0.3, 0.3 + yawn * 1.2, 0.3]}>
          <sphereGeometry args={[0.1, 20, 20]} />
        </mesh>
      ) : (
        <mesh material={m.dark} position={[0, 0.86 - smile * 0.02, 0.25]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.1 + smile * 0.05, 0.018, 8, 24, Math.PI * (0.35 + smile * 0.6)]} />
        </mesh>
      )}
    </group>
  );
};

/* ---------- second traveler: a stylised 3D person ---------- */
export const Traveler: React.FC<{ walk?: number; sad?: number; phone?: number } & JSX.IntrinsicElements["group"]> = ({
  walk = 0,
  sad = 0,
  phone = 0,
  ...p
}) => {
  const m = useMemo(
    () => ({
      skin: new THREE.MeshStandardMaterial({ color: "#d7a27d", roughness: 0.55 }),
      shirt: new THREE.MeshStandardMaterial({ color: "#3c6fb6", roughness: 0.7 }),
      jeans: new THREE.MeshStandardMaterial({ color: "#2f4a72", roughness: 0.8 }),
      hair: new THREE.MeshStandardMaterial({ color: "#4a2e1d", roughness: 0.8 }),
      shoe: new THREE.MeshStandardMaterial({ color: "#f1f1f1", roughness: 0.5 }),
      eye: new THREE.MeshStandardMaterial({ color: "#1b120c", roughness: 0.2 }),
      bag: new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.7 }),
      phone: new THREE.MeshStandardMaterial({ color: "#111", emissive: "#6aa0ff", emissiveIntensity: 0.6 }),
    }),
    [],
  );
  const sw = Math.sin(walk) * 0.45;
  const head = -sad * 0.35;
  return (
    <group {...p}>
      {/* legs */}
      {[-0.13, 0.13].map((x, i) => (
        <group key={i} position={[x, 0.95, 0]} rotation={[(i ? sw : -sw) * 0.8, 0, 0]}>
          <mesh material={m.jeans} position={[0, -0.45, 0]}>
            <capsuleGeometry args={[0.1, 0.75, 6, 12]} />
          </mesh>
          <mesh material={m.shoe} position={[0, -0.92, 0.06]}>
            <boxGeometry args={[0.16, 0.1, 0.3]} />
          </mesh>
        </group>
      ))}
      {/* torso */}
      <mesh material={m.shirt} position={[0, 1.35, 0]}>
        <capsuleGeometry args={[0.24, 0.5, 8, 16]} />
      </mesh>
      <mesh material={m.bag} position={[0, 1.4, -0.27]}>
        <boxGeometry args={[0.4, 0.5, 0.18]} />
      </mesh>
      {/* arms */}
      <group position={[-0.32, 1.62, 0]} rotation={[sw * 0.6, 0, 0.12]}>
        <mesh material={m.shirt} position={[0, -0.18, 0]}>
          <capsuleGeometry args={[0.075, 0.25, 6, 10]} />
        </mesh>
        <mesh material={m.skin} position={[0, -0.48, 0]}>
          <capsuleGeometry args={[0.06, 0.28, 6, 10]} />
        </mesh>
      </group>
      <group position={[0.32, 1.62, 0]} rotation={[-0.2 - phone * 1.1, 0, -0.12 - phone * 0.3]}>
        <mesh material={m.shirt} position={[0, -0.18, 0]}>
          <capsuleGeometry args={[0.075, 0.25, 6, 10]} />
        </mesh>
        <mesh material={m.skin} position={[0, -0.48, 0]}>
          <capsuleGeometry args={[0.06, 0.28, 6, 10]} />
        </mesh>
        {phone > 0.05 && (
          <mesh material={m.phone} position={[0, -0.68, 0.04]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.1, 0.18, 0.015]} />
          </mesh>
        )}
      </group>
      {/* head */}
      <group position={[0, 2.02, 0]} rotation={[-head, 0, 0]}>
        <mesh material={m.skin} position={[0, -0.12, 0]}>
          <cylinderGeometry args={[0.07, 0.08, 0.12, 12]} />
        </mesh>
        <mesh material={m.skin} position={[0, 0.12, 0]} scale={[1, 1.1, 1]}>
          <sphereGeometry args={[0.24, 32, 32]} />
        </mesh>
        <mesh material={m.hair} position={[0, 0.22, -0.02]} scale={[1.05, 0.75, 1.05]}>
          <sphereGeometry args={[0.24, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {[-0.08, 0.08].map((x) => (
          <mesh key={x} material={m.eye} position={[x, 0.13 - sad * 0.015, 0.22]} scale={[1, 1 - sad * 0.5, 1]}>
            <sphereGeometry args={[0.03, 12, 12]} />
          </mesh>
        ))}
        {[-0.08, 0.08].map((x, i) => (
          <mesh key={i} material={m.hair} position={[x, 0.2 + sad * 0.01, 0.215]} rotation={[0, 0, (i ? -1 : 1) * sad * 0.35]}>
            <boxGeometry args={[0.08, 0.016, 0.02]} />
          </mesh>
        ))}
        <mesh material={m.eye} position={[0, 0.02, 0.225]} rotation={[0, 0, sad > 0.3 ? 0 : Math.PI]}>
          <torusGeometry args={[0.045, 0.01, 6, 16, Math.PI * 0.7]} />
        </mesh>
      </group>
    </group>
  );
};

/* ---------- buildings ---------- */
export const Building: React.FC<{ w: number; h: number; d: number; tex: THREE.Texture; roof?: string } & JSX.IntrinsicElements["group"]> = ({
  w,
  h,
  d,
  tex,
  roof = "#9a4a35",
  ...p
}) => {
  const t = useMemo(() => {
    const c = tex.clone();
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 5)));
    c.needsUpdate = true;
    return c;
  }, [tex, w, h]);
  return (
    <group {...p}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={t} roughness={0.85} />
      </mesh>
      <mesh position={[0, h + 0.9, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w * 0.72, 1, d * 0.72]}>
        <coneGeometry args={[1, 1.8, 4]} />
        <meshStandardMaterial color={roof} roughness={0.7} />
      </mesh>
    </group>
  );
};
