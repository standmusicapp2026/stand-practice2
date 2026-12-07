"""Scan benchmark: the app's own scan code (js/scan.js, run in Chromium) on the made-up photos.
  detect : does it find the page(s)? (quad overlap with the truth)
  clean  : given the true corners, how close is the cleaned page to the clean original?
           ink F1 with 2 px tolerance, specks, grey left on the paper.
WWW (served at PORT) is the app to test; OUT a folder for the pages it makes."""
import asyncio, base64, json, glob, os, sys, numpy as np, cv2
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8836'); OUT = os.environ.get('OUT', '/home/claude/scanlab/out')
ONLY = os.environ.get('ONLY'); MODE = os.environ.get('MODE', 'detect,clean').split(',')
os.makedirs(OUT, exist_ok=True)
PW, PH = 1240, 1754

JS_DETECT = r'''async (src) => {
  const S = await import('/js/scan.js');
  const img = new Image(); img.src = src; await img.decode();
  const sm = document.createElement('canvas'); const k = 900 / Math.max(img.width, img.height);
  sm.width = Math.round(img.width * k); sm.height = Math.round(img.height * k); sm.getContext('2d').drawImage(img, 0, 0, sm.width, sm.height);
  const q = S.detectPage(sm);
  return q ? q.map(([x, y]) => [x * img.width, y * img.height]) : null;
}'''
JS_CLEAN = r'''async (src) => {
  const S = await import('/js/scan.js');
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
  S.cleanPage(c, { contrast: 55, grey: true });
  try { S.trimEdges(c); } catch {}
  if (!globalThis.__noFinish) S.finishPage(c);
  return c.toDataURL('image/png');
}'''

def f1(out, truth):
    o = out < 185; t = truth < 128   # (ink a reader sees: a grey line still reads as a line)
    k = np.ones((5, 5), np.uint8)
    td = cv2.dilate(t.astype(np.uint8), k).astype(bool); od = cv2.dilate(o.astype(np.uint8), k).astype(bool)
    prec = (o & td).sum() / max(1, o.sum()); rec = (t & od).sum() / max(1, t.sum())
    # thickness: ink pixels out vs truth (1 = same weight)
    weight = o.sum() / max(1, t.sum())
    away = ~cv2.dilate(t.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    num, lab, st, _ = cv2.connectedComponentsWithStats((o & away).astype(np.uint8), 8)
    grey = ((out < 240) & away).mean() * 100
    return dict(f1=round(2 * prec * rec / max(1e-6, prec + rec), 4), prec=round(prec, 4), rec=round(rec, 4),
                weight=round(weight, 3), specks=int(num - 1), grey=round(grey, 3))

def iou(a, b, W=1512, H=2016):
    m1 = np.zeros((H // 4, W // 4), np.uint8); m2 = m1.copy()
    cv2.fillPoly(m1, [np.int32(np.array(a) / 4)], 1); cv2.fillPoly(m2, [np.int32(np.array(b) / 4)], 1)
    return float((m1 & m2).sum() / max(1, (m1 | m2).sum()))

async def main():
    files = sorted(glob.glob('/home/claude/scanlab/photos/*.json'))
    if ONLY: files = [f for f in files if any(os.path.basename(f).startswith(x) for x in ONLY.split(','))]
    res = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(800)
        if os.environ.get('NOFINISH'): await pg.evaluate('globalThis.__noFinish = true')
        for fj in files:
            m = json.load(open(fj)); jpg = fj.replace('.json', '.jpg')
            src = 'data:image/jpeg;base64,' + base64.b64encode(open(jpg, 'rb').read()).decode()
            r = {'id': m['id'], 'kind': m['kind']}
            if 'detect' in MODE:
                q = await pg.evaluate(JS_DETECT, src)
                pages = [pp['quad'] for pp in m['pages']]
                whole = pages[0] if len(pages) == 1 else [pages[0][0], pages[1][1], pages[1][2], pages[0][3]]
                r['det_page'] = round(max(iou(q, pp) for pp in pages), 3) if q else 0
                r['det_whole'] = round(iou(q, whole), 3) if q else 0
            if 'clean' in MODE:
                sc = []
                for k, pp in enumerate(m['pages']):
                    # (the page cut out with its true corners, so only the cleaning is measured)
                    M = cv2.getPerspectiveTransform(np.float32(pp['quad']), np.float32([[0, 0], [PW, 0], [PW, PH], [0, PH]]))
                    pgw = cv2.warpPerspective(cv2.imread(jpg), M, (PW, PH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                    url = await pg.evaluate(JS_CLEAN, 'data:image/png;base64,' + base64.b64encode(cv2.imencode('.png', pgw)[1]).decode())
                    out = cv2.imdecode(np.frombuffer(base64.b64decode(url.split(',')[1]), np.uint8), cv2.IMREAD_GRAYSCALE)
                    truth = cv2.resize(cv2.imread(pp['src'], cv2.IMREAD_GRAYSCALE), (out.shape[1], out.shape[0]), interpolation=cv2.INTER_AREA)
                    cv2.imwrite(f"{OUT}/{m['id']:03d}_{k}.png", out)
                    sc.append(f1(out, truth))
                r['clean'] = sc
            res.append(r); print(json.dumps(r), flush=True)
        print('errors', errs[:3])
        await b.close()
    json.dump(res, open(f'{OUT}/_res.json', 'w'))
    # summary per kind
    for kind in ('sheet', 'book', 'screen', 'dark', 'old', 'all'):
        rr = [x for x in res if kind == 'all' or x['kind'] == kind]
        if not rr: continue
        line = f'{kind:7s} n={len(rr):3d}'
        if 'detect' in MODE: line += f"  det_page={np.mean([x['det_page'] for x in rr]):.3f} det_whole={np.mean([x['det_whole'] for x in rr]):.3f}"
        if 'clean' in MODE:
            cs = [c for x in rr for c in x['clean']]
            line += '  ' + ' '.join(f"{k}={np.mean([c[k] for c in cs]):.3f}" for k in ('f1', 'prec', 'rec', 'weight', 'specks', 'grey'))
        print(line)
asyncio.run(main())
