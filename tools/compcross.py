# Compose: cross-staff notes (a piano's notes written on the other staff) — drawn, kept through
# MusicXML out and back, set and undone from the selection bar; no page errors.
import asyncio, sys, base64
sys.path.insert(0, '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/ca')
from lib import *
BUILD = """
  const M = await import('/js/compose/model.js');
  const sc = M.newScore({ title: 'Cross', insts: ['piano'], bars: 3, time: [4, 4] });
  const [rh, lh] = sc.parts[0].staves;
  const N = (t, s, x = {}) => ({ id: M.newId(), t, dots: 0, notes: [{ s, a: 0 }], art: [], ...x });
  // an arpeggio from the bass staff up into the treble: the low notes written in the left hand's staff
  rh.bars[0] = [N(8, 16, { xs: 1 }), N(8, 18, { xs: 1 }), N(8, 21, { xs: 1 }), N(8, 23, { xs: 1 }), N(8, 28), N(8, 30), N(8, 32), N(8, 35)];
  rh.bars[1] = [N(4, 35), N(4, 21, { xs: 1 }), N(2, 30)];
  lh.bars[2] = [N(8, 14), N(8, 18), N(8, 28, { xs: -1 }), N(8, 30, { xs: -1 }), N(2, 32, { xs: -1 })];
  return sc;"""
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, 'land')
        img = await J(pg, "const E = await import('/js/compose/engrave.js'); const I = await import('/js/ink.js'); await I.loadMusicFont(); await document.fonts.load('100px Bravura'); E.clearMetrics(); const sc = await (async () => {" + BUILD + "})(); const lay = E.layoutScore(sc); const c = document.createElement('canvas'); const k = 1700 / lay.W; c.width = 1700; c.height = Math.round(lay.H * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k); E.drawPage(g, lay, 0); window.__sc = sc; return c.toDataURL();")
        open(f'{OUT}/cross.png', 'wb').write(base64.b64decode(img.split(',')[1]))
        rt = await J(pg, "const X = await import('/js/compose/musicxml.js'); const xml = X.toMusicXML(window.__sc); const back = X.fromMusicXML(xml); const [rh, lh] = back.parts[0].staves; return { staff2: (xml.match(/<staff>2<\\/staff>/g) || []).length, rhX: rh.bars[0].map((e) => e.xs || 0).join(''), lhX: lh.bars[2].map((e) => e.xs || 0).join(',') }")
        print('ok  ' if rt['rhX'] == '11110000' and rt['lhX'] == '0,0,-1,-1,-1' else 'FAIL', 'MusicXML round trip', rt)
        # through the editor: select a note, use the selection bar
        await load_score(pg, BUILD.replace("xs: 1 }", "}").replace("{ xs: -1 }", "{}").replace("N(8, 16, { })", "N(8, 16)"))
        r = await J(pg, """const C = window.__compose; const ev = C.score.parts[0].staves[0].bars[0][0]; delete ev.xs; C.sel.clear(); C.sel.add(ev.id); C.mode = 'select'; window.__composeTest.syncSelBar(); await sleep(200);
          const labels = [...document.querySelectorAll('#cpSel button, .cp-sel-more button')].map((b) => b.textContent);
          const btn = [...document.querySelectorAll('#cpSel button, .cp-sel-more button')].find((b) => /staff below/.test(b.textContent)); btn && btn.click(); await sleep(300);
          const after = C.score.parts[0].staves[0].bars[0][0].xs;
          const back = [...document.querySelectorAll('#cpSel button, .cp-sel-more button')].map((b) => b.textContent).filter((t) => /its staff/.test(t));
          return { labels: labels.filter((t) => /staff/.test(t)), after, back };""")
        print('ok  ' if r['after'] == 1 and r['back'] and r['labels'] == ['Onto the staff below'] else 'FAIL', 'selection bar', r)
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:4]); await b.close()
asyncio.run(main())
