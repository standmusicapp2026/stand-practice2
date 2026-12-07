# (penmid) A score with the writing tools on, the top bar gone (a tap / ten seconds): pictures, and
# where the writing tools are; on both builds (PORT).
import asyncio, os
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
FIX = '/home/claude/fixtures/imslp12.pdf'
async def main():
    t = T()
    async with async_playwright() as p:
        for dev in ['ipadL', 'ipadP']:
            b, pg, J = await start(p, t, dev, notebook=False)
            await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
            await pg.set_input_files('#importInput', [FIX])
            await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
            await pg.wait_for_timeout(800)
            await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); document.querySelector('#inkBtn').click(); await sleep(800);")
            await pg.screenshot(path=SP + f'pen_{os.environ.get("PORT")}_{dev}_a.png')
            await pg.mouse.click(600 if dev == 'ipadL' else 400, 500); await pg.wait_for_timeout(1200)
            await pg.screenshot(path=SP + f'pen_{os.environ.get("PORT")}_{dev}_b.png')
            print(dev, await J("const b = document.querySelector('#inkbar').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height), document.querySelector('#score').className]"))
            await b.close()
asyncio.run(main())
