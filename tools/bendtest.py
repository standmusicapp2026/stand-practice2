# (bendtest) Pages flattened from a photo with their corners taken a little wrong: how level the staff
# lines are after the review straightens them — as now (one turn) and with the bend undone too.
# Metric: the staff lines' slope in a 5 x 6 grid of patches, mean and worst, in degrees.
import asyncio, base64, glob, json, os, sys
from playwright.async_api import async_playwright
PAGES = sorted(glob.glob(os.environ.get('PAGES', '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/bend/pages/*.png')))
JS = r'''
async ({ src, e, seed }) => {
  const S = await import('/js/scan.js');
  const img = new Image(); img.src = src; await img.decode();
  const c0 = document.createElement('canvas'); c0.width = img.width; c0.height = img.height; c0.getContext('2d').drawImage(img, 0, 0);
  let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff * 2 - 1; };
  const W = c0.width, H = c0.height;
  // the quad taken (each corner a little off), mapped onto the whole output
  const q = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => [x + rnd() * e * W, y + rnd() * e * H]);
  const hom = (P, Q) => { const A = [], b = []; for (let i = 0; i < 4; i++) { const [x, y] = P[i], [u, v] = Q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    const n = 8, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
    return M.map((r, i) => r[n] / r[i]); };
  const h = hom([[0, 0], [W, 0], [W, H], [0, H]], q);
  const sd = c0.getContext('2d').getImageData(0, 0, W, H).data, c1 = document.createElement('canvas'); c1.width = W; c1.height = H;
  const g = c1.getContext('2d'), im = g.createImageData(W, H), od = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const z = h[6] * x + h[7] * y + 1, u = (h[0] * x + h[1] * y + h[2]) / z, v = (h[3] * x + h[4] * y + h[5]) / z, o = (y * W + x) * 4;
    const xi = Math.round(u), yi = Math.round(v); if (xi < 0 || yi < 0 || xi >= W || yi >= H) { od[o] = od[o + 1] = od[o + 2] = 255; } else { const i = (yi * W + xi) * 4; od[o] = sd[i]; od[o + 1] = sd[i + 1]; od[o + 2] = sd[i + 2]; } od[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  // measure: slope per patch, 5 x 6
  const measure = (cv) => { const w = cv.width, hh = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, hh).data, out = [];
    const GX = 5, GY = 6, pw = Math.floor(w / GX), ph = Math.floor(hh / GY);
    for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) { const xs = [], ys = [];
      for (let y = gy * ph; y < gy * ph + ph; y++) for (let x = gx * pw; x < gx * pw + pw; x++) { const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 300) { xs.push(x - gx * pw - pw / 2); ys.push(y - gy * ph); } }
      if (xs.length < 200) continue;
      const sc = (t) => { const r = new Float32Array(ph + pw + 4); for (let i = 0; i < xs.length; i++) { const rr = ys[i] - xs[i] * t + pw / 2 + 1, k = Math.floor(rr), fr = rr - k; if (k >= 0 && k + 1 < r.length) { r[k] += 1 - fr; r[k + 1] += fr; } } let a = 0; for (const v of r) a += v * v; return a; };
      let best = 0, bs = -1, sum = 0, n = 0; for (let t = -0.08; t <= 0.0801; t += 0.002) { const a = sc(t); sum += a; n++; if (a > bs) { bs = a; best = t; } } for (let t = best - 0.002; t <= best + 0.00201; t += 0.0002) { const a = sc(t); if (a > bs) { bs = a; best = t; } }
      if (bs / (sum / n) < 1.4) continue; out.push(Math.abs(Math.atan(best) * 180 / Math.PI)); }
    out.sort((a, b) => a - b); return { mean: out.reduce((a, b) => a + b, 0) / Math.max(1, out.length), worst: out[out.length - 1] || 0, n: out.length }; };
  const t0 = performance.now();
  const sk = S.estimateSkew(c1); const base = S.rotateSmall(c1, sk);
  const t1 = performance.now();
  const f = S.estimateBend(base); const dbg = []; const nu = S.straightenBend(base);
  const t2 = performance.now();
  return { before: measure(c1), base: measure(base), nu: measure(nu), bent: nu !== base, f, dbg, ms: [Math.round(t1 - t0), Math.round(t2 - t1)], size: [W, H] };
}
'''
async def main():
    port = os.environ.get('PORT', '8893')
    es = [float(x) for x in os.environ.get('ES', '0,0.01,0.02').split(',')]
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page()
        await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_timeout(1000)
        for e in es:
            agg = {'before': [], 'base': [], 'nu': []}; pn = 0; worse = 0; bent = 0; ms = []
            for k, f in enumerate(PAGES):
                src = 'data:image/png;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
                for seed in ([1] if e == 0 else [11, 22, 33]):
                    r = await pg.evaluate(JS, {'src': src, 'e': e, 'seed': seed + k * 7})
                    if os.environ.get('DBG'): print(r['dbg'][-3:], r['base']['mean']); 
                    for m in agg: agg[m].append((r[m]['mean'], r[m]['worst']))
                    pn += r['base']['n']; bent += r['bent']; ms.append(sum(r['ms']))
                    if r['nu']['mean'] > r['base']['mean'] + 0.03: worse += 1; print('  worse', os.path.basename(f), seed, r['base'], r['nu'], r['f'], flush=True)
            fmt = lambda L: f"mean {sum(a for a, _ in L)/len(L):.3f}°  worst-patch avg {sum(w for _, w in L)/len(L):.3f}°"
            print(f'error {e}: n={len(agg["base"])} patches~{pn/len(agg["base"]):.1f}  before {fmt(agg["before"])} | now {fmt(agg["base"])} | new {fmt(agg["nu"])} | bent {bent} worse {worse} | ms avg {sum(ms)/len(ms):.0f}', flush=True)
        await b.close()
asyncio.run(main())
