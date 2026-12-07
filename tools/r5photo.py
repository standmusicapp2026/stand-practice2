# Photos: turning, cropping and resizing by their handles with real drags, in many orders (turn then crop,
# crop then turn, mirrored, in crop mode, side handles, corners), every step checked: the picture never
# slides on the page while it is cropped (the whole photo's place stays), a corner keeps the frame's
# proportions, nothing is ever stretched, and Undo walks back to the start exactly, Redo forward again.
import asyncio, sys, math, json
from r5lib import *
INV = """(s) => { const P = window.__ed.page().PS, W = P[0], H = P[1], cr = s.cr, FW = s.w * W / (cr[2] - cr[0]), FH = s.h * H / (cr[3] - cr[1]);
  let ox = (0.5 - (cr[0] + cr[2]) / 2) * FW, oy = (0.5 - (cr[1] + cr[3]) / 2) * FH; if (s.fx) ox = -ox; if (s.fy) oy = -oy;
  const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0); return [s.x * W + ox * c - oy * sn, s.y * H + ox * sn + oy * c, FW, FH]; }"""
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        pid = await J(PUT_PHOTO_JS)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.34, w: 0.5, h: +(0.5 * P[0] / P[1] / 1.5).toFixed(5), rot: 0, cr: [0.1, 0.1, 0.9, 0.9], a: 1, fr: '', rr: 0 }]); await sleep(600);", pid)
        it = lambda: J("const its = window.__ed.items(); return its[its.length - 1]")
        inv = lambda s: J("return (" + INV + ")(a)", s)
        start_item = await it(); u0 = await J("return window.__ed.undoLen()")
        async def handle(sel):
            await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(250);")
            return await J("const h = document.querySelector('.sel-box ' + a); if (!h) return null; const r = h.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2];", sel)
        async def drag(x0, y0, x1, y1, steps=10):
            await pg.mouse.move(x0, y0); await pg.mouse.down(); await pg.mouse.move(x1, y1, steps=steps); await pg.mouse.up(); await pg.wait_for_timeout(350)
        def close(a, b2, tol=1.5): return all(abs(x - y) < tol for x, y in zip(a, b2))
        log = []
        async def step(name, fn, keep_inv=True):
            s0 = await it(); i0 = await inv(s0)
            await fn(); s1 = await it(); i1 = await inv(s1)
            if keep_inv: t.ok(close(i0[:2], i1[:2]) and close(i0[2:], i1[2:], 2), f'{name}: the photo stays put on the page {[round(v,1) for v in i0]} -> {[round(v,1) for v in i1]}')
            log.append(name); return s0, s1
        # 1. turn by the handle
        async def turn(deg):
            h = await handle('.sel-rot'); s = await it(); P = await J("return window.__ed.page()")
            cx, cy = P['left'] + s['x'] * P['width'], P['top'] + s['y'] * P['height']
            r0 = math.hypot(h[0] - cx, h[1] - cy); a0 = math.atan2(h[1] - cy, h[0] - cx); a1 = a0 + math.radians(deg)
            await pg.mouse.move(*h); await pg.mouse.down()
            for k in range(1, 13): a = a0 + (a1 - a0) * k / 12; await pg.mouse.move(cx + r0 * math.cos(a), cy + r0 * math.sin(a))
            await pg.mouse.up(); await pg.wait_for_timeout(350)
        s0, s1 = await step('turn 30°', lambda: turn(30), False)
        t.ok(abs(math.degrees(s1['rot']) - 30) < 2.5, f"turned {math.degrees(s1['rot']):.1f}°")
        # 2. crop by the east side handle
        async def side(c, dx, dy):
            h = await handle('.sel-side.' + c); await drag(h[0], h[1], h[0] + dx, h[1] + dy)
        s0, s1 = await step('crop east side', lambda: side('e', -40, -23))
        t.ok(s1['w'] < s0['w'] - 0.02 and abs(s1['h'] - s0['h']) < 1e-4, 'the east side cropped the width only')
        # 3. turn again, then crop the north side
        await step('turn -50°', lambda: turn(-50), False)
        s0, s1 = await step('crop north side', lambda: side('n', 10, 30))
        t.ok(s1['h'] < s0['h'] - 0.01, 'the north side cropped the height')
        # 4. a corner: the proportions stay, the photo is not cropped
        async def corner(c, dx, dy):
            h = await handle('.sel-handle.' + c); await drag(h[0], h[1], h[0] + dx, h[1] + dy)
        s0 = await it(); await corner('se', 40, 30); s1 = await it()
        P = await J("return window.__ed.page().PS")
        ar0 = s0['w'] * P[0] / (s0['h'] * P[1]); ar1 = s1['w'] * P[0] / (s1['h'] * P[1])
        t.ok(abs(ar0 - ar1) < 0.01 and s1['cr'] == s0['cr'] and s1['w'] > s0['w'], f'a corner resizes, proportions kept ({ar0:.3f} {ar1:.3f})')
        # 5. mirrored, then cropped from the west
        await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(200); document.querySelector('.sel-bar [aria-label=Position]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600); [...document.querySelectorAll('#posPop .pos-btn')].find((b) => b.textContent === 'Horizontal').click(); await sleep(400);")
        t.ok((await it()).get('fx') == 1, 'mirrored')
        async def crop_corner(c, dx, dy):
            await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(250); document.querySelector('.sel-bar [aria-label=Crop]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(500);")
            h = await J("const h = document.querySelector('.sel-box.cropping .sel-handle.' + a); const r = h.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2];", c)
            await drag(h[0], h[1], h[0] + dx, h[1] + dy)
            await J("document.querySelector('.sel-bar [aria-label=Done]')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(300);")
        await step('mirrored, crop west side', lambda: side('w', 25, 0))
        await step('mirrored, crop the sw corner in crop mode', lambda: crop_corner('sw', 20, -15))
        # 6. crop mode: drag the photo inside its frame; the frame stays
        s0 = await it()
        await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(250); document.querySelector('.sel-bar [aria-label=Crop]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(500);")
        t.ok(await J("return !!document.querySelector('.sel-box.cropping') && document.querySelectorAll('.sel-box.cropping .sel-side').length === 4"), 'crop mode with four side handles')
        bx = await J("const r = document.querySelector('.sel-box').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2];")
        await drag(bx[0], bx[1], bx[0] + 30, bx[1] + 10)
        s1 = await it()
        t.ok(abs(s1['x'] - s0['x']) < 1e-6 and abs(s1['w'] - s0['w']) < 1e-6 and s1['cr'] != s0['cr'], 'in crop mode the photo moves inside a frame that stays')
        await J("document.querySelector('.sel-bar [aria-label=Done]')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(300);")
        # 7. never stretched: the crop's shape is the frame's shape
        s = await it(); P = await J("return window.__ed.page().PS")
        n = await J("const m = await import('/js/inkx.js'); return m.picSize(a)", s['id'])
        fa = s['w'] * P[0] / (s['h'] * P[1]); ca = (s['cr'][2] - s['cr'][0]) * n[0] / ((s['cr'][3] - s['cr'][1]) * n[1])
        t.ok(abs(fa - ca) / fa < 0.02, f'not stretched (frame {fa:.3f}, picture {ca:.3f})')
        # 8. undo all the way: exactly the start; redo all the way: the end
        end = await it(); n_steps = await J("return window.__ed.undoLen()") - u0
        for _ in range(n_steps): await J("window.__ed.undo(); await sleep(120);")
        back = await it()
        t.ok(json.dumps(back, sort_keys=True) == json.dumps(start_item, sort_keys=True), f'undo {n_steps} steps: back to the start')
        for _ in range(n_steps): await J("window.__ed.redo(); await sleep(120);")
        t.ok(json.dumps(await it(), sort_keys=True) == json.dumps(end, sort_keys=True), 'redo: the end again')
        await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(300);")
        await pg.screenshot(path=SHOTS + f'/ph_end_{size}.png')
        print('steps', log)
        t.done(); await b.close()
asyncio.run(main())
