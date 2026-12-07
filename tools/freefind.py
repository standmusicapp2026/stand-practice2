# Find a score: free scores from Mutopia offered first, those checked to be there
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1366,'height':1024})
        await pg.add_init_script('window.__noTour = true; globalThis.__freeCheck = async (urls) => Object.fromEntries(urls.map((u, i) => [u, i !== 1]));')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        for q in ['bach cello suite', 'satie gymnopedie', 'joplin entertainer', 'xyzzy nothing']:
            r = await J("document.querySelector('[data-tab=\"find\"], #homeFind, .tab-find')?.click(); await sleep(300); const i = document.querySelector('#findInput'); i.value = " + repr(q) + "; document.querySelector('#findForm').dispatchEvent(new Event('submit', { cancelable: true })); await sleep(2500); return { shown: !document.querySelector('#findFree').hidden, items: [...document.querySelectorAll('#freeList .w-title')].map(x => x.textContent) }")
            print(q, r)
        await pg.screenshot(path='/home/claude/shots/freefind.png')
        print(errs[:3]); await b.close()
asyncio.run(main())
