# Two pages in one photo become two pages in the review; one page stays one. (#scanInput is the photo
# picker that opens the review.) The photos: made-up ones (an open book, two pages on a screen, a loose
# sheet) from /home/claude/scanlab/photos.
import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
CASES = [('/home/claude/scanlab/photos/002.jpg', 2, 'screen'), ('/home/claude/scanlab/photos/016.jpg', 2, 'book'), ('/home/claude/scanlab/photos/000.jpg', 1, 'sheet'), ('/home/claude/fixtures/photo.jpg', 1, 'photo')]
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, os.environ.get('SIZE', 'ipadP'), notebook=False)
        for f, want, kind in CASES:
            await pg.set_input_files('#scanInput', f); await pg.wait_for_timeout(9000)
            n = await J("return document.querySelectorAll('#revStrip .rev-thumb').length;")
            sub = await J("return document.querySelector('#revSub').textContent;")
            t.ok(n == want, f'{kind}: {n} page(s), want {want} ({sub})')
            await J("document.querySelector('#revCancel').click(); await sleep(500); document.querySelector('.dialog .danger, .dlg-ok, [data-ok]')?.click(); await sleep(600);")
            await J("if (!document.querySelector('#review').hidden) { const bs = [...document.querySelectorAll('button')].filter((x) => /discard/i.test(x.textContent) && x.offsetParent); bs[0]?.click(); await sleep(600); }")
        t.done(); await b.close()
asyncio.run(main())
