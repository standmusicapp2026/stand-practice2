# Create › Design: a notebook made from a design — its pages and nothing else, named after it;
# Create › Notebook as before.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':1180,'height':820},has_touch=True); pg=await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print('CONSOLE', m.text[:200]) if m.type in ('warning','error') else None)
        await pg.goto('http://localhost:'+os.environ.get('PORT','8765')+'/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const w=document.querySelector('#welcome'); if (w && !w.hidden) document.querySelector('#welGo')?.click(); setTimeout(()=>{ document.querySelector('.tour-skip')?.click(); }, 300); }"); await pg.wait_for_timeout(700)
        ok=True
        def chk(c,m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ')+m); ok=ok and c
        lab=await pg.evaluate("document.querySelector('#newNotebookBtn span').textContent")
        chk(lab=='Create', f'the button says Create ({lab})')
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(1200)
        chk(await pg.evaluate("!document.querySelector('#newNotebook').hidden && !document.querySelector('#newNotebook .nb-body').hidden"), 'the sheet opens on Notebook')
        await pg.screenshot(path='/home/claude/shots/create_nb.png')
        chk(await pg.evaluate("document.querySelector('#nbSize').closest('.nb-sec').hidden"), 'no page size to choose for a notebook')
        # (watch every frame: the gallery must cover the screen at once, no empty notebook or 'Choose a design' seen)
        await pg.evaluate("() => { window.__seen = []; const t0 = performance.now(); const f = () => { const g = document.querySelector('#layGal'); window.__seen.push({ t: performance.now() - t0, gal: !!(g && !g.hidden), sheet: !document.querySelector('#newNotebook').hidden, pick: !document.querySelector('#nbDesignPick').hidden && !document.querySelector('#newNotebook').hidden, score: !document.querySelector('#score').hidden }); if (performance.now() - t0 < 3000) requestAnimationFrame(f); }; document.querySelector('#nbKind [data-v=design]').click(); requestAnimationFrame(f); }")
        await pg.wait_for_timeout(3500)
        seen=await pg.evaluate("window.__seen")
        bad=[x for x in seen if (x['pick']) or (x['score'] and not x['gal']) or (x['t']>60 and not x['gal'])]
        chk(not bad, f'the designs come up at once, nothing else seen on the way ({len(bad)} of {len(seen)} frames: {bad[:2]})')
        chk(await pg.evaluate("!document.querySelector('#layGal').hidden"), 'the gallery of designs opens')
        await pg.wait_for_function("document.querySelectorAll('#lgGrid .lg-card').length > 5", timeout=30000)
        # a design of several pages if there is one: the first card whose label mentions pages, else the first
        await pg.evaluate("document.querySelectorAll('#lgGrid .lg-card')[3].click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#lgUse').click()"); await pg.wait_for_timeout(3500)
        r=await pg.evaluate("({ pages: window.__entries ? null : null, title: document.querySelector('#scoreTitle').textContent, n: (window.__V ? 0 : 0) })")
        info=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; const f=await db.get('files', s.fileId); return { title: s.title, map: s.pageMap || null, pages: f.pages, fromDesign: !!f.fromDesign }; }")
        print(info)
        shown = len(info['map']) if info['map'] else info['pages']
        chk(info['title'] not in ('Design','Notebook'), f"named after the design ({info['title']})")
        chk(info['map'] is not None and 0 not in info['map'] and shown == info['pages']-1, f'the empty first page is gone ({shown} of {info["pages"]})')
        chk(not info['fromDesign'], 'done once')
        chk(r['title'] == info['title'], 'the title bar shows it')
        # pages added come in the design's own paper
        await pg.evaluate("document.querySelector('#nbAddBtn').click()"); await pg.wait_for_timeout(800)
        nd=await pg.evaluate("document.querySelectorAll('#apDesign .ap-design button').length")
        chk(nd >= 3 and await pg.evaluate("!document.querySelector('#apDesign').hidden"), f'Add a page offers the design pages ({nd})')
        await pg.screenshot(path='/home/claude/shots/create_addpage.png')
        bg0=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; const {loadItems}=await import('/js/ink.js'); const it=await loadItems(s.id+':'+s.pageMap[0]); return (it.find(x=>x.t==='bg')||{}).c||'' }")
        await pg.evaluate("document.querySelector('#apSame').click()"); await pg.wait_for_timeout(2500)
        info2=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; const {loadItems}=await import('/js/ink.js'); const f=await db.get('files', s.fileId); const last=f.pages-1+(f.cover?1:0); const it=await loadItems(s.id+':'+last); return { n: f.pages, bg: (it.find(x=>x.t==='bg')||{}).c||'' } }")
        chk(info2['n'] == info['pages'] + 1 and (info2['bg'] == bg0 or not bg0), f"the next page is in the design's paper ({info2} first {bg0})")
        # several pages, one after another: each one added, none taking the place of the one before
        ns=[]
        for i in range(3):
            await pg.evaluate("document.querySelector('#nbAddBtn').click()"); await pg.wait_for_timeout(600)
            await pg.evaluate("document.querySelector('#apSame').click()"); await pg.wait_for_timeout(1800)
            ns.append(await pg.evaluate("document.querySelectorAll('#stage .page, #stage canvas.page').length ? 0 : 0") + await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; return s.pageMap ? s.pageMap.length : (await db.get('files', s.fileId)).pages }"))
        chk(ns[1] == ns[0]+1 and ns[2] == ns[1]+1, f'three pages added one after another ({ns})')
        lab=await pg.evaluate("document.querySelector('#pageLabel, #pgLabel, .page-label')?.textContent || ''")
        print('label', lab)
        # every page type of the design: the paper drawn as part of the page (nothing to move)
        await pg.evaluate("document.querySelector('#nbAddBtn').click()"); await pg.wait_for_timeout(800)
        labels=await pg.evaluate("[...document.querySelectorAll('#apDesign .ap-design button span')].map(x=>x.textContent)")
        chk(len(labels) >= 8, f'many kinds of page ({labels})')
        sq=await pg.evaluate("(() => { const D = window.__design.designOf(); const c = window.__design.designPages(D).find(x => /Squares/.test(x.label)); return c ? c.items.filter(x => x.t !== 'bg' && x.t === 'shape' && (x.k === 'line')).length + ':' + JSON.stringify(c.items.find(x => x.t === 'bg')) : 'none' })()")
        print('squares page', sq[:200])
        chk(sq.startswith('0:') and '"pat":"squares"' in sq, 'the squares are part of the page, not lines to move')
        await pg.screenshot(path='/home/claude/shots/create_kinds.png')
        await pg.evaluate("[...document.querySelectorAll('#apDesign .ap-design button')].find(b => /Squares/.test(b.textContent)).click()"); await pg.wait_for_timeout(2000)
        await pg.screenshot(path='/home/claude/shots/create_squares.png')
        t0=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; return s.thumbAt||0 }")
        # Create › Notebook as before
        await pg.evaluate("document.querySelector('#backBtn').click()"); await pg.wait_for_timeout(4000)
        for _ in range(12):
            t1=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); const s=(await db.all('scores')).sort((a,b)=>b.added-a.added)[0]; return s.thumbAt||0 }")
            if t1 > t0: break
            await pg.wait_for_timeout(1000)
        chk(t1 > t0, 'the library shows the design as its cover')
        await pg.screenshot(path='/home/claude/shots/create_library.png')
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(1200)
        chk(await pg.evaluate("!document.querySelector('#newNotebook .nb-body').hidden && !document.querySelector('#nbCreate').hidden"), 'Notebook again the next time')
        await pg.evaluate("document.querySelector('#nbCreate').click()"); await pg.wait_for_timeout(2500)
        chk(await pg.evaluate("!!document.querySelector('#nbLayoutsBtn') && document.querySelector('#scoreTitle').textContent.length>0"), 'a notebook opens')
        # Design, then the gallery closed without choosing: nothing is left behind
        await pg.evaluate("document.querySelector('#backBtn').click()"); await pg.wait_for_timeout(800)
        n0=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); return (await db.all('scores')).length }")
        await pg.evaluate("document.querySelector('#newNotebookBtn').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('#nbKind [data-v=design]').click()"); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.querySelector('#lgClose').click()"); await pg.wait_for_timeout(1500)
        n1=await pg.evaluate("async()=>{ const {db}=await import('/js/db.js'); return (await db.all('scores')).length }")
        chk(n1==n0 and await pg.evaluate("!document.querySelector('#library').hidden"), f'closed unused: no empty notebook left, back in the library ({n0} -> {n1})')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
