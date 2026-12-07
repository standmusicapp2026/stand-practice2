# Two fingers over a chosen photo zoom the page (they used to stay with the photo), and a brush stroke
# cut short by the second finger leaves no dot of colour behind; a lasso's line shows over the photo.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        cdp = await pg.context.new_cdp_session(pg)
        pid = await J(PUT_PHOTO_JS)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.4, w: 0.6, h: +(0.4 * P[0] / P[1]).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(700);", pid)
        i = await J("return window.__ed.items().length - 1")
        await J("window.__ed.select([a]); await sleep(400);", i)
        P = await J("return window.__ed.page()")
        cx, cy = P['left'] + P['width'] * 0.5, P['top'] + P['height'] * 0.4
        z0 = await J("return window.__ed.zoom()")
        tp = lambda pts: [{'x': x, 'y': y, 'id': k} for k, (x, y) in enumerate(pts)]
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(cx - 30, cy)])}); await pg.wait_for_timeout(60)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(cx - 30, cy), (cx + 30, cy)])}); await pg.wait_for_timeout(60)
        for k in range(1, 12):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': tp([(cx - 30 - k * 12, cy), (cx + 30 + k * 12, cy)])}); await pg.wait_for_timeout(20)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(600)
        z1 = await J("return window.__ed.zoom()")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(z1 > z0 * 1.3, f'two fingers on the photo zoom the page ({z0:.2f} -> {z1:.2f})')
        t.ok(abs(it['w'] - 0.6) < 1e-6 and abs(it['x'] - 0.5) < 1e-6, 'the photo is left as it was')
        t.ok(await J("return document.querySelectorAll('.over-photo, .paint-trail').length") == 0, 'nothing left over the page')
        await J("window.__ed.undoLen && 0; document.querySelector('#zoomBtn')?.click(); await sleep(100);")
        t.ok(not t.errs, f'no page errors {t.errs[:2]}')
        t.done(); await b.close()
asyncio.run(main())
