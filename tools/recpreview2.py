# Record: the camera's picture shows before recording; Wide / Upright chosen; the video has that shape
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone']); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(4000)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); document.querySelector('#recBtn').click(); await sleep(2500);")
        a = await J("const v = document.querySelector('#recPreviewVideo'); return { shown: !document.querySelector('#recPreview').hidden, w: v.videoWidth, h: v.videoHeight }")
        await J("[...document.querySelectorAll('#vidShape button')].find(b => b.dataset.s === 'portrait').click(); await sleep(2500);")
        b2 = await J("const v = document.querySelector('#recPreviewVideo'); return { wide: document.querySelector('#recPreview').classList.contains('wide'), w: v.videoWidth, h: v.videoHeight }")
        await pg.screenshot(path='/home/claude/shots/recpreview2.png')
        await J("document.querySelector('#countIn').checked = false; document.querySelector('#recVideo').click(); await sleep(3500); document.querySelector('#recBtn').click(); await sleep(4000);")
        t = await J("const { db } = await import('/js/db.js'); const ts = await db.all('takes'); const k = ts.find(x => x.kind === 'video'); if (!k) return null; const f = await db.get('files', 'video:' + k.id); const u = URL.createObjectURL(f.data); const v = document.createElement('video'); v.src = u; v.muted = true; await new Promise(r => { v.onloadedmetadata = r; setTimeout(r, 3000); }); return [v.videoWidth, v.videoHeight, k.mirror, f.data.size]")
        print('preview', a, 'wide', b2, 'take', t)
        ok = a['shown'] and a['w'] > 0 and not b2['wide'] and b2['h'] > b2['w'] and t and t[1] > t[0]
        print('PASS' if ok else 'FAIL'); print(errs[:3]); await b.close()
asyncio.run(main())
