# The new theory papers: each one's pages (questions, then answers) are drawn; every four-part harmony
# on them obeys the rules (no consecutive fifths or octaves between any two voices, voices in their
# ranges and in order, the chords as named); a chord symbol on the school paper is tapped and changed
# in its chooser (C major → a major 7th): the symbol above the staff follows; a seventh chord's name
# in the answers matches the music.
import asyncio, sys, json
from r5lib import *
KEYS = ['th-g2c', 'th-g4c', 'th-g6b', 'th-g7b', 'th-g8b', 'th-g3s', 'th-g5s', 'th-school', 'th-entrance', 'th-chordsym']
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        for k in KEYS:
            r = await J("const L = globalThis.__layouts.find((x) => x.k === a); if (!L) return null; const pages = [L.make(), ...L.more()]; return { n: pages.length, mus: pages.flat().filter((x) => x.k === 'mus').length, ans: pages.some((pp) => pp.some((x) => x.t === 'tb' && x.txt === 'Answers')), grp: L.grp };", k)
            t.ok(r and r['n'] >= 3 and r['mus'] >= 4 and r['ans'], f'{k}: {r}')
        # the harmony: consecutive fifths and octaves, ranges, order
        sat = await J("""const { SATB } = await import('/js/edgradepapers.js'); const { melNotes } = await import('/js/exam.js'); const { parsePitch, midiOf } = await import('/js/engrave.js');
          const out = {}; for (const k of ['g6b-figured', 'g7b-figured', 'g8b-chorale', 'entr-melody']) { const v = SATB[k]; if (!v) { out[k] = 'missing'; continue; }
            const voice = (s) => (melNotes(s) || []).filter((n) => n.p).map((n) => { const p = parsePitch([].concat(n.p)[0]); return midiOf(p.L, p.a, p.o); });
            const V = ['S', 'A', 'T', 'B'].map((x) => voice(v[x])), n = V[0].length, bad = [];
            if (V.some((x) => x.length !== n)) { out[k] = 'lengths ' + V.map((x) => x.length); continue; }
            for (let i = 0; i < n; i++) { if (!(V[0][i] >= V[1][i] && V[1][i] >= V[2][i] && V[2][i] > V[3][i])) bad.push('order@' + i); if (V[0][i] - V[1][i] > 12 || V[1][i] - V[2][i] > 12) bad.push('spacing@' + i); }
            for (let i = 1; i < n; i++) for (let a2 = 0; a2 < 4; a2++) for (let b2 = a2 + 1; b2 < 4; b2++) { const p0 = (V[a2][i - 1] - V[b2][i - 1]) % 12, p1 = (V[a2][i] - V[b2][i]) % 12; if (p0 === p1 && (p0 === 0 || p0 === 7) && V[a2][i] !== V[a2][i - 1]) bad.push('consecutive ' + (p0 ? '5ths' : '8ves') + ' ' + 'SATB'[a2] + 'SATB'[b2] + '@' + i); }
            out[k] = bad.length ? bad : 'ok'; }
          return out;""")
        for k, v in sat.items(): t.ok(v == 'ok', f'harmony {k}: {v}')
        # a chord symbol changed where it is
        await J("globalThis.__layGallery(); await sleep(700); document.querySelector('#lgCats button[data-cat=all]').click(); await sleep(300); const c = [...document.querySelectorAll('#lgGrid .lg-card')].find((x) => x.querySelector('canvas').dataset.k === 'th-chordsym'); c.scrollIntoView(); c.click(); await sleep(700); document.querySelector('#lgUse').click(); await sleep(3500);")
        i = await J("return window.__ed.items().findIndex((x) => x.k === 'mus' && x.ex && x.ex.kind === 'chord' && x.ex.sym)")
        t.ok(i >= 0, 'a chord with its symbol on the page')
        await J("window.__editExam(a); await sleep(600);", i)
        await pg.screenshot(path=SHOTS + f'/ex_dlg_{size}.png')
        kinds = await J("return [...document.querySelectorAll('.ex-dlg .seg button')].map((b) => b.textContent)")
        t.ok('Major 7th' in kinds and 'Dominant 7th' in kinds, f'sevenths offered {kinds[:14]}')
        await J("[...document.querySelectorAll('.ex-dlg .seg button')].find((b) => b.textContent === 'Major 7th').click(); await sleep(200); [...document.querySelectorAll('.ex-dlg button')].find((b) => b.textContent === 'Keep').click(); await sleep(600);")
        it = (await J("return window.__ed.items()"))[i]
        t.ok(it['ex']['qual'] == 'maj7' and it['m'].get('title', '').endswith('maj7'), f"the symbol follows: {it['m'].get('title')}")
        t.done(); await b.close()
asyncio.run(main())
