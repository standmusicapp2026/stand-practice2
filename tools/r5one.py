# One page of a design drawn big (gallery drawing) and the same page as it lands in a notebook (real page)
import asyncio, os, sys, base64, io
from r5lib import *
async def main():
    t = T(); k = sys.argv[1]; i = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    async with async_playwright() as p:
        b, pg, J = await start(p, t, os.environ.get('SIZE', 'ipadP'))
        r = await J("const r = await globalThis.__layShot(a[0], a[1], 1400); return r.url", [k, i])
        open(SHOTS + f'/one_{k}_{i}.png', 'wb').write(base64.b64decode(r.split(',')[1]))
        if os.environ.get('REAL'):
            await J("globalThis.__layGallery(); await sleep(600); document.querySelector('#lgCats button[data-cat=all]').click(); await sleep(300); const c = [...document.querySelectorAll('#lgGrid .lg-card')].find(x => x.querySelector('canvas').dataset.k === a); c.scrollIntoView(); c.click(); await sleep(600); document.querySelector('#lgUse').click(); await sleep(3000);", k)
            if i: await J("window.__ed.go(window.__ed.cur() + a); await sleep(2000);", i)
            await pg.screenshot(path=SHOTS + f'/real_{k}_{i}.png')
        t.done(); await b.close()
asyncio.run(main())
