# (inkaside) Writing on a score: a tap in the middle sends the tools aside and the bar at the top
# with them (only the pen, at the very top, centred); the pen brings both back; a tap near the top
# too. After a notebook (its tools a column dragged to the left), a score's pen is still centred.
# A two-finger tap on a score opens the writing tools.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
FIX = '/home/claude/fixtures/imslp12.pdf'
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        await pg.set_input_files('#importInput', [FIX])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
        await pg.wait_for_timeout(800)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);")
        # two-finger tap opens the writing tools
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 560, 'y': 400, 'id': 1}, {'x': 640, 'y': 420, 'id': 2}]})
        await pg.wait_for_timeout(90)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await pg.wait_for_timeout(700)
        t.ok(await J("return document.querySelector('#score').classList.contains('inking') || !document.querySelector('#inkbar').hidden"), 'a two-finger tap opens the writing tools')
        # pretend the rail placed the pen at the left earlier (a notebook): a score clears it
        await J("const tb = document.querySelector('#inkTab'); tb.style.left = '30px'; tb.style.top = '400px'; window.__ed?.syncRail?.();")
        await pg.mouse.click(590, 420); await pg.wait_for_timeout(800)
        st = await J("const tb = document.querySelector('#inkTab').getBoundingClientRect(); return [document.querySelector('#score').classList.contains('chrome-off'), document.querySelector('#inkbar').classList.contains('away'), Math.round(tb.left + tb.width / 2), Math.round(tb.top), !document.querySelector('#inkTab').hidden]")
        await pg.screenshot(path=SP + 'inkaside.png')
        t.ok(st[0] and st[1] and st[4], f'a tap in the middle: tools and top bar aside, the pen shows {st}')
        t.ok(abs(st[2] - 590) < 4 and st[3] < 30, f'the pen centred at the very top {st}')
        await J("document.querySelector('#inkTab').click(); await sleep(600);")
        st = await J("return [document.querySelector('#score').classList.contains('chrome-off'), document.querySelector('#inkbar').classList.contains('away')]")
        t.ok(st == [False, False], f'the pen brings both back {st}')
        await b.close()
    t.done()
asyncio.run(main())
