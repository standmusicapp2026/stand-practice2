# Compose: a part's own layout — a line break and a staff size set while showing the cello's part
# are the part's (the full score keeps its own); exports of that part use them; inserting a bar
# before moves the break with its bar; no page errors.
import asyncio, os, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1366, 'height': 1024})
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); const w = document.querySelector('#welcome'); if (w) w.hidden = true; const E = await import('/js/compose/editor.js'); await E.createComposition({ insts: ['violin', 'violin', 'viola', 'cello'], bars: 24 }); await sleep(800); document.querySelectorAll('.tour').forEach((t) => t.remove());")
        # show the cello part
        await J("const s = document.querySelector('#cpView'); const o = [...s.options].find((x) => /Violoncello/.test(x.textContent)); s.value = o.value; s.dispatchEvent(new Event('change')); await sleep(500);")
        r0 = await J("const L = window.__compose.lay; return { sys: L.pages[0].systems.map((y) => y.measures.length) }")
        await J("const C = window.__compose, T = window.__composeTest; const st = C.score.parts[3].staves[0]; T.selectBars(st, st, 1, 1); C.tab = 'bars'; T.renderTab(); await sleep(300); [...document.querySelectorAll('#cpPalBody button')].find((x) => /^Line/.test(x.textContent.trim())).click(); await sleep(400);")
        r1 = await J("const C = window.__compose; return { part: C.score.parts[3].layout, scoreBrk: C.score.measures.some((q) => q.brk), firstSys: C.lay.pages[0].systems[0].measures.length }")
        print('ok  ' if r1['part'] and r1['part']['brk'].get('1') == 'sys' and not r1['scoreBrk'] and r1['firstSys'] == 2 else 'FAIL', 'line break in the part only', r0, r1)
        # its own staff size, from Layout
        await J("document.querySelector('[data-panel=\"cplayout\"]').click(); await sleep(400); [...document.querySelectorAll('#lyStaff button')].find((x) => /7.9/.test(x.textContent)).click(); await sleep(400); document.querySelector('[data-panel=\"cplayout\"]').click(); await sleep(200);")
        r2 = await J("const C = window.__compose, E = await import('/js/compose/engrave.js'); const part = E.layoutScore(C.score, { partIndex: 3, staffMm: 7.0, multiRests: true }); return { mm: C.score.parts[3].layout.staffMm, scoreMm: C.score.layout.staffMm, exportFirst: part.pages[0].systems[0].measures.length, viola: E.layoutScore(C.score, { partIndex: 2, staffMm: 7.0 }).pages[0].systems[0].measures.length }")
        print('ok  ' if r2['mm'] == 7.9 and r2['scoreMm'] != 7.9 and r2['exportFirst'] == 2 and r2['viola'] != 2 else 'FAIL', 'staff size and export use the part layout', r2)
        r3 = await J("const C = window.__compose, M = await import('/js/compose/model.js'); M.addBars(C.score, 1, 0); return C.score.parts[3].layout.brk")
        print('ok  ' if r3.get('2') == 'sys' and '1' not in r3 else 'FAIL', 'a bar added before: the break moves with its bar', r3)
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
