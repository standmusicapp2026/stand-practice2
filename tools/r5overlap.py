# Every page of every design (CAT=… to narrow): staves that run into each other, words that run into
# staves or off the page, text boxes on top of each other — listed (what a "broken" page looks like).
import asyncio, os, json
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        r = await J("""const { itemBounds } = await import('/js/ink.js'); const out = [];
          for (const L of globalThis.__layouts) { if (a && L.cat !== a) continue; const pages = [L.make(), ...(L.more ? L.more() : [])];
            pages.forEach((items, pi) => { const B = items.map((s, i) => ({ s, i, b: s.t === 'tb' || (s.t === 'shape' && s.k === 'mus') ? itemBounds(s) : null })).filter((x) => x.b);
              const ar = (b) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
              for (const x of B) { if (x.b.y1 > 1.002 || x.b.x1 > 1.01 || x.b.x0 < -0.01) out.push([L.k, pi + 1, 'off the page', (x.s.txt || x.s.k || '').slice(0, 30)]); }
              for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const p = B[i], q = B[j];
                if (p.s.grp && p.s.grp === q.s.grp) continue;
                const ix = Math.max(0, Math.min(p.b.x1, q.b.x1) - Math.max(p.b.x0, q.b.x0)), iy = Math.max(0, Math.min(p.b.y1, q.b.y1) - Math.max(p.b.y0, q.b.y0)), inter = ix * iy;
                const both = p.s.k === 'mus' && q.s.k === 'mus', one = p.s.k === 'mus' || q.s.k === 'mus';
                const small = Math.min(ar(p.b), ar(q.b)) || 1;
                if ((both && inter / small > 0.12) || (!both && one && inter / small > 0.35) || (!one && inter / small > 0.5 && !p.s.rot && !q.s.rot)) out.push([L.k, pi + 1, both ? 'staves overlap' : one ? 'words on a staff' : 'words on words', (p.s.txt || p.s.k || '').slice(0, 24) + ' / ' + (q.s.txt || q.s.k || '').slice(0, 24), +(inter / small).toFixed(2)]); } }); }
          return out;""", os.environ.get('CAT'))
        for x in r: print(x)
        print(len(r), 'findings'); t.done(); await b.close()
asyncio.run(main())
