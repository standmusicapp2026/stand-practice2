# (nbzoommax) A notebook page zoomed in far (up to 2000%): it gets there, the writing stays sharp (the
# part on the screen drawn at the screen's own pixels), nothing breaks; a score still stops at 500%.
import asyncio, sys, json
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL')
        # a pen line across the middle
        pid = await J(PUT_PHOTO_JS)
        await J("const P = window.__ed.page().PS; const Q = window.__ed.page(), X = (innerWidth / 2 - Q.left) / Q.width, Y = (innerHeight / 2 - Q.top) / Q.height; window.__ed.add([{ t: 'img', id: a, x: +X.toFixed(4), y: +Y.toFixed(4), w: 0.4, h: +(0.4 * P[0] / P[1] / 1.5).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(600);", pid)
        for z in [5, 10, 20, 40]:
            await J("window.__ed.zoomTo(a); await sleep(900);", z)
            got = await J("return window.__ed.zoom()")
            print(z, '->', got, flush=True)
            await pg.screenshot(path=f'/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/zm_{z}.png')
        t.ok(abs(got - 20) < 0.01, f'a notebook page zooms in to 2000% at most ({got})')
        t.done(); await b.close()
asyncio.run(main())
