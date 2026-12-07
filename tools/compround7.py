# Compose, what a cellist/teacher meets in the first hour: 5:4 and 6:4 tuplets timed right, grace
# notes before the beat and on it (appoggiatura), a pickup bar, MusicXML out and back the same, MIDI
# out in musical time (bars and pickup kept when read back; tempo 96), multi-bar rests in a part,
# repeats and endings and D.S. al Coda played in order, a melisma's extender drawn across bars.
import asyncio, os, json
from playwright.async_api import async_playwright
JS = r"""async () => {
  const M = await import('/js/compose/model.js'), P = await import('/js/compose/playback.js'), X = await import('/js/compose/musicxml.js'), MI = await import('/js/compose/midi.js'), MR = await import('/js/compose/midiread.js'), E = await import('/js/compose/engrave.js');
  const out = {}; const N = (t, s, x = {}) => ({ id: M.newId(), t, dots: 0, notes: [{ s, a: 0 }], art: [], ...x });
  const sc = M.newScore({ insts: ['cello'], bars: 6, time: [4, 4], pickup: 480 }); const st = sc.parts[0].staves[0];
  sc.score = undefined; (sc.sound = sc.sound || {}).style = 'straight';
  st.bars[0] = [N(8, 28), N(8, 29)];
  st.bars[1] = [...[0,1,2,3,4].map((i) => N(16, 28 + i, { tup: { n: 5, m: 4, i } })), ...[0,1,2,3,4,5].map((i) => N(16, 30 + i % 3, { tup: { n: 6, m: 4, i } })), N(2, 28)];
  st.bars[2] = [...[0,1,2].map((i) => N(4, 28 + i, { tup: { n: 3, m: 2, i } })), N(2, 30)];
  st.bars[3] = [N(4, 30, { grace: { s: 31, a: 0, dir: 1 } }), N(4, 30, { grace: { s: 31, a: 0, dir: 1, slash: false } }), N(2, 28)];
  st.bars[4] = [N(1, 28)]; st.bars[5] = [N(1, 30)];
  const tl = P.buildTimeline(sc, { humanize: false }); const q = 60 / 96;
  const b1 = tl.notes.filter((n) => n.m === 1).map((n) => n.t);
  out.quint = Math.abs((b1[1] - b1[0]) - q / 5) < 0.01 && Math.abs((b1[6] - b1[5]) - q / 6) < 0.01;
  const g = tl.notes.filter((n) => n.m === 3); const bar3 = q + 2 * 4 * q;
  out.graceBefore = g[0].t < g[1].t && Math.abs(g[1].t - bar3) < 0.03;
  out.appoggiatura = Math.abs(g[2].t - (bar3 + q)) < 0.03 && g[3].t > g[2].t;
  out.pickupFirst = tl.notes[0].m === 0 && tl.notes[0].t < 0.01;
  const back = X.fromMusicXML(X.toMusicXML(sc));
  const sig = (bars) => JSON.stringify(bars.map((b) => b.map((e) => (e.rest ? 'r' : e.notes.map((n) => n.s).join('.')) + '/' + e.t + (e.tup ? ':' + e.tup.n : '') + (e.grace ? 'g' + (e.grace.slash === false ? 'a' : 's') : ''))));
  out.xmlSame = sig(st.bars) === sig(back.parts[0].staves[0].bars) && M.pickupOf(back) === 480;
  const blob = MI.toMidi(sc), mb = MR.fromMidi(await blob.arrayBuffer(), 'rt');
  out.midiBars = [mb.measures.length, M.pickupOf(mb), Math.round((mb.measures[0].tempo || {}).bpm || 0)];
  const q2 = M.newScore({ insts: ['violin', 'cello'], bars: 20 }); q2.parts[0].staves[0].bars[0] = [N(1, 30)]; q2.measures[10].rehearsal = 'A';
  out.multi = E.layoutScore(q2, { partIndex: 1, multiRests: true }).pages[0].systems.flatMap((s) => s.measures.map((x) => x.multi || 1));
  const r = M.newScore({ insts: ['cello'], bars: 8 }); r.measures[1].start = 'repeat'; r.measures[2].bar = 'repeat';
  (r.spans = []).push({ id: 'v1', kind: 'volta', a: { m: 2, pos: 0 }, b: { m: 2, pos: 0 }, n: 1 }, { id: 'v2', kind: 'volta', a: { m: 3, pos: 0 }, b: { m: 3, pos: 0 }, n: 2 });
  r.measures[4].mark = 'segno'; r.measures[5].jump = 'tocoda'; r.measures[6].jump = 'dscoda'; r.measures[7].mark = 'coda';
  out.order = P.playOrder(r).map((x) => (typeof x === 'object' ? x.m : x) + 1).join(',');
  // an extender: the ink under the melisma notes of bar 2 (its first two notes, no syllables)
  const v = M.newScore({ insts: ['soprano'], bars: 3 }); const vs = v.parts[0].staves[0]; const L = (e, t) => { M.setLyric(e, 1, t); return e; };
  vs.bars[0] = [L(N(4, 30), 'A-'), L(N(4, 31), 've'), L(N(2, 32), 'Ma')]; vs.bars[1] = [N(4, 32), N(4, 31), L(N(2, 30), 'ri')];
  const lay = E.layoutScore(v); const k = 8; const c = document.createElement('canvas'); c.width = Math.round(lay.W * k); c.height = Math.round(lay.H * k); const g2 = c.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c.width, c.height); g2.scale(k, k);
  const hit = E.drawPage(g2, lay, 0); const hs = hit.staves[0], m1 = hs.measures.find((x) => x.m === 1); const e0 = m1.events[0], e1 = m1.events[1];
  const words = hit.marks.filter((x) => x.kind === 'lyric'); const ly = words[0].y1 - 0.4;
  const px = g2.getImageData(Math.round((e0.x + 0.5) * k), Math.round((ly - 0.6) * k), Math.round((e1.x - e0.x) * k), Math.round(1.6 * k)).data; let ink = 0; for (let i = 0; i < px.length; i += 4) if (px[i] < 100) ink++;
  out.extender = ink > 10;
  out.extendXml = (X.toMusicXML(v).match(/<extend\/>/g) || []).length === 1;
  return out;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        r = await pg.evaluate(JS)
        checks = [('quintuplet and sextuplet sixteenths evenly timed', r['quint']), ('grace note before the beat', r['graceBefore']), ('appoggiatura on the beat', r['appoggiatura']), ('the pickup plays first', r['pickupFirst']),
                  ('MusicXML out and back the same (tuplets, graces, pickup)', r['xmlSame']), ('MIDI out and back: 6 bars, pickup, tempo 96', r['midiBars'] == [6, 480, 96]), ('multi-bar rests in the part, broken at the rehearsal mark', r['multi'] == [1, 9, 1, 9] or r['multi'][:2] == [1, 9]),
                  ('repeats, endings, D.S. al Coda in order', r['order'] == '1,2,3,2,4,5,6,7,5,6,8'), ('melisma extender into the next bar', r['extender']), ('MusicXML marks the melisma with <extend/>', r['extendXml'])]
        for name, ok in checks: print('ok  ' if ok else 'FAIL', name)
        print(json.dumps(r)[:300]); print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
