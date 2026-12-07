# (whitepage) A page whose drawing fails (as on an iPad short of room for pictures, turning quickly
# through a long scan) does not stay white: it is drawn again until the music is on it.
import asyncio, os, sys, json
from playwright.async_api import async_playwright
FIX = os.environ.get('FIX', '/home/claude/fixtures_big/scan50.pdf')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1032, 'height': 1376}, device_scale_factor=2)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click(); await sleep(300); [...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        await pg.set_input_files('#importInput', [FIX]); await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=300000); await pg.wait_for_timeout(1500)
        await J("document.querySelector('#grid .card:not(.folder)').click()")
        await pg.wait_for_function("document.querySelector('#stage .pg canvas.art') && document.querySelector('#stage .pg canvas.art').width > 0", timeout=120000); await pg.wait_for_timeout(2000)
        res = []
        for target, fails in [(30, 1), (12, 3), (40, 2)]:
            await J(f"globalThis.__failRender = {fails}; window.__ed.go({target});")
            await pg.wait_for_timeout(5000)
            r = await J("""const c = document.querySelector('#stage .pg canvas.art'); if (!c || !c.width) return ['none'];
              const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let k = 0; k < d.length; k += 4 * 31) if (d[k] < 140) dark++;
              return [document.querySelector('#pageLabel').textContent, c.width, dark, !!c.paper];""")
            res.append(r); print(target, fails, r, flush=True)
        ok = all(r[0] != 'none' and r[2] > 30 for r in res)
        print('PASS' if ok and not errs else 'FAIL', 'a page whose drawing failed is drawn again (never left white)', errs[:2])
        await b.close()
asyncio.run(main())
