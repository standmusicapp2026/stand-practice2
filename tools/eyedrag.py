# The eyedropper by touch: the finger put down, moved over the page (the lens follows), lifted on a
# colour — that colour is used, for a text box's words.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); setTimeout(() => document.querySelector('.tour-skip')?.click(), 300); }"); await pg.wait_for_timeout(700)
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#nbKind [data-v=design]').click()"); await pg.wait_for_timeout(3000)
        await pg.wait_for_function("document.querySelectorAll('#lgGrid .lg-card').length > 5", timeout=30000)
        await pg.evaluate("document.querySelectorAll('#lgGrid .lg-card')[3].click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#lgUse').click()"); await pg.wait_for_timeout(3500)
        await pg.evaluate("document.querySelector('#nbTextBtn').click()"); await pg.wait_for_timeout(500)
        await pg.keyboard.type('Hi'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#tbColDot').closest('button').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#textPop .tp-col.eye').click()"); await pg.wait_for_timeout(300)
        cdp = await ctx.new_cdp_session(pg)
        T = lambda typ, x, y: cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': ([{'x': x, 'y': y, 'id': 1}] if typ != 'touchEnd' else [])})
        await T('touchStart', 300, 600)
        for i in range(10): await T('touchMove', 300 + i * 30, 600 - i * 10); await pg.wait_for_timeout(30)
        lens = await pg.evaluate("(() => { const l = document.querySelector('.eye-lens'); return l && !l.hidden ? l.style.left + ' ' + l.style.background : 'none' })()")
        print('lens while moving:', lens)
        await T('touchEnd', 0, 0); await pg.wait_for_timeout(400)
        col = await pg.evaluate("document.querySelector('#tbColDot').style.background")
        gone = await pg.evaluate("!document.querySelector('.eye-ov')")
        ok = lens != 'none' and '570px' in lens and gone and col and 'rgb(16, 24, 29)' not in col
        print('lens follows the finger' if lens != 'none' else 'FAIL no lens', '| colour now', col, '| overlay gone', gone)
        print('no page errors' if not errs else errs[:2])
        print('FAILS', 0 if ok and not errs else 1); await b.close()
asyncio.run(main())
