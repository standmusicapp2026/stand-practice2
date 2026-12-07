import asyncio, os
src = open('/home/claude/tools/keybench.py').read().split('async def main')[0]
kb = {}; exec(src, kb)
from playwright.async_api import async_playwright
async def main():
    targets = [(9, False), (5, False), (4, True), (7, True), (3, False)]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
        await pg.add_script_tag(content=open('/home/claude/tools/keyreal.js').read())
        await pg.evaluate("""async () => { const KF = await import('/js/keyfollow.js'); const P = KF.KeyFollower.prototype; const o = P._afresh; P._afresh = function (now) { (window.__fr = window.__fr || []).push(+(now/1000).toFixed(1)); return o.call(this, now); };
          const s = P._step; P._step = function (now, dt, e, midi, ch) { const r = s.call(this, now, dt, e, midi, ch); if (Math.round(now/40) % 25 === 0) (window.__st = window.__st || []).push([+(now/1000).toFixed(0), +(this.eFloor||0).toExponential(1), +(this.ePeak||0).toExponential(1), this.lvHist ? +[...this.lvHist].sort((a,b)=>a-b)[Math.floor(this.lvHist.length*0.4)].toExponential(1) : 0, +(this.lv||0).toExponential(1)]); return r; }; }""")
        for pre in [20, 240]:
            for i, (pc, mi) in enumerate(targets[:2]):
                n1, b1 = kb['piece'](900 + i, [(0, False, pre)])
                t1 = max(x[1] + x[2] for x in n1) + 2.5
                n2, b2 = kb['piece'](950 + i, [(pc, mi, 30)])
                n = n1 + [[m, t + t1, d, lv] for m, t, d, lv in n2]
                await pg.evaluate("() => { window.__fr = []; window.__st = []; }")
                secs = max(x[1] + x[2] for x in n) + 1.5
                r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': n, 'secs': secs, 'key': [0, 0], 'sens': 0.6})
                fr = await pg.evaluate("() => window.__fr"); st = await pg.evaluate("() => window.__st")
                print(f'pre {pre} -> {pc}: pause at {t1-2.5:.1f}-{t1:.1f}; afresh at {fr[-6:]}; events {[e[:2] for e in r["events"]]}', flush=True)
                print('  state near pause', [x for x in st if t1 - 6 <= x[0] <= t1 + 3])
                print('  state early', st[3:6])
        await b.close()
asyncio.run(main())
