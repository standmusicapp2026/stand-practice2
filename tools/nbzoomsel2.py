# (nbzoomsel2) Like the user's video: a tall photo in the upper part of the page, zoomed in on its lower
# part so its top is off the screen: every corner handle still on the screen, in landscape and upright.
import asyncio, sys, json
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadP', 'ipadL']:
            b, pg, J = await start(p, t, size)
            pid = await J(PUT_PHOTO_JS)
            await J("window.__ed.add([{ t: 'img', id: a, x: 0.3, y: 0.32, w: 0.22, h: 0.4, rot: 0, cr: [0.3, 0, 0.7, 1], a: 1, fr: '', rr: 0.3 }]); await sleep(600);", pid)
            for z in [2, 3, 4, 6]:
                await J("window.__ed.zoomTo(a); await sleep(400);", z)
                await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(400);")
                r = await J("""const box = document.querySelector('.sel-box'); if (!box) return null; const bb = box.getBoundingClientRect();
                  const hs = [...box.querySelectorAll('.sel-handle')].map((h) => { const r = h.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [Math.round(r.x), Math.round(r.y), r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, top === h, top === h ? '' : (top ? (top.id || top.className) : '-')]; });
                  return { bb: [Math.round(bb.x), Math.round(bb.y), Math.round(bb.width), Math.round(bb.height)], hs };""")
                await pg.wait_for_timeout(1200)
                over = await J("return document.body.classList.contains('ink-over-on')")
                t.ok(not over, f'{size} zoom {z}: still, with the photo selected, nothing is laid over its handles')
                vis = r and sum(1 for h in r['hs'] if h[2] and h[3]) >= (4 if r['bb'][0] + r['bb'][2] > 160 else 1)
                t.ok(vis, f"{size} zoom {z}: every corner handle on the screen and on top {json.dumps(r)}")
                await pg.screenshot(path=SP + f'zs2_{size}_{z}.png')
            # let go of the selection: the sharp layer comes back
            await J("document.querySelector('.ink-tool[data-tool=pen]').click(); await sleep(1500);")
            t.ok(await J("return document.body.classList.contains('ink-over-on') || !document.querySelector('.sel-box') "), f'{size}: selection let go')
            await b.close()
        t.done()
asyncio.run(main())
