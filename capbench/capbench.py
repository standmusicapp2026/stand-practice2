"""Capture in real life: what photographing and scanning costs the reading.
For each test page: Capture's reading of the clean page (the reference), then of each of its made-up
photos cut out with the true corners and cleaned by the app as it was (PORT_OLD) and as it is now
(PORT_NEW). Agreement = 1 - edit distance between the two readings' notes (position, value, dots,
rest) / notes in the reference; bars = same number of bars."""
import asyncio, base64, json, os, numpy as np, cv2
from playwright.async_api import async_playwright
OLD, NEW = os.environ.get('PORT_OLD', '8838'), os.environ.get('PORT_NEW', '8836')
PW, PH = 1240, 1754
CLEAN = r'''async (src) => { const S = await import('/js/scan.js'); const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
  S.cleanPage(c, { contrast: 55, grey: true }); try { S.trimEdges(c); } catch {} if (globalThis.__fin || !globalThis.__newClean) S.finishPage(c); return c.toDataURL('image/png'); }'''
READ = r'''async (src) => { const O = await import('/js/omr.js'); const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
  let res = null; try { res = await O.recogniseBest(c, { lines: 'all' }); } catch (e) { return { err: String(e).slice(0, 100) }; }
  if (!res) return { bars: [] };
  return { bars: res.bars.map((b) => b.map((e) => e.rest ? 'r' + e.t + '.' + (e.dots || 0) : (e.ps || []).join(',') + '/' + e.t + '.' + (e.dots || 0))) }; }'''
def ed(a, b):
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[len(b)]
def agree(ref, got):
    a = [x for b in ref for x in b]; b = [x for bb in got for x in bb]
    return 1 - ed(a, b) / max(1, len(a))
def png(img): return 'data:image/png;base64,' + base64.b64encode(cv2.imencode('.png', img)[1]).decode()
async def main():
    pages = json.load(open('pages.json'))[:int(os.environ.get('NP', '99'))]; res = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        po = await b.new_page(); await po.goto(f'http://localhost:{OLD}/index.html'); await po.evaluate('globalThis.__fin = true')
        pn = await b.new_page(); await pn.goto(f'http://localhost:{NEW}/index.html')
        await pn.wait_for_timeout(1000)
        refs = {}
        for k in pages:
            img = cv2.resize(cv2.imread(f'png/{k}.png'), (PW, PH), interpolation=cv2.INTER_AREA)
            refs[k] = (await pn.evaluate(READ, png(img)))['bars']
        for f in sorted(os.listdir('photos')):
            if not f.endswith('.json'): continue
            m = json.load(open('photos/' + f))
            if m['piece'] not in pages: continue
            if os.environ.get('SUBSET') and m['id'] not in json.load(open('subset.json')): continue
            ph = cv2.imread('photos/' + f.replace('.json', '.jpg'))
            q = np.float32(m['pages'][0]['quad'])
            M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [PW, 0], [PW, PH], [0, PH]]))
            w = cv2.warpPerspective(ph, M, (PW, PH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            row = {'id': m['id'], 'kind': m['kind'], 'piece': m['piece']}
            for tag, pg in (('old', po), ('new', pn)):
                cleaned = await pg.evaluate(CLEAN, png(w))
                r = await pn.evaluate(READ, cleaned)
                row[tag] = round(agree(refs[m['piece']], r.get('bars', [])), 3)
                row[tag + '_bars'] = len(r.get('bars', [])) == len(refs[m['piece']])
            res.append(row); print(json.dumps(row), flush=True)
        await b.close()
    json.dump(res, open('capres.json', 'w'))
    for kind in ('sheet', 'dark', 'old', 'book', 'screen', 'all'):
        rr = [x for x in res if kind == 'all' or x['kind'] == kind]
        print(f"{kind:7s} n={len(rr):3d}  notes kept: before {np.mean([x['old'] for x in rr]):.3f}  now {np.mean([x['new'] for x in rr]):.3f}   bars right: before {np.mean([x['old_bars'] for x in rr]):.2f}  now {np.mean([x['new_bars'] for x in rr]):.2f}")
asyncio.run(main())
