"""Calm luxurious score + sound design for the NAOR ROYAL TOURS 3D film (36s, synced to frames @30fps)."""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
DUR = 36.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
t_all = np.arange(N) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env_adsr(n, a, d, s, r, sr=SR):
    e = np.ones(n) * s
    A, D, R = int(a * sr), int(d * sr), int(r * sr)
    A = min(A, n)
    e[:A] = np.linspace(0, 1, A)
    if A + D < n:
        e[A:A + D] = np.linspace(1, s, D)
    if R > 0 and R < n:
        e[-R:] *= np.linspace(1, 0, R)
    return e


def place(buf, sig, at):
    i = int(at * SR)
    j = min(N, i + sig.shape[-1])
    if j > i:
        buf[:, i:j] += sig[:, : j - i] if sig.ndim == 2 else sig[: j - i]


def lp(x, fc, order=2):
    return sosfilt(butter(order, fc, "low", fs=SR, output="sos"), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def stereo(x, pan=0.0):
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    return np.vstack([x * l, x * r])


def reverb_ir(seconds=3.2, damp=2.6):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = []
    for ch in range(2):
        noise = rng.standard_normal(n) * np.exp(-damp * tt)
        noise = lp(noise, 6000)
        noise[: int(0.012 * SR)] = 0
        ir.append(noise / np.sqrt(np.sum(noise**2)))
    return ir


IR = reverb_ir()


def verb(x, wet=0.35):
    out = np.zeros((2, x.shape[1]))
    for ch in range(2):
        out[ch] = x[ch] * (1 - wet) + fftconvolve(x[ch], IR[ch])[: x.shape[1]] * wet * 1.6
    return out


# ---------------------------------------------------------------- music
CHORDS = [  # (start, root midi, chord tones)
    (0.0, 38, [62, 66, 69, 73, 76]),  # Dmaj9
    (4.5, 35, [59, 62, 66, 69, 73]),  # Bm9
    (9.0, 31, [59, 62, 66, 69, 74]),  # Gmaj9
    (13.5, 33, [61, 64, 69, 71, 76]),  # A6/9
    (18.0, 38, [62, 66, 69, 73, 78]),  # Dmaj9
    (22.5, 35, [59, 62, 66, 71, 73]),  # Bm9
    (27.0, 31, [59, 62, 66, 69, 74]),  # Gmaj9
    (31.5, 38, [62, 66, 69, 73, 76]),  # Dmaj9 resolve
]

pad = np.zeros((2, N))
piano = np.zeros((2, N))
bass = np.zeros((2, N))

for ci, (start, root, tones) in enumerate(CHORDS):
    end = CHORDS[ci + 1][0] if ci + 1 < len(CHORDS) else DUR
    length = end - start + 1.6
    n = int(length * SR)
    tt = np.arange(n) / SR
    e = env_adsr(n, 1.4, 0.5, 0.85, 1.8)
    for k, m in enumerate(tones):
        f0 = midi(m)
        sig = np.zeros(n)
        for det in (-0.07, 0.0, 0.07):
            fr = f0 * 2 ** (det / 12)
            ph = rng.uniform(0, 2 * np.pi)
            sig += np.sin(2 * np.pi * fr * tt + ph) + 0.28 * np.sin(4 * np.pi * fr * tt + ph) + 0.1 * np.sin(6 * np.pi * fr * tt)
        sig = lp(sig, 2600) * e * 0.022
        place(pad, stereo(sig, pan=(k / (len(tones) - 1)) * 1.2 - 0.6), start)
    # warm sub bass
    fb = midi(root)
    b = (np.sin(2 * np.pi * fb * tt) + 0.25 * np.sin(4 * np.pi * fb * tt)) * env_adsr(n, 0.6, 0.6, 0.8, 1.6) * 0.09
    place(bass, stereo(b), start)


def piano_note(m, dur=2.6, vel=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f0 = midi(m)
    sig = np.zeros(n)
    for h, amp in enumerate([1, 0.45, 0.22, 0.12, 0.06], start=1):
        sig += amp * np.sin(2 * np.pi * f0 * h * 1.0007**h * tt) * np.exp(-tt * (1.6 + h * 0.9))
    att = np.minimum(1, tt / 0.004)
    return lp(sig * att, 5200) * vel * 0.055


# gentle arpeggio enters at 4.5s, fuller from 9s, breathes out for the finale
step = 4.5 / 8
for ci, (start, root, tones) in enumerate(CHORDS):
    if start < 4.5:
        continue
    pattern = [0, 2, 4, 3, 1, 3, 4, 2] if ci % 2 else [0, 2, 3, 4, 2, 3, 1, 4]
    count = 8 if start < 31.5 else 3
    for j in range(count):
        at = start + j * step
        m = tones[pattern[j]] + 12
        vel = (0.55 if start < 9 else 0.85) * (1.0 if j % 4 == 0 else 0.7) * (0.92 + 0.16 * rng.random())
        place(piano, stereo(piano_note(m, vel=vel), pan=0.35 * np.sin(j)), at)
# final resolved chord on the crown
for k, m in enumerate([62, 69, 73, 76, 81]):
    place(piano, stereo(piano_note(m + 12, dur=4.5, vel=0.75), pan=k * 0.2 - 0.4), 31.5 + k * 0.07)

music = verb(pad, 0.5) + verb(piano, 0.42) + bass
music *= np.clip(t_all / 1.2, 0, 1)

# ---------------------------------------------------------------- sound design
sfx = np.zeros((2, N))


def whoosh(dur=1.6, lo=300, hi=4000, peak=0.6, amp=0.22, pan_sweep=0.6):
    n = int(dur * SR)
    tt = np.linspace(0, 1, n)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    segs = 24
    for s in range(segs):
        a, b = s * n // segs, (s + 1) * n // segs
        p = s / (segs - 1)
        fc = lo * (hi / lo) ** (1 - abs(p - peak) / max(peak, 1 - peak))
        out[a:b] = bp(noise, max(80, fc * 0.6), min(SR / 2 - 100, fc * 1.4))[a:b]
    e = np.where(tt < peak, (tt / peak) ** 2, ((1 - tt) / (1 - peak)) ** 1.5)
    out = out * e * amp
    pans = np.linspace(-pan_sweep, pan_sweep, n)
    return np.vstack([out * np.cos((pans + 1) * np.pi / 4), out * np.sin((pans + 1) * np.pi / 4)])


def boom(amp=0.35):
    n = int(2.2 * SR)
    tt = np.arange(n) / SR
    f = 55 * np.exp(-tt * 1.4) + 32
    ph = 2 * np.pi * np.cumsum(f) / SR
    return stereo(np.sin(ph) * np.exp(-tt * 2.2) * amp)


def shimmer(dur, amp=0.05, rise=True, seed=1):
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros((2, n))
    count = int(dur * 38)
    for _ in range(count):
        at = r.random() ** (0.6 if rise else 1.6) * (dur - 0.3)
        m = r.choice([86, 88, 90, 93, 95, 97, 98, 100, 102])
        g = piano_note(m, dur=0.8, vel=0.25 + 0.6 * (at / dur if rise else 1 - at / dur))
        i = int(at * SR)
        j = min(n, i + g.shape[-1])
        out[:, i:j] += stereo(g[: j - i], pan=r.uniform(-0.9, 0.9))
    return out * amp / 0.05


def bell(m=86, amp=0.2, dur=5.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f0 = midi(m)
    sig = np.zeros(n)
    for ratio, a, dk in [(1, 1, 0.9), (2.76, 0.5, 1.6), (5.4, 0.25, 2.4), (8.93, 0.12, 3.5), (0.5, 0.3, 0.7)]:
        sig += a * np.sin(2 * np.pi * f0 * ratio * tt) * np.exp(-tt * dk)
    return stereo(sig * np.minimum(1, tt / 0.002) * amp)


def fr(f):
    return f / 30.0


# 1 · particles gather into the crown
place(sfx, shimmer(4.2, amp=0.05, rise=True, seed=3), 0.1)
place(sfx, whoosh(4.4, 200, 2600, peak=0.92, amp=0.09, pan_sweep=0.2), 0.0)
place(sfx, bell(81, 0.08), fr(118))
# 2 · crown turns into a portal, flight through it
place(sfx, whoosh(1.9, 250, 6000, peak=0.62, amp=0.26), fr(232) - 1.2)
place(sfx, boom(0.3), fr(232))
# 3 · takeoff: long airy jet swell
jet = whoosh(4.2, 120, 1800, peak=0.45, amp=0.13, pan_sweep=-0.5)
place(sfx, jet, fr(300))
for ff in (380, 446, 512, 578):  # cards gliding past
    place(sfx, whoosh(1.1, 500, 5000, peak=0.5, amp=0.07, pan_sweep=0.8 if ff % 2 else -0.8), fr(ff))
# 4 · Naor: a soft warm chime
place(sfx, bell(78, 0.07), fr(700))
# 5 · portrait dissolves into particles
place(sfx, shimmer(2.6, amp=0.06, rise=False, seed=9), fr(842))
place(sfx, whoosh(2.2, 400, 7000, peak=0.25, amp=0.16, pan_sweep=0.9), fr(842))
place(sfx, whoosh(1.6, 200, 3000, peak=0.8, amp=0.14), fr(885) - 1.2)
# 6 · crown reforms: golden bell + low hit, then CTA sparkle
place(sfx, boom(0.26), fr(948))
place(sfx, bell(86, 0.16), fr(948))
place(sfx, bell(93, 0.07), fr(952))
place(sfx, shimmer(1.2, amp=0.035, rise=False, seed=5), fr(1012))
place(sfx, bell(98, 0.05, 2.5), fr(1014))

sfx = verb(sfx, 0.3)

mix = music * 0.9 + sfx
fade = np.ones(N)
fs = int(1.6 * SR)
fade[-fs:] = np.linspace(1, 0, fs) ** 1.5
mix *= fade
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
peak = np.max(np.abs(mix))
mix = mix / peak * 0.89
wavfile.write(sys.argv[1], SR, (mix.T * 32767).astype(np.int16))
print("written", sys.argv[1], f"{DUR}s")
