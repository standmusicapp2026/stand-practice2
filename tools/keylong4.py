import asyncio, os
src = open('/home/claude/tools/keybench.py').read().split('async def main')[0]
kb = {}; exec(src, kb)
from playwright.async_api import async_playwright
SEED = "(() => { let s = 12345; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();"
async def main():
    targets = [(9, False), (5, False), (4, True), (7, True), (3, False), (2, False)]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
        await pg.add_script_tag(content=open('/home/claude/tools/keyreal.js').read())
        for cap in [0, 0.002, 0.02]:
            for pre in [20, 240]:
                L = []
                for i, (pc, mi) in enumerate(targets):
                    n1, b1 = kb['piece'](900 + i, [(0, False, pre)])
                    t1 = max(x[1] + x[2] for x in n1) + 2.5
                    n2, b2 = kb['piece'](950 + i, [(pc, mi, 30)])
                    n = n1 + [[m, t + t1, d, lv] for m, t, d, lv in n2]
                    bd = [(b1[0][0], t1, 0, False)] + [(a + t1, c + t1, q, w) for a, c, q, w in b2]
                    await pg.evaluate(f"() => {{ globalThis.__kfFloorCap = {cap}; {SEED} }}")
                    secs = max(x[1] + x[2] for x in n) + 1.5
                    r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': n, 'secs': secs, 'key': [0, 0], 'sens': 0.6})
                    acc, lat, wr = kb['judge'](r['events'], [0, 0], [(x, min(y, secs), pc2, mi2) for x, y, pc2, mi2 in bd], secs); L += lat
                print(f'cap {cap} pre {pre}: {L} mean {sum(L)/len(L):.1f}', flush=True)
        await b.close()
asyncio.run(main())
