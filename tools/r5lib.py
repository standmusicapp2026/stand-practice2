# Shared helpers for the notebook round-5 tests: a browser (BR=chromium|webkit), a fresh notebook,
# J(js) to run async JS with sleep(), a photo file, and pass/fail bookkeeping.
import asyncio, os
from playwright.async_api import async_playwright
BR = os.environ.get('BR', 'chromium'); PORT = os.environ.get('PORT', '8836')
SHOTS = os.environ.get('SHOTS', '/home/claude/shots')
SIZES = {'ipadP': (820, 1180), 'ipadL': (1180, 820), 'iphone': (390, 844), 'iphoneL': (844, 390)}
class T:
    def __init__(self): self.res = []; self.errs = []
    def ok(self, c, m): self.res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m, flush=True)
    def done(self):
        print('errors', self.errs[:6]); print('PASS' if all(self.res) and not self.errs else 'FAIL')
async def start(p, t, size='ipadL', notebook=True, cover=False):
    b = await getattr(p, BR).launch()
    w, h = SIZES.get(size, size) if isinstance(size, str) else size
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True)
    pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;')
    pg.on('pageerror', lambda e: t.errs.append(str(e)[:300]))
    await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.wait_for_timeout(1500)
    J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
    await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
    if notebook:
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); const c = document.querySelector('#nbHasCover'); if (c && c.checked !== a) { c.checked = a; c.dispatchEvent(new Event('change')); } document.querySelector('#nbPapers button[data-v=\"plain\"]')?.click(); await sleep(200); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);", cover)
    return b, pg, J
PHOTO_JS = "const c = document.createElement('canvas'); c.width = 600; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#7ab'; g.fillRect(0, 0, 600, 400); g.fillStyle = '#c63'; g.beginPath(); g.arc(300, 210, 120, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(260, 60, 80, 80); const b = await new Promise((r) => c.toBlob(r, 'image/png')); window.__photoFile = new File([b], 't.png', { type: 'image/png' }); return true;"
# a photo kept by the app (WebKit's test browser cannot keep pictures in its store: the photo is then
# only in memory, under the id 'test-photo'); returns its id
PUT_PHOTO_JS = PHOTO_JS.replace('return true;', '') + " const m = await import('/js/inkx.js'); try { const pic = await m.putPicture(window.__photoFile); return pic.id; } catch { const im = new Image(); im.src = URL.createObjectURL(window.__photoFile); await new Promise((r) => { im.onload = r; }); m.testPicture('test-photo', im); return 'test-photo'; }"
