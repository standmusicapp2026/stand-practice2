# Cut-out by drawing round the subject: the Cut out panel shows the two ways as cards (no lone blue
# button); a loop drawn by touch round a figure on a busy photo cuts it out (its background gone, the
# figure kept); a photo in a word with the figure cut out, then "Top half": below the line the figure is
# only inside the letters; Undo puts the photo back as it was; the system's way, where there is one
# (stood in for by a test mask), is kept to the loop.
# (Chromium: the test browser of WebKit cannot keep pictures in its store, so the cut-out cannot be
# saved there; r5lasso_unit tests the cutting itself in WebKit.)
import asyncio, sys, math
from r5lib import *
FIG = """const W = 600, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { g.fillStyle = `hsl(${rnd()*360},45%,${45+rnd()*35}%)`; g.fillRect(rnd()*W, rnd()*H, 20+rnd()*70, 20+rnd()*70); }
  g.fillStyle = '#1d2a6e'; g.beginPath(); g.roundRect(200, 270, 200, 330, 50); g.fill(); g.fillStyle = '#e0b090'; g.beginPath(); g.ellipse(300, 190, 70, 85, 0, 0, 7); g.fill();
  const b = await new Promise((r) => c.toBlob(r, 'image/png')); const m = await import('/js/inkx.js'); try { const pic = await m.putPicture(b); return pic.id; } catch { const im = new Image(); im.src = URL.createObjectURL(b); await new Promise((r) => { im.onload = r; }); m.testPicture('test-photo', im); return 'test-photo'; }"""
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        pid = await J(FIG)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.36, w: 0.5, h: +(0.5 * P[0] / P[1]).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(700);", pid)
        i = await J("return window.__ed.items().length - 1")
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('.sel-bar [aria-label=\"Cut out\"]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(600);", i)
        cards = await J("return [...document.querySelectorAll('#picCutWays .cut-way')].filter((b) => !b.hidden && b.getBoundingClientRect().width > 0).map((b) => b.querySelector('b').textContent)")
        t.ok(cards == ['Draw round it'], f'the cards of the Cut out panel {cards}')
        blue = await J("return [...document.querySelectorAll('#picPop button.btn')].filter((b) => !b.hidden && b.getBoundingClientRect().width > 0 && getComputedStyle(b).backgroundColor.includes('31, 58, 143')).length")
        t.ok(blue == 0, 'no blue button in the panel')
        await pg.screenshot(path=SHOTS + f'/cut_panel_{size}.png')
        await J("document.querySelector('#picLasso').click(); await sleep(400);")
        t.ok(await J("return !!document.querySelector('.lasso-ov')"), 'drawing round it')
        P = await J("return window.__ed.page()"); it = (await J("return window.__ed.items()"))[i]
        cx, cy = P['left'] + it['x'] * P['width'], P['top'] + it['y'] * P['height']
        rw, rh = it['w'] * P['width'] * 0.3, it['h'] * P['height'] * 0.5
        await pg.mouse.move(cx + rw, cy + 0.07 * rh); await pg.mouse.down()
        for k in range(1, 41): a = 2 * math.pi * k / 40; await pg.mouse.move(cx + rw * math.cos(a), cy + 0.07 * rh + rh * math.sin(a) * 0.98)
        await pg.screenshot(path=SHOTS + f'/cut_loop_{size}.png')
        await pg.mouse.up()
        await J("for (let k = 0; k < 60; k++) { if (window.__ed.items()[a].cut) break; await sleep(200); } await sleep(400);", i)
        s = (await J("return window.__ed.items()"))[i]
        t.ok(s.get('cut') and s.get('pop', {}).get('bg') == 'none', f"cut out, its background gone ({s.get('pop')})")
        await J("window.__tb.clear(); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/cut_done_{size}.png')
        # pixels: the corner of the photo is gone (page white), the face is there
        px = await J("const it = window.__ed.items()[a], c = document.createElement('canvas'); c.width = 800; c.height = 1131; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 1131); const m = await import('/js/ink.js'); m.drawItem(g, it, 800, 1131); await new Promise((r) => setTimeout(r, 300)); g.fillRect(0, 0, 800, 1131); m.drawItem(g, it, 800, 1131); const at = (u, v) => [...g.getImageData(Math.round((it.x + (u - 0.5) * it.w) * 800), Math.round((it.y + (v - 0.5) * it.h) * 1131), 1, 1).data].slice(0, 3); return { corner: at(0.05, 0.05), face: at(0.5, 0.32), body: at(0.5, 0.75), side: at(0.1, 0.6) };", i)
        print(px)
        white = lambda c: all(v > 245 for v in c)
        t.ok(white(px['corner']) and white(px['side']), 'outside the figure: nothing')
        t.ok(px['face'][0] > 180 and px['face'][2] < 170 and px['body'][2] > 80 and px['body'][0] < 60, 'the figure is there')
        # undo: the photo as it was
        await J("window.__ed.undo(); await sleep(300);")
        t.ok(not (await J("return window.__ed.items()"))[i].get('cut'), 'undo takes the cut-out away')
        await J("window.__ed.redo(); await sleep(300);")
        # a photo in a word, cut out by the loop, then the top half in front
        await J("window.__ed.select([a]); await sleep(200); document.querySelector('.sel-bar [aria-label=Delete]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(300);", i)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.36, w: 0.8, h: +(0.4 * P[0] / P[1]).toFixed(5), rot: 0, cr: [0, 0.1, 1, 0.6], a: 1, fr: '', rr: 0, mask: 'word', word: 'CELLO', wf: 'anton' }]); await sleep(600);", pid)
        j = await J("return window.__ed.items().length - 1")
        await J("window.__lassoCut && (window.__ed.select([a]), await sleep(300), window.__lassoCut()); await sleep(400);", j)
        it = (await J("return window.__ed.items()"))[j]
        cx, cy = P['left'] + it['x'] * P['width'], P['top'] + it['y'] * P['height']
        await J("window.scrollTo(0, 0);")
        rw, rh = it['w'] * P['width'] * 0.2, it['h'] * P['height'] * 0.55
        await pg.mouse.move(cx + rw, cy); await pg.mouse.down()
        for k in range(1, 41): a = 2 * math.pi * k / 40; await pg.mouse.move(cx + rw * math.cos(a), cy + rh * math.sin(a))
        await pg.mouse.up()
        await J("for (let k = 0; k < 60; k++) { if (window.__ed.items()[a].cut) break; await sleep(200); } await sleep(300);", j)
        s = (await J("return window.__ed.items()"))[j]
        t.ok(s.get("cut") and s.get("mask") == "word", f"the figure in front of the word {s}")
        await J("window.__ed.select([a]); await sleep(300); document.querySelector('.sel-bar [aria-label=\"Cut out\"]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await sleep(700);", j)
        t.ok(await J("return !document.querySelector('#picHalfRow').hidden"), 'half in, half out offered')
        await J("[...document.querySelectorAll('#picHalf button')].find((b) => b.textContent === 'Top half').click(); await sleep(500);")
        s = (await J("return window.__ed.items()"))[j]
        t.ok(s.get('pop', {}).get('hy') == 0.6, f"top half in front ({s.get('pop', {}).get('hy')})")
        await pg.screenshot(path=SHOTS + f'/cut_half_{size}.png')
        await J("window.__tb.clear(); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/cut_word_{size}.png')
        t.done(); await b.close()
asyncio.run(main())
