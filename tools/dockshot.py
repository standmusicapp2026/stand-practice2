import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, vw, vh, fix in [('land', 1180, 820, 'imslp12.pdf'), ('port', 820, 1180, 'imslp12.pdf'), ('land8', 1180, 820, 'vector8.pdf'), ('port8', 820, 1180, 'vector8.pdf')]:
            pg = await (await b.new_context(viewport={'width': vw, 'height': vh})).new_page()
            await pg.add_init_script('window.__noTour = true;')
            await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
            J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
            await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
            await pg.set_input_files('#importInput', ['/home/claude/fixtures/' + fix]); await pg.wait_for_timeout(4000)
            r = await J("""document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);
              document.querySelector('#metroPill').hidden = false; document.querySelector('#mediaPill').hidden = false; document.querySelector('#dronePill').hidden = false; await sleep(300);
              const rr = (s) => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
              const arts = [...document.querySelectorAll('#stage .pg')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
              const tb = [...document.querySelectorAll('body > *:not(script)')].filter(e => { const s = getComputedStyle(e); if (s.position !== 'fixed' || e.hidden || s.display === 'none') return false; const r = e.getBoundingClientRect(); return r.bottom > innerHeight - 70 && r.height < 200 && r.width > 0; }).map(e => (e.id || e.className) + ' ' + JSON.stringify(rr('#' + e.id) || [Math.round(e.getBoundingClientRect().top), Math.round(e.getBoundingClientRect().bottom)]));
              return { drone: rr('#dronePill'), dock: rr('#dock'), metro: rr('#metroPill'), media: rr('#mediaPill'), pages: arts, bottom: tb };""")
            print(name, r)
            await pg.screenshot(path=f'/home/claude/shots/dock_{name}.png')
            await pg.context.close()
        await b.close()
asyncio.run(main())
