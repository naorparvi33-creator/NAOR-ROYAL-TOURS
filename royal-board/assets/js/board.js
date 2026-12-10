/* DEPARTURES · NAOR ROYAL TOURS
   The departures board has gone mad: catch the deals before they vanish. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const C = window.NRT_CONFIG || {};
const PRIZE = Object.assign({code:'ROYAL50', amount:50, need:40000}, C.boardPrize || {});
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
function spawnDeal(r, d, live){
  const sup = live && elapsed > 6 && Math.random() < .12;
  r.sup = sup; r.deal = nine(r.reg * (sup ? rnd(.1, .16) : rnd(.28, .45)));
  r.t = r.t0 = lerp(1.25, .62, d) * (sup ? .78 : 1);
  setText(r.price, String(r.deal).padStart(4), 1, 1.8, 14);
  setState(r, sup ? 'deal super' : 'deal', sup ? 'סופר!' : 'דיל!');
  if (live) AU.deal(sup);
}
function spawnCancel(r, d){
  r.t = lerp(1.6, 2.6, d); setText(r.price, '    ', 1, 1.6, 10); setState(r, 'cancel', 'בוטלה');
}

/* ---------- game state ---------- */
const SAVE_KEY = 'royal-board-v1';
let save = {}; try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

let state = 'attract', timeLeft = ROUND, elapsed = 0, saved = 0, shown = 0, streak = 0, bestStreak = 0, caught = 0, missed = 0, errors = 0,
    bestDeal = null, dealT = 1, cancelT = 4, tickS = 0, lastDeal = null, clockMin = 20 * 60 + 45, artT = 0, lastMult = 1;
const mult = () => 1 + .25 * Math.min(Math.max(streak - 1, 0), 8);

function tap(r){
  AU.init();
  if (state !== 'play') return;
  if (r.state.startsWith('deal')){
    const base = r.reg - r.deal, gain = base * mult();
    streak++; bestStreak = Math.max(bestStreak, streak); caught++;
    saved += gain;
    if (!bestDeal || base > bestDeal.base) bestDeal = {d:r.d, reg:r.reg, deal:r.deal, base};
    AU.caught(streak); vib(14); burst(r, r.sup); floatText(r, '+' + fmt(gain), 'gold' + (r.sup ? ' big' : ''));
    if (streak === 5 || streak === 10 || streak === 15) say(streak === 5 ? 'רצף של 5! 🔥' : streak === 10 ? 'רצף של 10! מטורף' : 'מחלקה ראשונה! 👑');
    showArt(r.d);
    setState(r, 'booked', 'נתפס!'); setText(r.city, 'BOOKED   ', 0, 1.6, 16); r.next = .7;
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
  if (!d || !d.art) return; const url = `art/${d.art}.jpg`, L = document.querySelectorAll('#bg .art');
  if (L[artFront].dataset.u === url) return;
  const nx = L[1 - artFront]; nx.style.backgroundImage = `url(${url})`; nx.dataset.u = url;
  nx.classList.remove('on'); void nx.offsetWidth; nx.classList.add('on'); L[artFront].classList.remove('on'); artFront = 1 - artFront;
}

/* ---------- HUD ---------- */
const H = {saved:$('saved'), tbar:$('tbar'), tnum:$('tnum'), combo:$('combo'), timer:document.querySelector('.timer'), clock:$('clock')};
function bump(el){ el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function hud(dt){
  const prev = Math.round(shown); shown += (saved - shown) * Math.min(1, dt * 9); if (Math.abs(saved - shown) < 1) shown = saved;
  if (Math.round(shown) !== prev) H.saved.textContent = fmt(shown);
  H.tbar.style.transform = `scaleX(${Math.max(0, timeLeft / ROUND)})`; H.tnum.textContent = Math.ceil(Math.max(0, timeLeft));
  H.timer.classList.toggle('low', state === 'play' && timeLeft <= 5);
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
  const play = state === 'play', d = play ? Math.min(1, elapsed / 27) : .05;
  if (play){
    elapsed += dt; timeLeft -= dt;
    clockMin += dt * 2; const cm = Math.floor(clockMin) % 1440; H.clock.textContent = String(cm / 60 | 0).padStart(2, '0') + ':' + String(cm % 60).padStart(2, '0');
    if (timeLeft <= 5 && timeLeft > 0 && Math.ceil(timeLeft) !== tickS){ tickS = Math.ceil(timeLeft); AU.tick(); }
    if (timeLeft <= 0){ timeLeft = 0; hud(dt); finish(); return; }
  } else if (state === 'attract'){
    artT -= dt; if (artT <= 0){ showArt(pick(ARTS)); artT = 4.5; }
  }
  if (state === 'over'){ hud(dt); return; }

  for (const r of ROWS){
    if (r.state === 'idle'){ r.next -= dt; if (r.next <= 0){ newFlight(r, 2); r.next = lerp(2.4, 1.2, d) * rnd(.7, 1.3); } }
    else if (r.state.startsWith('deal')){
      r.t -= dt; r.win.style.transform = `scaleX(${Math.max(0, r.t / r.t0)})`;
      if (r.t <= 0){
        if (play){ streak = 0; missed++; AU.miss(); }
        setState(r, 'gone', 'נגמר'); setText(r.price, String(r.reg).padStart(4), 1, 1.4, 12); r.next = .55;
      }
    }
    else if (r.state === 'cancel'){ r.t -= dt; if (r.t <= 0){ newFlight(r, 3); r.next = lerp(2.2, 1.1, d); } }
    else { r.next -= dt; if (r.next <= 0){ newFlight(r, 3); r.next = lerp(2.2, 1.1, d) * rnd(.7, 1.3); } }
  }

  dealT -= dt;
  if (dealT <= 0){
    const live = ROWS.filter(r => r.state.startsWith('deal')).length, max = play ? 1 + (d > .3) + (d > .7) : 1;
    const idle = ROWS.filter(r => r.state === 'idle' && r !== lastDeal);
    if (live < max && idle.length){ const r = pick(idle); lastDeal = r; spawnDeal(r, d, play); }
    dealT = (play ? lerp(1.15, .5, d) : 2.4) * rnd(.7, 1.3);
  }
  if (play && elapsed > 3){
    cancelT -= dt;
    if (cancelT <= 0){
      const idle = ROWS.filter(r => r.state === 'idle');
      if (idle.length > 2 && ROWS.filter(r => r.state === 'cancel').length < 1 + (d > .6)) spawnCancel(pick(idle), d);
      cancelT = lerp(3.2, 1.3, d) * rnd(.7, 1.3);
    }
  }
  hud(dt);
}

/* ---------- start and end ---------- */
function start(){
  AU.init(); AU.chime(); vib(10);
  state = 'play'; timeLeft = ROUND; elapsed = 0; saved = 0; shown = 0; streak = 0; bestStreak = 0; caught = 0; missed = 0; errors = 0;
  bestDeal = null; dealT = .9; cancelT = 4; tickS = 0; clockMin = 20 * 60 + 45; lastMult = 0;
  H.saved.textContent = fmt(0);
  ROWS.forEach((r, i) => { newFlight(r, 4); r.next = rnd(.8, 2); });
  $('start').classList.add('hidden'); $('end').classList.add('hidden');
  say('תפסו את השורות הזהובות!', 1800);
}
const FAREWELL = ['THANK YOU', 'FOR', 'FLYING', 'NAOR', 'ROYAL', 'TOURS'];
function finish(){
  state = 'over'; AU.over(); vib([20, 60, 20]);
  ROWS.forEach((r, i) => setTimeout(() => { setState(r, 'idle', ''); setText(r.city, FAREWELL[i].padEnd(9), 3, 1.2, 20); setText(r.price, '    ', 1); }, i * 110));
  setTimeout(showPass, 1500);
}
function showPass(){
  const won = saved >= PRIZE.need, record = saved > (save.best || 0);
  if (record) save.best = Math.round(saved); if (won) save.won = true; save.plays = (save.plays || 0) + 1; persist();
  $('e-saved').textContent = fmt(saved);
  $('e-record').textContent = record && save.plays > 1 ? 'שיא אישי חדש!' : '';
  $('e-caught').textContent = caught; $('e-streak').textContent = bestStreak;
  $('e-class').textContent = saved >= PRIZE.need ? 'ראשונה' : saved >= PRIZE.need * .5 ? 'עסקים' : 'תיירים';
  const bd = bestDeal || {d:pick(ARTS)};
  $('pimg').style.backgroundImage = bd.d.art ? `url(art/${bd.d.art}.jpg)` : `url(art/${pick(ARTS).art}.jpg)`;
  $('e-best').innerHTML = '';
  if (bestDeal){
    const s = document.createElement('span');
    s.append('הדיל הכי טוב שתפסתם: ' + bestDeal.d.he + ' ב־', Object.assign(document.createElement('b'), {textContent:fmt(bestDeal.deal)}),
      ' במקום ' + fmt(bestDeal.reg));
    $('e-best').appendChild(s);
  }
  $('e-win').classList.toggle('hidden', !won);
  if (won){
    AU.fanfare();
    $('e-amt').textContent = fmt(PRIZE.amount); $('e-code').textContent = PRIZE.code;
    const msg = `היי, שיחקתי בלוח הטיסות של NAOR ROYAL TOURS, חסכתי ${fmt(saved)} וזכיתי בקוד הנחה ${PRIZE.code}. אשמח לשמוע על דיל!`;
    const a = $('e-claim'); if (WA){ a.href = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`; a.style.display = ''; } else a.style.display = 'none';
    $('e-lose').textContent = '';
  } else {
    $('e-lose').textContent = `עוד ${fmt(PRIZE.need - saved)} וזכיתם בקוד הנחה של ${fmt(PRIZE.amount)}`;
  }
  $('end').classList.remove('hidden');
}
async function share(){
  const url = location.href.split('#')[0];
  const text = `חסכתי ${fmt(saved)} בלוח הטיסות של NAOR ROYAL TOURS ✈ תצליחו לנצח אותי?`;
  if (navigator.share){ try { await navigator.share({text, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  window.open(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`, '_blank', 'noopener');
}

$('go').addEventListener('click', start);
$('again').addEventListener('click', start);
$('share').addEventListener('click', share);
$('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; });
$('need').textContent = fmt(PRIZE.need); $('amt').textContent = fmt(PRIZE.amount);
if (save.best) $('best').textContent = 'השיא שלכם: ' + fmt(save.best);

ROWS.forEach(r => newFlight(r, 6));
showArt(pick(ARTS)); artT = 4.5;
requestAnimationFrame(frame);

if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){
  window.__rb = {get state(){ return state; }, get saved(){ return saved; }, get timeLeft(){ return timeLeft; }, ROWS, tap, start,
    stats:() => ({saved:Math.round(saved), caught, missed, errors, bestStreak})};
}
})();
