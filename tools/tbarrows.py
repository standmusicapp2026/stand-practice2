# The text bar's own undo and redo: while typing, back through the words and on again; with nothing
# left in the words, the page's undo (the new box goes).
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); setTimeout(() => document.querySelector('.tour-skip')?.click(), 300); }"); await pg.wait_for_timeout(700)
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#nbCreate').click()"); await pg.wait_for_timeout(3000)
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ') + m); ok = ok and c
        await pg.evaluate("document.querySelector('#nbTextBtn').click()"); await pg.wait_for_timeout(400)
        chk(await pg.evaluate("!document.querySelector('#tbUndo').hidden && !!document.querySelector('#tbUndo').offsetParent"), 'undo and redo on the text bar')
        await pg.keyboard.type('Hello '); await pg.wait_for_timeout(1000); await pg.keyboard.type('world')
        ta = lambda: pg.evaluate("document.querySelector('textarea.tb-edit')?.value")
        v0 = await ta()
        await pg.evaluate("document.querySelector('#tbUndo').click()"); await pg.wait_for_timeout(150)
        v1 = await ta()
        chk(v0 == 'Hello world' and v1 == 'Hello ', f'undo while typing: back a word ({v0!r} -> {v1!r})')
        await pg.evaluate("document.querySelector('#tbRedo').click()"); await pg.wait_for_timeout(150)
        chk(await ta() == 'Hello world', 'redo: on again')
        chk(await pg.evaluate("document.activeElement === document.querySelector('textarea.tb-edit')"), 'still typing (the keyboard stays)')
        for _ in range(4): await pg.evaluate("document.querySelector('#tbUndo').click()"); await pg.wait_for_timeout(150)
        n = await pg.evaluate("window.__ed.items().filter(x => x.t === 'tb').length")
        chk(n == 0, f'undo on past the words: the box goes ({n})')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
