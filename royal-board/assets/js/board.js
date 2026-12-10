/* DEPARTURES · NAOR ROYAL TOURS
   The departures board has gone mad: catch the deals before they vanish. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const C = window.NRT_CONFIG || {};
const PRIZE = Object.assign({code:'ROYAL250', amount:250}, C.boardPrize || {});
const WA = String(C.whatsapp || '').replace(/\D/g, '');
const ROUND = 30;
const fmt = n => '₪' + Math.round(n).toLocaleString('en-US');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const nine = x => Math.max(19, Math.round(x / 10) * 10 - 1);
const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

const DEST = [
  {en:'ATHENS',   he:'אתונה',    art:'ath', p:[640, 990]},
  {en:'ROME',     he:'רומא',     art:'fco', p:[720, 1190]},
  {en:'PRAGUE',   he:'פראג',     art:'prg', p:[690, 1090]},
  {en:'BUDAPEST', he:'בודפשט',   art:'bud', p:[590, 990]},
  {en:'BERLIN',   he:'ברלין',    art:'ber', p:[740, 1240]},
  {en:'LONDON',   he:'לונדון',   art:'lhr', p:[990, 1590]},
  {en:'DUBAI',    he:'דובאי',    art:'dxb', p:[890, 1490]},
  {en:'LARNACA',  he:'לרנקה',    art:null,  p:[390, 690]},
  {en:'RHODES',   he:'רודוס',    art:null,  p:[540, 890]},
  {en:'NEW YORK', he:'ניו יורק', art:null,  p:[2190, 3490]},
  {en:'BAKU',     he:'באקו',     art:null,  p:[790, 1290]}
];
const ARTS = DEST.filter(d => d.art);
ARTS.forEach(d => { const i = new Image(); i.src = `art/${d.art}.jpg`; });

/* ---------- sound: everything is made here, no files ---------- */
let muted = false;
const AU = (() => {
  let ctx = null, master, noise, last = 0;
  function init(){
    if (ctx){ if (ctx.state === 'suspended') ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); master.gain.value = .7; master.connect(ctx.destination);
    const len = ctx.sampleRate * .04 | 0; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  }
  const ok = () => ctx && !muted;
  function tone(f, dur, type = 'sine', vol = .2, when = 0, slide = 0){
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
  }
  return {
    init,
    flap(v = 1){ if (!ok()) return; const t = ctx.currentTime; if (t - last < .014) return; last = t;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.playbackRate.value = rnd(.8, 1.3); f.type = 'bandpass'; f.frequency.value = rnd(1900, 3400); f.Q.value = 1.4;
      g.gain.value = .32 * v; s.connect(f).connect(g).connect(master); s.start(t); },
    deal(sup){ if (!ok()) return; tone(1318, .16, 'sine', .1); tone(sup ? 2637 : 1975, .24, 'sine', .09, .07); },
    caught(n){ if (!ok()) return; const b = 520 * Math.pow(1.0595, Math.min(n, 14) * 2);
      [1, 1.26, 1.5, 2].forEach((m, i) => tone(b * m, .24, 'triangle', .15, i * .04)); },
    bad(){ if (!ok()) return; tone(190, .2, 'square', .08, 0, .55); tone(130, .26, 'square', .07, .07, .6); },
    miss(){ if (!ok()) return; tone(460, .22, 'sine', .06, 0, .55); },
    tick(){ if (!ok()) return; tone(1700, .05, 'square', .04); },
    chime(){ if (!ok()) return; [784, 659, 523].forEach((f, i) => tone(f, 1, 'sine', .12, i * .36)); },
    fanfare(){ if (!ok()) return; [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .55, 'triangle', .12, i * .1)); },
    over(){ if (!ok()) return; [659, 523, 440].forEach((f, i) => tone(f, .5, 'triangle', .1, i * .14)); }
  };
})();

/* ---------- a split-flap character ---------- */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', DIGITS = '0123456789';
function Cell(parent, set = GLYPHS){
  const el = document.createElement('div'); el.className = 'cell';
  el.innerHTML = '<div class="t"><span></span></div><div class="b"><span></span></div><div class="ft"><span></span></div><div class="fb"><span></span></div>';
  parent.appendChild(el);
  const [T, B, FT, FB] = el.children, t = T.firstChild, b = B.firstChild, ft = FT.firstChild, fb = FB.firstChild;
  const c = {ch:' ', q:[], busy:false, speed:1};
  c.to = (ch, steps = 0, speed = 1) => {
    c.q.length = 0; c.speed = speed;
    for (let i = 0; i < steps; i++) c.q.push(set[Math.random() * set.length | 0]);
    c.q.push(ch); if (!c.busy) run();
  };
  function run(){
    if (!c.q.length){ c.busy = false; return; }
    const nx = c.q.shift(); if (nx === c.ch){ run(); return; }
    c.busy = true; const old = c.ch; c.ch = nx;
    ft.textContent = old; fb.textContent = nx; t.textContent = nx;
    FT.style.visibility = FB.style.visibility = 'visible';
    const d = 52 / c.speed;
    const a = FT.animate([{transform:'rotateX(0deg)'}, {transform:'rotateX(-90deg)'}], {duration:d, easing:'ease-in', fill:'forwards'});
    a.onfinish = () => {
      FT.style.visibility = 'hidden';
      const a2 = FB.animate([{transform:'rotateX(90deg)'}, {transform:'rotateX(0deg)'}], {duration:d, easing:'ease-out', fill:'forwards'});
      a2.onfinish = () => { b.textContent = nx; FB.style.visibility = 'hidden'; AU.flap(.55); run(); };
    };
  }
  return c;
}
function setText(cells, str, steps = 2, speed = 1, stagger = 22){
  cells.forEach((c, i) => { const ch = str[i] || ' '; if (stagger) setTimeout(() => c.to(ch, steps, speed), i * stagger); else c.to(ch, steps, speed); });
}

/* ---------- rows ---------- */
const NROW = 6, ROWS = [];
for (let i = 0; i < NROW; i++){
  const el = document.createElement('div'); el.className = 'row';
  el.innerHTML = '<div class="city"></div><div class="price"><i>₪</i></div><div class="st"><b class="lamp"></b><span></span></div><div class="win"></div>';
  $('rows').appendChild(el);
  const r = {el, city:[], price:[], st:el.querySelector('.st span'), win:el.querySelector('.win'),
    state:'idle', d:null, reg:0, deal:0, t:0, t0:1, next:rnd(.2, 1.6), sup:false};
  for (let k = 0; k < 9; k++) r.city.push(Cell(el.children[0]));
  for (let k = 0; k < 4; k++) r.price.push(Cell(el.children[1], DIGITS));
  el.addEventListener('pointerdown', e => { e.preventDefault(); tap(r); });
  ROWS.push(r);
}
function setState(r, s, label = ''){ r.state = s; r.el.className = 'row ' + s; r.st.textContent = label; }
function newFlight(r, steps = 2){
  let d; do { d = pick(DEST); } while (ROWS.some(o => o !== r && o.d === d));
  r.d = d; r.reg = nine(rnd(d.p[0], d.p[1])); r.sup = false;
  setText(r.city, d.en.padEnd(9), steps); setText(r.price, String(r.reg).padStart(4), steps);
  setState(r, 'idle', '');
}
/* ---------- the journey: 7 destinations, each one harder ---------- */
const byArt = a => DEST.find(d => d.art === a);
// win: how long a deal stays [start, end of the level], gap: seconds between deals, max: deals at once,
// cancel: cancelled flights, fake: chance a gold row is a fake, dbl: chance of a group deal (two taps), fog: no glow
const LEVELS = [
  {d:'ath', time:20, need:15000,  win:[1.1, .85], gap:[1.0, .75], max:[1, 1], cancel:0,  fake:0,   dbl:0,   fog:0, sup:0,
   intro:'תפסו את הדילים הזהובים', rule:'דיל זהוב = לוחצים. מחיר מלא = לא נוגעים'},
  {d:'fco', time:20, need:22000,  win:[.95, .75], gap:[.9, .65], max:[1, 2], cancel:1,  fake:0,   dbl:0,   fog:0, sup:.08,
   intro:'זהירות: טיסות מבוטלות', rule:'שורה אדומה "בוטלה" = לא לגעת'},
  {d:'prg', time:20, need:32000, win:[.85, .65], gap:[.7, .5],  max:[2, 2], cancel:1,  fake:0,   dbl:0,   fog:0, sup:.1,
   intro:'שני דילים בבת אחת', rule:'הלוח מהיר יותר. שני דילים יחד'},
  {d:'bud', time:20, need:45000, win:[.85, .65], gap:[.7, .5],  max:[2, 2], cancel:1,  fake:0,   dbl:.35, fog:0, sup:.1,
   intro:'דיל קבוצתי ×2', rule:'שורה עם ×2 = לוחצים פעמיים מהר'},
  {d:'ber', time:20, need:40000, win:[.8, .6],  gap:[.65, .45], max:[2, 3], cancel:1,  fake:.3,  dbl:.2,  fog:0, sup:.1,
   intro:'דילים מזויפים!', rule:'זהוב עם נורה אדומה "מזויף" = לא לגעת'},
  {d:'lhr', time:20, need:48000, win:[.8, .6],  gap:[.65, .45], max:[2, 3], cancel:1,  fake:.25, dbl:.2,  fog:1, sup:.1,
   intro:'ערפל בלונדון', rule:'השורות לא נדלקות. רק המחיר והנורה'},
  {d:'dxb', time:20, need:52000, win:[.6, .42], gap:[.5, .32], max:[3, 3], cancel:1.4, fake:.3, dbl:.25, fog:0, sup:.15,
   intro:'הטיסה האחרונה', rule:'הכל ביחד, במהירות מטורפת. 250 ₪ על הקו'}
];
LEVELS.forEach(L => { L.dest = byArt(L.d); });

function spawnDeal(r, d, live){
  const sup = live && Math.random() < L.sup, fake = live && !sup && Math.random() < L.fake, dbl = live && !sup && !fake && Math.random() < L.dbl;
  r.sup = sup; r.fake = fake; r.hits = dbl ? 2 : 1; r.deal = nine(r.reg * (sup ? rnd(.1, .16) : rnd(.28, .45)));
  r.t = r.t0 = (live ? lerp(L.win[0], L.win[1], d) : 1.4) * (sup ? .8 : 1) * (dbl ? 1.15 : 1);
  setText(r.price, String(r.deal).padStart(4), 1, 1.8, 14);
  setState(r, 'deal' + (sup ? ' super' : '') + (fake ? ' fake' : '') + (dbl ? ' dbl' : ''), fake ? 'מזויף' : dbl ? '×2' : sup ? 'סופר!' : 'דיל!');
  if (live) AU.deal(sup);
}
function spawnCancel(r, d){
  r.t = lerp(1.6, 2.6, d); setText(r.price, '    ', 1, 1.6, 10); setState(r, 'cancel', 'בוטלה');
}

/* ---------- game state ---------- */
const SAVE_KEY = 'royal-board-v2';
let save = {}; try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

let state = 'attract', lvl = 0, L = LEVELS[0], lives = 3, total = 0, timeLeft = 20, elapsed = 0, saved = 0, shown = 0, streak = 0, bestStreak = 0,
    caught = 0, missed = 0, errors = 0, bestDeal = null, dealT = 1, cancelT = 4, tickS = 0, lastDeal = null, clockMin = 20 * 60 + 45,
    artT = 0, lastMult = 1, noWin = false;
const mult = () => 1 + .25 * Math.min(Math.max(streak - 1, 0), 8);

function tap(r){
  AU.init();
  if (state !== 'play') return;
  if (r.state.startsWith('deal')){
    if (r.fake){ penalty(r, 3, 'מזויף! ‎−3 שנ׳'); setState(r, 'gone', 'מזויף'); r.next = .5; return; }
    if (r.hits > 1){ r.hits--; r.st.textContent = '×1'; AU.flap(1.4); vib(6); floatText(r, 'עוד אחת!', 'gold'); return; }
    const base = (r.reg - r.deal) * (r.el.classList.contains('dbl') ? 2 : 1), gain = base * mult();
    streak++; bestStreak = Math.max(bestStreak, streak); caught++;
    saved += gain;
    if (!bestDeal || r.reg - r.deal > bestDeal.base) bestDeal = {d:r.d, reg:r.reg, deal:r.deal, base:r.reg - r.deal};
    AU.caught(streak); vib(14); burst(r, r.sup); floatText(r, '+' + fmt(gain), 'gold' + (r.sup ? ' big' : ''));
    if (streak === 5 || streak === 10 || streak === 15) say(streak === 5 ? 'רצף של 5! 🔥' : streak === 10 ? 'רצף של 10! מטורף' : 'רצף של 15! 👑');
    setState(r, 'booked', 'נתפס!'); setText(r.city, 'BOOKED   ', 0, 1.6, 16); r.next = .7;
    if (!noWin && saved >= L.need) levelWon();
  } else if (r.state === 'cancel'){ penalty(r, 3, 'בוטלה! ‎−3 שנ׳');
  } else if (r.state === 'idle'){ penalty(r, 1.5, 'מחיר מלא! ‎−1.5 שנ׳'); }
}
function penalty(r, s, msg){
  timeLeft -= s; streak = 0; errors++; AU.bad(); vib([25, 40, 25]); floatText(r, msg, 'red');
  const b = $('board'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  r.el.classList.remove('hit'); void r.el.offsetWidth; r.el.classList.add('hit');
}

/* ---------- effects ---------- */
const fx = $('fx');
function center(r){ const b = r.el.getBoundingClientRect(); return {x:b.left + b.width * .62, y:b.top + b.height / 2}; }
function floatText(r, txt, cls){
  const p = center(r), e = document.createElement('div'); e.className = 'ftxt ' + cls; e.textContent = txt;
  e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; fx.appendChild(e);
  e.animate([{transform:'translate(-50%,-50%) scale(.6)', opacity:0}, {transform:'translate(-50%,-110%) scale(1.1)', opacity:1, offset:.18},
    {transform:'translate(-50%,-260%) scale(1)', opacity:0}], {duration:1000, easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish = () => e.remove();
}
function burst(r, sup){
  const p = center(r), n = sup ? 26 : 16;
  for (let i = 0; i < n; i++){
    const e = document.createElement('div'); const star = i % 4 === 0;
    e.className = 'pt' + (star ? ' star' : ''); if (star) e.textContent = sup ? '✦' : '✈';
    if (sup && !star) e.style.background = pick(['#ffb3e6', '#ffd88f', '#b9a8ff']);
    e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; fx.appendChild(e);
    const a = rnd(0, Math.PI * 2), v = rnd(50, sup ? 170 : 120);
    e.animate([{transform:'translate(-50%,-50%) scale(1)', opacity:1},
      {transform:`translate(calc(-50% + ${Math.cos(a) * v}px), calc(-50% + ${Math.sin(a) * v + 30}px)) scale(.3)`, opacity:0}],
      {duration:rnd(500, 850), easing:'cubic-bezier(.1,.7,.3,1)'}).onfinish = () => e.remove();
  }
  const f = document.createElement('div'); f.className = 'flash'; fx.appendChild(f);
  f.animate([{opacity:1}, {opacity:0}], {duration:380}).onfinish = () => f.remove();
}
let sayT = 0;
function say(txt, ms = 1300){ const h = $('hint'); h.textContent = txt; clearTimeout(sayT); sayT = setTimeout(() => { h.textContent = ''; }, ms); }

let artFront = 0;
function showArt(d){
  if (!d || !d.art) return; const url = `art/${d.art}.jpg`, Ls = document.querySelectorAll('#bg .art');
  if (Ls[artFront].dataset.u === url) return;
  const nx = Ls[1 - artFront]; nx.style.backgroundImage = `url(${url})`; nx.dataset.u = url;
  nx.classList.remove('on'); void nx.offsetWidth; nx.classList.add('on'); Ls[artFront].classList.remove('on'); artFront = 1 - artFront;
}

/* ---------- HUD ---------- */
const H = {saved:$('saved'), need:$('needk'), stat:$('savedstat'), tbar:$('tbar'), tnum:$('tnum'), combo:$('combo'), timer:document.querySelector('.timer'),
  clock:$('clock'), lvl:$('lvl'), lives:$('lives'), board:$('board')};
function bump(el){ el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
const planes = n => '✈'.repeat(Math.max(0, n)) + '<i>' + '✈'.repeat(Math.max(0, 3 - n)) + '</i>';
function hudLevel(){
  H.lvl.textContent = `שלב ${lvl + 1}/7 · ${L.dest.he}`; H.lives.innerHTML = planes(lives);
  H.need.textContent = 'יעד ' + fmt(L.need); H.saved.textContent = fmt(0); H.stat.classList.remove('met');
}
function hud(dt){
  const prev = Math.round(shown); shown += (saved - shown) * Math.min(1, dt * 9); if (Math.abs(saved - shown) < 1) shown = saved;
  if (Math.round(shown) !== prev) H.saved.textContent = fmt(shown);
  H.tbar.style.transform = `scaleX(${Math.max(0, timeLeft / L.time)})`; H.tnum.textContent = Math.ceil(Math.max(0, timeLeft));
  H.timer.classList.toggle('low', state === 'play' && timeLeft <= 5);
  H.stat.style.setProperty('--p', Math.min(1, shown / L.need));
  const m = mult(); if (m !== lastMult){ H.combo.textContent = '×' + (m % 1 ? m.toFixed(2).replace(/0$/, '') : m); if (m > lastMult) bump(H.combo); lastMult = m; }
}

/* ---------- the loop ---------- */
let lastT = performance.now();
function frame(now){
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (!document.hidden) update(dt);
  requestAnimationFrame(frame);
}
function update(dt){
  const play = state === 'play', d = play ? Math.min(1, elapsed / (L.time * .85)) : .05;
  if (play){
    elapsed += dt; timeLeft -= dt;
    clockMin += dt * 2; const cm = Math.floor(clockMin) % 1440; H.clock.textContent = String(cm / 60 | 0).padStart(2, '0') + ':' + String(cm % 60).padStart(2, '0');
    if (timeLeft <= 5 && timeLeft > 0 && Math.ceil(timeLeft) !== tickS){ tickS = Math.ceil(timeLeft); AU.tick(); }
    if (timeLeft <= 0){ timeLeft = 0; hud(dt); levelLost(); return; }
  } else if (state === 'attract'){
    artT -= dt; if (artT <= 0){ showArt(pick(ARTS)); artT = 4.5; }
  }
  if (state !== 'play' && state !== 'attract'){ hud(dt); return; }

  const flapGap = play ? lerp(2.2, 1.0, Math.min(1, lvl / 6)) : 2.4;
  for (const r of ROWS){
    if (r.state === 'idle'){ r.next -= dt; if (r.next <= 0){ newFlight(r, 2); r.next = flapGap * rnd(.7, 1.3); } }
    else if (r.state.startsWith('deal')){
      r.t -= dt; r.win.style.transform = `scaleX(${Math.max(0, r.t / r.t0)})`;
      if (r.t <= 0){
        if (play && !r.fake){ streak = 0; missed++; AU.miss(); }
        setState(r, 'gone', r.fake ? '' : 'נגמר'); setText(r.price, String(r.reg).padStart(4), 1, 1.4, 12); r.next = .5;
      }
    }
    else if (r.state === 'cancel'){ r.t -= dt; if (r.t <= 0){ newFlight(r, 3); r.next = flapGap; } }
    else { r.next -= dt; if (r.next <= 0){ newFlight(r, 3); r.next = flapGap * rnd(.7, 1.3); } }
  }

  dealT -= dt;
  if (dealT <= 0){
    const live = ROWS.filter(r => r.state.startsWith('deal')).length, max = play ? Math.round(lerp(L.max[0], L.max[1], d)) : 1;
    const idle = ROWS.filter(r => r.state === 'idle' && r !== lastDeal);
    if (live < max && idle.length){ const r = pick(idle); lastDeal = r; spawnDeal(r, d, play); }
    dealT = (play ? lerp(L.gap[0], L.gap[1], d) : 2.4) * rnd(.7, 1.3);
  }
  if (play && L.cancel && elapsed > 1.5){
    cancelT -= dt;
    if (cancelT <= 0){
      const idle = ROWS.filter(r => r.state === 'idle');
      if (idle.length > 2 && ROWS.filter(r => r.state === 'cancel').length < 1 + (d > .5)) spawnCancel(pick(idle), d);
      cancelT = lerp(2.6, 1.3, d) / L.cancel * rnd(.7, 1.3);
    }
  }
  hud(dt);
}

/* ---------- the journey ---------- */
const scr = id => ['start', 'mid', 'end'].forEach(s => $(s).classList.toggle('hidden', s !== id));
function startRun(){ AU.init(); lives = 3; total = 0; lvl = 0; bestStreak = 0; bestDeal = null; beginLevel(); }
function beginLevel(){
  L = LEVELS[lvl]; state = 'intro'; scr(null);
  timeLeft = L.time; elapsed = 0; saved = 0; shown = 0; streak = 0; caught = 0; missed = 0; errors = 0;
  dealT = .6; cancelT = 2.5; tickS = 0; lastMult = 0; hudLevel(); hud(0);
  H.board.classList.toggle('fog', !!L.fog); showArt(L.dest); AU.chime(); vib(10);
  const lines = ['STAGE ' + (lvl + 1), L.dest.en, '', 'TARGET', String(L.need), ''];
  ROWS.forEach((r, i) => { setState(r, 'idle', ''); r.fake = false; setText(r.city, lines[i].padEnd(9), 3, 1.3, 20); setText(r.price, '    ', 1); });
  say(L.intro + ': ' + L.rule, 3200);
  const cd = ['3', '2', '1', 'GO'];
  cd.forEach((c, k) => setTimeout(() => { if (state !== 'intro') return; setText(ROWS[5].city, ('    ' + c).padEnd(9), 1, 1.6, 0); AU.tick(); }, 1500 + k * 650));
  setTimeout(() => { if (state !== 'intro') return; state = 'play'; ROWS.forEach(r => { newFlight(r, 3); r.next = rnd(.6, 1.6); }); }, 1500 + 4 * 650);
}
const FAREWELL = ['THANK YOU', 'FOR', 'FLYING', 'NAOR', 'ROYAL', 'TOURS'];
function boardMessage(lines){ ROWS.forEach((r, i) => setTimeout(() => { setState(r, 'idle', ''); setText(r.city, (lines[i] || '').padEnd(9), 3, 1.2, 20); setText(r.price, '    ', 1); }, i * 100)); }
function routeHTML(upTo, failed){
  return LEVELS.map((l, i) => `<span class="${i < upTo ? 'done' : i === upTo ? (failed ? 'fail' : 'now') : ''}">${l.dest.he}</span>`).join('<b>✈</b>');
}
function levelWon(){
  state = 'between'; total += saved; save.bestLevel = Math.max(save.bestLevel || 0, lvl + 1); persist();
  AU.fanfare(); vib([15, 40, 15]); boardMessage(['LANDED', L.dest.en, '', 'ON TIME', '', '']);
  if (lvl === LEVELS.length - 1){ setTimeout(() => showPass(true), 1600); return; }
  setTimeout(() => {
    const nx = LEVELS[lvl + 1];
    $('m-img').style.backgroundImage = `url(art/${L.dest.art}.jpg)`;
    $('m-title').textContent = `נחתתם ב${L.dest.he}! ✈`;
    $('m-line').textContent = `חסכתם ${fmt(saved)} ועמדתם ביעד ${Math.ceil(timeLeft)} שניות לפני סגירת השער`;
    $('m-next').innerHTML = ''; $('m-next').append(Object.assign(document.createElement('b'), {textContent:`הבא: ${nx.dest.he} · ${nx.intro}`}), document.createElement('br'), nx.rule, document.createElement('br'), 'יעד: ' + fmt(nx.need));
    $('m-route').innerHTML = routeHTML(lvl + 1, false); $('m-lives').innerHTML = 'כרטיסים: ' + planes(lives);
    $('m-go').textContent = `טיסת המשך ל${nx.dest.he} ✈`; $('m-go').onclick = () => { lvl++; beginLevel(); };
    scr('mid');
  }, 1300);
}
function levelLost(){
  state = 'between'; lives--; AU.over(); vib([20, 60, 20]);
  boardMessage(['MISSED', 'FLIGHT', '', 'GATE', 'CLOSED', '']);
  if (lives <= 0){ setTimeout(() => showPass(false), 1500); return; }
  setTimeout(() => {
    $('m-img').style.backgroundImage = `url(art/${L.dest.art}.jpg)`;
    $('m-title').textContent = 'פספסתם את הטיסה';
    $('m-line').textContent = `חסכתם ${fmt(saved)} מתוך ${fmt(L.need)}. חסרו ${fmt(L.need - saved)}`;
    $('m-next').textContent = lives === 1 ? 'נשאר לכם כרטיס אחרון. עוד פספוס וחוזרים להתחלה' : 'עוד ניסיון על אותו יעד';
    $('m-route').innerHTML = routeHTML(lvl, true); $('m-lives').innerHTML = 'כרטיסים: ' + planes(lives);
    $('m-go').textContent = `לנסות שוב: ${L.dest.he}`; $('m-go').onclick = beginLevel;
    scr('mid');
  }, 1300);
}
function showPass(won){
  state = 'over'; boardMessage(FAREWELL);
  const reached = won ? 7 : lvl;
  save.plays = (save.plays || 0) + 1; if (won) save.won = true; const record = reached > (save.bestRun || 0); if (record) save.bestRun = reached; persist();
  $('e-label').textContent = won ? 'השלמתם את כל המסע!' : 'הגעתם עד';
  $('e-saved').textContent = won ? 'דובאי 👑' : (lvl ? `שלב ${lvl + 1}: ${L.dest.he}` : `שלב 1: ${L.dest.he}`);
  $('e-record').textContent = record && save.plays > 1 && !won ? 'שיא אישי חדש!' : '';
  $('e-caught').textContent = fmt(total + (won ? 0 : saved)); $('e-streak').textContent = bestStreak;
  $('e-class').textContent = won ? 'ראשונה' : lvl >= 4 ? 'עסקים' : 'תיירים';
  $('pimg').style.backgroundImage = `url(art/${(won ? LEVELS[6] : L).dest.art}.jpg)`;
  $('e-route').innerHTML = routeHTML(won ? 7 : lvl, !won);
  $('e-best').innerHTML = '';
  if (bestDeal){
    const s = document.createElement('span');
    s.append('הדיל הכי טוב שתפסתם: ' + bestDeal.d.he + ' ב־', Object.assign(document.createElement('b'), {textContent:fmt(bestDeal.deal)}), ' במקום ' + fmt(bestDeal.reg));
    $('e-best').appendChild(s);
  }
  $('e-win').classList.toggle('hidden', !won);
  if (won){
    AU.fanfare(); setTimeout(() => AU.fanfare(), 500);
    $('e-amt').textContent = fmt(PRIZE.amount); $('e-code').textContent = PRIZE.code;
    const msg = `היי, השלמתי את כל 7 השלבים בלוח הטיסות של NAOR ROYAL TOURS וזכיתי בקוד הנחה ${PRIZE.code} של ${fmt(PRIZE.amount)}. אשמח לשמוע על דיל!`;
    const a = $('e-claim'); if (WA){ a.href = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`; a.style.display = ''; } else a.style.display = 'none';
    $('e-lose').textContent = '';
  } else {
    $('e-lose').textContent = `רק מי שמגיע לדובאי זוכה ב־${fmt(PRIZE.amount)} הנחה. עוד מסע?`;
  }
  scr('end');
}
async function share(){
  const url = location.href.split('#')[0];
  const text = save.won ? `השלמתי את כל 7 השלבים בלוח הטיסות של NAOR ROYAL TOURS 👑 תצליחו גם?`
    : `הגעתי לשלב ${state === 'over' ? lvl + 1 : 1} בלוח הטיסות של NAOR ROYAL TOURS ✈ רק מי שמגיע לדובאי זוכה ב־${fmt(PRIZE.amount)} הנחה. תצליחו?`;
  if (navigator.share){ try { await navigator.share({text, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`, '_blank', 'noopener');
}

$('go').addEventListener('click', startRun);
$('again').addEventListener('click', startRun);
$('share').addEventListener('click', share);
$('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; });
$('amt').textContent = fmt(PRIZE.amount);
$('s-route').innerHTML = routeHTML(0, false);
if (save.bestRun) $('best').textContent = save.won ? 'כבר השלמתם את המסע 👑' : `השיא שלכם: שלב ${save.bestRun + 1} מתוך 7`;
H.lvl.textContent = '7 יעדים · 3 כרטיסים'; H.lives.innerHTML = planes(3); H.need.textContent = 'יעד';

ROWS.forEach(r => newFlight(r, 6));
showArt(pick(ARTS)); artT = 4.5;
requestAnimationFrame(frame);

if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){
  window.__rb = {get state(){ return state; }, get saved(){ return saved; }, get lvl(){ return lvl; }, get timeLeft(){ return timeLeft; }, ROWS, tap,
    start:startRun, level(i, nw = true){ noWin = nw; lives = 3; lvl = i; beginLevel(); }, set noWin(v){ noWin = v; },
    win(){ lvl = 6; L = LEVELS[6]; showPass(true); },
    stats:() => ({lvl:lvl + 1, saved:Math.round(saved), need:L.need, caught, missed, errors, bestStreak})};
}
})();
