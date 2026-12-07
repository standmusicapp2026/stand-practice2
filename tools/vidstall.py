# Recordings: a video whose picture stands still for a moment when it starts (an iPad still loading it)
# plays on — the sound never sent back to the start again and again (the first second repeating).
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1200)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(200); document.querySelector('.tile[data-tile=\"takes\"]').click(); await sleep(500);")
        await pg.set_input_files('#takeImportFile', '/home/claude/fixtures/clip.webm'); await pg.wait_for_timeout(5000)
        await J("document.querySelector('#takeList li')?.click(); await sleep(1500);")
        pcm = await J("return !!window.__player.take && window.__player.take.data.length > 10")
        print('with its sound', pcm)
        # the picture stands still for 1.6 s from the start: every time it moves it is put back
        r = await J("""const v = document.querySelector('#takeVideo'), P = window.__player; const t0 = performance.now();
          // (as an iPad does while it loads: the picture held where it is, its time not moving)
          const hold = () => { if (performance.now() - t0 < 1600) { try { if (!v.paused) v.pause(); } catch {} requestAnimationFrame(hold); } }; hold();
          document.querySelector('#playBtn').click();
          const pos = []; for (let i = 0; i < 30; i++) { await sleep(100); pos.push(+P.currentPos().toFixed(2)); }
          return { pos, back: pos.filter((x, i) => i && x < pos[i - 1] - 0.05).length, end: pos[pos.length - 1], vt: v.currentTime };""")
        print(r)
        ok = pcm and r['back'] == 0 and r['end'] > 2.0 and r['vt'] > 1.5
        print('the sound goes on, never back to the start' if r['back'] == 0 else 'FAIL the sound went back', '| at', r['end'], 'picture', round(r['vt'], 2))
        print('no page errors' if not errs else errs[:2])
        print('FAILS', 0 if ok and not errs else 1); await b.close()
asyncio.run(main())
