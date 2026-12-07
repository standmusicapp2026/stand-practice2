# Folders inside folders (one level): made inside a folder, shown lighter in it, scores moved in,
# counted in the folder above, Back goes up a level, deleting one puts its scores in the folder above.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820})
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/scan10.pdf'])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 2", timeout=90000); await pg.wait_for_timeout(2000)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const { db } = await import('/js/db.js'); " + js + " }")
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ') + m); ok = ok and c
        sid = await J("return document.querySelector('#grid .card:not(.folder)').dataset.sid")
        await J("document.querySelector('#libNewFolder, #newFolder').click(); await sleep(400); document.querySelector('#folderName').value = 'Bach'; document.querySelector('#folderSave').click(); await sleep(600);")
        await J("document.querySelector('#libNewFolder, #newFolder').click(); await sleep(400); document.querySelector('#folderName').value = 'Suites'; document.querySelector('#folderSave').click(); await sleep(600);")
        chk(await J("return document.querySelector('#folderTitle').textContent") == 'Bach › Suites', 'a folder made inside a folder')
        await J("document.querySelector('#folderBack').click(); await sleep(400);")
        chk(await J("return document.querySelector('#folderTitle').textContent") == 'Bach', 'Back goes up to the folder above')
        chk(await J("return document.querySelectorAll('#grid .card.folder.sub').length") == 1, 'shown in it, lighter')
        await J("document.querySelector('#folderBack').click(); await sleep(400);")
        chk(await J("return [...document.querySelectorAll('#grid .card.folder')].map(c => c.querySelector('.ttl').textContent).join()") == 'Bach', 'the library shows only the folder above')
        await J(f"document.querySelector('#libSelect, #selectBtn, [data-act=select]')?.click(); await sleep(200);")
        await J(f"const S = await import('/js/main.js').catch(() => null); void S;")
        # move the score into the folder inside with the Move sheet
        await J(f"document.querySelector('#libEdit, #libSelectBtn')?.click(); await sleep(300);")
        moved = await J(f"const c = document.querySelector('.card[data-sid=\"{sid}\"]'); c.click(); await sleep(300); document.querySelector('#libMove').click(); await sleep(500); const rows = [...document.querySelectorAll('#folderPick .folder-row')].map(b => b.textContent); [...document.querySelectorAll('#folderPick .folder-row')].find(b => b.textContent === 'Bach › Suites')?.click(); await sleep(800); return rows;")
        chk('Bach › Suites' in moved, f'the Move sheet shows it as Bach › Suites {moved}')
        cnt = await J("return document.querySelector('#grid .card.folder .folder-count').textContent")
        chk(cnt == '1', f'the folder above counts the scores inside ({cnt})')
        # delete the inner folder: its score goes to Bach
        await J("document.querySelector('#grid .card.folder').click(); await sleep(400); document.querySelector('#grid .card.folder.sub').click(); await sleep(400); document.querySelector('#folderRename').click(); await sleep(400); document.querySelector('#folderDelete').click(); document.querySelector('#folderDelete').click(); await sleep(800);")
        fid = await J(f"return (await db.get('scores', '{sid}')).folder || ''")
        name = await J(f"return (await import('/js/db.js')).db && document.querySelector('#folderTitle').textContent")
        chk(name == 'Bach' and fid != '', f'deleted: back in the folder above, the score with it ({name})')
        # the way it is done at home: inside a folder, Select a score, New folder -> a folder inside
        await J("document.querySelector('#folderBack').click(); await sleep(300);")
        await J("document.querySelector('#folderNew').click(); await sleep(400); document.querySelector('#folderName').value = 'Cello'; document.querySelector('#folderSave').click(); await sleep(600);")
        chk(await J("return document.querySelector('#folderTitle').textContent") == 'Cello', 'New folder at home still a folder at home')
        await J("document.querySelector('#folderBack').click(); await sleep(300); [...document.querySelectorAll('#grid .card.folder')].find(c => c.querySelector('.ttl').textContent === 'Bach').click(); await sleep(400);")
        vis = await J("return !document.querySelector('#folderNew').hidden")
        chk(vis, 'a New folder button inside a folder')
        n0 = await J("return document.querySelectorAll('#grid .card[data-sid]').length")
        await J("document.querySelector('#folderSelect').click(); await sleep(300); document.querySelector('#grid .card[data-sid]').click(); await sleep(200); document.querySelector('#libNewFolder').click(); await sleep(400); document.querySelector('#folderName').value = 'Partitas'; document.querySelector('#folderSave').click(); await sleep(700);")
        t = await J("return document.querySelector('#folderTitle').textContent")
        chk(t == 'Bach › Partitas', f'Select a score in a folder, New folder: made inside it ({t})')
        await J("document.querySelector('#folderBack').click(); await sleep(400);")
        await pg.screenshot(path='/home/claude/shots/subfolders.png')
        col = await J("return getComputedStyle(document.querySelector('#grid .card.folder.sub .folder-tile')).backgroundColor")
        chk(col == 'rgb(223, 243, 228)', f'the folder inside is light green ({col})')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
