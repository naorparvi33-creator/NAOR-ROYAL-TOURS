/* NAOR ROYAL TOURS · ROYAL PACK: the world.
   The cities (colours, sky, landmark), the buildings, the street objects and the suitcase.
   This file only builds things and hands them to game.js, which moves them. */
window.RPW = (function(){
const T = THREE;
const lin = h => new T.Color(h).convertSRGBToLinear();
const cache = {};
function mat(hex, o){
  o = o || {};
  const key = hex + '|' + (o.e || '') + '|' + (o.ei || '') + '|' + (o.side || '') + '|' + (o.op || '');
  if (!cache[key]){
    const m = new T.MeshLambertMaterial({color:lin(hex)});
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
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }

/* ---------------- Cities ----------------
   sky: top and horizon colour. bld: building colours. win: window light. night: lights on.
   car: car colour. sea: the side that opens to the sea (-1 left, 1 right). */
const CITIES = {
  TLV:{he:'תל אביב', en:'TEL AVIV', sky:['#4f9fd8','#ffe1bd'], ground:'#d9c4a0', road:'#55514d', side:'#e8dcc8', bld:['#f1ece3','#e3d9c9','#cfd6d9','#f6efe2'], hb:[8,22], win:'#ffd9a0', car:'#f2f2f0', palms:true, sea:-1, lm:'azrieli', stamp:'#1f6fb2'},
  ATH:{he:'אתונה', en:'ATHENS', sky:['#2f8fdc','#e6f4ff'], ground:'#d8c9a7', road:'#5a5650', side:'#efe8da', bld:['#f7f4ee','#f1ebe0','#e9e2d4'], hb:[5,11], win:'#ffe3b0', car:'#ffffff', accent:'#1f5fa8', lm:'parthenon', stamp:'#1f5fa8'},
  RHO:{he:'רודוס', en:'RHODES', sky:['#1c95d1','#d8f3ff'], ground:'#e3d2aa', road:'#5c5752', side:'#f4ede0', bld:['#f8f6f0','#efe6d2','#dbe9ef'], hb:[4,9], win:'#ffe3b0', car:'#f4f4f4', accent:'#1d74b8', sea:1, palms:true, lm:'windmill', stamp:'#0f8fb4'},
  FCO:{he:'רומא', en:'ROME', sky:['#e98a4f','#ffe0b0'], ground:'#cfa877', road:'#5d4f45', side:'#e6cfa8', bld:['#d9893f','#c96b3c','#e8b46a','#d7a26a'], hb:[7,15], win:'#ffd18a', car:'#f3efe6', roof:'#a94f2c', lm:'colosseum', stamp:'#a8432a'},
  PRG:{he:'פראג', en:'PRAGUE', sky:['#5b4a7a','#f4b58c'], ground:'#a99a86', road:'#4a4540', side:'#cfc2ae', bld:['#ecd0a8','#d98c6b','#e9e0c8','#c9a87e'], hb:[8,14], win:'#ffcc80', car:'#d8d2c8', roof:'#b9502e', lm:'tyn', stamp:'#7a3e8a'},
  BUD:{he:'בודפשט', en:'BUDAPEST', sky:['#0b1330','#3b3466'], ground:'#2b2a33', road:'#25242a', side:'#3e3b44', bld:['#4a4250','#5a4e45','#3d3a48'], hb:[8,16], win:'#ffc86e', night:true, car:'#e0d8c8', lm:'parliament', stamp:'#c2862e'},
  DXB:{he:'דובאי', en:'DUBAI', sky:['#e9a35c','#fde6c0'], ground:'#e4c48e', road:'#5d5650', side:'#ecd9b6', bld:['#9fbdd0','#c9d8e0','#e8dcc6','#7f9fb6'], hb:[16,40], win:'#fff0c8', car:'#ffffff', palms:true, lm:'burj', stamp:'#c48a2c'},
  LHR:{he:'לונדון', en:'LONDON', sky:['#7f8d9b','#d7dde2'], ground:'#6f7a6a', road:'#3e4044', side:'#a9a49a', bld:['#8a4b3a','#b9a48a','#9a9a96','#6e3b30'], hb:[9,18], win:'#ffd9a0', car:'#1b1b1d', bus:true, lm:'bigben', stamp:'#b3261e'},
  BER:{he:'ברלין', en:'BERLIN', sky:['#5f93c8','#e3ecf2'], ground:'#8f9a84', road:'#46484b', side:'#c8c6c0', bld:['#d9d6cf','#b9b5ad','#e8e4dc','#a7a29a'], hb:[10,18], win:'#ffe0a8', car:'#f0c52e', lm:'brandenburg', stamp:'#3a3a3a'},
  LCA:{he:'לרנקה', en:'LARNACA', sky:['#2b9fd9','#e9f7ff'], ground:'#ead7ae', road:'#5c5650', side:'#f2e6cc', bld:['#f4ead8','#e8d7b8','#f8f2e8'], hb:[4,10], win:'#ffe3b0', car:'#ffffff', sea:-1, palms:true, lm:'lighthouse', stamp:'#2b8a6e'},
  JFK:{he:'ניו יורק', en:'NEW YORK', sky:['#060a1c','#2b2450'], ground:'#26252c', road:'#1f1e23', side:'#3a3840', bld:['#2e3442','#3c3a44','#4a4650','#262a36'], hb:[22,48], win:'#ffd890', night:true, car:'#f7c21b', taxi:true, lm:'empire', stamp:'#d4a017'},
  BAK:{he:'באקו', en:'BAKU', sky:['#12091f','#4b1f3c'], ground:'#2c2530', road:'#211d25', side:'#3b3340', bld:['#3e3546','#4b4050','#35303c'], hb:[8,18], win:'#ffb36b', night:true, car:'#e8e2da', lm:'flames', stamp:'#d0562b'}
};
const ORDER = ['ATH','RHO','FCO','PRG','BUD','DXB','LHR','BER','LCA','JFK','BAK'];

/* ---------------- Landmarks ---------------- */
function palm(scale){
  const g = new T.Group(), trunk = mat('#8a6a48'), leaf = mat('#3f7a3a');
  for (let i = 0; i < 6; i++){ const s = cyl(g, .2 - i * .015, .24 - i * .015, 1.3, 7, trunk, Math.sin(i * .35) * .35 * i / 5, .65 + i * 1.2, 0); s.rotation.z = -.06 * i; }
  for (let i = 0; i < 7; i++){
    const f = new T.Group(); f.position.set(.6, 7.3, 0); f.rotation.y = i / 7 * Math.PI * 2; g.add(f);
    const l = box(f, 3, .08, .7, leaf, 1.4, -.35, 0); l.rotation.z = -.38;
  }
  g.scale.setScalar(scale || 1); return g;
}
function prism(w, h, d, m){ const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const geo = new T.ExtrudeGeometry(s, {depth:d, bevelEnabled:false}); geo.translate(0, 0, -d / 2); return new T.Mesh(geo, m); }
function windowsTex(light, night){
  return canvasTex(128, 128, (c) => { c.fillStyle = night ? '#1a1820' : '#ffffff'; c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++){ const on = night && Math.random() < .55;
      c.fillStyle = on ? light : (night ? '#2a2a34' : '#8a97a3'); c.fillRect(6 + x * 20, 6 + y * 15, 12, 9); } });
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
    const m = new T.MeshLambertMaterial({map:tex, side:T.DoubleSide});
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
    const fm = new T.MeshLambertMaterial({map:face, emissive:lin('#fff2c8'), emissiveIntensity:.25, transparent:true});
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

/* ---------------- Buildings ---------------- */
function building(){
  const g = new T.Group();
  const day = windowsTex('#000', false), nightT = windowsTex('#ffffff', true);
  [day, nightT].forEach(t => { t.wrapS = t.wrapT = T.RepeatWrapping; });
  const m = new T.MeshLambertMaterial({map:day, emissiveMap:nightT, emissive:new T.Color(0)});
  const geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const body = new T.Mesh(geo, m); g.add(body);
  const roofM = new T.MeshLambertMaterial({color:0x993322});
  const roof = new T.Mesh(new T.ConeGeometry(.75, .5, 4), roofM); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.userData = {body, roof, m, day, nightT, roofM};
  return g;
}
function styleBuilding(b, city, rnd){
  const u = b.userData, w = 4 + rnd() * 4, d = 5 + rnd() * 5, h = city.hb[0] + rnd() * (city.hb[1] - city.hb[0]);
  u.body.scale.set(w, h, d);
  u.m.color.copy(lin(city.bld[Math.floor(rnd() * city.bld.length)]));
  u.m.map = city.night ? u.nightT : u.day;
  u.m.emissive.copy(city.night ? lin(city.win) : new T.Color(0)); u.m.emissiveIntensity = city.night ? .85 : 0;
  [u.day, u.nightT].forEach(t => t.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 4))));
  u.m.needsUpdate = true;
  u.roof.visible = !!city.roof; if (city.roof){ u.roofM.color.copy(lin(city.roof)); u.roof.scale.set(w * .98, h * .12 + 1.6, d * .98); u.roof.position.y = h + (h * .12 + 1.6) * .25; }
  b.userData.depth = d; return w;
}

/* ---------------- Street objects ---------------- */
function stripes(a, b){ return canvasTex(128, 32, (c) => { for (let i = 0; i < 8; i++){ c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(i * 20 - 10, 32); c.lineTo(i * 20 + 6, 0); c.lineTo(i * 20 + 26, 0); c.lineTo(i * 20 + 10, 32); c.fill(); } }); }
function barrier(){
  const g = new T.Group(), post = mat('#d8d2c6');
  const sm = new T.MeshLambertMaterial({map:stripes('#c23a2e', '#fbf6ec')});
  [-.85, .85].forEach(x => box(g, .14, 1, .14, post, x, .5, 0));
  box(g, 1.95, .32, .12, sm, 0, .82, 0); box(g, 1.95, .26, .12, sm, 0, .38, 0);
  g.userData = {kind:'barrier', top:.98, len:.4}; return g;
}
let bannerTex;
function sign(){
  const g = new T.Group(), post = mat('#2a2420');
  bannerTex = bannerTex || canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#100d0a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8c690'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#e8c690'; c.textAlign = 'center'; c.font = '700 64px "Bodoni Moda", Georgia, serif'; c.fillText('NAOR ROYAL', w / 2, 88);
    c.font = '600 28px "IBM Plex Mono", monospace'; c.fillStyle = '#d8aa76'; c.fillText('T O U R S', w / 2, 128); });
  [-1.05, 1.05].forEach(x => box(g, .12, 2.7, .12, post, x, 1.35, 0));
  box(g, 2.16, 1.3, .14, new T.MeshLambertMaterial({map:bannerTex, emissive:lin('#3a2a14'), emissiveIntensity:.4}), 0, 1.75, 0);
  g.userData = {kind:'sign', low:1.08, len:.3}; return g;
}
function car(){
  const g = new T.Group(), bodyM = new T.MeshLambertMaterial({color:0xffffff}), glass = mat('#1d2a33'), tyre = mat('#121212');
  box(g, 1.75, .72, 3.6, bodyM, 0, .62, 0);
  box(g, 1.5, .56, 1.9, glass, 0, 1.25, .1);
  box(g, 1.52, .08, 1.9, bodyM, 0, 1.55, .1);
  [[-.82, 1.15], [.82, 1.15], [-.82, -1.15], [.82, -1.15]].forEach(([x, z]) => { const w = cyl(g, .34, .34, .26, 14, tyre, x, .34, z); w.rotation.z = Math.PI / 2; });
  const lamp = mat('#fff5d6', {e:'#fff0b0', ei:1}), red = mat('#ff3a2a', {e:'#ff2a1a', ei:.8});
  [-.6, .6].forEach(x => { box(g, .36, .14, .05, lamp, x, .78, 1.81); box(g, .36, .12, .05, red, x, .78, -1.81); });
  const taxi = box(g, .6, .2, .3, mat('#fff4c8', {e:'#ffd75a', ei:.7}), 0, 1.69, .1);
  g.userData = {kind:'car', top:1.6, len:3.6, bodyM, taxi}; return g;
}
function bus(){
  const g = new T.Group(), red = mat('#c0262a'), glass = mat('#1d2a33'), tyre = mat('#121212');
  box(g, 2, 2.9, 8.6, red, 0, 1.75, 0);
  [1.1, 2.4].forEach(y => { box(g, 2.02, .55, 7.6, glass, 0, y, 0); });
  box(g, 1.7, .9, .05, glass, 0, 2.3, 4.31);
  [[-.95, 3], [.95, 3], [-.95, -3], [.95, -3]].forEach(([x, z]) => { const w = cyl(g, .45, .45, .3, 14, tyre, x, .45, z); w.rotation.z = Math.PI / 2; });
  g.userData = {kind:'bus', top:3.2, len:8.6}; return g;
}
let coinGeo, coinMat;
function coin(){
  coinGeo = coinGeo || new T.CylinderGeometry(.34, .34, .08, 22);
  coinMat = coinMat || new T.MeshLambertMaterial({color:lin('#f2c94c'), emissive:lin('#b8801e'), emissiveIntensity:.55});
  const m = new T.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; const g = new T.Group(); g.add(m); return g;
}
const ICON = {
  magnet(c){ c.lineCap = 'round'; c.strokeStyle = '#d23b2f'; c.lineWidth = 22; c.beginPath(); c.arc(64, 58, 30, Math.PI, 0, true); c.stroke(); c.beginPath(); c.moveTo(34, 58); c.lineTo(34, 92); c.moveTo(94, 58); c.lineTo(94, 92); c.stroke(); c.strokeStyle = '#f4f1ea'; c.lineWidth = 22; c.beginPath(); c.moveTo(34, 86); c.lineTo(34, 100); c.moveTo(94, 86); c.lineTo(94, 100); c.stroke(); },
  shield(c){ c.fillStyle = '#e8c690'; c.beginPath(); c.moveTo(24, 90); c.lineTo(18, 40); c.lineTo(42, 62); c.lineTo(64, 28); c.lineTo(86, 62); c.lineTo(110, 40); c.lineTo(104, 90); c.closePath(); c.fill(); c.fillStyle = '#b07a45'; c.fillRect(24, 92, 80, 12); },
  jet(c){ c.fillStyle = '#fffcf7'; c.beginPath(); c.moveTo(64, 14); c.quadraticCurveTo(74, 30, 72, 52); c.lineTo(112, 74); c.lineTo(112, 84); c.lineTo(72, 72); c.lineTo(70, 98); c.lineTo(84, 108); c.lineTo(84, 114); c.lineTo(64, 108); c.lineTo(44, 114); c.lineTo(44, 108); c.lineTo(58, 98); c.lineTo(56, 72); c.lineTo(16, 84); c.lineTo(16, 74); c.lineTo(56, 52); c.quadraticCurveTo(54, 30, 64, 14); c.fill(); }
};
function power(kind){
  const tex = canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,190,.95)'); gr.addColorStop(.62, 'rgba(176,122,69,.9)'); gr.addColorStop(1, 'rgba(176,122,69,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); c.save(); c.translate(64, 64); c.scale(.62, .62); c.translate(-64, -64); ICON[kind](c); c.restore(); });
  const s = new T.Sprite(new T.SpriteMaterial({map:tex, depthWrite:false})); s.scale.set(1.3, 1.3, 1); const g = new T.Group(); g.add(s); g.userData = {kind}; return g;
}
function gate(){
  const g = new T.Group(), gold = mat('#e8c690', {e:'#9a6a28', ei:.5});
  [-5.2, 5.2].forEach(x => { box(g, .8, 7.5, .8, gold, x, 3.75, 0); box(g, 1.2, .5, 1.2, gold, x, 7.6, 0); });
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 192;
  const tex = new T.CanvasTexture(tc); tex.encoding = T.sRGBEncoding;
  const board = box(g, 11.2, 2, .4, new T.MeshLambertMaterial({map:tex, emissive:lin('#ffffff'), emissiveMap:tex, emissiveIntensity:.55}), 0, 8.6, 0);
  const glowTex = canvasTex(64, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,226,160,0)'); gr.addColorStop(1, 'rgba(255,226,160,.55)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 256); });
  const glow = new T.Mesh(new T.PlaneGeometry(9.6, 7.4), new T.MeshBasicMaterial({map:glowTex, transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending}));
  glow.position.y = 3.7; g.add(glow);
  g.userData = {kind:'gate', label(code){ const c = tc.getContext('2d'), city = CITIES[code]; c.fillStyle = '#100d0a'; c.fillRect(0, 0, 1024, 192);
    c.strokeStyle = '#e8c690'; c.lineWidth = 8; c.strokeRect(10, 10, 1004, 172); c.fillStyle = '#e8c690'; c.textAlign = 'center';
    c.font = '700 96px "Frank Ruhl Libre", Georgia, serif'; c.direction = 'rtl'; c.fillText('✈ ' + city.he, 512, 118);
    c.font = '600 32px "IBM Plex Mono", monospace'; c.direction = 'ltr'; c.fillStyle = '#d8aa76'; c.fillText('GATE ' + code + ' · ' + city.en, 512, 164); tex.needsUpdate = true; }};
  return g;
}
function lamp(){ const g = new T.Group(), p = mat('#2b2622'); box(g, .14, 5, .14, p, 0, 2.5, 0); box(g, 1.2, .1, .12, p, -.55, 4.95, 0);
  const bulb = box(g, .4, .14, .3, new T.MeshLambertMaterial({color:0xfff2d0, emissive:lin('#ffdd99'), emissiveIntensity:0}), -1.05, 4.86, 0); g.userData = {bulb}; return g; }

/* ---------------- The suitcase ---------------- */
const SKINS = {
  caramel:{he:'קרמל', body:'#b07a45', band:'#2a1d13', price:0},
  cream:{he:'בז׳ שמנת', body:'#e2d0b0', band:'#7a5531', price:250},
  black:{he:'שחור', body:'#1d1916', band:'#c9a066', price:600},
  white:{he:'לבן', body:'#f7f4ef', band:'#b07a45', price:1200},
  gold:{he:'זהב רויאל', body:'#e2b456', band:'#100d0a', price:2500, shine:true}
};
function suitcase(){
  const root = new T.Group(), tilt = new T.Group(); root.add(tilt);
  const bodyM = new T.MeshPhongMaterial({color:0xffffff, shininess:60, specular:0x332211}), bandM = new T.MeshLambertMaterial({color:0x222222});
  const metal = new T.MeshPhongMaterial({color:lin('#d9d2c6'), shininess:90, specular:0x888888}), rub = mat('#151210'), gold = new T.MeshPhongMaterial({color:lin('#e2bd84'), shininess:80, specular:0x775522});
  const bag = new T.Group(); bag.position.y = .72; tilt.add(bag);
  box(bag, .92, 1.18, .52, bodyM, 0, 0, 0);
  box(bag, .95, 1.21, .1, bandM, 0, 0, 0);
  [-.26, 0, .26].forEach(x => { box(bag, .05, .9, .54, bodyM, x, 0, 0); });
  box(bag, .2, .2, .02, gold, 0, .4, .27);
  [-.26, .26].forEach(x => box(bag, .05, .5, .05, metal, x, .84, -.14)); box(bag, .62, .07, .07, rub, 0, 1.09, -.14);
  const carry = new T.Mesh(new T.TorusGeometry(.14, .03, 8, 16, Math.PI), rub); carry.position.set(0, .6, .05); bag.add(carry);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => { const w = cyl(bag, .07, .07, .06, 12, rub, sx * .32, -.66, sz * .18); w.rotation.z = Math.PI / 2; });
  const tag = box(bag, .22, .13, .01, mat('#f5ebdb'), .2, .62, .12); tag.rotation.z = -.3;
  const wings = new T.Group(); wings.visible = false; bag.add(wings);
  const wm = mat('#fffcf7'); [-1, 1].forEach(s => { const w = box(wings, .9, .05, .34, wm, s * .9, .05, 0); w.rotation.z = s * -.12; });
  box(wings, .5, .4, .05, wm, 0, .45, -.28);
  const bubble = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({color:lin('#ffd98a'), transparent:true, opacity:.22, depthWrite:false}));
  bubble.scale.set(.85, 1.05, .85); bubble.position.y = .75; bubble.visible = false; root.add(bubble);
  const sh = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.4, 1), new T.MeshBasicMaterial({map:sh, transparent:true, depthWrite:false})); shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02;
  root.userData = {tilt, bag, bodyM, bandM, wings, bubble, shadow,
    skin(k){ const s = SKINS[k] || SKINS.caramel; bodyM.color.copy(lin(s.body)); bandM.color.copy(lin(s.band)); bodyM.shininess = s.shine ? 140 : 60; bodyM.specular = new T.Color(s.shine ? 0xaa8844 : 0x332211); }};
  return root;
}

/* ---------------- Road ---------------- */
function road(){ const c = document.createElement('canvas'); c.width = 256; c.height = 256; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 30);
  function paint(color){ const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 256, 256);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++){ x.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${r() * .07})`; x.fillRect(r() * 256, r() * 256, 2, 2); }
    x.fillStyle = 'rgba(246,241,228,.85)'; [84, 167].forEach(px => x.fillRect(px, 0, 5, 118));
    x.fillStyle = '#e8c690'; x.fillRect(3, 0, 7, 256); x.fillRect(246, 0, 7, 256); t.needsUpdate = true; }
  return {tex:t, paint}; }

return {lin, mat, CITIES, ORDER, SKINS, landmark, building, styleBuilding, barrier, sign, car, bus, coin, power, gate, lamp, palm, suitcase, road, canvasTex};
})();
