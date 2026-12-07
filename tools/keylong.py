# The drone's ear after a long time: does it get slower? The same changes of key, after a short
# and after a long time playing; and a chain of changes over several minutes (time per change).
import asyncio, os, sys
sys.argv = sys.argv[:1]
import importlib.util
spec = importlib.util.spec_from_file_location('kb', '/home/claude/tools/keybench.py')
src = open('/home/claude/tools/keybench.py').read().split('async def main')[0]
kb = {}; exec(src, kb)
from playwright.async_api import async_playwright
async def main():
    sens = float(os.environ.get('SENS', '0.6'))
    pairs = [((2, False), (9, False)), ((0, False), (5, False)), ((7, False), (4, True)), ((10, False), (7, True))]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
        await pg.add_script_tag(content=open('/home/claude/tools/keyreal.js').read())
        for pre in [35, 240]:
            lats = []
            for i, (a, c) in enumerate(pairs):
                n, bd = kb['piece'](500 + i, [(a[0], a[1], pre), (c[0], c[1], 35)])
                secs = max(x[1] + x[2] for x in n) + 1.5
                r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': n, 'secs': secs, 'key': [a[0], int(a[1])], 'sens': sens})
                acc, lat, wrong = kb['judge'](r['events'], [a[0], int(a[1])], [(x, min(y, secs), pc, mi) for x, y, pc, mi in bd], secs)
                lats += lat; print(f'pre {pre}s  {a}->{c}  lat {lat} wrong {wrong}', flush=True)
            print(f'== after {pre}s: mean time to new key {sum(lats)/len(lats):.1f}s', flush=True)
        # a chain: 8 keys, 40 s each (about 5.5 minutes)
        keys = [(2, False), (9, False), (4, False), (9, False), (2, False), (7, False), (0, False), (5, False)]
        for seed in [700, 701]:
            n, bd = kb['piece'](seed, [(k[0], k[1], 40) for k in keys])
            secs = max(x[1] + x[2] for x in n) + 1.5
            r = await pg.evaluate("(o) => window.__keyReal(o)", {'notes': n, 'secs': secs, 'key': [2, 0], 'sens': sens})
            acc, lat, wrong = kb['judge'](r['events'], [2, 0], [(x, min(y, secs), pc, mi) for x, y, pc, mi in bd], secs)
            print(f'chain {seed}: time per change in order {lat}  wrong {wrong}', flush=True)
        await b.close()
asyncio.run(main())
