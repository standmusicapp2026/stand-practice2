# Compose › Arrange: Holst's Jupiter (orchestra) and a piano piece arranged for several ensembles —
# every bar adds up, every note inside the instrument's range, the Jupiter tune in the first
# instrument, the result opens as a new score from the Instruments panel; no page errors.
import asyncio, os, json
from playwright.async_api import async_playwright
JS = """async () => {
  const M = await import('/js/compose/model.js'), A = await import('/js/compose/arrange.js');
  const sc = M.migrateScore(await (await fetch('/examples/holst-jupiter.json')).json());
  const out = {};
  for (const e of A.ARRANGE_FOR) {
    const o = A.arrangeScore(sc, { ensemble: e.id });
    let bad = 0, outR = 0, notes = 0;
    o.parts.forEach((p) => p.staves.forEach((st) => ['bars', 'v2'].forEach((k) => (st[k] || []).forEach((bar, m) => {
      const time = M.timeAt(o, m); if (bar.reduce((a, x) => a + M.ticksOf(x, time), 0) !== M.barTicks(time)) bad++;
      for (const x of bar) if (x.notes) for (const n of x.notes) { notes++; const mi = M.midiOf(n.s, n.a), r = M.instOf(p).range; if (mi < r[0] || mi > r[1]) outR++; }
    }))));
    const top = o.parts[0].staves[0].bars.slice(0, 4).flat().filter((x) => x.notes).map((x) => x.notes[x.notes.length - 1]).map((n) => (M.midiOf(n.s, n.a) % 12));
    out[e.id] = { bad, outR, notes, parts: o.parts.length, top };
  }
  return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1366, 'height': 1024})
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        r = await pg.evaluate(JS)
        # Jupiter: G B♭ | C C E♭ D. B♭ | E♭ F E♭ D | C D C B♭ (pitch classes, in the tune's instrument)
        want = [7, 10, 0, 0, 3, 2, 10, 3, 5, 3, 2, 0, 2, 0, 10]
        for k, v in r.items():
            ok = v['bad'] == 0 and v['outR'] == 0 and v['notes'] > 100
            tune = k == 'piano' or v['top'][:len(want)] == want
            print(('ok  ' if ok and tune else 'FAIL'), k, json.dumps(v)[:160])
        # through the panel
        await pg.evaluate("async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); const w = document.querySelector('#welcome'); if (w) w.hidden = true; const M = await import('/js/compose/model.js'); const E = await import('/js/compose/editor.js'); await E.createComposition({ insts: ['piano'], bars: 1 }); await sleep(500); window.__compose.score = M.migrateScore(await (await fetch('/examples/holst-jupiter.json')).json()); window.__composeRelayout(); await sleep(400); document.querySelectorAll('.tour').forEach((t) => t.remove()); }")
        await pg.click('[data-panel="cpinst"]'); await pg.wait_for_timeout(400)
        await pg.click('#cpArrangeBtn'); await pg.wait_for_timeout(400)
        await pg.click('#arrList button:has-text("String Quartet")'); await pg.click('#arrGo'); await pg.wait_for_timeout(1500)
        info = await pg.evaluate("() => ({ title: document.querySelector('#cpTitle').textContent, parts: window.__compose.score.parts.map((p) => p.name) })")
        print('ok  ' if info['parts'][2].startswith('Viola') and 'String Quartet' in info['title'] else 'FAIL', 'panel', info)
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
