import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf']); await pg.wait_for_timeout(8000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((x) => x.id);")
        items = [{'sid': ids[0], 'orig': 1, 'name': 'A'}, {'sid': ids[0], 'orig': 3, 'name': 'B'}, {'sid': ids[1], 'orig': 0, 'name': 'C'}, {'sid': ids[1], 'orig': 2, 'name': 'D'}, {'sid': ids[0], 'orig': 5, 'name': 'E'}]
        await J("window.__run.startRun('study', 'Practice session', a); await sleep(3500); document.querySelector('#score').classList.remove('chrome-off'); await sleep(500);", items)
        r = await J("const r = document.querySelector('#pageRange'); return { max: r.max, v: r.value, dots: [...document.querySelectorAll('#bmDots .bm-dot')].map((d) => d.style.getPropertyValue('--f')), hid: document.querySelector('#pageScrub').hidden, box: JSON.stringify(document.querySelector('#pageScrub').getBoundingClientRect()) };")
        print(r)
        await pg.screenshot(path=f'/home/claude/work/studybar_{SIZE}.png')
        await b.close()
asyncio.run(main())
