import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, vw, vh, mobile in [('land', 1180, 820, False), ('port', 820, 1180, False), ('phone', 390, 844, True)]:
            ctx = await b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile, user_agent=('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' if mobile else None))
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(2500)
            for i in range(3):
                await pg.screenshot(path=f'/home/claude/shots/welnew_{name}_{i}.png')
                if i < 2: await pg.click('#welNext'); await pg.wait_for_timeout(900)
            print(name, errs[:2])
            await ctx.close()
        await b.close()
asyncio.run(main())
