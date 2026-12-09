// Pose matching between the guide figure (ghost) and the person seen by the camera.
// Everything is compared in screen space, by segment direction (scale and position free).
export const MP = { nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28 };

// [from, to, weight, part name, group]
export const SEGS = [
  ['lShoulder', 'rShoulder', 0.6, 'הכתפיים', 'torso'],
  ['midHip', 'midShoulder', 1.0, 'הגוף', 'torso'],
  ['lShoulder', 'lElbow', 1.0, 'הזרוע', 'arm'], ['lElbow', 'lWrist', 0.9, 'האמה', 'arm'],
  ['rShoulder', 'rElbow', 1.0, 'הזרוע', 'arm'], ['rElbow', 'rWrist', 0.9, 'האמה', 'arm'],
  ['lHip', 'lKnee', 0.9, 'הירך', 'leg'], ['lKnee', 'lAnkle', 0.8, 'השוק', 'leg'],
  ['rHip', 'rKnee', 0.9, 'הירך', 'leg'], ['rKnee', 'rAnkle', 0.8, 'השוק', 'leg']
];

const swapLR = k => k[0] === 'l' ? 'r' + k.slice(1) : k[0] === 'r' ? 'l' + k.slice(1) : k;

/* points: {name: {x, y, v}} in screen pixels (y down). Adds the mid points. */
export function withMids(P) {
  const m = (a, b) => ({ x: (P[a].x + P[b].x) / 2, y: (P[a].y + P[b].y) / 2, v: Math.min(P[a].v, P[b].v) });
  P.midHip = m('lHip', 'rHip'); P.midShoulder = m('lShoulder', 'rShoulder');
  return P;
}

/* MediaPipe landmarks (normalized to the video frame) -> screen points.
   view = {vw, vh, sw, sh, mirror}: video size, screen size, mirrored preview.
   With a mirrored preview the person's left side shows on the screen's left, so
   labels are swapped: we compare what is on each side of the screen. */
export function personToScreen(lms, view) {
  const { vw, vh, sw, sh, mirror } = view;
  const s = Math.max(sw / vw, sh / vh), ox = (sw - vw * s) / 2, oy = (sh - vh * s) / 2;
  const P = {};
  for (const k in MP) {
    const l = lms[MP[k]]; if (!l) continue;
    let x = l.x * vw * s + ox; if (mirror) x = sw - x;
    P[mirror ? swapLR(k) : k] = { x, y: l.y * vh * s + oy, v: l.visibility ?? 1 };
  }
  return withMids(P);
}

const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const dAng = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

/* compare one person to one guide figure. Returns score 0..100 and per-segment info */
export function compare(user, guide) {
  let sum = 0, wsum = 0, worst = null; const segs = [];
  const legsSeen = ['lKnee', 'rKnee', 'lAnkle', 'rAnkle'].every(k => user[k] && user[k].v > 0.5);
  for (const [a, b, w, name, group] of SEGS) {
    const ua = user[a], ub = user[b], ga = guide[a], gb = guide[b];
    if (!ua || !ub || !ga || !gb) continue;
    const vis = Math.min(ua.v, ub.v);
    if (group === 'leg' && !legsSeen) { segs.push({ a, b, ok: null }); continue; }
    if (vis < 0.4) { segs.push({ a, b, ok: null }); continue; }
    const d = dAng(ang(ua, ub), ang(ga, gb)) * 180 / Math.PI;
    const sc = Math.max(0, 1 - Math.max(0, d - 7) / 30);
    sum += sc * w; wsum += w;
    const info = { a, b, d, sc, name, group, ua, ub, ga, gb };
    segs.push(info);
    if (!worst || sc * w < worst.sc * worst.w) worst = { ...info, w };
  }
  // missing legs count as half credit so a cropped frame cannot reach full marks
  const legW = SEGS.filter(s => s[4] === 'leg').reduce((t, s) => t + s[2], 0);
  if (!legsSeen) wsum += legW * 0.5;
  let score = wsum ? 100 * sum / wsum : 0;
  // one limb clearly wrong caps the score: the photo is only as good as its worst part
  if (worst && worst.sc < 0.6) score = Math.min(score, 55 + worst.sc * 45);
  return { score: Math.round(score), segs, worst, legsSeen };
}

/* a short Hebrew hint for the worst segment */
export function hint(res, sw) {
  const w = res.worst;
  if (!res.legsSeen) return 'התרחקו מעט – כל הגוף צריך להיכנס לפריים';
  if (!w || w.sc > 0.8) return null;
  const midX = (w.ua.x + w.ub.x) / 2;
  const side = w.group === 'torso' ? '' : (midX < sw / 2 ? ' בצד שמאל של המסך' : ' בצד ימין של המסך');
  const uy = w.ub.y - w.ua.y, gy = w.gb.y - w.ga.y;
  const lu = Math.hypot(w.ub.x - w.ua.x, uy) || 1, lg = Math.hypot(w.gb.x - w.ga.x, gy) || 1;
  if (w.name === 'הגוף') return (w.ub.x - w.ua.x) / lu < (w.gb.x - w.ga.x) / lg ? 'הטו את הגוף מעט ימינה' : 'הטו את הגוף מעט שמאלה';
  if (w.name === 'הכתפיים') return 'יישרו את קו הכתפיים לפי הדמות';
  const verb = uy / lu > gy / lg ? 'הרימו' : 'הורידו';
  return `${verb} את ${w.name}${side}`;
}

/* pair people with guide figures by left-to-right order on screen */
export function pairUp(users, guides) {
  const cx = P => P.midHip ? P.midHip.x : 0;
  const u = [...users].sort((a, b) => cx(a) - cx(b)), g = [...guides].sort((a, b) => cx(a) - cx(b));
  return g.map((G, i) => [u[i] || null, G]);
}
