# A photo of a score imported from the home screen opens as it is (no scan review), with its title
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
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/photo.jpg'])
        await pg.wait_for_timeout(12000)
        st = await J("const { db } = await import('/js/db.js'); const s = await db.all('scores'); return { n: s.length, title: s[0] && s[0].title, review: !!document.querySelector('.review:not([hidden]), #review:not([hidden])'), open: !document.querySelector('#score').hidden }")
        print(st); print('PASS' if st['n'] == 1 and st['open'] and not st['review'] else 'FAIL', 'photo opens directly'); print(errs[:3]); await b.close()
asyncio.run(main())
