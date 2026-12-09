// Tiny WebAudio sound kit: a music-box lullaby + cute sound effects. No files needed.
let ac = null, master = null, dry = null, wet = null, muted = false, loopTimer = null;

function impulse(sec, decay) {
  const len = ac.sampleRate * sec, b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
  return b;
}
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let NB = null;
export function initAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  // iPhone: play through the media channel so the silent switch doesn't mute us
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  if (ac.state !== 'running') ac.resume();
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
  if (IOS && ac.createMediaStreamDestination) {
    try {
      const dest = ac.createMediaStreamDestination(), el = document.createElement('audio');
      el.setAttribute('playsinline', ''); el.srcObject = dest.stream;
      const p = el.play();
      if (p && p.then) p.then(() => { master.disconnect(); master.connect(dest); }).catch(() => {});
      window.__aud = el;
    } catch (e) {}
  }
  // one shared noise buffer instead of a new one for every sound
  NB = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); { const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  addEventListener('pointerdown', () => { if (ac.state !== 'running') ac.resume(); });
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(master);
  dry = ac.createGain(); dry.gain.value = 1; dry.connect(comp);
  const rev = ac.createConvolver(); rev.buffer = impulse(3.2, 2.6);
  wet = ac.createGain(); wet.gain.value = 0.42; rev.connect(wet).connect(comp);
  wet.input = rev;
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.08); }
export const isMuted = () => muted;

function out(node, send = 0.6) { node.connect(dry); const s = ac.createGain(); s.gain.value = send; node.connect(s).connect(wet.input); }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

// music-box tine: bright attack, long glassy decay
function tine(midi, t, vol = 0.12, dur = 2.2) {
  const f = hz(midi), g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  [[1, 1], [3.0, 0.22], [5.98, 0.06], [2.0, 0.12]].forEach(([m, a]) => {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m;
    og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(0.0005, t + dur / (m * 0.8 + 0.2));
    o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.1);
  });
  out(g, 0.7);
}
// warm soft pad note
function pad(midi, t, dur, vol = 0.028) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.6); g.gain.setValueAtTime(vol, t + dur - 0.6); g.gain.linearRampToValueAtTime(0, t + dur + 0.4);
  [-6, 6].forEach(dt => { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(midi); o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + dur + 0.5); });
  lp.connect(g); out(g, 0.8);
}
// an original gentle lullaby (C major), 8 bars of 4 beats, beat = 0.6s
const B = 0.6;
const MEL = [ // [beat, midi]
  [0, 76], [1, 79], [2, 84], [3, 83], [4, 79], [6, 76],
  [8, 77], [9, 81], [10, 86], [11, 84], [12, 81], [14, 77],
  [16, 76], [17, 79], [18, 84], [19, 88], [20, 86], [21, 84], [22, 83], [23, 81],
  [24, 79], [25, 76], [26, 77], [27, 74], [28, 72], [30, 79], [31, 84]
];
const CH = [[48, 55, 64], [53, 57, 65], [48, 55, 64], [55, 59, 62], [57, 60, 64], [53, 57, 60], [48, 52, 55], [43, 55, 59]];
function scheduleLoop(t0) {
  MEL.forEach(([b, m]) => tine(m, t0 + b * B, 0.11));
  CH.forEach((c, i) => {
    c.forEach(m => pad(m, t0 + i * 4 * B, 4 * B));
    [0, 1, 2, 1].forEach((k, j) => tine(c[k] + 12, t0 + (i * 4 + j) * B + B * 0.5, 0.035, 1.4));
  });
}
// notes are scheduled a second ahead, a few at a time, so there is never a big burst of work
export function startMusic() {
  if (!ac || loopTimer) return;
  const EV = [];
  MEL.forEach(([b, m]) => EV.push([b * B, 0, m]));
  CH.forEach((c, i) => { c.forEach(m => EV.push([i * 4 * B, 1, m])); [0, 1, 2, 1].forEach((k, j) => EV.push([(i * 4 + j) * B + B * 0.5, 2, c[k] + 12])); });
  EV.sort((a, b) => a[0] - b[0]);
  const L = 32 * B; let t0 = ac.currentTime + 0.2, idx = 0;
  const pump = () => {
    const horizon = ac.currentTime + 1.2;
    for (;;) {
      if (idx >= EV.length) { idx = 0; t0 += L; }
      const [b, kind, m] = EV[idx], at = t0 + b; if (at > horizon) break;
      if (at > ac.currentTime - 0.02) { if (kind === 0) tine(m, at, 0.11); else if (kind === 1) pad(m, at, 4 * B); else tine(m, at, 0.035, 1.4); }
      idx++;
    }
    loopTimer = setTimeout(pump, 250);
  };
  pump();
}

function noise(dur) { const s = ac.createBufferSource(); s.buffer = NB; const st = s.start.bind(s); s.start = (w = 0) => st(w, Math.random() * (3.9 - dur), dur); return s; }

export function sfx(name) {
  if (!ac) return; const t = ac.currentTime + 0.01;
  if (name === 'boing') {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.18); o.frequency.exponentialRampToValueAtTime(170, t + 0.32);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g); out(g, 0.25); o.start(t); o.stop(t + 0.5);
    const n = noise(0.2), lp = ac.createBiquadFilter(), ng = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 300;
    ng.gain.setValueAtTime(0.4, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18); n.connect(lp).connect(ng); out(ng, 0.1); n.start(t);
  } else if (name === 'pop') {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); out(g, 0.4); o.start(t); o.stop(t + 0.2);
  } else if (name === 'whoosh') {
    const n = noise(1.8), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 1.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    n.connect(bp).connect(g); out(g, 0.6); n.start(t);
    [79, 84, 88].forEach((m, i) => tine(m, t + 0.1 + i * 0.12, 0.05, 1.5));
  } else if (name === 'sparkle') {
    [84, 88, 91, 96, 100, 103].forEach((m, i) => tine(m, t + i * 0.07, 0.07, 1.8));
  } else if (name === 'blip') {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(700 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); out(g, 0.5); o.start(t); o.stop(t + 0.1);
  }
}

export function sfx2(name, opt = 0) {
  if (!ac) return; const t = ac.currentTime + 0.01;
  const env = (g, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const voice = (f0, f1, dur, vol, form = 1300) => { // a tiny cartoon voice blip
    const o = ac.createOscillator(), bp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    bp.type = 'bandpass'; bp.frequency.value = form; bp.Q.value = 1.4; lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp).connect(lp).connect(g); out(g, 0.25); o.start(t); o.stop(t + dur + 0.05);
  };
  if (name === 'hup') { voice(420, 640, 0.13, 0.2, 1400);
  } else if (name === 'whoa') { voice(520, 300, 0.32, 0.16, 1000);
  } else if (name === 'yay') { voice(480, 760, 0.22, 0.17, 1500);
  } else if (name === 'grunt') { voice(260, 200, 0.16, 0.13, 900);
  } else if (name === 'skid') {
    const n = noise(0.7), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(2200, t); bp.frequency.exponentialRampToValueAtTime(500, t + 0.6);
    env(g, 0.03, 0.6, 0.2); n.connect(bp).connect(g); out(g, 0.2); n.start(t);
  } else if (name === 'splash') {
    const n = noise(0.3), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
    env(g, 0.01, 0.25, 0.12); n.connect(bp).connect(g); out(g, 0.4); n.start(t);
    for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), og = ac.createGain(), d = 0.03 + i * 0.05 + Math.random() * 0.03; o.type = 'sine';
      o.frequency.setValueAtTime(600 + Math.random() * 500, t + d); o.frequency.exponentialRampToValueAtTime(1600 + Math.random() * 800, t + d + 0.06);
      og.gain.setValueAtTime(0.0001, t + d); og.gain.exponentialRampToValueAtTime(0.05, t + d + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.07);
      o.connect(og); out(og, 0.5); o.start(t + d); o.stop(t + d + 0.1); }
  } else if (name === 'phew') {
    const n = noise(0.7), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.Q.value = 2;
    bp.frequency.setValueAtTime(1500, t); bp.frequency.exponentialRampToValueAtTime(700, t + 0.6);
    env(g, 0.06, 0.55, 0.2); n.connect(bp).connect(g); out(g, 0.3); n.start(t);
  } else if (name === 'step') {
    const n = noise(0.12), lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = (opt ? 700 : 260) + Math.random() * 80;
    env(g, 0.005, 0.09, opt === 2 ? 0.4 : 0.22); n.connect(lp).connect(g); out(g, 0.08); n.start(t);
    const n2 = noise(0.08), hp = ac.createBiquadFilter(), g2 = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 3000;
    env(g2, 0.005, 0.06, 0.025); n2.connect(hp).connect(g2); out(g2, 0.1); n2.start(t);
  } else if (name === 'pant') { // "hah" — opt 0 = out-breath, 1 = in-breath
    const n = noise(0.3), bp = ac.createBiquadFilter(), bp2 = ac.createBiquadFilter(), g = ac.createGain();
    bp.type = 'bandpass'; bp.frequency.value = opt ? 1500 : 1100; bp.Q.value = 2.2; bp2.type = 'bandpass'; bp2.frequency.value = opt ? 2600 : 2300; bp2.Q.value = 3;
    const m = ac.createGain(); m.gain.value = 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(opt ? 0.12 : 0.22, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + (opt ? 0.16 : 0.22));
    n.connect(bp).connect(m); n.connect(bp2).connect(m); m.connect(g); out(g, 0.25); n.start(t);
  } else if (name === 'ahem') {
    [0, 0.2].forEach((d, i) => {
      const o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 800;
      o.frequency.setValueAtTime(i ? 210 : 170, t + d); o.frequency.exponentialRampToValueAtTime(i ? 150 : 140, t + d + 0.15);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.09, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.17);
      o.connect(lp).connect(g); out(g, 0.3); o.start(t + d); o.stop(t + d + 0.2);
    });
  } else if (name === 'ding') { tine(96, t, 0.09, 1.6); tine(103, t + 0.08, 0.06, 1.6);
  } else if (name === 'unroll') {
    const n = noise(0.5), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(2500, t + 0.4); bp.Q.value = 0.8;
    env(g, 0.05, 0.4, 0.12); n.connect(bp).connect(g); out(g, 0.3); n.start(t);
  } else if (name === 'scratch') {
    const n = noise(0.09), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'bandpass'; hp.frequency.value = 3500 + Math.random() * 1500; hp.Q.value = 1.5;
    env(g, 0.01, 0.07, 0.05); n.connect(hp).connect(g); out(g, 0.2); n.start(t);
  } else if (name === 'launch') {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.025, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(g); out(g, 0.6); o.start(t); o.stop(t + 1);
  } else if (name === 'boom') {
    const n = noise(2.2), lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    env(g, 0.01, 1.8, 0.45 * (opt || 1)); n.connect(lp).connect(g); out(g, 0.7); n.start(t);
    for (let i = 0; i < 26; i++) { const d = 0.25 + Math.random() * 1.1, c = noise(0.02), hp = ac.createBiquadFilter(), cg = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 2500;
      cg.gain.setValueAtTime(0.0001, t + d); cg.gain.exponentialRampToValueAtTime(0.05 * Math.random() + 0.01, t + d + 0.003); cg.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.02);
      c.connect(hp).connect(cg); out(cg, 0.5); c.start(t + d); }
  }
}
