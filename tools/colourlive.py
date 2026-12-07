# Any colour (the iPad's colour picker) used by dragging: the colour changes as the finger moves, the
# colour well stays where it is and keeps the picker (focused) — nothing drawn again under it — and
# the panel is drawn again only when the picker closes. Text colour, its shadow colour, the ink's own
# colour, tape colour.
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
        DRAG = """async (sel) => { const sleep = (ms) => new Promise(r => setTimeout(r, ms)); const inp = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!inp) return 'none';
          inp.focus(); const out = []; for (const c of ['#ff0000', '#ee2200', '#cc4400', '#aa6600', '#228844']) { inp.value = c; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); await sleep(60); out.push(inp.isConnected && document.activeElement === inp); }
          return out.every(Boolean) ? 'kept' : 'lost ' + JSON.stringify(out); }"""
        # a text box being typed in: its colour
        await pg.evaluate("document.querySelector('#nbTextBtn').click()"); await pg.wait_for_timeout(500)
        await pg.keyboard.type('Hello'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#tbColour, #tbColBtn, #tbColDot')?.closest('button')?.click()"); await pg.wait_for_timeout(400)
        r = await pg.evaluate("(" + DRAG + ")('#textPop .tp-pick')")
        c = await pg.evaluate("(() => { const t = document.querySelector('textarea.tb-edit'); return window.__ed && window.__ed.items ? null : null })()")
        chk(r == 'kept', f'text colour: the picker kept while the colour changes ({r})')
        live = await pg.evaluate("document.querySelector('#tbColDot').style.background")
        chk('34, 136, 68' in live, f'and the colour used as it changes ({live})')
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(200)
        # its shadow colour
        await pg.evaluate("[...document.querySelectorAll('#textPop .tp-tabs button, #textPop [data-tab]')].find(b => /effect/i.test(b.textContent))?.click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('#textPop .ds-kinds button')].find(b => b.dataset.v === 'soft')?.click()"); await pg.wait_for_timeout(300)
        has = await pg.evaluate("!!document.querySelector('#textPop .ds-box .tp-pick')")
        if has:
            r = await pg.evaluate("(" + DRAG + ")('#textPop .ds-box .tp-pick')")
            chk(r == 'kept', f'shadow colour: the picker kept ({r})')
        else: print('(no shadow colour well shown)')
        await pg.evaluate("document.activeElement.blur(); document.querySelector('#tbDone, .tb-done')?.click()"); await pg.wait_for_timeout(300)
        # the ink's own colour
        await pg.evaluate("document.querySelector('.ink-tool[data-tool=\"pen\"]')?.click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#inkColorBtn')?.click() || document.querySelector('.slot')?.click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("{ const p = document.querySelector('#inkPop'); if (p.hidden) document.querySelector('.slot.on, .slot').click(); }"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("(" + DRAG + ")('#inkCustom')")
        chk(r == 'kept', f'ink colour: the picker kept ({r})')
        chk(await pg.evaluate("!document.querySelector('#inkPop').hidden"), 'the colour panel still open')
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(200)
        # tape
        await pg.evaluate("document.querySelector('.ink-tool[data-tool=\"tape\"]')?.click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("{ const p = document.querySelector('#tapePop'); if (p.hidden) document.querySelector('.ink-tool[data-tool=\"tape\"]').click(); }"); await pg.wait_for_timeout(300)
        if await pg.evaluate("!!document.querySelector('#tapePop .tp-pick')"):
            r = await pg.evaluate("(" + DRAG + ")('#tapePop .tp-pick')")
            chk(r == 'kept', f'tape colour: the picker kept ({r})')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
