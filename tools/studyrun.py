# A practice session: the passage's tempo on the bar, a clean tempo logged (the next a little faster), a note kept
# for next time, and at the end how long and what was played, with a note for the next session
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1366,'height':1024})
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(5000)
        await J("""const { db, setSetting } = await import('/js/db.js'); const sc = (await db.all('scores'))[0];
          await setSetting('passages', { [sc.id]: { p1: { id: 'p1', key: sc.id + ':0', name: 'The shift', kind: 'shift', start: 60, target: 92, log: [{ d: '2026-11-20', bpm: 68, t: 1 }], created: 1, prio: 3 }, p2: { id: 'p2', key: sc.id + ':1', name: 'Fast run', kind: 'technical', start: 72, target: 120, log: [], created: 2, prio: 2 } } });
          location.reload();""")
        await pg.wait_for_timeout(3000)
        await J("document.querySelector('.tour-skip')?.click(); const { db } = await import('/js/db.js'); const sc = (await db.all('scores'))[0]; document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); document.querySelector('#studyStart').click(); await sleep(2500);")
        st = await J("return { tools: !document.querySelector('#runTools').hidden, bpm: document.querySelector('#runBpm').textContent, goal: document.querySelector('#runGoal').textContent }")
        await J("document.querySelector('#runFaster').click(); await sleep(100); document.querySelector('#runTempo').click(); await sleep(400);")
        bpm2 = await J("return document.querySelector('#runBpm').textContent")
        # (the note: asked for in a dialog before; now written straight on the post-it in the card, kept as typed)
        await J("""document.querySelector('#runOpen')?.click(); await sleep(400); document.querySelector('#runNoteBtn').click(); await sleep(300);
          const ta = document.querySelector('#runNoteTa'); if (ta) { ta.value = 'Slow the shift'; ta.dispatchEvent(new Event('input')); ta.blur(); await sleep(700); }
          else { document.querySelector('.ask-text').value = 'Slow the shift'; [...document.querySelectorAll('.ask .btn')].pop().click(); await sleep(300); }""")
        note = await J("return document.querySelector('#runNote').textContent")
        await J("window.__fakeNow = 1; document.querySelector('#runNext').click(); await sleep(2500);")
        await pg.screenshot(path='/home/claude/shots/studyrun.png')
        # end after a while (a minute is the least shown)
        await J("Date.now = ((n) => () => n() + 120000)(Date.now); document.querySelector('#runEnd').click(); await sleep(800);")
        end = await J("return { shown: !document.querySelector('#studyEnd').hidden, sum: document.querySelector('#seSum').textContent, list: [...document.querySelectorAll('#seList li')].map(l => l.textContent) }")
        await pg.screenshot(path='/home/claude/shots/studyend.png')
        log = await J("const { getSetting } = await import('/js/db.js'); const st = await getSetting('passages', {}); const v = Object.values(st)[0]; return [v.p1.log.map(e => e.bpm), v.p1.note]")
        print(st, 'after clean', bpm2, 'note', note, 'end', end, 'log', log)
        ok = st['tools'] and st['bpm'] == '68' and bpm2 == '73' and 'Slow the shift' in note and end['shown'] and log[0][-1] == 73 and log[1] == 'Slow the shift'
        print('PASS' if ok else 'FAIL'); print(errs[:3]); await b.close()
asyncio.run(main())
