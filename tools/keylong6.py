import asyncio, os, json
src = open('/home/claude/tools/keybench.py').read().split('async def main')[0]
kb = {}; exec(src, kb)
from playwright.async_api import async_playwright
SEED = "(() => { let s = 12345; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();"
RESETS = {'last20': [], 'none': [], 'eFloor': ['eFloor'], 'fl': ['fl'], 'post': ['post'], 'h': ['h'], 'peak+lv': ['ePeak', 'lvHist'], 'durs+eHist': ['durs', 'eHist'], 'bg': ['bg']}
async def main():
    targets = [(9, False), (5, False), (4, True), (7, True), (3, False), (2, False)]
    which = os.environ.get('ONLY', ','.join(RESETS)).split(',')
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto('http://localhost:8893/index.html'); await pg.wait_for_timeout(800)
        await pg.add_script_tag(content=open('/home/claude/tools/keyreal.js').read())
        await pg.evaluate("""async () => { const KF = await import('/js/keyfollow.js'); const P = KF.KeyFollower.prototype; const o = P._afresh;
          P._afresh = function (now) { for (const f of (window.__rf || [])) { if (f === 'post') this._resetPost(); else if (f === 'h') this.h.fill(0); else if (f === 'fl') this.fl = null; else if (f === 'bg') this.bg = null; else if (f === 'eFloor') this.eFloor = 0; else this[f] = undefined; } return o.call(this, now); }; }""")
        for name in which:
            L = []
            for pre in [240]:
                for i, (pc, mi) in enumerate(targets):
                    n1, b1 = kb['piece'](900 + i, [(0, False, pre)])
                    if name == 'last20':
                        tend = max(x[1] + x[2] for x in n1); n1 = [[m, t - (tend - 20.5), d, lv] for m, t, d, lv in n1 if t >= tend - 20]; b1 = [(0.5, 20.5, 0, False)]
                    t1 = max(x[1] + x[2] for x in n1) + 2.5
                    n2, b2 = kb['piece'](950 + i, [(pc, mi, 30)])
                    n = n1 + [[m, t + t1, d, lv] for m, t, d, lv in n2]
                    bd = [(b1[0][0], t1, 0, False)] + [(a + t1, c + t1, q, w) for a, c, q, w in b2]
                    await pg.evaluate(f"() => {{ window.__rf = {json.dumps(RESETS[name])}; globalThis.__kfFloorCap = 0; {SEED} }}")
                    secs = max(x[1] + x[2] for x in n) + 1.5
                    r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': n, 'secs': secs, 'key': [0, 0], 'sens': 0.6})
                    acc, lat, wr = kb['judge'](r['events'], [0, 0], [(x, min(y, secs), pc2, mi2) for x, y, pc2, mi2 in bd], secs); L += lat
            print(f'reset {name}: {L} mean {sum(L)/len(L):.1f}', flush=True)
        await b.close()
asyncio.run(main())
