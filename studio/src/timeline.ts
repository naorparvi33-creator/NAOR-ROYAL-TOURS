// One continuous camera move through one 3D world. All timing in frames @30fps.
export const FPS = 30;
export const DURATION = 1080; // 36s

export const T = {
  crownForm: [0, 125], // gold particles converge into the crown
  crownSolid: [100, 150], // particles hand over to the solid crown
  portalTilt: [150, 205], // crown turns into a golden portal
  portalFly: [190, 290], // camera flies through it to the globe
  arcs: [235, 345], // flight routes draw from Tel Aviv
  planeFly: [300, 620], // plane takes off and leads through the destinations
  portraitArrive: [600, 720],
  explode: [842, 905],
  reform: [888, 966],
  finalCrown: [940, 990],
  end: [1080, 1080],
} as const;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
export const easeInOut = (v: number) => {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
export const prog = (f: number, [a, b]: readonly [number, number]) => clamp01((f - a) / (b - a));

export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
