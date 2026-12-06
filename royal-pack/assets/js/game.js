/* NAOR ROYAL TOURS · ROYAL PACK: the game.
   A suitcase runs through the streets of one city after another. A golden gate at the end of each city
   flies it to the next one, and every new city adds a stamp to the passport (saved on this device).
   The world itself (cities, buildings, objects) is built in game-world.js. */
(function(){
'use strict';
const W = window.RPW, T = window.THREE, $ = id => document.getElementById(id);
if (!W || !T) return;
const CFG = window.NRT_CONFIG || {};
const WA = CFG.whatsapp || '972536233816';
// the game's own address: wherever it is served from, or its Vercel address when opened elsewhere (a preview)
const GAME_URL = /^https?:$/.test(location.protocol) && !/localhost|claude|usercontent/.test(location.hostname) ? location.origin + '/' : 'https://royal-pack.vercel.app/';
const LX = [-2.2, 0, 2.2];
const POW = {magnet:1, shield:1, jet:1};
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Saved progress (this device only) ---------------- */
const KEY = 'rp-save-v1';
const save = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){}
  return Object.assign({best:0, bank:0, visited:{}, skins:['caramel'], skin:'caramel', muted:false, runs:0, streak:0, lastDay:'', tut:false, mDay:'', missions:[], bestCities:0}, d); })();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch(e){} };
const dayStr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = dayStr(new Date());
const fmt = n => Math.floor(n).toLocaleString('he-IL');
const heDate = s => { const p = s.split('-'); return p[2] + '.' + p[1] + '.' + p[0].slice(2); };

/* daily bonus and streak */
let dailyMsg = '';
if (save.lastDay !== today){
  const y = new Date(); y.setDate(y.getDate() - 1);
  save.streak = save.lastDay === dayStr(y) ? save.streak + 1 : 1;
  const bonus = 20 * Math.min(save.streak, 7);
  if (save.lastDay) dailyMsg = `בונוס יומי: +${bonus} מטבעות · רצף של ${save.streak} ימים`;
  save.bank += save.lastDay ? bonus : 0; save.lastDay = today; persist();
}

/* daily missions: three a day, the same for everyone on that date */
const POOL = [
  {id:'coins', t:n => `לאסוף ${n} מטבעות בריצה אחת`, n:[60, 120, 200], r:[100, 160, 250], max:true},
  {id:'cities', t:n => `להגיע ל־${n} יעדים בריצה אחת`, n:[2, 3, 4], r:[150, 250, 400], max:true},
  {id:'jumps', t:n => `לקפוץ מעל ${n} מחסומים`, n:[15, 30], r:[100, 180]},
  {id:'slides', t:n => `להחליק מתחת ל־${n} שלטים`, n:[10, 20], r:[100, 180]},
  {id:'roofs', t:n => `לנחות ${n} פעמים על גג של מכונית`, n:[3, 8], r:[120, 200]},
  {id:'powers', t:n => `לאסוף ${n} בונוסים`, n:[3, 6], r:[100, 180]},
  {id:'close', t:n => `${n} התחמקויות של הרגע האחרון`, n:[5, 12], r:[120, 220]},
  {id:'runs', t:n => `לשחק ${n} ריצות`, n:[5, 10], r:[80, 150]}
];
function seeded(seed){ let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
if (save.mDay !== today){
  const r = seeded(+today.replace(/-/g, '')), ids = POOL.slice().sort(() => r() - .5).slice(0, 3);
  save.missions = ids.map(p => { const k = Math.floor(r() * p.n.length); return {id:p.id, n:p.n[k], r:p.r[k], p:0, done:false}; });
  save.mDay = today; persist();
}
function mission(id, v){
  save.missions.forEach(m => { if (m.id !== id || m.done) return; const def = POOL.find(p => p.id === id);
    m.p = def.max ? Math.max(m.p, v) : m.p + v;
    if (m.p >= m.n){ m.p = m.n; m.done = true; save.bank += m.r; toast(`משימה הושלמה · +${m.r} מטבעות`); AU.play('power'); }
  });
}

/* ---------------- Sound (made in the browser, no files) ---------------- */
const AU = (() => {
  let ctx, master, music, sfx, on = false, timer, step = 0, nextT = 0;
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);
  function init(){ if (ctx) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch(e){ return; }
    master = ctx.createGain(); master.gain.value = save.muted ? 0 : .9; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = .55; music.connect(master);
    const dl = ctx.createDelay(), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    dl.delayTime.value = .47; fb.gain.value = .32; lp.frequency.value = 1800;
    music.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = .7; sfx.connect(master); }
  function tone(f, t0, dur, type, vol, dest, f2){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur); o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + .05); }
  function noise(t0, dur, vol, freq){ const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t0); }
  // calm lounge loop: Dmaj9, Bm9, Gmaj7, A6sus, with a soft arpeggio and an echo
  const CH = [[62, 66, 69, 73, 76], [59, 62, 66, 69, 73], [55, 59, 62, 66, 69], [57, 62, 64, 66, 69]];
  function sched(){ while (nextT < ctx.currentTime + .3){ const ch = CH[Math.floor(step / 16) % 4], s = step % 16;
      if (s === 0){ ch.slice(0, 4).forEach(n => tone(mf(n - 12), nextT, 5.2, 'triangle', .035, music)); tone(mf(ch[0] - 24), nextT, 2.4, 'sine', .11, music); }
      if (s === 8) tone(mf(ch[0] - 24), nextT, 2, 'sine', .08, music);
      const arp = [0, 2, 4, 1, 3, 2, 4, 3][s % 8]; if (s % 2 === 0 || s % 8 === 7) tone(mf(ch[arp] + 12), nextT, .6, 'sine', .045, music);
      if (s === 6 || s === 14) noise(nextT, .05, .03, 7000);
      nextT += .1625; step++; } }
  const fx = {
    coin(k){ const t = ctx.currentTime, f = 1046 * Math.pow(2, Math.min(k, 14) / 24); tone(f, t, .09, 'square', .025, sfx); tone(f * 1.5, t + .045, .22, 'sine', .08, sfx); },
    jump(){ tone(320, ctx.currentTime, .22, 'sine', .14, sfx, 760); },
    slide(){ noise(ctx.currentTime, .28, .22, 1100); },
    land(){ tone(150, ctx.currentTime, .12, 'sine', .16, sfx, 70); },
    crash(){ const t = ctx.currentTime; noise(t, .6, .7, 700); tone(130, t, .55, 'sawtooth', .12, sfx, 38); },
    bump(){ tone(200, ctx.currentTime, .16, 'square', .07, sfx, 90); },
    power(){ const t = ctx.currentTime; [0, 4, 7, 12, 16].forEach((n, i) => tone(mf(74 + n), t + i * .055, .3, 'triangle', .08, sfx)); },
    gate(){ const t = ctx.currentTime; [0, 4, 7, 11, 14, 19, 23].forEach((n, i) => tone(mf(69 + n), t + i * .07, .9, 'sine', .09, sfx)); noise(t, 1.1, .12, 2600); },
    stamp(){ const t = ctx.currentTime; tone(95, t, .3, 'sine', .38, sfx, 48); noise(t, .14, .35, 1600); },
    close(){ tone(1300, ctx.currentTime, .16, 'sine', .06, sfx, 1950); },
    click(){ tone(700, ctx.currentTime, .07, 'sine', .06, sfx); }
  };
  return {
    start(){ init(); if (!ctx) return; if (ctx.state === 'suspended') ctx.resume(); if (on) return; on = true; nextT = ctx.currentTime + .06; timer = setInterval(sched, 80); },
    play(n, a){ if (!ctx || save.muted) return; try { fx[n](a); } catch(e){} },
    mute(m){ if (master) master.gain.setTargetAtTime(m ? 0 : .9, ctx.currentTime, .05); }
  };
})();
const buzz = ms => { try { if (navigator.vibrate && !save.muted) navigator.vibrate(ms); } catch(e){} };

/* ---------------- Scene ---------------- */
const canvas = $('rp-canvas'), stage = $('rp-stage');
let R;
try { R = new T.WebGLRenderer({canvas, antialias:true, alpha:false, powerPreference:'high-performance'}); }
catch(e){ $('rp-nogl').hidden = false; return; }
const GL2 = R.capabilities.isWebGL2, small = Math.min(screen.width, screen.height) < 500;
// quality: 2 = bloom + shadows, 1 = shadows, 0 = plain. It drops by itself if the phone can't keep up (?hq keeps it high for testing).
const HQ = /[?&]hq\b/.test(location.search);
let quality = 2;
R.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5)); R.outputEncoding = T.sRGBEncoding;
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.physicallyCorrectLights = false;
const scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 60, 230);
const cam = new T.PerspectiveCamera(60, 1, .1, 600);
const hemi = new T.HemisphereLight(0xffffff, 0x8a6a4a, .55); scene.add(hemi);
// the sun: the player always stands at z = 0, so the light and its shadow box never move
// at night a soft light travels with the suitcase, like a street lamp following it
const fill = new T.PointLight(0xffe0b0, 0, 14, 2); fill.position.set(0, 3.2, 2.5); scene.add(fill);
const sun = new T.DirectionalLight(0xffffff, 2); sun.castShadow = true;
sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 220;
sun.target.position.set(0, 0, -24); scene.add(sun, sun.target);
const skyMesh = W.sky(); scene.add(skyMesh);
const pmrem = new T.PMREMGenerator(R), envScene = new T.Scene(), envSky = W.sky(); envScene.add(envSky);
const envCache = {};

const road = W.road();
const roadM = new T.MeshStandardMaterial({map:road.tex, roughnessMap:road.rough, roughness:1, metalness:0});
const roadMesh = new T.Mesh(new T.PlaneGeometry(7.4, 460), roadM);
roadMesh.rotation.x = -Math.PI / 2; roadMesh.position.set(0, .01, -220); roadMesh.receiveShadow = true; scene.add(roadMesh);
const paveTex = W.paving();
const walkM = new T.MeshStandardMaterial({color:0xcccccc, map:paveTex, roughness:.85});
const curbM = new T.MeshStandardMaterial({color:0xbdb8b0, roughness:.7});
[-1, 1].forEach(s => { const m = new T.Mesh(new T.PlaneGeometry(2.2, 460), walkM); m.rotation.x = -Math.PI / 2; m.position.set(s * 4.8, .18, -220); m.receiveShadow = true; scene.add(m);
  const k = new T.Mesh(new T.BoxGeometry(.22, .2, 460), curbM); k.position.set(s * 3.8, .1, -220); k.receiveShadow = true; scene.add(k); });
const groundM = new T.MeshStandardMaterial({color:0xcccccc, roughness:.95});
const ground = new T.Mesh(new T.PlaneGeometry(600, 640), groundM); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, -260); ground.receiveShadow = true; scene.add(ground);
const seaM = new T.MeshStandardMaterial({color:W.lin('#0f6f93'), roughness:.08, metalness:.1});
const sea = new T.Mesh(new T.PlaneGeometry(260, 640), seaM); sea.rotation.x = -Math.PI / 2; scene.add(sea);
const sandM = new T.MeshStandardMaterial({color:W.lin('#e6d2a6'), roughness:1});
const sand = new T.Mesh(new T.PlaneGeometry(9, 640), sandM); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; scene.add(sand);

/* glow (bloom): the scene is drawn into a buffer, its brightest parts are blurred and added back on top */
const FX = (() => {
  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const type = GL2 ? T.HalfFloatType : T.UnsignedByteType;
  const rt = (w, h) => new T.WebGLRenderTarget(w, h, {type, minFilter:T.LinearFilter, magFilter:T.LinearFilter, depthBuffer:false});
  const main = GL2 ? new T.WebGLMultisampleRenderTarget(4, 4, {type}) : new T.WebGLRenderTarget(4, 4, {type});
  if (GL2) main.samples = 4;
  const A = rt(4, 4), B = rt(4, 4), C = rt(4, 4), D = rt(4, 4);
  const sm = (fs, u) => new T.ShaderMaterial({uniforms:u, vertexShader:VS, fragmentShader:fs, depthTest:false, depthWrite:false, toneMapped:false});
  const bright = sm(`uniform sampler2D t; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + .25, l), 1.0); }`, {t:{value:null}, th:{value:.72}});
  const blur = sm(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .227;
    c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.0); }`, {t:{value:null}, d:{value:new T.Vector2()}});
  const comp = sm(`uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform float k; varying vec2 vUv;
    vec3 srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = texture2D(t, vUv).rgb + (texture2D(a, vUv).rgb * .8 + texture2D(b, vUv).rgb * 1.1) * k;
      vec2 q = vUv - .5; c *= 1.0 - dot(q, q) * .45; gl_FragColor = vec4(srgb(c), 1.0); }`, {t:{value:null}, a:{value:null}, b:{value:null}, k:{value:.9}});
  function pass(m, target){ quad.material = m; R.setRenderTarget(target); R.render(quadScene, quadCam); }
  return {
    size(w, h){ const pr = R.getPixelRatio(); main.setSize(w * pr, h * pr); const hw = Math.max(1, w * pr / 2 | 0), hh = Math.max(1, h * pr / 2 | 0);
      A.setSize(hw, hh); B.setSize(hw, hh); C.setSize(hw / 2 | 0 || 1, hh / 2 | 0 || 1); D.setSize(hw / 2 | 0 || 1, hh / 2 | 0 || 1); },
    render(night){
      R.setRenderTarget(main); R.render(scene, cam);
      bright.uniforms.t.value = main.texture; bright.uniforms.th.value = night ? .55 : .78; pass(bright, A);
      const blurPass = (src, dst, dx, dy) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(dx / src.width, dy / src.height); pass(blur, dst); };
      blurPass(A, B, 1, 0); blurPass(B, A, 0, 1);
      blurPass(A, C, 1.6, 0); blurPass(C, D, 0, 1.6); blurPass(D, C, 2.4, 0); blurPass(C, D, 0, 2.4);
      comp.uniforms.t.value = main.texture; comp.uniforms.a.value = A.texture; comp.uniforms.b.value = D.texture; comp.uniforms.k.value = night ? 1.15 : .6;
      pass(comp, null);
    }
  };
})();
function setQuality(q){
  if (q === quality) return; quality = q;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, q < 1 ? 1.25 : 1.5)); if (q < 1) sun.castShadow = false; resize();
}

const player = W.suitcase(); scene.add(player); scene.add(player.userData.shadow);
player.userData.skin(save.skin);

/* pools: every object is built once and reused, so the game never stutters while it runs */
function pool(make, n, recv){ const a = []; for (let i = 0; i < n; i++){ const o = make(); o.visible = false; if (recv) o.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); scene.add(o); a.push(o); } return a; }
let P = null, buildings = [], lamps = [], palms = [], trees = [], gateObj, landmarks = {};
function buildPools(){
  P = {barrier:pool(W.barrier, 16), sign:pool(W.sign, 12), car:pool(W.car, 16, 1), bus:pool(W.bus, 6, 1), coin:pool(W.coin, 160),
    magnet:pool(() => W.power('magnet'), 2), shield:pool(() => W.power('shield'), 2), jet:pool(() => W.power('jet'), 2)};
  buildings = pool(W.building, 44, 1).map(o => ({o, s:-1e9, side:1, free:true}));
  lamps = pool(W.lamp, 20).map(o => ({o, s:-1e9, free:true}));
  palms = pool(() => W.palm(1), 18).map(o => ({o, s:-1e9, free:true}));
  trees = pool(W.tree, 18).map(o => ({o, s:-1e9, free:true}));
  gateObj = W.gate(); gateObj.visible = false; scene.add(gateObj);
}
const take = kind => P[kind].find(o => !o.visible);

/* ---------------- State ---------------- */
let state = 'boot', travel = 0, speed = 0, score = 0, mult = 1, runCoins = 0, runCities = 0, newStamps = [];
let city = 'TLV', cityIdx = 0, cityStart = 0, cityEnd = 0, cityLen = 0, nextCity = '', route = [], rowS = 0, bS = [0, 0], lampS = 0, palmS = 0;
let lane = 1, px = 0, py = 0, vy = 0, air = false, slideT = 0, onRoof = false, laneT = -9, laneFrom = 1, clock = 0;
let shield = 0, magnet = 0, jet = 0, invuln = 0, shake = 0, coinStreak = 0, coinStreakT = 0, deadT = 0, transT = 0;
const objs = [];
let rnd = Math.random;

function applyCity(code){
  const c = W.CITIES[code]; city = code;
  stage.dataset.night = c.night ? '1' : '';
  // sky, sun, fog and the reflections all come from the same city light
  skyMesh.userData.set(c); envSky.userData.set(c);
  if (!envCache[code]){ envSky.material.toneMapped = false; envSky.material.needsUpdate = true; envCache[code] = pmrem.fromScene(envScene, .04, .1, 1000).texture; }
  scene.environment = envCache[code];
  scene.fog.color.copy(W.lin(c.sky[1])); R.setClearColor(scene.fog.color);
  const d = W.sunDir(c);
  // light from behind the player's shoulder, so the obstacles ahead are lit (the sun disc itself stays in the sky ahead)
  sun.position.set(d.x * 80, Math.max(d.y, .38) * 80, Math.abs(d.z) * 55 + 18).add(sun.target.position);
  sun.color.copy(W.lin(c.sun[2])); sun.intensity = c.night ? .35 : c.sun[3] * .85;
  hemi.intensity = c.night ? .5 : .45; hemi.color.copy(W.lin(c.night ? '#6d76b8' : c.sky[0])); hemi.groundColor.copy(W.lin(c.ground));
  R.toneMappingExposure = c.night ? 1.25 : 1; fill.intensity = c.night ? 1.6 : 0;
  road.paint(c.road); walkM.color.copy(W.lin(c.side)); groundM.color.copy(W.lin(c.ground));
  roadM.roughness = c.night ? .55 : 1; roadM.envMapIntensity = c.night ? 1.6 : 1;
  sea.visible = sand.visible = !!c.sea; if (c.sea){ sea.position.set(c.sea * 109, -.01, -210); sand.position.set(c.sea * 8.3, .005, -210); }
  // buildings, lamps and palms: clear and lay out the new street up to the horizon
  buildings.forEach(b => { b.o.visible = false; b.free = true; }); lamps.forEach(l => { l.o.visible = false; l.free = true; }); palms.concat(trees).forEach(p => { p.o.visible = false; p.free = true; });
  bS = [travel - 12, travel - 12]; lampS = travel - 10; palmS = travel - 6;
  Object.values(landmarks).forEach(l => { l.visible = false; });
  if (!landmarks[code]){ landmarks[code] = W.landmark(code); scene.add(landmarks[code]); }
  const lm = landmarks[code], dim = lm.userData.dim, lside = c.sea ? (c.lm === 'lighthouse' || c.lm === 'windmill' ? c.sea : -c.sea) : 1;
  lm.visible = true; lm.scale.setScalar(1.25); lm.userData.s = travel + 120; lm.userData.side = lside;
  lm.userData.x = lside * (6.4 + dim.half * 1.25 + (c.sea === lside ? 3 : 1));
  lm.rotation.y = dim.rot ? (lside > 0 ? -Math.PI / 2 : Math.PI / 2) : (lside > 0 ? -.35 : .35);
  fillStreet();
}

function fillStreet(){
  const c = W.CITIES[city];
  [-1, 1].forEach((side, i) => {
    if (c.sea === side) return;
    while (bS[i] < travel + 260){ const b = buildings.find(x => x.free); if (!b) break;
      const lm = landmarks[city]; if (lm && lm.userData.side === side){ const h = lm.userData.dim.len * .625 + 5; if (bS[i] > lm.userData.s - h - 6 && bS[i] < lm.userData.s + h){ bS[i] = lm.userData.s + h; continue; } }
      const w = W.styleBuilding(b.o, c, rnd), d = b.o.userData.depth;
      b.free = false; b.o.visible = true; b.side = side; b.s = bS[i] + d / 2; b.x = side * (6.4 + w / 2 + rnd() * 1.5);
      bS[i] += d + .6 + rnd() * 2.5; }
  });
  while (lampS < travel + 240){ const l = lamps.find(x => x.free); if (!l) break; const side = (Math.round(lampS / 26) % 2) ? 1 : -1;
    l.free = false; l.o.visible = true; l.s = lampS; l.x = side * 4.6; l.o.rotation.y = side > 0 ? 0 : Math.PI;
    l.o.userData.bulb.material.emissiveIntensity = c.night ? 4 : 0; l.o.userData.pool.visible = !!c.night; lampS += 26; }
  const flora = c.palms ? palms : c.trees ? trees : null;
  if (flora) while (palmS < travel + 240){ const p = flora.find(x => x.free); if (!p) break; const side = (Math.round(palmS / 17) % 2) ? -1 : 1;
    p.free = false; p.o.visible = true; p.s = palmS; p.x = side * (c.sea === side ? 7 + rnd() * 3 : 5.4); p.o.rotation.y = rnd() * 6; palmS += 17; }
}

function clearObjs(){ objs.forEach(o => { o.o.visible = false; }); objs.length = 0; }
function place(kind, ln, s, extra){
  const o = take(kind); if (!o) return null; o.visible = true;
  const e = Object.assign({o, kind, lane:ln, s, y:0, v:0, len:(o.userData.len || .8), passed:false, overlap:false}, extra || {});
  if (kind === 'car'){ const c = W.CITIES[city]; o.userData.bodyM.color.copy(W.lin(e.v ? '#d8d2c8' : c.car)); o.userData.taxi.visible = !!c.taxi && !e.v; o.rotation.y = e.v ? Math.PI : 0; }
  objs.push(e); return e;
}
function coinLine(ln, s, n, y, arc){ for (let i = 0; i < n; i++){ const yy = arc ? y + Math.sin(i / (n - 1) * Math.PI) * 1.5 : y; place('coin', ln, s + i * 2.3, {y:yy, len:.6}); } }

/* one row of obstacles: there is always a way through */
function makeRow(s){
  const lvl = cityIdx + (s - cityStart) / Math.max(1, cityLen), c = W.CITIES[city];
  const lanes = [0, 1, 2].sort(() => rnd() - .5);
  const free = lanes[2];
  const pick = w => { let t = rnd() * w.reduce((a, b) => a + b[1], 0); for (const [k, v] of w){ if ((t -= v) <= 0) return k; } return w[0][0]; };
  const early = lvl < .35 && cityIdx === 0;
  const pat = early ? pick([['one', 5], ['two', 1]]) : pick([['one', 3], ['two', 3 + lvl], ['wallJ', 1 + lvl * .4], ['wallS', 1 + lvl * .4], ['train', 1.5 + lvl * .5], ['mix', lvl * .8], ['bus', c.bus ? 2 : .4], ['oncoming', lvl >= 1.6 ? 1.2 : 0]]);
  const single = () => pick([['barrier', 3], ['sign', 2], ['car', 3]]);
  if (pat === 'one'){ place(single(), lanes[0], s); coinLine(free, s - 4, 5, .9); }
  else if (pat === 'two'){ place(single(), lanes[0], s); place(single(), lanes[1], s); coinLine(free, s - 4, 5, .9); }
  else if (pat === 'wallJ'){ lanes.forEach(l => place('barrier', l, s)); coinLine(free, s - 4.6, 5, .9, true); }
  else if (pat === 'wallS'){ lanes.forEach(l => place('sign', l, s)); coinLine(free, s - 4, 5, .55); }
  else if (pat === 'train'){ const n = 2 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) place('car', lanes[0], s + i * 4.4);
    coinLine(lanes[0], s - 1.5, n * 2, 2.25); if (rnd() < .6) place(single(), lanes[1], s + 2); else coinLine(lanes[1], s, 4, .9); }
  else if (pat === 'mix'){ place('barrier', lanes[0], s); place('sign', lanes[1], s); if (rnd() < .5) place('car', lanes[2], s + 1); else coinLine(lanes[2], s - 3, 4, .9); }
  else if (pat === 'bus'){ place('bus', lanes[0], s + 3); if (rnd() < .5) place('car', lanes[1], s); coinLine(free, s - 4, 6, .9); }
  else if (pat === 'oncoming'){ place('car', lanes[0], s + 30, {v:9}); coinLine(lanes[1], s - 2, 5, .9); }
  if (rnd() < .07 && !early){ const k = pick([['magnet', 3], ['shield', 2], ['jet', 1.4]]); place(k, free, s + 8, {y:1.1, len:1}); }
  const gap = Math.max(15, 30 - Math.min(lvl, 7) * 2.1) + rnd() * 7;
  return s + (pat === 'oncoming' ? 48 + rnd() * 6 : gap);
}

/* ---------------- Run lifecycle ---------------- */
function lenFor(k){ return 520 + k * 110; }
function planRoute(){ const unseen = W.ORDER.filter(c => !save.visited[c]).sort(() => rnd() - .5), seen = W.ORDER.filter(c => save.visited[c]).sort(() => rnd() - .5);
  return unseen.concat(seen); }
function setTarget(){
  nextCity = route[cityIdx % route.length]; cityLen = lenFor(cityIdx); cityEnd = cityStart + cityLen;
  gateObj.userData.label(nextCity); gateObj.visible = false;
  $('rp-dest-name').textContent = W.CITIES[nextCity].he;
}
function reset(){
  clearObjs(); travel = 0; score = 0; mult = 1; runCoins = 0; runCities = 0; newStamps = []; cityIdx = 0; cityStart = 0;
  lane = 1; px = 0; py = 0; vy = 0; air = false; slideT = 0; shield = magnet = jet = invuln = 0; shake = 0; coinStreak = 0;
  player.userData.tilt.rotation.set(0, 0, 0); player.userData.wings.visible = false; player.userData.bubble.visible = false;
  route = planRoute(); applyCity('TLV'); setTarget(); rowS = 45;
}
function start(){
  AU.start(); reset(); state = 'play'; save.runs++; mission('runs', 1); persist();
  show(null); $('rp-hud').hidden = false; updatePowers();
  if (!save.tut) tutorial();
}
function tutorial(){
  const t = $('rp-tut'); t.hidden = false; t.dataset.step = '1';
  setTimeout(() => { t.dataset.step = '2'; }, 2600);
  setTimeout(() => { t.hidden = true; save.tut = true; persist(); }, 5400);
}
function die(){
  state = 'dead'; deadT = 0; shake = .5; AU.play('crash'); buzz([60, 40, 90]);
  save.bank += runCoins; mission('coins', runCoins); mission('cities', runCities);
  const best = score > save.best; if (best) save.best = Math.floor(score); save.bestCities = Math.max(save.bestCities, runCities); persist();
  setTimeout(() => gameOver(best), reduce ? 200 : 950);
}
function gameOver(best){
  $('rp-hud').hidden = true;
  const rem = Math.max(0, Math.ceil(cityEnd - travel)), nc = W.CITIES[nextCity];
  const close = rem < cityLen * .4;
  $('rp-o-title').textContent = close ? 'כל כך קרוב!' : runCities ? `ביקרת ב־${runCities} ${runCities === 1 ? 'יעד' : 'יעדים'}` : 'נחיתת חירום!';
  $('rp-o-sub').textContent = close ? `עוד ${rem} מ׳ והיית נוחת ב${nc.he}.` : runCities ? `הנחיתה האחרונה: ${W.CITIES[city].he}. היעד הבא: ${nc.he}.` : `הגעת ל־${Math.floor((1 - rem / cityLen) * 100)}% מהדרך ל${nc.he}.`;
  $('rp-o-score').textContent = fmt(score); $('rp-o-coins').textContent = fmt(runCoins); $('rp-o-cities').textContent = runCities;
  $('rp-o-best').hidden = !best;
  const ns = $('rp-o-new'); ns.hidden = !newStamps.length;
  ns.textContent = newStamps.length ? `חותמות חדשות בדרכון: ${newStamps.map(c => W.CITIES[c].he).join(', ')}` : '';
  const dealCity = runCities ? W.CITIES[city].he : nc.he;
  $('rp-deal').href = `https://wa.me/${WA}?text=${encodeURIComponent(`היי נאור, שיחקתי ב-ROYAL PACK והגעתי ל-${fmt(score)} נקודות ✈ אשמח לשמוע על דיל ל${dealCity}`)}`;
  $('rp-deal-city').textContent = dealCity;
  $('rp-share').href = `https://wa.me/?text=${encodeURIComponent(`ROYAL PACK ✈ עברתי ${runCities} יעדים ועשיתי ${fmt(score)} נקודות. נראה אותך שובר לי את השיא:\n${GAME_URL}`)}`;
  show('rp-over'); $('rp-again').focus({preventScroll:true});
}
function pause(){ if (state !== 'play') return; state = 'pause'; show('rp-pausep'); }
function resume(){ if (state !== 'pause') return; show(null); state = 'play'; }

/* the gate: boarding pass, new stamp, next city */
function reachGate(){
  state = 'trans'; transT = 0; AU.play('gate'); buzz(30);
  const from = city, to = nextCity, isNew = !save.visited[to], c = W.CITIES[to];
  const b = $('rp-board');
  $('rp-b-from').textContent = from; $('rp-b-fromhe').textContent = W.CITIES[from].he; $('rp-b-to').textContent = to; $('rp-b-tohe').textContent = c.he;
  $('rp-b-stamp').hidden = !isNew; $('rp-b-stamp').style.setProperty('--sc', c.stamp); $('rp-b-stampc').textContent = to;
  $('rp-b-mult').textContent = `× ${runCities + 2}`;
  b.hidden = false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  if (isNew){ save.visited[to] = today; newStamps.push(to); setTimeout(() => AU.play('stamp'), 900); }
  runCities++; mult = 1 + runCities; persist();
  setTimeout(() => { clearObjs(); cityIdx++; cityStart = travel; applyCity(to); setTarget(); rowS = travel + 55; }, 600);
  setTimeout(() => { b.hidden = true; if (state === 'trans') state = 'play'; }, reduce ? 1200 : 2300);
}

/* ---------------- Controls ---------------- */
function move(d){ const n = Math.max(0, Math.min(2, lane + d)); if (n === lane){ shake = .12; AU.play('bump'); return; } laneFrom = lane; lane = n; laneT = clock; }
function jump(){ if (jet) return; if (!air || onRoof){ vy = 9.8; air = true; onRoof = false; slideT = 0; AU.play('jump'); } }
function slide(){ if (jet) return; if (air && !onRoof){ vy = -22; slideT = .7; } else { slideT = .75; AU.play('slide'); } }
let sx = 0, sy = 0, swiped = true, pid = null;
stage.addEventListener('pointerdown', e => { if (state !== 'play') return; sx = e.clientX; sy = e.clientY; swiped = false; pid = e.pointerId; });
stage.addEventListener('pointermove', e => { if (pid !== e.pointerId || swiped || state !== 'play') return;
  const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 26) return; swiped = true;
  if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else slide(); });
['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, () => { pid = null; }));
document.addEventListener('keydown', e => {
  const k = e.key;
  if (state === 'play'){
    if (k === 'ArrowLeft' || k === 'a') move(-1); else if (k === 'ArrowRight' || k === 'd') move(1);
    else if (k === 'ArrowUp' || k === 'w' || k === ' ') jump(); else if (k === 'ArrowDown' || k === 's') slide();
    else if (k === 'Escape' || k === 'p') pause(); else return;
    e.preventDefault();
  } else if (state === 'pause' && (k === 'Escape' || k === 'p')){ resume(); e.preventDefault(); }
  else if ((state === 'menu' || state === 'over') && k === 'Enter' && !document.querySelector('.rp-sheet:not([hidden])')){ start(); e.preventDefault(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------------- Frame update ---------------- */
function groundAt(){
  let g = 0;
  for (const o of objs){ if ((o.kind !== 'car' && o.kind !== 'bus') || Math.abs(px - LX[o.lane]) > 1.15) continue;
    if (Math.abs(o.s - travel) < o.len / 2 + .3 && py >= o.o.userData.top - .4) g = Math.max(g, o.o.userData.top); }
  return g;
}
function collect(o){
  o.o.visible = false; o.dead = true;
  if (o.kind === 'coin'){ runCoins++; coinStreak++; coinStreakT = .6; AU.play('coin', coinStreak); score += 5 * mult; return; }
  AU.play('power'); buzz(25); mission('powers', 1);
  if (o.kind === 'magnet'){ magnet = 9; pop('מגנט מטבעות'); }
  if (o.kind === 'shield'){ shield = 1; pop('מחלקה ראשונה · מגן'); }
  if (o.kind === 'jet'){ jet = 5; air = true; slideT = 0; pop('טיסה ישירה'); }
  updatePowers();
}
function hit(o){
  if (invuln > 0 || jet > 0) return;
  if (shield){ shield = 0; invuln = 1; o.o.visible = false; o.dead = true; shake = .3; AU.play('bump'); buzz(40); pop('המגן הציל אותך'); updatePowers(); return; }
  die();
}
function step(dt){
  clock += dt;
  if (state === 'menu'){ speed = 7; travel += speed * dt; }
  if (state === 'play'){
    speed = Math.min(27, 13.5 + cityIdx * 1.7 + (travel - cityStart) * .0025) * (jet > 0 ? 1.3 : 1);
    travel += speed * dt; score += speed * dt * mult * .5;
    if (travel >= cityEnd) reachGate();
    while (rowS < travel + 150 && rowS < cityEnd - 32) rowS = makeRow(rowS);
    if (!gateObj.visible && cityEnd - travel < 170){ gateObj.visible = true; }
  }
  if (state === 'play' || state === 'menu') fillStreet();
  // the suitcase
  if (state === 'play' || state === 'menu' || state === 'trans'){
    px += (LX[lane] - px) * Math.min(1, dt * 15);
    if (jet > 0){ py += (5.4 - py) * Math.min(1, dt * 4); vy = 0; air = true; }
    else {
      vy -= 30 * dt; py += vy * dt;
      const g = state === 'play' ? groundAt() : 0;
      if (py <= g){ if (air && vy < -4){ AU.play('land'); if (g > .5) mission('roofs', 1); } py = g; vy = 0; air = false; onRoof = g > .5; }
      else if (py > g + .05 && !air){ air = true; onRoof = false; }
    }
    slideT = Math.max(0, slideT - dt);
  }
  if (state === 'play'){
    // timers
    const had = [magnet > 0, jet > 0];
    magnet = Math.max(0, magnet - dt); jet = Math.max(0, jet - dt); invuln = Math.max(0, invuln - dt);
    if (had[1] && !jet){ invuln = 1; vy = 0; }
    if (had[0] !== magnet > 0 || had[1] !== jet > 0) updatePowers();
    coinStreakT -= dt; if (coinStreakT <= 0) coinStreak = 0;
    // objects
    const top = py + (slideT > 0 ? .62 : 1.4);
    for (const o of objs){
      if (o.dead) continue;
      if (o.v && o.s - travel < 46) o.s -= o.v * dt; // an oncoming car starts driving only when close, so it never meets another row
      const ds = o.s - travel, ox = LX[o.lane];
      if (o.kind === 'coin' && magnet > 0 && Math.abs(ds) < 14 && ds > -1){ o.mag = true; }
      if (o.mag){ o.s += (travel - o.s) * Math.min(1, dt * 9); o.mx = (o.mx == null ? ox : o.mx) + (px - (o.mx == null ? ox : o.mx)) * Math.min(1, dt * 9); o.y += (py + .8 - o.y) * Math.min(1, dt * 9); }
      const x = o.mag ? o.mx : ox, lat = Math.abs(px - x), near = Math.abs(o.s - travel) < o.len / 2 + .35;
      if (o.kind === 'coin' || POW[o.kind]){
        if (near && lat < 1 && Math.abs(o.y - (py + .7)) < 1.3) collect(o);
      } else {
        const latHit = near && lat < 1.25;
        if (latHit){
          if (o.kind === 'barrier'){ if (py < o.o.userData.top - .1) hit(o); }
          else if (o.kind === 'sign'){ if (top > o.o.userData.low && py < 2.9) hit(o); }
          else if (py < o.o.userData.top - .4){
            // already side by side when the suitcase moved over: bounce back to its lane. Head-on: crash.
            if (o.wasNear && !o.wasLat){ lane = laneFrom; laneT = -9; shake = .2; AU.play('bump'); buzz(20); } else hit(o); }
        }
        o.wasNear = near; o.wasLat = latHit;
      }
      if (state !== 'play') break;
      if (!o.passed && o.s + o.len / 2 < travel - .4 && o.kind !== 'coin'){
        o.passed = true;
        if (o.kind === 'barrier' && o.lane === lane && py > .5) mission('jumps', 1);
        if (o.kind === 'sign' && o.lane === lane) mission('slides', 1);
        if (Math.abs(o.lane - lane) === 1 && o.lane === laneFrom && clock - laneT < .45 && !POW[o.kind]){
          score += 50 * mult; pop(`כמעט! +${50 * mult}`); AU.play('close'); mission('close', 1); }
      }
    }
    for (let i = objs.length - 1; i >= 0; i--){ const o = objs[i]; if (o.dead || o.s < travel - 12){ o.o.visible = false; objs.splice(i, 1); } }
  }
  if (state === 'dead'){ deadT += dt; }
  shake = Math.max(0, shake - dt);
}

/* place everything in the world relative to the suitcase (which stays at z = 0) */
function render(){
  const z = s => -(s - travel);
  road.tex.offset.y = travel / 14; paveTex.offset.y = travel / (460 / 110);
  skyMesh.userData.u.uTime.value = clock;
  for (const o of objs){ if (o.dead) continue; const x = o.mag ? o.mx : LX[o.lane];
    o.o.position.set(x, o.y, z(o.s));
    if (o.kind === 'coin') o.o.rotation.y = clock * 4 + o.s; else if (POW[o.kind]) o.o.position.y = o.y + Math.sin(clock * 3 + o.s) * .15; }
  for (const b of buildings) if (!b.free){ if (b.s < travel - 20){ b.free = true; b.o.visible = false; continue; } b.o.position.set(b.x, 0, z(b.s)); }
  for (const l of lamps) if (!l.free){ if (l.s < travel - 10){ l.free = true; l.o.visible = false; continue; } l.o.position.set(l.x, 0, z(l.s)); }
  for (const p of palms.concat(trees)) if (!p.free){ if (p.s < travel - 10){ p.free = true; p.o.visible = false; continue; } p.o.position.set(p.x, 0, z(p.s)); }
  const lm = landmarks[city];
  if (lm){ if (lm.userData.s < travel - 60) lm.userData.s += 300; lm.position.set(lm.userData.x, 0, z(lm.userData.s));
    if (lm.userData.spin) lm.userData.spin.rotation.z = clock * .8; }
  if (gateObj.visible) gateObj.position.set(0, 0, z(cityEnd));
  // suitcase
  const u = player.userData, sliding = slideT > 0 && !air;
  player.position.set(px, py, 0);
  u.tilt.rotation.z = (px - LX[lane]) * .22;
  u.tilt.rotation.x += ((sliding ? -1.42 : (air ? -vy * .025 : 0)) - u.tilt.rotation.x) * .3;
  if (state === 'dead'){ u.tilt.rotation.x = -Math.min(1.6, deadT * 5); u.tilt.rotation.y = deadT * 3; }
  else u.tilt.rotation.y = 0;
  u.bag.position.y = .72 + (!air && !sliding && state !== 'dead' ? Math.abs(Math.sin(clock * 17)) * .035 : 0);
  u.wings.visible = jet > 0; u.bubble.visible = shield > 0 || (invuln > 0 && Math.floor(clock * 12) % 2 === 0);
  u.shadow.position.set(px, groundAt0() + .03, 0); u.shadow.scale.setScalar(Math.max(.35, 1 - (py - groundAt0()) * .18));
  // camera
  const sh = shake > 0 && !reduce ? (Math.random() - .5) * shake * .9 : 0;
  const portrait = cam.aspect < .9;
  cam.position.set(px * .55 + sh, (portrait ? 4.5 : 3.6) + py * .5 + sh, portrait ? 8.6 : 7);
  cam.lookAt(px * .5, 1.1 + py * .35, -10);
}
function groundAt0(){ return state === 'play' && onRoof ? py : 0; }

/* ---------------- Interface ---------------- */
let lastScore = -1, lastCoins = -1;
function hud(){
  const s = Math.floor(score); if (s !== lastScore){ $('rp-score').textContent = fmt(s); lastScore = s; }
  if (runCoins !== lastCoins){ $('rp-coins').textContent = fmt(runCoins); lastCoins = runCoins; }
  const p = Math.min(1, Math.max(0, (travel - cityStart) / cityLen));
  $('rp-dest-bar').style.transform = `scaleX(${p})`; $('rp-dest-plane').style.insetInlineStart = `calc(${p * 100}% - 9px)`;
  $('rp-mult').textContent = '× ' + mult;
  const pw = $('rp-powers').children; for (const el of pw){ const v = {magnet, shield, jet}[el.dataset.k]; if (el.dataset.k !== 'shield') el.style.setProperty('--p', v / (el.dataset.k === 'jet' ? 5 : 9)); }
}
function updatePowers(){
  $('rp-powers').innerHTML = [['magnet', 'מגנט', magnet], ['shield', 'מגן', shield], ['jet', 'טיסה', jet]].filter(p => p[2] > 0)
    .map(([k, n]) => `<span class="pw" data-k="${k}"><svg aria-hidden="true"><use href="#i-${k}"/></svg>${n}</span>`).join('');
}
let popT;
function pop(t){ const p = $('rp-pop'); p.textContent = t; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 1100); }
let toastT;
function toast(t){ const el = $('rp-toast'); el.textContent = t; el.hidden = false; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.hidden = true; }, 300); }, 2600); }

const screens = ['rp-menu', 'rp-over', 'rp-pausep'];
function show(id){ screens.forEach(s => { $(s).hidden = s !== id; }); if (id === 'rp-menu') menu(); if (id === 'rp-over') state = 'over'; }
function menu(){
  state = 'menu';
  $('rp-best').textContent = fmt(save.best); $('rp-bank').textContent = fmt(save.bank);
  const n = Object.keys(save.visited).length; $('rp-pcount').textContent = `${n}/${W.ORDER.length}`;
  $('rp-streak').textContent = save.streak > 1 ? `רצף של ${save.streak} ימים` : 'חוזרים כל יום? הבונוס היומי גדל';
  $('rp-missions').innerHTML = save.missions.map(m => { const d = POOL.find(p => p.id === m.id);
    return `<li class="${m.done ? 'done' : ''}"><span class="mt">${d.t(m.n)}</span><span class="mr">${m.done ? 'בוצע' : '+' + m.r}</span><i style="--p:${m.p / m.n}"></i></li>`; }).join('');
}
function passport(){
  const v = save.visited;
  $('rp-stamps').innerHTML = W.ORDER.map((c, i) => { const ci = W.CITIES[c], on = v[c];
    return `<li class="stamp ${on ? 'on' : ''}" style="--sc:${ci.stamp};--r:${((i * 37) % 17) - 8}deg"><b>${c}</b><span>${on ? ci.he : '?'}</span><small>${on ? heDate(on) : 'עוד לא ביקרת'}</small></li>`; }).join('');
  const n = Object.keys(v).length; $('rp-pass-n').textContent = `${n} מתוך ${W.ORDER.length} יעדים`;
  const full = n === W.ORDER.length; $('rp-pass-full').hidden = !full;
  if (full) $('rp-pass-wa').href = `https://wa.me/${WA}?text=${encodeURIComponent('היי נאור, השלמתי את כל הדרכון ב-ROYAL PACK ✈ 11 יעדים!')}`;
  openSheet('rp-pass');
}
function skins(){
  $('rp-skin-bank').textContent = fmt(save.bank);
  $('rp-skinlist').innerHTML = Object.entries(W.SKINS).map(([k, s]) => { const own = save.skins.includes(k), sel = save.skin === k;
    return `<li><button type="button" class="skin ${sel ? 'sel' : ''}" data-skin="${k}" ${!own && save.bank < s.price ? 'aria-disabled="true"' : ''}>
      <span class="sw" style="--b:${s.body};--d:${s.band}"></span><span class="sn">${s.he}</span>
      <span class="sp">${sel ? 'נבחרה' : own ? 'לבחירה' : fmt(s.price) + ' מטבעות'}</span></button></li>`; }).join('');
  openSheet('rp-skins');
}
$('rp-skinlist').addEventListener('click', e => { const b = e.target.closest('[data-skin]'); if (!b) return; const k = b.dataset.skin, s = W.SKINS[k];
  if (!save.skins.includes(k)){ if (save.bank < s.price){ toast(`חסרים ${fmt(s.price - save.bank)} מטבעות`); return; } save.bank -= s.price; save.skins.push(k); AU.play('power'); }
  save.skin = k; player.userData.skin(k); persist(); AU.play('click'); skins(); menu(); });
let lastFocus;
function openSheet(id){ lastFocus = document.activeElement; const s = $(id); s.hidden = false; const f = s.querySelector('.rp-x'); if (f) f.focus({preventScroll:true}); }
function closeSheets(){ document.querySelectorAll('.rp-sheet').forEach(s => { s.hidden = true; }); if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true}); }
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return; const act = a.dataset.act; AU.start(); AU.play('click');
  if (act === 'play') start();
  else if (act === 'menu'){ reset(); show('rp-menu'); }
  else if (act === 'pause') pause();
  else if (act === 'resume') resume();
  else if (act === 'pass') passport();
  else if (act === 'skins') skins();
  else if (act === 'close') closeSheets();
  else if (act === 'mute'){ save.muted = !save.muted; persist(); AU.mute(save.muted); muteIcon(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.rp-sheet:not([hidden])')) closeSheets(); });
document.querySelectorAll('.rp-sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) closeSheets(); }));
function muteIcon(){ document.querySelectorAll('[data-act="mute"]').forEach(b => { b.setAttribute('aria-pressed', save.muted ? 'true' : 'false'); b.querySelector('use').setAttribute('href', save.muted ? '#i-off' : '#i-on'); }); }

/* ---------------- Size and loop ---------------- */
function resize(){ const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); FX.size(w, h); cam.aspect = w / h; cam.fov = cam.aspect < .7 ? 72 : cam.aspect < 1.1 ? 64 : 56; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
let last = performance.now();
// watch the frame time while playing; a slow phone gets lighter graphics instead of a choppy game
let perfT = 0, perfN = 0, perfSum = 0;
function perf(dt){ if (HQ || state !== 'play' || quality === 0) return; perfT += dt; perfN++; perfSum += dt;
  if (perfT > 2.5){ const avg = perfSum / perfN; perfT = perfN = perfSum = 0; if (avg > .024) setQuality(quality - 1); } }
function loop(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (state !== 'pause' && state !== 'boot') step(state === 'trans' ? 0 : dt);
  if (state === 'trans'){ clock += dt; }
  if (state !== 'boot'){ render(); if (state === 'play') hud();
    if (quality === 2) FX.render(!!W.CITIES[city].night); else { R.setRenderTarget(null); R.render(scene, cam); }
    perf(dt); }
  requestAnimationFrame(loop);
}
function boot(){
  buildPools(); reset(); resize(); muteIcon(); show('rp-menu');
  document.body.classList.add('ready');
  if (dailyMsg) setTimeout(() => toast(dailyMsg), 600);
  R.compile(scene, cam);
}
const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
fontsReady.then(() => { boot(); requestAnimationFrame(loop); });
// local testing only (never on the live site): skip to a city, to the gate, or play without crashing
if (location.hostname === 'localhost') window.__rp = {city(c){ applyCity(c); }, gate(){ travel = cityEnd - 3; }, god(){ invuln = 1e9; }, state: () => ({state, city, travel, score, runCities, objs:objs.length}), look: () => ({lane, py, travel, o: objs.filter(o => !o.dead && o.s > travel - 2 && o.s < travel + 40).map(o => ({k:o.kind, l:o.lane, d:o.s - travel, len:o.len, v:o.v}))}), key(k){ document.dispatchEvent(new KeyboardEvent('keydown', {key:k})); }};
})();
