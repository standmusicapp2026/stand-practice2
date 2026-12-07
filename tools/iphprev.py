# The iPhone as the camera: its picture shows in the Record panel (not over the score), with Upright / Wide sent to the iPhone
import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 820, 'height': 1180})).new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf']); await pg.wait_for_timeout(4000)
        r = await J("""document.querySelector('#grid .card:not(.folder)').click(); await sleep(2000);
          window.__sent = [];
          const H = window.__host; if (!H) return 'no __host';
          H.start = () => {}; H.stop = () => {};
          const c = document.createElement('canvas'); c.width = 540; c.height = 960; const g = c.getContext('2d'); setInterval(() => { g.fillStyle = '#'+Math.floor(Math.random()*999); g.fillRect(0,0,540,960); }, 100);
          H.send = (m) => window.__sent.push(m); H.stream = c.captureStream(10); H.info = { shape: 'portrait', facing: 'environment' };
          document.querySelector('#recBtn').click(); await sleep(600);
          document.querySelector('#camSeg [data-cam=iphone]').click(); await sleep(200);
          H.state = 'linked'; H.onState('linked'); await sleep(800);
          const a = { box: !document.querySelector('#recPreview').hidden, cam: !document.querySelector('#cam').hidden, src: document.querySelector('#recPreviewVideo').srcObject === H.stream };
          [...document.querySelectorAll('#vidShape button')].find(b => b.dataset.s === 'landscape').click(); await sleep(200);
          H.info = { ...H.info, shape: 'landscape' }; H.onInfo(H.info); await sleep(300);
          a.sent = window.__sent.filter(m => m.t === 'set').map(m => m.shape); a.wide = document.querySelector('#recPreview').classList.contains('wide');
          return a;""")
        await pg.screenshot(path='/home/claude/shots/iphprev.png')
        print(r)
        ok = isinstance(r, dict) and r['box'] and not r['cam'] and r['src'] and 'landscape' in r['sent'] and r['wide']
        print('PASS' if ok else 'FAIL', errs[:3]); await b.close()
asyncio.run(main())
