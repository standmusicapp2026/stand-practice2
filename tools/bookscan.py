# A page of an open book photographed (made-up photos): the other page's edge over the spine is cut
# away and the curled staff lines laid level; a flat page photo is left as it was.
import asyncio, base64, os
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8836')
JS = r'''async (src) => {
  const S = await import('/js/scan.js');
  const img = new Image(); img.src = src; await img.decode();
  const c0 = document.createElement('canvas'); c0.width = img.width; c0.height = img.height; c0.getContext('2d').drawImage(img, 0, 0);
  const sm = document.createElement('canvas'); const k = 900 / Math.max(c0.width, c0.height); sm.width = Math.round(c0.width * k); sm.height = Math.round(c0.height * k); sm.getContext('2d').drawImage(c0, 0, 0, sm.width, sm.height);
  const q = S.detectPage(sm); let c = q ? S.warpPage(c0, q, 1600) : c0;
  const w0 = c.width; c = S.cutAtSpine(c); const cut = c.width < w0 * 0.97;
  const sk = S.estimateSkew(c); if (sk) c = S.rotateSmall(c, sk); const c1 = c; c = S.unbendStaves(c); return { cut, curl: c !== c1, ratio: c.width / w0 };
}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(800)
        fails = 0
        for f, want in (('bookL1.jpg', True), ('bookR2.jpg', True), ('photo.jpg', False)):
            r = await pg.evaluate(JS, 'data:image/jpeg;base64,' + base64.b64encode(open('/home/claude/fixtures/' + f, 'rb').read()).decode())
            ok = r['cut'] == want and (r['curl'] or not want)
            fails += not ok; print('PASS' if ok else 'FAIL', f, r)
        print('errors', errs); print('FAIL' if fails or errs else 'PASS')
        await b.close()
asyncio.run(main())
