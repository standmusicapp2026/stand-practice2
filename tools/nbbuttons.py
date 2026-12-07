# Notebook: every button on the selection bar of a photo place, a photo, a text box and a shape is
# tapped (a real touch, WebKit or Chromium); none may throw, and Add photo / Replace must open the chooser.
import asyncio, os, sys
from playwright.async_api import async_playwright
BR = os.environ.get('BR', 'chromium')
async def main():
    async with async_playwright() as p:
        b = await getattr(p, BR).launch()
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        # a layout with a photo place, put on the page
        k = await J("const L = globalThis.__layouts.find((x) => JSON.stringify(x).includes('\"img\"') || JSON.stringify(x).includes('photo')); return L && L.k")
        await J("globalThis.__layGallery(); await sleep(800); const cards = [...document.querySelectorAll('#lgGrid [data-k], #lgGrid button')]; const c = cards.find((x) => x.dataset.k === a) || cards[0]; c.click(); await sleep(600); document.querySelector('#lgUse').click(); await sleep(2500);", k)
        fails = []; opened = 0
        async def chooser_tap(box):
            nonlocal opened
            try:
                async with pg.expect_file_chooser(timeout=2500) as fc:
                    await pg.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
                await fc.value; opened += 1; return True
            except Exception: return False
        async def select_at(x, y):
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
            await pg.touchscreen.tap(x, y); await pg.wait_for_timeout(700)
            return await J("const b = document.querySelector('.sel-bar'); return b && !b.hidden ? [...b.querySelectorAll('button')].map((x) => x.getAttribute('aria-label') || x.textContent.trim()) : null")
        await J("window.__pc = 0; document.querySelector('#insPlace').addEventListener('click', () => window.__pc++);")
        spots = [('photo place', 667, 300), ('text', 416, 418), ('text2', 416, 500)]
        for name, x, y in spots:
            labels = await select_at(x, y)
            print(name, labels)
            if not labels: fails.append(name + ': no bar'); continue
            for lab in labels:
                if lab in ('Delete',): continue
                await select_at(x, y)
                bx = await pg.evaluate("(l) => { const b = [...document.querySelectorAll('.sel-bar button')].find((x) => (x.getAttribute('aria-label') || x.textContent.trim()) === l); if (!b) return null; const r = b.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; }", lab)
                if not bx: fails.append(f'{name}/{lab}: gone'); continue
                n0 = len(errs)
                if lab in ('Add photo', 'Replace'):
                    if not await chooser_tap(bx): fails.append(f'{name}/{lab}: no photo chooser')
                else:
                    await pg.touchscreen.tap(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); await pg.wait_for_timeout(500)
                    shown = await J("return [...document.querySelectorAll('.pop:not([hidden]), [id$=Pop]:not([hidden])')].map((p) => p.id).join(',')")
                    print('  ', lab, '->', shown or '-')
                if len(errs) > n0: fails.append(f'{name}/{lab}: error {errs[-1]}')
                await J("try { document.querySelectorAll('[id$=Pop]:not([hidden])').forEach((p) => p.hidden = true); } catch {}")
        # every button on the notebook's bars, then every button in each panel they open
        top = await J("return [...document.querySelectorAll('#inkBar button, .ink-tool, .nb-top button, header button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top < 80; }).map((b, i) => { b.dataset.sweep = i; return [i, b.getAttribute('aria-label') || b.textContent.trim()]; })")
        skip = ('Library', 'Back', 'Share', 'Export', 'More', 'Close')
        for i, lab in top:
            if any(lab.startswith(x) for x in skip): continue
            n0 = len(errs)
            r = await pg.evaluate("(i) => { const b = document.querySelector('[data-sweep=\"' + i + '\"]'); if (!b) return null; const r = b.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; }", i)
            if not r: continue
            await pg.touchscreen.tap(r['x'], r['y']); await pg.wait_for_timeout(600)
            shown = await J("return [...document.querySelectorAll('[id$=Pop]:not([hidden]), .lg:not([hidden]), .panel:not([hidden]), .pop:not([hidden]), dialog[open]')].map((p) => p.id || p.className).join(',')")
            print('  top', lab, '->', shown or '-')
            if len(errs) > n0: fails.append(f'top/{lab}: error {errs[-1]}')
            await J("document.querySelectorAll('[id$=Pop]:not([hidden]), .lg:not([hidden])').forEach((p) => p.hidden = true);")
        # ---- every button of the notebook's toolbar, the selection bars (photo place, photo, shape, music,
        # text), the panels those open, the text bar and the Designs gallery: each is tapped with a finger;
        # one that throws fails, one after which nothing at all changed on screen is listed as "did nothing"
        await J("window.__mut = 0; new MutationObserver((l) => { window.__mut += l.length; }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });")
        await J("const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#248'; g.fillRect(100, 60, 200, 180); const b = await (await fetch(c.toDataURL('image/png'))).blob(); window.__photoFile = new File([b], 't.png', { type: 'image/png' });")
        noop = []; tapped = [0]
        VIS = "(b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !b.disabled && !b.closest('[hidden]') && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }"
        async def sweep(name, setup, cont, skip=(), limit=60):
            await J("document.querySelectorAll('[id$=Pop]:not([hidden])').forEach((p) => p.hidden = true);")
            await pg.keyboard.press('Escape'); await J(setup); await pg.wait_for_timeout(450)
            labs = await J("const V = " + VIS + "; return [...document.querySelectorAll(a)].filter(V).map((b) => (b.getAttribute('aria-label') || b.title || b.textContent.trim()).slice(0, 40))", cont)
            print(name, len(labs), labs[:limit])
            seen = set()
            for k, lab in enumerate(labs[:limit]):
                if lab in skip or (lab, k) in seen: continue
                seen.add((lab, k))
                await J("document.querySelectorAll('[id$=Pop]:not([hidden])').forEach((p) => p.hidden = true);")
                await pg.keyboard.press('Escape'); await J(setup); await pg.wait_for_timeout(350)
                r = await J("const V = " + VIS + "; const bs = [...document.querySelectorAll(a[0])].filter(V); const b = bs[a[1]]; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: (b.getAttribute('aria-label') || b.title || b.textContent.trim()).slice(0, 40) };", [cont, k])
                if not r: noop.append(f'{name}/{lab}: gone'); continue
                n0 = len(errs); await J("window.__mut = 0; window.__h0 = JSON.stringify((globalThis.__pageItems ? globalThis.__pageItems() : 0));")
                try:
                    async with pg.expect_file_chooser(timeout=700) as fc:
                        await pg.touchscreen.tap(r['x'], r['y'])
                    await fc.value; ch = True
                except Exception: ch = False
                await pg.wait_for_timeout(250); tapped[0] += 1
                m = await J("return window.__mut")
                if len(errs) > n0: fails.append(f'{name}/{lab}: error {errs[-1]}')
                elif not m and not ch: noop.append(f'{name}/{lab}')
        await J("try { await globalThis.__layFill(window.__photoFile); } catch (e) { console.log('fill', e); } await sleep(300);")
        await sweep('toolbar', "", '#inkbar button')
        for what in ('place', 'photo', 'shape', 'tb'):
            await sweep('bar:' + what, f"globalThis.__selItem('{what}')", '.sel-bar button', skip=('Delete',))
        # the panels the bars open
        for what, lab in (('photo', 'Adjust'), ('photo', 'Style'), ('photo', 'Effects'), ('shape', 'Style'), ('tb', 'Style'), ('photo', 'Position')):
            await sweep(f'pop:{what}/{lab}', f"globalThis.__selItem('{what}'); await sleep(250); [...document.querySelectorAll('.sel-bar button')].find((b) => b.getAttribute('aria-label') === '{lab}')?.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true }})); await sleep(300);", '[id$=Pop]:not([hidden]) button', skip=('Delete', 'Close', 'Lock'), limit=40)
        # (round 5) the newer panels: the photo's Cut out (the two ways), the shape's Position (rotate,
        # group, lock, order), the text's Effects (shadows, outline, shape of the line)
        OPEN = "globalThis.__selItem('{w}'); await sleep(250); [...document.querySelectorAll('.sel-bar button')].find((b) => b.getAttribute('aria-label') === '{l}')?.dispatchEvent(new PointerEvent('pointerup', {{ bubbles: true }})); await sleep(300);"
        await sweep('pop:photo/Cut out', OPEN.format(w='photo', l='Cut out'), '[id$=Pop]:not([hidden]) button', skip=('Delete', 'Close'), limit=30)
        await J("document.querySelector('.pen-ov')?.remove(); document.querySelector('.pen-bar')?.remove();"); await pg.keyboard.press('Escape')
        await sweep('pop:shape/Position', OPEN.format(w='shape', l='Position'), '[id$=Pop]:not([hidden]) button', skip=('Delete', 'Close', 'Lock'), limit=40)
        await sweep('pop:tb/Effects', OPEN.format(w='tb', l='Style') + " document.querySelector('#tpTabs button[data-v=effects]')?.click(); await sleep(250);", '[id$=Pop]:not([hidden]) #tpBody button', skip=('Along a line',), limit=40)
        await J("document.querySelector('.pen-ov')?.remove(); document.querySelector('.pen-bar')?.remove();"); await pg.keyboard.press('Escape')
        # the Insert panel: its shapes (with Draw a shape) and the size of this page
        INS = "globalThis.__closeAll?.(); if (document.querySelector('#insertPop').hidden) {{ document.querySelector('#inkInsert').click(); await sleep(300); }} document.querySelector('#insTabs button[data-v={t}]').click(); await sleep(250);"
        await sweep('insert/shapes', INS.format(t='shapes') + " document.querySelector('#elCats button[data-v=shapes]')?.click(); await sleep(200);", '#insertPop #elCats button, #insertPop #insPenShape', limit=20)
        await J("document.querySelector('.pen-ov')?.remove(); document.querySelector('.pen-bar')?.remove();"); await pg.keyboard.press('Escape')
        await sweep('insert/page size', INS.format(t='bg'), '#insSize button', limit=20)
        await J("document.querySelector('#insertPop').hidden = true;")
        # the pen tool's own bar, with two points drawn
        await sweep('pen bar', "document.querySelector('.pen-ov')?.remove(); document.querySelector('.pen-bar')?.remove(); window.__pen.start(); await sleep(250); const ov = document.querySelector('.pen-ov'); for (const [x, y] of [[520, 380], [640, 420], [580, 540]]) { for (const t of ['pointerdown', 'pointerup']) ov.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1 })); await sleep(60); }", '.pen-bar button', limit=10)
        await J("document.querySelector('.pen-ov')?.remove(); document.querySelector('.pen-bar')?.remove();"); await pg.keyboard.press('Escape')
        # the Add page panel and its sizes
        await sweep('add page', "if (document.querySelector('#addPagePop').hidden) { document.querySelector('#nbAddBtn').click(); await sleep(300); }", '#apSize button', limit=20)
        await J("document.querySelector('#addPagePop').hidden = true;")
        # the text bar, while a text box is being written
        await sweep('textbar', "globalThis.__editText(); await sleep(200);", '#tbBar button', limit=40)
        await J("document.activeElement?.blur?.(); document.querySelector('#tbBar').hidden = true;")
        # the Designs gallery (always from All layouts)
        await sweep('designs', "if (document.querySelector('#layGal')?.hidden !== false) { globalThis.__layGallery(); await sleep(400); } document.querySelector('#lgCats button[data-cat=all]')?.click(); await sleep(150);", '#layGal .lg-head button, #lgCats button, #lgPals button, #lgFonts button, #lgFmt button, #lgGrid .lg-star', limit=45)
        await sweep('designs-preview', "if (document.querySelector('#layGal')?.hidden !== false) { globalThis.__layGallery(); await sleep(400); } if (document.querySelector('#lgPrev').hidden) { document.querySelector('#lgGrid .lg-card').click(); await sleep(300); }", '#lgPrev button, #lgPrevPages canvas', skip=('Add as a new page', 'Put it on this page'))
        await J("document.querySelector('#layGal').hidden = true; document.querySelector('#lgPrev').hidden = true;")
        print('tapped', tapped[0])
        for n in noop: print('NOOP', n)
        print('chooser opened', opened, 'input clicks', await J('return window.__pc'))
        for f in fails: print('FAIL', f)
        print('PASS' if not fails and not errs else 'FAIL')
        await pg.screenshot(path='/home/claude/shots/nbbuttons0.png')
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
