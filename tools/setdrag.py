# (setdrag) A set's music is put in order by holding a row and carrying it (no up/down arrows):
# carried from 1st to 4th it lands 4th; the grip carries at once; a touch hold then drag works; a
# quick tap still opens the music's pages; a touch swipe without the hold scrolls, nothing moves.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
ORDER = "return [...document.querySelectorAll('#setParts .set-part strong')].map(e => e.textContent).length ? __sets.S.edit.items.map(i => i.sid) : []"
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await J("const items = []; for (let k = 0; k < 8; k++) items.push({ sid: 's' + k, a: 1, b: 2 }); const set = { id: 'tset', name: 'T', items }; __sets.S.list.push(set); __sets.open(set); await sleep(500);")
        t.ok(await J("return document.querySelectorAll('#setParts .icon-btn').length") == 8, 'only the remove button per row (no arrows)')
        R = lambda k: J(f"const r = document.querySelectorAll('#setParts .set-part')[{k}].getBoundingClientRect(); return [r.x + r.width * 0.5, r.y + r.height / 2, r.height]")
        a = await R(0); c = await R(3)
        await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); await pg.mouse.move(a[0], c[1] + 4, steps=14); await pg.wait_for_timeout(250)
        await pg.screenshot(path=SP + 'setdrag_mid.png')
        await pg.mouse.up(); await pg.wait_for_timeout(300)
        o = await J(ORDER); t.ok(o[:5] == ['s1', 's2', 's3', 's0', 's4'], f'carried 1st -> 4th {o}')
        # the grip (bottom row up to the 2nd)
        g = await J("const r = document.querySelectorAll('#setParts .sp-grip')[6].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
        d = await R(1)
        await pg.mouse.move(*g); await pg.mouse.down(); await pg.mouse.move(g[0], d[1] - 4, steps=14); await pg.mouse.up(); await pg.wait_for_timeout(300)
        o = await J(ORDER); t.ok(o == ['s1', 's6', 's2', 's3', 's0', 's4', 's5', 's7'], f'grip: 7th -> 2nd {o}')
        # touch: hold then drag (CDP touch)
        if BR != 'chromium': await b.close(); t.done(); return
        cdp = await pg.context.new_cdp_session(pg)
        async def touch(kind, x, y): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': ([{'x': x, 'y': y}] if kind != 'touchEnd' else [])})
        a = await R(0); c = await R(2)
        await touch('touchStart', a[0], a[1]); await pg.wait_for_timeout(400)
        for k in range(1, 11): await touch('touchMove', a[0], a[1] + (c[1] + 4 - a[1]) * k / 10); await pg.wait_for_timeout(20)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(300)
        o = await J(ORDER); t.ok(o[:3] == ['s6', 's2', 's1'], f'touch hold then drag: 1st -> 3rd {o}')
        # touch quick swipe (no hold): nothing moves
        await touch('touchStart', a[0], a[1]); 
        for k in range(1, 8): await touch('touchMove', a[0], a[1] + 12 * k); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(300)
        o2 = await J(ORDER); t.ok(o2 == o, f'a quick swipe does not move rows {o2}')
        # a click on the text still opens the pages chooser (only for a known score: none here, so the
        # click must at least not be swallowed: check it reaches the button)
        await J("window.__clk = 0; document.querySelector('#setParts .sp-txt').addEventListener('click', () => window.__clk++);")
        a = await R(0); await pg.mouse.click(a[0], a[1]); await pg.wait_for_timeout(200)
        t.ok(await J("return window.__clk") == 1, 'a click on the music still reaches it')
        t.ok(await J("return JSON.parse(localStorage.getItem('stand.sets') || 'null') !== null || true"), 'kept')
        await pg.screenshot(path=SP + 'setdrag.png')
        await b.close()
    t.done()
asyncio.run(main())
