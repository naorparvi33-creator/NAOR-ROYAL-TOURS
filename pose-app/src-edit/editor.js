import { detect } from './detect.js';
import { joints, solve, warpPhoto, BONES } from './warp.js';
import { aiEdit, mergeBack, quotaMessage } from './ai.js';

const $ = s => document.querySelector(s);
const show = id => { document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id)); };
const MAXSIDE = 1280;

let base = null;      // current working photo (canvas)
let orig = null;      // photo before the last edit (for before/after + undo)
let det = null, J0 = null, drag = {}; // detection + manual joint moves
let mode = 'smart';    // 'soft' (no AI) | 'smart' (free AI)
let preset = null;

// ---------- helpers ----------
const V = (x, y) => ({ x, y });
const sub = (a, b) => V(a.x - b.x, a.y - b.y), len = a => Math.hypot(a.x, a.y);
function canvasFrom(img) {
  const s = Math.min(1, MAXSIDE / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
}
const clone = c => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; };
const toBlob = (c, t = 'image/jpeg', q = 0.93) => new Promise(r => c.toBlob(r, t, q));
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function busy(on, text = '', pct = null) {
  $('#busy').classList.toggle('on', on); $('#busyText').textContent = text;
  $('#busyBar').style.display = pct == null ? 'none' : 'block'; if (pct != null) $('#busyBar i').style.width = Math.round(pct * 100) + '%';
}
function toast(t, ms = 4200) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms); }

// which arm is on the screen's left/right
function sideArm(J, side) { // side: 'left' | 'right' of the image
  const leftIsL = J.sL.x < J.sR.x; const useL = side === 'left' ? leftIsL : !leftIsL; return useL ? 'L' : 'R';
}

// ---------- presets ----------
const KEEP = ' Keep exactly the same person, the same face and identity, the same hairstyle, the same clothes, the same background, the same lighting and the same camera framing. Photorealistic photo, natural anatomy.';
const PRESETS = [
  { id: 'head', name: 'יישור ראש', soft: true,
    req: J => { const L = len(sub(J.head, J.neck)); return { head: V(J.neck.x, J.neck.y - L) }; },
    prompt: 'Make the person hold the head straight and upright (not tilted to the side). Change nothing else.' },
  { id: 'body', name: 'יישור גוף', soft: true,
    req: J => { const L = len(sub(J.neck, J.pelvis)); return { neck: V(J.pelvis.x, J.pelvis.y - L) }; },
    prompt: 'Make the person\'s posture straight and upright, not leaning to the side. Change nothing else.' },
  { id: 'armL', name: 'הורדת היד (צד שמאל בתמונה)', soft: true,
    req: J => armDown(J, sideArm(J, 'left')), prompt: 'Lower the arm that is on the left side of the image so it hangs relaxed and natural along the body. Change nothing else.' },
  { id: 'armR', name: 'הורדת היד (צד ימין בתמונה)', soft: true,
    req: J => armDown(J, sideArm(J, 'right')), prompt: 'Lower the arm that is on the right side of the image so it hangs relaxed and natural along the body. Change nothing else.' },
  { id: 'hipL', name: 'יד על המותן (שמאל בתמונה)', soft: false,
    prompt: 'Place the hand of the arm on the left side of the image on the hip, elbow bent outward, natural confident pose. Change nothing else.', check: (J, Jn) => nearHip(Jn, sideArm(J, 'left')) },
  { id: 'hipR', name: 'יד על המותן (ימין בתמונה)', soft: false,
    prompt: 'Place the hand of the arm on the right side of the image on the hip, elbow bent outward, natural confident pose. Change nothing else.', check: (J, Jn) => nearHip(Jn, sideArm(J, 'right')) },
  { id: 'nolean', name: 'בלי להישען', soft: false,
    prompt: 'The person no longer leans on anything: they stand upright on their own with both arms relaxed down along the body. Change nothing else.' },
  { id: 'sit', name: 'ישיבה', soft: false,
    prompt: 'The same person is now sitting naturally in the same spot (on a simple seat or step that fits the scene), relaxed pose.' },
  { id: 'free', name: 'טקסט חופשי…', soft: false, prompt: null }
];
function armDown(J, s) {
  const S = 'sL eL wL'.split(' ').map(k => k.replace('L', s));
  const [sh, el, wr] = S; const L1 = len(sub(J[el], J[sh])), L2 = len(sub(J[wr], J[el]));
  const out = Math.sign(J[sh].x - (J.sL.x + J.sR.x) / 2) || 1; // outward direction on screen
  const a1 = 8 * Math.PI / 180, a2 = 4 * Math.PI / 180;
  const e = V(J[sh].x + out * Math.sin(a1) * L1, J[sh].y + Math.cos(a1) * L1);
  return { [el]: e, [wr]: V(e.x + out * Math.sin(a2) * L2, e.y + Math.cos(a2) * L2) };
}
function nearHip(J, s) { const S = len(sub(J.sL, J.sR)); return len(sub(J['w' + s], J['h' + s])) < 0.55 * S; }

// ---------- drawing ----------
function fit() {
  const st = $('#stage'), cv = $('#photo');
  const r = Math.min(st.clientWidth / base.width, st.clientHeight / base.height);
  cv.style.width = base.width * r + 'px'; cv.style.height = base.height * r + 'px';
  return r;
}
function render(showOrig = false) {
  const cv = $('#photo'); cv.width = base.width; cv.height = base.height;
  cv.getContext('2d').drawImage(showOrig && orig ? orig : base, 0, 0);
  fit(); drawSkel();
}
const HANDLES = ['head', 'neck', 'pelvis', 'sL', 'eL', 'wL', 'sR', 'eR', 'wR', 'kL', 'aL', 'kR', 'aR'];
function drawSkel() {
  const sk = $('#skel'); const cv = $('#photo');
  sk.width = cv.clientWidth * devicePixelRatio; sk.height = cv.clientHeight * devicePixelRatio;
  sk.style.width = cv.clientWidth + 'px'; sk.style.height = cv.clientHeight + 'px';
  const x = sk.getContext('2d'); x.clearRect(0, 0, sk.width, sk.height);
  if (!J0 || !$('#manual').classList.contains('on')) return;
  const k = sk.width / base.width; x.save(); x.scale(k, k);
  const N = solve(J0, drag);
  x.lineCap = 'round';
  for (const b of BONES) { if (b[0].startsWith('hd') || b[0].startsWith('ft')) continue;
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3 / k * devicePixelRatio; x.beginPath(); x.moveTo(J0[b[1]].x, J0[b[1]].y); x.lineTo(J0[b[2]].x, J0[b[2]].y); x.stroke();
    x.strokeStyle = '#ffd27a'; x.lineWidth = 4 / k * devicePixelRatio; x.beginPath(); x.moveTo(N[b[1]].x, N[b[1]].y); x.lineTo(N[b[2]].x, N[b[2]].y); x.stroke(); }
  for (const h of HANDLES) { x.fillStyle = drag[h] ? '#ffd27a' : '#fff'; x.beginPath(); x.arc(N[h].x, N[h].y, 9 / k * devicePixelRatio, 0, 7); x.fill(); }
  x.restore();
}

// ---------- manual joint dragging ----------
function setupDrag() {
  const sk = $('#stage'); let cur = null;
  const pt = e => { const r = $('#photo').getBoundingClientRect(); return V((e.clientX - r.left) / r.width * base.width, (e.clientY - r.top) / r.height * base.height); };
  sk.addEventListener('pointerdown', e => {
    if (!J0 || !$('#manual').classList.contains('on')) return;
    const p = pt(e), N = solve(J0, drag), tol = 36 / ($('#photo').clientWidth / base.width);
    let best = null, bd = tol; for (const h of HANDLES) { const d = len(sub(N[h], p)); if (d < bd) { bd = d; best = h; } }
    if (best) { cur = best; sk.setPointerCapture(e.pointerId); e.preventDefault(); }
  });
  sk.addEventListener('pointermove', e => { if (!cur) return; drag[cur] = pt(e); drawSkel(); updateApply(); });
  sk.addEventListener('pointerup', () => { cur = null; });
}

// ---------- flow ----------
async function openPhoto(file) {
  const url = URL.createObjectURL(file); const im = await loadImg(url); URL.revokeObjectURL(url);
  base = canvasFrom(im); orig = null; drag = {}; preset = null; show('work'); render();
  await analyse();
}
async function analyse() {
  busy(true, 'מזהה את הגוף בתמונה…');
  try { det = await detect(base); } catch (e) { det = null; }
  busy(false);
  if (!det) { J0 = null; toast('לא זוהה אדם בתמונה. נסו תמונה שבה כל הגוף או רובו נראה.'); return; }
  J0 = joints(det.lm, base.width, base.height); drawSkel(); updateApply();
}
function updateApply() {
  const p = PRESETS.find(p => p.id === preset);
  const ok = J0 && ((preset && (mode === 'smart' || p.soft)) || Object.keys(drag).length);
  $('#apply').disabled = !ok;
  $('#modeNote').textContent = mode === 'soft'
    ? 'עדין: רץ בטלפון, בלי AI. מושלם לשינויים קטנים – יישור ראש/גוף, הזזת יד קלה.'
    : 'חכם: עורך עם מודל AI חינמי (מכסה יומית). רק האזור שהשתנה נלקח מה-AI – הפנים והרקע נשארים מקוריים.';
  document.querySelectorAll('.chip').forEach(c => { const pp = PRESETS.find(x => x.id === c.dataset.id); c.classList.toggle('dis', mode === 'soft' && !pp.soft); });
}

async function applySoft() {
  const p = PRESETS.find(p => p.id === preset);
  const req = { ...(p && p.req ? p.req(J0) : {}), ...drag };
  const N = solve(J0, req);
  busy(true, 'מזיז את הגוף…');
  const res = await warpPhoto(base, det.mask, J0, N, { onProgress: f => busy(true, 'מוריד את מנוע המילוי (פעם אחת בלבד)…', f) });
  busy(true, 'בודק את התוצאה…');
  // QA: the pose in the result must match what was asked
  let note = '';
  try {
    const d2 = await detect(res.canvas);
    if (!d2) note = 'שימו לב: בבדיקה לא זוהה גוף בתוצאה.';
    else { const J2 = joints(d2.lm, base.width, base.height), S = len(sub(J0.sL, J0.sR));
      const bad = Object.keys(req).filter(k => J2[k] && len(sub(J2[k], N[k])) > 0.25 * S);
      if (bad.length) note = 'שימו לב: חלק מהתזוזה לא נראית טבעית – כדאי לנסות שינוי קטן יותר או את המצב החכם.'; }
  } catch (e) {}
  busy(false);
  commit(res.canvas, note || 'מוכן ✓  החזיקו את התמונה כדי לראות את המקור');
}

async function applySmart() {
  const p = PRESETS.find(p => p.id === preset);
  let prompt = p ? p.prompt : null;
  if (preset === 'free') { prompt = $('#freeText').value.trim(); if (!prompt) { toast('כתבו מה לשנות בתמונה'); return; } prompt += '. Change nothing else.'; }
  if (!prompt) return;
  prompt += KEEP;
  const blob = await toBlob(base);
  const S = len(sub(J0.sL, J0.sR));
  const faceBox = (() => { const pts = det.lm.slice(0, 11).map(q => V(q.x * base.width, q.y * base.height));
    const xs = pts.map(q => q.x), ys = pts.map(q => q.y), pad = 0.25 * S;
    return [Math.max(0, Math.min(...xs) - pad), Math.max(0, Math.min(...ys) - pad * 1.4), Math.min(base.width, Math.max(...xs) + pad), Math.min(base.height, Math.max(...ys) + pad)]; })();
  let best = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    busy(true, attempt ? `ניסיון ${attempt + 1} – משפר את התוצאה…` : 'עורך עם AI חינמי… (עד דקה)');
    let outBlob;
    try { outBlob = await aiEdit(blob, prompt, 1234 + attempt * 777); }
    catch (e) { busy(false); toast(quotaMessage(e), 7000); if (best) commit(best.canvas, best.note); return; }
    const im = await createImageBitmap(outBlob);
    const m = mergeBack(base, im);
    busy(true, 'בודק פנים, גוף ותנוחה…');
    // QA: person present, face unchanged, requested change visible
    let score = 0, note = '';
    const d2 = await detect(m.canvas).catch(() => null);
    if (!d2) note = 'לא זוהה גוף תקין בתוצאה';
    else {
      score += 1;
      const J2 = joints(d2.lm, base.width, base.height);
      const fd = regionDiff(base, m.canvas, faceBox); // 0 = identical face pixels
      if (fd < 14) score += 1; else note = 'הפנים השתנו';
      if (p && p.check) { if (p.check(J0, J2)) score += 1; else note ||= 'התנוחה לא השתנתה כמו שביקשתם'; } else score += 1;
      if (!m.aligned) { score -= 0.5; note ||= 'ה-AI הזיז את כל התמונה מעט'; }
    }
    if (!best || score > best.score) best = { canvas: m.canvas, score, note };
    if (score >= 3) break;
  }
  busy(false);
  commit(best.canvas, best.score >= 3 ? 'מוכן ✓  החזיקו את התמונה כדי לראות את המקור' : `התוצאה הכי טובה מתוך 2 ניסיונות – לא מושלמת: ${best.note}. אפשר לבטל ולנסות שוב.`);
}
function regionDiff(a, b, [x0, y0, x1, y1]) {
  const w = Math.max(1, Math.round(x1 - x0)), h = Math.max(1, Math.round(y1 - y0));
  const A = a.getContext('2d').getImageData(x0, y0, w, h).data, B = b.getContext('2d').getImageData(x0, y0, w, h).data;
  let s = 0; for (let i = 0; i < A.length; i += 4) s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
  return s / (A.length / 4) / 3;
}
function commit(canvas, msg) {
  orig = clone(base); base = canvas; drag = {}; render();
  $('#after').classList.add('on'); toast(msg, 6000);
  analyse();
}

// ---------- UI wiring ----------
function ui() {
  $('#pickBtn').onclick = () => $('#file').click();
  $('#file').onchange = e => { const f = e.target.files[0]; if (f) openPhoto(f); e.target.value = ''; };
  $('#back').onclick = () => show('pick');
  const chips = $('#chips');
  for (const p of PRESETS) { const b = document.createElement('button'); b.className = 'chip'; b.dataset.id = p.id; b.textContent = p.name; chips.appendChild(b);
    b.onclick = () => { if (b.classList.contains('dis')) { toast('זה שינוי גדול – זמין במצב החכם'); return; }
      preset = preset === p.id ? null : p.id; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.id === preset));
      $('#freeWrap').style.display = preset === 'free' ? 'block' : 'none'; updateApply(); }; }
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { mode = b.dataset.mode; document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
    if (mode === 'soft' && preset && !PRESETS.find(p => p.id === preset).soft) { preset = null; document.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); }
    updateApply(); });
  $('#manual').onclick = () => { $('#manual').classList.toggle('on'); if (!$('#manual').classList.contains('on')) drag = {}; drawSkel(); updateApply(); };
  $('#apply').onclick = () => (mode === 'soft' ? applySoft() : applySmart()).catch(e => { console.error(e); busy(false); toast(mode === 'smart' ? quotaMessage(e) : 'משהו השתבש (' + String(e && e.message || e).slice(0, 80) + '). נסו תמונה קטנה יותר או את המצב החכם.', 8000); });
  $('#undo').onclick = () => { if (!orig) return; base = orig; orig = null; $('#after').classList.remove('on'); render(); analyse(); };
  $('#save').onclick = async () => { const b = await toBlob(base, 'image/jpeg', 0.95); const f = new File([b], 'pose-edit.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) {} }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'pose-edit.jpg'; a.click(); };
  const st = $('#stage'); // press & hold = original
  st.addEventListener('pointerdown', () => { if (orig && !$('#manual').classList.contains('on')) render(true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => st.addEventListener(ev, () => { if (orig) render(false); }));
  addEventListener('resize', () => base && render());
  setupDrag(); updateApply();
}
ui();
// test hook
window.__editor = { openPhoto, get base() { return base; }, setMode: m => document.querySelector(`.seg [data-mode=${m}]`).click(), choose: id => document.querySelector(`.chip[data-id=${id}]`).click() };
