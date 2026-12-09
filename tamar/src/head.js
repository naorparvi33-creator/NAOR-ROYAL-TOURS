import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { initAudio, startMusic, sfx, sfx2, setMuted, isMuted } from './audio.js';

const NAME = 'תמר';
const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const mobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = x => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

/* ---------------- noise ---------------- */
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
function fbm(x, y, o = 5) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
function ground(x, z) {
  const r = Math.hypot(x, z);
  const near = (fbm(x * 0.25 + 7, z * 0.25) - 0.5) * 0.18 * sm(1.5, 6, r);
  const far = (fbm(x * 0.018 + 3, z * 0.018 + 9, 5) * 38 - 9) * sm(18, 90, r);
  return near + Math.max(far, -2);
}


/* ---------------- the running course ---------------- */
const COURSE = new THREE.CatmullRomCurve3([[-23, -15.5], [-16, -14.2], [-9.5, -12.6], [-4.6, -9.2], [-1.4, -4.4], [0, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
COURSE.arcLengthDivisions = 800;
const LEN = COURSE.getLength();
const cP = (s, o = new THREE.Vector3()) => COURSE.getPointAt(clamp(s / LEN, 0, 1), o);
const cT = (s, o = new THREE.Vector3()) => COURSE.getTangentAt(clamp(s / LEN, 0, 1), o);
const OB = { log: 7.6, wall: 14.0, stream: 20.8, stones: [19.95, 20.8, 21.65] };
const frameAt = s => { const c = cP(s), t = cT(s); return { s, c, t, n: new THREE.Vector3(-t.z, 0, t.x) }; };
const F_LOG = frameAt(OB.log), F_WALL = frameAt(OB.wall), F_STR = frameAt(OB.stream);
const streamBend = b => Math.sin(b * 0.33) * 0.7;
function local(Fr, x, z) { const dx = x - Fr.c.x, dz = z - Fr.c.z; return [dx * Fr.t.x + dz * Fr.t.z, dx * Fr.n.x + dz * Fr.n.z]; }
function blocked(x, z) {
  let [a, b] = local(F_STR, x, z); if (Math.abs(b) < 11.5 && Math.abs(a - streamBend(b)) < 1.32) return true;
  [a, b] = local(F_WALL, x, z); if (Math.abs(a) < 0.3 && Math.abs(b) < 2.9) return true;
  [a, b] = local(F_LOG, x, z); if (Math.abs(a) < 0.24 && Math.abs(b) < 1.35) return true;
  return false;
}
const CS = Array.from({ length: 241 }, (_, i) => cP(i / 240 * LEN));
function trailDist(x, z) { let best = 1e9, bi = 0; for (let i = 0; i < CS.length; i++) { const d = (CS[i].x - x) ** 2 + (CS[i].z - z) ** 2; if (d < best) { best = d; bi = i; } } return [Math.sqrt(best), bi / 240 * LEN]; }

/* ---------------- renderer ---------------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.7 : 1.75));
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1200);

/* ---------------- sky + light ---------------- */
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 6), THREE.MathUtils.degToRad(215));
const SKY_I = 1.2;
const HOR = new THREE.Vector3(1.0, 0.62, 0.36), MID = new THREE.Vector3(0.95, 0.42, 0.50), ZEN = new THREE.Vector3(0.22, 0.34, 0.72);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: sunDir }, uI: { value: SKY_I }, hor: { value: HOR.clone() }, mid: { value: MID.clone() }, zen: { value: ZEN.clone() }, uT: { value: 0 }, uNight: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `
    varying vec3 vDir; uniform vec3 sunDir, hor, mid, zen; uniform float uI, uT, uNight;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
    float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<6;i++){ s+=a*n2(p); p=p*2.03+vec2(1.7,9.2); a*=0.5;} return s; }
    void main(){
      vec3 d = normalize(vDir); float h = d.y;
      vec3 col = mix(hor, mid, smoothstep(0.0, 0.16, h));
      col = mix(col, zen, smoothstep(0.12, 0.7, h));
      float s = max(dot(d, sunDir), 0.0);
      col += vec3(1.0, 0.55, 0.28) * pow(s, 6.0) * 0.55 + vec3(1.0, 0.75, 0.45) * pow(s, 60.0) * 0.8;
      col += vec3(1.0, 0.92, 0.75) * smoothstep(0.9993, 0.9997, s) * 8.0;
      if (h > 0.0) {
        vec2 uv = d.xz / (h + 0.06) * 0.9 + vec2(uT * 0.006, 0.0);
        float n = fbm(uv * 0.55);
        float c = smoothstep(0.56, 0.8, n) * smoothstep(0.015, 0.14, h) * (1.0 - smoothstep(0.55, 0.9, h));
        float lit = 0.55 + 0.45 * smoothstep(0.55, 0.85, fbm(uv * 0.55 + vec2(0.06, 0.04)) * -1.0 + n + 0.5);
        vec3 cc = mix(vec3(0.85, 0.40, 0.50), vec3(1.0, 0.80, 0.66), lit) * (0.95 + 0.9 * pow(s, 3.0));
        col = mix(col, cc, c * 0.9);
      } else col = hor * 0.95;
      vec3 c3 = floor(d * 380.0); float sr = fract(sin(dot(c3, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      col += vec3(1.0, 0.93, 0.88) * step(0.9982, sr) * smoothstep(0.12, 0.45, h) * uNight * (0.6 + 0.4 * sin(uT * 3.0 + sr * 90.0)) * 2.2;
      gl_FragColor = vec4(col * uI, 1.0);
    }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), skyMat); sky.frustumCulled = false;
const pmrem = new THREE.PMREMGenerator(renderer);
{ const es = new THREE.Scene(); es.add(sky); scene.environment = pmrem.fromScene(es, 0.03).texture; scene.add(sky); }
scene.environmentIntensity = 0.6;
const HAZE = new THREE.Color().setRGB(HOR.x * SKY_I * 0.97, HOR.y * SKY_I * 0.97, HOR.z * SKY_I * 0.97);
scene.fog = new THREE.Fog(HAZE, 60, 520);

const sun = new THREE.DirectionalLight('#ffbf8c', 3.2);
sun.position.copy(sunDir).multiplyScalar(40);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 90 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 5;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#ffd9cc', '#46612a', 0.8));
const fill = new THREE.DirectionalLight('#ffd6e2', 1.0); fill.position.set(2, 3, 8); scene.add(fill);

/* ---------------- ground ---------------- */
{
  const g = new THREE.PlaneGeometry(900, 900, 220, 220); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color();
  const A = new THREE.Color('#3f6a22'), B = new THREE.Color('#7da23a'), Y = new THREE.Color('#b9b04f'), D = new THREE.Color('#2e4f1b');
  for (let i = 0; i < p.count; i++) {
    // denser vertices near the middle
    let x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z) / 450;
    const k = Math.pow(r, 1.8) / Math.max(r, 1e-4); x *= k; z *= k;
    const h = ground(x, z); p.setXYZ(i, x, h, z);
    const n = fbm(x * 0.06, z * 0.06, 4), m = fbm(x * 0.5 + 40, z * 0.5, 3);
    c.copy(A).lerp(B, n).lerp(Y, sm(0.62, 0.8, fbm(x * 0.02 + 9, z * 0.02, 3)) * 0.55).lerp(D, sm(0.55, 0.75, m) * 0.35);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground3 = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground3.receiveShadow = true; scene.add(ground3);
}

/* ---------------- distant trees ---------------- */
{
  const crownGeo = (() => {
    const parts = [];
    [[0, 0, 0, 0.8], [0.62, -0.25, 0.2, 0.62], [-0.6, -0.2, -0.1, 0.66], [0.15, 0.6, 0.1, 0.58], [-0.3, 0.45, -0.3, 0.55], [0.35, 0.2, -0.45, 0.6], [-0.2, -0.1, 0.55, 0.6], [0.05, -0.45, -0.2, 0.55]].forEach(([x, y, z, s]) => {
      const ge = new THREE.IcosahedronGeometry(s, 3), pp = ge.attributes.position;
      for (let i = 0; i < pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pp, i); v.multiplyScalar(1 + (fbm(v.x * 2 + x, v.y * 2 + y + v.z) - 0.5) * 0.35); pp.setXYZ(i, v.x + x, v.y + y, v.z + z); }
      ge.computeVertexNormals(); parts.push(ge);
    });
    return mergeGeometries(parts.map(p => p.toNonIndexed ? p.toNonIndexed() : p));
  })();
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.6, 6); trunkGeo.translate(0, 0.8, 0);
  const N = 140, crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), N);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 1 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), c = new THREE.Color();
  let n = 0, seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  while (n < N) {
    const ang = Math.PI + (rnd() - 0.5) * 2.3, r = 55 + rnd() * 190;
    const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
    if (fbm(x * 0.03, z * 0.03, 3) < 0.48 && rnd() > 0.15) continue; // clusters
    const sc = 2.4 + rnd() * 2.6, y = ground(x, z);
    q.setFromEuler(new THREE.Euler(0, rnd() * 6, 0));
    m.compose(pos.set(x, y + 1.4 * sc, z), q, s.set(sc, sc * (0.9 + rnd() * 0.3), sc)); crowns.setMatrixAt(n, m);
    m.compose(pos.set(x, y - 0.2, z), q, s.set(sc, sc, sc)); trunks.setMatrixAt(n, m);
    crowns.setColorAt(n, c.setHSL(0.25 + rnd() * 0.07, 0.5 + rnd() * 0.15, 0.09 + rnd() * 0.06));
    n++;
  }
  scene.add(crowns, trunks);
}

/* ---------------- grass ---------------- */
const windUniform = { value: 0 };
{
  const seg = 5, bg = new THREE.PlaneGeometry(0.05, 1, 1, seg); bg.translate(0, 0.5, 0);
  const pp = bg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); pp.setX(i, pp.getX(i) * (1 - y * 0.92)); pp.setZ(i, y * y * 0.18); }
  const nn = bg.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0.25);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = windUniform;
    sh.vertexShader = 'uniform float uTime;\nvarying float vH;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vH = uv.y;
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float k = uv.y * uv.y;
      float w = sin(uTime * 1.5 + ip.x * 0.32 + ip.z * 0.22) * 0.65 + sin(uTime * 2.9 + ip.x * 1.7 + ip.z) * 0.25;
      mvPosition.x += w * 0.07 * k;
      mvPosition.z += (w * 0.5 + 0.3) * 0.04 * k;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.38, 1.18, vH);');
  };
  const N = Q.has('lite') ? 18000 : mobile ? 40000 : 76000, NC = Math.floor(N * 0.45);
  const grass = new THREE.InstancedMesh(bg, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), pos = new THREE.Vector3(), c = new THREE.Color();
  const cA = new THREE.Color('#4e7f22'), cB = new THREE.Color('#93b545'), cY = new THREE.Color('#c4c06a');
  for (let i = 0; i < N; i++) {
    // more blades in front of the camera
    let x, z, trail = 9, tries = 0;
    do {
      if (i < NC) { const s = Math.random() * LEN, lat = -3.6 + Math.random() * 11.6, p = cP(s), tg = cT(s); x = p.x - tg.z * lat; z = p.z + tg.x * lat; trail = s < LEN - 2.5 ? Math.abs(lat) : 9; }
      else { const r = Math.pow(Math.random(), 0.62) * 11, a = Math.random() * Math.PI * 2; x = Math.sin(a) * r * 1.15; z = Math.cos(a) * r - 1.5; const [d, s] = trailDist(x, z); trail = s < LEN - 2.5 ? d : 9; }
    } while (blocked(x, z) && ++tries < 12);
    if (tries >= 12) { m.compose(pos.set(0, -20, 0), q, s.set(0.001, 0.001, 0.001)); grass.setMatrixAt(i, m); continue; }
    const h = (0.16 + Math.random() * 0.3) * (0.65 + 0.7 * fbm(x * 0.4, z * 0.4, 3)) * (Math.hypot(x, z) < 1.1 ? 0.6 : 1) * (trail < 0.45 ? 0.28 : trail < 0.75 ? 0.55 : 1);
    e.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.5); q.setFromEuler(e);
    m.compose(pos.set(x, ground(x, z) - 0.01, z), q, s.set(0.7 + Math.random() * 0.8, h, 1)); grass.setMatrixAt(i, m);
    grass.setColorAt(i, c.copy(cA).lerp(cB, Math.random()).lerp(cY, Math.random() < 0.12 ? 0.6 : 0));
  }
  grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);
}

/* ---------------- flowers ---------------- */
{
  const petal = new THREE.CircleGeometry(0.022, 10); petal.scale(1, 0.55, 1); petal.translate(0, 0.026, 0);
  const parts = [];
  for (let i = 0; i < 5; i++) { const p2 = petal.clone(); p2.rotateZ(i / 5 * Math.PI * 2); parts.push(p2); }
  const head = mergeGeometries(parts); head.rotateX(-Math.PI / 2 + 0.25);
  const center = new THREE.SphereGeometry(0.013, 8, 6); center.scale(1, 0.6, 1);
  const stem = new THREE.CylinderGeometry(0.003, 0.004, 1, 4); stem.translate(0, -0.5, 0);
  const N = mobile ? 1100 : 2000;
  const heads = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), N);
  const cents = new THREE.InstancedMesh(center, new THREE.MeshStandardMaterial({ color: '#f5b51c', roughness: 0.7 }), N);
  const stems = new THREE.InstancedMesh(stem, new THREE.MeshStandardMaterial({ color: '#4f7a26', roughness: 0.9 }), N);
  const pal = ['#ffffff', '#ffffff', '#ffb3cf', '#ff86b0', '#fff2a6', '#d9c2ff', '#ffd0dd'].map(x => new THREE.Color(x));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    let x, z, tries = 0;
    do {
      if (i < N * 0.45) { const s = Math.random() * LEN, lat = (Math.random() < 0.3 ? -1 : 1) * (0.9 + Math.random() * 5), p = cP(s), tg = cT(s); x = p.x - tg.z * lat; z = p.z + tg.x * lat; }
      else { const r = 0.9 + Math.pow(Math.random(), 0.7) * 10, a = Math.random() * Math.PI * 2; x = Math.sin(a) * r * 1.2; z = Math.cos(a) * r - 1.5; }
    } while ((blocked(x, z) || trailDist(x, z)[0] < 0.8) && ++tries < 12);
    const h = 0.16 + Math.random() * 0.22, y = ground(x, z) + h;
    const sc = 0.8 + Math.random() * 0.9;
    q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6.28, (Math.random() - 0.5) * 0.4));
    m.compose(pos.set(x, y, z), q, s.set(sc, sc, sc)); heads.setMatrixAt(i, m); cents.setMatrixAt(i, m);
    m.compose(pos.set(x, y, z), q, s.set(1, h, 1)); stems.setMatrixAt(i, m);
    heads.setColorAt(i, pal[(Math.random() * pal.length) | 0]);
  }
  heads.receiveShadow = cents.receiveShadow = true;
  [heads, cents, stems].forEach(o => { o.frustumCulled = false; scene.add(o); });
}

/* ---------------- floating pollen ---------------- */
const pollen = (() => {
  const N = 220, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) { p[i * 3] = (Math.random() - 0.5) * 12; p[i * 3 + 1] = Math.random() * 4; p[i * 3 + 2] = -Math.random() * 9 + 3; seed.push(Math.random() * 100); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,235,1)'); gr.addColorStop(0.35, 'rgba(255,230,200,.55)'); gr.addColorStop(1, 'rgba(255,220,200,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const mat = new THREE.PointsMaterial({ size: 0.05, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe9c8' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  return { g, p, seed, N, base: p.slice() };
})();

/* ---------------- shared shapes ---------------- */
function heartShape() {
  const X = x => (x - 100) / 192, Y = y => (92 - y) / 192, sh = new THREE.Shape();
  sh.moveTo(X(100), Y(180));
  sh.bezierCurveTo(X(40), Y(135), X(4), Y(100), X(4), Y(58));
  sh.bezierCurveTo(X(4), Y(26), X(28), Y(4), X(58), Y(4));
  sh.bezierCurveTo(X(78), Y(4), X(94), Y(15), X(100), Y(30));
  sh.bezierCurveTo(X(106), Y(15), X(122), Y(4), X(142), Y(4));
  sh.bezierCurveTo(X(172), Y(4), X(196), Y(26), X(196), Y(58));
  sh.bezierCurveTo(X(196), Y(100), X(160), Y(135), X(100), Y(180));
  return sh;
}
const HS = heartShape();
// inflated "pillow" heart: a sphere whose outline is pushed out to the heart's edge
const OUT = HS.getSpacedPoints(720);
const HC = new THREE.Vector2(0, -0.02);
const radAt = (() => {
  const N = 720, tab = new Float32Array(N);
  const pol = OUT.map(p => [Math.atan2(p.y - HC.y, p.x - HC.x), Math.hypot(p.x - HC.x, p.y - HC.y)]);
  for (let i = 0; i < N; i++) {
    const a = -Math.PI + (i / N) * Math.PI * 2; let best = 0, bd = 9;
    for (const [pa, pr] of pol) { let d = Math.abs(pa - a); d = Math.min(d, Math.PI * 2 - d); if (d < bd) { bd = d; best = pr; } }
    tab[i] = best;
  }
  return a => { const f = ((a + Math.PI) / (Math.PI * 2)) * N, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f); return tab[i] * (1 - u) + tab[j] * u; };
})();
const DEPTH = 0.27;
const pillowZ = (x, y) => { const a = Math.atan2(y - HC.y, x - HC.x), r = Math.hypot(x - HC.x, y - HC.y) / radAt(a); return DEPTH * Math.sqrt(Math.max(0, 1 - r * r)) ** 0.8; };
const balloonGeo = (() => {
  const g = new THREE.SphereGeometry(1, 160, 96); g.rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y), a = Math.atan2(y, x), R = radAt(a);
    const zz = Math.sign(z) * Math.pow(Math.abs(z), 0.8) * DEPTH;
    p.setXYZ(i, HC.x + Math.cos(a) * r * R, HC.y + Math.sin(a) * r * R, zz);
  }
  g.computeVertexNormals(); return g;
})();
const smallHeartGeo = new THREE.ExtrudeGeometry(HS, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.06, bevelSegments: 4, curveSegments: 16 });
smallHeartGeo.center();

/* ---------------- fabric texture ---------------- */
function furNormal() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  const h = new Float32Array(S * S);
  for (let k = 0; k < 9000; k++) { // short fibres
    const px = Math.random() * S, py = Math.random() * S, a = Math.random() * Math.PI, l = 3 + Math.random() * 6, v = Math.random();
    for (let t = 0; t < l; t++) { const ix = ((px + Math.cos(a) * t) | 0 + S) % S, iy = ((py + Math.sin(a) * t) | 0 + S) % S; h[iy * S + ix] = Math.max(h[iy * S + ix], v); }
  }
  const img = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
    const hl = h[y * S + (i + S - 1) % S], hr = h[y * S + (i + 1) % S], hu = h[((y + S - 1) % S) * S + i], hd = h[((y + 1) % S) * S + i];
    const nx = (hl - hr) * 1.6, ny = (hu - hd) * 1.6, nz = 1, L = Math.hypot(nx, ny, nz), o = (y * S + i) * 4;
    img.data[o] = (nx / L * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / L * 0.5 + 0.5) * 255; img.data[o + 2] = (nz / L * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 8); return t;
}
const FUR = furNormal();
const plush = (color, sheen) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(sheen), sheenRoughness: 0.42, normalMap: FUR, normalScale: new THREE.Vector2(0.9, 0.9) });

