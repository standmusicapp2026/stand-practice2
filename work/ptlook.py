import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.add_init_script("window.__lang = 'pt-PT';"); await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(500);")
        print(await J("return [...document.querySelectorAll('.tile > span')].map((s) => [s.textContent, s.clientWidth, s.scrollWidth, s.parentElement.clientWidth, getComputedStyle(s).fontSize]).filter((x) => x[0].length > 9)"))
        await pg.screenshot(path=f'/home/claude/work/pt_home_{SIZE}.png')
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf']); await pg.wait_for_timeout(7000)
        await J("const m = await import('/js/db.js'); const all = await m.db.all('scores'); const st = await m.getSetting('sets', null); await m.setSetting('sets', [{ id: 's1', name: 'Recital de Natal com sonatas', items: all.map((s) => ({ sid: s.id, a: 1, b: 2 })) }]);")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('[data-hometab=sets]')?.click(); await sleep(800);")
        await pg.screenshot(path=f'/home/claude/work/pt_sets_{SIZE}.png')
        await b.close()
asyncio.run(main())
