# Eraser speed: 40 highlighter strokes on a page, then the eraser drawn across them; time per move (4x slower CPU, like an iPad)
import asyncio, os, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 820, 'height': 1180}); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const st = document.querySelector('#stage'); const ev = (type, o) => (type === 'pointerdown' ? st : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: o.id, pointerType: o.t, clientX: o.x, clientY: o.y, width: 1, height: 1, pressure: 0.5, buttons: type === 'pointerup' ? 0 : 1 })); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(4000)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); ev('pointerdown', { id: 3, t: 'pen', x: 300, y: 400 }); ev('pointerup', { id: 3, t: 'pen', x: 300, y: 400 }); await sleep(800); document.querySelector('[data-tool=hl]').click(); await sleep(200);")
        await J("for (let s = 0; s < 40; s++) { const y = 120 + s * 24; ev('pointerdown', { id: 10 + s, t: 'pen', x: 60, y }); for (let i = 1; i <= 60; i++) ev('pointermove', { id: 10 + s, t: 'pen', x: 60 + i * 11, y: y + Math.sin(i / 4) * 3 }); ev('pointerup', { id: 10 + s, t: 'pen', x: 720, y }); await sleep(30); } await sleep(800);")
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        await J("document.querySelector('[data-tool=eraser]').click(); await sleep(200);")
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {'interval': 200}); await cdp.send('Profiler.start')
        r = await J("""const t = []; ev('pointerdown', { id: 99, t: 'pen', x: 400, y: 100 });
          for (let i = 1; i <= 80; i++) { const a = performance.now(); ev('pointermove', { id: 99, t: 'pen', x: 400 + Math.sin(i / 6) * 120, y: 100 + i * 12 }); await new Promise(r => requestAnimationFrame(() => r())); t.push(performance.now() - a); }
          ev('pointerup', { id: 99, t: 'pen', x: 400, y: 1060 }); await sleep(500); t.sort((x, y) => x - y);
          return { med: Math.round(t[40]), p90: Math.round(t[72]), max: Math.round(t[79]) };""")
        prof = (await cdp.send('Profiler.stop'))['profile']
        import collections; tot = collections.Counter()
        for n in prof['nodes']:
            cf = n['callFrame']; tot[(cf['functionName'] or '(anon)') + ' ' + cf['url'].split('/')[-1] + ':' + str(cf['lineNumber'])] += n.get('hitCount', 0)
        al = sum(tot.values())
        for k, v in tot.most_common(14): print(f'   {100*v/al:5.1f}% {k}')
        print('eraser per move (ms, 4x CPU):', r, errs[:2]); await b.close()
asyncio.run(main())
