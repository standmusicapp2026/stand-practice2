import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1180,'height':820})
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(2500)
        for i in range(5):
            await pg.screenshot(path=f'/home/claude/shots/wel{i}.png')
            ok = await pg.evaluate("() => { const b = [...document.querySelectorAll('#welcome button')].find(x => /next|continue|start|go on|begin/i.test(x.textContent) && x.offsetParent); if (b) { b.click(); return b.textContent.trim(); } const g = document.querySelector('#welNext, .wel-next'); if (g && g.offsetParent) { g.click(); return 'next'; } return null; }")
            print(i, ok); await pg.wait_for_timeout(1800)
            if not ok: break
        await b.close()
asyncio.run(main())
