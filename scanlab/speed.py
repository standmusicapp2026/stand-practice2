import asyncio, base64, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(800)
        src = 'data:image/jpeg;base64,' + base64.b64encode(open('/home/claude/scanlab/photos/003.jpg','rb').read()).decode()
        for side in (1300, 2000, 2600):
            for old in (False, True):
                t = await pg.evaluate('''async ([src, side, old]) => { const S = await import('/js/scan.js'); globalThis.__oldClean = old;
                  const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); const k = side / img.height; c.width = Math.round(img.width * k); c.height = side; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                  const t0 = performance.now(); S.cleanPage(c, {}); return Math.round(performance.now() - t0); }''', [src, side, old])
                print(side, 'old' if old else 'new', t, 'ms')
        await b.close()
asyncio.run(main())
