"""
Turns a photo into the lightning portrait on the welcome screen.

    python scripts/make_portrait.py photo.png cutout.png depth.npy [preview.png]

  photo.png   a square, front-facing photo
  cutout.png  the same photo with a transparent background (e.g. rembg)
  depth.npy   a depth map of the photo, larger = nearer (e.g. Depth Anything V2)

Thousands of jagged strands are traced along the features of the face. Each one
is placed where the picture still needs light, so together they add up to the
photo's own tones: the likeness comes from the photo and nothing is redrawn.

Writes public/portrait.bin, which src/lib/portrait.ts reads. It holds only the
strands; no part of the photo is published.

Requires:  pip install numpy opencv-python-headless
"""

import pathlib
import struct
import sys

import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
CROP = (134, 176, 382)  # left, top, size: head and shoulders in the photo
N = 1528                # working resolution (4x the crop)
FACE = (325, 305)       # centre of the face in the photo
# Eyes and smile, in photo pixels: (x, y, half width, half height). Finer strands here.
DETAILS = [(297, 287, 19, 11), (353, 288, 19, 11), (325, 345, 31, 13)]
SEGMENTS = 95000        # line pieces to spend on the portrait
ARCS = 90               # forks that jump off the outline
SLOPE = 1.15            # steepest depth change allowed, so turning never folds the face
rng = np.random.default_rng(7)

photo, cut, depth_path, *preview = sys.argv[1:]
x0, y0, size = CROP
S = N / size


def crop(img, interp=cv2.INTER_LANCZOS4):
    return cv2.resize(img[y0:y0 + size, x0:x0 + size], (N, N), interpolation=interp)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def blur(img, s):
    return cv2.GaussianBlur(img, (0, 0), s)


rgb = cv2.imread(photo).astype(np.float32) / 255
mask_src = (cv2.imread(cut, cv2.IMREAD_UNCHANGED)[:, :, 3] / 255).astype(np.float32)
depth_src = np.load(depth_path).astype(np.float32)

yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
fx, fy = (FACE[0] - x0) * S, (FACE[1] - y0) * S
face = smooth((1.32 - np.hypot((xx - fx) / (72 * S), (yy - fy) / (108 * S))) / 0.3)

fine_area = np.zeros((N, N), np.float32)
for cx, cy, hw, hh in DETAILS:
    d = np.hypot((xx - (cx - x0) * S) / (hw * S), (yy - (cy - y0) * S) / (hh * S))
    fine_area = np.maximum(fine_area, smooth((1.35 - d) / 0.45))

# ---- how much light each spot should get ----
# Red light from the background spills on the edges, so green carries the true tones.
lum = crop(rgb[:, :, 1] * 0.7 + rgb[:, :, 2] * 0.2 + rgb[:, :, 0] * 0.1)
mask = np.clip(crop(mask_src), 0, 1)
lum = np.clip(lum, 0, 1)
fine = lum - blur(lum, 2.2 * S)
tone = lum + fine * (0.8 * face + 0.7 * (1 - face))
face_t = np.clip((tone - 0.05) / 0.72, 0, 1.1) ** 1.4 * 0.9
face_t = face_t * (1 + 0.2 * fine_area)
cloth_t = np.clip((tone - 0.08) / 0.8, 0, 1) ** 1.15 * 0.5
target = face_t * face + cloth_t * (1 - face)
inside = blur(mask, 0.6 * S)
rim = np.clip(1 - np.abs(inside - 0.55) / 0.35, 0, 1) * (mask > 0.3)
# Hair and beard are dark, so they get light from their own texture.
hair = smooth((0.34 - blur(lum, 1.5 * S)) / 0.14) * face
target = np.maximum(target, 0.05 + 0.07 * face + hair * np.clip(fine * 3.2, 0, 0.42)) + rim * 0.16
fade = smooth((N * 0.99 - yy) / (N * 0.3)) * smooth(xx / (N * 0.16)) * smooth((N - xx) / (N * 0.16))
target = np.clip(target, 0, 1.15) * (mask > 0.45) * np.maximum(fade, face)

# ---- the direction strands run in: along the features ----
g = blur(lum, 0.5 * S)
gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
jxx, jyy, jxy = (blur(a, 1.6 * S) for a in (gx * gx, gy * gy, gx * gy))
# A gentle default curve around the face, for flat areas such as the cheeks.
ax, ay = (xx - fx) / (72 * S), (yy - fy) / (108 * S)
w = np.percentile(jxx + jyy, 35) + 1e-9
r2 = ax * ax + ay * ay + 0.15
jxx, jyy, jxy = jxx + w * ax * ax / r2, jyy + w * ay * ay / r2, jxy + w * ax * ay / r2
angle = 0.5 * np.arctan2(2 * jxy, jxx - jyy) + np.pi / 2
tx, ty = np.cos(angle), np.sin(angle)

# ---- depth: the model's map plus a little roundness ----
dep = crop(depth_src, cv2.INTER_CUBIC)
person = mask > 0.6
lo, hi = np.percentile(dep[person], [2, 98])
dep = np.clip((dep - lo) / (hi - lo), 0, 1)
hd = np.hypot((xx - fx) / (70 * S), (yy - fy) / (108 * S))
dome = np.sqrt(np.clip(1 - np.minimum(hd, 1) ** 2, 0, 1))
fd = crop(depth_src, cv2.INTER_CUBIC)
core = hd < 0.8
fl, fh = np.percentile(fd[core], [3, 99])
detail = np.clip((fd - fl) / (fh - fl), 0, 1)
z = np.where(person, 0.30 * dep + 0.42 * dome + 0.24 * detail * smooth((1.05 - hd) / 0.3), 0.2)
z = np.clip(blur(z.astype(np.float32), 0.8 * S), 0, 1)
# Where depth drops too fast (the sides of the face), the far cheek folds over
# itself when the head turns. Raise those drops into slopes no steeper than SLOPE.
M = N // 8
low = cv2.resize(z, (M, M), interpolation=cv2.INTER_AREA)
my, mx = np.mgrid[0:M, 0:M]
eased = np.zeros_like(low)
for r in range(M):
    for c in range(M):
        eased = np.maximum(eased, low[r, c] - SLOPE * np.hypot(mx - c, my - r) * 2 / M)
z = np.clip(cv2.resize(blur(eased, 2.5), (N, N), interpolation=cv2.INTER_CUBIC), 0, 1)

# ---- lay the strands down ----
need = target.astype(np.float32).copy()
Q = 4
strands = []
count = 0
STAMP = 0.27


def lay(a, b, amount):
    """Adds one line piece to the picture and removes that light from `need`."""
    pad = 8
    l, r = int(max(0, min(a[0], b[0]) - pad)), int(min(N, max(a[0], b[0]) + pad))
    t, d = int(max(0, min(a[1], b[1]) - pad)), int(min(N, max(a[1], b[1]) + pad))
    if r - l < 3 or d - t < 3:
        return
    buf = np.zeros((d - t, r - l), np.uint8)
    cv2.line(buf, (int((a[0] - l) * 16), int((a[1] - t) * 16)), (int((b[0] - l) * 16), int((b[1] - t) * 16)), 255, 2, cv2.LINE_AA, 4)
    soft = cv2.GaussianBlur(buf.astype(np.float32) / 255, (7, 7), 1.3)
    need[t:d, l:r] -= soft * amount


grid = None
while count < SEGMENTS:
    if len(strands) % 60 == 0:
        grid = cv2.resize(blur(need, 3), (N // Q, N // Q), interpolation=cv2.INTER_AREA) * (1 + 0.5 * cv2.resize(face, (N // Q, N // Q)))
        picks = np.argpartition(grid.ravel(), -900)[-900:]
        picks = rng.permutation(picks)
        if grid.ravel()[picks].mean() < 0.045:
            break
        taken = np.zeros_like(grid, bool)
        queue = []
        for p in picks:
            r, c = divmod(int(p), N // Q)
            if taken[r, c]:
                continue
            taken[max(0, r - 3):r + 4, max(0, c - 3):c + 4] = True
            queue.append((c * Q + rng.uniform(0, Q), r * Q + rng.uniform(0, Q)))
        qi = 0
    sx, sy = queue[qi % len(queue)]
    qi += 1
    on_face = face[int(sy), int(sx)]
    close = fine_area[int(sy), int(sx)] > 0.5
    step = 3.2 if close else 4.4 if on_face > 0.5 else 7.5
    limit = int(rng.integers(7, 20) if on_face > 0.5 else rng.integers(8, 26))
    halves = []
    for sign in (1, -1):
        px, py = sx, sy
        dx, dy = tx[int(py), int(px)] * sign, ty[int(py), int(px)] * sign
        pts = []
        for _ in range(limit):
            nx, ny = px + dx * step, py + dy * step
            if not (2 < nx < N - 3 and 2 < ny < N - 3) or need[int(ny), int(nx)] < 0.035:
                break
            pts.append((nx, ny))
            ux, uy = tx[int(ny), int(nx)], ty[int(ny), int(nx)]
            if ux * dx + uy * dy < 0:
                ux, uy = -ux, -uy
            dx, dy = dx * 0.35 + ux * 0.65, dy * 0.35 + uy * 0.65
            m = np.hypot(dx, dy) + 1e-6
            dx, dy, px, py = dx / m, dy / m, nx, ny
        halves.append(pts)
    path = halves[1][::-1] + [(sx, sy)] + halves[0]
    if len(path) < 3:
        need[max(0, int(sy) - 3):int(sy) + 4, max(0, int(sx) - 3):int(sx) + 4] *= 0.5
        strands.append(None)
        continue
    # Lightning is jagged: push alternate points off the line.
    p = np.array(path, np.float32)
    d = np.gradient(p, axis=0)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1) / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
    kick = rng.uniform(0.35, 1, len(p)) * np.where(np.arange(len(p)) % 2, 1, -1) * rng.choice([1, 1, 1, -1], len(p))
    p += nrm * (kick * step * (0.14 if close else 0.24 if on_face > 0.5 else 0.3))[:, None]
    p = np.clip(p, 1, N - 2)
    ix = p.astype(int)
    b = np.clip(target[ix[:, 1], ix[:, 0]], 0.1, 1)
    for i in range(len(p) - 1):
        lay(p[i], p[i + 1], STAMP * (0.62 if close else 1) * (0.35 + 0.65 * (b[i] + b[i + 1]) / 2))
    strands.append((p, b, z[ix[:, 1], ix[:, 0]]))
    count += len(p) - 1
strands = [s for s in strands if s]

# ---- forks that leap off the outline ----
edge = np.argwhere((rim > 0.6) & (yy < N * 0.86) & (xx > N * 0.08) & (xx < N * 0.92))
out = blur(mask.astype(np.float32), 5 * S)
ox, oy = -cv2.Sobel(out, cv2.CV_32F, 1, 0), -cv2.Sobel(out, cv2.CV_32F, 0, 1)
arcs = []
for r, c in edge[rng.choice(len(edge), ARCS)]:
    a = np.arctan2(oy[r, c], ox[r, c]) + rng.normal(0, 0.45)
    x, y, zz = float(c), float(r), float(z[r, c])
    pts, n = [(x, y)], int(rng.integers(12, 34))
    for i in range(n):
        h = a + rng.normal(0, 0.7)
        x, y = x + np.cos(h) * 11, y + np.sin(h) * 11
        pts.append((x, y))
    p = np.array(pts, np.float32)
    arcs.append((p, np.linspace(1, 0.12, len(p)), np.full(len(p), zz)))

# ---- write the file ----
order = rng.permutation(len(strands))
rows = [strands[i] for i in order] + arcs
lengths, starts, deltas, zs, bs = [], [], [], [], []
U = 2  # half-pixel units
for p, b, zz in rows:
    q = np.round(p * U).astype(int)
    lengths.append(len(q))
    starts.append(q[0])
    deltas.append(np.clip(np.diff(q, axis=0, prepend=q[:1]), -127, 127))
    zs.append(zz)
    bs.append(b)
points = sum(lengths)
blob = struct.pack('<4sHHII', b'ZLP1', N * U, len(arcs), len(rows), points)
blob += np.array(starts, '<i2').tobytes() + np.array(lengths, 'u1').tobytes()
blob += np.concatenate(deltas).astype('i1').tobytes()
blob += (np.clip(np.concatenate(zs), 0, 1) * 255).astype('u1').tobytes()
blob += (np.clip(np.concatenate(bs), 0, 1) * 255).astype('u1').tobytes()
(ROOT / 'public' / 'portrait.bin').write_bytes(blob)
print(f'{len(strands)} strands, {count} pieces, {len(arcs)} arcs, {len(blob) // 1024} KB, light left {np.maximum(need, 0).mean() / target.mean():.2f}')

if preview:
    img = np.zeros((N, N), np.float32)
    for p, b, _ in rows[:len(strands)]:
        for i in range(len(p) - 1):
            buf = np.zeros((40, 40), np.uint8)
            o = np.floor(p[i]) - 20
            cv2.line(buf, tuple(((p[i] - o) * 16).astype(int).tolist()), tuple(((p[i + 1] - o) * 16).astype(int).tolist()), 255, 2, cv2.LINE_AA, 4)
            X, Y = int(o[0]), int(o[1])
            if 0 <= X < N - 40 and 0 <= Y < N - 40:
                img[Y:Y + 40, X:X + 40] += buf / 255 * b[i] * 0.62
    img += blur(img, 4) * 0.35
    col = np.stack([img * 1.3, img * 0.95, np.clip(img - 0.4, 0, 9)], 2)
    ref = np.repeat((np.clip(target, 0, 1))[:, :, None], 3, 2)
    cv2.imwrite(preview[0], cv2.resize((np.hstack([np.clip(col, 0, 1), ref]) * 255).astype('u1'), (1600, 800), interpolation=cv2.INTER_AREA))
