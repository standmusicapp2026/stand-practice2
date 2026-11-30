// Cut out by drawing round the subject: a loose line drawn round a person (or a cello…) in a photo
// becomes a clean mask of them. Where the system can find subjects (iOS 17), its mask is used, kept to
// what was drawn round; everywhere else (and when the system finds nothing there) the subject is found
// from the photo itself: the colours inside the line against those outside it (a few colour clusters
// each), then every pixel is decided together with its neighbours, more strongly where the photo has no
// edge between them (an edge-aware smoothing, a few rounds), the biggest piece inside the line kept and
// its holes filled. The result is a mask the size of the photo (a see-through PNG, black on the subject),
// as the system gives, whose edge cutrefine.js then makes clean.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// the polygon (points as fractions of the photo) filled into a w × h grid of 0/1, grown by g pixels
function polyMask(poly, w, h, grow = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); poly.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](u * w, v * h)); g.closePath(); g.fill();
  if (grow > 0) { g.lineWidth = grow * 2; g.stroke(); }
  const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  c.width = c.height = 0;
  return out;
}
// distance (in pixels, chessboard-ish two-pass) from each pixel to the nearest 0 of m
function distIn(m, w, h) {
  const D = new Float32Array(w * h), INF = 1e9;
  for (let i = 0; i < w * h; i++) D[i] = m[i] ? INF : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; if (x) v = Math.min(v, D[i - 1] + 1); if (y) v = Math.min(v, D[i - w] + 1); if (x && y) v = Math.min(v, D[i - w - 1] + 1.414); if (y && x < w - 1) v = Math.min(v, D[i - w + 1] + 1.414); D[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!D[i]) continue; let v = D[i]; if (x < w - 1) v = Math.min(v, D[i + 1] + 1); if (y < h - 1) v = Math.min(v, D[i + w] + 1); if (x < w - 1 && y < h - 1) v = Math.min(v, D[i + w + 1] + 1.414); if (y < h - 1 && x) v = Math.min(v, D[i + w - 1] + 1.414); D[i] = v; }
  return D;
}
// k colour clusters of the pixels chosen (k-means in RGB): their means, spreads and weights
function clusters(px, idx, k = 5) {
  const n = idx.length; if (!n) return [];
  const C = []; for (let j = 0; j < k; j++) { const i = idx[Math.floor(((j + 0.5) / k) * n)] * 3; C.push([px[i], px[i + 1], px[i + 2]]); }
  const lab = new Uint8Array(n), step = Math.max(1, Math.floor(n / 6000));
  for (let it = 0; it < 8; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let t = 0; t < n; t += step) {
      const i = idx[t] * 3; let b = 0, bd = 1e18;
      for (let j = 0; j < C.length; j++) { const d = (px[i] - C[j][0]) ** 2 + (px[i + 1] - C[j][1]) ** 2 + (px[i + 2] - C[j][2]) ** 2; if (d < bd) { bd = d; b = j; } }
      lab[t] = b; S[b][0] += px[i]; S[b][1] += px[i + 1]; S[b][2] += px[i + 2]; S[b][3]++;
    }
    for (let j = 0; j < C.length; j++) if (S[j][3]) C[j] = [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]];
  }
  const V = C.map(() => [0, 0]);
  for (let t = 0; t < n; t += step) { const i = idx[t] * 3, c = C[lab[t]]; V[lab[t]][0] += (px[i] - c[0]) ** 2 + (px[i + 1] - c[1]) ** 2 + (px[i + 2] - c[2]) ** 2; V[lab[t]][1]++; }
  const tot = V.reduce((a, v) => a + v[1], 0) || 1;
  return C.map((c, j) => ({ m: c, v: Math.max(120, V[j][1] ? V[j][0] / V[j][1] / 3 : 400), w: Math.max(0.02, V[j][1] / tot) })).filter((q) => q.w > 0.021 || C.length === 1);
}
// how unlikely a colour is under a set of clusters (−log of the best-fitting one)
function cost(G, r, g, b) {
  let best = 1e18;
  for (const q of G) { const d = (r - q.m[0]) ** 2 + (g - q.m[1]) ** 2 + (b - q.m[2]) ** 2, c = d / (2 * q.v) + 1.5 * Math.log(q.v) - Math.log(q.w); if (c < best) best = c; }
  return best;
}

// Felzenszwalb–Huttenlocher: neighbours joined while the colour step between them is no bigger than
// the steps already inside each side (plus k over its size); the root of each pixel's piece
function pieces(px, w, h, k) {
  const n = w * h, E = [];
  const d = (a, b) => Math.sqrt((px[a * 3] - px[b * 3]) ** 2 + (px[a * 3 + 1] - px[b * 3 + 1]) ** 2 + (px[a * 3 + 2] - px[b * 3 + 2]) ** 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < w - 1) E.push([d(i, i + 1), i, i + 1]); if (y < h - 1) E.push([d(i, i + w), i, i + w]); }
  E.sort((a, b) => a[0] - b[0]);
  const P = new Int32Array(n), Z = new Int32Array(n).fill(1), I = new Float32Array(n);
  for (let i = 0; i < n; i++) P[i] = i;
  const f = (i) => { while (P[i] !== i) { P[i] = P[P[i]]; i = P[i]; } return i; };
  for (const [wt, a0, b0] of E) { const a = f(a0), b = f(b0); if (a === b) continue; if (wt <= Math.min(I[a] + k / Z[a], I[b] + k / Z[b])) { const [r, o] = Z[a] >= Z[b] ? [a, b] : [b, a]; P[o] = r; Z[r] += Z[o]; I[r] = wt; } }
  const out = new Int32Array(n); for (let i = 0; i < n; i++) out[i] = f(i);
  return out;
}

// The subject inside a loop drawn on the photo: rgba (w × h), poly (fractions of the photo) → alpha 0…1
export function segmentLasso(rgba, w, h, poly) {
  const n = w * h, px = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { px[i * 3] = rgba[i * 4]; px[i * 3 + 1] = rgba[i * 4 + 1]; px[i * 3 + 2] = rgba[i * 4 + 2]; }
  const inside = polyMask(poly, w, h), dIn = distIn(inside, w, h);
  let maxD = 0; for (let i = 0; i < n; i++) if (dIn[i] > maxD) maxD = dIn[i];
  // (sure background: outside the loop; probably the subject: well inside it)
  const fgIdx = [], bgIdx = [], core = Math.max(2, maxD * 0.35);
  for (let i = 0; i < n; i++) { if (!inside[i]) bgIdx.push(i); else if (dIn[i] >= core * 0.15) fgIdx.push(i); }
  if (!fgIdx.length) for (let i = 0; i < n; i++) if (inside[i]) fgIdx.push(i);
  // (a loop that reaches the photo's edges leaves little outside it: the band just inside the loop then speaks for the background too)
  if (bgIdx.length < n * 0.05) for (let i = 0; i < n; i++) if (inside[i] && dIn[i] < Math.max(2, maxD * 0.08)) bgIdx.push(i);
  let FG = clusters(px, fgIdx, 8), BG = clusters(px, bgIdx, 8);
  const q = new Float32Array(n), U = new Float32Array(n);
  // the edges of the photo: how alike each pixel is to the one on its right and the one below
  const wr = new Float32Array(n), wd = new Float32Array(n); let mean = 0, cnt = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = i * 3;
    if (x < w - 1) { const d = (px[a] - px[a + 3]) ** 2 + (px[a + 1] - px[a + 4]) ** 2 + (px[a + 2] - px[a + 5]) ** 2; wr[i] = d; mean += d; cnt++; }
    if (y < h - 1) { const b = a + w * 3, d = (px[a] - px[b]) ** 2 + (px[a + 1] - px[b + 1]) ** 2 + (px[a + 2] - px[b + 2]) ** 2; wd[i] = d; mean += d; cnt++; } }
  const beta = 1 / (2 * Math.max(1, mean / Math.max(1, cnt)));
  for (let i = 0; i < n; i++) { wr[i] = Math.exp(-beta * wr[i]); wd[i] = Math.exp(-beta * wd[i]); }
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < n; i++) {
      if (!inside[i]) { U[i] = -12; continue; }
      const a = i * 3, f = cost(FG, px[a], px[a + 1], px[a + 2]), b = cost(BG, px[a], px[a + 1], px[a + 2]);
      // (deep inside the loop leans to the subject; near the line it is left to the colours)
      U[i] = clamp((b - f) * 0.6, -4, 4) + clamp((dIn[i] / Math.max(1, maxD)) * 2.4 - 0.1, -0.1, 1.9);
      if (round === 0) q[i] = 1 / (1 + Math.exp(-U[i]));
    }
    // neighbours decide together (mean field), strongly where there is no edge between them
    const L = 2.6;
    for (let it = 0; it < 12; it++) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!inside[i]) { q[i] = 0; continue; }
        let s = 0;
        if (x) s += wr[i - 1] * (2 * q[i - 1] - 1); if (x < w - 1) s += wr[i] * (2 * q[i + 1] - 1);
        if (y) s += wd[i - w] * (2 * q[i - w] - 1); if (y < h - 1) s += wd[i] * (2 * q[i + w] - 1);
        q[i] = 1 / (1 + Math.exp(-(U[i] + L * s)));
      }
    }
    if (round < 2) {
      const f2 = [], b2 = bgIdx.filter((i) => !inside[i]);
      for (let i = 0; i < n; i++) { if (q[i] > 0.6 || (inside[i] && dIn[i] >= core)) f2.push(i); else if (inside[i] && q[i] < 0.3) b2.push(i); }
      if (f2.length > 30) FG = clusters(px, f2, 8);
      if (b2.length > 30) BG = clusters(px, b2, 8);
    }
  }
  // the photo in pieces of one colour (graph-based segmentation): each piece is decided as a whole, by
  // the mean of its pixels (a face of one colour is never cut across), and a piece mostly outside the loop
  // is background
  const seg = pieces(px, w, h, 900), S = new Map();
  // (a piece lying along the loop, in the band just inside it, is background unless its colours say plainly otherwise)
  const band = Math.max(2, maxD * 0.12);
  for (let i = 0; i < n; i++) { const r = seg[i]; let e = S.get(r); if (!e) S.set(r, (e = [0, 0, 0, 0])); e[0] += q[i]; e[1] += inside[i]; e[2]++; if (inside[i] && dIn[i] < band) e[3]++; }
  const on = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const e = S.get(seg[i]), mq = e[0] / e[2]; on[i] = inside[i] && mq > 0.5 && e[1] / e[2] > 0.55 && (e[3] / e[2] < 0.3 || mq > 0.85) ? 1 : 0; }
  // (a subject stands out from what is behind it: a piece that melts softly into the background round
  // it, with no edge between them — a blurred patch of the room — is background too; a few rounds,
  // as each piece let go of lays bare the next)
  for (let round = 0; round < 3; round++) {
    const E = new Map(); let changed = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!on[i]) continue;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j < 0 || on[j]) continue;
        const d = Math.sqrt((px[i * 3] - px[j * 3]) ** 2 + (px[i * 3 + 1] - px[j * 3 + 1]) ** 2 + (px[i * 3 + 2] - px[j * 3 + 2]) ** 2);
        let e = E.get(seg[i]); if (!e) E.set(seg[i], (e = [0, 0])); e[0] += Math.min(d, 60); e[1]++;
      }
    }
    for (const [r, e] of E) { const S0 = S.get(r); if (e[1] >= 6 && e[0] / e[1] < 9 && e[1] > Math.sqrt(S0[2]) * 0.8) { S0.off = 1; changed = true; } }
    if (!changed) break;
    for (let i = 0; i < n; i++) if (on[i] && S.get(seg[i]).off) on[i] = 0;
  }
  // the biggest piece inside the loop, with its holes filled
  const comp = new Int32Array(n).fill(-1), sizes = []; const stack = [];
  for (let i = 0; i < n; i++) {
    if (!on[i] || comp[i] >= 0) continue;
    const id = sizes.length; let sz = 0; comp[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(); sz++; const x = j % w, y = (j - x) / w;
      for (const k of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && on[k] && comp[k] < 0) { comp[k] = id; stack.push(k); } }
    sizes.push(sz);
  }
  const big = Math.max(0, ...sizes); const keep = new Set(sizes.map((s, id) => (s >= big * 0.25 ? id : -1)).filter((x) => x >= 0));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = comp[i] >= 0 && keep.has(comp[i]) ? 1 : 0;
  // (holes: what is off and cannot reach the edge of the grid through other off pixels)
  const seen = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const x = i % w, y = (i - x) / w; if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !out[i] && !seen[i]) { seen[i] = 1; stack.push(i); } }
  while (stack.length) { const j = stack.pop(), x = j % w, y = (j - x) / w; for (const k of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && !out[k] && !seen[k]) { seen[k] = 1; stack.push(k); } }
  for (let i = 0; i < n; i++) if (!out[i] && !seen[i]) out[i] = 1;
  // a soft edge from the smoothing itself, a pixel wide
  for (let i = 0; i < n; i++) if (out[i] && q[i] < 0.5) out[i] = Math.max(0.5, q[i]);
  return out;
}

const loadImg = (blob) => new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(blob); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('image')); }; im.src = u; });
const toBlob = (c) => new Promise((res) => c.toBlob(res, 'image/png'));

// The mask of the subject inside the loop, at the photo's size (a PNG, black on the subject).
// photo: Blob; poly: the loop (fractions of the whole photo); system: an optional function that finds
// subjects (photo Blob → mask Blob or null), tried first.
export async function lassoMask(photo, poly, system = null) {
  const im = await loadImg(photo), W = im.naturalWidth, H = im.naturalHeight;
  // (the loop, grown a little: a loose line drawn on a finger's width, so a hand or the scroll just outside it still comes)
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * (H / W));
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const og = out.getContext('2d', { willReadFrequently: true });
  if (system) {
    try {
      const sm = await system(photo);
      if (sm) {
        const mi = await loadImg(sm);
        og.drawImage(mi, 0, 0, W, H);
        // kept to the loop (grown by a few per cent of its size)
        const lp = document.createElement('canvas'); lp.width = W; lp.height = H; const lg = lp.getContext('2d');
        lg.lineJoin = 'round'; lg.fillStyle = lg.strokeStyle = '#000'; lg.lineWidth = Math.max(4, span * W * 0.06);
        lg.beginPath(); poly.forEach(([u, v], i) => lg[i ? 'lineTo' : 'moveTo'](u * W, v * H)); lg.closePath(); lg.fill(); lg.stroke();
        og.globalCompositeOperation = 'destination-in'; og.drawImage(lp, 0, 0); og.globalCompositeOperation = 'source-over'; lp.width = lp.height = 0;
        // (enough of the loop is the subject: the system's mask is the answer)
        const d = og.getImageData(0, 0, W, H).data, inLoop = polyMask(poly, 64, 64); let a = 0, b = 0;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { if (!inLoop[y * 64 + x]) continue; b++; const X = Math.floor(((x + 0.5) / 64) * W), Y = Math.floor(((y + 0.5) / 64) * H); if (d[(Y * W + X) * 4 + 3] > 127) a++; }
        if (b && a / b > 0.12) { const blob = await toBlob(out); out.width = out.height = 0; return blob; }
        og.clearRect(0, 0, W, H);
      }
    } catch (e) { console.log("sys", e); og.clearRect(0, 0, W, H); }
  }
  // the photo's own colours and edges: worked out on a small copy of the part round the loop
  const mx = 0.06 * span, x0 = clamp(Math.min(...xs) - mx, 0, 1), x1 = clamp(Math.max(...xs) + mx, 0, 1), y0 = clamp(Math.min(...ys) - mx * (W / H), 0, 1), y1 = clamp(Math.max(...ys) + mx * (W / H), 0, 1);
  const rw = (x1 - x0) * W, rh = (y1 - y0) * H, k = Math.min(1, 420 / Math.max(rw, rh)), w = Math.max(8, Math.round(rw * k)), h = Math.max(8, Math.round(rh * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(im, x0 * W, y0 * H, rw, rh, 0, 0, w, h);
  const rgba = g.getImageData(0, 0, w, h).data;
  const local = poly.map(([u, v]) => [(u - x0) / (x1 - x0), (v - y0) / (y1 - y0)]);
  const A = segmentLasso(rgba, w, h, local);
  const md = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { md.data[i * 4 + 3] = Math.round(A[i] * 255); }
  g.putImageData(md, 0, 0);
  // (made large again, softened by about the size of one small pixel so the steps go, then kept to the
  // loop drawn at the photo's own size, so where the loop cut through the subject its edge is smooth)
  og.imageSmoothingQuality = 'high'; try { og.filter = `blur(${Math.max(0.6, (rw / w) * 0.6).toFixed(2)}px)`; } catch {}
  og.drawImage(c, 0, 0, w, h, x0 * W, y0 * H, rw, rh); og.filter = 'none';
  const lp = document.createElement('canvas'); lp.width = W; lp.height = H; const lg = lp.getContext('2d');
  lg.fillStyle = '#000'; lg.beginPath(); poly.forEach(([u, v], i) => lg[i ? 'lineTo' : 'moveTo'](u * W, v * H)); lg.closePath(); lg.fill();
  og.globalCompositeOperation = 'destination-in'; og.drawImage(lp, 0, 0); og.globalCompositeOperation = 'source-over'; lp.width = lp.height = 0;
  c.width = c.height = 0;
  const blob = await toBlob(out); out.width = out.height = 0;
  return blob;
}
