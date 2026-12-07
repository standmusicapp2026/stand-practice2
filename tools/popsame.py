# (popsame) Every panel opens in the same place: the top left under the top bars (right of the writing
# column when it is there), never at the bottom; the top right only when the top left would cover what
# is being changed. iPad and iPhone, both ways round, the column high and low.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
OPEN = {'#addPagePop': '#nbAddBtn', '#inkPop': '.ink-tool[data-tool="pen"]', '#eraserPop': '.ink-tool[data-tool="eraser"]', '#viewPop': '#hideInkBtn', '#zoomPop': '#zoomBtn'}
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadP', 'ipadL', 'iphone', 'iphoneL']:
            for low in ([False, True] if size.startswith('ipad') else [False]):
                b, pg, J = await start(p, t, size)
                if low:
                    g = await J("const r = document.querySelector('#railGrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
                    H = await J("return innerHeight")
                    await pg.mouse.move(*g); await pg.mouse.down(); await pg.mouse.move(g[0] + 10, H - 40, steps=12); await pg.mouse.up(); await pg.wait_for_timeout(400)
                tops = []
                for pop, btn in OPEN.items():
                    xy = await J("const b = [...document.querySelectorAll(a)].find((x) => x.offsetParent && x.getBoundingClientRect().width); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]", btn)
                    if not xy: continue
                    await J("for (const x of document.querySelectorAll('.ink-pop')) x.hidden = true; return 1")
                    await pg.mouse.click(*xy); await pg.wait_for_timeout(400)
                    f = await J("const p = document.querySelector(a); if (!p || p.hidden) return null; const r = p.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.bottom), innerHeight]", pop)
                    if f is None: await pg.mouse.click(*xy); await pg.wait_for_timeout(400); f = await J("const p = document.querySelector(a); if (!p || p.hidden) return null; const r = p.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.bottom), innerHeight]", pop)
                    if f is None: continue
                    tops.append((pop, f))
                    if pop == '#inkPop' or size == 'iphoneL': await pg.screenshot(path=SP + f'popsame_{size}_{int(low)}_{pop[1:]}.png')
                ts = set(x[1][1] for x in tops); ls = set(x[1][0] for x in tops)
                t.ok(len(tops) >= 3 and len(ts) == 1 and max(ts) < 160 and all(x[1][2] <= x[1][3] for x in tops), f'{size} low={low}: {len(tops)} panels, all at the same top {ts} and left {ls}')
                await b.close()
    t.done()
asyncio.run(main())
