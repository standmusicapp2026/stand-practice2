# The smudge finger in a notebook: it drags a marker's colour along where it goes, at once while
# moving (on the page itself, not a preview), it is kept, and the page drawn again looks the same.
import asyncio, os, io
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadL')
PEN = """async ([pts, pid]) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const t = document.elementFromPoint(pts[0][0], pts[0][1]);
  const ev = (type, [x, y]) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: pid, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, pressure: 0.6, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', pts[0]); for (const q of pts.slice(1)) { ev('pointermove', q); await sleep(16); } window.__mid = 1; ev('pointerup', pts[pts.length - 1]); await sleep(300); }"""
PICK = "window.__openPens(); await sleep(150); const g = [...document.querySelectorAll('#penGroups button')].find((b) => b.textContent.trim() === a[1]); if (g) g.click(); await sleep(120); const b = document.querySelector('#penKinds button[data-k=\"' + a[0] + '\"]'); b.click(); await sleep(120); document.querySelector('#inkPop').hidden = true;"
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=True)
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        st = await J("const s = document.querySelector('#stage').getBoundingClientRect(); const e = [...document.elementsFromPoint(s.left + s.width / 2, s.top + s.height / 2)].find((x) => x.classList && x.classList.contains('pgi')); const r = e.getBoundingClientRect(); return [r.left, Math.max(r.top, 70), r.width, Math.min(r.bottom, innerHeight) - Math.max(r.top, 70)]")
        x0, y0 = st[0] + st[2] * 0.3, st[1] + st[3] * 0.3
        clip = {'x': x0 - 20, 'y': y0 - 60, 'width': 260, 'height': 220}
        shot = lambda: pg.screenshot(clip=clip)
        arr = lambda png: np.asarray(Image.open(io.BytesIO(png)).convert('RGB'), dtype=np.float32)
        await J(PICK, ['marker', 'Markers'])
        for k in range(4): await pg.evaluate(PEN, [[[x0 + k * 14, y0 - 30], [x0 + k * 14, y0 + 30]], 60 + k])
        a0 = arr(await shot())
        await J(PICK, ['smudge', 'Paint'])
        await pg.evaluate(PEN, [[[x0 - 10 + i * 6, y0 + (i % 3)] for i in range(30)], 70])
        a1 = arr(await shot())
        it = await J("const it = window.__ed.items().at(-1); return { pk: it.pk, r: it.r, c: it.c, n: it.p.length }")
        t.ok(it['pk'] == 'smudge' and it['r'] == 1, f'the finger is kept {it}')
        right = (slice(20, 120), slice(75, 200))   # (beyond the marker lines, where the finger went on)
        moved = float(np.abs(a1[right] - a0[right]).sum(axis=2).max())
        t.ok(moved > (60 if SIZE.startswith('ipad') else 10), f'colour dragged past the lines ({moved:.0f})')
        await J("window.__redrawInk(); await sleep(500);")
        a2 = arr(await shot())
        diff = float(np.abs(a2 - a1).mean())
        t.ok(diff < 3, f'the page drawn again looks the same ({diff:.2f})')
        await J("document.querySelector('#inkUndo').click(); await sleep(400);")
        a3 = arr(await shot())
        t.ok(float(np.abs(a3 - a0).mean()) < 2, 'undo takes the smudge away')
        Image.fromarray(np.uint8(np.concatenate([a0, a1, a2], axis=1))).save(SHOTS + f'/smudge_{SIZE}.png')
        t.done(); await b.close()
asyncio.run(main())
