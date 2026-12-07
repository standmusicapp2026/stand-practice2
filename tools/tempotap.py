# (tempotap) A tempo mark tapped: a plain beat at its speed at once, the metronome window closed, and
# your own metronome (90 in 3/4 here) untouched: back as it was when the beat stops or the window opens.
import asyncio, os, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg = await (await b.new_context()).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const w=document.querySelector('#welcome'); if (w && !w.hidden) document.querySelector('#welGo')?.click(); setTimeout(()=>document.querySelector('.tour-skip')?.click(),300); }"); await pg.wait_for_timeout(900)
        st = lambda: pg.evaluate("""() => ({ bpm: +document.querySelector('#bpmVal').textContent, meter: document.querySelector('#meterSel').value, panel: !document.querySelector('#panel-metronome').hidden, pill: !document.querySelector('#metroPill').hidden, saved: JSON.parse(JSON.stringify((window.__S || {}).metro || null)) })""")
        # your own metronome: 90 in 3/4
        await pg.evaluate("""() => { const sel = document.querySelector('#meterSel'); sel.value = [...sel.options].find((o) => o.value.startsWith('3/4')).value; sel.dispatchEvent(new Event('change')); const r = document.querySelector('#bpmRange'); r.value = 90; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }""")
        await pg.wait_for_timeout(800)
        a = await st()
        t0 = await pg.evaluate("performance.now()")
        await pg.evaluate("() => window.__tempo.tapped({ bpm: 144, exact: true, word: 'Stark und markirt' }, 0)")
        dt = await pg.evaluate("performance.now()") - t0
        await pg.wait_for_timeout(600)
        bt = await st()
        await pg.click('#metroPillStop'); await pg.wait_for_timeout(500)
        c = await st()
        await pg.evaluate("() => window.__tempo.tapped({ bpm: 60, exact: true, unit: 1.5 }, 0)"); await pg.wait_for_timeout(500)
        d = await st()
        await pg.click('#metroPill'); await pg.wait_for_timeout(600)
        e = await st()
        # (closed in the middle of a tapped beat: what is kept is still your own)
        await pg.click('#metroPill') if not e['panel'] else None
        await pg.evaluate("() => window.__tempo.tapped({ bpm: 200, exact: true }, 0)"); await pg.wait_for_timeout(1500)
        await pg.reload(); await pg.wait_for_timeout(2000)
        f = await st(); print('after reload', f['bpm'], f['meter'])
        e['ok_reload'] = f['bpm'] == 90 and f['meter'].startswith('3/4')
        for k, v in [('own', a), ('tapped', bt), ('stopped', c), ('tapped2', d), ('opened', e)]: print(k, json.dumps({x: v[x] for x in ['bpm', 'meter', 'panel', 'pill']}))
        print('ms to start', round(dt))
        ok = (a['bpm'] == 90 and a['meter'].startswith('3/4') and bt['bpm'] == 144 and bt['meter'].startswith('1/4') and not bt['panel'] and bt['pill'] and dt < 300
              and c['bpm'] == 90 and c['meter'].startswith('3/4') and not c['pill'] and d['bpm'] == 60 and not d['panel']
              and e['panel'] and e['bpm'] == 90 and e['meter'].startswith('3/4') and not e['pill'] and e['ok_reload'])
        print('PASS' if ok and not errs else 'FAIL', 'tempo mark: a plain beat at once, your own metronome kept', errs[:2])
        await b.close()
asyncio.run(main())
