import json, glob, sys, numpy as np, cv2
_g = {'__name__': 'lib'}; exec(open('clean.py').read(), _g); clean, clean2 = _g['clean'], _g['clean2']
exec(open('bench.py').read().split('def iou')[0].split('JS_DETECT')[0].replace('from playwright.async_api import async_playwright', ''))
exec('def f1' + open('bench.py').read().split('def f1')[1].split('def iou')[0])
import os
kw = json.loads(os.environ.get('KW', '{}'))
res = {}
for fj in sorted(glob.glob('photos/*.json'))[::int(os.environ.get('STEP','1'))]:
    m = json.load(open(fj)); img = cv2.imread(fj.replace('.json', '.jpg'))
    for k, pp in enumerate(m['pages']):
        q = np.float32(pp['quad']); M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [1240, 0], [1240, 1754], [0, 1754]]))
        pg = cv2.warpPerspective(img, M, (1240, 1754), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        out = (clean2 if os.environ.get('V2') else clean)(pg, **kw)
        truth = cv2.resize(cv2.imread(pp['src'], cv2.IMREAD_GRAYSCALE), (1240, 1754), interpolation=cv2.INTER_AREA)
        if os.environ.get('SAVE'): cv2.imwrite(f"out_proto/{m['id']:03d}_{k}.png", out)
        res.setdefault(m['kind'], []).append(f1(out, truth))
allc = [c for v in res.values() for c in v]
for kind, cs in list(res.items()) + [('all', allc)]:
    print(f'{kind:7s} ' + ' '.join(f"{k}={np.mean([c[k] for c in cs]):.3f}" for k in ('f1', 'prec', 'rec', 'weight', 'specks', 'grey')))
