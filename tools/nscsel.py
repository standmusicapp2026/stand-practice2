# Notebook, pages one under the other, scrolled by the browser itself, with a photo on the page:
# a finger on the page scrolls (also with the photo selected), the selection box follows the photo,
# the photo is never squashed; a finger on the selected photo moves it and the column stays; after
# a mix of taps, pen strokes, two-finger zooms and holds, the column still scrolls every time.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadP'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        await J("for (let i = 0; i < 4; i++) { await window.__nbAddPage?.(); } await sleep(800);")
        pid = await J(PUT_PHOTO_JS)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.4, w: 0.5, h: +(0.5 * P[0] / P[1] / 1.5).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(600);", pid)
        if await J("return !!document.querySelector('#stage').classList.contains('inking')"): await J("document.querySelector('#inkBtn').click(); await sleep(300);")
        cdp = await pg.context.new_cdp_session(pg)
        async def drag(x, y, dy, steps=14, dt=16):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            for i in range(1, steps + 1):
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + dy * i / steps}]}); await pg.wait_for_timeout(dt)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(350)
        async def tap(x, y):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}); await pg.wait_for_timeout(40)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(300)
        top = lambda: J("const s = document.querySelector('.nsc'); return s ? s.scrollTop : null")
        item = lambda: J("const its = window.__ed.items(); return its[its.length - 1]")
        imgbox = lambda: J("const im = [...document.querySelectorAll('.pg img, .pg canvas')].find(() => false); const s = document.querySelector('.sel-box'); return s ? (() => { const r = s.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })() : null")
        t.ok(await top() is not None, 'the column is scrolled by the browser')
        vw, vh = await J("return [innerWidth, innerHeight]")
        it0 = await item()
        # select the photo
        await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(300);")
        b0 = await imgbox(); t0 = await top()
        await drag(vw * 0.15, vh * 0.75, -400)
        t1 = await top(); b1 = await imgbox(); it1 = await item()
        t.ok(t1 > t0 + 250, f'with the photo selected, a finger beside it scrolls ({t0} -> {t1})')
        t.ok(b0 and b1 and abs((b0[1] - b1[1]) - (t1 - t0)) < 6, f'the selection box followed the photo ({b0} -> {b1})')
        t.ok(abs(it1['w'] - it0['w']) < 1e-6 and abs(it1['h'] - it0['h']) < 1e-6, f"the photo kept its size {it0['w']},{it0['h']} -> {it1['w']},{it1['h']}")
        # a finger on the selected photo moves it, the column stays
        b1 = await imgbox(); t1 = await top()
        await drag(b1[0] + b1[2] / 2, b1[1] + b1[3] / 2, 120)
        it2 = await item(); t2 = await top()
        t.ok(abs(t2 - t1) < 3, f'moving the selected photo keeps the column still ({t1} -> {t2})')
        t.ok(abs(it2['w'] - it0['w']) < 1e-6 and abs(it2['h'] - it0['h']) < 1e-6, 'and the photo is not squashed')
        # a mix of everything, then scrolling must still work, every time
        for k in range(6):
            await tap(vw * 0.5, vh * 0.5)
            await J("const st = document.querySelector('#stage'); const ev = (type, x, y) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 50 + a, pointerType: 'pen', clientX: x, clientY: y, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); ev('pointerdown', 300, 500); ev('pointermove', 340, 520);", k)   # (a pen that never lifts: missed)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 400, 'y': 600, 'id': 1}, {'x': 500, 'y': 600, 'id': 2}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 390, 'y': 600, 'id': 1}, {'x': 510, 'y': 600, 'id': 2}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(300)
            await J("window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 50 + a, pointerType: 'pen', clientX: 340, clientY: 520 })); await sleep(900);", k)   # (a finger just after the Pencil lifts is taken for the hand: a moment later)
            a0 = await top(); await drag(vw * 0.15, vh * 0.7, -300 if k % 2 == 0 else 300); a1 = await top()
            t.ok(abs(a1 - a0) > 150, f'round {k + 1}: the column still scrolls ({a0} -> {a1})')
        t.ok(not t.errs, f'no page errors {t.errs[:2]}')
        await b.close()
    t.done()
asyncio.run(main())
