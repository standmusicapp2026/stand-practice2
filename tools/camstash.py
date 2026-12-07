# Recording a video: the picture is pushed off the side, a tab with an arrow stays, the recording goes on; a tap brings it back
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, permissions=['camera', 'microphone'], has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(4000)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); document.querySelector('#recBtn').click(); await sleep(1500); document.querySelector('#countIn').checked = false; document.querySelector('#recVideo').click(); await sleep(3000);")
        box = await pg.locator('#cam').bounding_box()
        print('cam', box)
        x0, y0 = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        await pg.mouse.move(x0, y0); await pg.mouse.down()
        for k in range(1, 16): await pg.mouse.move(x0 - k * 25, y0); await pg.wait_for_timeout(16)
        await pg.mouse.up(); await pg.wait_for_timeout(600)
        a = await J("const c = document.querySelector('#cam'), t = document.querySelector('.cam-tab'); const r = c.getBoundingClientRect(); return { stashed: c.classList.contains('stashed'), right: r.right, tab: !t.hidden, side: t.dataset.side, recDot: t.classList.contains('rec'), rec: !document.querySelector('#recPill').hidden };")
        await pg.screenshot(path='/home/claude/shots/camstash.png')
        await J("document.querySelector('.cam-tab').click(); await sleep(500);")
        c = await J("const c = document.querySelector('#cam'); const r = c.getBoundingClientRect(); return { stashed: c.classList.contains('stashed'), left: r.left, tab: !document.querySelector('.cam-tab').hidden };")
        await J("document.querySelector('#recBtn').click(); await sleep(3000);")
        d = await J("return { tab: !document.querySelector('.cam-tab').hidden, cam: !document.querySelector('#cam').hidden };")
        print(a, c, d)
        ok = a['stashed'] and a['right'] <= 0 and a['tab'] and a['side'] == 'left' and a['rec'] and a['recDot'] and not c['stashed'] and c['left'] >= 0 and not c['tab'] and not d['tab']
        print('PASS' if ok else 'FAIL', errs[:3]); await b.close()
asyncio.run(main())
