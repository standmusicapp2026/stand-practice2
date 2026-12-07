# Pictures of a set and a practice session with several pieces (the bottom of the screen).
import asyncio, os, sys
from playwright.async_api import async_playwright
SIZE = os.environ.get('SIZE', 'ipadP'); TAG = sys.argv[1] if len(sys.argv) > 1 else 'now'
SIZES = {'ipadP': (820, 1180), 'ipadL': (1180, 820), 'iphone': (390, 844), 'iphoneL': (844, 390)}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); w, h = SIZES[SIZE]
        pg = await (await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8836') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf', '/home/claude/fixtures/scan10.pdf']); await pg.wait_for_timeout(9000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((s) => [s.id, s.title]);")
        print('scores', ids)
        items = [{'sid': i, 'a': 1, 'b': 2, 'name': t} for i, t in ids]
        await J("window.__run.startRun('set', 'Concert', a); await sleep(3500);", items)
        await pg.screenshot(path=f'/home/claude/shots/run_{TAG}_{SIZE}_set.png')
        await J("window.__run.runGo(1); await sleep(3500);")
        await pg.screenshot(path=f'/home/claude/shots/run_{TAG}_{SIZE}_set2.png')
        await J("window.__run.endRun(); await sleep(800);")
        items = [{'sid': i, 'a': 1, 'b': 1, 'name': 'Passage ' + str(k + 1), 'prio': 'high'} for k, (i, t) in enumerate(ids)]
        await J("window.__run.startRun('study', 'Practice session', a); await sleep(3500);", items)
        await pg.screenshot(path=f'/home/claude/shots/run_{TAG}_{SIZE}_study.png')
        print('errors', errs[:4]); await b.close()
asyncio.run(main())
