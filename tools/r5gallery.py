# The Designs gallery by purpose: each of Concerts, Career, Practice and Teaching has its groups as
# chips (Programmes, Set lists, Concert diary…; CV and résumé, Auditions, Portfolios…), headings when
# all are shown, one group alone when a chip is tapped, and back to everything; the new pages are there;
# a portfolio of six pages lands as six pages; the slides as slides.
import asyncio, sys
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        await J("globalThis.__layGallery(); await sleep(900);")
        for cat, grp, key in [('concert', 'Set lists', 'ed3-setlist'), ('career', 'Portfolios', 'ed3-portfolio'), ('practice', 'Technique', 'ed3-technique'), ('teach', 'Student progress', 'ed3-progress')]:
            await J("document.querySelector('#lgCats button[data-cat=' + a + ']').click(); await sleep(500);", cat)
            chips = await J("return [...document.querySelectorAll('#lgFmt button')].map((b) => b.textContent)")
            heads = await J("return [...document.querySelectorAll('#lgGrid .lg-group span')].map((h) => h.textContent)")
            t.ok(grp in chips and len(heads) >= 3 and len(heads) == len(set(heads)), f'{cat}: chips {chips}, headings {heads}')
            await pg.screenshot(path=SHOTS + f'/gal_{cat}_{size}.png')
            await J("[...document.querySelectorAll('#lgFmt button')].find((b) => b.textContent === a).click(); await sleep(500);", grp)
            ks = await J("return [...document.querySelectorAll('#lgGrid .lg-card canvas')].map((c) => c.dataset.k)")
            t.ok(key in ks and not await J("return document.querySelectorAll('#lgGrid .lg-group').length"), f'{cat}/{grp}: {ks}')
            await J("document.querySelector('#lgFmt button').click(); await sleep(300);")
        # a portfolio, six pages
        n0 = len(await J("return window.__ed.sizes()"))
        await J("document.querySelector('#lgCats button[data-cat=career]').click(); await sleep(400); const c = [...document.querySelectorAll('#lgGrid .lg-card')].find((x) => x.querySelector('canvas').dataset.k === 'ed3-portfolio'); c.scrollIntoView(); c.click(); await sleep(800);")
        await pg.screenshot(path=SHOTS + f'/gal_prev_{size}.png')
        await J("document.querySelector('#lgUse').click(); await sleep(4000);")
        sz = await J("return window.__ed.sizes()")
        t.ok(len(sz) == n0 + 6, f'six pages added ({len(sz) - n0})')
        await J("globalThis.__layGallery(); await sleep(600); document.querySelector('#lgCats button[data-cat=career]').click(); await sleep(400); const c = [...document.querySelectorAll('#lgGrid .lg-card')].find((x) => x.querySelector('canvas').dataset.k === 'ed3-pfslides'); c.scrollIntoView(); c.click(); await sleep(800); document.querySelector('#lgUse').click(); await sleep(4000);")
        sz = await J("return window.__ed.sizes()")
        t.ok(len(sz) == n0 + 12 and all(abs(h / w - 9 / 16) < 0.01 for w, h in sz[-6:]), f'six slides added {sz[-6:]}')
        await pg.screenshot(path=SHOTS + f'/gal_slides_{size}.png')
        t.done(); await b.close()
asyncio.run(main())
