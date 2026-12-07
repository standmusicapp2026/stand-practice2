# Draw pieces of engraved music big (from a JSON list of music descriptions), to check them note by note.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
async def main():
    specs = json.load(open(sys.argv[1])); out = sys.argv[2]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1400, 'height': 1000}, device_scale_factor=2)
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1200)
        for i, m in enumerate(specs):
            await pg.evaluate("""async (m) => { const E = await import('./js/engrave.js'); await document.fonts.load('40px Bravura');
              const L = E.engrave(m); let c = document.getElementById('bigmus'); if (!c) { c = document.createElement('canvas'); c.id = 'bigmus'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;background:#fff'; document.body.append(c); }
              const W = Math.min(1300, L.ws * 22), H = Math.round(W * L.hs / L.ws) + 20; c.width = W * 2; c.height = H * 2; c.style.width = W + 'px'; c.style.height = H + 'px';
              const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); E.drawMusic(g, m, W - 20, H - 20, '#000'); }""", m)
            await pg.locator('#bigmus').screenshot(path=f'{out}_{i}.png')
        await b.close()
asyncio.run(main())
