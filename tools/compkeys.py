# Compose with a keyboard: - flat, = sharp, S slur, < hairpin, ⇧S staccato, ⌘B a bar, ? the keys
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1366,'height':1024}, device_scale_factor=1)
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await pg.evaluate("""async () => { const E = await import('/js/compose/editor.js'); const M = await import('/js/compose/model.js');
          await E.createComposition({ title: 'Keys', insts: ['cello'], time: [4, 4], bars: 4 }); await new Promise(r => setTimeout(r, 1000));
          const C = window.__compose, T = window.__composeTest, S = C.score, info = M.staffInfo(S)[0];
          const tg = (m, t, p) => ({ staff: { st: info.st, inst: info.inst }, meas: { m }, t, p }); C.tool.dur = 4; C.tool.dots = 0;
          for (let b = 0; b < 4; b++) T.commitWrite(tg(0, b * 480, b));
          const st = S.parts[0].staves[0]; C.sel.clear(); C.sel.add(st.bars[0][0].id); C.sel.add(st.bars[0][1].id); window.__composeRelayout(); }""")
        await pg.wait_for_timeout(500)
        for k in ['-', 'S', '<', 'Shift+S']: await pg.keyboard.press(k); await pg.wait_for_timeout(200)
        r = await pg.evaluate("""() => { const C = window.__compose, st = C.score.parts[0].staves[0], e0 = st.bars[0][0];
          return { acc: e0.notes.map(n => n.a), art: e0.art || [], spans: (C.score.spans || []).map(s => s.kind + (s.dir || '')), bars: C.score.measures.length }; }""")
        await pg.keyboard.press('Meta+b'); await pg.wait_for_timeout(300)
        bars = await pg.evaluate("() => window.__compose.score.measures.length")
        await pg.keyboard.press('Shift+?'); await pg.wait_for_timeout(400)
        sheet = await pg.evaluate("() => !!document.getElementById('cpKeys')")
        await pg.screenshot(path='/home/claude/shots/compkeys.png')
        print(r, 'bars after ⌘B', bars, 'sheet', sheet)
        ok = -1 in r['acc'] and 'stacc' in r['art'] and 'slur' in r['spans'] and any(x.startswith('hairpin') for x in r['spans']) and bars == r['bars'] + 1 and sheet
        print('PASS' if ok else 'FAIL'); print(errs[:3]); await b.close()
asyncio.run(main())
