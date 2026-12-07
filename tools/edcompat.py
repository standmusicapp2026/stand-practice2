# Old pages draw the same: every ready-made layout (photos, frames, shadows, rings, shapes, words)
# drawn by two copies of the app (PORT_A: before, PORT_B: after) and compared pixel by pixel.
import asyncio, os, base64, io
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
async def draw(p, port, pal):
    b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1000, 'height': 800})
    await pg.add_init_script('window.__noTour = true;')
    await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_timeout(1500)
    ks = await pg.evaluate("() => window.__layouts.map(L => L.k)")
    out = {}
    for k in ks:
        d = await pg.evaluate("""async ([k, pal]) => { const c = document.createElement('canvas'); c.width = 500; c.height = 707; await window.__layDraw(c, k, pal); await new Promise(r => setTimeout(r, 120)); await window.__layDraw(c, k, pal); return c.toDataURL('image/png'); }""", [k, pal])
        out[k] = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
    await b.close(); return out
async def main():
    async with async_playwright() as p:
        bad = 0; n = 0
        for pal in ['cream', 'night']:
            A = await draw(p, os.environ['PORT_A'], pal); B = await draw(p, os.environ['PORT_B'], pal)
            for k in A:
                n += 1
                diff = ImageChops.difference(A[k], B[k]).getbbox()
                if diff: bad += 1; print('DIFF', pal, k, diff)
        print(f'{n - bad}/{n} layouts identical')
asyncio.run(main())
