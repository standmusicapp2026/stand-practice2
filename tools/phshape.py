import asyncio, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        pg = await (await b.new_context(permissions=['camera','microphone'])).new_page()
        await pg.goto('http://localhost:' + os.environ.get('PORT','8765') + '/index.html'); await pg.wait_for_timeout(800)
        r = await pg.evaluate("""async () => { const L = await import('/js/link.js'); const P = new L.CameraPhone(); await P.openCamera(); P.setTilt(0); await new Promise(r=>setTimeout(r,500));
          const a = [P.shape, P.canvas.width, P.canvas.height]; await P.apply({ shape: 'landscape' }); await new Promise(r=>setTimeout(r,500));
          const b = [P.shape, P.canvas.width, P.canvas.height]; await P.apply({ shape: 'portrait' }); const c = [P.shape]; P.leave(); return [a, b, c]; }""")
        print(r); ok = r[0][0]=='portrait' and r[1][0]=='landscape' and r[1][1]>r[1][2] and r[2][0]=='portrait'
        print('PASS' if ok else 'FAIL'); await b.close()
asyncio.run(main())
