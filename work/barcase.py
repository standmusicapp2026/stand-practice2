import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf']); await pg.wait_for_timeout(8000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((x) => x.id);")
        items = [{'sid': ids[0], 'a': 3, 'b': 3}, {'sid': ids[1], 'a': 4, 'b': 4}]
        await J("const m = await import('/js/db.js'); await m.setSetting('sets', [{ id: 's1', name: 'Bach e Grieg', items: a }]);", items)
        await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('[data-hometab=sets]').click(); await sleep(600); document.querySelector('#setList .btn.primary').click(); await sleep(4000);")
        st = lambda: J("const r = document.querySelector('#pageRange'); return { v: r.value, max: r.max, dots: document.querySelectorAll('#bmDots .bm-dot').length, lab: document.querySelector('#pageLabel').textContent, idx: window.__run.RUN.idx, hid: document.querySelector('#pageScrub').hidden };")
        print('start', await st())
        # drag with the mouse to the end of the bar
        bb = await J("const r = document.querySelector('#pageRange').getBoundingClientRect(); return [r.left, r.top, r.width, r.height];")
        await J("document.querySelector('#score').classList.remove('chrome-off');")
        cdp = await pg.context.new_cdp_session(pg)
        y = bb[1] + bb[3] / 2; x0 = bb[0] + 13; x1 = bb[0] + bb[2] - 13
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
        for k in range(1, 13):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / 12, 'y': y}]}); await pg.wait_for_timeout(40)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(4000)
        print('after drag', await st())
        await pg.screenshot(path=f'/home/claude/work/barcase_{SIZE}.png')
        await b.close()
asyncio.run(main())
