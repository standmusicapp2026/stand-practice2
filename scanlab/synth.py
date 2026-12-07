"""Photos of music pages as a phone takes them, made from clean engraved pages (ground truth kept).
Kinds: sheet (loose page on a table), book (open book, two pages, curl into the spine), screen (two pages
shown on an iPad, photographed: moire, glare, bezel), dark (low light), old (yellowed, stained paper).
Writes photos/<id>.jpg and photos/<id>.json with each page's corners in the photo and its source page."""
import cv2, numpy as np, json, glob, os, sys, random

PAGES = sorted(glob.glob('/home/claude/corpus_src/png/*.png'))
OUT = '/home/claude/scanlab/photos'; os.makedirs(OUT, exist_ok=True)
PW, PH = 1240, 1754          # page size the truth is kept at (A4 at 150 dpi)

def page(rng):
    p = PAGES[rng.integers(len(PAGES))]
    g = cv2.imread(p, cv2.IMREAD_GRAYSCALE)
    return p, cv2.resize(g, (PW, PH), interpolation=cv2.INTER_AREA)

def table(rng, W, H):
    kind = rng.integers(4)
    if kind == 0:   # wood
        x = np.linspace(0, 1, W)[None, :]; y = np.linspace(0, 1, H)[:, None]
        t = np.sin((x * 30 + np.sin(y * 9) * 1.5) * 6.28) * 0.5 + 0.5
        base = np.array([40, 75, 120]) + rng.integers(-15, 15, 3)
        img = (base[None, None, :] * (0.75 + 0.35 * t[..., None])).astype(np.float32)
        img = np.broadcast_to(img, (H, W, 3)).copy()
    elif kind == 1:  # dark cloth
        img = np.full((H, W, 3), rng.integers(25, 60), np.float32)
    elif kind == 2:  # light desk (low contrast with paper)
        img = np.full((H, W, 3), rng.integers(150, 200), np.float32)
    else:           # tiles
        img = np.full((H, W, 3), 120, np.float32); s = int(rng.integers(120, 260))
        img[::s, :] = 80; img[:, ::s] = 80
    img += rng.normal(0, 6, img.shape)
    return img

def curl(pg, side, depth):
    """the page bending down into the spine: rows near the spine dip and shorten, and the gutter darkens."""
    h, w = pg.shape[:2]; xs = np.arange(w, dtype=np.float32); ys = np.arange(h, dtype=np.float32)
    d = (w - xs) / w if side == 'L' else xs / w            # 0 at the spine
    k = np.exp(-d * 9)                                     # strongest near the spine
    mx = np.tile(xs, (h, 1)); my = np.tile(ys[:, None], (1, w))
    # rows bow: the middle of the page dips toward the spine
    bow = depth * k[None, :] * (1 - ((ys[:, None] - h / 2) / (h / 2)) ** 2) * 0.6
    my = my - bow * 30
    out = cv2.remap(pg, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderValue=255)
    shade = 1 - 0.55 * depth * k[None, :]
    return out, shade

def place(canvas, pgimg, quad, shade=None):
    h, w = pgimg.shape[:2]
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32(quad))
    H, W = canvas.shape[:2]
    col = pgimg.astype(np.float32)
    if col.ndim == 2: col = np.repeat(col[..., None], 3, 2)
    if shade is not None: col = col * shade[..., None]
    warped = cv2.warpPerspective(col, M, (W, H), flags=cv2.INTER_AREA)
    mask = cv2.warpPerspective(np.ones((h, w), np.float32), M, (W, H), flags=cv2.INTER_LINEAR)[..., None]
    return canvas * (1 - mask) + warped * mask

def persp(rng, cx, cy, w, h, tilt, rot):
    """a w x h rectangle centred at cx,cy, turned and seen at a slant."""
    pts = np.array([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], np.float32)
    a = np.deg2rad(rot); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    pts = pts @ R.T
    # slant: one side further away (shorter)
    tx, ty = tilt
    pts[:, 0] *= 1 + ty * pts[:, 1] / h
    pts[:, 1] *= 1 + tx * pts[:, 0] / w
    return pts + [cx, cy]

def light(rng, H, W, strength):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    a = rng.uniform(0, 6.28); g = (np.cos(a) * xx / W + np.sin(a) * yy / H)
    g = (g - g.min()) / (g.max() - g.min() + 1e-6)
    L = 1 - strength * g
    if rng.random() < 0.5:   # a soft shadow (the phone, a hand)
        cx, cy, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(0.2, 0.5) * W
        L *= 1 - 0.35 * np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r)))
    return L

def camera(img, rng, dark=False, sharp=False):
    if dark: img = img * rng.uniform(0.3, 0.5)
    s = rng.uniform(0.6, 1.4) * (1.6 if dark else 1) * (0.5 if sharp else 1)
    img = cv2.GaussianBlur(img, (0, 0), s)
    img = img + rng.normal(0, 3 if not dark else 9, img.shape)
    img = img + cv2.GaussianBlur(rng.normal(0, 4, img.shape[:2]).astype(np.float32), (0, 0), 2)[..., None] * (2 if dark else 1)
    return np.clip(img, 0, 255).astype(np.uint8)

def old_paper(pg, rng):
    g = pg.astype(np.float32)
    tint = np.array([rng.uniform(0.78, 0.9), rng.uniform(0.88, 0.95), 1.0])   # BGR: yellow
    col = np.repeat(g[..., None], 3, 2) * tint
    h, w = pg.shape
    for _ in range(rng.integers(1, 4)):   # stains
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(40, 200)
        yy, xx = np.mgrid[0:h, 0:w]
        col *= 1 - 0.18 * np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r)))[..., None]
    bleed = cv2.GaussianBlur(cv2.flip(page(rng)[1], 1).astype(np.float32), (0, 0), 1.5)  # show-through
    col *= (1 - 0.08 * (1 - bleed / 255))[..., None]
    return col

def screen_shot(pages, rng):
    """two pages on an iPad screen, photographed: the screen's pixel grid beats with the camera's."""
    sw, sh = 2360, 1640   # iPad landscape pixels
    scr = np.full((sh, sw), 228, np.float32)   # the app's grey margins
    ph = sh - 120; pw = int(ph / 1.414)
    gap = 6
    x0 = sw // 2 - pw - gap // 2
    for i, pg in enumerate(pages):
        scr[60:60 + ph, x0 + i * (pw + gap):x0 + i * (pw + gap) + pw] = cv2.resize(pg, (pw, ph), interpolation=cv2.INTER_AREA)
    # sub-pixel stripes (R G B) at the screen's pitch
    rgb = np.repeat(scr[..., None], 3, 2)
    stripe = np.zeros((sh, sw * 3, 3), np.float32)
    for c in range(3): stripe[:, c::3, c] = rgb[..., c] * 2.4
    stripe[::3, :, :] *= 0.55   # the dark lines between pixel rows
    return stripe, (x0, 60, pw, ph, gap), scr

def make(i, kind, rng):
    W, H = 1512, 2016   # the user's photos' size
    meta = {'id': i, 'kind': kind, 'pages': []}
    if kind in ('sheet', 'dark', 'old'):
        src, pg = page(rng)
        img = table(rng, W, H)
        sc = rng.uniform(0.62, 0.86) * W / PW
        q = persp(rng, W / 2 + rng.uniform(-80, 80), H / 2 + rng.uniform(-100, 100), PW * sc, PH * sc,
                  (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25)), rng.uniform(-8, 8))
        col = old_paper(pg, rng) if kind == 'old' else pg.astype(np.float32) * rng.uniform(0.93, 1.0)
        img = place(img, col, q)
        img *= light(rng, H, W, rng.uniform(0.1, 0.45))[..., None]
        img = camera(img, rng, dark=kind == 'dark')
        meta['pages'].append({'src': src, 'quad': q.tolist()})
    elif kind == 'book':
        (s1, p1), (s2, p2) = page(rng), page(rng)
        img = table(rng, W, H)
        land = True
        sc = rng.uniform(0.85, 0.98) * W / (2 * PW)
        cx, cy = W / 2 + rng.uniform(-40, 40), H / 2 + rng.uniform(-80, 80)
        tilt = (rng.uniform(-0.3, 0.3), rng.uniform(-0.15, 0.15)); rot = rng.uniform(-6, 6)
        whole = persp(rng, cx, cy, 2 * PW * sc, PH * sc, tilt, rot)
        mid_t = (whole[0] + whole[1]) / 2; mid_b = (whole[3] + whole[2]) / 2
        depth = rng.uniform(0.3, 1.0)
        for side, pg, src, quad in (('L', p1, s1, [whole[0], mid_t, mid_b, whole[3]]), ('R', p2, s2, [mid_t, whole[1], whole[2], mid_b])):
            cpg, shade = curl(pg, side, depth)
            img = place(img, cpg.astype(np.float32), np.float32(quad), np.broadcast_to(shade, cpg.shape))
            meta['pages'].append({'src': src, 'quad': np.float32(quad).tolist(), 'side': side})
        img *= light(rng, H, W, rng.uniform(0.1, 0.4))[..., None]
        img = camera(img, rng)
        meta['curl'] = float(depth)
    elif kind == 'screen':
        (s1, p1), (s2, p2) = page(rng), page(rng)
        stripe, (x0, y0, pw, ph, gap), scr_g = screen_shot([p1, p2], rng)
        sh, sw3 = stripe.shape[:2]
        img = np.full((H, W, 3), rng.integers(15, 50), np.float32)
        # the iPad seen from above, landscape, filling most of the photo width (as in the user's photos)
        sc = rng.uniform(0.82, 0.98) * W / (sw3 / 3 + 90)
        bez = persp(rng, W / 2 + rng.uniform(-60, 60), H / 2 + rng.uniform(-60, 60), (sw3 / 3 + 90) * sc, (sh + 90) * sc,
                    (rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15)), rng.uniform(-5, 5))
        img = place(img, np.full((10, 10, 3), 22, np.float32), bez)
        scrq = persp(rng, 0, 0, 1, 1, (0, 0), 0)  # placeholder, recomputed from bez below
        # the screen inside the bezel: same transform, inset by 45 px each side
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [1, 0], [1, 1], [0, 1]]), np.float32(bez))
        def at(u, v): p = M @ np.array([u, v, 1.0]); return (p[:2] / p[2]).tolist()
        bw, bh = sw3 / 3 + 90, sh + 90
        inset = lambda x, y: at((45 + x) / bw, (45 + y) / bh)
        sq = [inset(0, 0), inset(sw3 / 3, 0), inset(sw3 / 3, sh), inset(0, sh)]
        # the stripes drawn straight to the photo: the camera's pixels sample them (aliasing = moire)
        # (the lens blurs a little before the sensor samples: drawn at twice the photo's size, blurred,
        # then sampled down — the beat between the two grids survives as faint moire, as in real photos)
        S2 = np.diag([2.0, 2.0, 1.0])
        Ms = S2 @ cv2.getPerspectiveTransform(np.float32([[0, 0], [sw3, 0], [sw3, sh], [0, sh]]), np.float32(sq))
        big = cv2.warpPerspective(stripe, Ms, (2 * W, 2 * H), flags=cv2.INTER_NEAREST)
        big = cv2.GaussianBlur(big, (0, 0), rng.uniform(0.7, 1.1))
        warped = big[::2, ::2]
        # the same screen without its pixel grid: what is left over is the moire alone, scaled to about
        # one and a half times what the user's real photos show
        plain = np.repeat(stripe.reshape(sh, sw3 // 3, 3, 3).mean(2), 3, axis=1) if False else None
        flat = cv2.warpPerspective(cv2.resize(np.repeat(scr_g[..., None], 3, 2), (sw3, sh), interpolation=cv2.INTER_NEAREST), Ms, (2 * W, 2 * H), flags=cv2.INTER_AREA)
        flat = cv2.GaussianBlur(flat, (0, 0), 1.0)[::2, ::2]
        gain = warped.mean() / max(1, flat.mean())
        warped = flat * gain + rng.uniform(0.25, 0.45) * (warped - flat * gain)
        sat = warped.mean(2, keepdims=True); warped = sat + (warped - sat) * 0.35   # colour fringes, faint
        mask = cv2.warpPerspective(np.ones((sh, sw3), np.float32), Ms, (2 * W, 2 * H))[::2, ::2][..., None]
        img = img * (1 - mask) + warped * mask
        # glare: the room's lights on the glass
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        for _ in range(rng.integers(1, 4)):
            cx, cy, r = rng.uniform(0.15, 0.85) * W, rng.uniform(0.25, 0.75) * H, rng.uniform(12, 30)
            img += (255 * np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))))[..., None] * mask
        img *= light(rng, H, W, rng.uniform(0.05, 0.25))[..., None]
        img = camera(img, rng, sharp=True)
        for k, (pg, src) in enumerate(((p1, s1), (p2, s2))):
            px = x0 + k * (pw + gap)
            q = [inset(px, y0), inset(px + pw, y0), inset(px + pw, y0 + ph), inset(px, y0 + ph)]
            meta['pages'].append({'src': src, 'quad': q, 'side': 'LR'[k]})
        meta['screen'] = sq
    cv2.imwrite(f'{OUT}/{i:03d}.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, int(rng.integers(80, 93))])
    json.dump(meta, open(f'{OUT}/{i:03d}.json', 'w'))

if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 60
    kinds = ['sheet', 'book', 'screen', 'dark', 'old']
    for i in range(n):
        make(i, kinds[i % len(kinds)], np.random.default_rng(1000 + i))
    print('made', n)
