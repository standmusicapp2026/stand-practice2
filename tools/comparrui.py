# Compose › Arrange, used the way a musician would: arrange Jupiter for string quartet with an
# arranger's name; the new score's credit, undo (nothing to undo at first; an edit undoes back to the
# arrangement), copy a bar of violin 1 into the cello and undo it, play (the timeline has every
# part's notes, the playhead moves), export MusicXML and parts; no page errors.
import asyncio, os, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1366, 'height': 1024})
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); const w = document.querySelector('#welcome'); if (w) w.hidden = true; const M = await import('/js/compose/model.js'); const E = await import('/js/compose/editor.js'); await E.createComposition({ insts: ['piano'], bars: 1 }); await sleep(500); window.__compose.score = M.migrateScore(await (await fetch('/examples/holst-jupiter.json')).json()); window.__composeRelayout(); await sleep(400); document.querySelectorAll('.tour').forEach((t) => t.remove());")
        await pg.click('[data-panel="cpinst"]'); await pg.wait_for_timeout(300)
        await pg.click('#cpArrangeBtn'); await pg.wait_for_timeout(300)
        await pg.click('#arrList button:has-text("String Quartet")'); await pg.fill('#arrBy', 'Paulo Test'); await pg.click('#arrGo'); await pg.wait_for_timeout(1500)
        r = await J("const C = window.__compose; return { arr: C.score.arranger, undo: C.undo.length, undoOff: document.querySelector('#cpUndo').disabled, title: C.score.title }")
        print('ok  ' if r['arr'] == 'arr. Paulo Test' and r['undo'] == 0 and r['undoOff'] else 'FAIL', 'credit and a fresh undo', r)
        # copy bar 2 of violin 1 onto the cello, then undo
        r = await J("""const C = window.__compose, T = window.__composeTest, M = await import('/js/compose/model.js');
          const v1 = C.score.parts[0].staves[0], vc = C.score.parts[3].staves[0];
          const before = JSON.stringify(vc.bars[1]); const src = JSON.stringify(v1.bars[1].map((e) => e.notes && e.notes.map((n) => [n.s, n.a])));
          T.selectBars(v1, v1, 1, 1); T.copySel(); await sleep(100); T.selectBars(vc, vc, 1, 1); T.pasteClip(C.clip); await sleep(300);
          const vc2 = C.score.parts[3].staves[0]; const got = JSON.stringify(vc2.bars[1].map((e) => e.notes && e.notes.map((n) => [n.s, n.a])));
          document.querySelector('#cpUndo').click(); await sleep(300);
          const back = JSON.stringify(C.score.parts[3].staves[0].bars[1]);
          return { pasted: got === src, undone: back === before, undo: C.undo.length };""")
        print('ok  ' if r['pasted'] and r['undone'] else 'FAIL', 'copy violin 1 → cello, undo', r)
        # playback
        r = await J("""const P = await import('/js/compose/playback.js'); const C = window.__compose; const tl = P.buildTimeline(C.score);
          const parts = new Set(tl.notes.map((n) => n.part ?? n.pi ?? n.sid)); document.querySelector('#cpPlay').click(); await sleep(2500);
          const playing = document.querySelector('#cpPlay').textContent; document.querySelector('#cpPlay').click(); await sleep(300);
          return { notes: tl.notes.length, parts: parts.size, playing };""")
        print('ok  ' if r['notes'] > 300 and r['parts'] >= 4 else 'FAIL', 'playback', r)
        r = await J("""const X = await import('/js/compose/musicxml.js'); const C = window.__compose; const xml = X.toMusicXML(C.score); const back = X.fromMusicXML(xml);
          const z = await X.toPartsZip(C.score, 'Jupiter'); return { creator: /arr. Paulo Test/.test(xml), parts: back.parts.length, arr: back.arranger, zip: z && (z.size || z.byteLength || z.length) > 1000 };""")
        print('ok  ' if r['creator'] and r['parts'] == 4 and r['zip'] else 'FAIL', 'MusicXML and parts', r)
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
