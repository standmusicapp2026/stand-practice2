import asyncio, os, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 1180, 'height': 820})).new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#welGo')?.click()"); await pg.wait_for_timeout(400)
        await pg.set_input_files('#scanInput', ['/home/claude/fixtures_big/photoS-01.jpg']); await pg.wait_for_timeout(5000)
        t0 = time.time(); await pg.evaluate("document.querySelector('#revSave').click()")
        await pg.wait_for_function("document.querySelector('#review') ? document.querySelector('#review').hidden : true", timeout=120000)
        dt = time.time() - t0; await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async () => { const { db } = await import('/js/db.js'); const fs = await db.all('files'); const out = []; for (const f of fs) { const o = { id: f.id, keys: Object.keys(f) }; for (const k of Object.keys(f)) { const v = f[k]; if (v instanceof Blob) { o[k] = [v.type, v.size]; if (v.type.startsWith('image')) { const bm = await createImageBitmap(v); o.dim = [bm.width, bm.height]; } } else if (Array.isArray(v) && v[0] instanceof Blob) { const bm = await createImageBitmap(v[0]); o[k] = ['arr', v.length, v[0].type, v[0].size, bm.width, bm.height]; } } out.push(o); } return out; }""")
        print('saved page', r, f'{dt:.1f}s', errs[:2]); await b.close()
asyncio.run(main())
