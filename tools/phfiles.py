# (phfiles) The iPhone puts the scores that came from the iPad in Files › On My iPhone › Stand › Scores,
# each in its folder, as a PDF (pages kept as pictures put together into one PDF); only once — the
# second time nothing is written again. Files is faked: what the app asks to write is kept and looked at.
import asyncio, json, copy, os, base64
from playwright.async_api import async_playwright
res = []
def ok(c, m): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m, flush=True)
FAKE = """window.__noTour = true; window.standCaps = Object.assign(window.standCaps || {}, { files: 4 }); window.__wrote = []; const open = {};
window.webkit = { messageHandlers: { standSave: { postMessage: (m) => {
  if (m.op === 'begin') open[m.id] = { folder: m.folder, name: m.name, n: 0, head: '' };
  else if (m.op === 'chunk') { const o = open[m.id]; if (!o.head) o.head = atob(m.data.slice(0, 12)).slice(0, 5); o.n += Math.floor(m.data.length * 3 / 4); setTimeout(() => window.standSavedChunk && window.standSavedChunk({ id: m.id }), 5); }
  else if (m.op === 'end') { const o = open[m.id]; window.__wrote.push(o); setTimeout(() => window.standSaved({ id: m.id, ok: true, path: o.folder + '/' + o.name }), 10); }
  else if (m.op === 'remove') window.__wrote.push({ removed: m.path });
} } } };"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); port = os.environ.get('PORT', '8765')
        ipad = await (await b.new_context(viewport={'width': 1180, 'height': 820})).new_page()
        await ipad.add_init_script('window.__noTour = true;')
        errs = []; ipad.on('pageerror', lambda e: errs.append('ipad ' + str(e)))
        await ipad.goto(f'http://localhost:{port}/index.html'); await ipad.wait_for_timeout(1200)
        await ipad.evaluate("() => document.querySelector('#welGo')?.click()")
        await ipad.set_input_files('#importInput', '/home/claude/fixtures/vector8.pdf'); await ipad.wait_for_timeout(5000)
        L = json.loads(await ipad.evaluate("async () => JSON.stringify(await window.__answerPhone({ what: 'list' }))"))
        one = await ipad.evaluate("async (id) => { const info = await window.__answerPhone({ what: 'scoreinfo', id }); const pages = []; for (let i = 0; i < info.n; i++) pages.push(await window.__answerPhone({ what: 'page', id, i })); return JSON.stringify({ info, pages }); }", L['scores'][0]['id'])
        base = L['scores'][0]; lst = []
        for i, (t, c, fid, fn) in enumerate([('Suite No. 1', 'Bach', 'f1', 'Bach suites'), ('Suite No. 2', 'Bach', 'f1', 'Bach suites'), ('Sonata', 'Brahms', '', '')]):
            x = copy.deepcopy(base); x.update(id='s%d' % i, title=t, composer=c, fid=fid, folder=fn, stamp=1000 + i); x.pop('src', None); lst.append(x)
        LS = json.dumps({'v': 1, 'at': 1, 'scores': lst})
        ph = await (await b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).new_page()
        await ph.add_init_script(FAKE)
        ph.on('pageerror', lambda e: errs.append('phone ' + str(e)))
        await ph.goto(f'http://localhost:{port}/index.html'); await ph.wait_for_timeout(1500)
        await ph.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
        await ph.evaluate("(a) => { const [l, o] = a; window.__askIpadTest = async (q) => { await new Promise(r => setTimeout(r, 60)); const O = JSON.parse(o); return q.what === 'list' ? JSON.parse(l) : q.what === 'scoreinfo' ? { ...O.info, id: q.id, stamp: undefined, src: undefined } : O.pages[q.i]; }; }", [LS, one])
        J = lambda js: ph.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#phScoresBar').click(); await sleep(5000);")
        for _ in range(30):
            if len(await J("return window.__wrote")) >= 3: break
            await ph.wait_for_timeout(1000)
        w = await J("return window.__wrote")
        print(json.dumps(w))
        names = sorted((x.get('folder', ''), x.get('name', '')) for x in w if 'name' in x)
        ok(names == [('Scores', 'Brahms - Sonata.pdf'), ('Scores/Bach suites', 'Bach - Suite No. 1.pdf'), ('Scores/Bach suites', 'Bach - Suite No. 2.pdf')], f'three PDFs in their folders {names}')
        ok(all(x.get('head') == '%PDF-' and x.get('n', 0) > 20000 for x in w if 'name' in x), 'each is a real PDF, with its pages: ' + str([x.get('n') for x in w if 'name' in x]))
        await J("window.__wrote = []; await window.__mirrorPhoneScores(); await sleep(300);")
        ok(await J("return window.__wrote.length") == 0, 'the second time nothing is written again')
        ok(not errs, f'no errors {errs[:3]}')
        await b.close()
    print('errors', errs[:3]); print('PASS' if all(res) else 'FAIL')
asyncio.run(main())
