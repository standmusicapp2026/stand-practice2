# Notebook, pages one under the other, scrolled by the browser itself: a real touch swipe (CDP)
# moves the column and runs on; the page number follows; pages near are drawn; Go to page,
# zoom, the Pencil writing, and a finger with finger-writing on still work.
import asyncio, os, sys
from playwright.async_api import async_playwright
OUT = os.environ.get('SHOT', '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1024,'height':1366}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8840') + '/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { const w=document.querySelector('#welcome'); if (w && !w.hidden) document.querySelector('#welGo')?.click(); setTimeout(()=>document.querySelector('.tour-skip')?.click(),300); }"); await pg.wait_for_timeout(700)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("""document.querySelector('#newNotebookBtn').click(); await sleep(1500);
          document.querySelector('#nbHasCover').checked=false; document.querySelector('#nbHasCover').dispatchEvent(new Event('change'));
          document.querySelector('#nbPapers button[data-v="plain"]').click(); await sleep(300);
          document.querySelector('#nbCreate').click(); await sleep(2500);
          for (let i = 0; i < 9; i++) { await window.__nbAddPage?.(); } await sleep(1200);""")
        st = lambda: J("const s = document.querySelector('.nsc'); return { nsc: !!s, top: s && Math.round(s.scrollTop), h: s && s.scrollHeight, zy: Math.round(window.__scroll.SC.spread ? (new DOMMatrix(getComputedStyle(window.__scroll.SC.spread).transform)).m42 : 0), label: document.querySelector('#pageLabel').textContent, drawn: window.__entries().length }")
        s0 = await st(); print('start', s0)
        ok = True
        if not s0['nsc']: print('FAIL no native scroller'); ok = False
        cdp = await ctx.new_cdp_session(pg)
        async def drag(dy, steps=20, dt=16, y0=1000):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 500, 'y': y0}]})
            for i in range(1, steps + 1):
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 500, 'y': y0 + dy * i / steps}]})
                await pg.wait_for_timeout(dt)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await drag(-700); await drag(-700)
        await pg.wait_for_timeout(1500)
        s1 = await st(); print('after swipe', s1)
        if not (s1['top'] > s0['top'] + 800): print('FAIL swipe did not scroll'); ok = False
        w = await J("return window.__scroll.where().page + 1")
        if not s1['label'].startswith(str(w) + ' '): print('FAIL page number', s1['label'], w); ok = False
        # a flick: fast, short — it runs on past the finger
        t0 = s1['top']
        await drag(-300, steps=5, dt=8)
        await pg.wait_for_timeout(1500)
        s2 = await st(); print('after flick', s2, 'moved', s2['top'] - t0)
        # Go to page 2
        await J("window.__scroll.to ? window.__scroll.to(1) : 0; await sleep(800);")
        s3 = await st(); print('go to page 2', s3)
        if not s3['label'].startswith('2 '): print('FAIL go to page'); ok = False
        # every page near the screen drawn, pages coming have their picture
        vis = await J("const sr = document.querySelector('#stage').getBoundingClientRect(); return [...document.querySelectorAll('.scroll-col .pg')].filter(p => { const r = p.getBoundingClientRect(); return r.bottom > sr.top && r.top < sr.bottom; }).map(p => !!p.querySelector('canvas.art, img, canvas'));")
        print('visible pages drawn', vis)
        if not all(vis): print('FAIL a visible page not drawn'); ok = False
        # the Pencil writes and the page stays
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        before = await st()
        INKN = """let n = 0; for (const c of document.querySelectorAll('.pg canvas.ink')) { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; } catch {} } return n;"""
        n0 = await J("let n = 0; for (const c of document.querySelectorAll('.pg canvas.ink')) { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; } catch {} } return n;")
        await J("const st = document.querySelector('#stage'); const ev = (type, x, y) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 31, pointerType: 'pen', clientX: x, clientY: y, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); ev('pointerdown', 400, 600); for (let i = 1; i <= 10; i++) { ev('pointermove', 400 + i * 20, 600 + i * 10); await sleep(16); } ev('pointerup', 600, 700); await sleep(500);")
        n1 = await J("let n = 0; for (const c of document.querySelectorAll('.pg canvas.ink')) { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; } catch {} } return n;"); after = await st()
        print('pen strokes', n0, n1, 'top', before['top'], after['top'])
        if n0 >= 0 and n1 <= n0: print('FAIL pencil did not write'); ok = False
        if after['top'] != before['top']: print('FAIL pencil moved the column'); ok = False
        # finger writing on: a finger draws and the column stays
        await J("document.querySelector('#fingerBtn').click(); await sleep(300);")
        b2 = await st(); m0 = await J(INKN)
        await drag(-300, steps=12, dt=16, y0=700)
        await pg.wait_for_timeout(500)
        a2 = await st(); m1 = await J(INKN)
        print('finger writing', m0, m1, 'top', b2['top'], a2['top'])
        if m1 <= m0: print('FAIL finger did not write'); ok = False
        if a2['top'] != b2['top']: print('FAIL finger writing moved the column'); ok = False
        await J("document.querySelector('#fingerBtn').click(); await sleep(200); document.querySelector('#inkBtn').click(); await sleep(300);")
        # two fingers zoom
        await J("const st = document.querySelector('#stage'); const ev = (type, id, x, y) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, width: 30, height: 30, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); ev('pointerdown', 41, 450, 600); ev('pointerdown', 42, 550, 600); for (let i = 1; i <= 12; i++) { ev('pointermove', 41, 450 - i * 12, 600); ev('pointermove', 42, 550 + i * 12, 600); await sleep(20); } ev('pointerup', 41, 306, 600); ev('pointerup', 42, 694, 600); await sleep(600);")
        z = await J("return document.querySelector('.zoom-pill').textContent")
        print('zoom', z, await st())
        await pg.screenshot(path=OUT + '/nscroll.png')
        print('errors', errs[:3])
        if errs: ok = False
        print('PASS' if ok else 'FAIL overall')
        await b.close()
asyncio.run(main())
