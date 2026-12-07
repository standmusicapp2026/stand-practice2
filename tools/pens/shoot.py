# Render every pen kind's test strokes: python3 shoot.py OUTDIR [flag-json] [kind ...]
import asyncio, sys, json
from playwright.async_api import async_playwright
O = sys.argv[1]; G = sys.argv[2] if len(sys.argv) > 2 else '{}'; ONLY = sys.argv[3:]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 650}, device_scale_factor=2)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
        await pg.add_init_script(f'Object.assign(globalThis, {G});')
        await pg.goto('http://localhost:8836/_pens/index.html'); await pg.wait_for_function('window.ready', timeout=20000)
        kinds = await pg.evaluate('KINDS')
        for k, label in kinds:
            if ONLY and k not in ONLY: continue
            ms = await pg.evaluate(f"render('{k}')"); await pg.wait_for_timeout(50)
            await pg.screenshot(path=f'{O}/{k}.png'); print(k, ms, 'ms')
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
