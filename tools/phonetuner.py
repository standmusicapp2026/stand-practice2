import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(**p.devices['iPhone 15 Pro landscape']); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(2500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(500); document.querySelector('.tour-skip')?.click(); await sleep(300); document.body.classList.add('phone');")
        await J("const t = document.querySelector('[data-panel=\"tuner\"], [data-tile=\"tuner\"]'); t && t.click(); await sleep(1200);")
        r1 = await J("return document.querySelector('#refChipVal').textContent")
        await J("document.querySelector('#refChip').click(); await sleep(200);")
        r2 = await J("return document.querySelector('#refChipVal').textContent")
        await pg.screenshot(path='/home/claude/shots/phonetuner.png')
        print(r1, '->', r2, errs[:3]); await b.close()
asyncio.run(main())
