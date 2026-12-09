import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPose, MAT } from './figure.js';
import { POSES } from './poses.js';
import { personToScreen, withMids, compare, hint, pairUp, SEGS } from './match.js';

const URLS = { f: 'assets/michelle.glb', m: 'assets/xbot.glb' };
const $ = s => document.querySelector(s);
const CATS = [['women', 'נשים'], ['men', 'גברים'], ['couples', 'זוגות']];
const LEVEL = ['', 'קל', 'בינוני', 'מאתגר'];
const qs = new URLSearchParams(location.search);

/* ---------------- shared 3D setup ---------------- */
function makeStage(canvas, { alpha = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#fff', 2.0); key.position.set(1.5, 4, 3); scene.add(key);
  scene.add(new THREE.HemisphereLight('#fff', '#5a2a2a', 0.5));
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  return { r, scene, cam, key };
}
function bounds(figs) { const b = new THREE.Box3(); figs.forEach(f => f.root.traverse(o => { if (o.isBone) b.expandByPoint(o.getWorldPosition(new THREE.Vector3())); })); b.max.y += 0.12; b.min.y = 0; return b; }

/* ---------------- library ---------------- */
let cat = 'women';
function renderLibrary() {
  $('#tabs').innerHTML = CATS.map(([k, n]) => `<button class="tab ${k === cat ? 'on' : ''}" data-cat="${k}">${n}</button>`).join('');
  $('#grid').innerHTML = POSES.filter(p => p.cat === cat).map(p => `
    <button class="card" data-id="${p.id}">
      <img src="thumbs/${p.id}.jpg" alt="${p.name}" loading="lazy">
      <span class="cname">${p.name}</span><span class="lvl l${p.level}">${LEVEL[p.level]}</span>
    </button>`).join('');
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) { cat = b.dataset.cat; renderLibrary(); } });
$('#grid').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openPose(c.dataset.id); });

/* ---------------- pose detail (3D viewer) ---------------- */
let viewer, current, currentFigs = [];
async function openPose(id) {
  current = POSES.find(p => p.id === id);
  show('detail');
  $('#dName').textContent = current.name;
  $('#dTips').innerHTML = current.tips.map(t => `<li>${t}</li>`).join('');
  $('#dLevel').textContent = LEVEL[current.level];
  if (!viewer) {
    viewer = makeStage($('#viewer'));
    viewer.scene.background = new THREE.Color('#7d1622');
    const fl = new THREE.Mesh(new THREE.CircleGeometry(2.5, 64), new THREE.ShadowMaterial({ opacity: 0.28 }));
    fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; viewer.scene.add(fl);
    viewer.r.shadowMap.enabled = true; viewer.key.castShadow = true; viewer.key.shadow.mapSize.set(1024, 1024);
    viewer.key.shadow.camera.left = viewer.key.shadow.camera.bottom = -2; viewer.key.shadow.camera.right = viewer.key.shadow.camera.top = 2;
    viewer.ctl = new OrbitControls(viewer.cam, viewer.r.domElement);
    viewer.ctl.enableDamping = true; viewer.ctl.enablePan = false; viewer.ctl.minPolarAngle = 0.5; viewer.ctl.maxPolarAngle = 1.75;
    viewer.ctl.autoRotate = true; viewer.ctl.autoRotateSpeed = 0.6;
    viewer.ctl.addEventListener('start', () => viewer.ctl.autoRotate = false);
    const loop = () => { requestAnimationFrame(loop); if (screen_ !== 'detail') return; resizeTo(viewer, $('#viewer')); viewer.ctl.update(); viewer.r.render(viewer.scene, viewer.cam); };
    loop();
  }
  currentFigs.forEach(f => viewer.scene.remove(f.root));
  $('#dLoading').hidden = false;
  currentFigs = await buildPose(current, URLS, MAT.porcelain);
  if (current !== POSES.find(p => p.id === id)) return;
  currentFigs.forEach(f => viewer.scene.add(f.root));
  $('#dLoading').hidden = true;
  const b = bounds(currentFigs), c = b.getCenter(new THREE.Vector3()), h = b.max.y;
  const d = Math.max(h, (b.max.x - b.min.x) * 1.2) * 2.4;
  viewer.ctl.target.set(c.x, h * 0.5, c.z);
  viewer.cam.position.set(c.x + d * Math.sin(0.25), h * 0.55, c.z + d * Math.cos(0.25));
  viewer.ctl.minDistance = d * 0.5; viewer.ctl.maxDistance = d * 1.6;
  viewer.ctl.autoRotate = true;
}
function resizeTo(st, el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (st._w !== w || st._h !== h) { st._w = w; st._h = h; st.r.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix(); }
}

/* ---------------- screens ---------------- */
let screen_ = 'library';
function show(s) {
  screen_ = s;
  document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === s));
  if (s !== 'camera') stopCamera();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  const go = b.dataset.go;
  if (go === 'library') show('library');
  if (go === 'detail') show('detail');
  if (go === 'camera') openCamera();
});

/* ---------------- camera ---------------- */
let stream = null, facing = 'user', ghost, ghostFigs = [], ghostFlip = false, landmarker = null, lmLoading = null;
let smooth = null, autoOn = true, holdSince = 0, counting = false, lastDetect = 0, tipIdx = 0, tipTimer = 0, guidePts = [];
const video = $('#video');

async function openCamera() {
  show('camera');
  $('#camTip').textContent = current.tips[0]; tipIdx = 0;
  $('#camName').textContent = current.name;
  setScore(null);
  if (!navigator.mediaDevices?.getUserMedia) return camError('הדפדפן הזה לא מאפשר גישה למצלמה. פתחו את הקישור בספארי או בכרום.');
  try {
    await startStream();
  } catch (err) {
    return camError(err && err.name === 'NotAllowedError'
      ? 'לא ניתנה הרשאה למצלמה. אשרו גישה למצלמה בהגדרות הדפדפן ונסו שוב.'
      : 'לא הצלחנו לפתוח את המצלמה. ודאו שאין אפליקציה אחרת שמשתמשת בה.');
  }
  $('#camErr').hidden = true;
  await setupGhost();
  ensureLandmarker();
  camLoop();
}
function camError(msg) { $('#camErr').hidden = false; $('#camErrMsg').textContent = msg; }
async function startStream() {
  stopTracks();
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', '');
  await video.play();
  const mirror = facing === 'user';
  video.classList.toggle('mirror', mirror);
}
function stopTracks() { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
function stopCamera() { stopTracks(); counting = false; $('#count').hidden = true; }

async function setupGhost() {
  if (!ghost) {
    ghost = makeStage($('#ghost'), { alpha: true });
    ghost.r.setClearColor(0x000000, 0);
  }
  ghostFigs.forEach(f => ghost.scene.remove(f.root));
  ghostFigs = await buildPose(current, URLS, MAT.porcelain);
  ghostFigs.forEach(f => ghost.scene.add(f.root));
  ghost.dirty = true;
}
function frameGhost() {
  const el = $('#ghost'); resizeTo(ghost, el);
  const W = ghost._w, H = ghost._h;
  const b = bounds(ghostFigs), c = b.getCenter(new THREE.Vector3());
  const h = b.max.y, wdt = b.max.x - b.min.x;
  // fit the figure to ~74% of the frame height (or width for wide couple poses), standing near the bottom
  const fov = ghost.cam.fov * Math.PI / 180;
  const need = Math.max(Math.max(h, 1.7) / 0.74, (wdt / 0.8) / ghost.cam.aspect); // low poses keep real-life scale
  const d = need / 2 / Math.tan(fov / 2);
  const viewH = 2 * d * Math.tan(fov / 2);
  ghost.cam.position.set(c.x, viewH / 2 - viewH * 0.06, c.z + d);   // floor sits 6% above the bottom edge
  ghost.cam.lookAt(c.x, ghost.cam.position.y, c.z);
  ghost.cam.updateMatrixWorld(); ghost.cam.updateProjectionMatrix();
  ghost.r.domElement.style.transform = ghostFlip ? 'scaleX(-1)' : '';
  ghost.r.render(ghost.scene, ghost.cam);
  // guide landmarks in screen pixels
  guidePts = ghostFigs.map(f => {
    const L = f.landmarks(), P = {};
    for (const k in L) {
      const v = L[k].clone().project(ghost.cam);
      let x = (v.x + 1) / 2 * W; if (ghostFlip) x = W - x;
      const key = ghostFlip ? (k[0] === 'l' ? 'r' + k.slice(1) : k[0] === 'r' ? 'l' + k.slice(1) : k) : k;
      P[key] = { x, y: (1 - v.y) / 2 * H, v: 1 };
    }
    return withMids(P);
  });
}

function ensureLandmarker() {
  if (landmarker || lmLoading) return lmLoading;
  $('#mpState').hidden = false;
  lmLoading = (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(new URL('mp/', location.href).href);
    const opts = d => ({ baseOptions: { modelAssetPath: new URL('mp/pose_landmarker_lite.task', location.href).href, delegate: d }, runningMode: 'VIDEO', numPoses: current.figures.length > 1 ? 2 : 1, minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3, minTrackingConfidence: 0.4 });
    try { landmarker = await PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { landmarker = await PoseLandmarker.createFromOptions(files, opts('CPU')); }
    landmarker._n = current.figures.length > 1 ? 2 : 1;
    $('#mpState').hidden = true;
  })().catch(e => { console.error(e); $('#mpState').textContent = 'זיהוי התנוחה לא זמין במכשיר הזה – אפשר עדיין לצלם עם הדמות'; lmLoading = null; });
  return lmLoading;
}

function camLoop() {
  if (screen_ !== 'camera' || !stream) return;
  requestAnimationFrame(camLoop);
  frameGhost();
  const now = performance.now();
  if (now - tipTimer > 4500) { tipTimer = now; tipIdx = (tipIdx + 1) % current.tips.length; $('#camTip').textContent = current.tips[tipIdx]; }
  if (!landmarker || video.readyState < 2 || now - lastDetect < 66) return;
  lastDetect = now;
  const want = current.figures.length > 1 ? 2 : 1;
  if (landmarker._n !== want) { landmarker.setOptions({ numPoses: want }); landmarker._n = want; }
  let res;
  try { res = landmarker.detectForVideo(video, now); } catch (e) { return; }
  const el = $('#ghost'), sw = el.clientWidth, sh = el.clientHeight;
  const view = { vw: video.videoWidth, vh: video.videoHeight, sw, sh, mirror: facing === 'user' };
  const users = (res.landmarks || []).map(l => personToScreen(l, view));
  if (!users.length) { smooth = null; clearSkel(); setScore(null, 'היכנסו לפריים – עמדו כך שכל הגוף ייראה'); holdSince = 0; return; }
  if (users.length < want) { clearSkel(); setScore(null, 'צריך את שניכם בפריים'); holdSince = 0; return; }
  const pairs = pairUp(users, guidePts);
  const results = pairs.map(([u, g]) => compare(u, g));
  const raw = results.reduce((t, r) => t + r.score, 0) / results.length;
  smooth = smooth == null ? raw : smooth * 0.55 + raw * 0.45;
  const score = Math.round(smooth);
  const worst = results.reduce((a, b) => (a.score < b.score ? a : b));
  colorSkeleton(pairs, results, sw, sh);
  setScore(score, score >= 85 ? 'מושלם! החזיקו...' : hint(worst, sw) || 'כמעט! עוד קצת');
  if (autoOn && score >= 85) { if (!holdSince) holdSince = now; if (now - holdSince > 700 && !counting) countdown(); }
  else holdSince = 0;
}

function colorSkeleton(pairs, results, sw, sh) {
  const c = $('#skel'), dpr = Math.min(devicePixelRatio, 2);
  if (c.width !== sw * dpr) { c.width = sw * dpr; c.height = sh * dpr; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, sw, sh);
  g.lineCap = 'round';
  results.forEach(r => {
    for (const s of r.segs) {
      if (s.ok === null || !s.ua) continue;
      g.strokeStyle = s.sc > 0.8 ? 'rgba(80,230,140,.95)' : s.sc > 0.5 ? 'rgba(255,205,80,.95)' : 'rgba(255,80,90,.95)';
      g.lineWidth = 6; g.beginPath(); g.moveTo(s.ua.x, s.ua.y); g.lineTo(s.ub.x, s.ub.y); g.stroke();
    }
  });
}
function clearSkel() { const c = $('#skel'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }

function setScore(v, msg) {
  const el = $('#score');
  if (v == null) { el.classList.add('idle'); $('#scoreNum').textContent = '--'; }
  else { el.classList.remove('idle'); $('#scoreNum').textContent = v; el.style.setProperty('--p', v); el.classList.toggle('good', v >= 85); }
  $('#hint').textContent = msg || '';
  $('#hint').hidden = !msg;
}

function countdown() {
  counting = true; let n = 3; const el = $('#count'); el.hidden = false; el.textContent = n;
  const t = setInterval(() => {
    n--;
    if (n > 0) { el.textContent = n; return; }
    clearInterval(t); el.hidden = true; counting = false; holdSince = 0;
    if (screen_ === 'camera') capture();
  }, 800);
}

/* the photo is exactly what was on screen (minus the guide) */
function capture() {
  if (!stream || video.readyState < 2) return;
  const el = $('#ghost'), sw = el.clientWidth, sh = el.clientHeight, vw = video.videoWidth, vh = video.videoHeight;
  const s = Math.max(sw / vw, sh / vh), cw = sw / s, ch = sh / s, sx = (vw - cw) / 2, sy = (vh - ch) / 2;
  const out = document.createElement('canvas'); out.width = Math.round(cw); out.height = Math.round(ch);
  const g = out.getContext('2d');
  if (facing === 'user') { g.translate(out.width, 0); g.scale(-1, 1); }
  g.drawImage(video, sx, sy, cw, ch, 0, 0, out.width, out.height);
  flash();
  out.toBlob(b => {
    lastPhoto = b;
    $('#photo').src = URL.createObjectURL(b);
    show('result');
  }, 'image/jpeg', 0.93);
}
let lastPhoto = null;
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

$('#shutter').addEventListener('click', () => { if (!counting) capture(); });
$('#flip').addEventListener('click', async () => { facing = facing === 'user' ? 'environment' : 'user'; try { await startStream(); } catch (e) { facing = facing === 'user' ? 'environment' : 'user'; await startStream().catch(() => {}); } });
$('#mirrorGhost').addEventListener('click', e => { ghostFlip = !ghostFlip; e.currentTarget.classList.toggle('on', ghostFlip); });
$('#auto').addEventListener('click', e => { autoOn = !autoOn; e.currentTarget.classList.toggle('on', autoOn); });
$('#ghostVis').addEventListener('click', e => { const g = $('#ghost'); g.classList.toggle('faint'); e.currentTarget.classList.toggle('on', !g.classList.contains('faint')); });
$('#retry').addEventListener('click', () => openCamera());
$('#retake').addEventListener('click', () => openCamera());
$('#save').addEventListener('click', async () => {
  if (!lastPhoto) return;
  const file = new File([lastPhoto], `pose-${current.id}-${Date.now()}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: current.name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
});

/* ---------------- boot ---------------- */
renderLibrary();
if (qs.get('pose')) openPose(qs.get('pose'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { POSES, openPose, openCamera, compare, personToScreen, get guidePts() { return guidePts; }, get score() { return $('#scoreNum').textContent; } };
