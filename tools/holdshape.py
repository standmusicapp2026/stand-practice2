# Writing: a small stroke held still (an "o", the end of a letter) stays as written; a long line held
# still still becomes straight.
import asyncio, os, math
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); setTimeout(() => document.querySelector('.tour-skip')?.click(), 300); }"); await pg.wait_for_timeout(700)
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('#nbPapers [data-v=plain]')?.click(); document.querySelector('#nbCreate').click()"); await pg.wait_for_timeout(3000)
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ') + m); ok = ok and c
        items = lambda: pg.evaluate("window.__ed.items().filter(x => x.t === 'pen').map(x => ({ n: x.p.length, sh: x.sh || 0 }))")
        # a small "o" (24 px), held still at its end
        cx, cy, r = 400, 400, 12
        await pg.mouse.move(cx + r, cy); await pg.mouse.down()
        for i in range(1, 41): a = i / 40 * 2 * math.pi * 1.05; await pg.mouse.move(cx + r * math.cos(a), cy + r * math.sin(a))
        await pg.wait_for_timeout(1100); await pg.mouse.up(); await pg.wait_for_timeout(300)
        it = await items(); print(it)
        chk(len(it) == 1 and it[0]['sh'] == 0 and it[0]['n'] > 20, 'a small "o" held still stays as written')
        # a long wobbly line held still: straight
        await pg.mouse.move(300, 550); await pg.mouse.down()
        for i in range(1, 41): await pg.mouse.move(300 + i * 8, 550 + 3 * math.sin(i))
        await pg.wait_for_timeout(1100); await pg.mouse.up(); await pg.wait_for_timeout(300)
        it = await items(); print(it)
        chk(len(it) == 2 and it[1]['n'] == 14, 'a long line held still becomes straight')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
