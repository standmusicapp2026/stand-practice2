# The hand lands first and moves a zoomed page; the Pencil then comes down: the page goes back where it was.
# And a highlighter line rubbed out quickly across: a clear gap, not a line left whole.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, device_scale_factor=2)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;' + os.environ.get('G', ''))
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf'])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=60000)
        await pg.evaluate("async () => { document.querySelector('#grid .card:not(.folder)').click(); await new Promise(r => setTimeout(r, 2500)); }")
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const st = document.querySelector('#stage'); const ev = (type, o) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: o.id, pointerType: o.t, clientX: o.x, clientY: o.y, width: o.w || 1, height: o.w || 1, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); " + js + " }")
        tf = "return getComputedStyle(document.querySelector('#stage .spread')).transform"
        # open markings with the pen
        await J("ev('pointerdown', { id: 3, t: 'pen', x: 600, y: 400 }); ev('pointerup', { id: 3, t: 'pen', x: 600, y: 400 }); await sleep(800);")
        # zoom in with two fingers
        await J("await sleep(700); ev('pointerdown', { id: 11, t: 'touch', x: 500, y: 400, w: 30 }); ev('pointerdown', { id: 12, t: 'touch', x: 600, y: 400, w: 30 }); for (let i = 1; i <= 15; i++) { ev('pointermove', { id: 11, t: 'touch', x: 500 - i * 8, y: 400, w: 30 }); ev('pointermove', { id: 12, t: 'touch', x: 600 + i * 8, y: 400, w: 30 }); await sleep(16); } ev('pointerup', { id: 11, t: 'touch', x: 380, y: 400, w: 30 }); ev('pointerup', { id: 12, t: 'touch', x: 720, y: 400, w: 30 }); await sleep(1500);")
        t0 = await J(tf)
        # the hand lands and drags, then the pen comes down
        await J("await sleep(1200); ev('pointerdown', { id: 21, t: 'touch', x: 700, y: 600, w: 40 }); for (let i = 1; i <= 10; i++) { ev('pointermove', { id: 21, t: 'touch', x: 700 - i * 6, y: 600 - i * 4, w: 40 }); await sleep(16); }")
        t1 = await J("await sleep(50); " + tf)
        await J("ev('pointerdown', { id: 4, t: 'pen', x: 500, y: 380 }); for (let i = 0; i <= 10; i++) { ev('pointermove', { id: 4, t: 'pen', x: 500 + i * 5, y: 380 }); await sleep(10); } ev('pointerup', { id: 4, t: 'pen', x: 550, y: 380 }); ev('pointerup', { id: 21, t: 'touch', x: 640, y: 560, w: 40 }); await sleep(600);")
        t2 = await J(tf)
        print('zoomed', t0); print('hand moved', t1); print('after pen', t2)
        print('STOPPED' if t2 == t1 else 'MOVED ON')
        print(errs[:3]); await b.close()
asyncio.run(main())
