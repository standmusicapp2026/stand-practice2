import asyncio, base64, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(800)
        for f in sys.argv[1:]:
            r = await pg.evaluate("""async (src) => { const S = await import('/js/scan.js'); const img = new Image(); img.src = src; await img.decode();
              const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
              globalThis.__spineDbg = {}; const o = S.cutAtSpine(c); return [c.width, o.width, globalThis.__spineDbg]; }""", 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode())
            print(f, r)
        await b.close()
asyncio.run(main())
