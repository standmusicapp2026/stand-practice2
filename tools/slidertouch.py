# Sliders answer a finger anywhere on their line and follow it, also inside a scrolling panel.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1180,'height':820}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:'+os.environ.get('PORT','8765')+'/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("""() => { const box=document.createElement('div'); box.id='tbox'; box.style.cssText='position:fixed;left:100px;top:100px;width:400px;height:200px;overflow:auto;z-index:99999;background:#fff';
          box.innerHTML='<div style="height:600px;padding-top:50px"><input id=r1 type=range min=0 max=100 value=50 style="width:300px"></div>'; document.body.append(box);
          window.__ev={input:0,change:0}; const r=document.getElementById('r1'); r.addEventListener('input',()=>__ev.input++); r.addEventListener('change',()=>__ev.change++); }""")
        cdp = await ctx.new_cdp_session(pg)
        bb = await pg.evaluate("(()=>{const b=document.getElementById('r1').getBoundingClientRect(); return [b.left,b.top,b.width,b.height]})()")
        y = bb[1]+bb[3]/2
        async def touch(t, x, yy): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': ([{'x': x, 'y': yy}] if t != 'touchEnd' else [])})
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ')+m); ok = ok and c
        # tap near the left end, not on the knob
        await touch('touchStart', bb[0]+20, y); await touch('touchEnd', 0, 0); await pg.wait_for_timeout(100)
        v = int(await pg.evaluate("document.getElementById('r1').value")); chk(v < 10, f'a tap near the start sets it there ({v})')
        # drag right with some up/down wobble: the panel must not scroll, the value follows
        await touch('touchStart', bb[0]+30, y)
        for k in range(1, 15): await touch('touchMove', bb[0]+30+k*18, y + (8 if k % 2 else -8)); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(100)
        v = int(await pg.evaluate("document.getElementById('r1').value")); st = await pg.evaluate("document.getElementById('tbox').scrollTop")
        chk(v > 75, f'a drag right follows the finger ({v})'); chk(st == 0, f'the panel did not scroll ({st})')
        ev = await pg.evaluate("window.__ev"); chk(ev['input'] >= 3 and ev['change'] >= 1, f'input and change events {ev}')
        # a drag that starts outside the slider still scrolls the panel
        await touch('touchStart', 300, 250)
        for k in range(1, 8): await touch('touchMove', 300, 250-k*15); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(300)
        st = await pg.evaluate("document.getElementById('tbox').scrollTop"); chk(st > 20, f'the panel still scrolls from elsewhere ({st})')
        chk(not errs, f'no page errors {errs}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
