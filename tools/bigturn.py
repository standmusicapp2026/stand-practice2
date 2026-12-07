# (bigturn) A long scanned score (100+ pages) turned through slowly: is each page on the screen drawn
# (not white) a moment after the turn? CPU slowed like an iPad.
import asyncio, os, sys, time, subprocess
def rss():
    out = subprocess.run(['ps', '-eo', 'rss,args'], capture_output=True, text=True).stdout
    return sum(int(l.split()[0]) for l in out.splitlines()[1:] if 'chrom' in l or 'headless' in l) // 1024
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8765'); SLOW = float(os.environ.get('SLOW', '4')); READ = int(os.environ.get('READ', '1500'))
FIX = os.environ.get('FIX'); TURNS = int(os.environ.get('TURNS', '60')); VW, VH = [int(x) for x in os.environ.get('VIEW', '1180x820').split('x')]
async def main():
    async with async_playwright() as p:
        b = await (p.webkit.launch() if os.environ.get('WK') else p.chromium.launch(args=['--js-flags=--expose-gc']))
        ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=2, has_touch=True)
        pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click(); await sleep(300); [...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        t0 = time.time()
        await pg.set_input_files('#importInput', [FIX])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=300000)
        print('imported in', round(time.time() - t0, 1), 's', flush=True)
        await pg.wait_for_timeout(1500)
        cdp = None if os.environ.get('WK') else await ctx.new_cdp_session(pg)
        if SLOW > 1 and cdp: await cdp.send('Emulation.setCPUThrottlingRate', {'rate': SLOW})
        await J("document.querySelector('#grid .card:not(.folder)').click()")
        await pg.wait_for_function("document.querySelector('#stage .pg canvas.art') && document.querySelector('#stage .pg canvas.art').width > 0", timeout=120000)
        blank = []; late = []
        STATE = """const arts = [...document.querySelectorAll('#stage .pg')].map((pgd) => { const c = pgd.querySelector('canvas.art'); if (!c || !c.width) return 'none';
            const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let k = 0; k < d.length; k += 4 * 37) if (d[k] < 140) dark++; return dark > 30 ? 'ok' : 'white'; });
          return [document.querySelector('#pageLabel').textContent, arts];"""
        mem = []
        for k in range(TURNS):
            if k % 10 == 0:
                out = subprocess.run(['ps', '-eo', 'rss,args'], capture_output=True, text=True).stdout
                by = {}
                for l in subprocess.run(['ps', '-eo', 'rss,comm'], capture_output=True, text=True).stdout.splitlines()[1:]:
                    if 'WPEWebProcess' in l: by['wpeweb'] = by.get('wpeweb', 0) + int(l.split()[0]) // 1024
                for l in out.splitlines()[1:]:
                    if 'chrom' not in l and 'headless' not in l and 'WebKit' not in l and 'pw_run' not in l: continue
                    t = 'wkweb' if 'WebKitWebProcess' in l else 'wknet' if 'NetworkProcess' in l else 'gpu' if 'gpu-process' in l else 'renderer' if 'type=renderer' in l else 'util' if 'type=utility' in l else 'browser' if '--type=' not in l else 'other'
                    by[t] = by.get(t, 0) + int(l.split()[0]) // 1024
                mem.append((k, by))
                wh = []
                for w in pg.workers:
                    try: wh.append(await w.evaluate('performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : -1'))
                    except Exception as ex: wh.append(str(ex)[:40])
                if k % 30 == 0: print(k, by, 'workers', [w.url.split('/')[-1] for w in pg.workers], wh, await J("const e = performance.memory || { usedJSHeapSize: -1e6 }; const cs = [...document.querySelectorAll('canvas')]; const big = cs.filter((c) => c.width * c.height > 1e5).map((c) => (c.id || c.className || c.parentElement?.className || '?') + ':' + c.width + 'x' + c.height); return [Math.round(e.usedJSHeapSize/1e6), cs.length, Math.round(cs.reduce((a, c) => a + c.width * c.height, 0) / 1e6) + 'Mpx', big.slice(0, 12)]"), flush=True)
            await J("window.standTurn(1)")
            await pg.wait_for_timeout(READ)
            lab, arts = await J(STATE)
            bad = [a for a in arts if a != 'ok']
            if bad:
                await pg.wait_for_timeout(3000); lab2, arts2 = await J(STATE)
                (blank if any(a != 'ok' for a in arts2) else late).append(lab)
                print(f'  turn {k}: {lab} {arts} -> after 3 s more {arts2}', flush=True)
        if os.environ.get('EXP'):
            await J("gc && gc(); await sleep(3000);"); await pg.wait_for_timeout(3000); print('after gc', rss(), flush=True)
            await J("for (const p of globalThis.__dbgPdfs || []) { try { await p.cleanup(); } catch (e) { console.log(String(e)); } } gc && gc(); await sleep(3000);"); await pg.wait_for_timeout(3000); print('after pdf.cleanup', rss(), flush=True)
        heap = await cdp.send('Runtime.getHeapUsage') if cdp else {'usedSize': 0}
        print('memory MB by turn', mem); print(f'turns {TURNS}: still white/none after {READ/1000+3:.1f} s: {len(blank)} {blank[:10]}; late (white at {READ/1000} s, then drawn): {len(late)}; heap {heap["usedSize"]/1e6:.0f} MB; errors {errs[:3]}')
        await b.close()
asyncio.run(main())
