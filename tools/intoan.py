# Intonation analysis: "See analysis" under the tuner's note bars opens the whole picture (in tune
# overall and week by week, every note by octave, one note over time, the notes to fix first, the
# scale that holds them); a note tapped is followed; "Practise with drone" sets up the Scales tool
# (that key, those octaves, pure, with the drone). Nothing spills sideways on any size. No data: no button.
import asyncio, os, json
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
SP = '/home/claude/work'
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        if os.environ.get('ULANG'): await pg.add_init_script(f"window.__lang = '{os.environ['ULANG']}';")
        if os.environ.get('DARK'): await pg.emulate_media(color_scheme='dark')
        # a cellist's 6 weeks, dated back from today
        ex = json.load(open(SP + '/into_example.json'))
        await J("""const m = await import('/js/db.js'); const s = await m.getSetting('settings', {});
          const today = new Date(); const shift = (k) => { const d0 = new Date(k + 'T12:00:00'); return d0; };
          const all = Object.values(a).flatMap((e) => Object.keys(e.days)); const last = all.sort().pop(); const gap = Math.round((new Date(today.toDateString()) - new Date(last + 'T00:00:00')) / 864e5);
          for (const e of Object.values(a)) { const nd = {}; for (const [k, v] of Object.entries(e.days)) { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + gap); nd[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = v; } e.days = nd; }
          s.into2 = { notes: a, migrated: true }; s.instrument = 'cello'; await m.setSetting('settings', s);""", ex)
        await pg.reload(); await pg.wait_for_timeout(2000)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('[data-panel=\"tuner\"][data-tab=\"tune\"]').click(); await sleep(1200);")
        st = await J("const b = document.querySelector('#intoOpen'); return b && !b.hidden && b.offsetHeight > 0;")
        t.ok(st, 'the way in is under the note bars')
        await J("document.querySelector('#intoOpen').scrollIntoView({ block: 'center' }); await sleep(300); document.querySelector('#intoOpen').click(); await sleep(700);")
        r = await J("""const q = (s) => document.querySelector(s), b = q('#iaBack');
          return { open: !b.hidden, hero: q('.ia-hero b')?.textContent, weeks: !!q('.ia-sheet h3') && [...document.querySelectorAll('.ia-sheet h3')].map((h) => h.textContent),
            cells: document.querySelectorAll('.ia-cell').length, fix: document.querySelectorAll('.ia-row').length, key: q('.ia-k h4')?.textContent, sel: q('.ia-note-h b')?.textContent,
            spill: b.scrollWidth > b.clientWidth + 1 || q('.ia-sheet').scrollWidth > q('.ia-sheet').clientWidth + 1, coloured: document.querySelectorAll('.ia-c2.sharp, .ia-c2.flat').length };""")
        t.ok(r['open'] and r['hero'] and r['hero'].endswith('%'), f'the analysis opens with how much is in tune {r["hero"]}')
        t.ok(r['weeks'] and 'Week by week' in r['weeks'] and 'Every note' in r['weeks'] and 'Fix these first' in r['weeks'], f'its parts {r["weeks"]}')
        t.ok(r['cells'] >= 24 and 1 <= r['fix'] <= 3 and r['key'] and r['coloured'] >= 1, f'every note, the notes to fix, a scale {r}')
        t.ok(not r['spill'], 'nothing spills sideways')
        await pg.screenshot(path=SHOTS + f'/intoan_top_{SIZE}{os.environ.get("DARK", "")}{os.environ.get("ULANG", "")}.png')
        # tap another note: it is followed
        r2 = await J("const c = [...document.querySelectorAll('.ia-cell')].find((g) => +g.dataset.m !== +document.querySelector('.ia-sel')?.parentNode?.dataset.m); const m = +c.dataset.m; c.querySelector('.ia-hit').dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(300); return [m, document.querySelector('.ia-sel').parentNode.dataset.m, document.querySelector('.ia-note-h b').textContent];")
        t.ok(int(r2[0]) == int(r2[1]), f'a tapped note is the one followed {r2}')
        await J("const b = document.querySelector('#iaBack'); b.scrollTop = b.scrollHeight; await sleep(300);")
        await pg.screenshot(path=SHOTS + f'/intoan_end_{SIZE}{os.environ.get("ULANG", "")}.png')
        # practise: the Scales tool, set up
        r3 = await J("const s = JSON.parse(document.querySelector('#iaGo').dataset.s); document.querySelector('#iaGo').click(); await sleep(900); const sc = window.__tools.scale; return { s, closed: document.querySelector('#iaBack').hidden, panel: !document.querySelector('#panel-scales').hidden, tonic: sc.tonic, oct: sc.octave, octs: sc.octaves, drone: sc.drone, sys: sc.system, type: sc.type };")
        t.ok(r3['closed'] and r3['panel'] and r3['tonic'] == r3['s']['t'] and r3['oct'] == r3['s']['oct'] and r3['octs'] == r3['s']['octs'] and r3['drone'] and r3['sys'] == 'just' and r3['type'] == 'major', f'practise opens Scales set up {r3}')
        # close by the cross, and with nothing played there is no way in
        await J("document.querySelector('[data-panel=\"tuner\"][data-tab=\"tune\"]').click(); await sleep(900); document.querySelector('#intoOpen').click(); await sleep(500); document.querySelector('#iaClose').click(); await sleep(300);")
        t.ok(await J("return document.querySelector('#iaBack').hidden"), 'the cross closes it')
        await J("const r = document.querySelector('#intoReset'); r.click(); await sleep(100); r.click(); await sleep(400);")
        t.ok(await J("return document.querySelector('#intoOpen').hidden"), 'nothing played: no way in')
        t.done(); await b.close()
asyncio.run(main())
