# Shared helpers for the notebook editor tests (edtools.py, edbefore.py): the three devices, a new
# blank notebook, and real pointer input through the DevTools protocol (pen, finger, mouse), so
# pointer capture works as it does on the iPad.
import os
IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
DEVICES = {'ipadland': dict(viewport={'width': 1180, 'height': 820}, device_scale_factor=2, has_touch=True),
           'ipadport': dict(viewport={'width': 820, 'height': 1180}, device_scale_factor=2, has_touch=True),
           'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA)}
PORT = os.environ.get('PORT', '8860')
PHOTO = '/home/claude/fixtures/photo.jpg'
PRE = "async (arg) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); "

class Ed:
    def __init__(self, pg, cdp):
        self.pg, self.cdp = pg, cdp
    async def J(self, js, arg=None):
        return await self.pg.evaluate(PRE + js + " }", arg)
    async def open_notebook(self):
        await self.pg.goto(f'http://localhost:{PORT}/index.html'); await self.pg.wait_for_timeout(1500)
        await self.J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await self.J("""document.querySelector('#newNotebookBtn').click(); await sleep(1500);
          const hc = document.querySelector('#nbHasCover'); if (hc) { hc.checked = false; hc.dispatchEvent(new Event('change')); }
          document.querySelector('#nbPapers button[data-v="plain"]')?.click(); await sleep(300);
          document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);""")
    # one pointer drag through the protocol: kind 'pen', 'touch' or 'mouse'; pts in CSS pixels
    async def drag(self, pts, kind='touch', hold_shot=None, step_ms=16, wait=350):
        if kind == 'touch':
            await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': pts[0][0], 'y': pts[0][1], 'radiusX': 8, 'radiusY': 8, 'id': 1}]})
            for i, (x, y) in enumerate(pts[1:]):
                await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y, 'radiusX': 8, 'radiusY': 8, 'id': 1}]})
                await self.pg.wait_for_timeout(step_ms)
            if hold_shot: await self.pg.wait_for_timeout(120); await hold_shot()
            await self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else:
            pt = 'pen' if kind == 'pen' else 'mouse'
            ev = lambda t, x, y, b='left', bs=1: self.cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': b, 'buttons': bs, 'clickCount': 1, 'pointerType': pt, 'force': 0.5})
            await ev('mouseMoved', pts[0][0], pts[0][1], 'none', 0)
            await ev('mousePressed', *pts[0])
            for x, y in pts[1:]:
                await ev('mouseMoved', x, y); await self.pg.wait_for_timeout(step_ms)
            if hold_shot: await self.pg.wait_for_timeout(120); await hold_shot()
            await ev('mouseReleased', *pts[-1], 'left', 0)
        await self.pg.wait_for_timeout(wait)
    async def tap(self, x, y, kind='touch', wait=350):
        await self.drag([(x, y)], kind, wait=wait)
    @staticmethod
    def line(a, b, n=20):
        return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]

async def new_page(p, dev):
    b = await p.chromium.launch()
    ctx = await b.new_context(**DEVICES[dev]); pg = await ctx.new_page()
    await pg.add_init_script('window.__noTour = true; globalThis.__nbBookDefault = true;')
    if os.environ.get('UILANG'): await pg.add_init_script(f"globalThis.__lang = '{os.environ['UILANG']}';")
    try:
        from canvadev import FONTS
        await pg.add_init_script(FONTS)
    except Exception: pass
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + (e.stack or '')[:400]))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'peerjs' not in m.text and 'ERR_' not in m.text else None)
    cdp = await ctx.new_cdp_session(pg)
    return b, pg, Ed(pg, cdp), errs
