# Listen: a video playing puts the microphone down (open, it turned Bluetooth headphones to their
# telephone sound — the video under water — and the tuner heard the video); the tuner rests, and
# listens again by itself when the video is paused or closed. A tuner started meanwhile waits for it.
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True, permissions=['microphone']); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep = (ms) => new Promise(r => setTimeout(r, ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(200);")
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ') + m); ok = ok and c
        mic = lambda: J("const A = await import('/js/audio.js'); return A.micWaitsForVideo() ? 'put down' : 'free'")
        await J("document.querySelector('.tile[data-tile=\"tuner\"]').click(); await sleep(400); if (document.querySelector('#tunerToggle').textContent.includes('Start')) document.querySelector('#tunerToggle').click(); await sleep(1500);")
        on0 = await J("return document.querySelector('#tunerToggle').textContent")
        chk('Stop' in on0, f'the tuner listens ({on0.strip()})')
        await J("window.standMediaEvent({ op: 'status', kind: 'youtube', id: 'abcdefghijk', t: 1, d: 100, playing: true }); await sleep(600);")
        on1 = await J("return document.querySelector('#tunerToggle').textContent")
        m1 = await mic()
        chk('Start' in on1, f'a video plays: the tuner rests ({on1.strip()})')
        chk('put down' in m1, f'and the microphone is put down ({m1})')
        await J("document.querySelector('#tunerToggle').click(); await sleep(500);")
        chk('Start' in await J("return document.querySelector('#tunerToggle').textContent"), 'a tuner started while it plays waits')
        await J("window.standMediaEvent({ op: 'status', kind: 'youtube', id: 'abcdefghijk', t: 5, d: 100, playing: false }); await sleep(1800);")
        on2 = await J("return document.querySelector('#tunerToggle').textContent")
        chk('Stop' in on2, f'the video paused: the tuner listens again ({on2.strip()})')
        await J("window.standMediaEvent({ op: 'status', kind: 'youtube', id: 'abcdefghijk', t: 5, d: 100, playing: true }); await sleep(500); window.standMediaEvent({ op: 'closed', kind: 'youtube' }); await sleep(1800);")
        chk('Stop' in await J("return document.querySelector('#tunerToggle').textContent"), 'the video closed: the tuner listens again')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
