# A full notebook page (150 lines of every material): how long drawing the page takes, the first time
# and again (kept), and zoomed in (the sharp part on screen), with the real materials and the old way.
import asyncio, os, math, random
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadL')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=True)
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        R = random.Random(3)
        kinds = ['fountain', 'ball', 'fine', 'gel', 'calli', 'pencil', 'charcoal', 'crayon', 'pastel', 'marker', 'felt', 'brush', 'paint', 'water', 'air', 'rainbow', 'glitter']
        items = []
        for n in range(150):
            k = kinds[n % len(kinds)]
            x0, y0 = 0.08 + R.random() * 0.6, 0.12 + R.random() * 0.8
            pts = [[round(x0 + i * 0.004, 5), round(y0 + 0.01 * math.sin(i / 5), 5), round(0.3 + 0.4 * math.sin(math.pi * i / 60), 2), 0.3 if k == 'pencil' else 0, 0] for i in range(60)]
            items.append({'t': 'pen', 'pk': k, 'r': 1, 'c': R.choice(['#16181d', '#2b6fd6', '#d12f2f', '#2f9e55']), 'a': 1, 's': 0.0015 * (3 if k in ('marker', 'brush', 'paint', 'water', 'air', 'pastel', 'charcoal', 'crayon') else 1.2), 'p': pts})
        await J("const it = window.__ed.items(); it.push(...a); await sleep(50);", items)
        res = {}
        for old in (False, True):
            await J("globalThis.__inkOld = a;", old)
            first = await J("const t0 = performance.now(); window.__redrawInk(); return performance.now() - t0;")
            again = await J("const t0 = performance.now(); window.__redrawInk(); return performance.now() - t0;")
            res['old' if old else 'new'] = (round(first), round(again))
        await J("globalThis.__inkOld = false;")
        print('page drawn (first, again) ms:', res)
        t.ok(res['new'][1] < max(250, res['old'][1] * 3), f'drawing the page again stays quick {res}')
        await J("await sleep(3000);")
        print("after the background work:", round(await J("const t0 = performance.now(); window.__redrawInk(); return performance.now() - t0;")), "ms")
        await J("window.__ed.zoomTo(2.5); await sleep(2500);")
        z = await J("const t0 = performance.now(); window.__redrawInk(); const d = performance.now() - t0; const t1 = performance.now(); window.__redrawInk(); return [d, performance.now() - t1];")
        print('zoomed 2.5x (first, again) ms:', [round(x) for x in z])
        await pg.screenshot(path=SHOTS + f'/realperf_{SIZE}.png')
        t.done(); await b.close()
asyncio.run(main())
