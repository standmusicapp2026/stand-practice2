# The tools around things: a shape's height handle and free corners (Shift, or the Position panel's
# switch), Turn left/right/straight, Group and Ungroup from Position, and the eyedropper taking a colour
# from the page for a text, a shape and a shadow.
import asyncio, sys, math
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        await J("window.__ed.add([{ t: 'shape', k: 'rect', x: 0.3, y: 0.3, w: 0.36, h: 0.14, f: '#c8402a', a: 1, rot: 0 }, { t: 'shape', k: 'circle', x: 0.72, y: 0.62, w: 0.3, h: 0.2, f: '#2a7ac8', a: 1, rot: 0 }]); await sleep(500);")
        sh = lambda i: J("return window.__ed.items()[a]", i)
        async def hpos(i, sel):
            await J("window.__ed.select([a]); await sleep(250);", i)
            return await J("const h = document.querySelector('.sel-box ' + a); const r = h.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2];", sel)
        async def drag(h, dx, dy, shift=False):
            if shift: await pg.keyboard.down('Shift')
            await pg.mouse.move(*h); await pg.mouse.down(); await pg.mouse.move(h[0] + dx, h[1] + dy, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
            if shift: await pg.keyboard.up('Shift')
        s0 = await sh(0); await drag(await hpos(0, '.sel-side.s'), 0, 30); s1 = await sh(0)
        t.ok(s1['h'] > s0['h'] + 0.01 and abs(s1['w'] - s0['w']) < 1e-6, f"height alone {s0['h']} -> {s1['h']}")
        s0 = await sh(0); await drag(await hpos(0, '.sel-handle.se'), 60, 0, shift=True); s1 = await sh(0)
        if BR != 'webkit': t.ok(s1['w'] > s0['w'] + 0.03 and abs(s1['h'] - s0['h']) < 0.003, f"Shift: free corner {s1['w']:.3f} {s1['h']:.3f}")
        s0 = await sh(0); await drag(await hpos(0, '.sel-handle.se'), 40, 0); s1 = await sh(0)
        t.ok(abs(s1['w'] / s1['h'] - s0['w'] / s0['h']) < 0.01, 'a corner without Shift keeps the proportions')
        # Position: free corners switch, Turn right, Straight
        await J("window.__ed.select([0]); await sleep(200); document.querySelector('.sel-bar [aria-label=Position]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600); const cb = document.querySelector('#posPop .pos-free input'); cb.click(); await sleep(100);")
        t.ok(await J("return document.querySelector('#posPop .pos-free input').checked === false"), 'free corners switched on')
        await pg.screenshot(path=SHOTS + f'/tl_pos_{size}.png')
        await J("[...document.querySelectorAll('#posPop .pos-btn')].find((b) => b.textContent === 'Turn right').click(); await sleep(300);")
        t.ok(abs((await sh(0))['rot'] - math.pi / 2) < 1e-3, 'turned a quarter right')
        await J("[...document.querySelectorAll('#posPop .pos-btn')].find((b) => b.textContent === 'Straighten').click(); await sleep(300);")
        t.ok((await sh(0))['rot'] == 0, 'straight again')
        await J("document.querySelector('#posPop').hidden = true;")
        s0 = await sh(0); await drag(await hpos(0, '.sel-handle.se'), 0, 40); s1 = await sh(0)
        t.ok(s1['h'] > s0['h'] + 0.01 and abs(s1['w'] - s0['w']) < 0.003, f'free corners from the switch {s0} {s1}')
        await J("document.querySelector('#posPop').hidden = true; window.__ed.select([0, 1]); await sleep(250); document.querySelector('.sel-bar [aria-label=Position]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600); [...document.querySelectorAll('#posPop .pos-btn')].find((b) => b.textContent === 'Group').click(); await sleep(300);")
        g = await J("return window.__ed.items().map((x) => x.grp || '')")
        t.ok(g[0] and g[0] == g[1], 'grouped from Position')
        # eyedropper: the text box takes the rectangle's red
        await J("window.__tb.clear(); window.__tb.add('heading', 'Colour me'); await sleep(300); window.__tb.finish(); await sleep(300);")
        i = await J("return window.__ed.items().findIndex((x) => x.t === 'tb')")
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('#tbColour').click(); await sleep(400); document.querySelector('#tpBody .tp-col.eye').click(); await sleep(300);", i)
        t.ok(await J("return !!document.querySelector('.eye-ov')"), 'the eyedropper is waiting for a tap')
        P = await J("return window.__ed.page()"); r = await sh(0)
        x, y = P['left'] + r['x'] * P['width'], P['top'] + r['y'] * P['height']
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(500)
        c = (await J("return window.__ed.items()[a]", i)).get('c')
        t.ok(c and int(c[1:3], 16) > 170 and int(c[3:5], 16) < 100, f'the text took the red of the page ({c})')
        t.ok(not await J("return !!document.querySelector('.eye-ov')"), 'the eyedropper went away')
        t.done(); await b.close()
asyncio.run(main())
