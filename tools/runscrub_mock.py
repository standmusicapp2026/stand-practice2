import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 820, 'height': 1180}, device_scale_factor=2, has_touch=True)).new_page()
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf', '/home/claude/fixtures/scan10.pdf']); await pg.wait_for_timeout(9000)
        ids = await J("const m = await import('/js/db.js'); return (await m.db.all('scores')).map((s) => [s.id, s.title]);")
        await J("window.__run.startRun('set', 'Concert', a); await sleep(3500);", [{'sid': i, 'a': 1, 'b': 3, 'name': t} for i, t in ids])
        # (mock: the page bar shown over the whole set, a dot where each piece begins, the knob in the first piece)
        await J("""const sc = document.querySelector('#pageScrub'); sc.style.opacity = '1'; sc.style.pointerEvents = 'auto';
          const d = document.querySelector('#bmDots'); d.textContent = ''; d.dataset.k = 'mock';
          for (const f of [0, 1 / 3, 2 / 3]) { const i = document.createElement('i'); i.className = 'bm-dot'; i.style.setProperty('--f', String(f)); d.append(i); }
          const r = document.querySelector('#pageRange, #pageScrub input[type=range]'); if (r) { r.max = 9; r.value = 1; r.dispatchEvent(new Event('input')); }
          await sleep(300);""")
        h = 1180; await pg.screenshot(path='/home/claude/shots/runscrub_mock.png', clip={'x': 0, 'y': h - 260, 'width': 820, 'height': 260})
        await b.close()
asyncio.run(main())
