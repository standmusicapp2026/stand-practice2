import asyncio, os, sys
src = open('/home/claude/tools/keybench.py').read().split('async def main')[0]
kb = {}; exec(src, kb)
from playwright.async_api import async_playwright
async def run(pg, notes, bounds, start, sens=0.6):
    secs = max(x[1] + x[2] for x in notes) + 1.5
    r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': notes, 'secs': secs, 'key': start, 'sens': sens})
    return kb['judge'](r['events'], start, [(x, min(y, secs), pc, mi) for x, y, pc, mi in bounds], secs)
async def main():
    targets = [(9, False), (5, False), (4, True), (7, True), (3, False)]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
        await pg.add_script_tag(content=open('/home/claude/tools/keyreal.js').read())
        # A: drone alone (no playing) for idle seconds, then a melody in another key
        for idle in [2, 300]:
            L = []
            for i, (pc, mi) in enumerate(targets):
                n, bd = kb['piece'](800 + i, [(pc, mi, 30)])
                n = [[m, t + idle, d, lv] for m, t, d, lv in n]; bd = [(a + idle, c + idle, q, w) for a, c, q, w in bd]
                acc, lat, wr = await run(pg, n, bd, [0, 0]); L += lat
            print(f'A idle {idle}s then play: times {L} mean {sum(L)/len(L):.1f}', flush=True)
        # B: play in C for pre seconds, pause 2.5 s, then another key
        for pre in [20, 240]:
            L = []
            for i, (pc, mi) in enumerate(targets):
                n1, b1 = kb['piece'](900 + i, [(0, False, pre)])
                t1 = max(x[1] + x[2] for x in n1) + 2.5
                n2, b2 = kb['piece'](950 + i, [(pc, mi, 30)])
                n = n1 + [[m, t + t1, d, lv] for m, t, d, lv in n2]
                bd = [(b1[0][0], t1, 0, False)] + [(a + t1, c + t1, q, w) for a, c, q, w in b2]
                acc, lat, wr = await run(pg, n, bd, [0, 0]); L += lat
            print(f'B play {pre}s, pause, new key: times {L} mean {sum(L)/len(L):.1f}', flush=True)
        await b.close()
asyncio.run(main())
