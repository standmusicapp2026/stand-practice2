import asyncio, base64, sys
from playwright.async_api import async_playwright
exec(open('smoke.py').read().split('async def main')[0])
O='/home/claude/shots/pc/'; ONLY=[int(x) for x in sys.argv[1:]] or range(1,15)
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
        await pg.evaluate("() => { for (const e of document.querySelectorAll('body *')) if (e.children.length < 3 && /The Pencil writes/.test(e.textContent || '') && e.getBoundingClientRect().height < 80) e.style.visibility = 'hidden'; }")
        shot = await pg.screenshot()
        await pg.evaluate("(u) => { window.__shotURL = u; }", 'data:image/png;base64,' + base64.b64encode(shot).decode())
        for n in ONLY:
            await pg.evaluate("() => document.querySelector('#mk')?.remove()")
            await pg.add_script_tag(path='pcmk.js'); await pg.evaluate(f"() => window.MK[{n}]()"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'{O}mk{n:02d}.png')
        await b.close()
asyncio.run(main())
