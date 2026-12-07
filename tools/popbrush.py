# (popbrush) Cut out, painting in front: the brush starts at its smallest (0.5%), and a stroke across the
# photo is followed smoothly (frames timed at an iPad's speed, CPU 4x slower); the stroke is kept.
import asyncio, sys, json
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL')
        pid = await J(PUT_PHOTO_JS)
        await J("const Q = window.__ed.page(), X = (innerWidth / 2 - Q.left) / Q.width, Y = (innerHeight / 2 - Q.top) / Q.height; const P = Q.PS; window.__ed.add([{ t: 'img', id: a, x: +X.toFixed(4), y: +Y.toFixed(4), w: 0.5, h: +(0.5 * P[0] / P[1] / 1.5).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'frame', pop: { st: [] } }]); await sleep(600);", pid)
        await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(300); window.__ed.paint(false); await sleep(500);")
        sz = await J("const r = document.querySelector('.sel-bar input[type=range]'); return r ? [+r.value, +r.min] : null")
        t.ok(sz and sz[0] == 0.5 and sz[1] == 0.5, f'the brush starts at its smallest {sz}')
        cdp = await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        await J("window.__ft = []; let l = performance.now(); const f = () => { const n = performance.now(); window.__ft.push(n - l); l = n; if (window.__ft.length < 400) requestAnimationFrame(f); }; requestAnimationFrame(f);")
        W, H = await J("return [innerWidth, innerHeight]")
        await pg.mouse.move(W * 0.4, H * 0.45); await pg.mouse.down()
        for k in range(40): await pg.mouse.move(W * 0.4 + k * 6, H * 0.45 + (k % 10) * 3)
        await pg.mouse.up(); await pg.wait_for_timeout(600)
        ft = await J("return window.__ft")
        slow = sum(x for x in ft if x > 50); worst = max(ft)
        st = await J("const its = window.__ed.items(); const s = its[its.length - 1]; return s.pop && s.pop.st ? s.pop.st.length : -1")
        print('frames', len(ft), 'time in slow frames', round(slow), 'worst', round(worst))
        t.ok(st == 1, f'the stroke is kept ({st})')
        t.ok(worst < 400, f'painting stays smooth: worst frame {worst:.0f} ms, {slow:.0f} ms in slow frames')
        t.done(); await b.close()
asyncio.run(main())
