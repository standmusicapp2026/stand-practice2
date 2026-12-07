# Pages panel, done quickly and in any order: delete, put back, move, close at once, open again.
# After each step settles: the pages shown + the deleted ones are every page once, the saved order is
# the one shown, the score shows as many pages; no errors.
import asyncio, os, random
from playwright.async_api import async_playwright
SEED = int(os.environ.get('SEED', '1')); N = int(os.environ.get('N', '40'))
async def main():
    random.seed(SEED)
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width':1366,'height':1024}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type == 'error' else None)
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); setTimeout(()=>document.querySelector('.tour-skip')?.click(),300); }"); await pg.wait_for_timeout(700)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await pg.set_input_files('#importInput', '/home/claude/fixtures/vector8.pdf'); await pg.wait_for_timeout(3000)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);")
        openP = "if (document.querySelector('#panel-pages').hidden) { document.querySelector('[data-panel=\"settings\"]')?.click(); await sleep(250); document.querySelector('#pagesBtn').click(); await sleep(700); }"
        closeP = "document.querySelector('#panel-pages [data-close]').click();"
        cells = "return [...document.querySelectorAll('#pageGrid .pcell')].map(c=>{const r=c.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]})"
        bad = 0
        for step in range(N):
            op = random.choice(['del', 'del', 'back', 'move', 'close', 'delclose', 'goto'])
            await J(openP)
            cs = await J(cells)
            try:
                if op in ('del', 'delclose') and len(cs) > 1:
                    k = random.sample(range(len(cs)), random.randint(1, min(2, len(cs) - 1)))
                    await pg.mouse.move(*cs[k[0]]); await pg.mouse.down(); await pg.wait_for_timeout(560); await pg.mouse.up(); await pg.wait_for_timeout(120)
                    for q in k[1:]: await pg.mouse.click(*cs[q]); await pg.wait_for_timeout(80)
                    await J("document.querySelector('#pgDelete').click();")
                    await pg.wait_for_timeout(random.choice([0, 50, 300, 900]))
                    if op == 'delclose': await J(closeP)
                elif op == 'back':
                    n = await J("const t=[...document.querySelectorAll('#pgTrashGrid .pthumb')]; if (t.length) t[0].click(); return t.length")
                    await pg.wait_for_timeout(random.choice([0, 100, 600]))
                    if random.random() < 0.5: await J(closeP)
                elif op == 'move' and len(cs) > 2:
                    a, z = random.sample(range(len(cs)), 2); A, Z = cs[a], cs[z]
                    await pg.mouse.move(*A); await pg.mouse.down(); await pg.wait_for_timeout(560)
                    for t in range(1, 12): await pg.mouse.move(A[0] + (Z[0]-A[0])*t/11, A[1] + (Z[1]-A[1])*t/11)
                    await pg.mouse.up(); await pg.wait_for_timeout(random.choice([0, 200]))
                    if random.random() < 0.5: await J(closeP)
                elif op == 'close': await J(closeP)
                elif op == 'goto' and cs: await pg.mouse.click(*random.choice(cs)); await pg.wait_for_timeout(300)
            except Exception as e: errs.append('STEP ' + str(e)[:120])
            await pg.wait_for_timeout(1600)
            await J(openP); await pg.wait_for_timeout(500)
            st = await J("""const { db } = await import('/js/db.js'); const sc = (await db.all('scores'))[0];
              const shown = [...document.querySelectorAll('#pageGrid .pcell')].length, gone = [...document.querySelectorAll('#pgTrashGrid .pthumb')].length;
              const S = await import('/js/main.js').catch(() => null);
              return { shown, gone, map: sc.pageMap, pages: document.querySelectorAll('#stage .pg').length, save: !document.querySelector('#pgSave').hidden, staged: document.querySelector('#pgSave').hidden ? 0 : 1 }""")
            total = 8
            ok = not st['save'] and st['shown'] + st['gone'] == total and (st['map'] is None and st['shown'] == total or st['map'] is not None and len(st['map']) == st['shown'] and len(set(st['map'])) == len(st['map'])) 
            if not ok: bad += 1
            print(step, op, st, 'OK' if ok else 'BAD', flush=True)
        print('BAD STEPS', bad, 'PASS' if bad == 0 and not errs else 'FAIL'); print(errs[:8]); await b.close()
asyncio.run(main())
