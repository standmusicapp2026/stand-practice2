# The user's own photos through the whole review (as the app shows and keeps them): each page rendered
# as kept, saved as PNG. PORT picks the app (8836 new, 8838 as it was). OUT folder.
import asyncio, os, base64
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
OUTD = os.environ.get('OUT', '/home/claude/work/rev'); os.makedirs(OUTD, exist_ok=True)
FILES = os.environ.get('FILES', '/home/claude/scanlab/in/spread_sarabande.jpg,/home/claude/scanlab/in/closeup_schumann.jpg').split(',')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, 'ipadP', notebook=False)
        for f in FILES:
            await pg.set_input_files('#scanInput', f); await pg.wait_for_timeout(12000)
            # the pages as they are kept (the review's own renderer, at the size it keeps)
            urls = await J("const R = await import('/js/review.js'); return null;")
            n = await J("return document.querySelectorAll('#revStrip .rev-thumb').length;")
            for k in range(n):
                await J("document.querySelectorAll('#revStrip .rev-thumb')[a].click(); await sleep(4500);", k)
                u = await J("return document.querySelector('#revCanvas').toDataURL('image/png');")
                open(f"{OUTD}/{os.path.basename(f).split('.')[0]}_{k}.png", 'wb').write(base64.b64decode(u.split(',')[1]))
            print(os.path.basename(f), n, 'page(s)', flush=True)
            await J("const bs = [...document.querySelectorAll('#revCancel')]; bs[0]?.click(); await sleep(600); const d = [...document.querySelectorAll('button')].filter((x) => /discard/i.test(x.textContent) && x.offsetParent); d[0]?.click(); await sleep(600);")
        print('errors', t.errs[:3]); await b.close()
asyncio.run(main())
