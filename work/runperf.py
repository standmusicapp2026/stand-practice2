import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf', '/home/claude/fixtures/scan10.pdf']); await pg.wait_for_timeout(9000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((x) => x.id);")
        items = [{'sid': ids[0], 'a': 1, 'b': 4}, {'sid': ids[1], 'a': 2, 'b': 5}, {'sid': ids[2], 'a': 1, 'b': 3}]
        if os.environ.get('NORUN'): await J("window.__run.startRun('set', 'x', [a]); await sleep(3500); window.__run.endRun(); await sleep(1500);", {'sid': ids[1], 'a': 1, 'b': 12})
        else: await J("window.__run.startRun('set', 'Concert', a); await sleep(4000);", items)
        await J("window.__lt = []; const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }); try { po.observe({ type: 'longtask' }); } catch {}")
        out = []
        for k in range(12):
            ms = await J("const lab0 = document.querySelector('#pageLabel').textContent, t0 = performance.now(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); let t1 = null; while (performance.now() - t0 < 5000) { await new Promise((r) => requestAnimationFrame(r)); if (t1 === null && document.querySelector('#pageLabel').textContent !== lab0) t1 = performance.now(); if (t1 !== null && !window.__run.RUN.busy) break; } return Math.round((t1 ?? -1) - t0) + 'ms label, ' + Math.round(performance.now() - t0) + 'ms done';")
            await pg.wait_for_timeout(700)
            out.append(ms + ' | ' + await J("return document.querySelector('#pageLabel').textContent + ' piece ' + (window.__run.RUN.idx + 1) + ' run ' + window.__run.RUN.on"))
        r = {'out': out, 'lt': await J("return window.__lt")}
        for x in r['out']: print(x)
        print('long tasks', r['lt'])
        await b.close()
asyncio.run(main())
