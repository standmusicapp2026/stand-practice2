# Pinch to zoom and keep the fingers on the glass, still: the page is made sharp before they lift
import asyncio, os, json
from playwright.async_api import async_playwright
async def run(glob):
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, device_scale_factor=2)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;' + glob)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf'])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=60000)
        await pg.evaluate("async () => { document.querySelector('#grid .card:not(.folder)').click(); await new Promise(r => setTimeout(r, 2500)); }")
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const st = document.querySelector('#stage'); const ev = (type, o) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: o.id, pointerType: o.t, clientX: o.x, clientY: o.y, width: o.w || 1, height: o.w || 1, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); " + js + " }")
        sharp = "return { tiles: document.querySelectorAll('#stage .art-tile').length, over: !document.querySelector('#inkOver, canvas.ink-over')?.hidden, artW: Math.max(...[...document.querySelectorAll('#stage canvas.art:not(.art-tile)')].map(c => c.width)), cssW: Math.round(document.querySelector('#stage canvas.art').getBoundingClientRect().width * 2) }"
        await J("ev('pointerdown', { id: 11, t: 'touch', x: 500, y: 400, w: 30 }); ev('pointerdown', { id: 12, t: 'touch', x: 600, y: 400, w: 30 }); for (let i = 1; i <= 20; i++) { ev('pointermove', { id: 11, t: 'touch', x: 500 - i * 10, y: 400, w: 30 }); ev('pointermove', { id: 12, t: 'touch', x: 600 + i * 10, y: 400, w: 30 }); await sleep(16); }")
        r0 = await J("await sleep(100); " + sharp)
        r1 = await J("await sleep(2500); " + sharp)
        # drag while still holding, then hold
        await J("for (let i = 1; i <= 15; i++) { ev('pointermove', { id: 11, t: 'touch', x: 300 - i * 10, y: 400 - i*6, w: 30 }); ev('pointermove', { id: 12, t: 'touch', x: 800 - i * 10, y: 400 - i*6, w: 30 }); await sleep(16); }")
        r2 = await J("await sleep(2500); " + sharp)
        await J("ev('pointerup', { id: 11, t: 'touch', x: 150, y: 310, w: 30 }); ev('pointerup', { id: 12, t: 'touch', x: 650, y: 310, w: 30 });")
        r3 = await J("await sleep(2500); " + sharp)
        print(glob, 'moving', r0, 'held', r1, 'held after drag', r2, 'lifted', r3, errs[:3]); await b.close()
async def main():
    for g in ['globalThis.__heldSharp=0;', '']: await run(g)
asyncio.run(main())
