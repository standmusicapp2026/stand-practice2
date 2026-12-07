# (apthumbs) Add a page, in a design: the pictures of Dots, Graph paper, Staves are light (not dark, not
# striped) — the mean brightness of each picture; and a screenshot.
import asyncio, sys, json, os
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1200); document.querySelector('#nbKind [data-v=design]').click(); await sleep(1500); document.querySelectorAll('#lgGrid .lg-card')[+(window.__card ?? 0)].click(); await sleep(1200); document.querySelector('#lgUse').click(); await sleep(3500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        ks = await J("return window.__layouts ? 1 : 0")
        r = await J("""const L = (await import('/js/main.js').catch(() => null)); return null;""")
        # a design: from the Designs gallery, the first one
        await J("document.querySelector('#nbAddBtn').click(); await sleep(1500);")
        r = await J("""return [...document.querySelectorAll('.ap-design button')].map((b) => { const c = b.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i+1] + d[i+2]) / 3; return [b.textContent.trim(), Math.round(s / (d.length / 4)), c.width]; })""")
        print(json.dumps(r))
        bx = await J("const r = document.querySelector('#apDesign').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]"); await pg.screenshot(path=SP + 'apthumbs_' + os.environ.get('TAG','x') + '.png', clip={'x': bx[0], 'y': bx[1], 'width': bx[2], 'height': min(bx[3], 400)})
        dark = [x for x in r if x[0] in ('Dots', 'Graph paper', 'Staves', 'Staves and lines') and x[1] < 185]
        t.ok(r and not dark, f'the paper pictures are light {dark}')
        t.done(); await b.close()
asyncio.run(main())
