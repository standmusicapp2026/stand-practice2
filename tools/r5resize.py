# Page sizes tried one after another fit from the page as it was: A4 → slide → A5 → 4:3 sideways → A4 gives the same page back
import asyncio, sys, json
sys.path.insert(0, '/home/claude/tools')
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL')
        await J("globalThis.__layGallery(); await sleep(800); const c = document.querySelector('#lgGrid .lg-card'); c.click(); await sleep(600); document.querySelector('#lgUse').click(); await sleep(2500); document.querySelector('#layGal').hidden = true; document.querySelector('#lgPrev').hidden = true;")
        a = await J("return JSON.stringify(window.__ed.items())")
        for k in ['slide', 'a5', 'slide43~', 'a4']: await J("await window.__resizePage(a); await sleep(500);", k)
        z = await J("return JSON.stringify(window.__ed.items())")
        t.ok(a == z, 'A4 → slide → A5 → 4:3 → A4 gives the page back')
        await J("await window.__resizePage('slide'); await sleep(500); const its = window.__ed.items(); window.__ed.select([its.length - 1]); await sleep(200);")
        t.done(); await b.close()
asyncio.run(main())
