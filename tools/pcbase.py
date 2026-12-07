import asyncio, os
from playwright.async_api import async_playwright
exec(open('smoke.py').read().split('async def main')[0])
O='/home/claude/shots/pc/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1180,'height':820}, device_scale_factor=2, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); }"); await pg.wait_for_timeout(500)
        await pg.set_input_files('#importInput', FIX + 'vector8.pdf'); await pg.wait_for_timeout(3000)
        await pg.evaluate("() => document.querySelector('#grid .card:not(.folder)').click()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { document.querySelectorAll('.tour-skip').forEach(b=>b.click()); document.querySelectorAll('.tour, .tour-card').forEach(t=>t.remove()); }"); await pg.wait_for_timeout(400)
        await pg.evaluate("() => document.querySelector('#inkBtn').click()"); await pg.wait_for_timeout(900)
        await pg.screenshot(path=O+'base.png')
        ids = await pg.evaluate("() => [...document.querySelectorAll('#inkbar button')].map(b => (b.id||'') + '|' + (b.title||b.getAttribute('aria-label')||'') + '|' + JSON.stringify(b.getBoundingClientRect()))")
        print('\n'.join(ids))
        await b.close()
asyncio.run(main())
