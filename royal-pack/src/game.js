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
try { R = new T.WebGLRenderer({canvas, antialias:true, stencil:false, alpha:false, powerPreference:'high-performance'}); }
catch(e){ $('rp-nogl').hidden = false; return; }
const LIB = window.RPLIB, PP = LIB.PP;
const DPR = window.devicePixelRatio || 1;
// quality: 2 = everything (ambient occlusion, glow, sharp shadows), 1 = no ambient occlusion, 0 = no effects.
// It drops by itself when a phone can't keep up (?hq keeps it at the top, for testing).
const HQ = /[?&]hq\b/.test(location.search);
let quality = 2;
R.setPixelRatio(Math.min(DPR, 1.75)); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NoToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog(0xffffff, 70, 260);
const cam = new T.PerspectiveCamera(60, 1, .1, 900);
// the sun: the player always stands at z = 0, so the light and its shadow box never move
const sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .025;
const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 260;
sun.target.position.set(0, 0, -22); scene.add(sun, sun.target);
// at night a soft warm light travels with the suitcase, like a street lamp following it
const fill = new T.PointLight(0xffd7a0, 0, 16, 2); fill.position.set(0, 3.4, 2.6); scene.add(fill);
const SKY = W.skies(R, scene);
// soft light from the whole sky (blue from above, warm bounce from the street), so shade is coloured, never grey
const hemi = new T.HemisphereLight(0x9bd4ff, 0xe8b98a, 1); scene.add(hemi);
// the city's famous landmark, huge, standing at the end of the street like a poster
const hero = new T.Group(); hero.position.set(0, 0, -330); scene.add(hero); const heroes = {};

const road = W.road();
scene.add(road.mesh);
const groundM = new T.MeshStandardMaterial({color:0xcccccc, roughness:.95});
const ground = new T.Mesh(new T.PlaneGeometry(700, 900), groundM); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.03, -380); ground.receiveShadow = true; scene.add(ground);
const sea = W.sea(); scene.add(sea);
const sandM = W.surface('sand', 9, 6);
const sand = new T.Mesh(new T.PlaneGeometry(9, 900), sandM); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true; scene.add(sand);

/* finishing: ambient occlusion in the corners, glow on lights, film tone, a soft vignette and smooth edges */
const composer = new PP.EffectComposer(R, {frameBufferType:T.HalfFloatType, multisampling:0});
composer.addPass(new PP.RenderPass(scene, cam));
const ao = new LIB.N8AOPostPass(scene, cam, 4, 4);
ao.configuration.aoRadius = 2.2; ao.configuration.distanceFalloff = 1; ao.configuration.intensity = 2.4; ao.configuration.halfRes = true;
ao.configuration.aoSamples = 8; ao.configuration.denoiseSamples = 4; ao.configuration.denoiseRadius = 6; ao.configuration.gammaCorrection = false;
composer.addPass(ao); ao.enabled = false;
const bloom = new PP.BloomEffect({mipmapBlur:true, luminanceThreshold:.85, luminanceSmoothing:.2, intensity:.55, radius:.7, levels:6});
const grade = new PP.HueSaturationEffect({saturation:.12});
const bc = new PP.BrightnessContrastEffect({contrast:.06});
const tone = new PP.ToneMappingEffect({mode:PP.ToneMappingMode.ACES_FILMIC});
const vig = new PP.VignetteEffect({offset:.32, darkness:.42});
composer.addPass(new PP.EffectPass(cam, bloom, tone, grade, bc, vig));
composer.addPass(new PP.EffectPass(cam, new PP.SMAAEffect({preset:PP.SMAAPreset.MEDIUM})));
function setQuality(q){
  if (q === quality) return; quality = q;
  ao.enabled = false;
  if (q < 2) sun.shadow.mapSize.set(1024, 1024), sun.shadow.map && (sun.shadow.map.dispose(), sun.shadow.map = null);
  // with no effects the renderer does the film tone itself
  if (q < 1){ R.toneMapping = T.ACESFilmicToneMapping; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); }
  R.setPixelRatio(Math.min(DPR, q < 1 ? 1.25 : 1.5)); resize();
}

// the street (buildings, lamps, trees, landmarks) is one group that slides past the suitcase
const street = new T.Group(); scene.add(street);
const FAC = W.facades(street, 60);
const player = W.suitcase(); scene.add(player); player.userData.tilt.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(player.userData.shadow);
player.userData.skin(save.skin);

/* speed you can feel: streaks rushing past the lens, dust from the wheels, a wider lens when fast */
scene.add(cam);
const streaks = [], streakM = new T.MeshBasicMaterial({color:0xfff4e0, transparent:true, opacity:0, depthWrite:false, blending:T.AdditiveBlending, fog:false});
const streakGeo = new T.PlaneGeometry(.025, 2.6); streakGeo.rotateX(-Math.PI / 2);
for (let i = 0; i < 34; i++){ const m = new T.Mesh(streakGeo, streakM); const a = Math.random() * Math.PI * 2, r = 1.6 + Math.random() * 2.6;
  m.position.set(Math.cos(a) * r * 1.3, Math.sin(a) * r, -Math.random() * 30); m.rotation.z = 0; m.frustumCulled = false; m.renderOrder = 5; cam.add(m); streaks.push(m); }
const dustTex = W.canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const dust = []; for (let i = 0; i < 26; i++){ const sp = new T.Sprite(new T.SpriteMaterial({map:dustTex, color:0xd9cdb8, transparent:true, opacity:0, depthWrite:false})); sp.visible = false; scene.add(sp); dust.push({sp, t:9}); }
let camX = 0, camY = 0, baseFov = 60, dustK = 0, slowT = 0, slowK = .3, hitStop = 0, fovKick = 0, squash = 0, stretch = 0;
// the suitcase is alive: springs for the handle and the name tag, a lean into each lane change, a flip on every third jump
const spr = {h:0, hv:0, t:0, tv:0}; let flipT = .6, lean = 0, leanV = 0, flip = 0, flipOn = false, jumps = 0, jumpG = 30, bufT = 0, bufA = null, coyote = 0, wheelA = 0, prevVy = 0;
/* gold sparks when a coin is taken: one shared pool, no new objects while playing */
const sparkTex = W.canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,236,170,.9)'); g.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const sparks = []; let sparkK = 0; for (let i = 0; i < 48; i++){ const sp = new T.Sprite(new T.SpriteMaterial({map:sparkTex, transparent:true, depthWrite:false, blending:T.AdditiveBlending, fog:false})); sp.visible = false; scene.add(sp); sparks.push({sp, t:9, life:.4}); }
function sparkle(x, y, z, n, big){ for (let i = 0; i < n; i++){ const d = sparks[sparkK++ % sparks.length]; d.t = 0; d.life = .3 + Math.random() * .25; d.sp.visible = true;
  const a = Math.random() * Math.PI * 2, v = (big ? 3.5 : 2.2) + Math.random() * 1.5; d.sp.position.set(x, y, z); d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v + 1; d.vz = 1 + Math.random() * 2; d.s = big ? .5 : .32; } }
const flash = []; for (let i = 0; i < 6; i++){ const sp = new T.Sprite(new T.SpriteMaterial({map:sparkTex, transparent:true, depthWrite:false, blending:T.AdditiveBlending, fog:false})); sp.visible = false; scene.add(sp); flash.push({sp, t:9}); } let flashK = 0;
/* the crash: the suitcase bursts open and the clothes fly out */
const CLOTH = ['#ffffff', '#2f6fd6', '#e8483a', '#ffcf3a', '#f58fb8', '#2fae7a', '#111111', '#9b6bd6'];
const clothes = []; for (let i = 0; i < 16; i++){ const m = new T.Mesh(new T.BoxGeometry(i % 3 ? .34 : .22, .03, i % 3 ? .26 : .5), new T.MeshStandardMaterial({color:W.lin(CLOTH[i % CLOTH.length]), roughness:.85}));
  m.visible = false; m.castShadow = true; scene.add(m); clothes.push({m, v:new T.Vector3(), w:new T.Vector3()}); }
function burst(){ clothes.forEach((c, i) => { c.m.visible = true; c.m.position.set(px + (Math.random() - .5) * .4, py + .9, .1);
  const a = (i / clothes.length) * Math.PI * 2; c.v.set(Math.cos(a) * (2 + Math.random() * 2.5), 4 + Math.random() * 4, 1.5 + Math.random() * 3); c.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6); c.m.rotation.set(0, a, 0); }); }
function flashScreen(){ const f = $('rp-flash'); if (!f || reduce) return; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
let orbit = 0, revives = 0, reviveT = 0, reviveTimer = null;
function coinFlash(x, y, z){ const f = flash[flashK++ % flash.length]; f.t = 0; f.sp.visible = true; f.sp.position.set(x, y, z); }
function puff(x, y, z, n, col){ for (let i = 0; i < n; i++){ const d = dust[dustK++ % dust.length]; d.t = 0; d.life = .45 + Math.random() * .4; d.sp.visible = true; d.sp.material.color.set(col || 0xd9cdb8);
  d.sp.position.set(x + (Math.random() - .5) * .5, y + .1, z + .2); d.vx = (Math.random() - .5) * 1.5; d.vy = .6 + Math.random() * 1.2; d.vz = 2 + Math.random() * 3; } }

/* a tree or a planter is built from many small parts; merging the parts that share a material draws it in one go (looks the same, far lighter on a phone) */
function bake(g){
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), groups = new Map(), parts = [];
  g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.visible || Array.isArray(o.material) || o.userData.keep) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const n = geo.attributes.position.count; if (!geo.attributes.normal) geo.computeVertexNormals(); if (!geo.attributes.uv) geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    Object.keys(geo.attributes).forEach(k => { if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k); }); geo.morphAttributes = {}; geo.clearGroups();
    const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : ''); if (!groups.has(key)) groups.set(key, {m:o.material, cs:o.castShadow, rs:o.receiveShadow, geos:[]}); groups.get(key).geos.push(geo); parts.push(o); });
  if (parts.length < 2) return g;
  parts.forEach(o => o.parent.remove(o));
  groups.forEach(v => { const me = new T.Mesh(window.RPLIB.mergeGeometries(v.geos), v.m); me.castShadow = v.cs; me.receiveShadow = v.rs; g.add(me); });
  // empty groups left behind are dropped too
  const empty = []; g.traverse(o => { if (o !== g && !o.isMesh && o.children.length === 0) empty.push(o); }); empty.forEach(o => o.parent && o.parent.remove(o));
  return g;
}
/* pools: every object is built once and reused, so the game never stutters while it runs */
function pool(make, n, recv, parent){ const a = []; for (let i = 0; i < n; i++){ const o = make(); o.visible = false; if (recv) o.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); (parent || scene).add(o); a.push(o); } return a; }
let P = null, decos = [], decoS = 0, buildings = [], lamps = [], palms = [], trees = [], gateObj, landmarks = {};
function buildPools(){
  P = {barrier:pool(W.barrier, 16), sign:pool(W.sign, 12), car:pool(W.car, 16, 1), bus:pool(W.bus, 6, 1), coin:pool(W.coin, 160),
    magnet:pool(() => W.power('magnet'), 2), shield:pool(() => W.power('shield'), 2), jet:pool(() => W.power('jet'), 2)};
  buildings = pool(W.building, 60, 1, street).map(o => ({o, s:-1e9, side:1, free:true}));
  lamps = pool(W.lamp, 20, 0, street).map(o => ({o, s:-1e9, free:true}));
  palms = pool(() => bake(W.palm(1)), 18, 0, street).map(o => ({o, s:-1e9, free:true}));
  trees = pool(() => bake(W.tree()), 18, 0, street).map(o => ({o, s:-1e9, free:true}));
  let dk = 0; decos = pool(() => bake(W.deco(dk++)), 24, 0, street).map((o, i) => ({o, s:-1e9, free:true, k:i % 4}));
  gateObj = W.gate(); gateObj.visible = false; scene.add(gateObj);
  // only things that stand on the street cast a shadow (buildings, coins and sprites do not: cheaper and cleaner)
  const cast = o => o.traverse(m => { if (m.isMesh) m.castShadow = true; });
  ['barrier', 'sign', 'car', 'bus'].forEach(k => P[k].forEach(cast)); [lamps, palms, trees, decos].forEach(l => l.forEach(e => cast(e.o))); cast(gateObj);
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
  // sky, sun, fog and the reflections all come from the same photographed sky
  SKY.set(c); SKY.keep([c.mood, nextCity ? W.CITIES[nextCity].mood : c.mood]);
  const info = W.SKYINFO[c.mood];
  scene.fog.color.copy(W.lin(info ? info.horizon : c.sky[1])); R.setClearColor(scene.fog.color);
  scene.fog.near = c.night ? 50 : 80; scene.fog.far = c.night ? 230 : 300;
  // light from behind the player's shoulder, so the obstacles ahead are lit (the sun in the sky stays ahead)
  const el = Math.min(46, Math.max(info && info.sunEl != null ? info.sunEl : c.sun[0], 34)) * Math.PI / 180, az = c.sun[1] * Math.PI / 180;
  // mostly from the side, so the buildings throw long shadows across the street
  const sg = az < 0 ? -1 : 1;
  // at sunset and dusk the low sun comes down the street from behind instead, so the road glows gold
  const side = c.mood === 'sunset' || c.mood === 'dusk' ? .45 : 1, back = c.mood === 'sunset' || c.mood === 'dusk' ? 75 : 22;
  sun.position.set(sg * Math.cos(el) * 80 * side, Math.sin(el) * 80, Math.cos(el) * back).add(sun.target.position);
  sun.color.copy(W.lin(info && info.sunColor ? info.sunColor : c.sun[2])); sun.intensity = c.night ? .6 : (info && info.sunI ? info.sunI : c.sun[3]);
  fill.intensity = c.night ? 9 : 0;
  const top = W.lin(c.sky[0]), hor = W.lin(c.sky[1]);
  hemi.color.setRGB(1, 1, 1).lerp(top, c.night ? .45 : .22); hemi.groundColor.copy(W.lin(c.ground)).lerp(new T.Color(1, .92, .8), .4); hemi.intensity = c.night ? 1.2 : 1.15;
  Object.values(heroes).forEach(h => { h.visible = false; });
  if (!heroes[code]){
    const g = W.landmark(code), bb = new T.Box3().setFromObject(g), hgt = bb.max.y - bb.min.y, wid = Math.max(bb.max.x - bb.min.x, 1);
    const k = Math.min(120 / hgt, 210 / wid);
    g.traverse(o => { if (o.isMesh){ o.castShadow = false; const ms = [].concat(o.material).map(m => { const n = m.clone(); n.fog = false; if (n.color) n.color.lerp(hor, .22); return n; }); o.material = Array.isArray(o.material) ? ms : ms[0]; } });
    g.scale.setScalar(k); g.position.y = -bb.min.y * k - 2; if (g.userData.dim && g.userData.dim.rot) g.rotation.y = 0;
    hero.add(g); heroes[code] = g;
  }
  heroes[code].visible = true;
  road.set(c); groundM.color.copy(W.lin(c.ground));
  sea.visible = sand.visible = !!c.sea; if (c.sea){ sea.position.set(c.sea * 174, .02, -380); sand.position.set(c.sea * 10.6, .005, -380); }
  // buildings, lamps and palms: clear and lay out the new street up to the horizon
  buildings.forEach((b, i) => { b.o.visible = false; b.free = true; FAC.clear(i); }); lamps.forEach(l => { l.o.visible = false; l.free = true; }); palms.concat(trees, decos).forEach(p => { p.o.visible = false; p.free = true; });
  decoS = travel + 2;
  bS = [travel - 12, travel - 12]; lampS = travel - 10; palmS = travel - 6;
  Object.values(landmarks).forEach(l => { l.visible = false; });
  if (!landmarks[code]){ landmarks[code] = W.landmark(code); landmarks[code].traverse(o => { if (o.isMesh) o.receiveShadow = true; }); street.add(landmarks[code]); }
  const lm = landmarks[code], dim = lm.userData.dim, lside = c.sea ? (c.lm === 'lighthouse' || c.lm === 'windmill' ? c.sea : -c.sea) : 1;
  lm.visible = true; lm.scale.setScalar(1.25); lm.userData.s = travel + 120; lm.userData.side = lside;
  lm.userData.x = lside * (6.4 + dim.half * 1.25 + (c.sea === lside ? 3 : 1));
  lm.rotation.y = dim.rot ? (lside > 0 ? -Math.PI / 2 : Math.PI / 2) : (lside > 0 ? -.35 : .35); lm.position.set(lm.userData.x, 0, -lm.userData.s);
  fillStreet();
}

function fillStreet(){
  const c = W.CITIES[city];
  [-1, 1].forEach((side, i) => {
    if (c.sea === side) return;
    while (bS[i] < travel + 260){ const b = buildings.find(x => x.free); if (!b) break;
      const lm = landmarks[city]; if (lm && lm.userData.side === side){ const h = lm.userData.dim.len * .625 + 5; if (bS[i] > lm.userData.s - h - 6 && bS[i] < lm.userData.s + h){ bS[i] = lm.userData.s + h; continue; } }
      const w = W.styleBuilding(b.o, c, rnd), d = b.o.userData.depth, u = b.o.userData;
      b.free = false; b.o.visible = true; b.side = side; b.s = bS[i] + d / 2; b.x = side * (6.2 + w / 2 + rnd() * .6);
      b.o.position.set(b.x, 0, -b.s);
      FAC.decorate(buildings.indexOf(b), {x:b.x, z:-b.s, w, d, h:u.h, side, style:u.style, city:c, rnd});
      // the buildings stand wall to wall, like a real street, with a narrow alley now and then
      bS[i] += d + (rnd() < .14 ? 2.5 + rnd() * 2 : .05); }
  });
  while (lampS < travel + 240){ const l = lamps.find(x => x.free); if (!l) break; const side = (Math.round(lampS / 26) % 2) ? 1 : -1;
    l.free = false; l.o.visible = true; l.s = lampS; l.x = side * 4.45; l.o.rotation.y = side > 0 ? 0 : Math.PI; l.o.position.set(l.x, .17, -l.s);
    l.o.userData.bulb.material.emissiveIntensity = c.night ? 4 : 0; l.o.userData.pool.visible = !!c.night; lampS += 26; }
  // street furniture: hydrants, bins, benches and planters along the pavement
  while (decoS < travel + 200){ const k = Math.floor(rnd() * 4), d = decos.find(x => x.free && x.k === k) || decos.find(x => x.free); if (!d) break; const side = rnd() < .5 ? -1 : 1;
    if (c.sea === side && (d.k === 0 || d.k === 1)){ decoS += 3; continue; }
    d.free = false; d.o.visible = true; d.s = decoS; d.o.position.set(side * (d.k === 2 ? 5.75 : 5.6), .17, -d.s); d.o.rotation.y = d.k === 2 ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd() * 6; decoS += 9 + rnd() * 14; }
  const flora = c.palms ? palms : c.trees ? trees : null;
  if (flora) while (palmS < travel + 240){ const p = flora.find(x => x.free); if (!p) break; const side = (Math.round(palmS / 17) % 2) ? -1 : 1;
    p.free = false; p.o.visible = true; p.s = palmS; p.x = side * (c.sea === side ? 7 + rnd() * 3 : 5.4); p.o.rotation.y = rnd() * 6; p.o.position.set(p.x, .17, -p.s); palmS += 17; }
}

function clearObjs(){ objs.forEach(o => { o.o.visible = false; }); objs.length = 0; }
function place(kind, ln, s, extra){
  const o = take(kind); if (!o) return null; o.visible = true;
  const e = Object.assign({o, kind, lane:ln, s, y:0, v:0, len:(o.userData.len || .8), passed:false, overlap:false}, extra || {});
  if (kind === 'car'){ const c = W.CITIES[city]; o.userData.bodyM.color.copy(W.lin(e.v ? '#d8d2c8' : c.car)); o.userData.taxi.visible = !!c.taxi && !e.v; o.rotation.y = e.v ? Math.PI : 0; }
  objs.push(e); return e;
}
function coinLine(ln, s, n, y, arc){ for (let i = 0; i < n; i++){ const yy = arc ? y + Math.sin(i / (n - 1) * Math.PI) * 1.5 : y; place('coin', ln, s + i * 2.6, {y:yy, len:.6, b:i}); } }

/* one row of obstacles: there is always a way through */
/* the first run ever: a scripted street that teaches by doing. Time slows down at each new obstacle until the
   right swipe is made, a hit only wobbles through, and the run always reaches the first new city. */
let tutRun = false, teach = [], hintOn = '';
function scriptRows(){
  const b = cityStart;
  coinLine(0, b + 34, 6, .9); coinLine(1, b + 20, 5, .9);
  ['barrier', 'barrier', 'barrier'].forEach((k, l) => place(k, l, b + 70)); coinLine(0, b + 66, 4, .9, true);
  ['sign', 'sign', 'sign'].forEach((k, l) => place(k, l, b + 104)); coinLine(0, b + 100, 5, .55);
  place('car', 0, b + 140); place('car', 2, b + 140); coinLine(1, b + 134, 8, .9);
  coinLine(0, b + 168, 5, .9); place('magnet', 1, b + 176); [0, 1, 2].forEach(l => coinLine(l, b + 186, 8, .9));
  place('barrier', 0, b + 226); place('sign', 2, b + 240); coinLine(1, b + 222, 10, .9);
  place('jet', 1, b + 262);
  teach = [
    {s:b + 34, dir:'left', txt:'החליקו שמאלה', done:() => lane === 0},
    {s:b + 70, dir:'up', txt:'למעלה: קופצים', done:() => air && py > .3},
    {s:b + 104, dir:'down', txt:'למטה: מחליקים', done:() => slideT > 0},
    {s:b + 140, dir:'right', txt:'ימינה, לאמצע', done:() => lane === 1}];
  return b + 300;
}
function hint(t, dir){ const h = $('rp-hint'); if (!h || hintOn === t) return; hintOn = t; h.hidden = !t; if (t){ h.querySelector('b').textContent = t; h.dataset.dir = dir; } }
function tutStep(){
  const k = teach.find(x => !x.ok); if (!k){ hint(''); return; }
  if (k.done() && k.s - travel < 14){ k.ok = true; slowT = 0; hint(''); pop('מעולה!'); AU.play('power'); return; }
  if (k.s < travel - 1){ k.ok = true; slowT = 0; hint(''); return; }
  if (k.s - travel < 9){ slowT = .05; slowK = .22; hint(k.txt, k.dir); }
}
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
  revives = 0; orbit = 0; clothes.forEach(c => { c.m.visible = false; }); lane = 1; px = 0; py = 0; vy = 0; air = false; slideT = 0; lean = leanV = flip = 0; flipOn = false; jumps = 0; jumpG = 30; bufT = 0; bufA = null; coyote = 0; hitStop = slowT = 0; spr.h = spr.hv = spr.t = spr.tv = 0; shield = magnet = jet = invuln = 0; shake = 0; coinStreak = 0;
  player.userData.tilt.rotation.set(0, 0, 0); player.userData.wings.visible = false; player.userData.bubble.visible = false;
  route = planRoute(); applyCity('TLV'); setTarget(); rowS = 45;
}
function start(){
  AU.start(); reset(); perfSkip = 3; state = 'play'; save.runs++; mission('runs', 1); persist();
  show(null); $('rp-hud').hidden = false; updatePowers();
  tutRun = !save.tut; teach = []; hint('');
}
function tutorial(){
  const t = $('rp-tut'); t.hidden = false; t.dataset.step = '1';
  setTimeout(() => { t.dataset.step = '2'; }, 2600);
  setTimeout(() => { t.hidden = true; save.tut = true; persist(); }, 5400);
}
function die(){
  hint('');
  state = 'dead'; deadT = 0; shake = .5; if (!reduce){ hitStop = .12; slowT = .7; slowK = .25; } AU.play('crash'); buzz([60, 40, 90]);
  burst(); flashScreen(); const h = $('rp-hud'); h.classList.remove('jolt'); void h.offsetWidth; h.classList.add('jolt');
  setTimeout(() => { if (state === 'dead') (canRevive() ? offerRevive() : endRun()); }, reduce ? 300 : 1250);
}
/* a second chance: once a day it is free, otherwise it costs coins (more each time in the same run) */
const reviveCost = () => (save.freeRev !== today && revives === 0) ? 0 : 25 * Math.pow(2, revives - (save.freeRev === today ? 0 : 1));
const canRevive = () => revives < 3 && (reviveCost() === 0 || save.bank + runCoins >= reviveCost());
function offerRevive(){
  state = 'revive'; const c = reviveCost(), rem = Math.max(0, Math.ceil(cityEnd - travel));
  $('rp-r-title').textContent = rem < cityLen * .4 ? 'כל כך קרוב!' : 'עוד ניסיון?'; $('rp-r-sub').textContent = `עוד ${rem} מ׳ ונוחתים ב${W.CITIES[nextCity].he}`;
  $('rp-r-cost').textContent = c ? fmt(c) : 'חינם';
  $('rp-r-coin').hidden = !c;
  show('rp-revive'); const ring = $('rp-r-ring'); ring.classList.remove('run'); void ring.getBoundingClientRect(); ring.classList.add('run');
  clearTimeout(reviveTimer); reviveTimer = setTimeout(() => { if (state === 'revive') endRun(); }, 3600);
}
function doRevive(){
  if (state !== 'revive') return; clearTimeout(reviveTimer);
  const c = reviveCost(); if (c){ const fromRun = Math.min(runCoins, c); runCoins -= fromRun; save.bank -= c - fromRun; } else save.freeRev = today;
  revives++; persist(); show(null); $('rp-hud').hidden = false;
  // clear the street just ahead and give two safe seconds
  for (const o of objs) if (!o.dead && o.kind !== 'coin' && !POW[o.kind] && o.s - travel < 30){ o.o.visible = false; o.dead = true; }
  clothes.forEach(c => { c.m.visible = false; });
  player.userData.tilt.rotation.set(0, 0, 0); invuln = 2; py = Math.max(py, 0); vy = 0; air = true; slideT = 0; hitStop = slowT = 0;
  state = 'play'; perfSkip = 2; AU.play('power'); pop('ממשיכים!'); updatePowers();
}
function endRun(){
  clearTimeout(reviveTimer);
  save.bank += runCoins; mission('coins', runCoins); mission('cities', runCities);
  const best = score > save.best; if (best) save.best = Math.floor(score); save.bestCities = Math.max(save.bestCities, runCities); persist();
  gameOver(best);
}
// numbers that roll up instead of appearing
function countUp(el, to, ms){ if (reduce){ el.textContent = fmt(to); return; } const t0 = performance.now();
  const f = now => { const k = Math.min(1, (now - t0) / ms), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k); el.textContent = fmt(Math.round(to * e)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function gameOver(best){
  $('rp-hud').hidden = true;
  const rem = Math.max(0, Math.ceil(cityEnd - travel)), nc = W.CITIES[nextCity];
  const close = rem < cityLen * .4;
  $('rp-o-title').textContent = close ? 'כל כך קרוב!' : runCities ? `ביקרת ב־${runCities} ${runCities === 1 ? 'יעד' : 'יעדים'}` : 'נחיתת חירום!';
  $('rp-o-sub').textContent = close ? `עוד ${rem} מ׳ והיית נוחת ב${nc.he}.` : runCities ? `הנחיתה האחרונה: ${W.CITIES[city].he}. היעד הבא: ${nc.he}.` : `הגעת ל־${Math.floor((1 - rem / cityLen) * 100)}% מהדרך ל${nc.he}.`;
  countUp($('rp-o-score'), Math.floor(score), 900); countUp($('rp-o-coins'), runCoins, 700); $('rp-o-cities').textContent = runCities;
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
  // no pause: a white flash hides the swap, the run carries straight on into the new city and the pass slides over the top
  AU.play('gate'); buzz(30); flashScreen();
  const from = city, to = nextCity, isNew = !save.visited[to], c = W.CITIES[to];
  const b = $('rp-board');
  $('rp-b-from').textContent = from; $('rp-b-fromhe').textContent = W.CITIES[from].he; $('rp-b-to').textContent = to; $('rp-b-tohe').textContent = c.he;
  $('rp-b-stamp').hidden = !isNew; $('rp-b-stamp').style.setProperty('--sc', c.stamp); $('rp-b-stampc').textContent = to;
  $('rp-b-mult').textContent = `× ${runCities + 2}`;
  b.hidden = false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  if (isNew){ save.visited[to] = today; newStamps.push(to); setTimeout(() => AU.play('stamp'), 900); }
  runCities++; mult = 1 + runCities; if (tutRun){ save.tut = true; tutRun = false; hint(''); } persist();
  // the swap happens at once (behind the flash); the first obstacles of the new city come only after 70 m of open street
  clearObjs(); cityIdx++; cityStart = travel; applyCity(to); perfSkip = 3; setTarget(); rowS = travel + 70; hero.position.y = reduce ? 0 : -18;
  setTimeout(() => { b.hidden = true; }, reduce ? 1200 : 2300);
}

/* ---------------- Controls ---------------- */
function move(d){ const n = Math.max(0, Math.min(2, lane + d)); if (n === lane){ shake = .12; AU.play('bump'); return; } laneFrom = lane; lane = n; laneT = clock; leanV -= d * 2.2; }
// the jump always covers about 12 m of street and peaks at 1.7 m: a short snappy hop when fast, a floaty one when slow
function jump(){ if (jet) return false; if (!air || onRoof || coyote > 0){ const T2 = Math.max(.5, Math.min(.8, 12 / Math.max(1, speed))); jumpG = 8 * 1.7 / (T2 * T2); vy = 4 * 1.7 / T2; flipT = T2 * .85;
  air = true; onRoof = false; coyote = 0; slideT = 0; stretch = .14; jumps++; flipOn = jumps % 3 === 0 && !reduce && !objs.some(o => !o.dead && o.kind !== 'coin' && !POW[o.kind] && o.s - travel > 0 && o.s - travel < 15); flip = 0; AU.play('jump'); return true; } return false; }
function slide(){ if (jet) return false; if (air && !onRoof){ vy = -22; jumpG = 30; slideT = .7; } else { slideT = .75; AU.play('slide'); } return true; }
// a swipe a moment too early is remembered for 150 ms and done as soon as it is possible
function act(a){ const ok = a === 'up' ? jump() : a === 'down' ? slide() : (move(a === 'right' ? 1 : -1), true); if (!ok){ bufA = a; bufT = .15; } }
let sx = 0, sy = 0, swiped = true, pid = null;
stage.addEventListener('pointerdown', e => { if (state !== 'play') return; sx = e.clientX; sy = e.clientY; swiped = false; pid = e.pointerId; });
stage.addEventListener('pointermove', e => { if (pid !== e.pointerId || swiped || state !== 'play') return;
  const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 22) return; swiped = true;
  if (Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'right' : 'left'); else act(dy < 0 ? 'up' : 'down'); });
['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, () => { pid = null; }));
document.addEventListener('keydown', e => {
  const k = e.key;
  if (state === 'play'){
    if (k === 'ArrowLeft' || k === 'a') move(-1); else if (k === 'ArrowRight' || k === 'd') move(1);
    else if (k === 'ArrowUp' || k === 'w' || k === ' ') act('up'); else if (k === 'ArrowDown' || k === 's') act('down');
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
  if (o.kind === 'coin'){ const cx = o.mag ? o.mx : LX[o.lane]; coinFlash(cx, o.y, -(o.s - travel)); sparkle(cx, o.y, -(o.s - travel), 6); coinBump(); runCoins++; coinStreak++; coinStreakT = .6; AU.play('coin', coinStreak); score += 5 * mult; return; }
  AU.play('power'); buzz(25); mission('powers', 1);
  if (o.kind === 'magnet'){ magnet = 9; pop('מגנט מטבעות'); }
  if (o.kind === 'shield'){ shield = 1; pop('מחלקה ראשונה · מגן'); }
  if (o.kind === 'jet'){ jet = 5; air = true; slideT = 0; pop('טיסה ישירה'); }
  updatePowers();
}
function hit(o){
  if (invuln > 0 || jet > 0) return;
  if (tutRun && cityIdx === 0){ invuln = .8; o.o.visible = false; o.dead = true; leanV += 6; AU.play('bump'); buzz(30); pop('אוי! ממשיכים'); return; }
  if (shield){ shield = 0; invuln = 1; o.o.visible = false; o.dead = true; shake = .3; AU.play('bump'); buzz(40); pop('המגן הציל אותך'); updatePowers(); return; }
  die();
}
function step(dt){
  clock += dt;
  if (state === 'menu'){ speed = 7; travel += speed * dt; }
  if (state === 'play'){
    speed = (tutRun && cityIdx === 0 ? Math.min(13, 11 + travel * .005) : Math.min(27, 13.5 + cityIdx * 1.7 + (travel - cityStart) * .0025)) * (jet > 0 ? 1.3 : 1);
    travel += speed * dt; score += speed * dt * mult * .5;
    if (travel >= cityEnd) reachGate();
    if (tutRun && cityIdx === 0) tutStep();
    while (rowS < travel + 150 && rowS < cityEnd - 32) rowS = (tutRun && cityIdx === 0 && rowS < cityStart + 60) ? scriptRows() : makeRow(rowS);
    if (!gateObj.visible && cityEnd - travel < 170){ gateObj.visible = true; }
  }
  if (state === 'play' || state === 'menu') fillStreet();
  // the suitcase
  if (state === 'play' || state === 'menu' || state === 'trans'){
    px += (LX[lane] - px) * Math.min(1, dt * 15);
    if (jet > 0){ py += (5.4 - py) * Math.min(1, dt * 4); vy = 0; air = true; }
    else {
      vy -= (vy > 0 ? jumpG : Math.max(jumpG, 30)) * dt; py += vy * dt;
      const g = state === 'play' ? groundAt() : 0;
      if (py <= g){ if (air && vy < -4){ AU.play('land'); if (g > .5) mission('roofs', 1); squash = Math.min(.22, -vy * .016); puff(px, g, 0, 6); flipOn = false; flip = 0; } py = g; vy = 0; air = false; onRoof = g > .5; jumpG = 30; }
      else if (py > g + .05 && !air){ air = true; onRoof = false; coyote = .1; }
    }
    slideT = Math.max(0, slideT - dt); coyote = Math.max(0, coyote - dt);
    if (bufT > 0){ bufT -= dt; if (state === 'play' && bufA && !air){ const a = bufA; bufA = null; bufT = 0; act(a); } }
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
        if (near && lat < 1.1 && Math.abs(o.y - (py + .7)) < 1.5) collect(o);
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
          score += 50 * mult; pop(`כמעט! +${50 * mult}`); AU.play('close'); mission('close', 1); if (!reduce) hitStop = .06; sparkle(px + (o.lane < lane ? -.5 : .5), .8, 0, 8, true); buzz(12); }
      }
    }
    for (let i = objs.length - 1; i >= 0; i--){ const o = objs[i]; if (o.dead || o.s < travel - 12){ o.o.visible = false; objs.splice(i, 1); } }
  }
  if (state === 'dead' || state === 'revive'){ deadT += dt; }
  shake = Math.max(0, shake - dt);
}

/* place everything in the world relative to the suitcase (which stays at z = 0) */
function render(rdt, wdt){ rdt = rdt || .016; if (wdt == null) wdt = rdt;
  const z = s => -(s - travel);
  road.scroll(travel); hero.position.y += (0 - hero.position.y) * (1 - Math.exp(-rdt * 1.4)); SKY.tick(clock); SKY.follow(cam.position); street.position.z = travel;
  for (const o of objs){ if (o.dead) continue; const x = o.mag ? o.mx : LX[o.lane];
    o.o.position.set(x, o.y, z(o.s));
    if (o.kind === 'coin'){ o.o.rotation.y = clock * 3.2 + o.s * .4; if (!o.mag) o.o.position.y = o.y + Math.sin(clock * 4 - (o.b || 0) * .7) * .1; } else if (POW[o.kind]) o.o.position.y = o.y + Math.sin(clock * 3 + o.s) * .15; }
  buildings.forEach((b, i) => { if (!b.free && b.s < travel - 20){ b.free = true; b.o.visible = false; FAC.clear(i); } });
  for (const l of lamps) if (!l.free && l.s < travel - 10){ l.free = true; l.o.visible = false; }
  for (const p of palms.concat(trees, decos)) if (!p.free && p.s < travel - 10){ p.free = true; p.o.visible = false; }
  const lm = landmarks[city];
  if (lm){ if (lm.userData.s < travel - 60){ lm.userData.s += 300; lm.position.z = -lm.userData.s; }
    if (lm.userData.spin) lm.userData.spin.rotation.z = clock * .8; }
  if (gateObj.visible) gateObj.position.set(0, 0, z(cityEnd));
  // suitcase
  const u = player.userData, sliding = slideT > 0 && !air;
  player.position.set(px, py, 0);
  // lean: a spring pushed by each lane change, so the bag tips into the turn and settles (no camera roll)
  if (wdt > 0){ const kk = Math.min(wdt, .033); leanV += (-lean * 160 - leanV * 16) * kk; lean += leanV * kk;
    // handle and tag: they lag behind the bag's motion and swing back
    const acc = (vy - prevVy) / Math.max(wdt, .001); prevVy = vy;
    spr.hv += (-spr.h * 220 - spr.hv * 14 - (air ? 0 : 0) + acc * .02 + leanV * 1.5) * kk; spr.h += spr.hv * kk;
    spr.tv += (-spr.t * 60 - spr.tv * 3 + leanV * 4 + acc * .03 + Math.sin(clock * 9) * (state === 'play' && !air ? 2 : 0)) * kk; spr.t += spr.tv * kk;
    wheelA -= (state === 'play' || state === 'menu' ? speed : 0) * wdt / .05; }
  u.tilt.rotation.z = Math.max(-.32, Math.min(.32, lean * .5)) + (px - LX[lane]) * .08;
  u.tilt.rotation.y = Math.max(-.2, Math.min(.2, lean * .3));
  if (flipOn && air){ flip = Math.min(1, flip + wdt / flipT); if (flip >= 1){ flipOn = false; flip = 0; u.tilt.rotation.x += Math.PI * 2; } }
  const flipX = flipOn ? -Math.PI * 2 * (1 - Math.pow(1 - flip, 3)) : 0;
  u.tilt.rotation.x += ((sliding ? -1.42 : (air ? -vy * .02 : 0)) + flipX - u.tilt.rotation.x) * (flipOn && air ? 1 : .3);
  if (state === 'dead' || state === 'revive' || state === 'over'){ u.tilt.rotation.x = -Math.min(1.6, deadT * 5); u.tilt.rotation.y = Math.min(deadT, .7) * 3; }
  u.handle.rotation.x = Math.max(-.5, Math.min(.5, spr.h)); u.handle.rotation.z = Math.max(-.3, Math.min(.3, -leanV * .02));
  u.tagP.rotation.x = Math.max(-.9, Math.min(.9, spr.t)); u.tagP.rotation.z = Math.max(-.6, Math.min(.6, spr.t * .6));
  for (const w of u.wheels) w.rotation.x = wheelA;
  u.bubble.material.uniforms.uT.value = clock;
  u.bag.position.y = .72 + (!air && !sliding && state !== 'dead' ? Math.abs(Math.sin(clock * 28)) * .018 : 0);
  u.wings.visible = jet > 0; u.bubble.visible = shield > 0; u.bag.visible = !(invuln > 0 && invuln < 50 && state === 'play' && Math.floor(clock * 16) % 2 === 0);
  u.shadow.position.set(px, groundAt0() + .03, 0); u.shadow.scale.setScalar(Math.max(.35, 1 - (py - groundAt0()) * .18));
  // camera
  // a calm camera: it glides after the suitcase instead of copying every move (only a crash shakes it, briefly)
  const sh = state === 'dead' && shake > 0 && !reduce ? Math.sin(clock * 40) * shake * .25 : 0;
  const portrait = cam.aspect < .9, k = 1 - Math.exp(-rdt * 4);
  camX += (px * .3 - camX) * k; camY += (py * .22 - camY) * k;
  // after a crash the camera swings gently round the suitcase and moves in (a slow move, never a shake)
  const crashed = state === 'dead' || state === 'revive' || (state === 'over' && orbit > 0);
  orbit += ((crashed && !reduce ? 1 : 0) - orbit) * (1 - Math.exp(-rdt * (crashed ? 1.6 : 6)));
  const ca = orbit * .44, dz = (portrait ? 7.1 : 6.6) * (1 - orbit * .3), dy = (portrait ? 3.5 : 3.2) - orbit * 1.1;
  cam.position.set(camX + sh + Math.sin(ca) * dz, dy + camY, Math.cos(ca) * dz);
  cam.lookAt(camX * .9 * (1 - orbit) + px * orbit, (portrait ? 1.6 : 1.35) * (1 - orbit) + .7 * orbit + camY * .6, -14 * (1 - orbit));
  if (quality >= 1){ grade.saturation = .12 - orbit * .45; vig.darkness = .42 + orbit * .22; }
  // a wider lens as the speed builds (and a punch on boosts and near misses)
  const fast = state === 'play' ? Math.max(0, Math.min(1, (speed - 13.5) / 13)) : 0;
  const fovT = baseFov + fast * 2.5 + (jet > 0 ? 2 : 0);
  if (Math.abs(cam.fov - fovT) > .05){ cam.fov += (fovT - cam.fov) * .12; cam.updateProjectionMatrix(); }
  fovKick *= .9;
  streakM.opacity = 0; streakM.visible = false;
  const sv = speed * 2.2 * rdt;
  for (const m of streaks){ m.position.z += sv; if (m.position.z > 2){ m.position.z = -26 - Math.random() * 6; const a = Math.random() * Math.PI * 2, r = 1.6 + Math.random() * 2.6; m.position.x = Math.cos(a) * r * 1.3; m.position.y = Math.sin(a) * r; } }
  // wheel dust while rolling on the ground

  for (const d of dust){ if (d.t > d.life) { d.sp.visible = false; continue; } d.t += rdt; const k = d.t / d.life;
    d.sp.position.x += d.vx * rdt; d.sp.position.y += d.vy * rdt; d.sp.position.z += d.vz * rdt; d.sp.material.opacity = (1 - k) * .35; d.sp.scale.setScalar(.25 + k * .9); }
  for (const d of sparks){ if (d.t > d.life){ d.sp.visible = false; continue; } d.t += rdt; const k = d.t / d.life;
    d.vy -= 9 * rdt; d.sp.position.x += d.vx * rdt; d.sp.position.y += d.vy * rdt; d.sp.position.z += d.vz * rdt; d.sp.material.opacity = 1 - k; d.sp.scale.setScalar(d.s * (1 - k * .6)); }
  for (const c of clothes){ if (!c.m.visible) continue; c.v.y -= 14 * wdt; c.m.position.addScaledVector(c.v, wdt); c.m.rotation.x += c.w.x * wdt; c.m.rotation.y += c.w.y * wdt; c.m.rotation.z += c.w.z * wdt;
    if (c.m.position.y < .03){ c.m.position.y = .03; c.v.multiplyScalar(.4); c.v.y = Math.abs(c.v.y) * .3; c.w.multiplyScalar(.5); } }
  for (const f of flash){ if (f.t > .22){ f.sp.visible = false; continue; } f.t += rdt; const k = f.t / .22; f.sp.material.opacity = (1 - k) * .9; f.sp.scale.setScalar(.6 + k * 1.4); }
  const dk = Math.pow(.82, wdt * 60); squash *= dk; stretch *= Math.pow(.86, wdt * 60);
  const sy = 1 - squash + stretch; u.bag.scale.set(1 + squash * .45 - stretch * .35, sy, 1 + squash * .45 - stretch * .35);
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
function coinBump(){ const e = $('rp-coins'); if (!e) return; const b = e.parentElement || e; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
function pop(t){ const p = $('rp-pop'); p.textContent = t; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 1100); }
let toastT;
function toast(t){ const el = $('rp-toast'); el.textContent = t; el.hidden = false; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.hidden = true; }, 300); }, 2600); }

const screens = ['rp-menu', 'rp-over', 'rp-pausep', 'rp-revive'];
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
  else if (act === 'revive') doRevive();
  else if (act === 'norevive'){ if (state === 'revive') endRun(); }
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
function resize(){ const w = stage.clientWidth, h = stage.clientHeight; R.setSize(w, h, false); composer.setSize(w, h); cam.aspect = w / h; baseFov = cam.aspect < .7 ? 70 : cam.aspect < 1.1 ? 62 : 54; cam.fov = baseFov; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
let last = performance.now();
// watch the frame time while playing; a slow phone gets lighter graphics instead of a choppy game
let perfT = 0, perfN = 0, perfSum = 0;
// the first seconds of a run are skipped (shaders and textures still settling), and only two slow stretches in a row count
let perfSkip = 3, perfBad = 0;
function perf(dt){ if (HQ || state !== 'play' || quality === 0) return; if (perfSkip > 0){ perfSkip -= dt; return; } perfT += dt; perfN++; perfSum += dt;
  if (perfT > 2.5){ const avg = perfSum / perfN; perfT = perfN = perfSum = 0; perfBad = avg > .027 ? perfBad + 1 : 0; if (perfBad >= 2){ perfBad = 0; setQuality(quality - 1); } } }
function loop(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  // hit-stop (the world holds still for a few frames) and slow motion: the feel comes from time, not from shaking the camera
  let sdt = dt; if (hitStop > 0){ hitStop -= dt; sdt = 0; } else if (slowT > 0){ slowT -= dt; sdt = dt * slowK; }
  if (state !== 'pause' && state !== 'boot') step(state === 'trans' ? 0 : sdt);
  if (state === 'trans'){ clock += dt; }
  if (state !== 'boot'){ render(dt, state === 'pause' ? 0 : sdt); if (state === 'play') hud();
    if (quality >= 1) composer.render(dt); else R.render(scene, cam);
    perf(dt); }
  requestAnimationFrame(loop);
}
function boot(){
  buildPools(); reset(); resize(); muteIcon(); show('rp-menu');
  document.body.classList.add('ready');
  if (dailyMsg) setTimeout(() => toast(dailyMsg), 600);
  // warm up: draw every pooled object once (hidden from view) so no shader or texture loads in the middle of a run
  const hidden = []; scene.traverse(o => { if (!o.visible && o !== scene){ hidden.push(o); o.visible = true; } });
  const warm = []; Object.values(P).forEach(list => list.forEach(o => { warm.push([o, o.position.clone()]); o.position.set(0, 1, -6); }));
  R.compile(scene, cam); render(.016); composer.render(.016);
  warm.forEach(([o, p]) => o.position.copy(p)); hidden.forEach(o => { o.visible = false; });
}
const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
// the scanned street objects load first (a few MB, stored on the phone after the first visit)
const loading = document.createElement('p'); loading.className = 'rp-loading'; loading.textContent = 'בונים את העולם…'; stage.appendChild(loading);
const modelsReady = W.loadModels(['street_lamp_01', 'fire_hydrant', 'concrete_road_barrier', 'metal_trash_can', 'modular_street_seating', 'potted_plant_01', 'tree_small_02'],
  k => { loading.textContent = 'בונים את העולם… ' + Math.round(k * 100) + '%'; });
Promise.all([fontsReady, modelsReady]).then(() => { loading.remove(); boot(); requestAnimationFrame(loop); });
// local testing only (never on the live site): skip to a city, to the gate, or play without crashing
if (location.hostname === 'localhost') window.__rp = {dbg: () => ({sun, scene, R, cam, composer}), q(n){ setQuality(n); }, city(c){ applyCity(c); }, gate(){ travel = cityEnd - 3; }, god(){ invuln = 1e9; }, state: () => ({state, city, travel, score, runCities, objs:objs.length}), look: () => ({lane, py, travel, o: objs.filter(o => !o.dead && o.s > travel - 2 && o.s < travel + 40).map(o => ({k:o.kind, l:o.lane, d:o.s - travel, len:o.len, v:o.v}))}), key(k){ document.dispatchEvent(new KeyboardEvent('keydown', {key:k})); }};
})();
