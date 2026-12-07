import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for dev in ['iPhone 15 Pro', 'iPhone 15 Pro landscape']:
            ctx = await b.new_context(**p.devices[dev]); pg = await ctx.new_page()
            await pg.add_init_script('window.__noTour = true;')
            await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(2500)
            J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
            await J("document.querySelector('#welGo')?.click(); await sleep(500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
            cls = await J("return document.body.className")
            await J("const t = document.querySelector('[data-panel=\"tuner\"]'); t && t.click(); await sleep(1200);")
            tag = dev.replace(' ', '_')
            await pg.screenshot(path=f'/home/claude/shots/pt_{tag}_tune.png')
            h = await J("const b = document.querySelector('#tab-tune'); return [b.scrollHeight, b.clientHeight]")
            await J("document.querySelector('#tunerTabs [data-tab=drone]').click(); await sleep(600);")
            await pg.screenshot(path=f'/home/claude/shots/pt_{tag}_drone.png')
            h2 = await J("const b = document.querySelector('#tab-drone'); return b ? [b.scrollHeight, b.clientHeight] : null")
            print(dev, cls, 'tune', h, 'drone', h2); await ctx.close()
        await b.close()
asyncio.run(main())
