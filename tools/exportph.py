# (exportph) A photo place left empty: in the notebook it shows its picture sign and "Add photo"; in what is
# exported (the same drawing as export.js) only its colour.
import asyncio
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        r = await J("""const ink = await import('./js/ink.js'); await import('./js/export.js');
          const it = { t: 'img', id: null, x: 0.5, y: 0.5, w: 0.8, h: 0.6, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, f: '#3a4a40' };
          const draw = (s) => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); ink.drawItem(g, s, 600, 800, false);
            const d = g.getImageData(200, 300, 200, 200).data; let n = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 330 || v < 60) n++; } return n; };
          const src = await (await fetch('./js/export.js')).text();
          return [draw(it), draw({ ...it, pv: 1 }), /const forOut = \\(s\\) => \\(s && s.t === 'img' && !s.id \\? \\{ \\.\\.\\.s, pv: 1 \\} : s\\);/.test(src), (src.match(/forOut\\(s\\)/g) || []).length]""")
        t.ok(r[0] > 50 and r[1] < 5, f'sign in the notebook ({r[0]} sign pixels), none in the export ({r[1]})')
        t.ok(r[2] and r[3] == 3, f'every export drawing leaves the sign out {r[2:]}')
        await b.close()
    t.done()
asyncio.run(main())
