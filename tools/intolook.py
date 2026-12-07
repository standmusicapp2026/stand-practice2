# A picture of the tuner's intonation chart as it is, with example data (for the analysis mockups).
import asyncio, os, json, random, math
from playwright.async_api import async_playwright
SIZE = os.environ.get('SIZE', 'ipadP'); SIZES = {'ipadP': (820, 1180), 'iphone': (390, 844)}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); w, h = SIZES[SIZE]
        pg = await (await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)).new_page()
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        # example: a cellist's notes over 6 weeks, a few sharp or flat, getting better
        R = random.Random(4); notes = {}
        bias = {0: -2, 2: 3, 4: 9, 5: -4, 6: 12, 7: 1, 9: -1, 10: -8, 11: 7, 1: 5, 3: -6, 8: 4}
        import datetime
        for m in range(36, 72):
            pc = m % 12; days = {}; n = 0; s = 0; sq = 0
            for d in range(42):
                if R.random() < 0.55:
                    k = R.randint(5, 40); off = bias[pc] * (1 - d / 120) + (m - 50) * 0.15
                    day = (datetime.date.today() - datetime.timedelta(days=41 - d)).isoformat()
                    days[day] = [k, round(off * k, 1)]; n += k; s += off * k; sq += (off * off + 36) * k
            notes[str(m)] = {'n': n, 'sum': round(s, 1), 'sq': round(sq, 1), 'days': days}
        json.dump(notes, open('/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/into_example.json', 'w'))
        await J("const m = await import('/js/db.js'); const s = await m.getSetting('settings', {}); s.into2 = { notes: a, migrated: true }; s.instrument = 'cello'; await m.setSetting('settings', s);", notes)
        await pg.reload(); await pg.wait_for_timeout(2000)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('[data-panel=\"tuner\"][data-tab=\"tune\"]').click(); await sleep(1200);")
        await J("const c = [...document.querySelectorAll('#intoMap .into-col')][6]; c && c.click(); await sleep(400); document.querySelector('#intoMap').scrollIntoView({ block: 'center' }); await sleep(400);")
        await pg.screenshot(path=f'/home/claude/shots/into_now_{SIZE}.png')
        # (mock: the way in, beside "Start over")
        await J("const r = document.querySelector('#intoDetail'); const b = document.createElement('button'); b.textContent = 'See analysis  ›'; b.style.cssText = 'display:block;width:100%;margin-top:12px;background:#1f3a8f;color:#fff;border:0;border-radius:14px;padding:12px 14px;font:600 15px var(--font)'; r.after(b); await sleep(300); document.querySelector('#intoMap').scrollIntoView({ block: 'center' }); await sleep(300);")
        box = await J("const r = document.querySelector('#intoSummary').closest('.sub-head').parentElement.getBoundingClientRect(); return [r.left, r.top, r.width, r.height];")
        await pg.screenshot(path=f'/home/claude/shots/into_entry_{SIZE}.png', clip={'x': box[0] - 10, 'y': box[1] - 10, 'width': box[2] + 20, 'height': box[3] + 20})
        await b.close()
asyncio.run(main())
