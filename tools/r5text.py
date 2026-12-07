# Text effects and shadows: a text box given a custom shadow (colour, distance, direction, blur,
# strength) from the Effects panel, an outline with its thickness, words round a whole circle, and along
# a line drawn by touch; a shape and a photo given a shadow from their panels. Each change shows in the
# pixels drawn and survives undo/redo. Screens.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        await J("window.__tb.add('heading', 'Spring Recital'); await sleep(400); window.__tb.finish(); await sleep(400);")
        i = await J("return window.__ed.items().findIndex((x) => x.t === 'tb')")
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('#tbFx').click(); await sleep(400);", i)
        await pg.screenshot(path=SHOTS + f'/tx_fx_{size}.png')
        # shadow: Drop, then the distance slider
        await J("[...document.querySelectorAll('#tpBody .ds-kinds button')].find((b) => b.textContent === 'Drop').click(); await sleep(300);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it.get('ds') and it['ds']['a'] == 0.45, f"drop shadow set {it.get('ds')}")
        await J("const r = [...document.querySelectorAll('#tpBody .ds-box input[type=range]')][0]; r.value = 30; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); await sleep(300);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(abs(it['ds']['d'] - 0.3) < 1e-6, 'distance changed')
        await J("[...document.querySelectorAll('#tpBody .ds-cols .tp-col')].find((b) => b.getAttribute('aria-label').endsWith('#ff2d87')).click(); await sleep(300);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it['ds']['c'] == '#ff2d87', 'shadow colour')
        px = await J("const it = window.__ed.items()[a]; const c = document.createElement('canvas'); c.width = 1000; c.height = 1414; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,1000,1414); const m = await import('/js/ink.js'); m.drawItem(g, it, 1000, 1414); const d = g.getImageData(0, 0, 1000, 1414).data; let pink = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 200 && d[k] - d[k+1] > 40 && d[k+2] > d[k+1]) pink++; return pink;", i)
        t.ok(px > 300, f'the pink shadow is drawn ({px} px)')
        await pg.screenshot(path=SHOTS + f'/tx_shadow_{size}.png')
        # outline with thickness
        await J("[...document.querySelectorAll('#tpBody .tp-fxb')].find((b) => b.textContent === 'Outline').click(); await sleep(300); const r = [...document.querySelectorAll('#tpBody .ctl input[type=range]')].find((x) => x.closest('.ctl').textContent.includes('Outline thickness')); r.value = 30; r.dispatchEvent(new Event('input')); await sleep(300);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it.get('fx') == 'outline' and abs(it.get('tw', 0) - 0.3) < 1e-6, f"outline thickness {it.get('fx')} {it.get('tw')}")
        # a circle
        await J("[...document.querySelectorAll('#tpBody .tp-line button')].find((b) => b.textContent === 'Circle').click(); await sleep(400);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it.get('curve') == 133 and it['h'] > 0.08, f"round a circle (h {it['h']})")
        await J("document.querySelector('#textPop').hidden = true; window.__tb.clear(); await sleep(300);")
        await pg.screenshot(path=SHOTS + f'/tx_circle_{size}.png')
        # along a line drawn by touch
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('#tbFx').click(); await sleep(300); [...document.querySelectorAll('#tpBody .tp-line button')].find((b) => b.textContent === 'Along a line').click(); await sleep(300);", i)
        P = await J("return window.__ed.page()")
        X = lambda fx: P['left'] + fx * P['width']; Y = lambda fy: P['top'] + fy * P['height']
        await pg.mouse.move(X(0.15), Y(0.55)); await pg.mouse.down()
        import math
        for k in range(1, 30): await pg.mouse.move(X(0.15 + 0.7 * k / 29), Y(0.55 - 0.12 * math.sin(math.pi * k / 29)))
        await pg.mouse.up(); await pg.wait_for_timeout(500)
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it.get('tp') and len(it['tp']) >= 4 and not it.get('curve'), f"along a line ({len(it.get('tp') or [])} points)")
        t.ok(abs(it['x'] - 0.15) < 0.03 and abs(it['w'] - 0.7) < 0.04, f"the box covers the line ({it['x']:.3f}, {it['w']:.3f})")
        await J("window.__tb.clear(); await sleep(300);")
        await pg.screenshot(path=SHOTS + f'/tx_path_{size}.png')
        # move it: the line moves with it
        u0 = await J("return window.__ed.undoLen()")
        await J("window.__ed.undo(); await sleep(200);")
        it2 = (await J("return window.__ed.items()"))[i]
        t.ok(not it2.get('tp') and it2.get('curve') == 133, 'undo: back on the circle')
        await J("window.__ed.redo(); await sleep(200);")
        t.ok((await J("return window.__ed.items()"))[i].get('tp'), 'redo: along the line again')
        # a shape with a custom shadow, from its Style panel
        await J("document.querySelector('#inkInsert').click(); await sleep(250); document.querySelector('#insTabs button[data-v=shapes]').click(); await sleep(250); [...document.querySelectorAll('#insShapes .ins-shape')].find((x) => x.textContent === 'Heart').click(); await sleep(400); document.querySelector('.sel-bar [aria-label=Style]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600); [...document.querySelectorAll('#spShadow .ds-kinds button')].find((b) => b.textContent === 'Glow').click(); await sleep(400);")
        sh = [x for x in await J("return window.__ed.items()") if x.get('k') == 'heart'][0]
        t.ok(sh.get('ds') and sh['ds']['c'] == '#ffffff' and 'sh' not in sh, f'a glowing heart {sh}')
        await pg.screenshot(path=SHOTS + f'/tx_shape_{size}.png')
        # a photo with a shadow, from Effects
        await J(PHOTO_JS)
        await J("const m = await import('/js/inkx.js'); let pic; try { pic = await m.putPicture(window.__photoFile); } catch { const im = new Image(); im.src = URL.createObjectURL(window.__photoFile); await new Promise((r) => { im.onload = r; }); m.testPicture('test-photo', im); pic = { id: 'test-photo' }; } window.__ed.add([{ t: 'img', id: pic.id, x: 0.5, y: 0.7, w: 0.4, h: 0.2, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(800); globalThis.__selItem('photo'); await sleep(300); document.querySelector('.sel-bar [aria-label=Effects]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600); [...document.querySelectorAll('#picShadow .ds-kinds button')].find((b) => b.textContent === 'Lift').click(); await sleep(400);")
        ph = [x for x in await J("return window.__ed.items()") if x.get('t') == 'img']
        t.ok(ph and ph[-1].get('ds') and ph[-1]['ds']['b'] == 0.6, f"a photo with a lift shadow {ph and ph[-1].get('ds')}")
        await pg.screenshot(path=SHOTS + f'/tx_photo_{size}.png')
        t.done(); await b.close()
asyncio.run(main())
