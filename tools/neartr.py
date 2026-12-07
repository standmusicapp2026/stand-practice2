# (neartr) The Send panel and the nearby offer in Portuguese: every word on them translated.
import asyncio
from playwright.async_api import async_playwright
MOCK = "window.standCaps = { near: 1 }; window.__noTour = true; window.__lang = 'pt-PT'; window.webkit = { messageHandlers: { standNear: { postMessage: () => {} } } };"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width':1180,'height':820}, locale='pt-PT')).new_page(); await pg.add_init_script(MOCK)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(2000)
        await pg.evaluate("async () => { document.querySelector('#welGo')?.click(); await new Promise(r=>setTimeout(r,500)); document.querySelector('.tour-skip')?.click(); }")
        await pg.evaluate("async () => { const m = await import('/js/nearshare.js'); await m.openNearShare({}); await new Promise(r=>setTimeout(r,600)); window.standNear('peers', { list: [{ id: 'a', name: 'iPad da Ana', kind: 'iPad' }] }); }")
        await pg.wait_for_timeout(800)
        print(await pg.evaluate("document.querySelector('#panel-nearshare').innerText"))
        await pg.screenshot(path='/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/near_pt.png')
        await pg.evaluate("window.standNear('invite', { n: 'iPad da Ana', k: 'iPad', x: 'q', s: 2, t: 1, f: 0, b: 25000000 })")
        await pg.wait_for_timeout(600)
        print(await pg.evaluate("document.querySelector('.ask-back')?.innerText"))
        print('errors', errs)
        await b.close()
asyncio.run(main())
