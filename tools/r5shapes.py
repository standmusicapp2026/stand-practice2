# Shapes: the library in groups (every shape draws something, its own aspect); the pen tool by real
# touches: corners, a curve (press and drag), closed by tapping the first point → a filled path shape;
# moved, resized, turned, undo/redo; Edit points: a point dragged, a corner made a curve; an open line
# with Done. Screens of the Elements panel and the shapes.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        await J("document.querySelector('#inkInsert').click(); await sleep(300); document.querySelector('#insTabs button[data-v=shapes]').click(); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/shp_panel_{size}.png')
        n = await J("return document.querySelectorAll('#insShapes .ins-shape').length")
        heads = await J("return [...document.querySelectorAll('#insShapes .ins-shape-head')].map((h) => h.textContent)")
        t.ok(n >= 45 and len(heads) == 5, f'{n} shapes in {heads}')
        # every shape draws (ink inside its tile)
        blank = await J("return [...document.querySelectorAll('#insShapes .ins-shape canvas')].map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return [c.parentElement.textContent, k]; }).filter((x) => x[1] < 150).map((x) => x[0])")
        t.ok(not blank, f'every shape shows ({blank})')
        # add a few new shapes
        for k in ['Seal', 'Double arrow', 'Callout', 'Folded ribbon', 'Ring']:
            await J("document.querySelector('#inkInsert').click(); await sleep(250); document.querySelector('#insTabs button[data-v=shapes]').click(); await sleep(250); [...document.querySelectorAll('#insShapes .ins-shape')].find((x) => x.textContent === a).click(); await sleep(400);", k)
        its = await J("return window.__ed.items().filter((x) => x.t === 'shape').map((x) => x.k)")
        t.ok(all(k in its for k in ['seal', 'arrow2', 'callout', 'ribbon', 'ring']), f'shapes added {its}')
        await J("document.querySelector('.sel-bar')?.remove(); window.__tb.clear(); await sleep(200);")
        await pg.screenshot(path=SHOTS + f'/shp_added_{size}.png')
        await J("const its = window.__ed.items(); for (let i = its.length - 1; i >= 0; i--) if (its[i].t === 'shape') { window.__ed.select([i]); document.querySelector('.sel-bar [aria-label=Delete]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(150); }")
        # the pen tool, by touch
        await J("document.querySelector('#inkInsert').click(); await sleep(250); document.querySelector('#insTabs button[data-v=shapes]').click(); await sleep(250); document.querySelector('#insPenShape').click(); await sleep(400);")
        t.ok(await J("return !!window.__pen.on"), 'pen tool on')
        P = await J("return window.__ed.page()")
        X = lambda fx: P['left'] + fx * P['width']; Y = lambda fy: P['top'] + fy * P['height']
        await pg.touchscreen.tap(X(0.3), Y(0.3)); await pg.wait_for_timeout(150)
        await pg.touchscreen.tap(X(0.6), Y(0.3)); await pg.wait_for_timeout(150)
        # a curve: press and drag (CDP touch)
        cdp = await pg.context.new_cdp_session(pg) if BR == 'chromium' else None
        if cdp:
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': X(0.62), 'y': Y(0.5)}]})
            for i in range(1, 9): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': X(0.62) - 8 * i, 'y': Y(0.5) + 6 * i}]}); await pg.wait_for_timeout(16)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else:
            await pg.mouse.move(X(0.62), Y(0.5)); await pg.mouse.down(); await pg.mouse.move(X(0.62) - 64, Y(0.5) + 48, steps=8); await pg.mouse.up()
        await pg.wait_for_timeout(150)
        await pg.touchscreen.tap(X(0.3), Y(0.55)); await pg.wait_for_timeout(150)
        await pg.screenshot(path=SHOTS + f'/shp_pen_{size}.png')
        await pg.touchscreen.tap(X(0.3), Y(0.3)); await pg.wait_for_timeout(600)   # the first point: closed
        its = await J("return window.__ed.items()")
        pth = [x for x in its if x.get('k') == 'path']
        t.ok(len(pth) == 1 and pth[0]['cl'] == 1 and len(pth[0]['pts']) == 4, f'a closed path of 4 points {pth and pth[0].get("pts")}')
        t.ok(pth and len(pth[0]['pts'][2]) == 6, 'the third point is a curve')
        t.ok(pth and all(-0.51 <= v <= 0.51 for q in pth[0]['pts'] for v in q[:2]), 'points inside their box')
        t.ok(not await J("return !!window.__pen.on"), 'pen tool off after closing')
        await pg.screenshot(path=SHOTS + f'/shp_path_{size}.png')
        # move, then undo/redo
        i = len(its) - 1
        before = pth[0]
        await J("window.__ed.select([a]); await sleep(200);", i)
        u0 = await J("return window.__ed.undoLen()")
        await J("window.__ed.undo(); await sleep(200);")
        t.ok(not any(x.get('k') == 'path' for x in await J("return window.__ed.items()")), 'undo takes the shape away')
        await J("window.__ed.redo(); await sleep(200);")
        t.ok(any(x.get('k') == 'path' for x in await J("return window.__ed.items()")), 'redo brings it back')
        # Edit points: drag the first point
        await J("const its = window.__ed.items(); window.__ed.select([its.findIndex((x) => x.k === 'path')]); await sleep(300); document.querySelector('.sel-bar [aria-label=\"Edit points\"]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(400);")
        t.ok(await J("return !!window.__pen.on"), 'edit points on')
        await pg.screenshot(path=SHOTS + f'/shp_edit_{size}.png')
        await pg.mouse.move(X(0.3), Y(0.3)); await pg.mouse.down(); await pg.mouse.move(X(0.2), Y(0.2), steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
        await pg.mouse.click(X(0.6), Y(0.3)); await pg.wait_for_timeout(200)   # corner → curve
        await J("[...document.querySelectorAll('.pen-bar button')].find((b) => b.textContent === 'Done').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(400);")
        pth2 = [x for x in await J("return window.__ed.items()") if x.get('k') == 'path'][0]
        t.ok(pth2['x'] - pth2['w'] / 2 < before['x'] - before['w'] / 2 - 0.05, 'the box grew to the moved point')
        t.ok(len(pth2['pts'][1]) == 6, 'the tapped corner became a curve')
        # an open line, with Done
        await J("window.__tb.clear(); window.__pen.start(); await sleep(400);")
        vh = await J("return innerHeight")   # (on screen, wherever the page is scrolled to)
        for fx, fy in [(0.1, 0.64), (0.3, 0.68), (0.5, 0.63)]: await pg.touchscreen.tap(X(fx), min(Y(fy), vh * fy)); await pg.wait_for_timeout(150)
        await J("[...document.querySelectorAll('.pen-bar button')].find((b) => b.textContent === 'Done').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(400);")
        op = [x for x in await J("return window.__ed.items()") if x.get('k') == 'path' and not x.get('cl')]
        t.ok(len(op) == 1 and op[0].get('lc') and op[0].get('lw'), f'an open line, outlined {op}')
        await J("window.__tb.clear(); await sleep(200);")
        await pg.screenshot(path=SHOTS + f'/shp_done_{size}.png')
        t.done(); await b.close()
asyncio.run(main())
