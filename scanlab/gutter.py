"""two pages in one photo: found where there are two (book, screen), never where there is one."""
import asyncio, base64, json, glob, os, numpy as np
from playwright.async_api import async_playwright
JS = r'''async (src) => {
  const S = await import('/js/scan.js');
  const img = new Image(); img.src = src; await img.decode();
  const c0 = document.createElement('canvas'); const k0 = Math.min(1, 1300 / Math.max(img.width, img.height)); c0.width = Math.round(img.width * k0); c0.height = Math.round(img.height * k0); c0.getContext('2d').drawImage(img, 0, 0, c0.width, c0.height);
  const sm = document.createElement('canvas'); const k = 900 / Math.max(img.width, img.height); sm.width = Math.round(img.width * k); sm.height = Math.round(img.height * k); sm.getContext('2d').drawImage(img, 0, 0, sm.width, sm.height);
  const q = S.detectPage(sm);
  const c = q ? S.warpPage(c0, q, 900) : c0;
  return { q, g: S.findGutter(c), w: c.width, h: c.height };
}'''
async def main():
    files = sorted(glob.glob('/home/claude/scanlab/photos/*.json'))
    real = [('/home/claude/scanlab/in/spread_sarabande.jpg', 2), ('/home/claude/scanlab/in/closeup_schumann.jpg', 1)]
    ok = bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(800)
        rows = [(f.replace('.json', '.jpg'), len(json.load(open(f))['pages']), json.load(open(f))['kind']) for f in files] + [(f, n, 'REAL') for f, n in real]
        per = {}
        for jpg, n, kind in rows:
            r = await pg.evaluate(JS, 'data:image/jpeg;base64,' + base64.b64encode(open(jpg, 'rb').read()).decode())
            got = 2 if r['g'] is not None else 1
            good = got == n
            per.setdefault(kind, [0, 0]); per[kind][0] += good; per[kind][1] += 1
            if not good or kind == 'REAL': print(('OK  ' if good else 'BAD ') + os.path.basename(jpg), kind, 'want', n, 'got', got, 'gutter', r['g'], 'size', r['w'], r['h'])
        for k, (a, t) in per.items(): print(f'{k:7s} {a}/{t}')
        print('errors', errs[:3])
        await b.close()
asyncio.run(main())
