import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1366,'height':1024})
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        vis = await J("const b = document.querySelector('#nbLayoutsBtn'); const r = b.getBoundingClientRect(); return [r.width > 0, getComputedStyle(b).display]")
        await J("document.querySelector('#nbLayoutsBtn').click(); await sleep(2500);")
        st = await J("return !document.querySelector('#layGal').hidden")
        await pg.screenshot(path='/home/claude/shots/nbdesigns.png')
        print('button', vis, 'gallery', st); print('PASS' if st and vis[0] else 'FAIL'); print(errs[:3]); await b.close()
asyncio.run(main())
