/* NAOR ROYAL TOURS · ROYAL PACK: the world.
   Cities (sky, sun, colours, building styles, landmark), building facades, street objects, cars and the suitcase.
   Everything uses physical materials, so the sun, the sky reflections and the night lights look real.
   This file only builds things and hands them to game.js, which moves them. */
window.RPW = (function(){
const T = THREE;
const lin = h => new T.Color(h);
const cache = {};
// o: e = glow colour, ei = glow strength, r = roughness, m = metalness, side = both sides, op = opacity
function mat(hex, o){
  o = o || {};
  const key = [hex, o.e, o.ei, o.r, o.m, o.side, o.op].join('|');
  if (!cache[key]){
    const m = new T.MeshStandardMaterial({color:lin(hex), roughness:o.r == null ? .72 : o.r, metalness:o.m || 0});
    if (o.e){ m.emissive = lin(o.e); m.emissiveIntensity = o.ei == null ? 1 : o.ei; }
    if (o.side) m.side = T.DoubleSide;
    if (o.op){ m.transparent = true; m.opacity = o.op; }
    cache[key] = m;
  }
  return cache[key];
}
function add(g, geo, m, x, y, z){ const me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); g.add(me); return me; }
const box = (g, w, h, d, m, x, y, z) => add(g, new T.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (g, rt, rb, h, seg, m, x, y, z) => add(g, new T.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
const cone = (g, r, h, seg, m, x, y, z) => add(g, new T.ConeGeometry(r, h, seg), m, x, y, z);
function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(w, h, draw){ const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
let seed = 11; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function grain(c, w, h, n, a){ for (let i = 0; i < n; i++){ c.fillStyle = `rgba(${rr() < .5 ? '0,0,0' : '255,255,255'},${rr() * a})`; c.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 2); } }
function roundedRect(w, h, r){ const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function slab(w, h, d, r, bevel, m){ const g = new T.ExtrudeGeometry(roundedRect(w, h, r), {depth:d, bevelEnabled:true, bevelThickness:bevel, bevelSize:bevel, bevelSegments:4, curveSegments:10}); g.center(); const me = new T.Mesh(g, m); me.castShadow = true; return me; }
function shadowAll(g){ g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }

/* ---------------- Cities ----------------
   sky: top and horizon. sun: height and side in degrees, colour, strength. style: building facades.
   night: lights on. sea: the side that opens to the sea (-1 left, 1 right). clouds: 0 to 1. */
const CITIES = {
  TLV:{he:'תל אביב', en:'TEL AVIV', mood:'clear', awn:['#1f6fb2','#e8c690','#2b8a6e','#d0562b'], balc:true, sky:['#2f86e0','#ffe2bd'], sun:[30, -40, '#ffe2b8', 3.2], clouds:.35, ground:'#cdb894', road:'#4a4744', side:'#d9cdb8', style:['white', 'glass', 'white'], bld:['#f1ece3','#e8dfcf','#dfe4e6','#f6efe2'], hb:[8,24], win:'#ffd9a0', car:'#e9e9e6', palms:true, sea:-1, lm:'azrieli', stamp:'#1f6fb2'},
  ATH:{he:'אתונה', en:'ATHENS', mood:'clear', awn:['#1f5fa8','#f4f1ea','#2b6e4a'], sky:['#2a7fd8','#d9efff'], sun:[38, 30, '#fff1d8', 3.2], clouds:.3, ground:'#cdbb98', road:'#4f4b46', side:'#e6ddcc', style:['white'], bld:['#f7f4ee','#f1ebe0','#ebe3d3'], hb:[5,12], win:'#ffe3b0', car:'#f2f2f2', accent:'#1f5fa8', trees:true, lm:'parthenon', stamp:'#1f5fa8'},
  RHO:{he:'רודוס', en:'RHODES', mood:'cloudy', awn:['#1d74b8','#f4f1ea'], sky:['#1f8fd6','#d4f1ff'], sun:[36, -25, '#fff1d8', 3.2], clouds:.35, ground:'#ddc9a0', road:'#504c47', side:'#efe6d4', style:['white'], bld:['#f8f6f0','#efe6d2','#e6eef1'], hb:[4,9], win:'#ffe3b0', car:'#f4f4f4', accent:'#1d74b8', sea:1, palms:true, lm:'windmill', stamp:'#0f8fb4'},
  FCO:{he:'רומא', en:'ROME', mood:'sunset', awn:['#7a2a24','#2b4a2e','#c9a066'], sky:['#4b7cc8','#ffc890'], sun:[16, 35, '#ffb877', 3.3], clouds:.45, ground:'#bf9a6c', road:'#4d443d', side:'#d9c19a', style:['stone'], bld:['#d9893f','#c96b3c','#e2ab64','#d39d68'], hb:[8,16], win:'#ffd18a', car:'#ece6da', roof:'#9c4a2a', trees:true, lm:'colosseum', stamp:'#a8432a'},
  PRG:{he:'פראג', en:'PRAGUE', mood:'dusk', awn:['#5a1f2a','#24402f','#b07a45'], sky:['#575ea6','#ffb08a'], sun:[13, -30, '#ffa66b', 3], clouds:.5, ground:'#9a8c79', road:'#403c38', side:'#c3b6a2', style:['stone'], bld:['#ecd0a8','#d98c6b','#e9e0c8','#c9a87e','#d7c38f'], hb:[9,15], win:'#ffcc80', car:'#d8d2c8', roof:'#a8462a', trees:true, lm:'tyn', stamp:'#7a3e8a'},
  BUD:{he:'בודפשט', en:'BUDAPEST', mood:'night', awn:['#3a2a1e','#5a1f2a','#24402f'], sky:['#1b1f4a','#e86a5a'], sun:[20, 40, '#8fa8ff', 1.1], clouds:.35, ground:'#3a3550', road:'#34324a', side:'#5a5470', style:['stone'], bld:['#8a7a8e','#9a8478','#7a7290'], hb:[9,16], win:'#ffc46a', night:true, car:'#d9d2c4', trees:true, lm:'parliament', stamp:'#c2862e'},
  DXB:{he:'דובאי', en:'DUBAI', mood:'sunset', awn:['#c48a2c','#f4f1ea','#3a2a1e'], sky:['#3d7fc4','#ffd29a'], sun:[18, 20, '#ffd6a0', 3.3], clouds:.2, ground:'#dcbb84', road:'#4c4641', side:'#e5d2ad', style:['glass', 'glass', 'white'], bld:['#7fa3bd','#a9c0cf','#d9ccb5','#5f8098'], hb:[18,44], win:'#fff0c8', car:'#f6f6f6', palms:true, lm:'burj', stamp:'#c48a2c'},
  LHR:{he:'לונדון', en:'LONDON', mood:'clear', awn:['#1d3b2a','#7a2a24','#14213d'], sky:['#3f86d0','#e4edf5'], sun:[30, -30, '#fff0dc', 3], clouds:.6, ground:'#7a9a5a', road:'#4a4c55', side:'#cfc6b4', style:['brick', 'stone', 'brick'], bld:['#b5553e','#e8d6b4','#c9b48e','#a4482f'], hb:[10,18], win:'#ffd9a0', car:'#151517', bus:true, trees:true, lm:'bigben', stamp:'#b3261e'},
  BER:{he:'ברלין', en:'BERLIN', mood:'cloudy', awn:['#2a2a2a','#7a2a24','#c9a066'], sky:['#3f82cc','#e6eef6'], sun:[32, -35, '#fff1dc', 3.1], clouds:.5, ground:'#7f8a74', road:'#3d3f42', side:'#bebcb5', style:['stone', 'glass'], bld:['#d9d6cf','#b9b5ad','#e8e4dc','#a7a29a'], hb:[11,19], win:'#ffe0a8', car:'#eec32a', trees:true, lm:'brandenburg', stamp:'#3a3a3a'},
  LCA:{he:'לרנקה', en:'LARNACA', mood:'clear', awn:['#2b8a6e','#f4f1ea','#1f6fb2'], sky:['#1f95d4','#e6f6ff'], sun:[40, 25, '#fff4e2', 3.2], clouds:.3, ground:'#e2cfa4', road:'#4f4a45', side:'#eadfc6', style:['white'], bld:['#f4ead8','#e8d7b8','#f8f2e8'], hb:[4,10], win:'#ffe3b0', car:'#ffffff', sea:-1, palms:true, lm:'lighthouse', stamp:'#2b8a6e'},
  JFK:{he:'ניו יורק', en:'NEW YORK', mood:'night', awn:['#14213d','#7a2a24','#2a2a2a'], sky:['#14183e','#d8607a'], sun:[25, -40, '#8fa8ff', 1.1], clouds:.3, ground:'#3a3550', road:'#323048', side:'#56506c', style:['glass', 'stone', 'brick'], bld:['#5a6688','#7a6a78','#8a7468','#4e5a80'], hb:[24,52], win:'#ffd890', night:true, car:'#f2b90f', taxi:true, lm:'empire', stamp:'#d4a017'},
  BAK:{he:'באקו', en:'BAKU', mood:'night', awn:['#5a1f2a','#24402f','#3a2a1e'], sky:['#1d1240','#f07a50'], sun:[20, 30, '#a890ff', 1.1], clouds:.3, ground:'#3d3048', road:'#363046', side:'#5c4e66', style:['stone', 'glass'], bld:['#7e6a88','#8e7690','#6a5e84'], hb:[9,19], win:'#ffb36b', night:true, car:'#e8e2da', palms:true, lm:'flames', stamp:'#d0562b'}
};
const ORDER = ['ATH','RHO','FCO','PRG','BUD','DXB','LHR','BER','LCA','JFK','BAK'];

/* ---------------- Sky: gradient, sun, moving clouds, stars at night ---------------- */
const skyVS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`;
const skyFS = `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunC; uniform float uNight; uniform float uCloud; uniform float uTime; varying vec3 vW;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 d = normalize(vW); float h = max(d.y, 0.0);
  vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.55, pow(h, 0.7)));
  col = mix(col, uHor * 0.8, smoothstep(0.0, -0.2, d.y));
  float s = max(dot(d, uSun), 0.0);
  col += uSunC * (pow(s, 900.0) * 14.0 + pow(s, 24.0) * 0.45 + pow(s, 4.0) * 0.12) * (1.0 - uNight * 0.75);
  if (uNight > 0.5){ vec2 g = floor(d.xz / (d.y + 0.35) * 260.0); float st = step(0.9965, hash(g)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(g + 3.1) * 40.0)); col += vec3(st) * smoothstep(0.05, 0.4, h) * 1.4; }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function sky(){
  const u = {uTop:{value:new T.Color()}, uHor:{value:new T.Color()}, uSun:{value:new T.Vector3(0, 1, 0)}, uSunC:{value:new T.Color()}, uNight:{value:0}, uCloud:{value:.4}, uTime:{value:0}};
  const m = new T.ShaderMaterial({uniforms:u, vertexShader:skyVS, fragmentShader:skyFS, side:T.BackSide, depthWrite:false, fog:false});
  const mesh = new T.Mesh(new T.SphereGeometry(300, 32, 16), m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  mesh.userData.set = c => { u.uTop.value.copy(lin(c.sky[0])); u.uHor.value.copy(lin(c.sky[1])); u.uSunC.value.copy(lin(c.sun[2])); u.uNight.value = c.night ? 1 : 0; u.uCloud.value = c.clouds; u.uSun.value.copy(sunDir(c)); };
  mesh.userData.u = u; return mesh;
}
// direction to the sun (or moon), from its height and side angle; the road runs along -z
function sunDir(c){ const el = c.sun[0] * Math.PI / 180, az = c.sun[1] * Math.PI / 180; return new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize(); }

/* ---------------- Facades: painted once per style and colour, reused by every building ---------------- */
const FAC = {};
function facadeArt(style, color, accent){
  const key = style + color + (accent || '');
  if (FAC[key]) return FAC[key];
  const S = 256, col = canvas(S, S), rough = canvas(S, S), glow = canvas(S, S);
  const c = col.getContext('2d'), r = rough.getContext('2d'), g = glow.getContext('2d');
  r.fillStyle = '#e6e6e6'; r.fillRect(0, 0, S, S); g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const win = (x, y, w, h, frame, lit) => {
    if (frame){ c.fillStyle = frame; c.fillRect(x - 4, y - 4, w + 8, h + 8); }
    const gr = c.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#2c3d4a'); gr.addColorStop(.55, '#526878'); gr.addColorStop(1, '#1c2731');
    c.fillStyle = gr; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x, y + h * .7); c.lineTo(x + w * .6, y); c.lineTo(x + w * .85, y); c.lineTo(x, y + h); c.fill();
    r.fillStyle = '#1a1a1a'; r.fillRect(x, y, w, h);
    if (rr() < lit){ const lg = g.createLinearGradient(x, y, x, y + h); lg.addColorStop(0, '#fff3d6'); lg.addColorStop(1, '#ffcf80'); g.fillStyle = lg; g.fillRect(x, y, w, h); }
  };
  c.fillStyle = color; c.fillRect(0, 0, S, S);
  if (style === 'glass'){
    const gr = c.createLinearGradient(0, 0, S, S); gr.addColorStop(0, color); gr.addColorStop(1, '#1d2a36'); c.fillStyle = gr; c.fillRect(0, 0, S, S);
    r.fillStyle = '#262626'; r.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++){ if (rr() < .4){ g.fillStyle = rr() < .5 ? '#fff0cf' : '#dfe9ff'; g.fillRect(x * 64 + 4, y * 64 + 6, 56, 52); }
      c.fillStyle = `rgba(255,255,255,${rr() * .08})`; c.fillRect(x * 64, y * 64, 64, 64); }
    c.fillStyle = '#c9d2d8'; r.fillStyle = '#9a9a9a';
    for (let i = 0; i <= 4; i++){ c.fillRect(0, i * 64 - 2, S, 4); r.fillRect(0, i * 64 - 2, S, 4); c.fillRect(i * 64 - 1.5, 0, 3, S); r.fillRect(i * 64 - 1.5, 0, 3, S); }
  } else if (style === 'brick'){
    for (let y = 0; y < S; y += 8){ for (let x = (y / 8) % 2 ? -10 : 0; x < S; x += 20){ c.fillStyle = `rgba(${rr() < .5 ? '40,10,0' : '255,220,200'},${.04 + rr() * .1})`; c.fillRect(x, y, 18, 6); } }
    c.fillStyle = 'rgba(230,220,205,.35)'; for (let y = 6; y < S; y += 8) c.fillRect(0, y, S, 2);
    grain(c, S, S, 900, .08);
    [[34, 26], [154, 26], [34, 154], [154, 154]].forEach(([x, y]) => { win(x, y, 68, 92, '#efe9df', .55); c.fillStyle = '#efe9df'; c.fillRect(x + 32, y, 4, 92); c.fillRect(x, y + 44, 68, 4); c.fillStyle = '#e4dccf'; c.fillRect(x - 8, y + 96, 84, 8); });
  } else if (style === 'stone'){
    grain(c, S, S, 1400, .07);
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, 120, S, 4); c.fillRect(0, 248, S, 4);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, 114, S, 6); c.fillRect(0, 242, S, 6);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++){ const x = 40 + i * 128, y = 18 + j * 128;
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x - 10, y + 4); c.lineTo(x + 26, y - 12); c.lineTo(x + 62, y + 4); c.fill();
      win(x, y + 8, 52, 86, 'rgba(255,250,240,.7)', .6); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x + 24, y + 8, 4, 86);
      c.fillStyle = '#2a2622'; c.fillRect(x - 8, y + 96, 68, 4); for (let k = 0; k < 7; k++) c.fillRect(x - 6 + k * 10, y + 86, 2, 10); }
  } else { // white: plaster, wooden shutters
    grain(c, S, S, 1100, .05);
    [[46, 40], [160, 40], [46, 168], [160, 168]].forEach(([x, y]) => { c.fillStyle = accent || '#1f5fa8'; c.fillRect(x - 22, y, 18, 64); c.fillRect(x + 54, y, 18, 64);
      c.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 8; k++){ c.fillRect(x - 22, y + 4 + k * 8, 18, 2); c.fillRect(x + 54, y + 4 + k * 8, 18, 2); }
      win(x, y, 50, 64, '#ffffff', .5); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x - 4, y + 68, 58, 5); });
  }
  const mk = (cv, srgb) => { const t = new T.CanvasTexture(cv); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  return (FAC[key] = {col, rough, glow, mk});
}
const LM = {
  azrieli(){ const g = new T.Group(), gl = mat('#a9c3d6'), wt = mat('#e9eef2');
    const a = cyl(g, 3, 3, 34, 28, gl, -8, 17, 0); const b = cyl(g, 3.6, 3.6, 31, 3, gl, 0, 15.5, 0); b.rotation.y = .3; box(g, 5, 29, 5, gl, 8, 14.5, 0);
    a.userData.k = 1; box(g, 26, 3, 10, wt, 0, 1.5, 0); return g; },
  parthenon(){ const g = new T.Group(), st = mat('#e8dcc2'), rock = mat('#b59f7c');
    box(g, 34, 7, 20, rock, 0, 3.5, 0); box(g, 20, 1.2, 10, st, 0, 7.6, 0);
    for (let i = 0; i < 8; i++){ [-4.2, 4.2].forEach(z => cyl(g, .45, .5, 5.4, 12, st, -8.4 + i * 2.4, 10.9, z)); }
    box(g, 20, 1.1, 10, st, 0, 14.1, 0); const r = prism(10.4, 2, 20.6, st); r.rotation.y = Math.PI / 2; r.position.set(0, 14.6, 0); g.add(r);
    return g; },
  windmill(){ const g = new T.Group(), wh = mat('#f8f6f0'), br = mat('#8a5a3a'), sail = mat('#f1e7d2');
    cyl(g, 2, 2.5, 8, 18, wh, 0, 4, 0); cone(g, 2.5, 2.6, 18, br, 0, 9.3, 0);
    const hub = new T.Group(); hub.position.set(0, 8.2, 2.6); g.add(hub);
    for (let i = 0; i < 4; i++){ const arm = new T.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm); box(arm, .25, 6, .1, br, 0, 3, 0); box(arm, 1.4, 4.6, .05, sail, .75, 3.6, 0); }
    g.userData.spin = hub; return g; },
  colosseum(){ const g = new T.Group();
    const tex = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#d9b98a'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a3f28';
      for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++){ const x = i * 32 + 6, y = r * 42 + 8; c.beginPath(); c.moveTo(x, y + 30); c.lineTo(x, y + 10); c.arc(x + 10, y + 10, 10, Math.PI, 0); c.lineTo(x + 20, y + 30); c.fill(); }
      c.fillStyle = '#c9a676'; for (let r = 1; r < 3; r++) c.fillRect(0, r * 42 + 2, w, 4); });
    tex.wrapS = T.RepeatWrapping; tex.repeat.set(4, 1);
    const m = new T.MeshStandardMaterial({map:tex, side:T.DoubleSide});
    const outer = new T.Mesh(new T.CylinderGeometry(13, 13, 14, 48, 1, true, 0, Math.PI * 1.55), m); outer.position.y = 7; g.add(outer);
    const lower = new T.Mesh(new T.CylinderGeometry(13, 13, 9.5, 48, 1, true, Math.PI * 1.55, Math.PI * .45), m); lower.position.y = 4.75; g.add(lower);
    cyl(g, 9, 9, 6, 40, mat('#b89466'), 0, 3, 0); return g; },
  tyn(){ const g = new T.Group(), wall = mat('#cdbb9c'), dark = mat('#2f2e34'), roof = mat('#b9502e'), gold = mat('#e8c690', {e:'#7a5a20', ei:.4});
    box(g, 10, 9, 8, wall, 0, 4.5, 0); const r = prism(10.4, 5, 8.4, roof); r.position.set(0, 9, 0); g.add(r);
    [-3.6, 3.6].forEach(x => { box(g, 3, 20, 3, wall, x, 10, -2); cone(g, 2.6, 9, 4, dark, x, 24.5, -2).rotation.y = Math.PI / 4;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cone(g, .45, 3.5, 6, dark, x + a * 1.4, 21.6, -2 + b * 1.4)); cone(g, .15, 1.6, 6, gold, x, 29.6, -2); });
    return g; },
  parliament(){ const g = new T.Group(), body = mat('#e7d3a6', {e:'#e8b45a', ei:.55}), roof = mat('#7a2e2a', {e:'#5a1e1a', ei:.25}), sp = mat('#f2e2bc', {e:'#f0c068', ei:.8});
    box(g, 44, 9, 9, body, 0, 4.5, 0); box(g, 44, 2, 7, roof, 0, 10, 0);
    cyl(g, 4.2, 4.6, 6, 16, body, 0, 12, 0); const d = add(g, new T.SphereGeometry(4.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), roof, 0, 15, 0); d.scale.y = 1.5; cone(g, .7, 7, 8, sp, 0, 24, 0);
    for (let i = -5; i <= 5; i++){ if (Math.abs(i) < 1) continue; cone(g, .55, 4.5, 6, sp, i * 4, 11.5, 3.6); }
    [-21, 21].forEach(x => { box(g, 3.5, 14, 3.5, body, x, 7, 0); cone(g, 2.2, 6, 4, roof, x, 17, 0).rotation.y = Math.PI / 4; });
    return g; },
  burj(){ const g = new T.Group(), gl = mat('#bcd3e0', {e:'#6f8ea4', ei:.15}); let y = 0;
    [[4, 12], [3.4, 12], [2.8, 12], [2.2, 11], [1.7, 10], [1.25, 9], [.85, 8], [.5, 7]].forEach(([r, h]) => { cyl(g, r * .86, r, h, 3, gl, 0, y + h / 2, 0).rotation.y = Math.PI / 6; y += h; });
    cone(g, .4, 14, 8, gl, 0, y + 7, 0); return g; },
  bigben(){ const g = new T.Group(), st = mat('#c8ae7c'), dark = mat('#3d3a36'), gold = mat('#e8c690', {e:'#8a6a30', ei:.3});
    box(g, 4, 26, 4, st, 0, 13, 0); box(g, 4.8, 5, 4.8, st, 0, 28.5, 0);
    const face = canvasTex(128, 128, (c) => { c.fillStyle = '#f6efdc'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); c.strokeStyle = '#2a2622'; c.lineWidth = 6; c.stroke();
      c.lineWidth = 3; for (let i = 0; i < 12; i++){ const a = i / 12 * 6.283; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); c.stroke(); }
      c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 26); c.moveTo(64, 64); c.lineTo(90, 70); c.stroke(); });
    const fm = new T.MeshStandardMaterial({map:face, emissive:lin('#fff2c8'), emissiveIntensity:.25, transparent:true});
    [[0, 2.42, 0], [Math.PI / 2, 0, 2.42], [Math.PI, -2.42, 0], [-Math.PI / 2, 0, -2.42]].forEach(([ry, z, x]) => { const p = add(g, new T.PlaneGeometry(3.8, 3.8), fm, x, 28.5, z); p.rotation.y = ry; });
    const top = cone(g, 3.4, 8, 4, dark, 0, 35, 0); top.rotation.y = Math.PI / 4; cone(g, .2, 3, 6, gold, 0, 40.4, 0); return g; },
  brandenburg(){ const g = new T.Group(), st = mat('#ddd2b8'), dark = mat('#4a5a52');
    for (let i = 0; i < 6; i++) cyl(g, .55, .6, 10, 12, st, -8.5 + i * 3.4, 5, 0);
    box(g, 22, 2.4, 3.6, st, 0, 11.2, 0); box(g, 8, 2, 3.2, st, 0, 13.4, 0); box(g, 3, 2, 1.2, dark, 0, 15.4, 0);
    [-1, 0, 1].forEach(x => box(g, .5, 1.6, 1, dark, x * .9, 15.6, .9)); return g; },
  lighthouse(){ const g = new T.Group(), wh = mat('#f8f6f0'), rd = mat('#c23a2e'), lamp = mat('#fff3c4', {e:'#ffd76a', ei:1});
    for (let i = 0; i < 5; i++) cyl(g, 1.9 - i * .18 - .18, 1.9 - i * .18, 3, 16, i % 2 ? rd : wh, 0, 1.5 + i * 3, 0);
    cyl(g, 1.1, 1.1, 1.6, 16, lamp, 0, 15.8, 0); cone(g, 1.5, 1.6, 16, rd, 0, 17.4, 0);
    const p = palm(1.1); p.position.set(5, 0, 2); g.add(p); const p2 = palm(.9); p2.position.set(-5, 0, -2); g.add(p2); return g; },
  empire(){ const g = new T.Group(), st = mat('#8e8a86', {e:'#c9a060', ei:.25}), top = mat('#f2e6c4', {e:'#f0d080', ei:.9});
    box(g, 12, 30, 10, st, 0, 15, 0); box(g, 9, 14, 7, st, 0, 37, 0); box(g, 6, 8, 5, st, 0, 48, 0); box(g, 3.4, 5, 3, top, 0, 54.5, 0);
    cyl(g, .9, 1.4, 4, 8, top, 0, 59, 0); cone(g, .3, 8, 6, st, 0, 65, 0); return g; },
  flames(){ const g = new T.Group();
    const pts = []; for (let i = 0; i <= 14; i++){ const t = i / 14; pts.push(new T.Vector2(Math.max(.05, Math.sin(Math.pow(t, .7) * Math.PI) * 5 * (1 - t * .35)), t * 36)); }
    const geo = new T.LatheGeometry(pts, 24);
    [[-10, 1, '#ff9a3c', '#ff6a1a'], [0, 1.18, '#ffb347', '#ff7f2a'], [10, .9, '#5fb8ff', '#2a86ff']].forEach(([x, s, c, e]) => { const m = add(g, geo, mat(c, {e, ei:.85}), x, 0, 0); m.scale.set(s, s, s * .7); });
    return g; }
};
// how each landmark stands by the road: rot = turn its long side to the street, half = its half width from the road, len = the length of street it takes
const LMDIM = {azrieli:{rot:1, half:5, len:30}, parthenon:{rot:1, half:10.5, len:36}, windmill:{rot:0, half:3, len:9}, colosseum:{rot:0, half:13.5, len:28},
  tyn:{rot:1, half:4.5, len:13}, parliament:{rot:1, half:5, len:50}, burj:{rot:0, half:4.5, len:10}, bigben:{rot:0, half:3, len:7},
  brandenburg:{rot:1, half:2.2, len:24}, lighthouse:{rot:0, half:6, len:12}, empire:{rot:0, half:6.5, len:12}, flames:{rot:1, half:6, len:32}};
function landmark(code){ const c = CITIES[code]; const g = LM[c.lm](); g.userData.dim = LMDIM[c.lm]; return g; }


/* ---------------- Trees ---------------- */
function palm(scale){
  const g = new T.Group(), trunk = mat('#8a6a48', {r:.95}), leaf = mat('#3f9a3a', {r:.75, side:1});
  for (let i = 0; i < 7; i++){ const s = cyl(g, .19 - i * .012, .24 - i * .012, 1.15, 9, trunk, Math.sin(i * .3) * .3 * i / 6, .58 + i * 1.08, 0); s.rotation.z = -.05 * i; }
  const top = new T.Vector3(.62, 7.6, 0);
  const frond = new T.PlaneGeometry(3.4, .75, 6, 1); const p = frond.attributes.position;
  for (let i = 0; i < p.count; i++){ const x = p.getX(i) + 1.7, y = p.getY(i); p.setXYZ(i, x, -x * x * .085, y * (1 - x / 3.6)); } frond.computeVertexNormals();
  for (let i = 0; i < 9; i++){ const f = new T.Mesh(frond, leaf); f.castShadow = true; f.position.copy(top); f.rotation.set(0, i / 9 * Math.PI * 2 + i * .2, .25 - (i % 3) * .12); g.add(f); }
  g.scale.setScalar(scale || 1); return g;
}
const leafGeo = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++){ const v = new T.Vector3().fromBufferAttribute(p, i), n = 1 + (Math.sin(v.x * 5.1) * Math.cos(v.y * 4.3) * Math.sin(v.z * 6.7)) * .16; p.setXYZ(i, v.x * n, v.y * n, v.z * n); }
  const nr = g.attributes.normal; for (let i = 0; i < p.count; i++){ const v = new T.Vector3().fromBufferAttribute(p, i).normalize(); nr.setXYZ(i, v.x, v.y, v.z); } return g; })();
const LEAFM = {}; function leafM(c){ return LEAFM[c] || (LEAFM[c] = new T.MeshStandardMaterial({color:lin(c), roughness:.8, flatShading:true})); }
function tree(){
  const g = new T.Group(), trunk = mat('#6b4a32', {r:.95}), leaf = leafM('#4f9a3a'), leaf2 = leafM('#7cbf4a');
  cyl(g, .16, .24, 3.2, 8, trunk, 0, 1.6, 0);
  [[0, 4.2, 0, 1.7, leaf], [.9, 3.6, .3, 1.15, leaf2], [-.8, 3.8, -.2, 1.25, leaf], [.1, 5.1, .2, 1.1, leaf2]].forEach(([x, y, z, s, m]) => { const b = add(g, leafGeo, m, x, y, z); b.scale.setScalar(s); });
  return g;
}
function prism(w, h, d, m){ const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const geo = new T.ExtrudeGeometry(s, {depth:d, bevelEnabled:false}); geo.translate(0, 0, -d / 2); const me = new T.Mesh(geo, m); me.castShadow = true; return me; }

/* ---------------- Buildings ---------------- */
function building(){
  const g = new T.Group();
  const map = new T.Texture(), rough = new T.Texture(), glow = new T.Texture();
  map.colorSpace = T.SRGBColorSpace; glow.colorSpace = T.SRGBColorSpace;
  [map, rough, glow].forEach(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; });
  // glass towers keep a painted curtain wall (it reflects the sky); every other style gets a photographed wall
  const m = new T.MeshStandardMaterial({map, roughnessMap:rough, emissiveMap:glow, emissive:new T.Color(0), roughness:1, metalness:.9, envMapIntensity:1.2});
  const roofTop = new T.MeshStandardMaterial({color:lin('#77726b'), roughness:.9});
  const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const body = new T.Mesh(geo, [m, m, roofTop, roofTop, m, m]); body.castShadow = true; body.receiveShadow = true; g.add(body);
  const ledgeM = new T.MeshStandardMaterial({color:0xffffff, roughness:.8});
  const ledge = new T.Mesh(new T.BoxGeometry(1, 1, 1), ledgeM); ledge.receiveShadow = true; g.add(ledge);
  const band = new T.Mesh(new T.BoxGeometry(1, 1, 1), ledgeM); band.receiveShadow = true; g.add(band);
  const roofM = new T.MeshStandardMaterial({color:0x993322, roughness:.75});
  const roof = new T.Mesh(new T.ConeGeometry(.75, .5, 4), roofM); roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  // things on the roof: air conditioners, water tanks, a stair hut
  const acM = mat('#c9c6c0', {r:.5, m:.4}), tankM = mat('#e9e6df', {r:.6});
  const ac = [box(g, 1.1, .8, .8, acM), box(g, .9, .7, .7, acM), cyl(g, .55, .55, 1.3, 14, tankM), box(g, 2.4, 2.4, 2.2, roofTop)];
  g.userData = {body, roof, m, map, rough, glow, roofM, ledge, band, ledgeM, roofTop, ac};
  return g;
}
const WALLTEX = {white:'plaster', stone:'stone', brick:'brick', concrete:'concrete'};
function styleBuilding(b, city, rnd){
  const u = b.userData, w = 6 + rnd() * 4, d = 7 + rnd() * 5;
  const style = city.style[Math.floor(rnd() * city.style.length)];
  let h = city.hb[0] + rnd() * (city.hb[1] - city.hb[0]); if (style === 'glass') h *= 1.25;
  h = Math.max(8, 4.4 + Math.round((h - 4.4) / 3.3) * 3.3 + 1.2);
  const colour = city.bld[Math.floor(rnd() * city.bld.length)];
  u.body.scale.set(w, h, d);
  if (style === 'glass'){
    const art = facadeArt(style, colour, city.accent);
    u.map.image = art.col; u.rough.image = art.rough; u.glow.image = art.glow;
    [u.map, u.rough, u.glow].forEach(t => { t.repeat.set(Math.max(1, Math.round(w / 6.5)), h / 7); t.needsUpdate = true; });
    u.m.emissive.copy(city.night ? lin(city.win) : new T.Color(0)); u.m.emissiveIntensity = city.night ? 1.3 : 0;
    u.body.material = [u.m, u.m, u.roofTop, u.roofTop, u.m, u.m];
  } else {
    // the photographed wall is tinted towards the city's colour (brick and stone only lightly, so they stay real)
    const tint = colour;
    const wm = wallMat(WALLTEX[style] || 'plaster', tint);
    u.body.material = [wm, wm, u.roofTop, u.roofTop, wm, wm];
  }
  const trim = style === 'brick' ? '#e6e0d4' : style === 'white' ? '#fbf8f2' : new T.Color(colour).lerp(new T.Color('#ffffff'), .35).getStyle();
  u.ledgeM.color.set(trim);
  u.ledge.visible = style !== 'glass'; u.ledge.scale.set(w + .5, .5, d + .5); u.ledge.position.y = h;
  u.band.visible = style === 'stone' || style === 'brick'; u.band.scale.set(w + .2, .35, d + .2); u.band.position.y = 4.15;
  u.roof.visible = !!city.roof && style !== 'glass';
  if (u.roof.visible){ u.roofM.color.copy(lin(city.roof)); u.roof.scale.set(w * .98, h * .12 + 1.8, d * .98); u.roof.position.y = h + .2 + (h * .12 + 1.8) * .25; }
  u.ac.forEach((o, i) => { o.visible = false; /* rooftop units cannot be seen from the street camera */ o.position.set((rnd() - .5) * (w - 2.6), h + .5 + (i === 2 ? .3 : 0) + (i === 3 ? .7 : 0), (rnd() - .5) * (d - 2.6)); });
  u.style = style; u.w = w; u.h = h;
  b.userData.depth = d; return w;
}

/* ---------------- Street objects ---------------- */
function stripes(a, b){ return canvasTex(128, 32, (c) => { for (let i = 0; i < 8; i++){ c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(i * 20 - 10, 32); c.lineTo(i * 20 + 6, 0); c.lineTo(i * 20 + 26, 0); c.lineTo(i * 20 + 10, 32); c.fill(); } }); }
let stripeTex;
let barrierN = 0;
function barrier(){
  const scan = MODELS.concrete_road_barrier && (barrierN++ % 2 === 0) ? prop('concrete_road_barrier', 1.0) : null;
  if (scan){ const g = new T.Group(); scan.scale.x *= 1.25; g.add(scan); g.userData = {kind:'barrier', top:.98, len:.45}; return g; }
  const g = new T.Group(), post = mat('#c9c4ba', {r:.4, m:.7}), foot = mat('#2a2622', {r:.8});
  stripeTex = stripeTex || stripes('#c8312a', '#fbf6ec');
  const sm = new T.MeshStandardMaterial({map:stripeTex, roughness:.45});
  [-.85, .85].forEach(x => { box(g, .1, 1, .1, post, x, .5, 0); box(g, .5, .08, .5, foot, x, .04, 0); });
  box(g, 1.95, .3, .07, sm, 0, .83, 0); box(g, 1.95, .24, .07, sm, 0, .4, 0);
  const lamp = add(g, new T.SphereGeometry(.07, 10, 8), mat('#ffb02e', {e:'#ff9a1a', ei:2.2}), .85, 1.06, 0);
  g.userData = {kind:'barrier', top:.98, len:.4, lamp}; return g;
}
let bannerTex;
function sign(){
  const g = new T.Group(), post = mat('#2a2420', {r:.35, m:.8});
  // a road-works beam (the brand is never the thing you crash into: it lives on the gate and the suitcase)
  bannerTex = bannerTex || canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#ffc928'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#16120e'; for (let x = -160; x < w + 160; x += 64){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x - 8, 34); c.lineTo(x - 40, 34); c.fill(); c.beginPath(); c.moveTo(x, h - 34); c.lineTo(x + 32, h - 34); c.lineTo(x - 8, h); c.lineTo(x - 40, h); c.fill(); }
    c.fillStyle = '#16120e'; c.textAlign = 'center'; c.direction = 'rtl'; c.font = '700 76px "Frank Ruhl Libre", "Heebo", serif'; c.strokeStyle = '#16120e'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText('עבודות בדרך', w / 2, 106); c.fillText('עבודות בדרך', w / 2, 106); });
  [-1.05, 1.05].forEach(x => cyl(g, .06, .06, 2.7, 10, post, x, 1.35, 0));
  box(g, 2.2, 1.34, .1, post, 0, 1.75, -.02);
  const face = box(g, 2.12, 1.26, .02, new T.MeshStandardMaterial({map:bannerTex, emissive:lin('#ffffff'), emissiveMap:bannerTex, emissiveIntensity:.15, roughness:.5}), 0, 1.75, .045);
  face.castShadow = false;
  g.userData = {kind:'sign', low:1.08, len:.3}; return g;
}
function profile(pts){ const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++){ const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); } return s; }
function extrudeAlong(shape, width, bevel){ const g = new T.ExtrudeGeometry(shape, {depth:width, bevelEnabled:!!bevel, bevelThickness:bevel || 0, bevelSize:bevel || 0, bevelSegments:3, curveSegments:8});
  g.translate(0, 0, -width / 2); g.rotateY(Math.PI / 2); return g; }
const CAR = (() => {
  const body = profile([[-2.1, .32], [-2.12, .78], [-2.1, .98, -1.75, 1.02], [1.7, 1.0], [2.12, .95, 2.14, .62], [2.12, .32]]);
  const cabin = profile([[-1.55, .98], [-1.15, 1.5, -.55, 1.52], [.35, 1.52], [.95, 1.5, 1.3, .98]]);
  return {body:extrudeAlong(body, 1.62, .1), cabin:extrudeAlong(cabin, 1.52, .04), roof:extrudeAlong(profile([[-1.1, 1.47], [.55, 1.47], [.55, 1.56], [-1.1, 1.56]]), 1.46, .04)};
})();
const tyreGeo = new T.CylinderGeometry(.36, .36, .26, 20), rimGeo = new T.CylinderGeometry(.22, .22, .27, 14);
function car(){
  const g = new T.Group();
  const paint = new T.MeshPhysicalMaterial({color:0xffffff, roughness:.32, metalness:.25, clearcoat:1, clearcoatRoughness:.08});
  const glass = mat('#0f1820', {r:.05, m:.6}), tyre = mat('#141414', {r:.9}), rim = mat('#c9cdd2', {r:.25, m:1});
  add(g, CAR.body, paint); add(g, CAR.cabin, glass); add(g, CAR.roof, paint);
  [[-.84, 1.35], [.84, 1.35], [-.84, -1.35], [.84, -1.35]].forEach(([x, z]) => { const t = add(g, tyreGeo, tyre, x, .36, z); t.rotation.z = Math.PI / 2; const r = add(g, rimGeo, rim, x, .36, z); r.rotation.z = Math.PI / 2; });
  const head = mat('#fff7e0', {e:'#fff1c8', ei:2.5}), tail = mat('#ff2a1a', {e:'#ff1a0a', ei:2});
  [-.62, .62].forEach(x => { box(g, .42, .14, .06, head, x, .78, -2.16); box(g, .42, .13, .06, tail, x, .8, 2.16); });
  box(g, 1.7, .16, .1, mat('#1b1b1b', {r:.6}), 0, .42, 2.18); box(g, 1.7, .16, .1, mat('#1b1b1b', {r:.6}), 0, .42, -2.18);
  const taxi = box(g, .62, .2, .3, mat('#fff4c8', {e:'#ffd75a', ei:1.5}), 0, 1.68, -.2);
  g.userData = {kind:'car', top:1.6, len:4.3, bodyM:paint, taxi}; return g;
}
function bus(){
  const g = new T.Group(), red = new T.MeshPhysicalMaterial({color:lin('#b8141c'), roughness:.38, clearcoat:.8, clearcoatRoughness:.15}), glass = mat('#121b22', {r:.06, m:.5}), tyre = mat('#141414', {r:.9});
  const body = profile([[-4.5, .35], [-4.5, 3.0], [-4.45, 3.3, -4.1, 3.32], [4.1, 3.32], [4.45, 3.3, 4.5, 3.0], [4.5, .35]]);
  add(g, extrudeAlong(body, 2.3, .08), red);
  [1.35, 2.55].forEach(y => { [-1.205, 1.205].forEach(x => box(g, .02, .7, 8, glass, x, y, 0)); box(g, 2.1, .7, .02, glass, 0, y, -4.59); box(g, 2.1, .6, .02, glass, 0, y, 4.59); });
  box(g, 2.32, .1, 9.02, mat('#f2ead8', {r:.5}), 0, 1.9, 0);
  [[-1.1, 3.1], [1.1, 3.1], [-1.1, -3.1], [1.1, -3.1]].forEach(([x, z]) => { const t = add(g, new T.CylinderGeometry(.5, .5, .32, 20), tyre, x, .5, z); t.rotation.z = Math.PI / 2; });
  const tail = mat('#ff2a1a', {e:'#ff1a0a', ei:2}); [-.9, .9].forEach(x => box(g, .25, .3, .05, tail, x, .8, 4.6));
  g.userData = {kind:'bus', top:3.3, len:9}; return g;
}
let coinGeo, coinMat;
function coin(){
  if (!coinGeo){
    const r = .42, pts = [[0, -.045], [r * .78, -.045], [r * .8, -.07], [r, -.06], [r * 1.03, 0], [r, .06], [r * .8, .07], [r * .78, .045], [0, .045]].map(([x, y]) => new T.Vector2(x, y));
    coinGeo = new T.LatheGeometry(pts, 36); coinGeo.rotateX(Math.PI / 2);
    coinMat = new T.MeshStandardMaterial({color:lin('#ffcf3a'), metalness:.9, roughness:.22, emissive:lin('#e09a10'), emissiveIntensity:.45});
  }
  const g = new T.Group(); g.add(new T.Mesh(coinGeo, coinMat)); return g;
}
const ICON = {
  magnet(c){ c.lineCap = 'round'; c.strokeStyle = '#d23b2f'; c.lineWidth = 22; c.beginPath(); c.arc(64, 58, 30, Math.PI, 0, true); c.stroke(); c.beginPath(); c.moveTo(34, 58); c.lineTo(34, 92); c.moveTo(94, 58); c.lineTo(94, 92); c.stroke(); c.strokeStyle = '#f4f1ea'; c.lineWidth = 22; c.beginPath(); c.moveTo(34, 86); c.lineTo(34, 100); c.moveTo(94, 86); c.lineTo(94, 100); c.stroke(); },
  shield(c){ c.fillStyle = '#e8c690'; c.beginPath(); c.moveTo(24, 90); c.lineTo(18, 40); c.lineTo(42, 62); c.lineTo(64, 28); c.lineTo(86, 62); c.lineTo(110, 40); c.lineTo(104, 90); c.closePath(); c.fill(); c.fillStyle = '#b07a45'; c.fillRect(24, 92, 80, 12); },
  jet(c){ c.fillStyle = '#fffcf7'; c.beginPath(); c.moveTo(64, 14); c.quadraticCurveTo(74, 30, 72, 52); c.lineTo(112, 74); c.lineTo(112, 84); c.lineTo(72, 72); c.lineTo(70, 98); c.lineTo(84, 108); c.lineTo(84, 114); c.lineTo(64, 108); c.lineTo(44, 114); c.lineTo(44, 108); c.lineTo(58, 98); c.lineTo(56, 72); c.lineTo(16, 84); c.lineTo(16, 74); c.lineTo(56, 52); c.quadraticCurveTo(54, 30, 64, 14); c.fill(); }
};
function power(kind){
  const tex = canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,190,.95)'); gr.addColorStop(.62, 'rgba(176,122,69,.9)'); gr.addColorStop(1, 'rgba(176,122,69,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); c.save(); c.translate(64, 64); c.scale(.62, .62); c.translate(-64, -64); ICON[kind](c); c.restore(); });
  const s = new T.Sprite(new T.SpriteMaterial({map:tex, depthWrite:false, color:new T.Color(1.6, 1.6, 1.6)})); s.scale.set(1.3, 1.3, 1); const g = new T.Group(); g.add(s); g.userData = {kind}; return g;
}
function gate(){
  const g = new T.Group(), gold = mat('#e8c690', {r:.25, m:1, e:'#5a3a10', ei:.4});
  [-5.2, 5.2].forEach(x => { cyl(g, .38, .45, 7.6, 18, gold, x, 3.8, 0); box(g, 1.2, .5, 1.2, gold, x, 7.7, 0); box(g, 1.3, .3, 1.3, gold, x, .15, 0); });
  const tc = canvas(1024, 192);
  const tex = new T.CanvasTexture(tc); tex.colorSpace = T.SRGBColorSpace;
  box(g, 11.6, 2.2, .3, gold, 0, 8.6, -.1);
  add(g, new T.PlaneGeometry(11.2, 2, 1, 1), new T.MeshStandardMaterial({map:tex, emissive:lin('#ffffff'), emissiveMap:tex, emissiveIntensity:.9, roughness:.4}), 0, 8.6, .06);
  const glowTex = canvasTex(64, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,226,160,0)'); gr.addColorStop(1, 'rgba(255,226,160,.6)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 256); });
  const glow = new T.Mesh(new T.PlaneGeometry(9.6, 7.4), new T.MeshBasicMaterial({map:glowTex, transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending}));
  glow.position.y = 3.7; g.add(glow);
  g.userData = {kind:'gate', label(code){ const c = tc.getContext('2d'), city = CITIES[code]; c.fillStyle = '#100d0a'; c.fillRect(0, 0, 1024, 192);
    c.strokeStyle = '#e8c690'; c.lineWidth = 8; c.strokeRect(10, 10, 1004, 172); c.fillStyle = '#e8c690'; c.textAlign = 'center';
    c.font = '700 96px "Frank Ruhl Libre", Georgia, serif'; c.direction = 'rtl'; c.fillText('✈ ' + city.he, 512, 118);
    c.font = '600 32px "IBM Plex Mono", monospace'; c.direction = 'ltr'; c.fillStyle = '#d8aa76'; c.fillText('GATE ' + code + ' · ' + city.en, 512, 164); tex.needsUpdate = true; }};
  return g;
}
let poolTex;
function lamp(){
  const scan = prop('street_lamp_01', 5.4);
  if (scan){ const g = new T.Group(); g.add(scan); const bb = new T.Box3().setFromObject(scan);
    // the lamp head glows at night; a soft pool of light lies under it
    const bulb = add(g, new T.SphereGeometry(.16, 12, 8), new T.MeshStandardMaterial({color:0xfff2d0, emissive:lin('#ffd890'), emissiveIntensity:0, roughness:.3}), bb.max.x - .22, bb.max.y - .45, 0); bulb.castShadow = false;
    poolTex = poolTex || canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
    const pool = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshBasicMaterial({map:poolTex, color:lin('#ffc878'), transparent:true, opacity:.2, depthWrite:false, blending:T.AdditiveBlending}));
    pool.rotation.x = -Math.PI / 2; pool.position.set(bb.max.x - .2, .03, 0); g.add(pool);
    g.userData = {bulb, pool}; return g; }
  const g = new T.Group(), p = mat('#24211e', {r:.4, m:.8});
  cyl(g, .07, .1, 5.2, 10, p, 0, 2.6, 0); box(g, 1.3, .08, .1, p, -.6, 5.15, 0);
  const bulb = add(g, new T.BoxGeometry(.5, .12, .3), new T.MeshStandardMaterial({color:0xfff2d0, emissive:lin('#ffd890'), emissiveIntensity:0, roughness:.3}), -1.15, 5.05, 0);
  poolTex = poolTex || canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const pool = new T.Mesh(new T.PlaneGeometry(4.4, 4.4), new T.MeshBasicMaterial({map:poolTex, color:lin('#ffc878'), transparent:true, opacity:.22, depthWrite:false, blending:T.AdditiveBlending}));
  pool.rotation.x = -Math.PI / 2; pool.position.set(-1.6, .03, 0); g.add(pool);
  g.userData = {bulb, pool}; return g; }

/* ---------------- The suitcase (the same model as on the website) ---------------- */
const SKINS = {
  caramel:{he:'קרמל', body:'#d8893a', band:'#2a1d13', price:0},
  cream:{he:'בז׳ שמנת', body:'#e2d0b0', band:'#7a5531', price:250},
  black:{he:'שחור', body:'#1d1916', band:'#c9a066', price:600},
  white:{he:'לבן', body:'#f7f4ef', band:'#b07a45', price:1200},
  gold:{he:'זהב רויאל', body:'#e2b456', band:'#100d0a', price:2500, shine:true}
};
function suitcase(){
  const root = new T.Group(), tilt = new T.Group(); root.add(tilt);
  const bodyM = new T.MeshPhysicalMaterial({color:0xffffff, roughness:.32, metalness:.02, clearcoat:1, clearcoatRoughness:.12});
  const bandM = new T.MeshStandardMaterial({color:0x222222, roughness:.55, metalness:.2});
  const metal = mat('#d9d2c6', {r:.2, m:1}), gold = mat('#e2bd84', {r:.25, m:1}), rubber = mat('#151210', {r:.85});
  const bag = new T.Group(); bag.position.y = .72; tilt.add(bag);
  const wheels = [], spokes = canvasTex(64, 16, (c, w, h) => { c.fillStyle = '#1a1714'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a8178'; for (let i = 0; i < 4; i++) c.fillRect(i * 16 + 2, 0, 5, h); });
  spokes.wrapS = T.RepeatWrapping; const wheelM = new T.MeshStandardMaterial({map:spokes, roughness:.7});
  const inner = new T.Group(); inner.scale.setScalar(.56); bag.add(inner);
  const W = 1.5, H = 2.1, D = .6, front = D / 2 + .07, top = H / 2 + .07, bottom = -H / 2 - .07;
  inner.add(slab(W, H, D, .24, .07, bodyM)); inner.add(slab(W + .035, H + .035, .05, .25, .035, bandM));
  [-.46, -.16, .16, .46].forEach(x => [1, -1].forEach(side => { const rib = slab(.075, H * .74, .02, .035, .02, bodyM); rib.position.set(x, 0, side * (front + .008)); inner.add(rib); }));
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => { const c = add(inner, new T.SphereGeometry(.13, 16, 12), bandM, sx * (W / 2 - .04), sy * (H / 2 - .04), 0); c.scale.set(1, 1, 1.9); });
  const badge = add(inner, new T.CylinderGeometry(.11, .11, .025, 32), gold, 0, H * .36, front + .02); badge.rotation.x = Math.PI / 2;
  const carry = add(inner, new T.TorusGeometry(.22, .045, 12, 32, Math.PI), rubber, 0, top, .1);
  const handle = new T.Group(); handle.position.set(0, top, -.2); inner.add(handle);
  [-.42, .42].forEach(x => { cyl(handle, .034, .034, .82, 14, metal, x, .41, 0); box(inner, .14, .06, .14, bandM, x, top + .02, -.2); });
  const grip = cyl(handle, .065, .065, 1.0, 20, rubber, 0, .84, 0); grip.rotation.z = Math.PI / 2;
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => { const hx = sx * (W / 2 - .16), hz = sz * (D / 2 - .06);
    cyl(inner, .08, .1, .1, 16, bandM, hx, bottom - .04, hz);
    [-.045, .045].forEach(o => { const w = cyl(inner, .085, .085, .05, 18, wheelM, hx + o, bottom - .15, hz); w.rotation.z = Math.PI / 2; wheels.push(w); }); });
  const tagTex = canvasTex(512, 300, (c) => { c.fillStyle = '#f5ebdb'; c.fillRect(6, 6, 500, 288); c.fillStyle = '#b07a45'; c.fillRect(6, 220, 500, 74);
    c.fillStyle = '#100d0a'; c.font = '700 50px "Bodoni Moda", Georgia, serif'; c.textAlign = 'center'; c.fillText('NAOR ROYAL', 256, 112);
    c.font = '600 30px "IBM Plex Mono", monospace'; c.fillStyle = '#6e6255'; c.fillText('T O U R S', 256, 166); c.fillStyle = '#fffcf7'; c.font = '600 34px "IBM Plex Mono", monospace'; c.fillText('TLV  →  WORLD', 256, 270); });
  const tagP = new T.Group(); tagP.position.set(.38, top - .08, .2); tagP.rotation.y = -.25; inner.add(tagP);
  const tag = add(tagP, new T.PlaneGeometry(.5, .29), new T.MeshStandardMaterial({map:tagTex, side:T.DoubleSide, roughness:.6}), 0, -.17, 0);
  inner.position.y = -.05;
  const wings = new T.Group(); wings.visible = false; bag.add(wings);
  const wm = mat('#fffcf7', {r:.3, m:.3}); [-1, 1].forEach(s => { const w = box(wings, .9, .05, .34, wm, s * .9, .05, 0); w.rotation.z = s * -.12; });
  box(wings, .5, .4, .05, wm, 0, .45, -.28);
  const bubble = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{uT:{value:0}},
    vertexShader:'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
    fragmentShader:'uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); float hex = step(0.92, abs(sin(vP.y * 18.0 + uT * 2.0)) * abs(sin(atan(vP.z, vP.x) * 9.0))); gl_FragColor = vec4(vec3(0.89, 0.71, 0.34) * (f * 0.6 + hex * 0.06), 1.0); }'}));
  bubble.scale.set(.85, 1.05, .85); bubble.position.y = .75; bubble.visible = false; root.add(bubble);
  const sh = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.3, .9), new T.MeshBasicMaterial({map:sh, transparent:true, depthWrite:false})); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02;
  root.userData = {tilt, bag, bodyM, bandM, wings, bubble, shadow, handle, tagP, wheels,
    skin(k){ const s = SKINS[k] || SKINS.caramel; bodyM.color.copy(lin(s.body)); bandM.color.copy(lin(s.band)); bodyM.metalness = s.shine ? .7 : .02; bodyM.roughness = s.shine ? .25 : .32; }};
  return root;
}


/* ================= Painted surfaces (no photographs): clean, bright and sharp on a phone ================= */
const SURF = {};
function paintSurface(name){
  if (SURF[name]) return SURF[name];
  seed = 3 + name.length;
  const t = canvasTex(256, 256, (c, w, h) => {
    if (name === 'asphalt'){ c.fillStyle = '#c9c9cc'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++){ const v = 170 + rr() * 60; c.fillStyle = `rgba(${v},${v},${v + 4},.5)`; c.fillRect(rr() * w, rr() * h, 1.5, 1.5); }
      c.strokeStyle = 'rgba(90,90,96,.25)'; c.lineWidth = 1.2; for (let i = 0; i < 3; i++){ c.beginPath(); let x = rr() * w, y = rr() * h; c.moveTo(x, y); for (let k = 0; k < 6; k++){ x += (rr() - .5) * 30; y += rr() * 18; c.lineTo(x, y); } c.stroke(); } }
    else if (name === 'pavers'){ c.fillStyle = '#e9e4da'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++){ const o = (y % 2) * 32, v = 225 + rr() * 22; c.fillStyle = `rgb(${v},${v - 4},${v - 12})`; c.fillRect(x * 64 + o + 2, y * 32 + 2, 60, 28); c.fillRect(x * 64 + o - 256 + 2, y * 32 + 2, 60, 28); } }
    else if (name === 'sand'){ c.fillStyle = '#f3dfb4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++){ c.fillStyle = rr() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(190,150,90,.25)'; c.fillRect(rr() * w, rr() * h, 1.5, 1.5); } }
    else { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  return (SURF[name] = t);
}
const TILEW = {asphalt:3, pavers:2, sand:4};
function surface(name, rx, ry, o){ const t = paintSurface(name).clone(); t.repeat.set(rx * 3 / (TILEW[name] || 3), ry * 3 / (TILEW[name] || 3)); t.needsUpdate = true;
  return new T.MeshStandardMaterial(Object.assign({map:t, roughness:.92, metalness:0}, o || {})); }
// walls: one flat colour, a touch darker near the ground (soft shade where walls meet the street)
const WALLC = {};
function wallMat(name, color){
  const key = color; if (WALLC[key]) return WALLC[key];
  const m = new T.MeshStandardMaterial({color:lin(color), roughness:.88, metalness:0});
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying float vRpY;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vRpY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = 'varying float vRpY;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.68, 1.0, smoothstep(0.0, 4.5, vRpY));');
  };
  m.customProgramCacheKey = () => 'rpwall2';
  return (WALLC[key] = m);
}

const SKYINFO = {};
/* Painted clouds: soft cumulus drawn once, shown as far billboards that drift slowly across the sky */
function cloudTex(v){
  seed = 17 + v * 7;
  return canvasTex(512, 256, (c, w, h) => {
    const puffs = []; const n = 7 + Math.floor(rr() * 4);
    for (let i = 0; i < n; i++){ const x = 90 + rr() * (w - 180), r = 38 + rr() * 60 * (1 - Math.abs(x - w / 2) / w); puffs.push([x, h * .72 - r * (.55 + rr() * .5), r]); }
    const draw = (dx, dy, col) => { c.fillStyle = col; puffs.forEach(([x, y, r]) => { c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); }); c.fillRect(70 + dx, h * .6 + dy, w - 140, h * .12); };
    c.save(); c.filter = 'blur(6px)';
    draw(0, 8, 'rgba(150,170,205,1)');            // shade underneath
    draw(-6, -4, 'rgba(255,255,255,1)');          // lit tops
    c.restore();
    const g = c.createLinearGradient(0, h * .35, 0, h * .82); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(160,178,210,.55)');
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in'; const fade = c.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(.8, 'rgba(0,0,0,1)'); fade.addColorStop(.9, 'rgba(0,0,0,0)'); c.fillStyle = fade; c.fillRect(0, 0, w, h);
  });
}
function clouds(){
  const g = new T.Group(), tex = [0, 1, 2, 3].map(cloudTex), list = [];
  for (let i = 0; i < 16; i++){
    const m = new T.SpriteMaterial({map:tex[i % 4], transparent:true, depthWrite:false, fog:false});
    const sp = new T.Sprite(m); sp.renderOrder = -0.5;
    sp.userData = {az:(i / 16 - .5) * 2.4 + (Math.random() - .5) * .15, el:.05 + Math.random() * .3, r:420 + Math.random() * 60, s:110 + Math.random() * 90};
    g.add(sp); list.push(sp);
  }
  function place(t){ list.forEach(sp => { const u = sp.userData, az = u.az + t * .004; const ce = Math.cos(u.el);
    sp.position.set(Math.sin(az) * ce * u.r, Math.sin(u.el) * u.r, -Math.cos(az) * ce * u.r); sp.scale.set(u.s, u.s * .5, 1); }); }
  place(0);
  return {group:g, tick:place,
    set(c){ const n = c.night, sunset = c.mood === 'sunset' || c.mood === 'dusk';
      list.forEach((sp, i) => { sp.visible = i < Math.round(4 + c.clouds * 14);
        sp.material.color.copy(n ? lin('#7a6f9e') : sunset ? lin('#ffd9c0') : lin('#ffffff')); sp.material.opacity = n ? .55 : .96; }); }};
}
function skies(R, scene){
  const pm = new T.PMREMGenerator(R), painted = sky(), cl = clouds();
  scene.add(painted, cl.group);
  const envScene = new T.Scene(), envSky = sky(); envScene.add(envSky); envSky.material.toneMapped = false;
  let env = null;
  return {
    load(){ return Promise.resolve(); },
    set(c){ painted.userData.set(c); envSky.userData.set(c); painted.visible = true; scene.background = null; cl.set(c);
      if (env) env.dispose(); env = pm.fromScene(envScene, .04, .1, 1000).texture; scene.environment = env; scene.environmentIntensity = c.night ? .45 : .45; },
    tick(t){ painted.userData.u.uTime.value = t; cl.tick(t); },
    follow(p){ cl.group.position.set(p.x, 0, p.z); },
    keep(){}
  };
}

function road(){
  const g = new T.Group(), L = 900, Z = -L / 2 + 60;
  const asph = surface('asphalt', 7.4 / 3, L / 3);
  const r = new T.Mesh(new T.PlaneGeometry(7.4, L), asph); r.rotation.x = -Math.PI / 2; r.position.set(0, 0, Z); r.receiveShadow = true; g.add(r);
  // lane paint: worn white paint drawn into a transparent strip
  const paint = canvasTex(256, 512, (c, w, h) => { c.clearRect(0, 0, w, h); seed = 5;
    const dash = (x, wd) => { c.fillStyle = 'rgba(245,242,232,.95)'; c.fillRect(x, 0, wd, h * .45); for (let i = 0; i < 260; i++){ c.clearRect(x + rr() * wd, rr() * h * .45, 1 + rr() * 2, 1 + rr() * 2); } };
    dash(84, 4); dash(168, 4);
    c.fillStyle = 'rgba(245,242,232,.85)'; c.fillRect(5, 0, 4, h); c.fillRect(w - 9, 0, 4, h);
    for (let i = 0; i < 600; i++){ const x = rr() < .5 ? 4 + rr() * 6 : w - 10 + rr() * 6; c.clearRect(x, rr() * h, 1.5, 1.5); } });
  paint.repeat.set(1, L / 12);
  const pm = new T.MeshStandardMaterial({map:paint, transparent:true, roughness:.55, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2});
  const p = new T.Mesh(new T.PlaneGeometry(7.4, L), pm); p.rotation.x = -Math.PI / 2; p.position.set(0, .004, Z); p.receiveShadow = true; g.add(p);
  const walkM = surface('pavers', 2.2 / 2, L / 2);
  const curbM = new T.MeshStandardMaterial({color:lin('#b9b4ab'), roughness:.75});
  [-1, 1].forEach(s => {
    const w = new T.Mesh(new T.PlaneGeometry(2.4, L), walkM); w.rotation.x = -Math.PI / 2; w.position.set(s * 4.9, .17, Z); w.receiveShadow = true; g.add(w);
    const k = new T.Mesh(new T.BoxGeometry(.24, .18, L), curbM); k.position.set(s * 3.82, .09, Z); k.receiveShadow = true; k.castShadow = true; g.add(k);
    const gut = new T.Mesh(new T.PlaneGeometry(.35, L), new T.MeshStandardMaterial({color:lin('#3a3835'), roughness:.6})); gut.rotation.x = -Math.PI / 2; gut.position.set(s * 3.55, .003, Z); g.add(gut);
  });
  const maps = [asph.map, paint, walkM.map];
  const base = maps.map(t => t.repeat.y);
  return {mesh:g,
    scroll(travel){ for (let i = 0; i < maps.length; i++) maps[i].offset.y = travel / L * base[i]; },
    set(c){ asph.color.copy(lin(c.night ? '#6a6478' : '#b4aea6')); asph.roughness = c.night ? .5 : .9; walkM.color.copy(lin(c.side)).lerp(new T.Color(1, 1, 1), .25); }};
}
function sea(){
  const m = new T.MeshStandardMaterial({color:lin('#0d5f7e'), roughness:.06, metalness:.2});
  const n = canvasTex(256, 256, (c) => { seed = 9; c.fillStyle = 'rgb(128,128,255)'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++){ const x = rr() * 256, y = rr() * 256; c.fillStyle = `rgba(${100 + rr() * 56},${110 + rr() * 36},255,.5)`; c.beginPath(); c.ellipse(x, y, 6 + rr() * 14, 2 + rr() * 3, 0, 0, 7); c.fill(); } });
  n.colorSpace = T.NoColorSpace; n.wrapS = n.wrapT = T.RepeatWrapping; n.repeat.set(30, 70); m.normalMap = n; m.normalScale.set(.35, .35);
  const s = new T.Mesh(new T.PlaneGeometry(320, 900), m); s.rotation.x = -Math.PI / 2; s.userData.n = n; return s;
}

/* ================= Facades: real windows (frames, glass that reflects the sky, sills, shutters, balconies, shop fronts) =================
   All windows of the street are a handful of instanced meshes, so hundreds of windows cost a few draw calls. */
function facades(parent, nBuildings){
  const PER = 96, SH = 2 * PER, BAL = 18, SHOP = 2;
  const inst = (geo, m, n, color) => { const im = new T.InstancedMesh(geo, m, n); im.count = n; im.frustumCulled = false; im.receiveShadow = true;
    if (color) im.setColorAt(0, new T.Color()); const z = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) im.setMatrixAt(i, z); parent.add(im); return im; };
  const N = nBuildings;
  const frameGeo = (() => { const a = new T.BoxGeometry(1.5, 2.15, .1); a.translate(0, 0, .05); const s = new T.BoxGeometry(1.75, .1, .26); s.translate(0, -1.1, .13);
    const l = new T.BoxGeometry(1.7, .16, .16); l.translate(0, 1.13, .08); return merge([a, s, l]); })();
  const muntin = canvasTex(128, 192, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d4cc'; c.fillRect(0, 0, w, 7); c.fillRect(0, h - 7, w, 7); c.fillRect(0, 0, 7, h); c.fillRect(w - 7, 0, 7, h); c.fillRect(w / 2 - 3, 0, 6, h); c.fillRect(0, h * .38, w, 6); });
  const paneGeo = new T.PlaneGeometry(1.24, 1.86); paneGeo.translate(0, .02, .105);
  const frameM = new T.MeshStandardMaterial({roughness:.55});
  const glassM = new T.MeshStandardMaterial({color:lin('#3c4a55'), map:muntin, roughness:.04, metalness:.85, envMapIntensity:1.3});
  const litM = new T.MeshBasicMaterial({map:muntin, toneMapped:true});
  const shutGeo = (() => { const g = new T.BoxGeometry(.58, 1.9, .06); g.translate(0, .02, .09); return g; })();
  const slat = canvasTex(64, 192, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 6; y < h; y += 9) c.fillRect(4, y, w - 8, 3); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, 3, h); c.fillRect(w - 3, 0, 3, h); });
  const shutM = new T.MeshStandardMaterial({map:slat, roughness:.6});
  const balGeo = (() => { const s = new T.BoxGeometry(1, .2, 1.35); s.translate(0, 0, .675); const p = new T.BoxGeometry(1, 1.05, .12); p.translate(0, .6, 1.3); return merge([s, p]); })();
  const balM = new T.MeshStandardMaterial({color:lin('#f3efe8'), roughness:.8});
  const shopGeo = new T.PlaneGeometry(1, 2.7); shopGeo.translate(0, 1.55, .04);
  // a lit shop seen through its window: warm interior, shelves of goods, mullions, a door and glass glare
  const shopTex = canvasTex(1024, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff1d6'); g.addColorStop(.55, '#f0cf98'); g.addColorStop(1, '#9c7448'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const goods = ['#c0392b', '#2e86c1', '#f4d03f', '#27ae60', '#ffffff', '#8e44ad', '#e67e22', '#1c2833', '#f5b7b1', '#76d7c4'];
    for (let y = 92; y < h - 60; y += 62){
      c.fillStyle = '#6b4a2b'; c.fillRect(0, y + 44, w, 7);
      for (let x = 6; x < w; ){ const bw = 10 + Math.random() * 26, bh = 16 + Math.random() * 26; c.fillStyle = goods[Math.floor(Math.random() * goods.length)]; c.fillRect(x, y + 44 - bh, bw, bh); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x, y + 44 - bh, 3, bh); x += bw + 2 + Math.random() * 6; }
    }
    for (let i = 0; i < 7; i++){ const x = 60 + Math.random() * (w - 120); const r = c.createRadialGradient(x, 40, 2, x, 40, 120); r.addColorStop(0, 'rgba(255,250,225,.85)'); r.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = r; c.fillRect(x - 120, 0, 240, 200); }
    c.fillStyle = '#1b1f23'; c.fillRect(0, 0, w, 30); c.fillRect(0, h - 34, w, 34);
    [0, w / 3, 2 * w / 3, w].forEach(x => c.fillRect(x - 8, 0, 16, h));
    c.fillRect(w / 2 - 70, 30, 12, h); c.fillRect(w / 2 + 58, 30, 12, h);
    c.fillStyle = 'rgba(20,24,28,.35)'; c.fillRect(w / 2 - 58, 30, 116, h - 64);
    c.fillStyle = '#c9a24a'; c.fillRect(w / 2 + 36, h * .52, 6, 46);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 0; k < 3; k++){ const x = k * w / 3 + 40; c.beginPath(); c.moveTo(x, 30); c.lineTo(x + 70, 30); c.lineTo(x - 40, h - 34); c.lineTo(x - 110, h - 34); c.fill(); }
  });
  const shopM = new T.MeshStandardMaterial({map:shopTex, emissiveMap:shopTex, emissive:new T.Color(1, 1, 1), emissiveIntensity:.35, roughness:.12, metalness:.15});
  const awnGeo = (() => { const g = new T.BoxGeometry(1, .08, 1.3); g.translate(0, 0, .65); g.rotateX(.32); g.translate(0, 3.15, 0); return g; })();
  const awnM = new T.MeshStandardMaterial({roughness:.85, side:T.DoubleSide});
  const F = inst(frameGeo, frameM, N * PER, 1), G = inst(paneGeo, glassM, N * PER), Li = inst(paneGeo, litM, N * PER, 1), S = inst(shutGeo, shutM, N * SH, 1),
    B = inst(balGeo, balM, N * BAL), SG = inst(shopGeo, shopM, N * SHOP), AW = inst(awnGeo, awnM, N * SHOP, 1);
  F.castShadow = false; B.castShadow = true; AW.castShadow = true;
  const all = [F, G, Li, S, B, SG, AW], Z0 = new T.Matrix4().makeScale(0, 0, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1), col = new T.Color();
  const used = all.map(() => new Array(N).fill(0));
  function clear(idx){
    all.forEach((im, k) => { const per = im === S ? SH : im === B ? BAL : (im === SG || im === AW) ? SHOP : PER; for (let i = 0; i < used[k][idx]; i++) im.setMatrixAt(idx * per + i, Z0); used[k][idx] = 0; im.instanceMatrix.needsUpdate = true; });
  }
  const yAxis = new T.Vector3(0, 1, 0);
  function put(im, k, per, idx, x, y, z, rotY, sx, color){
    const i = used[k][idx]; if (i >= per) return; used[k][idx]++;
    q.setFromAxisAngle(yAxis, rotY); v.set(x, y, z); sc.set(sx || 1, 1, 1); m4.compose(v, q, sc); im.setMatrixAt(idx * per + i, m4);
    if (color && im.instanceColor) im.setColorAt(idx * per + i, color);
  }
  // b: {x, z (local street coords), w (across), d (along), h, side, style, city, rnd}
  function decorate(idx, b){
    clear(idx);
    const c = b.city, rnd = b.rnd, glass = b.style === 'glass';
    const frameC = new T.Color().copy(lin(b.style === 'white' ? '#ffffff' : b.style === 'brick' ? '#f2efe8' : '#ece6da'));
    const shutC = c.accent ? lin(c.accent) : null;
    const litC = () => col.setRGB(1.6 + rnd() * .5, 1.15 + rnd() * .35, .6 + rnd() * .3);
    // two faces: the one facing the road, and the one facing the camera (towards +z)
    const faces = [
      {len:b.d, nx:-b.side, nz:0, rot:-b.side * Math.PI / 2, at:(t) => [b.x - b.side * (b.w / 2), b.z + t]},
      {len:b.w, nx:0, nz:1, rot:0, at:(t) => [b.x + t, b.z + b.d / 2]}
    ];
    faces.forEach((f, fi) => {
      if (glass) return;
      const cols = Math.max(1, Math.floor((f.len - 1.4) / 2.7)), step = f.len / cols;
      // shop front on the ground floor (road side only)
      if (fi === 0){ const [sx, sz] = f.at(0);
        put(SG, 5, SHOP, idx, sx + f.nx * .02, 0, sz, f.rot, f.len - 1.4);
        put(AW, 6, SHOP, idx, sx, 0, sz, f.rot, f.len - 1.2, lin(c.awn ? c.awn[Math.floor(rnd() * c.awn.length)] : '#7a2a24')); }
      // balconies (Tel Aviv style) along the road face
      for (let y = 4.4; y < b.h - 1.6; y += 3.3){
        const fy = y + 1.15;
        if (fi === 0 && c.balc && b.style === 'white'){ const [sx, sz] = f.at(0); put(B, 4, BAL, idx, sx, y - .1, sz, f.rot, f.len - .4); }
        for (let k = 0; k < cols; k++){
          const t = -f.len / 2 + step * (k + .5), [wx, wz] = f.at(t);
          put(F, 0, PER, idx, wx, fy, wz, f.rot, 1, frameC);
          const lit = c.night ? rnd() < .55 : false;
          if (lit) put(Li, 2, PER, idx, wx, fy, wz, f.rot, 1, litC()); else put(G, 1, PER, idx, wx, fy, wz, f.rot);
          if (shutC && b.style === 'white' && !c.balc){
            const ox = Math.cos(f.rot) * 1.02, oz = -Math.sin(f.rot) * 1.02;
            put(S, 3, SH, idx, wx - ox, fy, wz - oz, f.rot, 1, shutC); put(S, 3, SH, idx, wx + ox, fy, wz + oz, f.rot, 1, shutC);
          }
        }
      }
    });
    shopM.emissiveIntensity = c.night ? 1.1 : .35;
    all.forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  }
  return {decorate, clear};
}
// merge a few small box geometries into one (positions, normals, uvs and indices)
function merge(list){
  const g = new T.BufferGeometry(), pos = [], nor = [], uv = [], idx = []; let off = 0;
  list.forEach(a => { const ix = a.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + off);
    pos.push(...a.attributes.position.array); nor.push(...a.attributes.normal.array); uv.push(...a.attributes.uv.array); off += a.attributes.position.count; });
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/* ================= Props from real 3D scans (glTF) ================= */
const DECO = [['fire_hydrant', .8], ['metal_trash_can', 1], ['modular_street_seating', .87], ['potted_plant_01', 1.35]];
function deco(i){
  const g = new T.Group();
  if (i % 3 === 2){ const b = mat('#2b2a33', {r:.4, m:.6}); cyl(g, .11, .13, .9, 10, b, 0, .45, 0); add(g, new T.SphereGeometry(.12, 10, 6), b, 0, .92, 0); return g; }
  const pot = mat(i % 2 ? '#c9643a' : '#e8dcc8', {r:.8}); box(g, 1.1, .55, .55, pot, 0, .275, 0); box(g, 1.04, .06, .5, mat('#5a3d2a'), 0, .56, 0);
  const fl = [mat('#e8434f'), mat('#ffd23c'), mat('#f07ab0'), mat('#ffffff')], lf = leafM('#4f9a3a');
  for (let k = 0; k < 9; k++){ const x = -.42 + k * .105; add(g, new T.SphereGeometry(.12, 7, 5), lf, x, .66, (k % 2 - .5) * .14); add(g, new T.SphereGeometry(.07, 6, 4), fl[(k + i) % 4], x + .03, .78, (k % 2 - .5) * .14); }
  return g;
}
const MODELS = {};
function loadModels(names, progress){ progress && progress(1); return Promise.resolve(); }
// a copy of a scanned model, scaled to `height` metres (shares geometry and materials with every other copy)
function prop(name, height){
  const src = MODELS[name]; if (!src) return null;
  const o = src.clone(true), bb = new T.Box3().setFromObject(src), s = height ? height / (bb.max.y - bb.min.y) : 1;
  const g = new T.Group(); o.scale.setScalar(s); o.position.y = -bb.min.y * s; g.add(o); return g;
}

return {lin, mat, CITIES, ORDER, SKINS, SKYINFO, sky, sunDir, landmark, building, styleBuilding, barrier, sign, car, bus, coin, power, gate, lamp, palm, tree, suitcase, road, sea, surface, skies, facades, loadModels, prop, deco, MODELS, canvasTex};
})();
