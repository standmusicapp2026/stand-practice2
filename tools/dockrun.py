import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 820, 'height': 1180})).new_page()
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(4000)
        r = await J("""document.querySelector('#grid .card:not(.folder)').click(); await sleep(2000);
          const run = document.querySelector('#runPill'); run.hidden = false; run.dataset.kind = 'study'; document.querySelector('#metroPill').hidden = false; await sleep(300);
          const a = run.getBoundingClientRect(), d = document.querySelector('#metroPill').getBoundingClientRect();
          return { run: [a.top, a.bottom], metro: [d.top, d.bottom], scrub: getComputedStyle(document.querySelector('#pageScrub')).opacity };""")
        print(r, 'PASS' if r['metro'][1] <= r['run'][0] and r['scrub'] == '0' else 'FAIL')
        await pg.screenshot(path='/home/claude/shots/dockrun.png'); await b.close()
asyncio.run(main())
