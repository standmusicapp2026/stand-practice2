# (railmin) The folded pill is dragged by any part of it (the tool too), the same as the open column:
# a drag moves it and leaves it folded; a tap opens it. Pictures of the pill for the look.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
R = "const b = document.querySelector('#inkbar').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]"
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL')
        g = await J("const r = document.querySelector('#railGrip').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
        await pg.mouse.click(*g); await pg.wait_for_timeout(700)
        r = await J(R); t.ok(await J("return document.querySelector('#score').classList.contains('rail-min')"), f'folded {r}')
        await pg.screenshot(path=SP + 'railmin_pill.png', clip={'x': r[0] - 20, 'y': r[1] - 20, 'width': r[2] + 40, 'height': r[3] + 40})
        tb = await J("const b = document.querySelector('#inkbar .ink-tool.on').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
        await pg.mouse.move(*tb); await pg.mouse.down(); await pg.mouse.move(tb[0] + 300, tb[1] + 150, steps=12); await pg.mouse.up(); await pg.wait_for_timeout(500)
        r2 = await J(R)
        t.ok(abs(r2[0] - r[0] - 300) < 25 and abs(r2[1] - r[1] - 150) < 25, f'dragged by the tool in the pill {r} -> {r2}')
        t.ok(await J("return document.querySelector('#score').classList.contains('rail-min')"), 'still folded after the drag')
        # touch drag on the pill
        if BR != 'chromium': await b.close(); t.done(); return
        cdp = await pg.context.new_cdp_session(pg)
        async def touch(kind, x, y): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': ([{'x': x, 'y': y}] if kind != 'touchEnd' else [])})
        tb = await J("const b = document.querySelector('#inkbar .ink-tool.on').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
        await touch('touchStart', *tb)
        for k in range(1, 11): await touch('touchMove', tb[0] - 20 * k, tb[1]); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(500)
        r3 = await J(R)
        t.ok(abs(r3[0] - (r2[0] - 200)) < 25 and await J("return document.querySelector('#score').classList.contains('rail-min')"), f'touch drag on the pill moves it, folded {r3}')
        tb = await J("const b = document.querySelector('#inkbar .ink-tool.on').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]")
        await pg.mouse.click(*tb); await pg.wait_for_timeout(700)
        t.ok(not await J("return document.querySelector('#score').classList.contains('rail-min')"), 'a tap opens it')
        await b.close()
    t.done()
asyncio.run(main())
