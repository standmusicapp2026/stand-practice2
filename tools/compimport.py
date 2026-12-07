# Compose: real MusicXML (the music21 corpus: Bach, Beethoven and Haydn quartets, Mozart, Schumann,
# Monteverdi, Trecento…) — opens without errors, every bar adds up, as many notes as music21 reads
# (files with chord symbols excepted: music21 counts their chords as notes), lays out and draws.
# Files are served straight from the music21 folder (pip install music21).
import asyncio, os, json, glob, warnings
from playwright.async_api import async_playwright
C = '/usr/local/lib/python3.13/site-packages/music21/corpus/'
FILES = ['schumann_robert/opus41no1/movement1.mxl', 'beethoven/opus59no2/movement1.mxl', 'beethoven/opus18no1/movement1.mxl', 'mozart/k156/movement1.mxl', 'haydn/opus74no1/movement1.mxl',
         'bach/bwv66.6.mxl', 'bach/bwv1080/16.mxl', 'monteverdi/madrigal.3.1.mxl', 'trecento/PMFC_24_6-Gloria_Spiritus_et_alme.xml', 'joplin/maple_leaf_rag.mxl', 'corelli/opus3no1/1grave.xml', 'handel/hwv56/movement3-05.md']
FILES = [f for f in FILES if os.path.exists(C + f) and not f.endswith('.md')]
async def main():
    warnings.filterwarnings('ignore')
    try:
        import music21
        want = {f: sum(len(n.pitches) for n in music21.converter.parse(C + f).recurse().notes if not n.duration.isGrace) for f in FILES}
    except Exception: want = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        async def serve(route):
            f = C + route.request.url.split('/_m21/')[1].replace('%20', ' ')
            await route.fulfill(body=open(f, 'rb').read())
        await pg.route('**/_m21/**', serve)
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        for f in FILES:
            r = await pg.evaluate("""async (f) => { const X = await import('/js/compose/musicxml.js'), M = await import('/js/compose/model.js'), E = await import('/js/compose/engrave.js');
              try { const sc = await X.readMusicFile(new File([await (await fetch('/_m21/' + f)).blob()], f.split('/').pop()));
                let bad = 0, notes = 0; for (const st of M.allStaves(sc)) for (const [, bars] of M.voiceBarsOf(st)) bars.forEach((bar, m) => { const t = M.timeAt(sc, m); if (bar.reduce((a, e) => a + M.ticksOf(e, t), 0) !== M.barTicks(t)) bad++; for (const e of bar) if (e.notes && !e.rest && !(e.notes.every((n) => n.tieIn))) notes += e.notes.length; });
                const lay = E.layoutScore(sc); const c = document.createElement('canvas'); c.width = 300; c.height = 420; const g = c.getContext('2d'); g.scale(300 / lay.W, 300 / lay.W); for (let i = 0; i < lay.pages.length; i++) E.drawPage(g, lay, i);
                return { bad, notes, pages: lay.pages.length }; } catch (e) { return { err: String(e) }; } }""", f)
            w = want.get(f); near = w is None or abs(r.get('notes', -1) - w) <= max(3, 0.03 * w)
            print(('ok  ' if 'err' not in r and r['bad'] == 0 and near else 'FAIL'), f, json.dumps(r), 'music21:', w)
        # what professional engraving needs from these files (compared with Verovio's rendering)
        r = await pg.evaluate("""async () => { const X = await import('/js/compose/musicxml.js'), M = await import('/js/compose/model.js'); const rd = async (f) => X.readMusicFile(new File([await (await fetch('/_m21/' + f)).blob()], f.split('/').pop()));
          const out = {}; const N = 'CDEFGAB';
          const L = await rd('schubert/Lindenbaum.xml'); const lh = L.parts[1].staves[1]; out.lindLH2 = (lh.v2 || [])[0] && lh.v2[0].some((e) => e.notes && e.notes.some((n) => N[n.s % 7] + Math.floor(n.s / 7) === 'B2'));
          out.lindTempo = [L.measures[0].tempo.text, L.measures[0].tempo.show];
          const D = await rd('schumann_robert/dichterliebe_no2.xml'); out.dlPickup = M.pickupOf(D); out.dlNames = D.parts.map((p) => p.name);
          const H = await rd('haydn/opus74no1/movement1.mxl'); out.hFermRest = H.parts[0].staves[0].bars[1].some((e) => e.rest && e.art && e.art.includes('ferm'));
          out.hCrescBelow = H.parts[0].staves[0].bars.slice(0, 6).flat().some((e) => e.txt === 'cresc.' && e.txtBelow); out.hTitle = H.title; out.titles = {}; for (const f of ['schubert/Lindenbaum.xml','schumann_robert/dichterliebe_no2.xml','mozart/k458/movement1.mxl','joplin/maple_leaf_rag.mxl','corelli/opus3no1/1grave.xml','beethoven/opus18no1/movement1.mxl']) { try { const s = await rd(f); out.titles[f] = [s.title, s.subtitle || '', s.composer]; } catch (e) { out.titles[f] = String(e); } }
          return out; }""")
        chk = [("Lindenbaum: the left hand's second voice stays in the left hand", r['lindLH2']), ('Lindenbaum: "Massig" is the tempo word, no metronome mark made up', r['lindTempo'] == ['Massig', False]),
               ('Dichterliebe: the short first bar is the pickup', r['dlPickup'] == 360), ('Dichterliebe: placeholder part names become the instruments', 'MusicXML Part' not in r['dlNames']),
               ('Haydn: the fermata over the rest is kept', r['hFermRest']), ('Haydn: cresc. stays under the staff', r['hCrescBelow']), ('a file with no title or composer is named Movement 1, not movement1', r['hTitle'] == 'Movement 1'), ('no title is a bare file token', all(not any(ch.isdigit() for ch in t[0]) or ' ' in t[0] for t in r['titles'].values() if isinstance(t, list)))]
        for name, ok in chk: print('ok  ' if ok else 'FAIL', name)
        print(json.dumps(r))
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
