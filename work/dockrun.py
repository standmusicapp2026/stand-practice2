import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf']); await pg.wait_for_timeout(8000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((x) => x.id);")
        await J("window.__run.startRun('set', 'Concert', a); await sleep(3500);", [{'sid': ids[0], 'a': 1, 'b': 2}, {'sid': ids[1], 'a': 1, 'b': 2}])
        await J("document.querySelector('#metroPill').hidden = false; await sleep(800);")
        r = await J("const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }; return { run: q('#runPill'), dock: [...document.querySelectorAll('#dock > *')].filter((e) => !e.hidden && e.offsetHeight).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }), H: innerHeight };")
        print(r)
        await pg.screenshot(path=f'/home/claude/work/dockrun_{SIZE}.png')
        await b.close()
asyncio.run(main())
