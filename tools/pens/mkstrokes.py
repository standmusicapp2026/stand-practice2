# Test strokes for the pen pictures: handwriting (a single-stroke script font) and hard lines,
# sampled the way an Apple Pencil reports them (240 points a second, slower in curves, heavier on
# down-strokes). Output: page fractions [x, y, pressure] for a page W x H device pixels.
import json, math, random, sys
from HersheyFonts import HersheyFonts
W, H = 2400, 1300
rnd = random.Random(5)

def resample(poly, vmax=900, vmin=260, heavy=0.62, light=0.3, seed=0):
    """poly in px; returns Pencil-like samples [x, y, p] (speed in px/s at 240 Hz)."""
    r = random.Random(seed)
    # densify first
    P = [poly[0]]
    for a, b in zip(poly, poly[1:]):
        d = math.dist(a, b); n = max(1, int(d / 1.0))
        for k in range(1, n + 1): P.append((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
    # curvature at each point (turn over a short window)
    def turn(i):
        a, b, c = P[max(0, i - 6)], P[i], P[min(len(P) - 1, i + 6)]
        u = (b[0] - a[0], b[1] - a[1]); v = (c[0] - b[0], c[1] - b[1])
        nu, nv = math.hypot(*u) or 1, math.hypot(*v) or 1
        return math.acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1]) / nu / nv)))
    out, s, i, acc = [], 0.0, 0, 0.0
    cum = [0.0]
    for a, b in zip(P, P[1:]): cum.append(cum[-1] + math.dist(a, b))
    L = cum[-1]; t = 0.0
    while True:
        j = min(len(P) - 1, next((k for k in range(i, len(P)) if cum[k] >= s), len(P) - 1)); i = j
        x, y = P[j]
        k = turn(j); f = max(0, 1 - k / 1.2)
        # speed: slow in curves and at both ends
        ends = min(1, s / 25 + 0.25, (L - s) / 30 + 0.2)
        v = (vmin + (vmax - vmin) * f) * ends
        # pressure: heavier going down, lighter up, a quick ramp at the start, lift at the end
        a, b = P[max(0, j - 3)], P[min(len(P) - 1, j + 3)]
        dy = (b[1] - a[1]) / (math.dist(a, b) or 1)
        p = light + (heavy - light) * (0.5 + 0.5 * dy)
        p *= min(1, 0.35 + s / 18) * min(1, 0.45 + (L - s) / 22)
        p += r.gauss(0, 0.015)
        out.append([round(x / W, 5), round(y / H, 5), round(max(0.06, min(1, p)), 3)])
        if s >= L: break
        s = min(L, s + v / 240)
    return out

def script(text, x, y, size, seed):
    f = HersheyFonts(); f.load_default_font('cursive'); f.normalize_rendering(size)
    segs = list(f.lines_for_text(text))
    strokes, cur = [], []
    for (a, b) in segs:
        a = (x + a[0], y - a[1]); b = (x + b[0], y - b[1])
        if cur and math.dist(cur[-1], a) < 0.01: cur.append(b)
        else:
            if cur: strokes.append(cur)
            cur = [a, b]
    if cur: strokes.append(cur)
    # a little slant and wobble, like a hand
    out = []
    for i, st in enumerate(strokes):
        st = [(px + (y - py) * 0.12 + rnd.gauss(0, 0.25), py + rnd.gauss(0, 0.25)) for px, py in st]
        if len(st) > 1: out.append(resample(st, seed=seed * 100 + i))
    return out

def lines(x0, y0, seed):
    S = []
    # 1 spiral
    cx, cy = x0 + 130, y0 + 130
    S.append(resample([(cx + math.cos(t) * (8 + t * 13), cy + math.sin(t) * (8 + t * 13)) for t in [k * 0.08 for k in range(115)]], vmax=1100, seed=seed + 1))
    # 2 a chain of loops (like "llll")
    S.append(resample([(x0 + 300 + t * 9 + math.cos(t * 1.0) * -30, y0 + 160 - (60 + 50 * math.sin(t * 1.0 - 1.57)) * (1 if (t // 6.28) % 1 == 0 else 1)) for t in [k * 0.1 for k in range(330)]], vmax=1300, seed=seed + 2))
    # 3 fast hatching (zigzag)
    zz = []
    for k in range(14): zz += [(x0 + 680 + k * 16, y0 + 40), (x0 + 690 + k * 16, y0 + 230)]
    S.append(resample(zz, vmax=2600, vmin=900, seed=seed + 3))
    # 4 scribble shading block
    sc = [(x0 + 990 + 170 * (0.5 + 0.5 * math.sin(t * 2.1)) + 12 * math.sin(t * 13), y0 + 50 + t * 9 + 10 * math.cos(t * 7)) for t in [k * 0.05 for k in range(400)]]
    S.append(resample(sc, vmax=2000, vmin=700, seed=seed + 4))
    # 5 long wave, light -> heavy -> light
    wv = [(x0 + 1240 + k * 3.3, y0 + 140 + 70 * math.sin(k / 26)) for k in range(300)]
    w = resample(wv, vmax=900, seed=seed + 5)
    for i, q in enumerate(w): q[2] = round(0.08 + 0.85 * math.sin(math.pi * i / (len(w) - 1)) ** 1.3, 3)
    S.append(w)
    # 6 crossing strokes (overlap), 7 short ticks and dots
    for k in range(3): S.append(resample([(x0 + 2280 - 230 + k * 40, y0 + 40), (x0 + 2280 - 120 + k * 40, y0 + 240)], vmax=1500, seed=seed + 6 + k))
    for k in range(3): S.append(resample([(x0 + 2280 - 250, y0 + 70 + k * 60), (x0 + 2280 - 40, y0 + 90 + k * 60)], vmax=1500, seed=seed + 9 + k))
    return S

hand = script('Cantabile, dolce e legato', 120, 260, 120, 1) + script('Bach - Suite 1', 120, 520, 90, 2)
cplx = lines(40, 700, 50)
json.dump({'W': W, 'H': H, 'hand': hand, 'lines': cplx}, open(sys.argv[1], 'w'))
print(len(hand), 'hand strokes', sum(len(s) for s in hand), 'points;', len(cplx), 'lines')
