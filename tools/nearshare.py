# (nearshare) Sending to someone's Stand nearby, end to end between two pages, the app's part played by
# this test (what one page hands over arrives on the other): A chooses a score (with a marking) and a
# picture, sends to B; B is asked (who, what), accepts; the score arrives with its pages and the
# marking, the picture becomes a score; A hears "added". A refusal: nothing arrives, A is told.
import asyncio, base64, json
from playwright.async_api import async_playwright
import os
PORT = '8836'; BSIZE = (390, 844) if os.environ.get('BPHONE') else (1180, 820); SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
FIX = '/home/claude/fixtures/imslp12.pdf'
MOCK = """window.standCaps = Object.assign(window.standCaps || {}, { near: 1 }); window.__noTour = true; window.__nearOut = [];
window.webkit = { messageHandlers: { standNear: { postMessage: (m) => window.__nearOut.push(JSON.parse(JSON.stringify(m))) }, standDone: { postMessage: () => {} }, standVideoIn: { postMessage: (m) => window.__nearOut.push({ op: 'videoIn', ...m }) } } };"""
res = []; errs = []
def ok(c, m): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m, flush=True)
async def page(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True)
    pg = await ctx.new_page(); await pg.add_init_script(MOCK)
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
    J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
    await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click(); await sleep(300); [...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
    return pg, J
async def main():
    async with async_playwright() as p:
        b = await getattr(p, os.environ.get('BR', 'chromium')).launch()
        A, JA = await page(b, 1180, 820); B, JB = await page(b, *BSIZE)
        await A.set_input_files('#importInput', [FIX])
        await A.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
        await A.wait_for_timeout(800)
        sid = await JA("const m = await import('/js/db.js'); const s = (await m.db.all('scores'))[0]; await m.db.put('ink', { key: s.id + ':0', items: [{ t: 'pen', p: [[0.1,0.1,0.5],[0.3,0.2,0.5]], c: '#c00', s: 0.004 }] }); return s.id")
        state = {'files': {}, 'mode': 'yes'}
        async def pump():
            # one round of the "app": what each page handed over goes where it would
            for (me, Jme, other, Jo, dir_) in [(A, JA, B, JB, 'out'), (B, JB, A, JA, 'in')]:
                out = await Jme("const o = window.__nearOut; window.__nearOut = []; return o")
                for m in out:
                    op = m.get('op')
                    if op == 'start': state.setdefault('names', {})[dir_] = m.get('name')
                    elif op == 'look' and m.get('on'): await Jme("window.standNear('peers', { list: [{ id: 'peer1', name: a, kind: 'iPhone' }] })", state.get('names', {}).get('in', 'Stand iPhone'))
                    elif op == 'offer': state['ctx'] = m['ctx']; await Jo("window.standNear('invite', { ...a, n: 'Paulo iPad', k: 'iPad' })", m['ctx'])
                    elif op == 'answer':
                        if m.get('yes'): await Jo("window.standNear('offer', { ok: true }); "); await Jme("window.standNear('connected', {})")
                        else: await Jo("window.standNear('offer', { ok: false, why: 'no' })")
                    elif op == 'fileBegin': state['files'][m['id']] = {'name': m['name'], 'data': b''}
                    elif op == 'fileChunk': state['files'][m['id']]['data'] += base64.b64decode(m['data']); await Jme("window.standNear('chunk', { id: a })", m['id'])
                    elif op == 'fileEnd':
                        f = state['files'].pop(m['id'])
                        path = await Jo("const bin = atob(a); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return URL.createObjectURL(new Blob([u]))", base64.b64encode(f['data']).decode())
                        await Jme("window.standNear('progress', { id: a, f: 1, dir: 'out' }); window.standNear('sent', { id: a })", m['id'])
                        await Jo("window.standNear('file', a)", {'name': f['name'], 'path': path, 'size': len(f['data'])})
                    elif op == 'say': await Jo("window.standNear('said', { data: a, dir: b })".replace('b })', "'" + ('in' if dir_ == 'out' else 'out') + "' })"), m['data'])
                    elif op == 'videoIn': state['video'] = m
        async def run(secs):
            for _ in range(int(secs * 5)): await pump(); await A.wait_for_timeout(200)
        # A: select the score in the library, Send nearby
        await JA("document.querySelector('#libEdit').click(); await sleep(300); document.querySelector('#grid .card:not(.folder)').click(); await sleep(300);")
        ok(await JA("const b = document.querySelector('#libNear'); return !!b && !b.hidden && !b.disabled"), 'the library selection has Send nearby')
        await JA("document.querySelector('#libNear').click(); await sleep(500);")
        await run(1)
        await A.screenshot(path=SP + 'near_panel.png')
        st = await JA("return [!document.querySelector('#panel-nearshare').hidden, document.querySelectorAll('#nrPeers .nr-peer.on').length, document.querySelectorAll('#nrList .nr-row.on').length, document.querySelector('#nrSend').disabled]")
        ok(st[0] and st[1] == 1 and st[2] == 1 and not st[3], f'the panel: the device nearby chosen, the score ticked, Send ready {st}')
        # a picture from Photos too
        await JA("document.querySelector('#nrTabs [data-tab=photos]').click(); await sleep(200);")
        await JA("const c = document.createElement('canvas'); c.width = 400; c.height = 560; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,400,560); g.fillStyle = '#123'; g.fillRect(40,40,320,30); const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const dt = new DataTransfer(); dt.items.add(new File([bl], 'page.jpg', { type: 'image/jpeg' })); const i = document.querySelector('#nrPhotosIn'); i.files = dt.files; i.dispatchEvent(new Event('change')); await sleep(300);")
        ok(await JA("return document.querySelector('#nrCount').textContent") == '2 things chosen', 'a photo added: 2 things chosen')
        await A.screenshot(path=SP + 'near_panel_photos.png')
        await JA("document.querySelector('#nrSend').click();")
        await run(2)
        q = await JB("const q = document.querySelector('.ask-back .ask-title'); return q ? q.textContent : ''")
        ok('Paulo iPad wants to send you 1 score, 1 file' == q, f'B is asked who and what: "{q}"')
        await B.screenshot(path=SP + 'near_ask.png')
        await JB("[...document.querySelectorAll('.ask-back button')].find((b) => b.textContent === 'Accept').click();")
        await run(10)
        if BSIZE[0] < 500:
            nb = await JB("const m = await import('/js/db.js'); const own = (await m.db.get('kv', 'phoneOwn'))?.v || []; return [own.length, own.map((s) => s.title + ':' + s.pages)]")
            ok(nb[0] == 2 and 'IMSLP 12:12' in nb[1], f'on the iPhone: the score (its title, 12 pages) and the photo among its own scores {nb}')
        else:
            nb = await JB("const m = await import('/js/db.js'); const ss = await m.db.all('scores'); const ink = await m.db.get('ink', a + ':0'); return [ss.length, ss.some((s) => s.id === a && s.pages === 12), !!(ink && ink.items.length === 1), ss.map((s) => s.title)]", sid)
            ok(nb[0] == 2 and nb[1] and nb[2], f'on the iPad: the score with its 12 pages and the marking, and the photo as a score {nb}')
        ta = await JA("return document.querySelector('#toast').textContent")
        ok('Sent to' in ta, f'A is told it was added: "{ta}"')
        await JB("await sleep(300); document.querySelector('#grid .card')?.click(); await sleep(2500);")
        await B.screenshot(path=SP + 'near_b_open.png')
        # a second time, refused: nothing arrives
        await JA("document.querySelector('#nrTabs [data-tab=scores]').click(); await sleep(200); document.querySelector('#nrList .nr-pickrow').click(); await sleep(200); document.querySelector('#nrSend').click();")
        await run(2)
        await JB("[...document.querySelectorAll('.ask-back button')].find((b) => b.textContent === 'Decline')?.click();")
        await run(2)
        ta = await JA("return document.querySelector('#toast').textContent")
        n2 = await JB("const m = await import('/js/db.js'); return (await m.db.all('scores')).length + ((await m.db.get('kv', 'phoneOwn'))?.v || []).length")
        ok('said no' in ta and n2 == 2, f'declined: A told "{ta}", nothing more on B ({n2})')
        await b.close()
    print('errors', errs[:5]); print('PASS' if all(res) and not errs else 'FAIL')
asyncio.run(main())
