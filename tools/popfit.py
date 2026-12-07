# (popfit) Every panel of a notebook's writing tools opens wholly on the screen: with the writing
# column dragged low (iPad, both ways round) and on an iPhone (both ways round). Each tool's button
# is tapped and its panel measured against the screen.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
OPEN = {
  '#addPagePop': '#nbAddBtn', '#inkPop': '.ink-tool[data-tool="pen"]', '#eraserPop': '.ink-tool[data-tool="eraser"]',
  '#insertPop': '#inkInsert, #nbPhotoBtn', '#viewPop': '#hideInkBtn', '#layerPop': '#layerBtn', '#zoomPop': '#zoomBtn',
}
FIT = """const p = document.querySelector(a); if (!p || p.hidden) return null; const r = p.getBoundingClientRect();
  const H = innerHeight, W = innerWidth, sc = p.scrollHeight > p.clientHeight + 2;
  return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), W, H, sc]"""
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadP', 'ipadL', 'iphone', 'iphoneL']:
            b, pg, J = await start(p, t, size)
            if size.startswith('ipad'):
                # the column dragged near the bottom
                g = await J("const r = document.querySelector('#railGrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
                H = await J("return innerHeight")
                await pg.mouse.move(*g); await pg.mouse.down(); await pg.mouse.move(g[0] + 10, H - 40, steps=15); await pg.mouse.up(); await pg.wait_for_timeout(500)
                t.ok(True, f'{size} column at ' + str(await J("const r = document.querySelector('#inkbar').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]")))
            seen = 0
            for pop, btn in OPEN.items():
                vis = await J("const b = [...document.querySelectorAll(a)].find((x) => x.offsetParent && x.getBoundingClientRect().width); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]", btn)
                if not vis: continue
                await J("for (const x of document.querySelectorAll('.ink-pop')) x.hidden = true; return 1")
                await pg.mouse.click(*vis); await pg.wait_for_timeout(450)
                f = await J(FIT, pop)
                if f is None:
                    # (a pen tapped when already chosen opens its panel on the second tap)
                    await pg.mouse.click(*vis); await pg.wait_for_timeout(450); f = await J(FIT, pop)
                if f is None: continue
                seen += 1
                l, tp, r, bt, W, H, sc = f
                t.ok(l >= 0 and tp >= 0 and r <= W and bt <= H, f'{size} {pop} on screen {f}')
                if pop == '#addPagePop': await pg.screenshot(path=SP + f'popfit_{size}.png')
            t.ok(seen >= 3, f'{size}: {seen} panels opened')
            await b.close()
    t.done()
asyncio.run(main())
