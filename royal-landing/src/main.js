/* NAOR ROYAL TOURS · ROYAL LANDING
   You are the captain. Fly the final approach into a city and put the jet down on the runway.
   A soft landing makes the whole cabin clap (an Israeli tradition), earns three stars and a passport stamp,
   and every arrival ends with the real deal to that city on WhatsApp. */
import * as T from 'three';
import * as PP from 'postprocessing';

const $ = id => document.getElementById(id);
const CFG = window.NRT_CONFIG || {};
const WA = CFG.whatsapp || '972536233816';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lin = h => new T.Color(h);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------------- Cities: the approach, the weather and the light ---------------- */
// wind: steady crosswind (m/s, + blows to the right), gust: strength of the bumps, birds: flocks on the approach
const CITIES = [
  {c:'TLV', water:1, he:'תל אביב', en:'Tel Aviv', sky:['#3b8fe0', '#ffd9b0'], sun:[14, '#ffc58a'], sea:'#2a7fb8', land:'#c9b98f', haze:'#f3d6b8', wind:0, gust:0, birds:0, clouds:.3, mood:'sunset'},
  {c:'LCA', water:1, he:'לרנקה', en:'Larnaca', sky:['#2b8fd6', '#e6f4ff'], sun:[34, '#fff1dc'], sea:'#1f8fc0', land:'#d6c79c', haze:'#e8f2f8', wind:1.5, gust:.4, birds:1, clouds:.25, mood:'day'},
  {c:'ATH', he:'אתונה', en:'Athens', sky:['#2f7fd8', '#dcefff'], sun:[30, '#fff0d6'], sea:'#2779b4', land:'#b9a77a', haze:'#e6eef6', wind:2.5, gust:.6, birds:1, clouds:.35, mood:'day'},
  {c:'RHO', water:1, he:'רודוס', en:'Rhodes', sky:['#1f8fd6', '#d8f2ff'], sun:[24, '#ffe6c4'], sea:'#1c95c4', land:'#c8b58a', haze:'#e2f2fa', wind:3.5, gust:.8, birds:2, clouds:.3, mood:'day'},
  {c:'FCO', he:'רומא', en:'Rome', sky:['#4b7cc8', '#ffc890'], sun:[12, '#ffb070'], sea:'#356f9e', land:'#9fa86a', haze:'#f4caa0', wind:3, gust:1, birds:2, clouds:.45, mood:'sunset'},
  {c:'PRG', he:'פראג', en:'Prague', sky:['#5a62a8', '#ffb490'], sun:[10, '#ffa070'], sea:'#3b5e7a', land:'#8c9a5e', haze:'#e8b4a0', wind:4, gust:1.2, birds:2, clouds:.6, mood:'sunset'},
  {c:'BUD', he:'בודפשט', en:'Budapest', sky:['#1b1f4a', '#e86a5a'], sun:[4, '#ff8a6a'], sea:'#22304e', land:'#3c4a38', haze:'#7a4a60', wind:3, gust:1.2, birds:1, clouds:.4, mood:'night'},
  {c:'BER', he:'ברלין', en:'Berlin', sky:['#3f82cc', '#e6eef6'], sun:[28, '#fff1dc'], sea:'#3a6a8a', land:'#8fa064', haze:'#dfe8f0', wind:5, gust:1.4, birds:3, clouds:.55, mood:'day'},
  {c:'LHR', he:'לונדון', en:'London', sky:['#5b84b8', '#e4e9ef'], sun:[22, '#fff0dc'], sea:'#4a6a86', land:'#7f9a5a', haze:'#d8dee6', wind:6, gust:1.8, birds:3, clouds:.8, mood:'day'},
  {c:'DXB', water:1, he:'דובאי', en:'Dubai', sky:['#3d7fc4', '#ffd29a'], sun:[14, '#ffcf96'], sea:'#2b86a8', land:'#e0c08a', haze:'#f2d2a4', wind:5, gust:1.6, birds:2, clouds:.15, mood:'sunset'},
  {c:'JFK', water:1, he:'ניו יורק', en:'New York', sky:['#14183e', '#d8607a'], sun:[3, '#ff8a7a'], sea:'#1a2a48', land:'#2c3a34', haze:'#6a4060', wind:6.5, gust:2, birds:3, clouds:.45, mood:'night'},
  {c:'BAK', water:1, he:'באקו', en:'Baku', sky:['#1d1240', '#f07a50'], sun:[4, '#ff9060'], sea:'#20284a', land:'#4a3e34', haze:'#704a54', wind:8, gust:2.4, birds:3, clouds:.35, mood:'night'}
];

/* ---------------- Save ---------------- */
const KEY = 'royal-landing-v1';
const save = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){} return Object.assign({stars:{}, best:{}, muted:false, tut:false, landings:0, butter:0}, d); })();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch(e){} };
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
const unlocked = i => i === 0 || (save.stars[CITIES[i - 1].c] || 0) > 0;

/* ---------------- Sound: engines, wind, wheels, a clapping cabin ---------------- */
const AU = (() => {
  let ctx = null, master, eng, engF, engG, wind, windG, noiseB;
  function start(){
    if (ctx) { ctx.resume && ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){ return; }
    master = ctx.createGain(); master.gain.value = save.muted ? 0 : .8; master.connect(ctx.destination);
    noiseB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine: a low hum and a filtered whoosh
    eng = ctx.createBufferSource(); eng.buffer = noiseB; eng.loop = true; engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 600; engG = ctx.createGain(); engG.gain.value = 0;
    eng.connect(engF); engF.connect(engG); engG.connect(master); eng.start();
    wind = ctx.createBufferSource(); wind.buffer = noiseB; wind.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = .6; windG = ctx.createGain(); windG.gain.value = 0;
    wind.connect(wf); wf.connect(windG); windG.connect(master); wind.start(.3);
  }
  function burst(t, dur, f, q, vol, type){ const s = ctx.createBufferSource(); s.buffer = noiseB; const fl = ctx.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + .05); }
  function tone(f, t, dur, vol, type, f2){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05); }
  const fx = {
    ring(n){ const t = ctx.currentTime, f = 660 * Math.pow(2, Math.min(n, 8) / 12); tone(f, t, .25, .18, 'triangle'); tone(f * 1.5, t + .06, .3, .1, 'sine'); },
    miss(){ tone(220, ctx.currentTime, .2, .1, 'sine', 160); },
    bird(){ const t = ctx.currentTime; for (let i = 0; i < 5; i++) tone(2200 + Math.random() * 1200, t + i * .05, .06, .05, 'square', 1500); burst(t, .25, 400, .8, .4); },
    touch(v){ const t = ctx.currentTime; burst(t, .12, 120, .7, .5 + v * .12, 'lowpass'); burst(t + .02, .5 + v * .1, 2600, 3, .12 + v * .03); },
    clap(n){ const t = ctx.currentTime; for (let i = 0; i < n; i++){ const k = t + .15 + Math.random() * 2.6 * (i / n + .2); burst(k, .05, 1400 + Math.random() * 900, 1.2, .25 + Math.random() * .2); }
      for (let i = 0; i < 6; i++) burst(t + .3 + i * .35, .5, 500, .4, .04); },
    stamp(){ const t = ctx.currentTime; burst(t, .15, 180, .6, .8, 'lowpass'); tone(90, t, .2, .3, 'sine', 50); },
    star(i){ const t = ctx.currentTime; tone([784, 988, 1175][i] || 784, t, .4, .2, 'triangle'); tone(([784, 988, 1175][i] || 784) * 2, t, .3, .06, 'sine'); },
    ding(){ const t = ctx.currentTime; tone(988, t, .5, .15, 'sine'); tone(784, t + .18, .7, .15, 'sine'); },
    goaround(){ const t = ctx.currentTime; tone(440, t, .25, .14, 'square'); tone(440, t + .35, .25, .14, 'square'); },
    click(){ tone(1200, ctx.currentTime, .05, .06, 'sine'); }
  };
  return {
    start, play(n, a){ if (!ctx || save.muted) return; try { fx[n](a); } catch(e){} },
    engine(k, w){ if (!ctx) return; const t = ctx.currentTime; engG.gain.setTargetAtTime(save.muted ? 0 : .12 * k, t, .3); engF.frequency.setTargetAtTime(300 + 500 * k, t, .3); windG.gain.setTargetAtTime(save.muted ? 0 : .05 * w, t, .2); },
    mute(m){ if (master) master.gain.value = m ? 0 : .8; }
  };
})();

/* ---------------- Renderer and the picture chain ---------------- */
const stage = $('rl-stage'), canvas = $('rl-canvas');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const R = new T.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance', stencil:false});
R.setPixelRatio(Math.min(DPR, 1.75)); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NoToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 900, 5200);
const cam = new T.PerspectiveCamera(55, 1, .5, 9000);
const composer = new PP.EffectComposer(R, {frameBufferType:T.HalfFloatType});
composer.addPass(new PP.RenderPass(scene, cam));
const bloom = new PP.BloomEffect({mipmapBlur:true, luminanceThreshold:.8, luminanceSmoothing:.25, intensity:.9, radius:.75});
const vig = new PP.VignetteEffect({offset:.3, darkness:.45});
const tone = new PP.ToneMappingEffect({mode:PP.ToneMappingMode.ACES_FILMIC});
const grade = new PP.HueSaturationEffect({saturation:.1});
composer.addPass(new PP.EffectPass(cam, bloom, grade, tone, vig));
composer.addPass(new PP.EffectPass(cam, new PP.SMAAEffect()));
function resize(){ const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); composer.setSize(w, h); cam.aspect = w / h; cam.fov = cam.aspect < .8 ? 62 : 50; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);

function canvasTex(w, h, draw, opts){ const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (opts && opts.repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; } return t; }
let seed = 1; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------------- Light ---------------- */
const sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left:-60, right:60, top:60, bottom:-60, near:1, far:600}); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);
const hemi = new T.HemisphereLight(0xbfdcff, 0x8a7a60, 1.1); scene.add(hemi);

/* ---------------- Sky: a painted dome (a picture of the city goes in front of it, when there is one) ---------------- */
const skyU = {top:{value:new T.Color()}, hor:{value:new T.Color()}, sunC:{value:new T.Color()}, sunD:{value:new T.Vector3(0, .2, -1)}};
const skyM = new T.ShaderMaterial({side:T.BackSide, depthWrite:false, fog:false, uniforms:skyU,
  vertexShader:'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader:`uniform vec3 top; uniform vec3 hor; uniform vec3 sunC; uniform vec3 sunD; varying vec3 vD;
    void main(){ float y = max(vD.y, 0.0); vec3 c = mix(hor, top, pow(y, 0.55)); float s = max(dot(normalize(vD), normalize(sunD)), 0.0);
      c += sunC * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.8 + pow(s, 900.0) * 6.0); c = mix(c, hor * 0.92, smoothstep(0.02, -0.08, vD.y)); gl_FragColor = vec4(c, 1.0); }`});
const sky = new T.Mesh(new T.SphereGeometry(8000, 32, 16), skyM); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);

/* the city on the horizon: the painting for each city (art/<code>.jpg). Its sky fills the sky, and the 3D sea or land
   meets it at the line where the painting's ground begins (H0, measured from the top). Colours of the sky, the haze and
   the fog are read from the painting itself, so the 3D world and the picture are one image. */
const H0 = {tlv:.43, ath:.47, fco:.58, menu:.54, dxb:.6, bud:.52, prg:.56, lhr:.56, ber:.57};
let art = null;
function sampleRow(img, y){ const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 64);
  const row = Math.min(63, Math.max(0, Math.round(y * 64))), d = g.getImageData(0, row, 16, 1).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < 64; i += 4){ r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  return new T.Color().setRGB(r / 16 / 255, gg / 16 / 255, b / 16 / 255, T.SRGBColorSpace); }
function loadArt(name, onReady){ const img = new Image(); img.onload = () => { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  onReady({tex:t, img, h0:H0[name] || .45, aspect:img.width / img.height}); }; img.onerror = () => {}; img.src = `art/${name}.jpg`; }
function useArt(a){ art = a; backdrop.material.map = a.tex; backdrop.material.needsUpdate = true;
  // the 3D world takes its colours from the painting
  const top = sampleRow(a.img, .03), hor = sampleRow(a.img, a.h0 - .04), haze = sampleRow(a.img, a.h0 - .005), ground = sampleRow(a.img, Math.min(.98, a.h0 + .1));
  skyU.top.value.copy(top); skyU.hor.value.copy(hor); scene.fog.color.copy(haze); seaU.fogC.value.copy(haze);
  if (!CITIES[city].water){ landM.color.copy(ground).multiplyScalar(.9); }
  clouds.forEach((s, k) => { if (k < 16) s.visible = false; }); }
const backdrop = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({transparent:true, fog:false, depthWrite:false}));
backdrop.renderOrder = -1; scene.add(backdrop);
function paintSkyline(city){
  seed = city.c.charCodeAt(0) * 31 + city.c.charCodeAt(2);
  return canvasTex(2048, 512, (g, w, h) => {
    const hz = lin(city.haze), night = city.mood === 'night';
    // two layers of hills, then the city, all fading into the haze
    const layer = (y0, amp, col, a) => { g.fillStyle = col; g.globalAlpha = a; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16){ g.lineTo(x, y0 - Math.sin(x * .004 + y0) * amp - Math.sin(x * .013) * amp * .4); } g.lineTo(w, h); g.fill(); g.globalAlpha = 1; };
    const mix = (a, b, k) => '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString();
    layer(h * .55, 40, mix(city.land, city.haze, .75), 1);
    layer(h * .7, 26, mix(city.land, city.haze, .55), 1);
    for (let i = 0; i < 140; i++){ const x = w * .18 + rr() * w * .64, bw = 10 + rr() * 34, bh = 20 + rr() * rr() * (city.c === 'JFK' || city.c === 'DXB' ? 260 : 110);
      g.fillStyle = mix(night ? '#202638' : '#f2ede4', city.haze, .35 + rr() * .3); g.fillRect(x, h * .8 - bh, bw, bh + h * .2);
      if (night){ g.fillStyle = 'rgba(255,214,140,.8)'; for (let k = 0; k < bh / 6; k++) if (rr() < .35) g.fillRect(x + 2 + rr() * (bw - 4), h * .8 - bh + k * 6, 2, 2); } }
    if (city.c === 'DXB'){ g.fillStyle = mix('#dfe6ee', city.haze, .25); g.beginPath(); g.moveTo(w * .5 - 20, h * .8); g.lineTo(w * .5 - 4, h * .8 - 420); g.lineTo(w * .5 + 4, h * .8 - 420); g.lineTo(w * .5 + 20, h * .8); g.fill(); }
    g.fillStyle = mix(city.land, city.haze, .3); g.fillRect(0, h * .8, w, h * .2);
  });
}

/* clouds: soft painted cumulus, some far, some the jet flies through */
function cloudTex(){ seed = 9; return canvasTex(512, 256, (g, w, h) => { for (let i = 0; i < 26; i++){ const x = w * .18 + rr() * w * .64, y = h * .5 + (rr() - .5) * h * .3, r = 40 + rr() * 70;
  const gr = g.createRadialGradient(x, y - r * .2, r * .1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.6, 'rgba(250,248,245,.75)'); gr.addColorStop(1, 'rgba(240,240,245,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const sh = g.createLinearGradient(0, h * .3, 0, h * .85); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(120,130,150,.35)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, w, h); }); }
const CT = cloudTex(); const clouds = [];
for (let i = 0; i < 26; i++){ const m = new T.SpriteMaterial({map:CT, transparent:true, depthWrite:false, fog:false, opacity:.9}); const s = new T.Sprite(m); scene.add(s); clouds.push(s); }

/* ---------------- Sea, land and the runway ---------------- */
const seaU = {uT:{value:0}, deep:{value:new T.Color()}, shal:{value:new T.Color()}, sunC:{value:new T.Color()}, sunD:{value:new T.Vector3()}, camP:{value:new T.Vector3()}, fogC:{value:new T.Color()}};
const sea = new T.Mesh(new T.PlaneGeometry(20000, 20000, 1, 1), new T.ShaderMaterial({uniforms:seaU, fog:false,
  vertexShader:'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader:`uniform float uT; uniform vec3 deep; uniform vec3 shal; uniform vec3 sunC; uniform vec3 sunD; uniform vec3 camP; uniform vec3 fogC; varying vec3 vW;
    float h(vec2 p){ return sin(p.x * .06 + uT * .9) * .5 + sin(p.y * .045 - uT * .7) * .5 + sin((p.x + p.y) * .11 + uT * 1.6) * .25 + sin((p.x - p.y) * .23 - uT * 2.1) * .12; }
    void main(){ vec2 p = vW.xz; float e = 1.5; vec3 n = normalize(vec3(h(p - vec2(e, 0.)) - h(p + vec2(e, 0.)), 6.0, h(p - vec2(0., e)) - h(p + vec2(0., e))));
      vec3 v = normalize(camP - vW); float fr = pow(1.0 - max(dot(n, v), 0.0), 4.0); vec3 c = mix(deep, shal, .35 + .3 * n.x);
      vec3 r = reflect(-v, n); float sp = pow(max(dot(r, normalize(sunD)), 0.0), 220.0); c = mix(c, fogC, fr * .6) + sunC * sp * 3.5;
      float d = length(camP - vW); c = mix(c, fogC, smoothstep(900.0, 5200.0, d)); gl_FragColor = vec4(c, 1.0); }`}));
sea.rotation.x = -Math.PI / 2; scene.add(sea);

const RW = {len:900, wid:45, td:-150};   // runway: threshold at z = 0, the aim point 150 m in
const landM = new T.MeshStandardMaterial({roughness:.95});
const land = new T.Mesh(new T.PlaneGeometry(1600, 2600), landM); land.rotation.x = -Math.PI / 2; land.position.set(0, .05, -900); land.receiveShadow = true; scene.add(land);
const rwTex = canvasTex(256, 4096, (g, w, h) => {
  g.fillStyle = '#3d3e42'; g.fillRect(0, 0, w, h); seed = 5; for (let i = 0; i < 26000; i++){ const v = 50 + rr() * 30; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(rr() * w, rr() * h, 1.4, 1.4); }
  // rubber from thousands of landings in the touchdown zone
  for (let i = 0; i < 400; i++){ g.fillStyle = 'rgba(15,15,15,.08)'; g.fillRect(w * .3 + rr() * w * .4, h - 700 - rr() * 700, 6 + rr() * 10, 30 + rr() * 80); }
  g.fillStyle = '#f2f2ee'; g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h);
  for (let y = 0; y < h - 360; y += 120) g.fillRect(w / 2 - 3, y, 6, 60);
  for (let i = 0; i < 8; i++){ g.fillRect(18 + i * 13 + (i > 3 ? 64 : 0), h - 150, 9, 130); }      // threshold "piano keys"
  g.save(); g.translate(w / 2, h - 250); g.font = '700 90px sans-serif'; g.textAlign = 'center'; g.fillText('27', 0, 0); g.restore();
  g.fillRect(40, h - 560, 34, 130); g.fillRect(w - 74, h - 560, 34, 130);       // the aiming point
  [700, 860, 1020].forEach(y => { g.fillRect(36, h - y - 60, 14, 60); g.fillRect(56, h - y - 60, 14, 60); g.fillRect(w - 50, h - y - 60, 14, 60); g.fillRect(w - 70, h - y - 60, 14, 60); });
});
const runway = new T.Mesh(new T.PlaneGeometry(RW.wid, RW.len), new T.MeshStandardMaterial({map:rwTex, roughness:.85}));
runway.rotation.x = -Math.PI / 2; runway.position.set(0, .12, -RW.len / 2); runway.receiveShadow = true; scene.add(runway);
const stripM = new T.MeshStandardMaterial({color:lin('#7a8a5a'), roughness:1});
const strip = new T.Mesh(new T.PlaneGeometry(RW.wid + 60, RW.len + 400), stripM); strip.rotation.x = -Math.PI / 2; strip.position.set(0, .08, -RW.len / 2 + 100); strip.receiveShadow = true; scene.add(strip);

/* lights: approach lights with the running "rabbit", edge lights, and the PAPI (two white, two red = right on the slope) */
const bulbTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
function lightRow(pts, color, size){ const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  const m = new T.PointsMaterial({map:bulbTex, color:lin(color), size, sizeAttenuation:true, transparent:true, depthWrite:false, blending:T.AdditiveBlending, fog:false}); const p = new T.Points(g, m); scene.add(p); return p; }
const approachPts = []; for (let i = 1; i <= 26; i++){ const z = i * 30; [-6, -3, 0, 3, 6].forEach(x => approachPts.push(x, .8, z)); }
const approach = lightRow(approachPts, '#fff4d8', 1.6);
const rabbitPts = []; for (let i = 1; i <= 26; i++) rabbitPts.push(0, 1.2, i * 30); const rabbit = lightRow(rabbitPts, '#ffffff', 4);
const edgePts = []; for (let z = 0; z >= -RW.len; z -= 30){ edgePts.push(-RW.wid / 2 - 1, .5, z, RW.wid / 2 + 1, .5, z); } const edge = lightRow(edgePts, '#fff1c8', 1.3);
const thrPts = []; for (let x = -RW.wid / 2; x <= RW.wid / 2; x += 3){ thrPts.push(x, .5, 1); } const thr = lightRow(thrPts, '#5dff8a', 1.4);
const papiG = new T.Group(); scene.add(papiG); const papi = [];
for (let i = 0; i < 4; i++){ const m = new T.SpriteMaterial({map:bulbTex, color:0xffffff, blending:T.AdditiveBlending, depthWrite:false, fog:false, transparent:true}); const s = new T.Sprite(m); s.position.set(-RW.wid / 2 - 14 - i * 7, 1.2, RW.td); s.scale.setScalar(7); papiG.add(s); papi.push(s); }

/* the airport: a terminal, a tower and parked jets, low and simple, so the runway reads first */
const airport = new T.Group(); scene.add(airport);
{ const wall = new T.MeshStandardMaterial({color:lin('#e9e4da'), roughness:.7}), glass = new T.MeshStandardMaterial({color:lin('#4a6c88'), roughness:.15, metalness:.6, emissive:lin('#ffcf8a'), emissiveIntensity:0});
  const term = new T.Mesh(new T.BoxGeometry(60, 16, 300), wall); term.position.set(150, 8, -460); term.castShadow = term.receiveShadow = true; airport.add(term);
  const tg = new T.Mesh(new T.BoxGeometry(61, 8, 290), glass); tg.position.set(150, 9, -460); airport.add(tg); airport.userData.glass = glass;
  const tower = new T.Mesh(new T.CylinderGeometry(4, 5, 46, 16), wall); tower.position.set(115, 23, -250); tower.castShadow = true; airport.add(tower);
  const cab = new T.Mesh(new T.CylinderGeometry(8, 6, 7, 16), glass); cab.position.set(115, 49, -250); airport.add(cab);
  const apron = new T.Mesh(new T.PlaneGeometry(110, 340), new T.MeshStandardMaterial({color:lin('#8e8d88'), roughness:.9})); apron.rotation.x = -Math.PI / 2; apron.position.set(95, .1, -460); apron.receiveShadow = true; airport.add(apron); }

/* ---------------- The jet ---------------- */
const tailTex = canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1a1410'); gr.addColorStop(1, '#3a2a1c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8c690'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h * .46, 120, 0, 7); g.stroke();
  g.fillStyle = '#e8c690'; g.textAlign = 'center'; g.font = '700 150px "Bodoni Moda", Georgia, serif'; g.fillText('NR', w / 2, h * .46 + 52);
  g.font = '600 34px "IBM Plex Mono", monospace'; g.fillText('ROYAL', w / 2, h * .86); });
const bodyTex = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a36a'; g.fillRect(0, h * .7, w, 10); g.fillStyle = '#1a1410'; g.fillRect(0, h * .78, w, 6);
  g.fillStyle = '#20262e'; for (let x = 90; x < w - 140; x += 22) { g.beginPath(); g.roundRect(x, h * .42, 11, 16, 5); g.fill(); }
  g.fillStyle = '#1a1410'; g.font = '700 30px "Bodoni Moda", Georgia, serif'; g.fillText('NAOR ROYAL TOURS', w * .38, h * .3); });
function buildJet(){
  const jet = new T.Group(), body = new T.Group(); jet.add(body);
  const white = new T.MeshPhysicalMaterial({color:0xffffff, roughness:.28, metalness:.05, clearcoat:1, clearcoatRoughness:.15});
  const skin = new T.MeshPhysicalMaterial({map:bodyTex, roughness:.28, clearcoat:1, clearcoatRoughness:.15});
  const gold = new T.MeshStandardMaterial({color:lin('#d9b47a'), roughness:.3, metalness:.9}), dark = new T.MeshStandardMaterial({color:lin('#22262c'), roughness:.5, metalness:.6});
  const fus = new T.Mesh(new T.CapsuleGeometry(1.9, 26, 10, 28), skin); fus.rotation.x = Math.PI / 2; fus.rotation.y = Math.PI / 2; body.add(fus);
  const nose = new T.Mesh(new T.SphereGeometry(1.9, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), white); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 1.7, 1); nose.position.z = -14.8; body.add(nose);
  const cock = new T.Mesh(new T.SphereGeometry(1.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), dark); cock.position.set(0, .9, -15.2); cock.rotation.x = -1.1; cock.scale.set(1.2, 1, .7); body.add(cock);
  const wingShape = new T.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(17, 5.2); wingShape.lineTo(17, 7.4); wingShape.lineTo(0, 8.4); wingShape.lineTo(0, 0);
  const wingG = new T.ExtrudeGeometry(wingShape, {depth:.45, bevelEnabled:true, bevelThickness:.12, bevelSize:.12, bevelSegments:2});
  [-1, 1].forEach(s => { const w = new T.Mesh(wingG, white); w.rotation.x = Math.PI / 2; w.scale.x = s; w.position.set(s * 1.2, -.7, -3.6); w.rotation.z = 0; w.rotateOnAxis(new T.Vector3(0, 0, 1), 0); body.add(w); w.rotation.y = s * -.06;
    const tip = new T.Mesh(new T.BoxGeometry(.25, 2.4, 1.8), gold); tip.position.set(s * 18.1, .4, 3.4); tip.rotation.x = -.3; body.add(tip);
    const eng = new T.Mesh(new T.CylinderGeometry(1.05, .9, 4.2, 24), white); eng.rotation.x = Math.PI / 2; eng.position.set(s * 6.2, -1.7, -3.2); body.add(eng);
    const ring = new T.Mesh(new T.TorusGeometry(1.02, .12, 8, 24), gold); ring.position.set(s * 6.2, -1.7, -5.3); body.add(ring);
    const fan = new T.Mesh(new T.CircleGeometry(.92, 24), dark); fan.position.set(s * 6.2, -1.7, -5.25); fan.rotation.y = Math.PI; body.add(fan);
    const hs = new T.Mesh(new T.BoxGeometry(6.2, .3, 2.6), white); hs.position.set(s * 3.6, .8, 13.2); hs.rotation.y = s * -.35; body.add(hs); });
  const finShape = new T.Shape(); finShape.moveTo(0, 0); finShape.lineTo(5.5, 0); finShape.lineTo(7.5, 7.2); finShape.lineTo(5.2, 7.2); finShape.lineTo(0, 0);
  const finG = new T.ExtrudeGeometry(finShape, {depth:.4, bevelEnabled:true, bevelThickness:.1, bevelSize:.1, bevelSegments:2}); finG.translate(0, 0, -.2);
  // the tail UVs: map the brand on both sides
  const uv = finG.attributes.uv, pos = finG.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 7.5, pos.getY(i) / 7.2);
  const fin = new T.Mesh(finG, new T.MeshPhysicalMaterial({map:tailTex, roughness:.3, clearcoat:1})); fin.rotation.y = -Math.PI / 2; fin.position.set(0, 1.2, 9.6); body.add(fin);
  // landing gear (comes down on the approach)
  const gear = new T.Group(); body.add(gear);
  [[0, -11], [-3, 0], [3, 0]].forEach(([x, z]) => { const leg = new T.Mesh(new T.CylinderGeometry(.14, .14, 2.2, 8), dark); leg.position.set(x, -2.6, z); gear.add(leg);
    const wh = new T.Mesh(new T.CylinderGeometry(.6, .6, .5, 16), dark); wh.rotation.z = Math.PI / 2; wh.position.set(x, -3.6, z); gear.add(wh); });
  // landing lights and the nav lights
  const lights = [];
  [[-4, -1.2, -4.8, '#ffffff', 10], [4, -1.2, -4.8, '#ffffff', 10], [-18.2, .2, 3.6, '#ff3b3b', 3], [18.2, .2, 3.6, '#3bff6a', 3], [0, 3.2, 12.8, '#ffffff', 2.4]].forEach(([x, y, z, c, s]) => {
    const sp = new T.Sprite(new T.SpriteMaterial({map:bulbTex, color:lin(c), blending:T.AdditiveBlending, depthWrite:false, transparent:true, fog:false})); sp.position.set(x, y, z); sp.scale.setScalar(s); body.add(sp); lights.push(sp); });
  jet.traverse(o => { if (o.isMesh){ o.castShadow = true; } });
  jet.userData = {body, gear, lights};
  return jet;
}
const jet = buildJet(); scene.add(jet);
const groundShadow = new T.Mesh(new T.PlaneGeometry(40, 34), new T.MeshBasicMaterial({map:canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }), transparent:true, depthWrite:false}));
groundShadow.rotation.x = -Math.PI / 2; scene.add(groundShadow);

/* rings on the glide slope: fly through them to stay on the perfect line */
const ringM = new T.MeshBasicMaterial({color:lin('#ffd27a'), transparent:true, opacity:.9, blending:T.AdditiveBlending, depthWrite:false, fog:false});
const ringGeo = new T.TorusGeometry(9, .45, 8, 48); const rings = [];
for (let i = 0; i < 12; i++){ const m = new T.Mesh(ringGeo, ringM.clone()); m.visible = false; scene.add(m); rings.push(m); }
/* birds: a small flock in the way (hitting one shakes the jet, it never ends the flight) */
const birdTex = canvasTex(64, 32, (g) => { g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 10); g.quadraticCurveTo(18, 2, 32, 16); g.quadraticCurveTo(46, 2, 60, 10); g.stroke(); });
const birds = []; for (let i = 0; i < 30; i++){ const s = new T.Sprite(new T.SpriteMaterial({map:birdTex, transparent:true, depthWrite:false})); s.scale.set(3, 1.5, 1); s.visible = false; scene.add(s); birds.push(s); }
/* speed lines and spray: wind you can see */
const sparkTex = bulbTex;
const puffs = []; for (let i = 0; i < 40; i++){ const s = new T.Sprite(new T.SpriteMaterial({map:sparkTex, color:0xdddddd, transparent:true, depthWrite:false, opacity:0})); s.visible = false; scene.add(s); puffs.push({s, t:9, life:1, v:new T.Vector3()}); } let puffK = 0;
function puff(x, y, z, n, col, big){ for (let i = 0; i < n; i++){ const p = puffs[puffK++ % puffs.length]; p.t = 0; p.life = .8 + Math.random() * .8; p.s.visible = true; p.s.material.color.set(col || 0xdddddd);
  p.s.position.set(x + (Math.random() - .5) * 4, y, z + (Math.random() - .5) * 3); p.v = new T.Vector3((Math.random() - .5) * 4, 1 + Math.random() * 2, 6 + Math.random() * 6); p.size = big ? 6 : 3; } }

/* ---------------- Flight state ---------------- */
const GS = 3.2 * Math.PI / 180;               // the glide slope
const START = 1900;                           // metres before the aim point
let city = 0, state = 'boot', clock = 0;
const P = {x:0, y:0, z:0, vx:0, vy:0, v:70, roll:0, pitch:0, gear:0, flare:0};
let stick = {x:0, y:0, on:false}, wind = {x:0, t:0, gx:0}, ringIdx = 0, ringHits = 0, ringMiss = 0, birdHits = 0, touch = null, landT = 0, hintT = 0, perfect = 0;
const ideal = z => Math.max(0, (z - RW.td) * Math.tan(GS));

function applyCity(i){
  city = i; const c = CITIES[i];
  const top = lin(c.sky[0]), hor = lin(c.sky[1]); skyU.top.value.copy(top); skyU.hor.value.copy(hor);
  const el = c.sun[0] * Math.PI / 180, sd = new T.Vector3(-.5, Math.sin(el), -Math.cos(el)).normalize(); skyU.sunD.value.copy(sd); skyU.sunC.value.copy(lin(c.sun[1]));
  // the sun shines from ahead (into the lens on the approach), and lights the jet from the side, like a film backlight
  sun.position.copy(sd).multiplyScalar(300); sun.color.copy(lin(c.sun[1])); sun.intensity = c.mood === 'night' ? .7 : c.mood === 'sunset' ? 2.6 : 3.2;
  hemi.color.copy(top).lerp(new T.Color(1, 1, 1), .5); hemi.groundColor.copy(lin(c.land)); hemi.intensity = c.mood === 'night' ? .55 : 1.1;
  scene.fog.color.copy(lin(c.haze)); scene.fog.near = c.mood === 'night' ? 500 : 900;
  seaU.deep.value.copy(lin(c.sea)).multiplyScalar(.7); seaU.shal.value.copy(lin(c.sea)); seaU.sunC.value.copy(lin(c.sun[1])); seaU.sunD.value.copy(sd); seaU.fogC.value.copy(lin(c.haze));
  landM.color.copy(lin(c.land)); stripM.color.copy(lin(c.land)).lerp(lin('#6f8a4a'), .5);
  const night = c.mood === 'night'; [approach, edge, thr].forEach(p => { p.material.opacity = night ? 1 : .75; p.material.size = (p === approach ? 1.6 : 1.3) * (night ? 1.5 : 1); });
  airport.userData.glass.emissiveIntensity = night ? 1.2 : 0;
  // the backdrop: the AI painting for this city if there is one, else the painted skyline
  const set = t => { backdrop.material.map = t; backdrop.material.needsUpdate = true; const a = t.image ? t.image.width / t.image.height : 4; const H = 2600; backdrop.scale.set(H * a, H, 1); };
  art = null; set(paintSkyline(c));
  // sea cities fly in over water; the others over land that stretches to the painting
  sea.visible = !!c.water; land.scale.set(c.water ? 1 : 14, c.water ? 1 : 8, 1); land.position.z = c.water ? -900 : -2000;
  backdrop.position.set(0, 300, -6200);
  if (state !== 'menu') loadArt(c.c.toLowerCase(), a => { if (city === i && state !== 'menu') useArt(a); });
  // clouds: some far for depth, some on the approach to fly through
  seed = i * 13 + 7; clouds.forEach((s, k) => { const far = k < 16; s.visible = rr() < c.clouds + (far ? .35 : 0);
    if (far){ const a = (rr() - .5) * 2.4; s.position.set(Math.sin(a) * 3800, 380 + rr() * 900, -Math.cos(a) * 3800 - 1200); s.scale.set(1400 + rr() * 900, 700 + rr() * 400, 1); }
    else { const sd = rr() < .5 ? -1 : 1; s.position.set(sd * (70 + rr() * 140), 40 + rr() * 110, 300 + rr() * 1500); s.scale.set(120 + rr() * 80, 60 + rr() * 30, 1); }
    s.material.color.copy(night ? lin('#6a5a7a') : c.mood === 'sunset' ? lin('#ffe0c8') : lin('#ffffff')); });
  $('rl-city').textContent = c.he;
}

function resetFlight(){
  const c = CITIES[city];
  Object.assign(P, {x:(Math.random() - .5) * 40, y:ideal(START) + (Math.random() - .5) * 20, z:START, vx:0, vy:0, v:72, roll:0, pitch:0, gear:0, flare:0});
  wind = {x:c.wind, t:0, gx:0}; ringIdx = 0; ringHits = 0; ringMiss = 0; birdHits = 0; touch = null; landT = 0; perfect = 0;
  // rings every 140 m down the slope, a little offset on later cities so the line has to be held
  seed = city * 97 + 3;
  rings.forEach((r, k) => { const z = START - 160 - k * 140; r.visible = z > 60; r.userData = {z, x:(rr() - .5) * (city ? 10 : 0), hit:false, miss:false};
    r.position.set(r.userData.x, ideal(z), z); r.material.opacity = .9; r.scale.setScalar(1); });
  birds.forEach(b => { b.visible = false; });
  const flocks = c.birds; let k = 0;
  for (let f = 0; f < flocks; f++){ const z = 500 + rr() * 900, x = (rr() - .5) * 30, y = ideal(z) + (rr() - .5) * 10;
    for (let j = 0; j < 8 && k < birds.length; j++, k++){ const b = birds[k]; b.visible = true; b.userData = {x:x + (rr() - .5) * 18, y:y + (rr() - .5) * 8, z:z + (rr() - .5) * 20, ph:rr() * 6, hit:false}; } }
  jet.userData.gear.scale.setScalar(.01);
}

/* ---------------- Controls: drag anywhere, the jet follows the finger ---------------- */
let sx = 0, sy = 0, pid = null;
stage.addEventListener('pointerdown', e => { if (state !== 'fly') return; pid = e.pointerId; sx = e.clientX; sy = e.clientY; stick.on = true; });
stage.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; const s = Math.min(stage.clientWidth, stage.clientHeight) * .28;
  stick.x = clamp((e.clientX - sx) / s, -1, 1); stick.y = clamp(-(e.clientY - sy) / s, -1, 1); });
['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, e => { if (e.pointerId !== pid) return; pid = null; stick.on = false; stick.x = stick.y = 0; }));
const keys = {}; addEventListener('keydown', e => { keys[e.key] = 1; if (e.key === 'Enter' && state === 'menu') startFlight(); });
addEventListener('keyup', e => { keys[e.key] = 0; });

/* ---------------- The flight ---------------- */
function step(dt){
  clock += dt;
  const c = CITIES[city];
  if (state === 'fly'){
    // input: finger or arrows
    let ix = stick.x, iy = stick.y; if (keys.ArrowLeft) ix = -1; if (keys.ArrowRight) ix = 1; if (keys.ArrowUp) iy = 1; if (keys.ArrowDown) iy = -1;
    // gusts: slow wander plus short bumps, more on the windy cities
    wind.t += dt; wind.gx = Math.sin(wind.t * .7) * c.gust * 1.6 + Math.sin(wind.t * 2.3 + 1) * c.gust * .7;
    const bump = (Math.sin(wind.t * 5.1) + Math.sin(wind.t * 7.7)) * c.gust * .35;
    const tvx = ix * 16 + (c.wind + wind.gx) * .9, base = -P.v * Math.tan(GS);
    P.vx = lerp(P.vx, tvx, 1 - Math.exp(-dt * 2.2));
    // nose up slows the sink (the flare), nose down steepens it
    const tvy = base + iy * (iy > 0 ? 6.2 : 7) + bump;
    P.vy = lerp(P.vy, tvy, 1 - Math.exp(-dt * 2.6));
    P.v = lerp(P.v, 64, dt * .05);
    P.x += P.vx * dt; P.y += P.vy * dt; P.z -= P.v * dt;
    P.y = Math.min(P.y, ideal(P.z) + 70);
    // attitude: bank into the turn, pitch with the climb
    P.roll = lerp(P.roll, -ix * .45 - wind.gx * .02, 1 - Math.exp(-dt * 3));
    P.pitch = lerp(P.pitch, .035 + P.vy * .02 + (P.y < 20 ? iy * .1 : 0), 1 - Math.exp(-dt * 3));
    P.gear = clamp(P.gear + (P.y < 90 ? dt * .6 : 0), 0, 1);
    // rings
    for (const r of rings){ const u = r.userData; if (!r.visible || u.hit || u.miss) continue;
      if (P.z <= u.z){ const d = Math.hypot(P.x - u.x, P.y - ideal(u.z)); if (d < 9.5){ u.hit = true; ringHits++; AU.play('ring', ringHits); pop(ringHits > 2 ? `בקו המושלם ×${ringHits}` : 'בקו!'); buzz(10); } else { u.miss = true; ringMiss++; AU.play('miss'); } } }
    // birds
    for (const b of birds){ if (!b.visible || b.userData.hit) continue; const u = b.userData; if (Math.abs(P.z - u.z) < 6 && Math.abs(P.x - u.x) < 12 && Math.abs(P.y - u.y) < 4){ u.hit = true; birdHits++; AU.play('bird'); P.vy -= 3; P.vx += (Math.random() - .5) * 8; pop('ציפורים!'); buzz([20, 30, 20]); } }
    hints();
    // touchdown
    if (P.y <= 0.0 && P.z < 40){ touchdown(); }
    else if (P.y <= 0 && P.z >= 40){ fail('נחתת לפני המסלול'); }
    if (P.z < RW.td - 520 && P.y > 0) fail('עברת את המסלול');
    AU.engine(.7 - clamp(-iy, 0, 1) * .2, clamp(Math.abs(c.wind + wind.gx) / 8, 0, 1));
  } else if (state === 'roll'){
    // rolling out: braking, spoilers up, the cabin claps
    landT += dt; P.v = Math.max(0, P.v - dt * 14); P.z -= P.v * dt; P.vx *= Math.exp(-dt * 3); P.x += P.vx * dt; P.x *= Math.exp(-dt * .8);
    P.y = 0; P.pitch = lerp(P.pitch, landT < .5 ? .07 : 0, dt * 3); P.roll = lerp(P.roll, 0, dt * 4);
    if (P.v > 30 && Math.random() < .3) puff(P.x, .5, P.z + 8, 1, 0xcfcfcf);
    AU.engine(clamp(P.v / 70, 0, 1) * .5, 0);
  } else if (state === 'menu'){
    // the menu: the jet cruises above the clouds in a slow loop
    P.z = 1400 + Math.sin(clock * .05) * 200; P.y = 160 + Math.sin(clock * .3) * 3; P.x = Math.sin(clock * .2) * 20; P.roll = Math.sin(clock * .2) * .12; P.pitch = .02; P.gear = 0;
  }
  // birds flap and drift
  for (const b of birds){ if (!b.visible) continue; const u = b.userData; u.x += Math.sin(clock + u.ph) * dt * 2; b.position.set(u.x, u.y + Math.sin(clock * 3 + u.ph) * .4, u.z); b.material.rotation = Math.sin(clock * 9 + u.ph) * .15; b.scale.y = 1.5 * (.6 + Math.abs(Math.sin(clock * 9 + u.ph)) * .6); }
}

/* the coaching: short, only when it helps */
function hints(){
  const off = P.y - ideal(P.z), h = $('rl-hint');
  let t = '';
  if (P.z < 60 && P.y < 14 && P.y > 2 && P.vy < -2.2) t = 'משכו למעלה בעדינות';
  else if (Math.abs(P.x) > 22 && P.z < 600) t = P.x > 0 ? 'שמאלה למרכז המסלול' : 'ימינה למרכז המסלול';
  else if (off > 25) t = 'גבוה מדי: הנמיכו';
  else if (off < -15 && P.y > 10) t = 'נמוך מדי: הגביהו';
  if (h.textContent !== t){ h.textContent = t; h.classList.toggle('on', !!t); }
}

/* ---------------- The landing and the score ---------------- */
function touchdown(){
  const sink = -P.vy, cl = Math.abs(P.x), zone = P.z;
  if (cl > RW.wid / 2 + 2) return fail('נחתת מחוץ למסלול');
  state = 'roll'; touch = {sink, cl, zone}; P.y = 0; landT = 0; stick.on = false;
  const hard = sink > 3.2;
  AU.play('touch', sink); buzz(hard ? [40, 30, 60] : sink < 1.2 ? 15 : 30);
  puff(P.x - 3, .5, P.z, 4, 0xeeeeee, true); puff(P.x + 3, .5, P.z, 4, 0xeeeeee, true);
  // the stars: softness, the centre line, the aim point, and the rings on the way down
  const inZone = zone < 20 && zone > RW.td - 220;
  let s = 1; if (sink < 2.4 && cl < 8) s = 2; if (sink < 1.25 && cl < 5 && inZone) s = 3;
  const score = Math.round(Math.max(0, 1000 - sink * 220) + Math.max(0, 400 - cl * 40) + (inZone ? 300 : 0) + ringHits * 60 - birdHits * 100);
  touch.stars = s; touch.score = score;
  const title = sink < 1.25 ? 'נחיתת חמאה!' : sink < 2.4 ? 'נחיתה חלקה' : sink < 3.2 ? 'נחיתה סבירה' : 'אאוץ׳… נחיתה קשה';
  pop(title, true);
  if (s >= 2) setTimeout(() => { AU.play('clap', s === 3 ? 90 : 40); applause(s); }, 600);
  if (sink < 1.25){ save.butter++; }
  save.landings++; const code = CITIES[city].c; const first = !save.stars[code];
  save.stars[code] = Math.max(save.stars[code] || 0, s); save.best[code] = Math.max(save.best[code] || 0, score); persist();
  setTimeout(() => arrival(first), reduce ? 800 : 3600);
}
function fail(why){
  if (state !== 'fly') return; state = 'goaround'; AU.play('goaround'); buzz([30, 40, 30]);
  $('rl-ga-why').textContent = why; show('rl-ga');
}

/* the cabin claps: little hands across the bottom of the screen */
function applause(s){ const a = $('rl-clap'); if (!a || reduce) return; a.innerHTML = ''; const n = s === 3 ? 18 : 9;
  for (let i = 0; i < n; i++){ const e = document.createElement('span'); e.textContent = '👏'; e.style.left = (4 + Math.random() * 92) + '%'; e.style.animationDelay = (Math.random() * 1.4) + 's'; e.style.fontSize = (18 + Math.random() * 16) + 'px'; a.appendChild(e); }
  a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); }

/* ---------------- Camera: a film camera, never a shaky one ---------------- */
const camPos = new T.Vector3(0, 160, 1500), camLook = new T.Vector3();
function render(dt){
  const u = jet.userData, c = CITIES[city];
  jet.position.set(P.x, P.y + 3.8, P.z); jet.rotation.set(P.pitch, 0, P.roll, 'YXZ');
  u.gear.scale.setScalar(Math.max(.01, P.gear)); u.gear.visible = P.gear > .02;
  const night = c.mood === 'night', ll = state === 'fly' || state === 'roll' ? (P.gear > .5 ? 1 : .3) : .2;
  u.lights[0].scale.setScalar(ll * (night ? 16 : 9)); u.lights[1].scale.setScalar(ll * (night ? 16 : 9));
  u.lights[4].material.opacity = Math.sin(clock * 6) > .7 ? 1 : 0;
  groundShadow.position.set(P.x + 4, .15, P.z + 2); groundShadow.material.opacity = clamp(1 - P.y / 60, 0, 1);
  // where the camera wants to be
  let want, look;
  if (state === 'menu'){ want = new T.Vector3(P.x + 30, P.y + 2, P.z - 34); look = new T.Vector3(P.x - 2, P.y + 4, P.z + 4); }
  else if (state === 'roll' || state === 'arrive'){ const k = smooth(0, 3, landT); const a = lerp(0, 1.25, k);
    want = new T.Vector3(P.x + Math.sin(a) * 46, 8 + 6 * (1 - k), P.z + Math.cos(a) * 46); look = new T.Vector3(P.x, 3, P.z - 4); }
  else { const lo = smooth(30, 4, P.y); want = new T.Vector3(P.x * .85 - P.vx * .3 - 14 * (1 - lo * .6), P.y + 13 - lo * 5, P.z + 40 - lo * 6); look = new T.Vector3(P.x * .9, P.y + 4 - Math.min(P.y * .08, 8), P.z - 160); }
  const k = 1 - Math.exp(-dt * (state === 'fly' ? 3.2 : 1.6));
  camPos.lerp(want, k); camLook.lerp(look, k); cam.position.copy(camPos); cam.lookAt(camLook);
  cam.up.set(Math.sin(-P.roll * .12), 1, 0).normalize();
  // the world follows the camera
  sky.position.copy(cam.position); seaU.camP.value.copy(cam.position); seaU.uT.value = clock;
  if (art){ // the painting stands far ahead of the camera, its ground line on the horizon
    const f = new T.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const D = 6000, H = 2 * D * Math.tan(cam.fov * Math.PI / 360) * 1.12;
    backdrop.scale.set(H * art.aspect, H, 1); backdrop.position.copy(cam.position).addScaledVector(f, D); backdrop.position.y = cam.position.y - (.5 - art.h0) * H;
    backdrop.lookAt(cam.position.x, backdrop.position.y, cam.position.z); }
  else { backdrop.position.x = cam.position.x * .9; backdrop.lookAt(cam.position.x, backdrop.position.y, cam.position.z); }
  sun.target.position.set(P.x, 0, P.z - 10); sun.position.copy(skyU.sunD.value).multiplyScalar(300).add(sun.target.position);
  // runway lights: the rabbit runs toward the threshold twice a second, PAPI shows the slope
  const rb = rabbit.geometry.attributes.position; const k2 = Math.floor((clock * 2 % 1) * 26);
  for (let i = 0; i < 26; i++) rb.setY(i, i === 25 - k2 ? 1.2 : -50); rb.needsUpdate = true;
  const dev = state === 'fly' ? (P.y - ideal(P.z)) / Math.max(10, (P.z - RW.td) * .03) : 0;
  papi.forEach((p, i) => { const white = dev > (i - 1.5) * .9; p.material.color.set(white ? 0xffffff : 0xff2a2a); p.scale.setScalar(night ? 9 : 7); });
  // rings face the jet and pulse
  rings.forEach(r => { if (!r.visible) return; const u2 = r.userData; if (u2.hit){ r.scale.multiplyScalar(1 + dt * 3); r.material.opacity *= Math.exp(-dt * 5); if (r.material.opacity < .02) r.visible = false; }
    else if (u2.miss){ r.material.opacity *= Math.exp(-dt * 3); } else r.material.opacity = .65 + Math.sin(clock * 4 + u2.z) * .25; });
  // puffs
  for (const p of puffs){ if (p.t > p.life){ p.s.visible = false; continue; } p.t += dt; const q = p.t / p.life; p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = (1 - q) * .5; p.s.scale.setScalar(p.size * (1 + q * 3)); }
  // HUD
  if (state === 'fly'){ $('rl-alt').textContent = Math.max(0, Math.round(P.y * 3.28)); $('rl-dist').style.setProperty('--k', clamp(1 - (P.z - RW.td) / (START - RW.td), 0, 1));
    const vs = Math.round(-P.vy * 196.85 / 10) * 10; const v = $('rl-vs'); v.textContent = vs; v.dataset.lvl = P.y > 30 ? '' : -P.vy < 1.25 ? 'ok' : -P.vy < 2.4 ? 'mid' : 'hi';
    const gsd = clamp((P.y - ideal(P.z)) / 30, -1, 1); $('rl-gs').style.setProperty('--d', gsd); }
}

/* ---------------- Screens ---------------- */
const screens = ['rl-menu', 'rl-map', 'rl-card', 'rl-ga'];
function show(id){ screens.forEach(s => { $(s).hidden = s !== id; }); $('rl-hud').hidden = !(state === 'fly'); }
function pop(t, big){ const p = $('rl-pop'); p.textContent = t; p.classList.toggle('big', !!big); p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); }
function buzz(p){ if (navigator.vibrate && !reduce) try { navigator.vibrate(p); } catch(e){} }

function startFlight(i){
  AU.start(); menuWorld(false); state = 'fly'; if (i != null || art === menuArt) applyCity(i != null ? i : city); resetFlight(); state = 'fly'; show(null);
  camPos.set(P.x - 30, P.y + 30, P.z + 120); camLook.set(P.x, P.y, P.z - 60);
  pop(`גישה ל${CITIES[city].he}`, true);
  if (!save.tut){ setTimeout(() => { if (state === 'fly') hintOnce('גררו את האצבע: המטוס הולך אחריה'); }, 1200); setTimeout(() => { if (state === 'fly') hintOnce('עברו דרך הטבעות'); }, 6000); save.tut = true; persist(); }
}
let menuArt = null;
function menuWorld(on){ [sea, land, strip, runway, airport, approach, rabbit, edge, thr, papiG, groundShadow].forEach(o => { o.visible = !on && (o !== sea || !!CITIES[city].water); });
  clouds.forEach(c => { if (on) c.visible = false; });
  if (on){ const go = a => { menuArt = a; if (state === 'menu') useArt(a); }; menuArt ? go(menuArt) : loadArt('menu', go); } }
function hintOnce(t){ const h = $('rl-hint'); h.textContent = t; h.classList.add('on'); setTimeout(() => { if (h.textContent === t){ h.classList.remove('on'); h.textContent = ''; } }, 3200); }

function arrival(first){
  state = 'arrive'; const c = CITIES[city], t = touch;
  $('rl-c-city').textContent = c.he; $('rl-c-en').textContent = c.en.toUpperCase(); $('rl-c-code').textContent = c.c;
  $('rl-c-title').textContent = t.sink < 1.25 ? 'נחיתת חמאה! כל המטוס מחא כפיים' : t.sink < 2.4 ? 'נחיתה חלקה, הנוסעים מרוצים' : t.sink < 3.2 ? 'נחתנו. היה קצת קפיצי' : 'נחתנו… מישהו שפך את הקפה';
  $('rl-c-vs').textContent = Math.round(t.sink * 196.85 / 10) * 10; $('rl-c-cl').textContent = t.cl.toFixed(1); $('rl-c-score').textContent = t.score;
  const stars = document.querySelectorAll('#rl-c-stars i'); stars.forEach((s, i) => { s.classList.remove('on'); if (i < t.stars) setTimeout(() => { s.classList.add('on'); AU.play('star', i); buzz(20); }, 500 + i * 280); });
  $('rl-c-stamp').hidden = !first; if (first) setTimeout(() => AU.play('stamp'), 1400);
  const next = CITIES[city + 1];
  $('rl-c-next').hidden = !next; if (next) $('rl-c-next').textContent = `ממשיכים ל${next.he} ✈`;
  $('rl-c-deal').href = `https://wa.me/${WA}?text=${encodeURIComponent(`היי נאור, נחתתי ב${c.he} במשחק ROYAL LANDING ✈ רוצה לשמוע על דיל אמיתי ל${c.he}`)}`;
  $('rl-c-dealc').textContent = c.he;
  $('rl-c-share').href = `https://wa.me/?text=${encodeURIComponent(`נחתתי ב${c.he} עם ${t.stars}⭐ ו-${t.score} נקודות ב-ROYAL LANDING. נראה אותך נוחת יותר רך:\n${location.origin}${location.pathname}`)}`;
  show('rl-card');
}
function mapScreen(){
  const list = $('rl-list'); list.innerHTML = '';
  CITIES.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dest'; b.disabled = !unlocked(i); const s = save.stars[c.c] || 0;
    b.innerHTML = `<b>${c.c}</b><span>${c.he}</span><em>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</em>${c.wind >= 5 ? '<small>רוח חזקה</small>' : c.mood === 'night' ? '<small>נחיתת לילה</small>' : ''}`;
    b.addEventListener('click', () => { AU.play('click'); startFlight(i); }); list.appendChild(b); });
  $('rl-tstars').textContent = totalStars(); show('rl-map');
}
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a) return; const act = a.dataset.act; AU.start(); AU.play('click');
  if (act === 'play'){ const i = CITIES.findIndex((c, k) => unlocked(k) && !save.stars[c.c]); startFlight(i < 0 ? 0 : i); }
  else if (act === 'map') mapScreen();
  else if (act === 'retry') startFlight();
  else if (act === 'next') startFlight(Math.min(city + 1, CITIES.length - 1));
  else if (act === 'menu'){ state = 'menu'; applyCity(city); menuWorld(true); show('rl-menu'); }
  else if (act === 'mute'){ save.muted = !save.muted; persist(); AU.mute(save.muted); a.setAttribute('aria-pressed', save.muted); }
});

/* ---------------- Main loop ---------------- */
let last = performance.now();
function loop(now){ const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); render(dt); composer.render(dt); requestAnimationFrame(loop); }
const fonts = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
fonts.then(() => { resize(); applyCity(0); state = 'menu'; menuWorld(true); step(0); camPos.set(P.x + 30, P.y + 2, P.z - 34); camLook.set(P.x - 2, P.y + 4, P.z + 4); show('rl-menu'); document.body.classList.add('ready'); requestAnimationFrame(loop); });

if (location.hostname === 'localhost') window.__rl = {P, state:() => ({state, city, P:{...P}, touch}), city:i => applyCity(i), fly:i => startFlight(i), set:(k, v) => { stick[k] = v; }, skip:z => { P.z = z; P.y = ideal(z); P.x = 0; P.vy = -P.v * Math.tan(GS); }};
