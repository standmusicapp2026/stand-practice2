# (lay4shots) The studio designs (ed4-*) drawn with a landscape photo in every photo place, each page, and a contact sheet.
import asyncio, os, base64
from playwright.async_api import async_playwright
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 1200, 'height': 900})).new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8836') + '/index.html'); await pg.wait_for_timeout(2500)
        url = 'data:image/jpeg;base64,' + base64.b64encode(open(SP + 'lay4/land.jpg', 'rb').read()).decode()
        res = await pg.evaluate("""async (url) => {
          const out = [];
          for (const L of globalThis.__layouts.filter((x) => x.k.startsWith('ed5-'))) {
            const n = 1 + (L.more ? L.more().length : 0);
            for (let i = 0; i < n; i++) {
              const r = L.shape === 'story' ? 1.778 : L.shape === 'post' ? 1.25 : 1.414;
              const W = L.land ? 848 : 600, H = L.land ? 600 : Math.round(600 * r);
              const c = document.createElement('canvas'); c.width = W; c.height = H;
              let err = ''; try { await globalThis.__layDrawFilled(c, L.k, url, 'design', 'design', i); } catch (e) { err = e.message; }
              out.push([L.k + '_' + i, L.label, c.toDataURL('image/png'), err]);
            }
          }
          return out;
        }""", url)
        for k, label, data, err in res:
            open(SP + f'lay4/{k}.png', 'wb').write(base64.b64decode(data.split(',')[1]))
            print(k, '|', label, '|', err or 'ok')
        print('errors', errs[:3])
        await b.close()
asyncio.run(main())
