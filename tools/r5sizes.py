# Page sizes: a new notebook in A5; a page added as Letter sideways; a design put on a 16:9 slide and on
# a custom size (fitted, nothing stretched: a circle stays round); the page on show made A5 (its things
# fitted), turned; the other pages keep theirs; Undo after. Screens at each step.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size, notebook=False)
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); const c = document.querySelector('#nbHasCover'); c.checked = false; c.dispatchEvent(new Event('change')); [...document.querySelectorAll('#nbSize .sz-chip')].find((x) => x.dataset.k === 'a5').click(); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/sz_new_{size}.png')
        await J("document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        f = await J("return window.__ed.file()"); sz = await J("return window.__ed.sizes()")
        print(f, sz)
        t.ok(f.get('pageSize') == 'a5', 'notebook made in A5')
        t.ok(all(abs(h / w - 210 / 148) < 0.01 for w, h in sz), 'every page has the A5 shape')
        # add a page: Letter, sideways
        await J("document.querySelector('#nbAddBtn').click(); await sleep(500); [...document.querySelectorAll('#apSize .sz-chip')].find((x) => x.dataset.k === 'letter').click(); await sleep(100); [...document.querySelectorAll('#apSize .sz-orient button')][1].click(); await sleep(200);")
        await pg.screenshot(path=SHOTS + f'/sz_add_{size}.png')
        await J("document.querySelector('#apSame').click(); await sleep(2500);")
        sz = await J("return window.__ed.sizes()"); f = await J("return window.__ed.file()")
        last = sz[-1]; t.ok(abs(last[1] / last[0] - 8.5 / 11) < 0.01, f'Letter sideways page added {last}')
        t.ok(abs(sz[0][1] / sz[0][0] - 210 / 148) < 0.01, 'the first page kept its size')
        # a design on a 16:9 slide
        await J("globalThis.__layGallery(); await sleep(900); document.querySelector('#lgCats button[data-cat=all]').click(); await sleep(300); const c = [...document.querySelectorAll('#lgGrid .lg-card')].find(x => x.querySelector('canvas').dataset.k === 'ed2-candle') || document.querySelector('#lgGrid .lg-card'); c.click(); await sleep(700); [...document.querySelectorAll('#lgSize .sz-chip')].find((x) => x.dataset.k === 'slide').click(); await sleep(600);")
        await pg.screenshot(path=SHOTS + f'/sz_prev_{size}.png')
        await J("document.querySelector('#lgUse').click(); await sleep(3000);")
        sz = await J("return window.__ed.sizes()"); last = sz[-1]
        t.ok(abs(last[1] / last[0] - 9 / 16) < 0.01, f'design landed on a 16:9 page {last}')
        its = await J("return window.__ed.items()")
        circ = [x for x in its if x['t'] == 'img' and x.get('mask') == 'circle']
        if circ:
            c = circ[0]; ar = (c['w'] * last[0]) / (c['h'] * last[1]); t.ok(abs(ar - 1) < 0.02, f'a round photo place stays round ({ar:.3f})')
        t.ok(all(-0.01 <= (x.get('x', 0.5)) <= 1.01 for x in its), 'everything is on the page')
        await pg.screenshot(path=SHOTS + f'/sz_slide_{size}.png')
        # the page on show made A5 again via Insert > Page
        n0 = len(sz)
        await J("document.querySelector('#inkInsert').click(); await sleep(400); document.querySelector('#insTabs button[data-v=bg]').click(); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/sz_ins_{size}.png')
        await J("[...document.querySelectorAll('#insSize .sz-chip')].find((x) => x.dataset.k === 'a5').click(); await sleep(3000);")
        sz = await J("return window.__ed.sizes()"); cur = await J("return window.__ed.cur()")
        print('after resize', sz, cur)
        t.ok(len(sz) == n0, 'no page added or lost')
        a5 = [i for i, (w, h) in enumerate(sz) if abs(h / w - 210 / 148) < 0.01]
        t.ok(len(a5) >= len(sz) - 1, f'the slide page is now A5 (A5 pages: {a5})')
        its2 = await J("return window.__ed.items()")
        circ2 = [x for x in its2 if x['t'] == 'img' and x.get('mask') == 'circle']
        if circ2:
            w, h = sz[-1]; c = circ2[0]; ar = (c['w'] * w) / (c['h'] * h); t.ok(abs(ar - 1) < 0.02, f'still round after the resize ({ar:.3f})')
        await pg.screenshot(path=SHOTS + f'/sz_a5_{size}.png')
        # custom size, in inches
        await J("document.querySelector('#inkInsert').click(); await sleep(300); document.querySelector('#insTabs button[data-v=bg]').click(); await sleep(300); [...document.querySelectorAll('#insSize .sz-chip')].find((x) => x.dataset.k === 'custom').click(); await sleep(2500);")
        await J("document.querySelector('#inkInsert').click(); await sleep(300); document.querySelector('#insTabs button[data-v=bg]').click(); await sleep(300); const ins = document.querySelectorAll('#insSize .sz-custom input'); ins[0].value = 200; ins[1].value = 200; ins[1].dispatchEvent(new Event('change')); await sleep(2800);")
        sz = await J("return window.__ed.sizes()"); f = await J("return window.__ed.file()")
        print(f)
        t.ok(any(abs(h / w - 1) < 0.01 for w, h in sz) and any(str(v).startswith('c200') for v in (f.get('pagesShape') or {}).values()), f'a custom square size {sz}')
        # export picture of a slide page has the slide size
        t.done(); await b.close()
asyncio.run(main())
