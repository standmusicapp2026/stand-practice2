# (tblive) Typing in a text box with the page zoomed in (the sharp markings layer showing): each letter
# typed shows at once and a letter rubbed out goes at once, on what is on the screen — not only when
# the box is left. Compares the screen where the box is, after typing, after deleting.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
async def main():
    t = T()
    async with async_playwright() as p:
        for z in [1, 2]:
            b, pg, J = await start(p, t, 'ipadL')
            if z > 1: await J("window.__ed.zoomTo(a); await sleep(1200);", z)
            await J("window.__tb.add('body', ''); await sleep(500);")
            box = await J("const r = window.__tb.edit.ta.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]")
            await pg.keyboard.type('Hello', delay=40); await pg.wait_for_timeout(500)
            on = await J("return !document.querySelector('.ink-over')?.hidden && document.body.classList.contains('ink-over-on')")
            clip = {'x': box[0], 'y': box[1] - 10, 'width': max(200, box[2]), 'height': box[3] + 60}
            a1 = await pg.screenshot(clip=clip)
            await pg.keyboard.type(' world, more words', delay=40); await pg.wait_for_timeout(500)
            a2 = await pg.screenshot(clip=clip, path=SP + f'tblive_{z}.png')
            for _ in range(18): await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(30)
            await pg.wait_for_timeout(500)
            a3 = await pg.screenshot(clip=clip)
            from PIL import Image, ImageChops; import io
            I = lambda x: Image.open(io.BytesIO(x)).convert('L')
            d12 = ImageChops.difference(I(a1), I(a2)).getbbox(); d13 = ImageChops.difference(I(a1), I(a3)).getbbox()
            t.ok(d12 is not None, f'zoom {z} (sharp layer on: {on}): typed words show at once {d12}')
            t.ok(d13 is None or (d13[2] - d13[0]) * (d13[3] - d13[1]) < 60, f'zoom {z}: rubbed out, back to "Hello" at once {d13}')
            await J("window.__tb.finish(); await sleep(500);")
            await b.close()
    t.done()
asyncio.run(main())
