import asyncio, sys
from playwright.async_api import async_playwright
O = sys.argv[1]; G = sys.argv[2]; ONLY = sys.argv[3:]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 650}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await pg.add_init_script(f'Object.assign(globalThis, {G});')
        await pg.goto('http://localhost:8836/_pens/index.html'); await pg.wait_for_function('window.ready', timeout=20000)
        for k in ONLY or ['pencil', 'charcoal', 'pastel', 'water', 'paint']:
            ms = await pg.evaluate(f"scene('{k}')"); await pg.screenshot(path=f'{O}/sc_{k}.png'); print(k, ms, 'ms')
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
