import asyncio, sys
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, sys.argv[1] if len(sys.argv) > 1 else 'ipadL')
        await J(PHOTO_JS)
        await J("document.querySelector('#nbLayoutsBtn').click(); await sleep(1500);")
        await pg.screenshot(path=SHOTS + '/x_gal.png')
        await J("document.querySelector('#lgGrid .lg-card').click(); await sleep(800);")
        await pg.screenshot(path=SHOTS + '/x_prev.png')
        await J("document.querySelector('#lgUse').click(); await sleep(2500);")
        await J("await globalThis.__layFill(window.__photoFile); await sleep(400); globalThis.__selItem('photo'); await sleep(500);")
        await pg.screenshot(path=SHOTS + '/x_photo.png')
        await J("[...document.querySelectorAll('.sel-bar button')].find((b) => b.getAttribute('aria-label') === 'Cut out')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(500);")
        await pg.screenshot(path=SHOTS + '/x_cut.png')
        await J("document.querySelectorAll('[id$=Pop]').forEach((p) => p.hidden = true); document.querySelector('#inkInsert').click(); await sleep(600);")
        await pg.screenshot(path=SHOTS + '/x_ins.png')
        t.done(); await b.close()
asyncio.run(main())
