# Barline log of one PDF page as Capture reads it: python3 bardbg.py PDF [page] [width] [staffTopFilter]
import asyncio, base64, sys, json
from playwright.async_api import async_playwright
PDF = sys.argv[1]; PG = int(sys.argv[2]) if len(sys.argv) > 2 else 0; W = int(sys.argv[3]) if len(sys.argv) > 3 else 2000
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        logs = []; pg.on('console', lambda m: logs.append(m.text) if m.text.startswith('DBG') else None)
        await pg.add_init_script('window.__noTour = true;')
        await pg.add_init_script("window.__crisp = " + ("1" if __import__("os").environ.get("CRISP") else "0") + ";"); await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        r = await pg.evaluate("""async ([b64, PG, W]) => {
          const { openDocument } = await import('/js/score.js'); const O = await import('/js/omr.js');
          const bin = atob(b64), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
          const doc = await openDocument({ kind: 'pdf', data: u.buffer }); const [pw, ph] = doc.sizes[PG]; const c = document.createElement('canvas'); await doc.render(PG, c, W, Math.round(W * ph / pw));
          globalThis.__barDbg = 1; const A = globalThis.__crisp ? await O.analyseCrisp(c, { dbg: true }) : await O.analyse(c, true); globalThis.__barDbg = 0;
          return A.staves.map((s) => ({ top: Math.round(s.top), sp: s.sp, bars: (s.bars || []).map((x) => Math.round(x.x ?? x)) }));
        }""", [base64.b64encode(open(PDF, 'rb').read()).decode(), PG, W])
        for s in r: print('STAFF', s['top'], round(s['sp'], 1), s['bars'])
        for l in logs: print(l[:300])
        await b.close()
asyncio.run(main())
