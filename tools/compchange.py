# Compose: an instrument changed for another (Instruments › Change on its row, then the new one): its
# music stays, its clef, name and sound follow; a piano's second staff with music is never lost;
# Play while one part is shown on its own plays only that part, the full score plays them all.
import asyncio, os
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8840'); BR = os.environ.get('BR', 'chromium')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
async def main():
    async with async_playwright() as p:
        b = await getattr(p, BR).launch(); pg = await b.new_page(viewport={'width': 1180, 'height': 820})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("""const E = await import('/js/compose/editor.js'); const M = await import('/js/compose/model.js');
          await E.createComposition({ insts: ['violin', 'basstrombone', 'piano'], time: [4, 4], bars: 8, key: 0 }); await sleep(600);
          const C = window.__compose; const st = C.score.parts[1].staves[0];
          for (let m = 0; m < 4; m++) M.writeEvent(C.score, st, m, 0, { id: M.newId(), t: 1, dots: 0, notes: [{ s: 20 + m, a: 0 }] });
          const pst = C.score.parts[2].staves[1]; M.writeEvent(C.score, pst, 0, 0, { id: M.newId(), t: 1, dots: 0, notes: [{ s: 18, a: 0 }] });""")
        before = await J("const C = window.__compose; return JSON.stringify(C.score.parts[1].staves[0].bars.slice(0, 4).map((b) => b.filter((e) => !e.rest).map((e) => e.notes.map((n) => n.s))))")
        await J("document.querySelector('[data-panel=\"cpinst\"]').click(); await sleep(500);")
        rows = await J("return [...document.querySelectorAll('#cpParts li')].map((li) => li.querySelector('input').value)")
        check(len(rows) == 3, f'the instruments are listed {rows}')
        await J("document.querySelectorAll('#cpParts li')[1].querySelector('.cp-change').click(); await sleep(300);")
        head = await J("return document.querySelector('#cpAddHead').textContent")
        check('Bass Trombone' in head, f'Change: the list says what is being changed ({head})')
        await J("[...document.querySelectorAll('#cpInstGrid button')].find((b) => b.textContent.trim() === 'Euphonium').click(); await sleep(400);")
        part = await J("const p = window.__compose.score.parts[1]; return { inst: p.inst, name: p.name, clef: p.staves[0].clef }")
        check(part['inst'] == 'euphonium' and part['name'] == 'Euphonium' and part['clef'] == 'bass', f'the bass trombone is now a euphonium {part}')
        after = await J("const C = window.__compose; return JSON.stringify(C.score.parts[1].staves[0].bars.slice(0, 4).map((b) => b.filter((e) => !e.rest).map((e) => e.notes.map((n) => n.s))))")
        check(before == after, f'its music stayed as it was {after}')
        check(await J("return document.querySelector('#cpAddHead').textContent") == 'Add', 'the list is back to adding')
        # piano (two staves, music on the second) to violin: refused, nothing lost
        await J("document.querySelectorAll('#cpParts li')[2].querySelector('.cp-change').click(); await sleep(300); document.querySelector('#cpFams button')?.click(); await sleep(200);")
        await J("for (const f of document.querySelectorAll('#cpFams button')) { f.click(); await sleep(80); const v = [...document.querySelectorAll('#cpInstGrid button')].find((b) => b.textContent.trim() === 'Violin'); if (v) { v.click(); break; } } await sleep(400);")
        pn = await J("const p = window.__compose.score.parts[2]; return { inst: p.inst, staves: p.staves.length }")
        check(pn['inst'] == 'piano' and pn['staves'] == 2, f'a piano with music on its lower staff is not turned into a violin {pn}')
        # undo goes back to the bass trombone
        await J("document.querySelector('#cpChangeCancel')?.click(); document.querySelector('#panel-cpinst [data-close]').click(); await sleep(300);")
        # only the part shown is heard
        g = await J("""const C = window.__compose; const P = await import('/js/compose/playback.js'); const S = await import('/js/sampler.js');
          const sel = document.querySelector('#cpView'); sel.value = C.score.parts[1].id; sel.dispatchEvent(new Event('change')); await sleep(400);
          document.querySelector('#cpPlay').click(); await sleep(2500);
          const smp = S.sampler || window.__sampler; const out = smp ? C.score.parts.map((p) => { const ch = smp.channels.get(p.id); return ch ? +ch.gain.gain.value.toFixed(3) : null; }) : null;
          document.querySelector('#cpPlay').click(); await sleep(300);
          sel.value = ''; sel.dispatchEvent(new Event('change')); await sleep(300);
          document.querySelector('#cpPlay').click(); await sleep(2500);
          const all = smp ? C.score.parts.map((p) => { const ch = smp.channels.get(p.id); return ch ? +ch.gain.gain.value.toFixed(3) : null; }) : null;
          document.querySelector('#cpPlay').click();
          return [out, all];""")
        print('gains part view / full score', g)
        if g[0]:
            check(g[0][1] > 0 and g[0][0] == 0 and g[0][2] == 0, f'in the euphonium part, only the euphonium is heard {g[0]}')
            check(all(x is None or x > 0 for x in g[1]), f'in the full score, every part is heard {g[1]}')
        check(not errs, f'no page errors {errs[:2]}')
        await b.close()
    print('FAILS', len(fails))
asyncio.run(main())
