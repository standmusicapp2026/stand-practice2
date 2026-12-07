# (studiostitch) Studio's long line joins one line of music onto the next. Where the line of music ends
# with a barline on the page, the long line must have one at the join: as thick and as tall as the
# page's own barlines, on the staff lines of both sides, never two side by side; and none where the
# page has none. Clean (engraved) pages and scans, in WebKit. Pictures of every join are kept in OUT.
#   WWW/PORT: the app (PORT default 8765). PAGES: comma list of PDFs (default a few clean and scanned).
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad'
OUT = os.environ.get('OUT', f'{SP}/stitch'); os.makedirs(OUT, exist_ok=True)
PORT = os.environ.get('PORT', '8765')
PICK = int(os.environ.get('PICK', '0'))   # (1: through the picker, as a musician chooses the page)
O = '/home/claude/omreval'
F = '/home/claude/fixtures'
# (clean pages and scans drawn straight in; and scans through the picker — the scans' barlines grey and
# soft, a pale seam showed between the barline and the staff carried on)
DEF = [f'{O}/mntr/2112.pdf', f'{O}/mntr/2202.pdf', f'{O}/mntr/2341.pdf', f'{O}/mntrscan/2202b.pdf', f'{O}/mntrscan/2341a.pdf', f'pick:{F}/scan10.pdf#1', f'pick:{F}/scan10.pdf#6', f'pick:{F}/scan10.pdf#8', f'pick:{F}/real/cello2.pdf#3', f'pick:{O}/mntrscan/2112a.pdf']
PAGES = [p for p in os.environ.get('PAGES', ','.join(DEF)).split(',') if p]
JS = r"""async ([b64, W, PG]) => {
  const S = await import('/js/studio.js'); let c, o;
  if (b64) {
    const { openDocument } = await import('/js/score.js'); const bin = atob(b64), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const doc = await openDocument({ kind: 'pdf', data: u.buffer }); const [pw, ph] = doc.sizes[PG]; const H = Math.round(W * ph / pw);
    c = document.createElement('canvas'); await doc.render(PG, c, W, H);
    o = await S._addScoreFrom(c);
  } else { await window.__ad; c = window.__reg.canvas; o = S._studio.P.overlays.find((q) => q.kind === 'score'); }
  const st = S._studio.strips.get(o.id).canvas, L = o.layout, sp = L.sp, K = S._studio.strips.get(o.id).k || 1;
  const sd = st.getContext('2d').getImageData(0, 0, st.width, st.height).data, Ws = st.width;
  const pd = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const lum = (d, w, x, y) => d[(y * w + x) * 4];
  // (a barline at x: dark on every row from the top line to the bottom line)
  const barAt = (d, w, x, yT, yB, th = 160) => { let n = 0, m = 0; for (let y = Math.round(yT); y <= Math.round(yB); y++) { m++; if (lum(d, w, x, y) < th) n++; } return n / Math.max(1, m); };
  const bar2 = (d, w, x, yT, yB) => { const f = barAt(d, w, x, Math.round(yT) + 1, Math.round(yB) - 1); const o = (yB - yT) / 4 * 0.7; return lum(d, w, x, Math.round(yT - o)) < 160 || lum(d, w, x, Math.round(yB + o)) < 160 ? 0 : f; };
  const joins = [], info = globalThis.__stitch || [];
  for (let i = 0; i + 1 < L.segs.length; i++) {
    const A = L.segs[i], B = L.segs[i + 1], qa = info[i], qb = info[i + 1];
    const xa = A.sx + Math.round(A.sX1 ?? A.w) - 1, xb = B.sx + Math.round(B.sX0 ?? 0);
    const aT = A.dy + (qa && qa.R ? qa.R[0] : A.staff), aB = A.dy + (qa && qa.R ? qa.R[4] : A.staff + 4 * sp);
    const bT = B.dy + (qb && qb.L ? qb.L[0] : B.staff), bB = B.dy + (qb && qb.L ? qb.L[4] : B.staff + 4 * sp);
    // in the long line: dark columns through the staff, from a space and a half before the end of
    // the line to the start of the next
    const cols = [];
    for (let x = Math.max(0, Math.round((xa - sp * 1.5) * K)); x <= Math.min(Ws - 1, Math.round((xb + sp * 0.5) * K)); x++) { const yT = Math.min(aT, bT) * K, yB = Math.max(aB, bB) * K; const f = x < xb * K ? bar2(sd, Ws, x, aT * K, aB * K) : bar2(sd, Ws, x, bT * K, bB * K); cols.push([x, +f.toFixed(2)]); }
    // on the page: the end of the line of music (A.x + sX1 on the page, its staff A.y + staff)
    const px1 = A.x + (A.sX1 ?? A.w), pT = A.y + sp * 3.6, pcols = [];
    // (a stem is no barline: dark past the staff, above or below — bar2)
    for (let x = Math.round(px1 - sp * 1.5); x <= Math.round(px1 + sp * 0.6); x++) if (x >= 0 && x < c.width) pcols.push([x, +bar2(pd, c.width, x, pT, pT + 4 * sp).toFixed(2)]);
    // (the staff lines carried on from the barline: no pale seam through them just after it)
    let barR = -1; for (const [x, f] of cols) if (f >= 0.9 && x <= (xa + 1) * K + 1) barR = x;
    let seam = 0;
    if (barR >= 0 && qa && qa.R) for (let x = barR + 1; x <= Math.round((xa + sp * 0.6) * K); x++) {
      let pale = false;
      for (let k = 0; k < 5; k++) { const y = Math.round((A.dy + qa.R[k]) * K); let mn = 255; for (let dy = -2; dy <= 2; dy++) mn = Math.min(mn, lum(sd, Ws, x, y + dy)); if (mn > 200) pale = true; }
      if (pale) seam++;
    }
    const rowv = []; for (let x = Math.round((xa - 3) * K); x <= Math.round((xa + 8) * K); x++) rowv.push(lum(sd, Ws, x, Math.round(aT * K)));
    joins.push({ seam, rowv, i, xa, xb, aT, aB, bT, bB, cols, pcols, px1, pT, sX1: A.sX1, w: A.w });
  }
  // the page's own barlines: how thick (the dark columns of each)
  const crops = [];
  for (const j of joins) {
    const CW = +(globalThis.__cropW || 4), x0 = Math.max(0, Math.round((j.xa - sp * CW) * K)), x1 = Math.min(Ws, Math.round((j.xb + sp * CW) * K)), y0 = Math.max(0, Math.round((Math.min(j.aT, j.bT) - sp * 3) * K)), y1 = Math.min(st.height, Math.round((Math.max(j.aB, j.bB) + sp * 3) * K));
    const cc = document.createElement('canvas'); cc.width = (x1 - x0) * 3; cc.height = (y1 - y0) * 3; const g = cc.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(st, x0, y0, x1 - x0, y1 - y0, 0, 0, cc.width, cc.height);
    const px0 = Math.max(0, Math.round(j.px1 - sp * 6)), py0 = Math.max(0, Math.round(j.pT - sp * 3));
    const pc = document.createElement('canvas'); pc.width = Math.round(sp * 8 * 3); pc.height = Math.round(sp * 10 * 3); const g2 = pc.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(c, px0, py0, sp * 8, sp * 10, 0, 0, pc.width, pc.height);
    crops.push([cc.toDataURL('image/png').split(',')[1], pc.toDataURL('image/png').split(',')[1]]);
  }
  let whole = null; if (globalThis.__cropW > 4) { const wc = document.createElement('canvas'); wc.width = Math.min(4000, st.width); wc.height = Math.round(st.height * wc.width / st.width); wc.getContext('2d').drawImage(st, 0, 0, wc.width, wc.height); whole = wc.toDataURL('image/png').split(',')[1]; }
  return { dbg: globalThis.__endBarDbg || null, sp, K, n: L.segs.length, joins, crops, whole, segs: L.segs.map((q) => [q.x, q.y, q.w, q.sx, q.sX0, q.sX1, q.dy]) };
}"""
def runs(cols, th, gap=1):
    # (a pale column or two inside one barline — a scan's grey line, sharpened — is not two barlines:
    # a double barline's two lines are a third of a space apart or more)
    r = []; cur = None
    for x, f in cols:
        if f >= th:
            if cur and x <= cur[1] + gap: cur[1] = x
            else: cur = [x, x]; r.append(cur)
    return r
async def main():
    fails = 0
    async with async_playwright() as p:
        for path in PAGES:
          b = await p.webkit.launch()
          for attempt in range(2):
           try:
            pg = await (await b.new_context(viewport={'width': 1366, 'height': 1024})).new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e) + ' ' + (e.stack or '')[:300]))
            await pg.add_init_script("window.__noTour = true; window.__noTempo = true; window.__cropW = " + os.environ.get("CROPW", "4") + "; " + os.environ.get("INIT", ""))
            await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
            await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }")
            # (Studio's state as it is open — WebKit here takes no video file: the long line needs none)
            await pg.evaluate("async () => { const S = await import('/js/studio.js'); const ST = S._studio; document.querySelector('#studio').hidden = false; document.body.classList.add('in-studio'); ST.P = { takeId: 'x', format: '9:16', fit: 'fill', pan: { x: 0.5, y: 0.5 }, bg: '#14171f', overlays: [], trim: { a: 0, b: 10 }, sound: {} }; ST.dur = 10; }")
            # (path#n: page n of the PDF, from 0)
            # (pick:path — through the picker, as a musician chooses the page)
            pick = PICK or path.startswith('pick:'); path = path[5:] if path.startswith('pick:') else path
            fp, _, pn = path.partition('#'); pn = int(pn or 0)
            name = os.path.splitext(os.path.basename(fp))[0] + ('s' if 'scan' in fp else '') + (f'p{pn}' if pn else '')
            if pick:
                # (as a musician does it: the PDF in the picker, the whole page chosen)
                name += 'k'
                await pg.evaluate("""async () => { const S = await import('/js/studio.js'); const P = await import('/js/picker.js');
                  globalThis.__studioPick = async (...a) => { const r = await P.pickRegion(...a); window.__reg = r; return r; }; window.__ad = S._addScore(); }""")
                await pg.wait_for_selector('#pkLib input[type=file]', state='attached', timeout=30000)
                # (one page of the PDF on its own: the picker opens at its first page)
                if pn:
                    import subprocess
                    one = f'{OUT}/_{os.path.basename(fp)[:-4]}_{pn}.pdf'; subprocess.run(['pdfseparate', '-f', str(pn + 1), '-l', str(pn + 1), fp, one], check=True); fp = one
                await pg.set_input_files('#pkLib input[type=file]', fp)
                await pg.wait_for_function("() => !document.querySelector('#pkAll').hidden", timeout=180000, polling=300)
                for _ in range(3): await pg.wait_for_timeout(800); await pg.evaluate("() => document.querySelector('#pkAll').click()")
                await pg.wait_for_function("() => { if (!document.querySelector('#pkDone').disabled) return true; document.querySelector('#pkAll').click(); return false; }", timeout=120000, polling=1000)
                await pg.evaluate("() => document.querySelector('#pkDone').click()")
                r = await pg.evaluate(JS, [None, 0, 0])
            else:
                data = base64.b64encode(open(fp, 'rb').read()).decode()
                r = await pg.evaluate(JS, [data, 2000, pn])
            if r.get('dbg'): print('endBar', r['dbg'])
            if r.get('whole'): open(f"{OUT}/{name}_whole.png", 'wb').write(base64.b64decode(r['whole'])); print(r['segs'], r['K'])
            for j, (cc, pc) in zip(r['joins'], r['crops']):
                open(f"{OUT}/{name}_{j['i']}.png", 'wb').write(base64.b64decode(cc)); open(f"{OUT}/{name}_{j['i']}_page.png", 'wb').write(base64.b64decode(pc))
                K = r['K']
                # the page: a barline at the line's end (dark through the staff, near its end)
                pb = runs(j['pcols'], 0.9, max(1, int(r['sp'] * 0.15))); pageBar = bool(pb) and pb[-1][1] >= j['px1'] - r['sp'] * 0.8
                sb = runs([c for c in j['cols'] if c[0] <= (j['xa'] + 1) * K + 1], 0.9, max(1, int(r['sp'] * K * 0.15))); stripBar = bool(sb) and sb[-1][1] >= (j['xa'] - r['sp'] * 0.8) * K
                # (two barlines side by side at the join: a double barline on the page is one too)
                nS = len([q for q in sb if q[1] >= (j['xa'] - r['sp'] * 1.2) * K]); nP = len([q for q in pb if q[1] >= j['px1'] - r['sp'] * 1.2])
                tooMany = nS > max(1, nP)
                ok = (stripBar == pageBar) and not tooMany and j['seam'] == 0
                if os.environ.get('ROWV'): print(j['xa'], j['xb'], K, j['rowv'])
                fails += not ok
                print(('ok   ' if ok else 'FAIL ') + f"{name} join {j['i']}: page barline {pageBar} {pb[-2:] if pb else ''}  strip barline {stripBar} {sb[-2:] if sb else ''} seam {j['seam']}  (end {j['px1']:.0f}, sp {r['sp']:.1f})", flush=True)
            if errs: print('FAIL errors', errs[:3]); fails += 1
            await pg.context.close()
            break
           except Exception as e:
            print(f'{path}: browser lost ({str(e)[:60]}), again', flush=True)
            try: await b.close()
            except Exception: pass
            b = await p.webkit.launch()
            if attempt: print(f'FAIL {path}: could not be drawn'); fails += 1
          await b.close()
    print('failed checks:', fails); sys.exit(1 if fails else 0)
asyncio.run(main())
