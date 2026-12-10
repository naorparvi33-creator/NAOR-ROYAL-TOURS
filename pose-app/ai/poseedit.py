"""Change the pose of a person in an existing photo — only the moved limb is redrawn.

1. MediaPipe finds the skeleton (free, open source).
2. The chosen limb is moved to its new position (bone lengths kept).
3. Stable Diffusion inpainting + ControlNet OpenPose (free, open source) redraws ONLY
   the area of the old and new limb, guided by the new skeleton.
4. The result is pasted back into the ORIGINAL photo with a soft edge: every pixel outside
   the limb area (face, background, the rest of the body) stays exactly the original.
"""
import math, os
import numpy as np
import cv2
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------- skeleton ----------------
# MediaPipe index -> OpenPose-18 slot
MP2OP = {0: 0, 12: 2, 14: 3, 16: 4, 11: 5, 13: 6, 15: 7, 24: 8, 26: 9, 28: 10, 23: 11, 25: 12, 27: 13, 5: 14, 2: 15, 8: 16, 7: 17}
OP_NAMES = ['nose', 'neck', 'rsho', 'relb', 'rwri', 'lsho', 'lelb', 'lwri', 'rhip', 'rknee', 'rank', 'lhip', 'lknee', 'lank', 'reye', 'leye', 'rear', 'lear']
LIMBS = [[2, 3], [2, 6], [3, 4], [4, 5], [6, 7], [7, 8], [2, 9], [9, 10], [10, 11], [2, 12], [12, 13], [13, 14], [2, 1], [1, 15], [15, 17], [1, 16], [16, 18]]
COLORS = [[255, 0, 0], [255, 85, 0], [255, 170, 0], [255, 255, 0], [170, 255, 0], [85, 255, 0], [0, 255, 0], [0, 255, 85], [0, 255, 170], [0, 255, 255],
          [0, 170, 255], [0, 85, 255], [0, 0, 255], [85, 0, 255], [170, 0, 255], [255, 0, 255], [255, 0, 170], [255, 0, 85]]

_landmarker = None


def detect_pose(img: Image.Image):
    """returns dict name -> np.array([x,y]) in pixels, plus raw mediapipe landmarks"""
    global _landmarker
    import mediapipe as mp
    from mediapipe.tasks.python import vision, BaseOptions
    if _landmarker is None:
        model = os.path.join(HERE, 'pose_landmarker_full.task')
        if not os.path.exists(model):
            import urllib.request
            urllib.request.urlretrieve('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task', model)
        _landmarker = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=model), running_mode=vision.RunningMode.IMAGE, num_poses=1))
    w, h = img.size
    res = _landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(img.convert('RGB'))))
    if not res.pose_landmarks:
        return None
    lm = res.pose_landmarks[0]
    P = {}
    for mi, oi in MP2OP.items():
        P[OP_NAMES[oi]] = np.array([lm[mi].x * w, lm[mi].y * h])
    P['neck'] = (P['rsho'] + P['lsho']) / 2
    # hand tips (index finger) to know where the hand ends
    P['lhand'] = np.array([(lm[19].x + lm[17].x) / 2 * w, (lm[19].y + lm[17].y) / 2 * h])
    P['rhand'] = np.array([(lm[20].x + lm[18].x) / 2 * w, (lm[20].y + lm[18].y) / 2 * h])
    P['lfoot'] = np.array([lm[31].x * w, lm[31].y * h])
    P['rfoot'] = np.array([lm[32].x * w, lm[32].y * h])
    return P


def draw_openpose(P, w, h, box=None, size=None):
    """OpenPose-style skeleton image (what ControlNet understands). box=(x0,y0,x1,y1) crop, size=(W,H) output"""
    x0, y0, x1, y1 = box if box else (0, 0, w, h)
    W, H = size if size else (w, h)
    sx, sy = W / (x1 - x0), H / (y1 - y0)
    canvas = np.zeros((H, W, 3), np.uint8)
    pt = lambda n: ((P[n][0] - x0) * sx, (P[n][1] - y0) * sy)
    stick = max(3, int(round(4 * W / 512)))
    for i, (a, b) in enumerate(LIMBS):
        (xa, ya), (xb, yb) = pt(OP_NAMES[a - 1]), pt(OP_NAMES[b - 1])
        mx, my = (xa + xb) / 2, (ya + yb) / 2
        length = math.hypot(xa - xb, ya - yb)
        ang = math.degrees(math.atan2(ya - yb, xa - xb))
        poly = cv2.ellipse2Poly((int(mx), int(my)), (int(length / 2), stick), int(ang), 0, 360, 1)
        layer = canvas.copy(); cv2.fillConvexPoly(layer, poly, COLORS[i])
        canvas = cv2.addWeighted(canvas, 0.4, layer, 0.6, 0)
    for i in range(18):
        x, y = pt(OP_NAMES[i])
        cv2.circle(canvas, (int(x), int(y)), stick, COLORS[i], -1)
    return Image.fromarray(canvas)


# ---------------- pose changes ----------------
def _ik2(root, L1, L2, target, pole):
    """two-bone IK: returns (mid, end) keeping lengths; mid bends toward pole"""
    d = target - root; dist = np.linalg.norm(d)
    dist = min(max(dist, abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3)
    u = d / (np.linalg.norm(d) + 1e-9)
    a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist)
    hgt = math.sqrt(max(L1 * L1 - a * a, 0))
    n = np.array([-u[1], u[0]])
    if np.dot(n, pole - root) < 0: n = -n
    mid = root + u * a + n * hgt
    end = root + u * dist
    return mid, end


def side_of(P, image_side):
    """'left' / 'right' as seen in the IMAGE -> skeleton prefix 'l' or 'r'"""
    return 'l' if (P['lsho'][0] < P['rsho'][0]) == (image_side == 'left') else 'r'


def change_pose(P, action, image_side):
    s = side_of(P, image_side)
    Q = {k: v.copy() for k, v in P.items()}
    sw = np.linalg.norm(P['lsho'] - P['rsho'])
    out = 1 if (P[s + 'sho'][0] - P['neck'][0]) > 0 else -1  # outward x direction for that side
    sho, elb, wri, hand = Q[s + 'sho'], Q[s + 'elb'], Q[s + 'wri'], Q[s + 'hand']
    L1, L2 = np.linalg.norm(elb - sho), np.linalg.norm(wri - elb)
    Lh = np.linalg.norm(hand - wri)
    if action == 'arm_down':
        a = math.radians(8)
        dirv = np.array([out * math.sin(a), math.cos(a)])
        e = sho + dirv * L1
        w = e + np.array([out * math.sin(math.radians(4)), 1.0]) / np.linalg.norm([math.sin(math.radians(4)), 1]) * L2
        Q[s + 'elb'], Q[s + 'wri'] = e, w
        Q[s + 'hand'] = w + np.array([0, 1.0]) * Lh
    elif action == 'hand_hip':
        hip = Q[s + 'hip']
        target = hip + np.array([out * 0.18 * sw, -0.12 * sw])
        e, w = _ik2(sho, L1, L2, target, sho + np.array([out * 3 * sw, 0]))
        Q[s + 'elb'], Q[s + 'wri'] = e, w
        Q[s + 'hand'] = w + np.array([-out * 0.6, 0.35]) / np.linalg.norm([0.6, 0.35]) * Lh
    elif action == 'arm_up':  # wave / hand up
        e = sho + np.array([out * 0.9, -0.45]) / np.linalg.norm([0.9, 0.45]) * L1
        w = e + np.array([out * 0.15, -1]) / np.linalg.norm([0.15, 1]) * L2
        Q[s + 'elb'], Q[s + 'wri'] = e, w
        Q[s + 'hand'] = w + np.array([0, -1.0]) * Lh
    elif action == 'leg_straight':
        hip, kn, an = Q[s + 'hip'], Q[s + 'knee'], Q[s + 'ank']
        T1, T2 = np.linalg.norm(kn - hip), np.linalg.norm(an - kn)
        a = math.radians(6)
        k = hip + np.array([out * math.sin(a), math.cos(a)]) * T1
        Q[s + 'knee'], Q[s + 'ank'] = k, k + np.array([0, 1.0]) * T2
        Q[s + 'foot'] = Q[s + 'ank'] + (P[s + 'foot'] - P[s + 'ank'])
    else:
        raise ValueError(action)
    return Q


# ---------------- mask of what may change ----------------
def limb_chain(P, s, action):
    if action == 'leg_straight':
        return [P[s + 'hip'], P[s + 'knee'], P[s + 'ank'], P[s + 'foot']], [0.30, 0.24, 0.2]
    return [P[s + 'sho'], P[s + 'elb'], P[s + 'wri'], P[s + 'hand']], [0.26, 0.22, 0.24]


def change_mask(P, Q, action, image_side, w, h):
    s = side_of(P, image_side)
    sw = np.linalg.norm(P['lsho'] - P['rsho'])
    m = np.zeros((h, w), np.uint8)
    for Z in (P, Q):
        pts, radii = limb_chain(Z, s, action)
        for i in range(len(pts) - 1):
            r = int(radii[i] * sw)
            cv2.line(m, tuple(int(v) for v in pts[i]), tuple(int(v) for v in pts[i + 1]), 255, 2 * r)
            cv2.circle(m, tuple(int(v) for v in pts[i + 1]), r, 255, -1)
        cv2.circle(m, tuple(int(v) for v in pts[-1]), int(0.3 * sw), 255, -1)  # whole hand / foot
    # the face is never part of the change
    head_r = int(0.55 * sw)
    cv2.circle(m, tuple(int(v) for v in P['nose']), head_r, 0, -1)
    return m


# ---------------- generation ----------------
_pipe = None


def load_pipe(device=None):
    global _pipe
    if _pipe is not None:
        return _pipe
    import torch
    from diffusers import StableDiffusionControlNetInpaintPipeline, ControlNetModel, UniPCMultistepScheduler
    device = device or ('cuda' if torch.cuda.is_available() else 'cpu')
    dtype = torch.float16 if device == 'cuda' else torch.float32
    cn = ControlNetModel.from_pretrained('lllyasviel/control_v11p_sd15_openpose', variant='fp16', torch_dtype=dtype)
    pipe = StableDiffusionControlNetInpaintPipeline.from_pretrained('Lykon/dreamshaper-8-inpainting', variant='fp16', controlnet=cn,
                                                                    torch_dtype=dtype, safety_checker=None, requires_safety_checker=False)
    pipe.scheduler = UniPCMultistepScheduler.from_config(pipe.scheduler.config)
    pipe = pipe.to(device)
    _pipe = (pipe, device)
    return _pipe


def color_name(rgb):
    r, g, b = [int(v) for v in rgb]
    hsv = cv2.cvtColor(np.uint8([[[r, g, b]]]), cv2.COLOR_RGB2HSV)[0, 0]
    H, S, V = int(hsv[0]) * 2, int(hsv[1]), int(hsv[2])
    if V < 60: return 'black'
    if S < 40: return 'white' if V > 200 else 'grey'
    for lim, name in [(15, 'red'), (40, 'orange'), (65, 'yellow'), (160, 'green'), (200, 'light blue'), (255, 'blue'), (290, 'purple'), (335, 'pink'), (361, 'red')]:
        if H < lim: return ('dark ' + name) if V < 110 else name


def sleeve_hint(img, P, s, action):
    """describe the clothing of the limb that will be redrawn (colour), so it is redrawn the same"""
    a = np.asarray(img)
    if action == 'leg_straight':
        p0, p1, what = P[s + 'hip'], P[s + 'knee'], 'trousers'
    else:
        p0, p1, what = P[s + 'sho'], P[s + 'elb'], 'shirt sleeve'
    sw = np.linalg.norm(P['lsho'] - P['rsho'])
    samples = []
    for t in np.linspace(0.15, 0.45, 7):
        c = p0 + (p1 - p0) * t
        x, y = int(c[0]), int(c[1]); r = max(2, int(0.05 * sw))
        patch = a[max(0, y - r):y + r, max(0, x - r):x + r].reshape(-1, 3)
        if len(patch): samples.append(np.median(patch, 0))
    if not samples: return ''
    return f'{color_name(np.median(samples, 0))} {what}'


def edit(img: Image.Image, action: str, image_side: str, prompt_extra='', steps=25, seed=1, res=640, return_debug=False):
    img = img.convert('RGB')
    # keep phones' huge photos manageable; the final paste is at this size
    if max(img.size) > 2048:
        f = 2048 / max(img.size); img = img.resize((round(img.width * f), round(img.height * f)), Image.LANCZOS)
    w, h = img.size
    P = detect_pose(img)
    if P is None:
        raise RuntimeError('no person found')
    Q = change_pose(P, action, image_side)
    m = change_mask(P, Q, action, image_side, w, h)
    ys, xs = np.nonzero(m)
    if len(xs) == 0:
        raise RuntimeError('empty change area')
    # crop around the change, with context
    bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
    side = int(max(bx1 - bx0, by1 - by0) * 1.35)
    cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
    side = min(side, w, h) if side > min(w, h) else side
    x0 = int(np.clip(cx - side / 2, 0, max(0, w - side))); y0 = int(np.clip(cy - side / 2, 0, max(0, h - side)))
    x1, y1 = min(w, x0 + side), min(h, y0 + side)
    cw, ch = x1 - x0, y1 - y0
    sc = res / max(cw, ch)
    W, H = int(round(cw * sc / 8) * 8), int(round(ch * sc / 8) * 8)
    crop = img.crop((x0, y0, x1, y1)).resize((W, H), Image.LANCZOS)
    mcrop = Image.fromarray(m).crop((x0, y0, x1, y1)).resize((W, H), Image.NEAREST)
    ctrl = draw_openpose(Q, w, h, (x0, y0, x1, y1), (W, H))
    pipe, device = load_pipe()
    import torch
    g = torch.Generator(device='cpu').manual_seed(seed)
    hint = sleeve_hint(img, P, side_of(P, image_side), action)
    limb = 'natural relaxed leg, realistic shoe' if action == 'leg_straight' else 'natural relaxed arm, realistic hand with five fingers'
    prompt = (f'a real photo of a person wearing {hint}, {limb}, same clothes, same skin tone, same lighting, sharp, high detail'
              + (', ' + prompt_extra if prompt_extra else ''))
    print('prompt:', prompt)
    neg = ('deformed, distorted, extra arm, extra hand, extra fingers, missing fingers, fused fingers, bad anatomy, mutated, blurry, '
           'cartoon, painting, watermark, text')
    out = pipe(prompt=prompt, negative_prompt=neg, image=crop, mask_image=mcrop, control_image=ctrl,
               num_inference_steps=steps, guidance_scale=6.5, controlnet_conditioning_scale=1.0, strength=1.0,
               generator=g, width=W, height=H).images[0]
    # paste back ONLY the change area, with a soft edge, into the original
    out = out.resize((cw, ch), Image.LANCZOS)
    feather = max(3, int(0.012 * max(w, h)))
    soft = Image.fromarray(m).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(feather)).crop((x0, y0, x1, y1))
    result = img.copy()
    result.paste(out, (x0, y0), soft)
    if return_debug:
        return result, dict(crop=crop, mask=mcrop, control=ctrl, raw=out)
    return result


if __name__ == '__main__':
    import sys, time
    src, action, side, dst = sys.argv[1:5]
    steps = int(sys.argv[5]) if len(sys.argv) > 5 else 25
    t = time.time()
    r, dbg = edit(Image.open(src), action, side, steps=steps, return_debug=True)
    r.save(dst)
    base = os.path.splitext(dst)[0]
    for k, v in dbg.items(): v.save(f'{base}_{k}.png')
    print('done', round(time.time() - t, 1), 's')
