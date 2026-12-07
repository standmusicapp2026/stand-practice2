# The music theory layouts: each one put in a notebook as a page and photographed, and the gallery section.
import asyncio, os
from playwright.async_api import async_playwright
OUT = '/home/claude/shots/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        await J("document.querySelector('#nbLayoutsBtn').click(); await sleep(1500);")
        await J("[...document.querySelectorAll('#lgCats button')].find(b => b.dataset.cat === 'theory').click(); await sleep(2500);")
        await pg.screenshot(path=OUT + 'nbtheory_gallery.png')
        ks = await J("return window.__layouts.filter(L => L.cat === 'theory' || L.k === 'student').map(L => L.k)")
        print('layouts', ks)
        await J("[...document.querySelectorAll('#lgCats button')].find(b => b.dataset.cat === 'all').click(); await sleep(1500);")
        # each layout drawn big, the way the gallery's preview draws it
        for k in ks:
            await J(f"""const L = window.__layouts.find(x => x.k === '{k}');
              const cards = [...document.querySelectorAll('#lgGrid .lg-card')]; const c = cards.find(x => x.querySelector('canvas').dataset.k === '{k}'); c.click(); await sleep(1200);""")
            await pg.locator('#lgPrevC').screenshot(path=OUT + 'nbtheory_' + k + '.png')
            await J("document.querySelector('#lgPrevClose').click(); await sleep(200);")
        # one used as a real page
        await J("[...document.querySelectorAll('#lgGrid .lg-card')].find(x => x.querySelector('canvas').dataset.k === 'th-intervals').click(); await sleep(800); document.querySelector('#lgUse').click(); await sleep(2500);")
        await pg.screenshot(path=OUT + 'nbtheory_used.png')
        print('pages', await J("return window.__nbCount()"))
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
