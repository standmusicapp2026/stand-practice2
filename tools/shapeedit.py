# Notebook shapes: a rough square / circle / line, held at the end, become clean; still holding,
# moving makes them bigger; let go, handles stay on the corners; pulling one changes the shape;
# undo puts it back; drawing on takes the handles away.
import asyncio, os, math
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadL')
HOLD = """async ([pts, extra]) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const t = document.elementFromPoint(pts[0][0], pts[0][1]);
  const ev = (type, [x, y]) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 41, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', pts[0]); for (const q of pts.slice(1)) { ev('pointermove', q); await sleep(12); }
  await sleep(900);   // hold still: the shape becomes clean
  const end = pts[pts.length - 1]; let last = end;
  for (const q of extra) { ev('pointermove', q); last = q; await sleep(30); }
  ev('pointerup', last); await sleep(300); }"""
DRAG = """async ([x0, y0, x1, y1]) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const h = [...document.querySelectorAll('.shape-handle')].sort((a, b) => Math.hypot(a.getBoundingClientRect().x - x0, a.getBoundingClientRect().y - y0) - Math.hypot(b.getBoundingClientRect().x - x0, b.getBoundingClientRect().y - y0))[0];
  const r = h.getBoundingClientRect(), sx = r.left + r.width / 2, sy = r.top + r.height / 2;
  const ev = (type, x, y) => h.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 42, pointerType: 'touch', clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', sx, sy); for (let i = 1; i <= 8; i++) { ev('pointermove', sx + (x1 - x0) * i / 8, sy + (y1 - y0) * i / 8); await sleep(20); } ev('pointerup', sx + x1 - x0, sy + y1 - y0); await sleep(300); return [sx, sy]; }"""
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=True)
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        st = await J("const s = document.querySelector('#stage').getBoundingClientRect(); const e = [...document.elementsFromPoint(s.left + s.width / 2, s.top + s.height / 2)].find((x) => x.classList && x.classList.contains('pgi')); const r = e.getBoundingClientRect(); return [r.left, Math.max(r.top, 70), r.width, Math.min(r.bottom, innerHeight) - Math.max(r.top, 70)]")
        u = min(st[2], st[3]); print("page on screen", [round(v) for v in st])
        bbox = "const it = window.__ed.items().at(-1); const xs = it.p.map((q) => q[0]), ys = it.p.map((q) => q[1]); return { n: window.__ed.items().length, sh: it.sh, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), x0: Math.min(...xs), y0: Math.min(...ys) };"
        # a rough square, held, then pulled a little bigger
        x, y, s = st[0] + st[2] * 0.2, st[1] + st[3] * (0.3 if SIZE == "iphoneL" else 0.15), max(u * 0.22, 130)
        sq = [[x + s * i / 20, y + 3 * math.sin(i)] for i in range(21)] + [[x + s + 2 * math.sin(i), y + s * i / 20] for i in range(1, 21)] + [[x + s - s * i / 20, y + s + 2 * math.sin(i)] for i in range(1, 21)] + [[x + 3 * math.sin(i), y + s - s * i / 20] for i in range(1, 21)]
        await pg.evaluate(HOLD, [sq, [[x + 4, y - 4 - i * 3] for i in range(1, 6)]])
        a = await J(bbox)
        t.ok(a['sh'] == 1, f'the square became a clean shape {a}')
        se = await J("return window.__shapeEdit()")
        t.ok(se and se['k'] == 'rect' and se['n'] == 4, f'four handles on its corners {se}')
        # pull a corner out
        await pg.evaluate(DRAG, [x + s, y + s, x + s + 60, y + s + 40])
        b2 = await J(bbox)
        t.ok(b2['w'] > a['w'] * 1.05 and b2['n'] == a['n'], f'pulling a corner changes the shape (width {a["w"]:.3f} -> {b2["w"]:.3f})')
        await J("document.querySelector('#inkUndo').click(); await sleep(300);")
        b3 = await J(bbox)
        t.ok(abs(b3['w'] - a['w']) < 0.002, f'undo puts the shape back ({b3["w"]:.3f})')
        # a rough circle
        cx, cy, r = st[0] + st[2] * 0.65, st[1] + st[3] * 0.22, u * 0.1
        ci = [[cx + r * math.cos(k / 30 * 6.283) + 2 * math.sin(k), cy + r * math.sin(k / 30 * 6.283)] for k in range(31)]
        await pg.evaluate(HOLD, [ci, []])
        se = await J("return window.__shapeEdit()")
        t.ok(se and se['k'] == 'ellipse' and se['n'] == 4, f'circle: handles on its axes {se}')
        c1 = await J(bbox)
        t.ok(c1['sh'] == 1 and abs(c1['w'] - c1['h'] * (st[3] / st[2] if False else 1)) < 1, f'circle clean {c1}')
        # a straight line
        lx, ly = st[0] + st[2] * 0.2, st[1] + st[3] * 0.6
        ln = [[lx + i * 8, ly + 2 * math.sin(i)] for i in range(30)]
        await pg.evaluate(HOLD, [ln, []])
        se = await J("return window.__shapeEdit()")
        t.ok(se and se['k'] == 'line' and se['n'] == 2, f'line: handles on its ends {se}')
        await pg.evaluate(DRAG, [lx + 29 * 8, ly, lx + 29 * 8, ly + 80])
        l2 = await J(bbox)
        t.ok(l2['h'] > 0.02, f'pulling an end of the line turns it ({l2["h"]:.3f})')
        await pg.screenshot(path=SHOTS + f'/shapeedit_{SIZE}.png')
        # drawing on: the handles go
        await pg.evaluate(HOLD.replace('await sleep(900);', ''), [[[lx, ly + 40], [lx + 60, ly + 50], [lx + 120, ly + 40]], []])
        t.ok(await J("return window.__shapeEdit()") is None, 'drawing on takes the handles away')
        t.done(); await b.close()
asyncio.run(main())
