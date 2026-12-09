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
// a bouncy, happy original tune: ukulele-style strums, bass, light drums, glockenspiel melody
const BPM = 118, BEAT = 60 / BPM, E8 = BEAT / 2, SWING = 0.045;
const CHORDS = [[60, 64, 67, 72], [57, 60, 64, 69], [57, 60, 65, 69], [59, 62, 67, 71]]; // C Am F G
const ROOTS = [36, 45, 41, 43];
const MELO = [ // per bar: [eighth, midi]
  [[0, 76], [1, 79], [3, 81], [4, 79], [6, 76]],
  [[0, 72], [1, 76], [3, 74], [4, 72], [6, 69]],
  [[0, 77], [1, 81], [3, 84], [4, 81], [6, 79]],
  [[0, 79], [2, 77], [3, 76], [4, 74], [6, 71], [7, 74]],
  [[0, 76], [1, 79], [3, 84], [4, 83], [5, 81], [6, 79]],
  [[0, 81], [2, 79], [3, 76], [4, 72], [6, 76]],
  [[0, 77], [1, 76], [2, 74], [3, 72], [4, 74], [6, 77]],
  [[0, 79], [2, 74], [4, 71], [5, 74], [6, 72]]
];
const STRUM = [[0, 1], [2, 1], [3, -1], [5, -1], [6, 1], [7, -1]]; // eighths, down/up
function pluck(midi, t, vol) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'triangle'; o2.type = 'square'; o.frequency.value = o2.frequency.value = hz(midi); o2.detune.value = 4;
  const g2 = ac.createGain(); g2.gain.value = 0.18;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.25);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  o.connect(lp); o2.connect(g2).connect(lp); lp.connect(g); out(g, 0.25);
  o.start(t); o2.start(t); o.stop(t + 0.38); o2.stop(t + 0.38);
}
function bass(midi, t) {
  const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(midi);
  lp.type = 'lowpass'; lp.frequency.value = 500;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + BEAT * 0.9);
  o.connect(lp).connect(g); out(g, 0.05); o.start(t); o.stop(t + BEAT);
}
function kick(t) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g); out(g, 0.02); o.start(t); o.stop(t + 0.25);
}
function clap(t) {
  const n = noise(0.2), bp = ac.createBiquadFilter(), g = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.9;
  g.gain.setValueAtTime(0.0001, t);
  [0, 0.012, 0.024].forEach(d => { g.gain.exponentialRampToValueAtTime(0.13, t + d + 0.002); g.gain.exponentialRampToValueAtTime(0.03, t + d + 0.01); });
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  n.connect(bp).connect(g); out(g, 0.3); n.start(t);
}
function shaker(t, vol) {
  const n = noise(0.06), hp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 6500;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  n.connect(hp).connect(g); out(g, 0.1); n.start(t);
}
function scheduleBar(bar, t0) { // bar counts up forever; the first 2 bars are a light intro
  const b8 = bar % 8, ch = CHORDS[b8 % 4], intro = bar < 2;
  const at = e => t0 + e * E8 + (e % 2 ? SWING : 0);
  STRUM.forEach(([e, dir]) => { const notes = dir > 0 ? ch : ch.slice().reverse(); notes.forEach((m, i) => pluck(m, at(e) + i * 0.012, (e === 0 ? 0.06 : 0.042) * (dir > 0 ? 1 : 0.8))); });
  if (!intro) {
    bass(ROOTS[b8 % 4], at(0)); bass(ROOTS[b8 % 4] + 7, at(4)); if (b8 % 2) bass(ROOTS[b8 % 4] + 12, at(6));
    kick(at(0)); kick(at(4)); if (b8 === 3 || b8 === 7) kick(at(7));
    clap(at(2)); clap(at(6));
    for (let e = 0; e < 8; e++) shaker(at(e), e % 2 ? 0.045 : 0.025);
    MELO[b8].forEach(([e, m]) => tine(m, at(e), 0.085, 0.9));
  }
}
export function startMusic() {
  if (!ac || loopTimer) return;
  const BAR = BEAT * 4; let bar = 0, t0 = ac.currentTime + 0.15;
  const pump = () => {
    while (t0 < ac.currentTime + 1.0) { if (t0 > ac.currentTime - 0.05) scheduleBar(bar, t0); bar++; t0 += BAR; }
    loopTimer = setTimeout(pump, 200);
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
