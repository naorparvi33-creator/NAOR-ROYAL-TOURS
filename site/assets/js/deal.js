/* NAOR ROYAL TOURS · "תבנו לי דיל": אשף קצר שבונה בקשת דיל מסודרת ושולח אותה בוואטסאפ.
   ההודעה בנויה בפורמט קבוע, כדי שסוכן הדילים של נאור יוכל לקרוא אותה ולבנות 3 הצעות. */
(function(){
'use strict';
const C = window.NRT_CONFIG || {};
const WA = C.whatsapp || '972536233816';
const $ = id => document.getElementById(id);
const clean = (s, max = 200) => String(s || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanML = (s, max = 500) => String(s || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩]/g, '').trim().slice(0, max);

document.querySelectorAll('[data-phone]').forEach(el => el.textContent = C.phoneDisplay || '053-623-3816');

/* ---------- זמן ישראל ---------- */
function israelYmd(){
  const p = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Jerusalem', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date());
  const g = t => (p.find(x => x.type === t) || {}).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
const today = israelYmd();

/* ---------- מקור הגעה ---------- */
let src = '';
try {
  const q = new URLSearchParams(location.search);
  src = [q.get('utm_source'), q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).map(v => clean(v, 40)).join(' / ');
  if (!src && document.referrer){ const h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== location.hostname) src = h; }
  if (!src) src = sessionStorage.getItem('nrt-src') || '';
} catch(e){}

/* ---------- צ'יפים ---------- */
const DEST = ['אתונה','רודוס','כרתים','קפריסין','פראג','בודפשט','וינה','רומא','מילאנו','פריז','לונדון','ברצלונה','אמסטרדם','ברלין','גאורגיה','באקו','תפתיעו אותי ✨'];
const TAGS = ['כשר','ליד בית חב"ד','זוגי / רומנטי','משפחה עם ילדים','שופינג','בטן־גב','טיולים','חיי לילה','חדר מרווח'];
function chips(el, list){
  el.innerHTML = list.map(t => `<button type="button" class="d-chip" aria-pressed="false">${t}</button>`).join('');
  el.addEventListener('click', e => { const b = e.target.closest('.d-chip'); if (!b) return; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); hideErr(); });
}
chips($('d-dest'), DEST); chips($('d-tags'), TAGS);
const picked = el => [...el.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent.replace(' ✨', ''));

/* ---------- כפתורי בחירה (radio) ---------- */
document.querySelectorAll('.d-seg').forEach(seg => seg.addEventListener('click', e => {
  const b = e.target.closest('[role="radio"]'); if (!b) return;
  seg.querySelectorAll('[role="radio"]').forEach(x => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
  if (b.dataset.when){ $('d-when-exact').hidden = b.dataset.when !== 'exact'; $('d-when-flex').hidden = b.dataset.when !== 'flex'; }
  hideErr();
}));
const segVal = g => { const b = document.querySelector(`[data-group="${g}"] [aria-checked="true"]`); return b ? b.dataset.v : ''; };
const whenMode = () => (document.querySelector('[data-when][aria-checked="true"]') || {}).dataset.when || 'exact';

/* ---------- תאריכים ---------- */
const fFrom = $('d-from'), fTo = $('d-to');
fFrom.min = today; fTo.min = today;
fFrom.addEventListener('change', () => { fTo.min = fFrom.value || today; if (fTo.value && fTo.value < fFrom.value) fTo.value = ''; });
const HE_M = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
(function months(){
  const [y, m] = today.split('-').map(Number), opts = [];
  for (let i = 0; i < 12; i++){ const mm = (m - 1 + i) % 12, yy = y + Math.floor((m - 1 + i) / 12); opts.push(`<option value="${HE_M[mm]} ${yy}">${HE_M[mm]} ${yy}</option>`); }
  $('d-month').innerHTML = opts.join('');
  if (opts.length > 1) $('d-month').selectedIndex = 1;
})();
const fmt = d => d ? d.split('-').reverse().slice(0, 2).join('/') : '';
const nightsBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

/* ---------- נוסעים ---------- */
const cnt = {ad: 2, ch: 0, rm: 1}, LIM = {ad: [1, 9], ch: [0, 6], rm: [1, 4]};
document.querySelectorAll('.d-pm').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.pm, [lo, hi] = LIM[k];
  cnt[k] = Math.max(lo, Math.min(hi, cnt[k] + Number(b.dataset.d)));
  $('d-' + k).textContent = cnt[k];
  if (k === 'ch') ages();
  hideErr();
}));
function ages(){
  const box = $('d-ages'), keep = [...box.querySelectorAll('select')].map(s => s.value);
  let h = '';
  for (let i = 0; i < cnt.ch; i++){
    let o = '<option value="">גיל</option>';
    for (let a = 0; a <= 17; a++) o += `<option value="${a}"${keep[i] === String(a) ? ' selected' : ''}>${a === 0 ? 'מתחת לשנה' : a}</option>`;
    h += `<label class="d-age"><span>ילד ${i + 1}</span><select aria-label="גיל ילד ${i + 1}">${o}</select></label>`;
  }
  box.innerHTML = h;
}
const childAges = () => [...$('d-ages').querySelectorAll('select')].map(s => s.value);

/* ---------- שלבים ---------- */
const steps = [...document.querySelectorAll('.d-step')], dots = [...document.querySelectorAll('[data-dot]')];
let cur = 1;
const err = $('d-err');
function hideErr(){ err.hidden = true; }
function showErr(msg, el){ err.textContent = msg; err.hidden = false; $('d-ok').hidden = true; if (el && el.focus) el.focus(); }

function check(n){
  if (n === 1 && !picked($('d-dest')).length && !clean($('d-dest-other').value)) return ['בחרו יעד אחד לפחות, או "תפתיעו אותי".', $('d-dest').querySelector('.d-chip')];
  if (n === 2 && whenMode() === 'exact'){
    if (!fFrom.value || !fTo.value) return ['בחרו תאריך יציאה וחזרה, או עברו ל"גמיש, לפי חודש".', fFrom.value ? fTo : fFrom];
    if (fFrom.value < today) return ['תאריך היציאה כבר עבר.', fFrom];
    const n2 = nightsBetween(fFrom.value, fTo.value);
    if (n2 < 1) return ['תאריך החזרה צריך להיות אחרי היציאה.', fTo];
    if (n2 > 30) return ['זה יותר מחודש. לחופשה ארוכה כתבו לי ישר בוואטסאפ.', fTo];
  }
  if (n === 3){
    const miss = childAges().findIndex(a => a === '');
    if (miss > -1) return [`בחרו את הגיל של ילד ${miss + 1}. זה משנה את המחיר.`, $('d-ages').querySelectorAll('select')[miss]];
  }
  if (n === 5 && !clean($('d-name').value)) return ['נשמח לדעת איך קוראים לכם.', $('d-name')];
  return null;
}

function go(n, first){
  cur = n;
  steps.forEach(s => s.hidden = Number(s.dataset.step) !== n);
  dots.forEach(d => { const k = Number(d.dataset.dot); d.classList.toggle('on', k === n); d.classList.toggle('done', k < n); });
  $('d-prev').hidden = n === 1;
  $('d-next').hidden = n === steps.length;
  $('d-send').hidden = n !== steps.length;
  if (n === steps.length) summary();
  hideErr();
  const lg = steps[n - 1].querySelector('legend');
  if (first) return;
  if (lg){ lg.setAttribute('tabindex', '-1'); lg.focus({preventScroll:true}); }
  document.querySelector('.d-card').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
}
$('d-next').addEventListener('click', () => { const bad = check(cur); if (bad) return showErr(bad[0], bad[1]); go(cur + 1); });
$('d-prev').addEventListener('click', () => go(cur - 1));
$('deal-form').addEventListener('submit', e => { e.preventDefault(); if (cur < steps.length) $('d-next').click(); else $('d-send').click(); });
document.addEventListener('input', hideErr);

/* ---------- ההודעה ---------- */
function data(){
  const dest = picked($('d-dest')), other = clean($('d-dest-other').value, 60);
  if (other) dest.push(other);
  let when;
  if (whenMode() === 'exact'){
    const n = nightsBetween(fFrom.value, fTo.value);
    when = `${fmt(fFrom.value)} עד ${fmt(fTo.value)}/${fTo.value.slice(0, 4)} · ${n} לילות` + ($('d-plus').checked ? ', גמיש ביום-יומיים' : '');
  } else {
    const nv = $('d-nights').value;
    when = `גמיש: ${$('d-month').value}, ${nv === '6-7' ? 'שבוע' : nv + ' לילות'}`;
  }
  let who = `${cnt.ad} מבוגרים`;
  if (cnt.ch) who += `, ${cnt.ch === 1 ? 'ילד אחד' : cnt.ch + ' ילדים'} · ${cnt.ch === 1 ? 'גיל' : 'גילאים'} ${childAges().map(a => a === '0' ? 'מתחת לשנה' : a).join(', ')}`;
  who += ` · ${cnt.rm} ${cnt.rm === 1 ? 'חדר' : 'חדרים'}`;
  return {
    name: clean($('d-name').value, 60), dest: dest.join(', '), when, who,
    budget: $('d-budget').value || 'לא צוין', hotel: segVal('stars'), board: segVal('board'), bag: segVal('bag'),
    tags: picked($('d-tags')), notes: cleanML($('d-notes').value, 500), mkt: $('d-mkt').checked
  };
}
function summary(){
  const d = data(), row = (k, v) => `<div><dt>${k}</dt><dd>${esc(String(v).replace(/ · /g, '\u200F · \u200F').replace(/(\d)(, | )/g, '$1\u200F$2'))}</dd></div>`;
  $('d-sum').innerHTML = '<h3>הבקשה שלכם</h3><dl>' + row('יעד', d.dest) + row('מתי', d.when) + row('מי', d.who) +
    row('תקציב לאדם', d.budget) + row('מלון', `${d.hotel} · ${d.board}`) + row('כבודה', d.bag) + (d.tags.length ? row('חשוב לנו', d.tags.join(', ')) : '') + '</dl>';
}
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
function reqId(){
  const r = new Uint32Array(1); crypto.getRandomValues(r);
  return 'NRT-D-' + today.slice(2).replace(/-/g, '') + '-' + String(r[0] % 10000).padStart(4, '0');
}
function message(id){
  const d = data(), L = [
    'היי נאור, תבנה לי דיל 🙏',
    '',
    '🧾 בקשת דיל ' + id,
    '👤 שם: ' + d.name,
    '📍 יעד: ' + d.dest,
    '📅 מתי: ' + d.when,
    '👥 נוסעים: ' + d.who,
    '💰 תקציב לאדם: ' + d.budget,
    '🏨 מלון: ' + d.hotel + ' · ' + d.board,
    '🧳 כבודה: ' + d.bag
  ];
  if (d.tags.length) L.push('⭐ חשוב לנו: ' + d.tags.join(', '));
  if (d.notes) L.push('📝 הערות: ' + d.notes);
  if (src) L.push('🔗 הגעתי מ: ' + src);
  L.push('📣 דילים בוואטסאפ: ' + (d.mkt ? 'כן' : 'לא'));
  return L.join('\n');
}

/* ---------- שליחה ---------- */
let busy = false;
$('d-send').addEventListener('click', e => {
  if (busy || $('d-hp').value){ e.preventDefault(); return; }
  for (let n = 1; n <= steps.length; n++){
    const bad = check(n);
    if (bad){ e.preventDefault(); if (n !== cur) go(n); return showErr(bad[0], bad[1]); }
  }
  busy = true;
  const id = reqId();
  // the link is updated before the browser opens it, so WhatsApp opens with the full message
  $('d-send').href = `https://wa.me/${WA}?text=${encodeURIComponent(message(id))}`;
  $('d-ok-id').textContent = id; $('d-ok').hidden = false; hideErr();
  setTimeout(() => { busy = false; }, 4000);
});

go(1, true);
})();
