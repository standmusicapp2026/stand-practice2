# Capture against the truth: a real engraved score (Mutopia: LilyPond PDF with its MIDI). Each page
# is read as Capture reads it (all its lines); the notes read are lined up with the MIDI's notes:
# how many are right (pitch, in order), how many missing, how many extra.
import asyncio, json, sys, os, base64, subprocess, glob
from playwright.async_api import async_playwright
sys.path.insert(0, '/home/claude/tools'); from midinotes import read as midi_read
PDF, MIDS = sys.argv[1], sys.argv[2].split(',')
PAGES = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else None
DPI = int(os.environ.get('DPI', '150'))
truth = []
for m in MIDS:
    ns = midi_read(m); groups = []
    for t, p in ns:
        if groups and groups[-1][0] == t: groups[-1][1].add(p)
        else: groups.append([t, {p}])
    truth += [g[1] for g in groups]
def align(read, tru, meta=None):
    # semi-global: the read page is matched in full against any stretch of the truth
    n, m = len(read), len(tru); INF = 10**9
    D = [[0] * (m + 1)] + [[INF] * (m + 1) for _ in range(n)]
    for i in range(1, n + 1):
        D[i][0] = i
        for j in range(1, m + 1):
            r, t = read[i - 1], tru[j - 1]
            hit = 0 if (r & t) else (0.5 if any(abs(a - b) in (1, 12) for a in r for b in t) else 1)
            D[i][j] = min(D[i-1][j-1] + hit, D[i-1][j] + 1, D[i][j-1] + 1)
    j = min(range(m + 1), key=lambda q: D[n][q]); end = j
    i = n; ok = semi = sub = ins = dele = 0; errs = []
    while i > 0 and j > 0:
        r, t = read[i - 1], tru[j - 1]
        hit = 0 if (r & t) else (0.5 if any(abs(a - b) in (1, 12) for a in r for b in t) else 1)
        if D[i][j] == D[i-1][j-1] + hit:
            if hit == 0: ok += 1
            elif hit == 0.5: semi += 1; errs.append(('off', meta[i-1] if meta else None, sorted(r), sorted(t)))
            else: sub += 1; errs.append(('wrong', meta[i-1] if meta else None, sorted(r), sorted(t)))
            i -= 1; j -= 1
        elif D[i][j] == D[i-1][j] + 1: ins += 1; errs.append(('extra', meta[i-1] if meta else None, sorted(r), None)); i -= 1
        else: dele += 1; errs.append(('missing', None, None, sorted(t))); j -= 1
    ins += i
    if os.environ.get('V'):
        for e in reversed(errs): print('   ', e[0], 'bar', e[1]['bar'] if e[1] else '-', 'read', e[2], 'truth', e[3], ('ps %s acc %s clef %s key %s sys %s x %s t %s' % (e[1]['ps'], e[1]['acc'], e[1]['clef'], e[1]['key'], e[1].get('sys'), e[1].get('x'), e[1].get('t'))) if e[1] else '')
    return {'ok': ok, 'off1': semi, 'wrong': sub, 'extra': ins, 'missing': dele, 'span': end - j}
async def main():
    npages = int(subprocess.run(['pdfinfo', PDF], capture_output=True, text=True).stdout.split('Pages:')[1].split()[0])
    pages = PAGES or list(range(1, npages + 1))
    tmp = '/tmp/claude-0/capeval'; os.makedirs(tmp, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1000)
        if os.environ.get('G'): await pg.evaluate('(g) => Object.assign(globalThis, JSON.parse(g))', os.environ['G'])
        pg.on('console', lambda m: print(m.text[:3000]) if m.text.startswith('SHDBG') else None)
        tot = {'ok': 0, 'off1': 0, 'wrong': 0, 'extra': 0, 'missing': 0, 'span': 0}
        for n in pages:
            subprocess.run(['pdftoppm', '-r', str(DPI), '-f', str(n), '-l', str(n), '-png', '-singlefile', PDF, f'{tmp}/p{os.getpid()}'], check=True)
            data = 'data:image/png;base64,' + base64.b64encode(open(f'{tmp}/p{os.getpid()}.png', 'rb').read()).decode()
            if os.environ.get('PHOTO'):
                # the page as a phone photo of it (slanted, uneven light, grain, jpeg), read the way the app reads photos
                subprocess.run(['python3', '/home/claude/tools/mkphoto.py', f'{tmp}/p{os.getpid()}.png', f'{tmp}/p{os.getpid()}.jpg', str(int(os.environ['PHOTO']) * 100 + n)], check=True, capture_output=True)
                data = 'data:image/jpeg;base64,' + base64.b64encode(open(f'{tmp}/p{os.getpid()}.jpg', 'rb').read()).decode()
            r = await pg.evaluate("""async (src) => {
              const O = await import('/js/omr.js'); const M = await import('/js/compose/model.js');
              const img = new Image(); img.src = src; await img.decode();
              const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
              let cr = c;
              if (src.startsWith('data:image/jpeg')) {
                const S = await import('/js/scan.js');
                const canv = (im, k) => { const q = document.createElement('canvas'); q.width = Math.round(im.width * k); q.height = Math.round(im.height * k); q.getContext('2d').drawImage(im, 0, 0, q.width, q.height); return q; };
                const quad = S.detectPage(canv(img, 900 / Math.max(img.width, img.height)));
                const big = canv(img, Math.min(1, (3000 * 1.35) / Math.max(img.width, img.height)));
                cr = quad ? S.warpPage(big, quad, 3000) : big;
              }
              if (globalThis.__saveWarp) globalThis.__warp = cr.toDataURL('image/png');
              if (globalThis.__shDbg) globalThis.__shDbg.length = 0;
              const r = await O.recogniseBest(cr, { lines: 'all' });
              if (globalThis.__shDbg) console.log('SHDBG ' + JSON.stringify(globalThis.__shDbg.filter((d) => d.offs.some((o) => o))));
              if (!r) return { out: [], W: cr.width };
              const BOT = { treble: 30, bass: 18, alto: 24, tenor: 22, soprano: 28, mezzo: 26 };
              const out = []; let key = r.key || 0, clef = r.clef || 'treble';
              let tiedFrom = new Set(), gWas = new Set(), gTies = new Set(), gX = null;
              r.bars.forEach((bar, bi) => {
                const ch = (r.changes && r.changes[bi]) || {};
                if (ch.key !== undefined) key = ch.key; if (ch.clef) clef = ch.clef;
                const accs = new Map();
                // (both voices of the bar, in the order they stand: the second voice sounds too)
                const w2 = r.v2 && r.v2[bi]; const all = w2 && w2.length ? [...bar, ...w2].sort((p, q) => (p.x || 0) - (q.x || 0)) : bar;
                for (const it of all) {
                  if (it.clef) clef = it.clef;
                  if (it.rest || !it.ps || !it.ps.length || it.grace === true) continue;
                  // (a grace note read with the note after it: played just before it, as the MIDI has it)
                  if (it.grace && typeof it.grace === 'object' && typeof it.grace.p === 'number' && !(globalThis.__evalNoGrace)) {
                    const gs = (BOT[it.clef || clef] ?? 30) + it.grace.p;
                    out.push({ set: [M.midiOf(gs, accs.has(gs) ? accs.get(gs) : M.keyAlter(key, gs))], bar: bi + 1, ps: [it.grace.p], acc: null, clef: it.clef || clef, key, x: Math.round(it.x || 0) - 30, sys: r.barSys ? r.barSys[bi] : null, t: 0, grace: true });
                  }
                  const set = [];
                  // (a note tied from the one before is not played again: the MIDI has it once)
                  const tiedNow = new Set((it.ties || []).map((q) => (typeof q === 'object' ? q.p : q)));
                  // (two voices at the same place sound at once: the ties into them are those from before
                  // that place, and the ties out of it are all of theirs)
                  const xi = it.x || 0, same = gX !== null && Math.abs(xi - gX) <= 8 * cr.width / 1240;
                  if (!same) { gWas = tiedFrom; gTies = new Set(); gX = xi; }
                  const was = gWas; for (const q of tiedNow) gTies.add(q); tiedFrom = gTies;
                  for (const q of it.ps) {
                    if (was.has(q)) continue;
                    const s = (BOT[it.clef || clef] ?? 30) + q;
                    let a = it.acc && it.acc[q] !== undefined && it.acc[q] !== null ? it.acc[q] : accs.has(s) ? accs.get(s) : M.keyAlter(key, s);
                    if (it.acc && it.acc[q] !== undefined && it.acc[q] !== null) accs.set(s, it.acc[q]);
                    set.push(M.midiOf(s, a));
                  }
                  if (!set.length) continue;
                  out.push({ set, bar: bi + 1, ps: it.ps, acc: it.acc || null, clef: it.clef || clef, key, x: Math.round(it.x || 0), sys: r.barSys ? r.barSys[bi] : null, t: it.t, grace: !!it.grace });
                }
              });
              return { out, W: cr.width };
            }""", data)
            pageW = r['W'] if isinstance(r, dict) else 1240; r = r['out'] if isinstance(r, dict) else r
            if os.environ.get('SAVEWARP'):
                import base64 as _b; u = await pg.evaluate('() => globalThis.__warp || null')
                if u: open(os.environ['SAVEWARP'] + f'_{n}.png', 'wb').write(_b.b64decode(u.split(',')[1]))
            # (notes at the same place in two voices sound together: one chord, as the MIDI has it)
            mr = []
            for x in r:
                if mr and x['bar'] == mr[-1]['bar'] and x.get('sys') == mr[-1].get('sys') and abs(x['x'] - mr[-1]['x']) <= 8 * pageW / 1240: mr[-1] = {**mr[-1], 'set': sorted(set(mr[-1]['set']) | set(x['set']))}
                else: mr.append(x)
            r = mr
            read = [set(x['set']) for x in r]; meta = r
            a = align(read, truth, meta) if read else {'ok': 0, 'off1': 0, 'wrong': 0, 'extra': 0, 'missing': 0, 'span': 0}
            for k in tot: tot[k] += a[k]
            acc = a['ok'] / max(1, a['ok'] + a['off1'] + a['wrong'] + a['extra'] + a['missing'])
            print(f'page {n}: read {len(read)} notes, right {a["ok"]}, a step off {a["off1"]}, wrong {a["wrong"]}, extra {a["extra"]}, missing {a["missing"]}  -> {acc*100:.1f}%', flush=True)
        acc = tot['ok'] / max(1, tot['ok'] + tot['off1'] + tot['wrong'] + tot['extra'] + tot['missing'])
        print('TOTAL', json.dumps(tot), f'{acc*100:.1f}%'); print(errs[:3]); await b.close()
asyncio.run(main())
