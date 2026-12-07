# (inkview) The eye in the writing tools: a short list — My markings, sets added, No markings. A new set
# starts clean (your own markings not shown) and what is written goes in it; choosing My markings shows
# yours and not the set; No markings shows the clean score and leaves writing; each score keeps its choice.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
FIX = '/home/claude/fixtures/imslp12.pdf'
INKPX = "const cs = [...document.querySelectorAll('.pg canvas.ink')].filter((c) => c.width && getComputedStyle(c).visibility !== 'hidden'); let n = 0; for (const c of cs) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 40) n++; } return n;"
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        await pg.set_input_files('#importInput', [FIX])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
        await pg.wait_for_timeout(800)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); document.querySelector('#inkBtn').click(); await sleep(700);")
        async def draw(y):
            await pg.mouse.move(300, y); await pg.mouse.down()
            for k in range(12): await pg.mouse.move(300 + k * 15, y + (k % 3) * 6)
            await pg.mouse.up(); await pg.wait_for_timeout(500)
        # (with a mouse the finger writes when finger writing is on)
        await J("if (!document.querySelector('#fingerBtn').classList.contains('on')) document.querySelector('#fingerBtn').click(); await sleep(200);")
        await draw(300)
        mine = await J(INKPX); t.ok(mine > 10, f'my marking drawn ({mine})')
        await J("document.querySelector('#hideInkBtn').click(); await sleep(400);")
        rows = await J("return [...document.querySelectorAll('#vwList .vw-row')].map((r) => r.textContent.trim() + (r.classList.contains('on') ? '*' : ''))")
        t.ok(rows == ['My markings*', 'No markings'], f'the list {rows}')
        await pg.screenshot(path=SP + 'inkview_pop.png')
        await J("document.querySelector('#vwName').value = 'Lesson'; document.querySelector('#vwNew').requestSubmit(); await sleep(700);")
        clean = await J(INKPX); t.ok(clean == 0, f'a new set starts clean ({clean})')
        await draw(420)
        les = await J(INKPX); t.ok(les > 10, f'written in Lesson ({les})')
        await J("document.querySelector('#hideInkBtn').click(); await sleep(300);")
        rows = await J("return [...document.querySelectorAll('#vwList .vw-row')].map((r) => r.textContent.trim() + (r.classList.contains('on') ? '*' : ''))")
        t.ok(rows == ['My markings', 'Lesson*', 'No markings'], f'the list with Lesson chosen {rows}')
        await pg.screenshot(path=SP + 'inkview_pop2.png')
        await J("[...document.querySelectorAll('#vwList .vw-pick')][0].click(); await sleep(700);")
        m2 = await J(INKPX); t.ok(abs(m2 - mine) < mine * 0.2, f'My markings: mine only again ({m2} vs {mine})')
        await J("document.querySelector('#hideInkBtn').click(); await sleep(300); [...document.querySelectorAll('#vwList .vw-pick')].pop().click(); await sleep(700);")
        st = await J("return [document.querySelector('.stage').classList.contains('hide-ink'), document.querySelector('#score').classList.contains('inking')]")
        t.ok(st[0] and not st[1], f'No markings: clean score, writing left {st}')
        # reopen: the choice is kept
        await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);")
        t.ok(await J("return document.querySelector('.stage').classList.contains('hide-ink')"), 'kept: still the clean score after reopening')
        await J("document.querySelector('#inkBtn').click(); await sleep(800);")
        m3 = await J(INKPX); t.ok(m3 > 10, f'writing again shows my markings ({m3})')
        await b.close()
    t.done()
asyncio.run(main())
