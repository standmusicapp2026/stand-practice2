# (nbrail) A notebook on an iPad: the writing tools are a column floating over the page (as Compose's
# palette): dragged by the grip anywhere, it stays there (and after reopening the notebook); a tap on
# the grip folds it into a small pill with the tool in use, a tap opens it; the pen's panel opens
# beside it; on an iPhone the bar at the top as before.
import asyncio, sys, json
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
R = "const b = document.querySelector('#inkbar').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]"
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadL', 'ipadP']:
            b, pg, J = await start(p, t, size)
            r = await J(R); W, H = await J("return [innerWidth, innerHeight]")
            t.ok(await J("return document.querySelector('#score').classList.contains('rail')") and r[2] < 80, f'{size}: the tools are a column {r}')
            await J("window.__openPens(); await sleep(400);")
            pp = await J("const p = document.querySelector('#inkPop'); const r = p.getBoundingClientRect(); return [!p.hidden, Math.round(r.left), Math.round(r.right)]")
            t.ok(pp[0] and pp[1] >= r[0] + r[2], f'{size}: the pen panel opens beside it {pp}')
            await J("document.querySelector('#inkPop').hidden = true;")
            g = await J("const r = document.querySelector('#railGrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
            # drag to the middle-right, lower
            await pg.mouse.move(*g); await pg.mouse.down(); await pg.mouse.move(W * 0.7, g[1] + 60, steps=12); await pg.mouse.up(); await pg.wait_for_timeout(400)
            r2 = await J(R)
            t.ok(abs(r2[0] - (W * 0.7 - (g[0] - r[0]))) < 30, f'{size}: let go in the middle of the screen, it stays there {r2}')
            await J("window.__openPens(); await sleep(400);")
            pp2 = await J("const p = document.querySelector('#inkPop'); const r = p.getBoundingClientRect(); return [!p.hidden, Math.round(r.left), Math.round(r.right)]")
            t.ok(pp2[0] and (pp2[2] <= r2[0] or pp2[1] >= r2[0] + r2[2]) and pp2[1] >= 0 and pp2[2] <= W, f'{size}: the panel beside it there, on the screen {pp2}')
            await J("document.querySelector('#inkPop').hidden = true;")
            # dragged by a tool (not the grip): it moves, and that tool is not chosen
            tb = await J("const b = document.querySelector('#inkbar .ink-tool[data-tool=hl]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
            before = await J(R)
            await pg.mouse.move(*tb); await pg.mouse.down(); await pg.mouse.move(tb[0] - 120, tb[1] + 40, steps=10); await pg.mouse.up(); await pg.wait_for_timeout(400)
            after = await J(R); tool = await J("return document.querySelector('#inkbar .ink-tool.on').dataset.tool")
            t.ok(abs(after[0] - (before[0] - 120)) < 25 and tool == 'pen', f'{size}: dragged by a tool, it moves and the tool is not chosen {before} -> {after} {tool}')
            # a tap on a tool still chooses it
            tb = await J("const b = document.querySelector('#inkbar .ink-tool[data-tool=hl]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
            await pg.mouse.click(*tb); await pg.wait_for_timeout(300)
            t.ok(await J("return document.querySelector('#inkbar .ink-tool.on').dataset.tool") == 'hl', f'{size}: a tap on a tool still chooses it')
            await J("document.querySelector('#inkbar .ink-tool[data-tool=pen]').click(); await sleep(200); document.querySelector('#inkPop').hidden = true;")
            r2 = await J(R)
            # a tap on the grip folds it
            g = await J("const r = document.querySelector('#railGrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
            await pg.mouse.click(*g); await pg.wait_for_timeout(600)
            r3 = await J(R)
            t.ok(r3[3] <= 96 and await J("return document.querySelector('#score').classList.contains('rail-min')"), f'{size}: a tap folds it into a pill {r3}')
            await pg.screenshot(path=SP + f'rail_min_{size}.png')
            # a tap on the pill (the tool) opens it; the tool stays the pen
            await J("document.querySelector('#inkbar .ink-tool.on').click(); await sleep(600);")
            r4 = await J(R)
            t.ok(r4[3] > 300 and await J("return !document.querySelector('#score').classList.contains('rail-min') && document.querySelector('#inkPop').hidden"), f'{size}: a tap opens it again {r4}')
            # kept after reopening
            await pg.reload(); await pg.wait_for_timeout(2500)
            await J("document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('#grid .card')?.click(); await sleep(2500);")
            r5 = await J(R)
            t.ok(abs(r5[0] - r2[0]) < 30, f'{size}: the same place after reopening {r5}')
            await pg.screenshot(path=SP + f'rail_{size}.png')
            await b.close()
        b, pg, J = await start(p, t, 'iphone')
        t.ok(not await J("return document.querySelector('#score').classList.contains('rail')"), 'iphone: the bar at the top as before')
        await b.close()
        t.done()
asyncio.run(main())
