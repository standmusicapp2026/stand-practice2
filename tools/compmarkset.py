# Compose: the full set of articulations, ornaments, fermatas, string, wind and jazz marks.
# Each one: its palette button puts it on the selected note (undo takes it off), it is engraved (a
# hit box of its own on the page), it goes out to MusicXML and comes back the same; the ornament's
# accidentals, the fermata over the barline, the tremolo between two notes, Dorico's keys, and the
# sound of a few (a trill to a raised note, a tremolo between two notes, a fall, an appoggiatura).
import asyncio, os, json
from playwright.async_api import async_playwright
fails = []
def ok(c, msg):
    print(('ok   ' if c else 'FAIL ') + msg)
    if not c: fails.append(msg)
BUTTONS = {
  'art': [('Portato', 'port'), ('Staccatissimo wedge', 'staccW'), ('Staccatissimo stroke', 'staccS'), ('Stress', 'stress'), ('Unstress', 'unstress'), ('Soft accent', 'softAcc'),
          ('Accent and staccato', 'accStacc'), ('Accent and tenuto', 'accTen'), ('Marcato and staccato', 'marcStacc'), ('Marcato and tenuto', 'marcTen'),
          ('Half harmonic', 'halfHarm'), ('Left-hand pizzicato', 'lhpizz'), ('Thumb position', 'thumb'), ('Jeté (bouncing bow)', 'jete'),
          ('Scoop', 'scoop'), ('Plop', 'plop'), ('Doit', 'doit'), ('Fall, short', 'fallS'), ('Fall, long', 'fallL'), ('Bend', 'bend'), ('Flip (jazz)', 'flip'), ('Smear', 'smear'), ('Shake', 'shake'),
          ('Buzz roll', 'buzz'), ('Arpeggio up', 'arpUp'), ('Arpeggio down', 'arpDown'), ('No arpeggio (bracket)', 'nonArp'), ('Let ring (l.v.)', 'lv')],
  'orn': [('Turn with a slash', 'turnSlash'), ('Long mordent', 'mordLong'), ('Inverted long mordent', 'prallLong'), ('Slide (schleifer)', 'schleifer'),
          ('Very short fermata', 'fermVS'), ('Very long fermata', 'fermVL'), ('Short fermata (Henze)', 'fermHS'), ('Long fermata (Henze)', 'fermHL'),
          ('Breath (tick)', 'breathTick'), ('Caesura, thick', 'caesThick'), ('Caesura, short', 'caesShort'), ('Caesura, curved', 'caesCurved'), ('Caesura, single stroke', 'caesSingle')],
}
async def main():
    async with async_playwright() as p:
        br = getattr(p, os.environ.get('BR', 'chromium'))
        b = await br.launch(); pg = await (await b.new_context(viewport={'width':1366,'height':1024}, device_scale_factor=1, has_touch=True)).new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const w=document.querySelector('#welcome'); if (w && !w.hidden) document.querySelector('#welGo')?.click(); }"); await pg.wait_for_timeout(800); await pg.evaluate("() => document.querySelectorAll('.tour').forEach(x => x.remove())")
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const E = await import('/js/compose/editor.js'); const M = await import('/js/compose/model.js'); const X = await import('/js/compose/musicxml.js'); const PB = await import('/js/compose/playback.js'); const C = window.__compose, T = window.__composeTest; " + js + " }")
        n = sum(len(v) for v in BUTTONS.values())
        await J(f"""await E.createComposition({{ title: 'Marks', insts: ['violin'], time: [4, 4], bars: {n + 4} }}); await sleep(700);
          const st = M.staffInfo(C.score)[0].st; let id = 0;
          for (let m = 0; m < {n + 4}; m++) st.bars[m] = [0, 1, 2, 3].map((i) => ({{ id: 'q' + m + '_' + i, t: 4, notes: i === 2 ? [{{ s: 30, a: 0 }}, {{ s: 32, a: 0 }}, {{ s: 34, a: 0 }}] : [{{ s: i % 2 ? 37 : 32, a: 0 }}] }}));
          C.undo = []; C.mode = 'select'; window.__composeRelayout(); await sleep(300);""")
        hitHas = "const hasHit = (id, name) => C.hits.some((h) => h && (h.marks || []).some((mk) => mk.id === id && mk.name === name));"
        m = 0
        for tab, items in BUTTONS.items():
            await J(f"document.querySelector('#cpPalTabs .cp-tab[data-tab=\"{tab}\"]').click(); await sleep(150);")
            for label, key in items:
                # (on a chord, so the chord's marks are tried too: an arpeggio, a let ring on three notes)
                r = await J(hitHas + f"""const st = M.staffInfo(C.score)[0].st, ev = st.bars[{m}][2]; C.markSel = null; C.selBars = null; C.sel.clear(); C.sel.add(ev.id); T.syncSelBar(); await sleep(60);
                  document.querySelector('#cpPalTabs .cp-tab[data-tab="{tab}"]').click(); await sleep(80);
                  const btn = [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === {json.dumps(label)});
                  if (!btn) return 'no button';
                  const before = JSON.stringify(C.score); btn.click(); await sleep(120);
                  const on = (ev.art || []).includes({json.dumps(key)}), drawn = hasHit(ev.id, {json.dumps(key)}), lit = btn.isConnected ? null : [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === {json.dumps(label)}).classList.contains('on');
                  document.querySelector('#cpPalUndo').click(); await sleep(80); const undone = JSON.stringify(C.score) === before;
                  C.sel.clear(); C.sel.add(ev.id); T.syncSelBar(); document.querySelector('#cpPalTabs .cp-tab[data-tab="{tab}"]').click(); await sleep(60);
                  [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === {json.dumps(label)}).click();
                  await sleep(80);
                  return [on, drawn, lit, undone, (M.findEvent(C.score, ev.id).ev.art || []).includes({json.dumps(key)})];""")
                ok(isinstance(r, list) and r[0] and r[1] and r[2] is not False and r[3] and r[4], f'{label}: on the note {r[0] if isinstance(r, list) else r}, engraved {r[1] if isinstance(r, list) else ""}, button lit {r[2] if isinstance(r, list) else ""}, undo {r[3] if isinstance(r, list) else ""}, back again {r[4] if isinstance(r, list) else ""}')
                m += 1
        # the ornament's accidentals (a trill to a sharp, a flat below), and on a note with no ornament: nothing
        r = await J(hitHas + f"""const st = M.staffInfo(C.score)[0].st, ev = st.bars[{m}][0]; C.sel.clear(); C.sel.add(ev.id); T.syncSelBar();
          document.querySelector('#cpPalTabs .cp-tab[data-tab="orn"]').click(); await sleep(80);
          const B = (l) => [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === l);
          B('Sharp above the ornament').click(); await sleep(80); const none = !ev.ornAcc;
          B('Trill').click(); await sleep(80); B('Sharp above the ornament').click(); await sleep(80); B('Flat below the ornament').click(); await sleep(80);
          return [none, JSON.stringify(ev.ornAcc), hasHit(ev.id, 'trill')];""")
        ok(r[0] and r[1] == '{"a":1,"b":-1}' and r[2], f'ornament accidentals: none without an ornament {r[0]}, on the trill {r[1]}, engraved {r[2]}')
        # a fermata over the barline
        r = await J(f"""const st = M.staffInfo(C.score)[0].st, ev = st.bars[{m + 1}][1]; C.sel.clear(); C.sel.add(ev.id); T.syncSelBar();
          document.querySelector('#cpPalTabs .cp-tab[data-tab="orn"]').click(); await sleep(80);
          [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === 'Fermata over the barline').click(); await sleep(120);
          return [!!C.score.measures[{m + 1}].fermBar, C.hits.some((h) => h && (h.marks || []).some((mk) => mk.kind === 'barferm' && mk.m === {m + 1}))];""")
        ok(r == [True, True], f'fermata over the barline: set {r[0]}, engraved {r[1]}')
        # a tremolo between two notes: on the first of two quarters; on a lone half note it says why not
        r = await J(hitHas + f"""const st = M.staffInfo(C.score)[0].st, ev = st.bars[{m + 2}][0]; C.sel.clear(); C.sel.add(ev.id); T.syncSelBar();
          document.querySelector('#cpPalTabs .cp-tab[data-tab="art"]').click(); await sleep(80);
          [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === 'Tremolo between two notes, 2 strokes').click(); await sleep(120);
          const last = st.bars[{m + 2}][3]; C.sel.clear(); C.sel.add(last.id); T.syncSelBar(); await sleep(40);
          [...document.querySelectorAll('#cpPalBody button')].find((x) => x.getAttribute('aria-label') === 'Tremolo between two notes, 2 strokes').click(); await sleep(120);
          return [(ev.art || []).includes('tremB2'), hasHit(ev.id, 'tremB2'), !(last.art || []).includes('tremB2')];""")
        ok(r == [True, True, True], f'tremolo between two notes: set {r[0]}, engraved {r[1]}, refused on the last note of the bar {r[2]}')
        # Dorico's keys: { stress, " unstress, | portato
        r = await J(f"""const st = M.staffInfo(C.score)[0].st, ev = st.bars[{m + 3}][1]; C.sel.clear(); C.sel.add(ev.id); T.syncSelBar(); await sleep(40);
          document.activeElement && document.activeElement.blur && document.activeElement.blur(); return ev.id;""")
        for k in ['{', '"', '|']: await pg.keyboard.type(k); await pg.wait_for_timeout(120)
        r = await J(f"return (M.findEvent(C.score, {json.dumps(r)}).ev.art || []).slice().sort().join(',');")
        ok(r in ('port,stress,unstress',), f'keys {{ " | give stress, unstress, portato: {r}')
        # MusicXML out and back: every mark, the ornament accidentals and the fermata over the barline
        r = await J("""const xml = X.toMusicXML(C.score); const back = X.fromMusicXML(xml); const S2 = back.score || back;
          const a = M.staffInfo(C.score)[0].st, b = M.staffInfo(S2)[0].st, diff = [];
          for (let m = 0; m < a.bars.length; m++) (a.bars[m] || []).forEach((ev, i) => { const e2 = (b.bars[m] || [])[i]; const x = (ev.art || []).slice().sort().join(','), y = e2 ? (e2.art || []).slice().sort().join(',') : '?'; if (x !== y) diff.push(m + ':' + i + ' ' + x + ' → ' + y); if (JSON.stringify(ev.ornAcc || null) !== JSON.stringify((e2 && e2.ornAcc) || null)) diff.push(m + ':' + i + ' ornAcc'); });
          const fb = C.score.measures.map((q, m) => !!q.fermBar === !!(S2.measures[m] || {}).fermBar).every(Boolean);
          return [diff.slice(0, 12), fb, xml.length];""")
        ok(r[0] == [] and r[1], f'MusicXML round trip: differences {r[0]}, fermata over the barline kept {r[1]}')
        # the sound: a trill up to a sharp, a tremolo between two notes, a fall, an appoggiatura on the beat
        r = await J("""const S = M.newScore ? null : null; const st = M.staffInfo(C.score)[0].st;
          for (let m = 0; m < st.bars.length; m++) st.bars[m] = [{ id: 'r' + m, t: 1, rest: true, full: true }];
          st.bars[0] = [{ id: 'p0', t: 2, notes: [{ s: 35, a: 0 }], art: ['trill'], ornAcc: { a: 1 } }, { id: 'p1', t: 4, notes: [{ s: 32, a: 0 }], art: ['tremB1'] }, { id: 'p2', t: 4, notes: [{ s: 36, a: 0 }] }];
          st.bars[1] = [{ id: 'p3', t: 2, notes: [{ s: 35, a: 0 }], art: ['fallS'] }, { id: 'p4', t: 2, notes: [{ s: 35, a: 0 }], grace: { s: 36, a: 0, dir: 1, slash: false } }];
          C.score.measures.forEach((q) => delete q.fermBar);
          const tl = PB.buildTimeline(C.score, { humanize: false }); const ns = tl.notes;
          const of = (id) => ns.filter((n) => n.ids && n.ids.includes(id));
          const tr = of('p0').map((n) => n.midi), tb = of('p1').map((n) => n.midi), fall = of('p3'), ap = of('p4');
          return [[...new Set(tr)].sort((x, y) => x - y), [...new Set(tb)].sort((x, y) => x - y), of('p2').length, fall.some((n) => n.glissTo !== undefined && n.glissTo < n.midi), ap.length === 2 && Math.abs(ap[0].dur - ap[1].dur) < 0.2 && ap[0].midi === 74];""")
        ok(r[0] == [72, 74] or r[0] == [72, 75], f'trill with a sharp above plays C and D sharp: {r[0]}')
        ok(r[0] == [72, 75], f'  (the sharp is heard: {r[0]})')
        ok(r[1] == [67, 74] and r[2] == 0, f'tremolo between two notes: the first plays both pitches {r[1]}, the second is not played again ({r[2]} notes)')
        ok(r[3], f'a fall slides down at the end ({r[3]})')
        ok(r[4], f'an appoggiatura takes half the note, on the beat ({r[4]})')
        ok(not errs, f'no page errors {errs[:3]}')
        await b.close()
asyncio.run(main())
print('FAILS', len(fails))
