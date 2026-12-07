# Play on the iPhone opened upright: the iPhone turns sideways a moment after, and the lines are drawn for
# the sideways screen (never drawn upright and stretched across it, squashed)
import asyncio, json, os, sys
from playwright.async_api import async_playwright
OUT = '/tmp/claude-0/nav'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ipad = await (await b.new_context(viewport={'width':1180,'height':820})).new_page()
        await ipad.add_init_script('window.__noTour = true; window.OffscreenCanvas = undefined;')
        errs=[]; ipad.on('pageerror', lambda e: errs.append('ipad '+str(e)))
        await ipad.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await ipad.wait_for_timeout(1200)
        await ipad.evaluate("() => document.querySelector('#welGo')?.click()")
        await ipad.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await ipad.wait_for_timeout(9000)
        L = json.loads(await ipad.evaluate("async () => JSON.stringify(await window.__answerPhone({ what: 'list' }))"))
        print('scores', [(x['title'], x['pages']) for x in L['scores']])
        data = {}
        for sc in L['scores']:
            sid = sc['id']
            info = await ipad.evaluate("async (id) => window.__answerPhone({ what: 'scoreinfo', id })", sid)
            pages = await ipad.evaluate("async (id) => { const info = await window.__answerPhone({ what: 'scoreinfo', id }); const out = []; for (let i = 0; i < info.n; i++) out.push(await window.__answerPhone({ what: 'page', id, i })); return JSON.stringify(out); }", sid)
            lines = await ipad.evaluate("async (id) => { const info = await window.__answerPhone({ what: 'scoreinfo', id }); const out = []; for (let i = 0; i < info.n; i++) out.push(await window.__answerPhone({ what: 'lines', id, i })); return JSON.stringify(out); }", sid)
            data[sid.split(':')[-1] if False else sid] = {'info': info, 'pages': json.loads(pages), 'lines': json.loads(lines)}
            print(sc['title'], 'lines per page', [len(x['lines']) for x in json.loads(lines)])
        ph = await (await b.new_context(viewport={'width':852,'height':393}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).new_page()
        await ph.add_init_script("window.__noTour = true; window.OffscreenCanvas = undefined; try { localStorage.setItem('standPlayN', '2'); } catch {}")
        ph.on('pageerror', lambda e: errs.append('phone '+str(e)))
        await ph.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await ph.wait_for_timeout(1500)
        await ph.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await ph.evaluate("(a) => { const [l, d] = a; const D = JSON.parse(d); window.__D = D; const key = (id) => Object.keys(D).find((k) => k.endsWith(id) || id.endsWith(k) || k.slice(9) === id || k === id); window.__askIpadTest = async (q) => { if (q.what === 'list') return JSON.parse(l); const S = D[key(q.id)]; return q.what === 'scoreinfo' ? S.info : q.what === 'lines' ? S.lines[q.i] : S.pages[q.i]; }; }", [json.dumps(L), json.dumps(data)])
        await ph.set_viewport_size({'width': 393, 'height': 852})
        await ph.evaluate("() => document.querySelector('#phScoresBar').click()"); await ph.wait_for_timeout(1200)
        title = L["scores"][0]["title"]; await ph.wait_for_timeout(3000); print("cards", await ph.evaluate("() => [...document.querySelectorAll('.phs-card')].map(c => c.textContent).slice(0,3)"), await ph.evaluate("() => document.body.className"))
        await ph.wait_for_function("(t) => [...document.querySelectorAll('.phs-card')].some((c) => c.textContent.includes(t))", arg=title, timeout=30000)
        await ph.evaluate("(t) => [...document.querySelectorAll('.phs-card')].find((c) => c.textContent.includes(t)).click()", title); await ph.wait_for_timeout(2500)
        # Play tapped upright; the iPhone turns a moment later
        await ph.evaluate("() => document.querySelector('#phvPlay').click()"); await ph.wait_for_timeout(2200)
        await ph.set_viewport_size({'width': 852, 'height': 393}); await ph.wait_for_timeout(3000)
        r = await ph.evaluate("(() => { const c = document.querySelector('#phpC'), d = Math.min(3, devicePixelRatio); return { w: c.width, h: c.height, cw: Math.round(c.clientWidth * d), ch: Math.round(c.clientHeight * d), shown: window.__ppShown } })()")
        print(r)
        ok = abs(r['w'] - r['cw']) <= 2 and abs(r['h'] - r['ch']) <= 2 and r['shown']
        print('ok   drawn for the sideways screen' if ok else 'FAIL drawn for another size: squashed')
        print('errors', errs[:2])
        print('FAILS', 0 if ok and not errs else 1); await b.close()
asyncio.run(main())
