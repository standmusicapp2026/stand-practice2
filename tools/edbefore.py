# Pictures of the notebook editor as it is, through the UI only: a photo and two shapes on a page,
# a shape dragged near the middle (the guides) and the bars. OUT=prefix
import asyncio, os
from playwright.async_api import async_playwright
from edlib import new_page, Ed, PHOTO
OUT = os.environ.get('OUT', '/home/claude/shots/tools_before')
async def main():
    async with async_playwright() as p:
        for dev in os.environ.get('ONLY', 'ipadland').split(','):
            b, pg, ed, errs = await new_page(p, dev)
            await ed.open_notebook()
            await ed.J("document.querySelector('#inkInsert').click(); await sleep(300); document.querySelector('#insTabs [data-v=\"photos\"]')?.click(); await sleep(200);")
            await pg.set_input_files('#insFile', PHOTO); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f'{OUT}_{dev}_photo.png')
            for n in [2, 4]:
                await ed.J("document.querySelector('#inkInsert').click(); await sleep(300); document.querySelector('#insTabs [data-v=\"shapes\"]').click(); await sleep(300); document.querySelectorAll('#insShapes button')[arg].click(); await sleep(500);", n)
            r = await ed.J("const r = document.querySelector('.sel-box').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]")
            pr = await ed.J("const p = [...document.querySelectorAll('.pgi')].find(x => x.getBoundingClientRect().width > 0).getBoundingClientRect(); return [p.left, p.top, p.width, p.height]")
            tgt = (pr[0] + pr[2] * 0.52, pr[1] + pr[3] * 0.7)
            async def shot(): await pg.screenshot(path=f'{OUT}_{dev}_drag.png')
            await ed.drag(Ed.line(r, tgt), 'touch', hold_shot=shot)
            await pg.screenshot(path=f'{OUT}_{dev}_shape.png')
            print(dev, 'errors', errs[:3])
            await b.close()
asyncio.run(main())
