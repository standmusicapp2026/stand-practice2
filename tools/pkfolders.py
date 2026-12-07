import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1180,'height':820}, device_scale_factor=2)
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/real/muto/bwv1008-a4.pdf'])
        await pg.wait_for_timeout(9000)
        await J("const { db, setSetting } = await import('/js/db.js'); const s = await db.all('scores'); await setSetting('folders', [{ id: 'f1', name: 'Bach suites' }, { id: 'f2', name: 'Etudes' }]); s[0].folder = 'f1'; await db.put('scores', s[0]);")
        await J("const P = await import('/js/picker.js'); P.pickRegion(null, null, {}); await sleep(1200);")
        print(await J("const r = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.height), getComputedStyle(e).display]; }; return { picker: r('#picker'), head: r('.pk-head'), grid: r('.pk-grid'), top: r('#picker .review-top'), lib: r('#pkLib') }"))
        await pg.screenshot(path='/home/claude/shots/pk_lib.png')
        r1 = await J("return document.querySelectorAll('#pkLib .pk-cards .card:not(.pk-file)').length")
        # (the library's folders are folders in the picker: the top shows the folder and the loose score; opening it shows its score)
        await J("document.querySelectorAll('.tour').forEach((t) => t.remove()); [...document.querySelectorAll('#pkLib .card.folder')].find(c => c.textContent.includes('Bach')).click(); await sleep(300);")
        r2 = await J("return document.querySelectorAll('#pkLib .pk-cards .card:not(.pk-file):not(.folder)').length")
        await J("const i = document.querySelector('.pk-search input'); i.value = 'zzz'; i.dispatchEvent(new Event('input')); await sleep(200);")
        r3 = await J("return document.querySelectorAll('#pkLib .pk-cards .card:not(.pk-file)').length")
        print('all', r1, 'folder', r2, 'search zzz', r3); print('PASS' if r1 == 2 and r2 == 1 and r3 == 0 else 'FAIL')  # top: 1 folder + 1 loose score; in the folder: 1 score; search zzz: none; print(errs[:3]); await b.close()
asyncio.run(main())
