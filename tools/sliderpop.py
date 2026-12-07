# Sliders inside the notebook's panels, moved by a real finger: the panel stays open, the box stays
# selected (and, while typing, keeps the keyboard), and the value follows the finger smoothly.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        cdp = await pg.context.new_cdp_session(pg)
        async def touch(ty, x=0, y=0): await cdp.send('Input.dispatchTouchEvent', {'type': ty, 'touchPoints': ([{'x': x, 'y': y}] if ty != 'touchEnd' else [])})
        async def drag(sel, f0, f1, n=20):
            bb = await J("const r = document.querySelector(a); if (!r) return null; r.scrollIntoView({block:'center'}); const b = r.getBoundingClientRect(); return [b.left, b.top, b.width, b.height];", sel)
            if not bb: return None
            y = bb[1] + bb[3] / 2; x0 = bb[0] + bb[2] * f0; x1 = bb[0] + bb[2] * f1
            await J("window.__vals = []; if (!window.__vh) { window.__vh = 1; document.addEventListener('input', (e) => { if (e.target.type === 'range') window.__vals.push(+e.target.value); }); }", sel)
            await touch('touchStart', x0, y)
            for k in range(1, n + 1): await touch('touchMove', x0 + (x1 - x0) * k / n, y + (6 if k % 2 else -6)); await pg.wait_for_timeout(16)
            await touch('touchEnd'); await pg.wait_for_timeout(300)
            return await J("return window.__vals")
        await J("window.__tb.add('heading', 'Spring Recital'); await sleep(400); window.__tb.finish(); await sleep(400);")
        i = await J("return window.__ed.items().findIndex((x) => x.t === 'tb')")
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('#tbFx').click(); await sleep(400); [...document.querySelectorAll('#tpBody .ds-kinds button')].find((b) => b.textContent === 'Drop').click(); await sleep(300);", i)
        await J("[...document.querySelectorAll('#tpBody .ds-box input[type=range]')][0].id = 'dsDist';")
        vals = await drag('#dsDist', 0.1, 0.9)
        t.ok(vals and len(vals) >= 10, f'the shadow distance follows the finger ({len(vals or [])} steps)')
        t.ok(vals and all(vals[k] <= vals[k + 1] for k in range(len(vals) - 1)), 'smoothly, always the same way')
        t.ok(not await J("return document.querySelector('#textPop').hidden"), 'the panel stays open')
        t.ok((await J("return window.__ed.sel()") or {}).get('idx') == [i], 'the box stays selected')
        d = (await J("return window.__ed.items()"))[i]['ds']['d']
        t.ok(d > 0.3, f'the shadow is moved ({d:.2f})')
        # while typing: the size slider of the Styles tab
        await J("document.querySelector('#textPop').hidden = true; window.__tb.clear(); await sleep(200); window.__tb.add('body', 'Notes'); await sleep(500);")
        await J("document.querySelector('#tbSpacing')?.click(); await sleep(400); const r = [...document.querySelectorAll('#tpBody .ctl')].find((c) => c.textContent.includes('Size'))?.querySelector('input'); if (r) r.id = 'tbSize';")
        if await J("return !!document.querySelector('#tbSize') && !document.querySelector('#textPop').hidden"):
            vals = await drag('#tbSize', 0.2, 0.6)
            t.ok(vals and len(vals) >= 10, f'the size follows the finger while typing ({len(vals or [])} steps)')
            t.ok(not await J("return document.querySelector('#textPop').hidden"), 'the panel stays open while typing')
            t.ok(await J("return document.activeElement && document.activeElement.tagName === 'TEXTAREA'"), 'still typing in the box')
        else: t.ok(True, '(no size slider while typing on this screen)')
        t.ok(not t.errs, f'no page errors {t.errs[:2]}')
        t.done(); await b.close()
asyncio.run(main())
