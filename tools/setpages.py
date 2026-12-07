# (setpages) Settings in sections: language and instrument first, the home screen tools, then a short
# list; each row opens its section (the same controls inside), Back returns. Pictures for the look, on
# the iPad and the iPhone; every control still answers (the colour, a switch, the tools).
import asyncio, sys
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
async def main():
    t = T()
    async with async_playwright() as p:
        for dev in ['ipadL', 'iphone']:
            b, pg, J = await start(p, t, dev, notebook=False)
            await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click(); document.querySelector('[data-panel=app]').click(); await sleep(700);")
            await pg.screenshot(path=SP + f'set_{dev}_1.png')
            rows = await J("return [...document.querySelectorAll('#panel-app .sx-main .sx-row')].filter((r) => r.offsetParent).map((r) => r.querySelector('.sx-lbl').textContent + '|' + (r.querySelector('.sx-val')?.textContent || ''))")
            print(dev, rows)
            t.ok(rows[0].startswith('Language') and rows[1].startswith('My instrument'), 'language and instrument first')
            await J("document.querySelector('#panel-app .panel-body').scrollTop = 9999; await sleep(300);")
            await pg.screenshot(path=SP + f'set_{dev}_2.png')
            # tools: take one away and put it back
            n0 = await J("return document.querySelectorAll('.ht-tool').length")
            await J("document.querySelector('.ht-tool').click(); await sleep(300);")
            n1 = await J("return [document.querySelectorAll('.ht-tool').length, document.querySelectorAll('.ht-add').length]")
            await J("document.querySelector('.ht-add').click(); await sleep(300);")
            t.ok(n1[0] == n0 - 1 and await J("return document.querySelectorAll('.ht-tool').length") == n0, f'a tool taken away and put back {n0} {n1}')
            # look: colour
            await J("[...document.querySelectorAll('#panel-app .sx-row')].find((r) => /Appearance/.test(r.textContent)).click(); await sleep(400);")
            await pg.screenshot(path=SP + f'set_{dev}_look.png')
            await J("document.querySelector('#accentSeg [data-accent=black]').click(); await sleep(300); document.querySelector('.sx-back').click(); await sleep(300);")
            v = await J("return [...document.querySelectorAll('#panel-app .sx-row')].find((r) => /Appearance/.test(r.textContent)).querySelector('.sx-val').textContent")
            t.ok(v.startswith('Black'), f'the colour chosen shows in the list ({v})')
            await J("document.querySelector('#accentSeg [data-accent=blue]').click();")
            # turning pages
            if dev == 'ipadL':
                await J("[...document.querySelectorAll('#panel-app .sx-row')].find((r) => /Turning pages/.test(r.textContent)).click(); await sleep(400);")
                await pg.screenshot(path=SP + f'set_{dev}_turn.png')
                look = await J("return !!document.querySelector('#winkLook').closest('label').offsetParent")
                t.ok(not look, 'no "Only while I look at the iPad" choice')
                await J("document.querySelector('.sx-back').click(); await sleep(300);")
                for name in ['Help and support', 'About Stand', 'iPad and iPhone', 'Sound and Bluetooth']:
                    await J("[...document.querySelectorAll('#panel-app .sx-row')].find((r) => r.querySelector('.sx-lbl').textContent === a).click(); await sleep(400);", name)
                    await pg.screenshot(path=SP + f'set_{dev}_{name.split()[0].lower()}.png')
                    await J("document.querySelector('.sx-back').click(); await sleep(300);")
            # reopening shows the main list
            await J("document.querySelector('#panel-app [data-close]').click(); await sleep(300); document.querySelector('[data-panel=app]').click(); await sleep(500);")
            t.ok(await J("return !document.querySelector('#panel-app .sx-main').hidden"), 'opens on the main list')
            await b.close()
    t.done()
asyncio.run(main())
