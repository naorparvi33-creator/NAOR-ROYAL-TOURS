import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPose, MAT } from './figure.js';
import { TEST } from './poses_test.js';
import { POSES } from './poses.js';
const URLS = { f: 'assets/michelle.glb', m: 'assets/xbot.glb' };
const qs0 = new URLSearchParams(location.search); const W = +(qs0.get('W') || 360), H = +(qs0.get('H') || 480);
const qs = new URLSearchParams(location.search);
(async () => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(qs0.get('bg') || '#7a1420');
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#fff', 2.2); key.position.set(2, 4, 3); key.castShadow = true; scene.add(key);
  scene.add(new THREE.HemisphereLight('#fff', '#552', 0.6));
  const fl = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.ShadowMaterial({ opacity: 0.25 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  const src = qs.get('test') ? TEST : POSES;
  const only = qs.get('only') ? qs.get('only').split(',') : null;
  const list = src.filter(p => (!only || only.includes(p.id)) && (!qs.get('cat') || p.cat === qs.get('cat')));
  const COLS = +(qs.get('cols') || 6);
  const views = (qs.get('views') || '0,40,90').split(',').map(Number);
  const sheet = document.createElement('canvas'); const N = list.length * views.length; sheet.width = W * Math.min(COLS, N); sheet.height = H * Math.ceil(N / COLS);
  const g = sheet.getContext('2d'); document.body.appendChild(sheet);
  const report = [];
  for (let i = 0; i < list.length; i++) {
    const figs = await buildPose(list[i], URLS, MAT.porcelain);
    figs.forEach(f => scene.add(f.root));
    const probs = figs.map((f, j) => f.validate(figs.filter((_, k) => k !== j)));
    report.push({ id: list[i].id, probs });
    const box = new THREE.Box3(); figs.forEach(f => box.expandByObject(f.root));
    const c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y;
    views.forEach((a, v) => {
      const d = Math.max(h, qs0.get('thumbs') ? 1.35 : 0, (box.max.x - box.min.x) * 1.1, (box.max.z - box.min.z) * 1.1) * 2.3, rad = a * Math.PI / 180;
      const tz = qs0.get('thumbs') ? 0.82 : 1; cam.position.set(c.x + Math.sin(rad) * d * tz, c.y + (qs0.get('thumbs') ? 0.25 : 0.1), c.z + Math.cos(rad) * d * tz); cam.lookAt(c);
      const n = i * views.length + v, cx = (n % COLS) * W, cy = Math.floor(n / COLS) * H;
      r.render(scene, cam); g.drawImage(r.domElement, cx, cy);
      if (qs0.get('thumbs')) (window.__thumbs ||= {})[list[i].id] = r.domElement.toDataURL('image/jpeg', 0.86);
      if (!qs0.get('nolabel')) g.fillStyle = '#fff'; else g.fillStyle = 'rgba(0,0,0,0)'; g.font = '16px sans-serif'; g.fillText(`${list[i].id} ${a}°`, cx + 8, cy + 20);
    });
    figs.forEach(f => scene.remove(f.root));
  }
  window.__report = { report }; if(0) window.__x = { rad: { f: (await buildPose({figures:[{model:"f",pose:{}}]},URLS,MAT.porcelain))[0].rad, m: (await buildPose({figures:[{model:"m",pose:{}}]},URLS,MAT.porcelain))[0].rad } }; document.title = 'done';
})().catch(e => { window.__report = 'ERR ' + e.stack; document.title = 'done'; });
