# A notebook whose cover picture was lost (the iPad dropped it): the library draws it again by itself.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1366,'height':1024}); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        await J("document.querySelector('#backBtn').click(); await sleep(2500);")
        had = await J("const { db } = await import('/js/db.js'); const s = (await db.all('scores')).find(x => x.kind === 'paper'); return !!(s && s.thumb)")
        await J("const { db } = await import('/js/db.js'); const s = (await db.all('scores')).find(x => x.kind === 'paper'); s.thumb = null; await db.put('scores', s);")
        await pg.reload(); await pg.wait_for_timeout(6000)
        back = await J("const { db } = await import('/js/db.js'); const s = (await db.all('scores')).find(x => x.kind === 'paper'); return !!(s && s.thumb)")
        shown = await J("return [...document.querySelectorAll('#grid .card:not(.folder) .thumb')].some(t => t.classList.contains('has-pic'))")
        print('had', had, 'back in db', back, 'shown', shown); print('PASS' if back and shown else 'FAIL', 'lost notebook cover made again'); print(errs[:3]); await b.close()
asyncio.run(main())
