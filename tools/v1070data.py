# What build 1070 left behind (notebook lines with r: 1, the Pencil's angle, smudge-finger lines, the
# finger chosen as the pen) opens and works in this version: the notebook opens, its lines are drawn,
# the tools can be changed, new lines drawn, undo, zoom, reopening — no errors, nothing frozen.
import asyncio, os, math, time
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadL')
PEN = """async ([pts]) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const t = document.elementFromPoint(pts[0][0], pts[0][1]);
  const ev = (type, [x, y]) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 31, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 }));
  ev('pointerdown', pts[0]); for (const q of pts.slice(1)) { ev('pointermove', q); await sleep(16); } ev('pointerup', pts[pts.length - 1]); await sleep(300); }"""
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=True)
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        kinds = ['fountain', 'pencil', 'charcoal', 'marker', 'brush', 'paint', 'water', 'smudge', 'glitter', 'calli']
        items = []
        for n, k in enumerate(kinds * 4):
            y0 = 0.15 + (n % 20) * 0.04; x0 = 0.1 + (n // 20) * 0.4
            pts = [[round(x0 + i * 0.005, 5), round(y0 + 0.01 * math.sin(i / 4), 5), 0.5, 0.35, 0.4] for i in range(50)]
            it = {'t': 'pen', 'pk': k, 'r': 1, 'c': 'rgba(0,0,0,0)' if k == 'smudge' else '#16181d', 'a': 1, 's': 0.004, 'p': pts}
            items.append(it)
        items.append({'t': 'pen', 'pk': 'fountain', 'r': 1, 'c': '#16181d', 'a': 1, 's': 0.002, 'sh': 1, 'p': [[0.6, 0.6, 0.5], [0.8, 0.6, 0.5], [0.8, 0.75, 0.5], [0.6, 0.75, 0.5], [0.6, 0.6, 0.5]]})
        print("added", await J("return window.__ed.add(a);", items)); await J("await sleep(1500);")
        # the finger left chosen as the pen, as 1070 kept it
        await J("const m = await import('/js/db.js'); const s = await m.getSetting('settings', {}); s.ink = { ...(s.ink || {}), penKind: 'smudge', kinds: { ...((s.ink || {}).kinds || {}), smudge: { size: 4, a: 1 } } }; await m.setSetting('settings', s);")
        # save the page, reload the whole app, open the notebook again
        await J("for (const p of document.querySelectorAll('canvas')) {} await sleep(1500);")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        t0 = time.time()
        await J("const c = document.querySelector('#grid .card:not(.folder)'); c && c.click(); await sleep(3000);")
        n = await J("const it = window.__ed.items(); return it ? it.length : null")
        t.ok(n is not None and n >= len(items), f'the notebook opens again with its {n} markings ({time.time() - t0:.1f}s)')
        dt = await J("const t0 = performance.now(); window.__redrawInk(); return performance.now() - t0;")
        t.ok(dt < 400, f'the page with the 1070 lines draws quickly ({dt:.0f} ms)')
        # change tools, draw, undo, zoom
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        await J("window.__openPens(); await sleep(200); const b = document.querySelector('#penKinds button'); b && b.click(); await sleep(150); document.querySelector('#inkPop').hidden = true;")
        st = await J("const s = document.querySelector('#stage').getBoundingClientRect(); return [s.left + s.width * 0.4, s.top + s.height * 0.5]")
        m0 = await J("return window.__ed.items().length")
        await pg.evaluate(PEN, [[[st[0] + i * 4, st[1] + 10 * math.sin(i / 5)] for i in range(40)]])
        m1 = await J("return window.__ed.items().length")
        t.ok(m1 == m0 + 1, f'a new line can be drawn ({m0} -> {m1})')
        await J("document.querySelector('#inkUndo').click(); await sleep(300);")
        t.ok(await J("return window.__ed.items().length") == m0, 'undo works')
        await J("window.__ed.zoomTo(2.5); await sleep(1200); window.__ed.zoomTo(1); await sleep(1000);")
        await pg.screenshot(path=SHOTS + f'/v1070data_{SIZE}.png')
        t.done(); await b.close()
asyncio.run(main())
