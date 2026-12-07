# Drawings for the second round of pen pictures: shading with the Pencil tilted, hatching,
# smudging with a finger, colours over and into each other. Same page and sampling as mkstrokes.
import json, math, random, sys
sys.argv, out = sys.argv[:1], sys.argv[1]
exec(open('/home/claude/tools/pens/mkstrokes.py').read().split("hand = script(")[0])
R = random.Random(9)

def with_tilt(st, t): return [q + [round(t + R.gauss(0, 0.02), 3)] for q in st]

def shade_ball(cx, cy, r, ang, gap, tilt, light=(-0.6, -0.7), base=0.15, k=0.75, seed=0):
    """back-and-forth strokes across a ball; pressure follows the shading"""
    items = []
    ca, sa = math.cos(ang), math.sin(ang)
    for j, off in enumerate([o for o in range(-r, r, gap)]):
        half = math.sqrt(max(0, r * r - off * off))
        if half < 6: continue
        a = (cx - sa * off - ca * half, cy + ca * off - sa * half); b = (cx - sa * off + ca * half, cy + ca * off + sa * half)
        if j % 2: a, b = b, a
        st = resample([a, b], vmax=1500, vmin=600, seed=seed + j)
        for q in st:
            x, y = q[0] * W - cx, q[1] * H - cy
            nz = math.sqrt(max(0, 1 - (x * x + y * y) / (r * r)))
            lit = max(0, (x / r) * light[0] + (y / r) * light[1] + nz * 0.55)
            q[2] = round(max(0.05, min(1, base + k * (1 - lit) * min(1, nz * 3 + 0.25))), 3)
        items.append(with_tilt(st, tilt))
    return items

def hatch(x0, y0, w, h, ang, gap, p, tilt, seed):
    items = []; ca, sa = math.cos(ang), math.sin(ang)
    n = int((w + h) / gap)
    for j in range(n):
        c = -h + j * gap
        a = (x0 + max(0, c), y0 + max(0, -c));
        pts = [(x0 + t, y0 + t * math.tan(ang) - c * 0) for t in range(0)]
    # simple: parallel lines at angle across the box (clipped)
    for j in range(-int(h / gap), int(w / gap)):
        sx = x0 + j * gap; ex = sx + h / math.tan(ang)
        a, b = (sx, y0 + h), (ex, y0)
        # clip to box
        def clip(px, py):
            return (min(max(px, x0), x0 + w), py)
        if ex < x0 or sx > x0 + w: continue
        st = resample([a, b] if j % 2 else [b, a], vmax=2000, vmin=800, seed=seed + j)
        st = [q for q in st if x0 <= q[0] * W <= x0 + w]
        for q in st: q[2] = round(p * (0.85 + 0.3 * R.random()), 3)
        if len(st) > 2: items.append(with_tilt(st, tilt))
    return items

def wave(x0, y0, w, amp, tilt, seed, ramp=True):
    st = resample([(x0 + k * w / 200, y0 + amp * math.sin(k / 22)) for k in range(200)], vmax=900, seed=seed)
    for i, q in enumerate(st): q[2] = round(0.1 + 0.85 * math.sin(math.pi * i / (len(st) - 1)) ** 1.3, 3) if ramp else q[2]
    return with_tilt(st, tilt)

def wash(cx, cy, w, h, seed, p=0.6):
    """a patch laid in with back-and-forth strokes (watercolour, gouache)"""
    items = []
    for j in range(int(h / 26)):
        y = cy - h / 2 + j * 26 + R.gauss(0, 3)
        a, b = (cx - w / 2 + R.gauss(0, 12), y), (cx + w / 2 + R.gauss(0, 12), y + R.gauss(0, 6))
        st = resample([a, ((a[0] + b[0]) / 2, y + R.gauss(0, 5)), b] if j % 2 else [b, ((a[0] + b[0]) / 2, y + R.gauss(0, 5)), a], vmax=1200, vmin=500, seed=seed + j)
        for q in st: q[2] = round(p + R.gauss(0, 0.05), 3)
        items.append(with_tilt(st, 0))
    return items

def smudge_strokes(cx, cy, w, h, ang, seed):
    items = []
    for j in range(int(h / 40)):
        y = cy - h / 2 + j * 40
        st = resample([(cx - w / 2, y), (cx + w / 2, y + w * math.tan(ang))], vmax=700, vmin=400, seed=seed + j)
        for q in st: q[2] = 0.6
        items.append(with_tilt(st, 0))
    return items

S = {}
hand = lambda txt, x, y, sz, sd: [with_tilt(s, 0.12) for s in script(txt, x, y, sz, sd)]
# 1 pencil
it = [('pencil', '#3d4350', 3, s) for s in hand('Cantabile, dolce', 120, 230, 110, 3)]
it += [('pencil', '#3d4350', 3, s) for s in shade_ball(560, 760, 260, 0.5, 13, 0.8, seed=100)]
it += [('pencil', '#3d4350', 3, s) for s in shade_ball(560, 760, 260, -0.6, 17, 0.75, base=0.0, k=0.55, seed=300)][::2]
it += [('pencil', '#3d4350', 3, s) for s in hatch(1050, 520, 380, 420, 1.1, 11, 0.55, 0.05, 500)]
it += [('pencil', '#3d4350', 3, s) for s in hatch(1050, 520, 190, 420, 2.0, 11, 0.5, 0.05, 600)]
it += [('pencil', '#3d4350', 3, wave(1520, 600, 760, 70, 0.08, 700))]
it += [('pencil', '#3d4350', 3, wave(1520, 900, 760, 70, 0.85, 701))]
S['pencil'] = it
# 2 charcoal + finger
it = [('charcoal', '#16181d', 4, s) for s in shade_ball(560, 700, 270, 0.45, 16, 0.6, seed=800)]
it += [('smudge', '', 9, s) for s in smudge_strokes(640, 760, 380, 360, 0.25, 900)]
it += [('charcoal', '#16181d', 4, s) for s in hatch(1150, 420, 500, 520, 1.15, 14, 0.75, 0.3, 1000)]
it += [('smudge', '', 10, s) for s in smudge_strokes(1520, 680, 300, 520, 0.0, 1100)]
it += [('charcoal', '#16181d', 4, wave(1750, 1120, 600, 60, 0.2, 1200))]
S['charcoal'] = it
# 3 pastel + finger
it = [('pastel', c, 5, s) for c, sd, cx in (('#2b6fd6', 1300, 520), ('#e6b800', 1400, 760), ('#d23c8f', 1500, 1000)) for s in hatch(cx - 170, 380, 340, 520, 1.2, 15, 0.6, 0.45, sd)]
it += [('smudge', '', 10, s) for s in smudge_strokes(760, 640, 700, 360, 0.0, 1600)]
it += [('pastel', '#2f9e55', 5, wave(1500, 1050, 800, 60, 0.3, 1700))]
S['pastel'] = it
# 4 watercolour: layers over each other
it = []
for c, cx, cy, sd in (('#2b6fd6', 560, 600, 1800), ('#e6b800', 860, 720, 1900), ('#d12f2f', 640, 900, 2000)):
    it += [('water', c, 6, s) for s in wash(cx, cy, 420, 330, sd)]
it += [('water', '#2f9e55', 5, wave(1300, 500, 900, 80, 0, 2100))]
it += [('water', '#7b3fc4', 5, wave(1300, 800, 900, 80, 0, 2200))]
it += [('water', '#16181d', 3, s) for s in hand('Aguarela', 1350, 1150, 120, 4)]
S['water'] = it
# 5 gouache: colours brushed into each other
it = [('paint', '#d12f2f', 6, s) for s in wash(620, 620, 600, 340, 2300, 0.7)]
it += [('paint', '#e6b800', 5, s) for s in hatch(380, 420, 520, 420, 1.0, 34, 0.65, 0, 2400)]
it += [('paint', '#ffffff', 5, s) for s in wash(700, 980, 640, 130, 2500, 0.6)]
it += [('paint', '#1f3a8f', 6, s) for s in wash(1550, 620, 600, 300, 2600, 0.7)]
it += [('paint', '#ffffff', 5, s) for s in hatch(1300, 480, 520, 300, 1.3, 40, 0.6, 0, 2700)]
it += [('paint', '#2f9e55', 5, wave(1300, 1080, 900, 60, 0, 2800))]
S['paint'] = it
json.dump({'W': W, 'H': H, 'scenes': {k: [{'k': a, 'c': b, 'size': c, 'p': d} for a, b, c, d in v] for k, v in S.items()}}, open(out, 'w'))
print({k: len(v) for k, v in S.items()})
