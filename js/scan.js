// Scanning a page from a photo: find the sheet of paper in the picture, flatten the perspective so
// the page is a true rectangle again, straighten it by its staff lines, and make the paper white
// and the ink black. Everything works on canvases and runs on the iPad itself.

const lumOf = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function small(src, side) {
  const k = Math.min(1, side / Math.max(src.width, src.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
// the mean along each row (or each column) over 2r+1 pixels
function runMean(a, w, h, r, across) {
  const o = new Float32Array(a.length), n0 = across ? w : h, m0 = across ? h : w;
  for (let m = 0; m < m0; m++) {
    let s = 0, n = 0;
    const at = across ? (k) => m * w + k : (k) => k * w + m;
    for (let k = -r; k < n0 + r; k++) {
      if (k + r < n0) { s += a[at(k + r)]; n++; }
      if (k - r - 1 >= 0) { s -= a[at(k - r - 1)]; n--; }
      if (k >= 0 && k < n0) o[at(k)] = s / n;
    }
  }
  return o;
}
function boxBlur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w + r; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } if (x >= 0 && x < w) t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h + r; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } if (y >= 0 && y < h) o[y * w + x] = s / n; } }
  return o;
}
function otsu(a) {
  const hist = new Float64Array(256); for (const v of a) hist[Math.max(0, Math.min(255, v | 0))]++;
  const N = a.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = N - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; t = i; } }
  return t;
}
// least squares line through points, as v = a*u + b, dropping the worst points twice
function fitLine(pts) {
  let P = pts;
  for (let pass = 0; pass < 3; pass++) {
    if (P.length < 4) return null;
    let su = 0, sv = 0, suu = 0, suv = 0; for (const [u, v] of P) { su += u; sv += v; suu += u * u; suv += u * v; }
    const n = P.length, den = n * suu - su * su; if (Math.abs(den) < 1e-9) return null;
    const a = (n * suv - su * sv) / den, b = (sv - a * su) / n;
    if (pass === 2) return { a, b };
    const res = P.map(([u, v]) => Math.abs(v - (a * u + b))).sort((x, y) => x - y);
    const cut = Math.max(1.5, res[Math.floor(res.length * 0.8)] * 1.5);
    P = P.filter(([u, v]) => Math.abs(v - (a * u + b)) <= cut);
  }
  return null;
}

import { findPage, trueAspect } from './scan-find.js';
export { findPage, trueAspect };
// Find the four corners of the page in a photo, as fractions of the picture (TL, TR, BR, BL),
// or null when the page already fills the picture or no clear page is seen: as a document scanner
// does (scan-find.js), and the older way, by the paper's brightness, when that finds nothing.
export function detectPage(src) {
  let q = null; try { q = findPage(src); } catch (e) { console.warn('findPage', e); }
  q = q || detectPageOld(src);
  // (a page that fills the photo has no edge to find: what was found inside it — the block of music,
  // a line of text — is paper on both sides, and the whole photo is the page)
  try { if (q && !edgesSeen(src, q)) return null; } catch {}
  return q;
}
// Does the found outline lie on the page's real edges: paper just inside it, something clearly
// different (the table, the background) just outside, on most of its sides?
function edgesSeen(src, q) {
  const c = small(src, 420), w = c.width, h = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const px = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const med = (a) => { a.sort((x, y) => x - y); return a[Math.floor(a.length * 0.8)]; };   // (the paper: the light side of what is there, ink and lines left out)
  const P = q.map(([x, y]) => [x * w, y * h]), cx = P.reduce((a, p) => a + p[0], 0) / 4, cy = P.reduce((a, p) => a + p[1], 0) / 4;
  const off = Math.max(4, Math.round(Math.max(w, h) / 60));
  let seen = 0, open = 0;
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = P[k], [bx, by] = P[(k + 1) % 4];
    const len = Math.hypot(bx - ax, by - ay) || 1; let nx = -(by - ay) / len, ny = (bx - ax) / len;
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    if ((mx + nx - cx) ** 2 + (my + ny - cy) ** 2 < (mx - cx) ** 2 + (my - cy) ** 2) { nx = -nx; ny = -ny; }   // (pointing out of the page)
    const inn = [[], [], []], out = [[], [], []]; let past = 0, tot = 0;
    for (let t = 0.08; t <= 0.92; t += 0.02) {
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; tot++;
      for (const s2 of [1, 1.7, 2.5]) {
        const a2 = px(x - nx * off * s2, y - ny * off * s2), b2 = px(x + nx * off * s2, y + ny * off * s2);
        if (a2) for (let j = 0; j < 3; j++) inn[j].push(a2[j]);
        if (b2) for (let j = 0; j < 3; j++) out[j].push(b2[j]); else past++;
      }
    }
    if (out[0].length < tot * 0.5) { open++; continue; }   // (a side along the photo's own edge: nothing to see past it)
    // (the paper's own colour on each side, never a staff line or a note it happens to fall on)
    const diff = [0, 1, 2].reduce((sum, j) => sum + Math.abs(med(inn[j]) - med(out[j])), 0);
    if (diff > 36) seen++;
  }
  return seen >= 2 || (seen >= 1 && open >= 2);
}
export function detectPageOld(src) {
  const c = small(src, 480), w = c.width, h = c.height;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h), S = new Float32Array(w * h);
  for (let i = 0, j = 0; j < w * h; i += 4, j++) {
    L[j] = lumOf(d, i);
    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
    S[j] = mx ? (mx - mn) / mx : 0;
  }
  // paper: bright and without much colour; ink is filled in by a wide blur
  const B = boxBlur(L, w, h, Math.max(3, Math.round(Math.max(w, h) / 70)));
  const t = otsu(B);
  const bright = new Uint8Array(w * h);
  for (let j = 0; j < w * h; j++) bright[j] = B[j] > t && S[j] < 0.45 ? 1 : 0;
  // the largest bright region
  const lab = new Int32Array(w * h); let best = 0, bestN = 0, cur = 0;
  const stack = new Int32Array(w * h);
  for (let j = 0; j < w * h; j++) {
    if (!bright[j] || lab[j]) continue;
    cur++; let sp = 0, n = 0; stack[sp++] = j; lab[j] = cur;
    while (sp) {
      const q = stack[--sp]; n++;
      const x = q % w, y = (q / w) | 0;
      if (x > 0 && bright[q - 1] && !lab[q - 1]) { lab[q - 1] = cur; stack[sp++] = q - 1; }
      if (x < w - 1 && bright[q + 1] && !lab[q + 1]) { lab[q + 1] = cur; stack[sp++] = q + 1; }
      if (y > 0 && bright[q - w] && !lab[q - w]) { lab[q - w] = cur; stack[sp++] = q - w; }
      if (y < h - 1 && bright[q + w] && !lab[q + w]) { lab[q + w] = cur; stack[sp++] = q + w; }
    }
    if (n > bestN) { bestN = n; best = cur; }
  }
  if (bestN < w * h * 0.12) return null;
  // its outline: the first and last pixel in every row and column
  const rowL = [], rowR = [], colT = [], colB = [];
  for (let y = 0; y < h; y++) { let a = -1, b = -1; for (let x = 0; x < w; x++) if (lab[y * w + x] === best) { if (a < 0) a = x; b = x; } if (a >= 0) { rowL.push([y, a]); rowR.push([y, b]); } }
  for (let x = 0; x < w; x++) { let a = -1, b = -1; for (let y = 0; y < h; y++) if (lab[y * w + x] === best) { if (a < 0) a = y; b = y; } if (a >= 0) { colT.push([x, a]); colB.push([x, b]); } }
  // rough corners from the extremes, then each side fitted as a straight line between them
  const all = [...rowL.map(([y, x]) => [x, y]), ...rowR.map(([y, x]) => [x, y])];
  const ext = (f) => all.reduce((m, p) => (f(p) > f(m) ? p : m), all[0]);
  const tl = ext(([x, y]) => -(x + y)), br = ext(([x, y]) => x + y), tr = ext(([x, y]) => x - y), bl = ext(([x, y]) => y - x);
  const inner = (pts, lo, hi) => { const a = Math.min(lo, hi), b = Math.max(lo, hi), m = (b - a) * 0.12; return pts.filter(([u]) => u > a + m && u < b - m); };
  const top = fitLine(inner(colT, tl[0], tr[0])), bottom = fitLine(inner(colB, bl[0], br[0]));
  const left = fitLine(inner(rowL, tl[1], bl[1])), right = fitLine(inner(rowR, tr[1], br[1]));
  if (!top || !bottom || !left || !right) return null;
  // y = a x + b (top, bottom) and x = a y + b (left, right)
  const meet = (H, V) => { const y = (H.a * V.b + H.b) / (1 - H.a * V.a); return [V.a * y + V.b, y]; };
  let q = [meet(top, left), meet(top, right), meet(bottom, right), meet(bottom, left)];
  q = refineEdges(q, L, w, h);
  if (!q) return null;
  // sanity: inside the picture (with a little slack), convex, big enough, and not just the frame
  for (const [x, y] of q) if (x < -0.04 * w || x > 1.04 * w || y < -0.04 * h || y > 1.04 * h) return null;
  const area = Math.abs(q.reduce((s, [x, y], i) => { const [x2, y2] = q[(i + 1) % 4]; return s + x * y2 - x2 * y; }, 0)) / 2;
  if (area < w * h * 0.15) return null;
  let sign = 0;
  for (let i = 0; i < 4; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], [cx, cy] = q[(i + 2) % 4]; const z = (bx - ax) * (cy - by) - (by - ay) * (cx - bx); const sg = Math.sign(z); if (!sign) sign = sg; else if (sg !== sign) return null; }
  // a sheet of paper seen at an angle still looks roughly like a rectangle
  for (let i = 0; i < 4; i++) {
    const [px, py] = q[(i + 3) % 4], [ax, ay] = q[i], [nx, ny] = q[(i + 1) % 4];
    const ux = px - ax, uy = py - ay, vx = nx - ax, vy = ny - ay;
    const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
    if (Math.abs(cos) > 0.55) return null;                      // corners between about 57 and 123 degrees
  }
  const side = (i) => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]);
  if (Math.min(side(0), side(2)) / Math.max(side(0), side(2)) < 0.55 || Math.min(side(1), side(3)) / Math.max(side(1), side(3)) < 0.55) return null;
  const nearFrame = q.every(([x, y]) => (x < 0.025 * w || x > 0.975 * w) && (y < 0.025 * h || y > 0.975 * h));
  if (nearFrame) return null;
  return q.map(([x, y]) => [Math.max(0, Math.min(1, x / w)), Math.max(0, Math.min(1, y / h))]);
}

// Move each side onto the strongest step from light (paper) to darker (table) near it, then
// fit the sides again. Shadows across the page change the paper's brightness but not that step.
function refineEdges(q, L, w, h) {
  const at = (x, y) => { const xi = Math.max(0, Math.min(w - 1, Math.round(x))), yi = Math.max(0, Math.min(h - 1, Math.round(y))); return L[yi * w + xi]; };
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  const reach = Math.max(w, h) * 0.05;
  const sides = [];
  for (let s = 0; s < 4; s++) {
    const A = q[s], B = q[(s + 1) % 4];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 10) return q;
    let nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len;
    // the normal points out of the page
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
    if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
    const pts = [];
    for (let k = 1; k < 40; k++) {
      const t = 0.08 + (0.84 * k) / 40;
      const px = A[0] + (B[0] - A[0]) * t, py = A[1] + (B[1] - A[1]) * t;
      let best = 0, bd = null;
      for (let d = -reach; d <= reach; d += 0.5) {
        const x = px + nx * d, y = py + ny * d;
        let inn = 0, out = 0; for (let e = 1; e <= 3; e++) { inn += at(x - nx * e, y - ny * e); out += at(x + nx * e, y + ny * e); }
        const step = (inn - out) / 3;
        if (step > best) { best = step; bd = d; }
      }
      if (bd !== null && best > 12) pts.push([px + nx * bd, py + ny * bd]);
    }
    if (pts.length < 12) { sides.push(null); continue; }
    // horizontal-ish sides as y = a x + b, vertical-ish as x = a y + b
    const horiz = Math.abs(B[0] - A[0]) > Math.abs(B[1] - A[1]);
    const ln = fitLine(horiz ? pts.map(([x, y]) => [x, y]) : pts.map(([x, y]) => [y, x]));
    sides.push(ln ? { ...ln, horiz } : null);
  }
  // every side must show a real edge (paper against something darker), or there is no page here
  if (sides.some((x) => !x) || !sides[0].horiz || !sides[2].horiz || sides[1].horiz || sides[3].horiz) return null;
  const meet = (H, V) => { const y = (H.a * V.b + H.b) / (1 - H.a * V.a); return [V.a * y + V.b, y]; };
  const [top, right, bottom, left] = sides;
  const r = [meet(top, left), meet(top, right), meet(bottom, right), meet(bottom, left)];
  // keep the refinement only if it stays close
  if (!r.every(([x, y], i) => Math.hypot(x - q[i][0], y - q[i][1]) < reach * 1.6)) return null;
  // and the page must be clearly lighter than what is around it
  let inS = 0, inN = 0, outS = 0, outN = 0;
  const inside = (x, y) => { let sg = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = r[i], [bx, by] = r[(i + 1) % 4]; const z = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (z === 0) continue; const s2 = Math.sign(z); if (!sg) sg = s2; else if (s2 !== sg) return false; } return true; };
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const v = L[y * w + x]; if (inside(x, y)) { inS += v; inN++; } else { outS += v; outN++; } }
  if (outN < w * h * 0.02 / 9) return null;
  if (outS / outN > (inS / inN) * 0.82) return null;
  return r;
}

// the projective map that takes the unit square to the quad (TL, TR, BR, BL)
function squareToQuad(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, hh = 0;
  if (Math.abs(dx3) > 1e-12 || Math.abs(dy3) > 1e-12) { const den = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / den; hh = (dx1 * dy3 - dx3 * dy1) / den; }
  return [x1 - x0 + g * x1, x3 - x0 + hh * x3, x0, y1 - y0 + g * y1, y3 - y0 + hh * y3, y0, g, hh];
}
// The page inside the quad (fractions of src), flattened to a rectangle at most maxSide pixels.
export function warpPage(src, quad, maxSide) {
  const W0 = src.width, H0 = src.height;
  // a hair inside the edges, so no sliver of the table shows
  const cx = quad.reduce((s2, p) => s2 + p[0], 0) / 4, cy = quad.reduce((s2, p) => s2 + p[1], 0) / 4;
  const q = quad.map(([x, y]) => [(x + (cx - x) * 0.008) * W0, (y + (cy - y) * 0.008) * H0]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let ow = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), oh = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
  const k = Math.min(1.25, maxSide / Math.max(ow, oh)); ow = Math.round(ow * k); oh = Math.round(oh * k);
  const sd = src.getContext ? src.getContext('2d').getImageData(0, 0, W0, H0).data : null;
  let data = sd;
  if (!data) { const t = document.createElement('canvas'); t.width = W0; t.height = H0; t.getContext('2d').drawImage(src, 0, 0); data = t.getContext('2d').getImageData(0, 0, W0, H0).data; }
  const [a, b, c, d, e, f, g, h] = squareToQuad(q);
  const out = document.createElement('canvas'); out.width = ow; out.height = oh;
  const og = out.getContext('2d'), img = og.createImageData(ow, oh), o = img.data;
  for (let y = 0; y < oh; y++) {
    const v = (y + 0.5) / oh;
    for (let x = 0; x < ow; x++) {
      const u = (x + 0.5) / ow;
      const den = g * u + h * v + 1;
      let sx = (a * u + b * v + c) / den - 0.5, sy = (d * u + e * v + f) / den - 0.5;
      if (sx < 0) sx = 0; if (sy < 0) sy = 0; if (sx > W0 - 1.001) sx = W0 - 1.001; if (sy > H0 - 1.001) sy = H0 - 1.001;
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy;
      const i00 = (iy * W0 + ix) * 4, i10 = i00 + 4, i01 = i00 + W0 * 4, i11 = i01 + 4;
      const oi = (y * ow + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        o[oi + ch] = (data[i00 + ch] * (1 - fx) + data[i10 + ch] * fx) * (1 - fy) + (data[i01 + ch] * (1 - fx) + data[i11 + ch] * fx) * fy;
      }
      o[oi + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return out;
}

// How far (degrees) the staff lines lean: the angle at which the rows of ink line up best.
export function estimateSkew(src) {
  const c = small(src, 900), w = c.width, h = c.height;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) L[j] = lumOf(d, i);
  const bg = boxBlur(L, w, h, 12);
  const xs = [], ys = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x += 1) { const j = y * w + x; if (L[j] < bg[j] * 0.7) { xs.push(x - w / 2); ys.push(y); } }
  if (xs.length < 500) return 0;
  const step = Math.max(1, Math.floor(xs.length / 60000));
  const score = (deg) => {
    const t = Math.tan((deg * Math.PI) / 180), rows = new Float32Array(h + w);
    for (let i = 0; i < xs.length; i += step) { const r = Math.round(ys[i] + xs[i] * t + w / 2); if (r >= 0 && r < rows.length) rows[r]++; }
    let s = 0; for (const v of rows) s += v * v; return s;
  };
  let best = 0, bs = -1;
  for (let a = -5; a <= 5.001; a += 0.25) { const s = score(a); if (s > bs) { bs = s; best = a; } }
  for (let a = best - 0.25; a <= best + 0.25; a += 0.05) { const s = score(a); if (s > bs) { bs = s; best = a; } }
  // rows line up when sheared by -tan(lean), so `best` is minus the lean: turning by it straightens
  return Math.abs(best) < 0.08 ? 0 : best;
}
// Turn a canvas by a small angle around its middle, filling the new corners with paper.
export function rotateSmall(src, deg) {
  if (!deg) return src;
  const r = (deg * Math.PI) / 180;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  // the new corners take the colour of the paper (white corners on grey paper confuse the reader)
  const pv = inkLevels(src).paper;
  g.fillStyle = `rgb(${pv},${pv},${pv})`; g.fillRect(0, 0, c.width, c.height);
  g.translate(c.width / 2, c.height / 2); g.rotate(r); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

// A page still leaning differently in different places (its corners taken a little wrong from the
// photo: narrower at one end, or tilted more on one side): the slope of the staff lines measured in a
// grid of patches and fitted as slope = a + b·x + c·y (x, y from -½ to ½ across the page). Returns
// null when the lines are not seen well enough, or when they lean alike everywhere (a turn, which
// estimateSkew and rotateSmall do).
export function estimateBend(src) {
  const pts = patchSlopes(src);
  if (pts.length < 6) return null;
  return fitBend(pts);
}
// the staff lines' slope in each patch of a 4 × 4 grid where they are seen well, with how clearly
function patchSlopes(src) {
  const c = small(src, 900), w = c.width, h = c.height;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) L[j] = lumOf(d, i);
  const bg = boxBlur(L, w, h, 12);
  const GX = 4, GY = 4, pw = Math.floor(w / GX), ph = Math.floor(h / GY), pts = [];
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    const x0 = gx * pw, y0 = gy * ph, xs = [], ys = [];
    for (let y = y0 + 1; y < y0 + ph - 1; y++) for (let x = x0 + 1; x < x0 + pw - 1; x++) { const j = y * w + x; if (L[j] < bg[j] * 0.7) { xs.push(x - x0 - pw / 2); ys.push(y - y0); } }
    if (xs.length < 300) continue;
    const score = (t) => { const rows = new Float32Array(ph + pw + 4); for (let i = 0; i < xs.length; i++) { const r = ys[i] - xs[i] * t + pw / 2 + 1, k = Math.floor(r), fr = r - k; if (k >= 0 && k + 1 < rows.length) { rows[k] += 1 - fr; rows[k + 1] += fr; } } let q = 0; for (const v of rows) q += v * v; return q; };   // (each point shared between its two rows: a slope finer than a row across the patch is told)
    let best = 0, bs = -1, sum = 0, n = 0;
    for (let t = -0.07; t <= 0.0701; t += 0.005) { const q = score(t); sum += q; n++; if (q > bs) { bs = q; best = t; } }
    for (let t = best - 0.005; t <= best + 0.0051; t += 0.001) { const q = score(t); if (q > bs) { bs = q; best = t; } }
    // (how clearly the lines line up there: staff lines, not a page of text or a drawing)
    const sharp = bs / (sum / n);
    if (sharp < 1.08) continue;
    pts.push({ x: (x0 + pw / 2) / w - 0.5, y: (y0 + ph / 2) / h - 0.5, t: best, wt: Math.min(4, (sharp - 1) * 5) });
  }
  return pts;
}
function fitBend(pts) {
  // weighted least squares t = a + b·x + c·y, the worst patch dropped twice
  let use = pts.slice(), f = null;
  for (let pass = 0; pass < 3; pass++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0];
    for (const p of use) { const v = [1, p.x, p.y]; for (let i = 0; i < 3; i++) { B[i] += p.wt * v[i] * p.t; for (let k = 0; k < 3; k++) A[i][k] += p.wt * v[i] * v[k]; } }
    f = solve3(A, B); if (!f) return null;
    if (pass === 2 || use.length <= 6) break;
    let worst = -1, wi = -1; use.forEach((p, i) => { const e = Math.abs(p.t - (f[0] + f[1] * p.x + f[2] * p.y)); if (e > worst) { worst = e; wi = i; } });
    if (worst < 0.004) break; use.splice(wi, 1);
  }
  const [a, b, cc] = f;
  // (alike everywhere within a few hundredths of a degree: nothing to bend)
  if (Math.abs(b) < 0.004 && Math.abs(cc) < 0.004) return null;
  if (Math.abs(b) > 0.08 || Math.abs(cc) > 0.08) return null;
  return { a, b, c: cc, n: use.length };
}
function solve3(A, B) {
  const m = A.map((r, i) => [...r, B[i]]);
  for (let i = 0; i < 3; i++) {
    let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k;
    if (Math.abs(m[p][i]) < 1e-9) return null; [m[i], m[p]] = [m[p], m[i]];
    for (let k = 0; k < 3; k++) if (k !== i) { const q = m[k][i] / m[i][i]; for (let j = i; j < 4; j++) m[k][j] -= q * m[i][j]; }
  }
  return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
}
// How far from level the staff lines are, over the page (the patches' slopes, weighed by how clearly
// each is seen); null when too few are seen.
function offLevel(src) {
  const pts = patchSlopes(src); if (pts.length < 6) return null;
  let s = 0, n = 0; for (const p of pts) { s += p.wt * Math.abs(p.t); n += p.wt; }
  return s / n;
}
// The bend undone only when it is there and undoing it makes the lines clearly more level, measured
// again afterwards: a page that is already straight is given back as it was.
export function straightenBend(src) {
  const f = bendFor(src);
  return f ? unbend(src, f) : src;
}
// the bend to undo on this page (the same for it at any size), or null
export function bendFor(src) {
  const f = estimateBend(src); if (!f) return null;
  const before = offLevel(src); if (before == null || before < 0.0015) return null;
  const k = Math.min(1, 1200 / Math.max(src.width, src.height)), s = k < 1 ? small(src, 1200) : src;
  const after = offLevel(unbend(s, f));
  return after != null && after < before * 0.75 && before - after > 0.001 ? f : null;
}
// The page bent back so its staff lines run level everywhere: each column moved up or down by
// F(x, y) = a·X + b·X²/(2W) + c·X·Y/H (X, Y from the middle, in pixels), the paper's colour where
// nothing comes in.
export function unbend(src, f) {
  if (!f) return src;
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const og = out.getContext('2d'), img = og.createImageData(w, h), od = img.data;
  const pv = inkLevels(src).paper;
  for (let x = 0; x < w; x++) {
    const X = x - w / 2, base = f.a * X + (f.b * X * X) / (2 * w), cy = (f.c * X) / h;
    for (let y = 0; y < h; y++) {
      const ys = y + base + cy * (y - h / 2), y0 = Math.floor(ys), fr = ys - y0, o = (y * w + x) * 4;
      if (y0 < 0 || y0 + 1 >= h) { od[o] = od[o + 1] = od[o + 2] = pv; od[o + 3] = 255; continue; }
      const i0 = (y0 * w + x) * 4, i1 = i0 + w * 4;
      od[o] = sd[i0] + (sd[i1] - sd[i0]) * fr; od[o + 1] = sd[i0 + 1] + (sd[i1 + 1] - sd[i0 + 1]) * fr; od[o + 2] = sd[i0 + 2] + (sd[i1 + 2] - sd[i0 + 2]) * fr; od[o + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return out;
}
// The paper made white: brightness measured on a grid (the light paper between the ink) and every
// pixel scaled to it, so shadows and uneven light disappear. Returns the canvas.
export function whitenPaper(c) {
  const w = c.width, h = c.height, g = c.getContext('2d');
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const cell = Math.max(6, Math.round(Math.max(w, h) / 48));
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  let bg = new Float32Array(gw * gh);
  const vals = [];
  for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
    vals.length = 0;
    for (let y = cy * cell; y < Math.min(h, cy * cell + cell); y += 2) for (let x = cx * cell; x < Math.min(w, cx * cell + cell); x += 2) vals.push(lumOf(d, (y * w + x) * 4));
    vals.sort((p, q) => p - q);
    bg[cy * gw + cx] = vals[Math.floor(vals.length * 0.9)] || 255;            // the paper, not the ink
  }
  // cells with a lot of ink read too dark: lift them to their brighter neighbours, then smooth
  for (let pass = 0; pass < 3; pass++) {
    const nb = new Float32Array(bg.length);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let m = 0, s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= gh || xx >= gw) continue; const v = bg[yy * gw + xx]; m = Math.max(m, v); s += v; n++; }
      nb[y * gw + x] = pass === 0 ? Math.max(bg[y * gw + x], m * 0.92) : s / n;
    }
    bg = nb;
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, y / cell - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, x / cell - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      const b = (bg[y0 * gw + x0] * (1 - tx) + bg[y0 * gw + x1] * tx) * (1 - ty) + (bg[y1 * gw + x0] * (1 - tx) + bg[y1 * gw + x1] * tx) * ty;
      const k = 250 / Math.max(b, 50), i = (y * w + x) * 4;
      d[i] = Math.min(255, d[i] * k); d[i + 1] = Math.min(255, d[i + 1] * k); d[i + 2] = Math.min(255, d[i + 2] * k);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// A page made as clean as a good scanner makes it: the paper measured everywhere by taking the ink
// away (dark marks narrower than a notehead vanish into the paper around them), the photo divided by
// that paper — shadows, uneven light and the paper's tint go, the paper is white — and the ink then
// made dark and crisp again without losing its fine lines. grey: black and white ink (no colour).
import { paperOf, runMin, gaussOf } from './scan-find.js';
// A page made as clean as a good scanner makes it (the way of 1080): the paper measured by taking the
// ink away and the photo divided by it (shadows, uneven light, the paper's tint go: the paper is white);
// a light blur against grain and a screen's stripes, set by how grainy this photo is; the ink stretched
// to black with its soft edge kept, so thin lines stay whole; lines that run on (staff lines, stems,
// barlines) kept even when faint; lone specks and everything that is neither ink nor next to it made
// pure white. contrast 0..100: the darkness of the ink. grey: black and white ink (no colour).
export function cleanPage(c, { contrast = 55, grey = true } = {}) {
  // (1081: the reading of the music — Capture — leans on the cleaning it was made with; the new way below
  // looks cleaner but, measured, reads worse on photos of a screen or of a lit page: there the old way stays)
  // A photo taken in a dim room (its paper darker than 125 of 255 — no photo of a lit page or a screen
  // is) is cleaned the new way: there it reads better too, and the old way covered it in specks.
  if (!globalThis.__newClean && (globalThis.__oldClean || paperLight(c) >= 125)) return cleanPageOld(c, { contrast, grey });
  c.__cleanedNew = true;
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, w, h), d = img.data, N = w * h;
  const L = new Float32Array(N); for (let j = 0, i = 0; j < N; j++, i += 4) L[j] = lumOf(d, i);
  // the paper: a closing a little wider than a notehead (ink taken away), then smoothed — it changes
  // slowly, so it is measured on a copy a few times smaller and spread back out
  const f = Math.max(1, Math.round(Math.max(w, h) / 900)), sw = Math.ceil(w / f), sh = Math.ceil(h / f);
  const Ls = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let m = 0, k = 0; for (let dy = 0; dy < f; dy++) { const yy = Math.min(h - 1, y * f + dy); for (let dx = 0; dx < f; dx++) { m += L[yy * w + Math.min(w - 1, x * f + dx)]; k++; } }
    Ls[y * sw + x] = m / k;
  }
  const r = Math.max(3, Math.round(sw / 120));
  const Ps = gaussOf(runExt1(runExt1(runExt1(runExt1(Ls, sw, sh, r, true, true), sw, sh, r, true, false), sw, sh, r, false, true), sw, sh, r, false, false), sw, sh, r);
  const P = f === 1 ? Ps : upscale(Ps, sw, sh, w, h, f);
  const n = new Float32Array(N); for (let j = 0; j < N; j++) { const v = L[j] / Math.max(12, P[j]); n[j] = v > 1.3 ? 1.3 : v; }
  // how grainy the photo is, on the paper: sets the blur and where ink ends
  const median = (a, keep) => { const hist = new Uint32Array(2001); let m = 0; for (let j = 0; j < N; j += 3) { if (!keep(j)) continue; let v = Math.round(Math.abs(a[j]) * 4000); if (v > 2000) v = 2000; hist[v]++; m++; } if (m < 300) return null; let s = 0; for (let v = 0; v <= 2000; v++) { s += hist[v]; if (s >= m / 2) return v / 4000; } return 0.5; };
  const n2 = gaussOf(n, w, h, 2), hp = new Float32Array(N); for (let j = 0; j < N; j++) hp[j] = n[j] - n2[j];
  const paperAt = (j) => n[j] > 0.85;
  const noise = (median(hp, paperAt) ?? 0.0135) * 1.48;
  const sg = Math.min(2.2, Math.max(0.7, 0.7 + noise * 25)) * 0.7 * Math.max(1, w / 1240);
  const nb = gaussOf(n, w, h, sg);
  // (the grain left after that blur, on the small copy: the slow ripples a screen leaves)
  const ns = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) ns[y * sw + x] = nb[Math.min(h - 1, y * f) * w + Math.min(w - 1, x * f)];
  const ns6 = gaussOf(ns, sw, sh, 6 * sw / 1240 * Math.max(1, w / 1240) / Math.max(1, sw / 1240) / f * Math.max(1, f));
  let sdp; { const hs = new Uint32Array(2001); let m = 0; for (let j = 0; j < ns.length; j++) { if (ns[j] <= 0.85) continue; let v = Math.round(Math.abs(ns[j] - ns6[j]) * 4000); if (v > 2000) v = 2000; hs[v]++; m++; } if (m < 300) sdp = 0.0135; else { let a = 0; sdp = 0.5; for (let v = 0; v <= 2000; v++) { a += hs[v]; if (a >= m / 2) { sdp = v / 4000; break; } } } sdp *= 1.48; }
  const inkT = Math.min(0.8, Math.max(0.7, 1 - 6 * sdp - 0.12));
  // the darkest ink of this page (a dim photo's ink is greyer): 1.5th percentile
  const hist = new Uint32Array(1301); for (let j = 0; j < N; j += 2) hist[Math.min(1300, Math.max(0, Math.round(nb[j] * 1000)))]++;
  let b = 0; { let s = 0; const want = (N / 2) * 0.015; for (let v = 0; v <= 1300; v++) { s += hist[v]; if (s >= want) { b = v / 1000; break; } } }
  b = Math.min(0.55, Math.max(0, b));
  const white = 0.86, gamma = 1.2 * (1 + (contrast - 55) / 60);
  const out = new Float32Array(N);
  const lut = new Float32Array(1025); for (let k = 0; k <= 1024; k++) lut[k] = Math.pow(k / 1024, gamma);
  for (let j = 0; j < N; j++) { let t = (nb[j] - b) / Math.max(0.05, white - b); t = t < 0 ? 0 : t > 1 ? 1 : t; out[j] = lut[(t * 1024) | 0]; }
  // ink, and lone specks (too small to be any sign, far from other ink) made paper
  const ink = new Uint8Array(N); for (let j = 0; j < N; j++) ink[j] = nb[j] < inkT ? 1 : 0;
  const sp = Math.max(5, Math.round((w / 1240) ** 2 * 12 * (sg / Math.max(1, w / 1240) / 0.49) ** 2));
  const { lab, size } = components(ink, w, h);
  const big = new Uint8Array(N); for (let j = 0; j < N; j++) big[j] = ink[j] && size[lab[j]] >= sp ? 1 : 0;
  const near = dilate(big, w, h, 3);
  for (let j = 0; j < N; j++) if (ink[j] && !big[j] && !near[j]) { out[j] = 1; ink[j] = 0; }
  // thin lines kept whole: darker than just above and below (a horizontal line) or beside (an upright
  // one), along a long straight stretch
  const th = Math.max(5, Math.round(w / 140)) | 1;
  const dk = new Float32Array(N); for (let j = 0; j < N; j++) { const v = 1 - nb[j]; dk[j] = v < 0 ? 0 : v > 1 ? 1 : v; }
  const mv = runMean(dk, w, h, (3 * th) >> 1, false), mh = runMean(dk, w, h, (3 * th) >> 1, true);
  const rh = new Float32Array(N), rv = new Float32Array(N);
  for (let j = 0; j < N; j++) { rh[j] = Math.max(0, dk[j] - mv[j]); rv[j] = Math.max(0, dk[j] - mh[j]); }
  // (a line that runs on, even broken into dashes by a screen's stripes or the grain: thin across, and
  // darker than around it on average along a long stretch — a mean, not every point, so a dash's gap
  // does not break it; the line drawn as dark as it is, stretched like the ink)
  const mhl = runMean(rh, w, h, Math.max(8, Math.round(w / 40)), true), mvl = runMean(rv, w, h, Math.max(5, Math.round(h / 90)), false);
  const span = Math.max(0.15, 1 - inkT);
  for (let j = 0; j < N; j++) {
    // (only the line's own middle: the darkest across it, so nothing next to it grows bolder)
    const y = (j / w) | 0, x = j - y * w;
    const onH = mhl[j] > 0.03 && rh[j] > 0.025 && y > 0 && y < h - 1 && dk[j] >= dk[j - w] && dk[j] >= dk[j + w];
    const onV = mvl[j] > 0.04 && rv[j] > 0.03 && x > 0 && x < w - 1 && dk[j] >= dk[j - 1] && dk[j] >= dk[j + 1];
    if (!onH && !onV) continue;
    // (the line's middle solid black: barlines, stems and staff lines are what reading the music leans on)
    const t = Math.min(1, dk[j] / span), want = t > 0.35 ? 0 : 1 - Math.pow(t / 0.35, 1.2);
    if (want < out[j]) out[j] = want;
    ink[j] = 1;
  }
  // what is neither ink nor next to it: pure white paper
  const halo = dilate(ink, w, h, 2);
  for (let j = 0, i = 0; j < N; j++, i += 4) {
    const o = halo[j] ? out[j] : 1, y = Math.round(o * 255);
    if (grey) { d[i] = d[i + 1] = d[i + 2] = y; }
    else { const k2 = y / Math.max(1, L[j]); d[i] = Math.min(255, d[i] * k2); d[i + 1] = Math.min(255, d[i + 1] * k2); d[i + 2] = Math.min(255, d[i + 2] * k2); }
  }
  g.putImageData(img, 0, 0);
  return c;
}
// how light the paper is (0..255): the 85th percentile of the page's brightness, ink left out
function paperLight(c) {
  const k = Math.min(1, 400 / Math.max(c.width, c.height)), sm = document.createElement('canvas');
  sm.width = Math.max(1, Math.round(c.width * k)); sm.height = Math.max(1, Math.round(c.height * k));
  sm.getContext('2d').drawImage(c, 0, 0, sm.width, sm.height);
  const d = sm.getContext('2d').getImageData(0, 0, sm.width, sm.height).data, hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < d.length; i += 4) { hist[Math.round(lumOf(d, i))]++; n++; }
  let a = 0; for (let v = 0; v < 256; v++) { a += hist[v]; if (a >= n * 0.85) return v; }
  return 255;
}
// a small copy spread back out to w x h (each small pixel stood for f x f)
function upscale(a, sw, sh, w, h, f) {
  const o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
      o[y * w + x] = (a[y0 * sw + x0] * (1 - tx) + a[y0 * sw + x1] * tx) * (1 - ty) + (a[y1 * sw + x0] * (1 - tx) + a[y1 * sw + x1] * tx) * ty;
    }
  }
  return o;
}
// the running max (or min) over 2r+1 pixels along rows (across) or columns only
function runExt1(a, w, h, r, isMax, across) {
  const o = new Float32Array(a.length), len = across ? w : h, cnt = across ? h : w, n = 2 * r + 1;
  const Lp = len + 2 * r, pad = new Float32Array(Lp), gg = new Float32Array(Lp), hh = new Float32Array(Lp), fill = isMax ? -Infinity : Infinity;
  for (let c2 = 0; c2 < cnt; c2++) {
    const at = across ? (k) => c2 * w + k : (k) => k * w + c2;
    for (let i = 0; i < Lp; i++) { const j = i - r; pad[i] = j >= 0 && j < len ? a[at(j)] : fill; }
    for (let i = 0; i < Lp; i++) gg[i] = i % n === 0 ? pad[i] : (isMax ? Math.max(gg[i - 1], pad[i]) : Math.min(gg[i - 1], pad[i]));
    for (let i = Lp - 1; i >= 0; i--) hh[i] = i % n === n - 1 || i === Lp - 1 ? pad[i] : (isMax ? Math.max(hh[i + 1], pad[i]) : Math.min(hh[i + 1], pad[i]));
    for (let j = 0; j < len; j++) { const lo = j, hi = j + 2 * r; o[at(j)] = isMax ? Math.max(hh[lo], gg[hi]) : Math.min(hh[lo], gg[hi]); }
  }
  return o;
}
// a mask grown by r pixels every way (a square)
function dilate(m, w, h, r) {
  const t = new Uint8Array(m.length), o = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; t[y * w + x] = x - last <= r ? 1 : 0; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) t[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (t[y * w + x]) last = y; o[y * w + x] = y - last <= r ? 1 : 0; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (t[y * w + x]) last = y; if (last - y <= r) o[y * w + x] = 1; } }
  return o;
}
// the pieces of a mask (touching corners count) and the size of each
function components(m, w, h) {
  const lab = new Int32Array(m.length), size = [0], st = new Int32Array(m.length);
  let next = 1;
  for (let j0 = 0; j0 < m.length; j0++) {
    if (!m[j0] || lab[j0]) continue;
    let sp = 0, n = 0; st[sp++] = j0; lab[j0] = next;
    while (sp) {
      const j = st[--sp]; n++;
      const y = (j / w) | 0, x = j - y * w;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const k = yy * w + xx; if (m[k] && !lab[k]) { lab[k] = next; st[sp++] = k; } } }
    }
    size.push(n); next++;
  }
  return { lab, size };
}
export function cleanPageOld(c, { contrast = 55, grey = true, sharpen = 1.4, white = 0.86, black = 0.06, gk = 1.6 } = {}) {
  if (globalThis.__cp) ({ sharpen = sharpen, white = white, black = black, gk = gk } = { sharpen, white, black, gk, ...globalThis.__cp });
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, w, h), d = img.data, N = w * h;
  const L = new Float32Array(N); for (let j = 0, i = 0; j < N; j++, i += 4) L[j] = lumOf(d, i);
  // (the paper changes slowly: measured on a smaller copy, a few times quicker, then spread back out)
  const f = Math.max(1, Math.round(Math.max(w, h) / 800)), sw = Math.ceil(w / f), sh = Math.ceil(h / f);
  const Ls = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let m = 0; for (let dy = 0; dy < f; dy++) { const yy = Math.min(h - 1, y * f + dy); for (let dx = 0; dx < f; dx++) { const v = L[yy * w + Math.min(w - 1, x * f + dx)]; if (v > m) m = v; } }
    Ls[y * sw + x] = m;
  }
  const r = Math.max(3, Math.round(Math.max(sw, sh) / 150));
  const Psm = refinePaper(Ls, paperOf(Ls, sw, sh, r), sw, sh, r);
  const P = new Float32Array(N);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
      P[y * w + x] = (Psm[y0 * sw + x0] * (1 - tx) + Psm[y0 * sw + x1] * tx) * (1 - ty) + (Psm[y1 * sw + x0] * (1 - tx) + Psm[y1 * sw + x1] * tx) * ty;
    }
  }
  // (a little sharper first, so a thin staff line stays a line)
  const Bl = boxBlur(L, w, h, 1);
  const gamma = gk + (contrast - 50) / 60;
  const lut = new Uint8ClampedArray(1025);
  for (let k = 0; k <= 1024; k++) {
    // n: this pixel's share of the paper's light (1 paper, 0 black)
    const n = k / 1024; let t = (n - black) / (white - black); t = t < 0 ? 0 : t > 1 ? 1 : t;
    lut[k] = Math.round(255 * Math.pow(t, gamma));
  }
  // the ink's own darkness nearby: where light shone on the page (glare) or a soft shadow fell, the
  // ink is lighter too, and is brought back to the same black as everywhere else (never on bare paper:
  // there the paper's grain would be blown up)
  const n0 = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let m = 1; for (let dy = 0; dy < f; dy++) { const yy = Math.min(h - 1, y * f + dy); for (let dx = 0; dx < f; dx++) { const xx = Math.min(w - 1, x * f + dx), v = L[yy * w + xx] / Math.max(30, P[yy * w + xx]); if (v < m) m = v; } }
    n0[y * sw + x] = m;
  }
  const Dk = gaussOf(runMin(n0, sw, sh, r * 3), sw, sh, r * 2);
  const black0 = (j) => { const y = Math.floor(j / w), x = j - y * w; const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5)), fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)); const y0 = Math.floor(fy), x0 = Math.floor(fx), y1 = Math.min(sh - 1, y0 + 1), x1 = Math.min(sw - 1, x0 + 1), ty = fy - y0, tx = fx - x0; return (Dk[y0 * sw + x0] * (1 - tx) + Dk[y0 * sw + x1] * tx) * (1 - ty) + (Dk[y1 * sw + x0] * (1 - tx) + Dk[y1 * sw + x1] * tx) * ty; };
  // Thin lines kept whole: a staff line, a stem or a beam's edge, photographed from a little far or
  // a little soft, is only a faint grey and the step to white paper wiped it into dots. Ink that runs
  // on along a line (across or up) is darkened with its line; grain and specks, which do not, are not.
  const Dn = new Float32Array(N); for (let j = 0; j < N; j++) { const q = 1 - L[j] / Math.max(30, P[j]); Dn[j] = q < 0 ? 0 : q; }
  const R = Math.max(4, Math.round(Math.max(w, h) / 260));
  const Hm = runMean(Dn, w, h, R, true), Vm = runMean(Dn, w, h, R, false);
  for (let j = 0, i = 0; j < N; j++, i += 4) {
    // (in a deep shadow the photo's grain is as strong as the ink's edge: sharpened less there)
    const sk = P[j] >= 170 ? 1 : P[j] <= 60 ? 0.35 : 0.35 + 0.65 * (P[j] - 60) / 110;
    const v = L[j] + sharpen * sk * (L[j] - Bl[j]);
    let n = v / Math.max(30, P[j]); n = n < 0 ? 0 : n > 1 ? 1 : n;
    { const co = Hm[j] > Vm[j] ? Hm[j] : Vm[j], dn = Dn[j];
      // (only a faint line, and only its middle: the dark print of a good photo, and the soft edges of
      // thick strokes, are left as they are, so nothing grows bolder)
      if (co > 0.05 && co < 0.3 && dn >= co * 0.85 && dn < 0.45) { const want = 1 - Math.min(0.8, dn + 1.1 * co); if (want < n) n = want; } }
    // (ink seen no darker than b here: b becomes black, the paper stays white)
    const b = Math.min(0.42, black0(j));
    if (b > black) { n = (n - b) / (1 - b) * (1 - black) + black; if (n < 0) n = 0; }
    const y = lut[Math.round(n * 1024)];
    if (grey) { d[i] = d[i + 1] = d[i + 2] = y; }
    else { const k2 = y / Math.max(1, L[j]); d[i] = Math.min(255, d[i] * k2); d[i + 1] = Math.min(255, d[i + 1] * k2); d[i + 2] = Math.min(255, d[i + 2] * k2); }
  }
  g.putImageData(img, 0, 0);
  return c;
}
// The paper measured again from the paper itself: the closing above (the ink taken away by spreading
// the light around it) runs a few points too far into a shadow, so a shadow's edge, a crease's step
// or a fold's light stays on the page as a grey band. Here only what is paper (not ink) is averaged,
// close around each point, and holes the ink leaves are filled from the paper around them; where
// there is too little paper nearby (a beam, a title), the closing is kept.
function refinePaper(L, P, w, h, r) {
  const N = w * h; let cur = P;
  const s = Math.max(1.5, r / 2.5);
  for (let pass = 0; pass < 2; pass++) {
    const A = new Float32Array(N), M = new Float32Array(N);
    for (let i = 0; i < N; i++) { if (L[i] >= cur[i] * 0.8) { A[i] = L[i]; M[i] = 1; } }
    const GA = gaussOf(A, w, h, s), GM = gaussOf(M, w, h, s), out = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const m = GM[i];
      if (m < 0.08) { out[i] = cur[i]; continue; }
      const v = GA[i] / m, k = Math.min(1, (m - 0.08) / 0.25);
      // (never brighter than the closing said: that one is the paper's ceiling)
      out[i] = Math.min(cur[i], v) * k + cur[i] * (1 - k);
    }
    cur = out;
  }
  return cur;
}
// The darkest ink and the paper, from the histogram of a whitened page.
export function inkLevels(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < d.length; i += 16) { hist[Math.round(lumOf(d, i))]++; n++; }
  const at = (f) => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= n * f) return v; } return 255; };
  // ink is a small share of a page: the 0.4th percentile is solid ink, the 60th is paper
  const ink = at(0.004), paper = Math.max(ink + 40, at(0.6));
  return { ink, paper };
}
// Paper to white and ink to near black (a scanner's levels); contrast 0..100 bends the middle.
export function levels(c, contrast = 55, grey = false) {
  const { ink, paper } = inkLevels(c);
  const w = c.width, h = c.height, g = c.getContext('2d'), img = g.getImageData(0, 0, w, h), d = img.data;
  const lo = ink + (paper - ink) * 0.04, hi = paper - (paper - ink) * 0.04;
  const gamma = 1 + (contrast - 50) / 60;            // above 1 darkens the middle (faint ink shows more)
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) { let t = (v - lo) / (hi - lo); t = t < 0 ? 0 : t > 1 ? 1 : t; lut[v] = Math.round(16 + 239 * Math.pow(t, gamma)); }
  for (let i = 0; i < d.length; i += 4) {
    if (grey) { const y = lut[Math.round(lumOf(d, i))]; d[i] = d[i + 1] = d[i + 2] = y; }
    else { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Crisp black and white, as from a good scanner: ink black, paper white, edges kept smooth.
// The line between them follows this page's own ink and paper; `strength` 0..100 moves it
// (higher keeps fainter marks).
export function crispInk(c, strength = 55) {
  const { ink, paper } = inkLevels(c);
  const w = c.width, h = c.height, g = c.getContext('2d');
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const L = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) L[j] = lumOf(d, i);
  // a light sharpening first, so thin staff lines stay whole
  const B = boxBlur(L, w, h, 1);
  const f = 0.5 + (strength / 100) * 0.38;              // where between ink and paper the line falls
  // (the edge of the ink a little soft, a pixel's worth, as a scanner's: hard steps read as pixelated)
  const mid = ink + (paper - ink) * f, soft = Math.max(6, (paper - ink) * (globalThis.__crispSoft ?? 0.15));
  for (let j = 0, i = 0; j < w * h; j++, i += 4) {
    const v = L[j] + 0.8 * (L[j] - B[j]);
    let o = (v - (mid - soft)) / (2 * soft); o = o < 0 ? 0 : o > 1 ? 1 : o;
    o = o * o * (3 - 2 * o);
    const p = Math.round(14 + o * 241);
    d[i] = d[i + 1] = d[i + 2] = p;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// What is left of the table or of the page underneath along the edges of a flattened page — a dark
// wedge where the corners were found a hair outside the sheet, the sheet's own edge drawn as a grey
// line, a black corner — made paper again. Each side is looked at only in its outer few hundredths
// (music never reaches there); there the outermost mark of every row (or column) is found, and when
// those marks lie along one straight line for a good part of the side, it is the sheet's edge: all
// outside it becomes white. A dark sliver touching the border is whitened wherever it is.
export function trimEdges(c, { paper = 255 } = {}) {
  const W = c.width, H = c.height, g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const ink = (x, y) => { const i = (y * W + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 215; };
  const sides = [
    { n: H, dim: W, px: (s, k) => [k, s] },            // left
    { n: H, dim: W, px: (s, k) => [W - 1 - k, s] },    // right
    { n: W, dim: H, px: (s, k) => [s, k] },            // top
    { n: W, dim: H, px: (s, k) => [s, H - 1 - k] },    // bottom
  ];
  let changed = 0;
  for (const S of sides) {
    const D = Math.max(16, Math.round(S.dim * 0.03)), G = Math.max(4, Math.round(D * 0.2));
    const tol = Math.max(3, Math.round(S.dim * 0.002)), step = Math.max(1, Math.round(S.n / 700));
    const ss = [], es = [], solid = [];
    for (let s = 0; s < S.n; s += step) {
      let last = -1, run = -1;
      for (let k = 0; k < D; k++) { const [x, y] = S.px(s, k); if (ink(x, y)) { last = k; if (run === k - 1) run = k; } }
      if (last >= D - G) continue;                     // something reaches into the page here: not an edge
      ss.push(s); es.push(last); solid.push(run);
    }
    if (!ss.length) continue;
    const cut = new Float32Array(S.n).fill(-1);
    // (the sheet's edge: a straight line through most of the outermost marks)
    const idx = []; for (let i = 0; i < ss.length; i++) if (es[i] >= 0) idx.push(i);
    const need = Math.max(8, 0.2 * ((S.n / step) | 0));
    if (idx.length >= 8) {
      let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      let best = null, bn = 0;
      for (let t = 0; t < 300; t++) {
        const i = idx[(rnd() * idx.length) | 0], j = idx[(rnd() * idx.length) | 0];
        if (ss[i] === ss[j]) continue;
        const b = (es[j] - es[i]) / (ss[j] - ss[i]); if (Math.abs(b) > 0.05) continue;
        const a = es[i] - b * ss[i];
        let n = 0; for (const k of idx) if (Math.abs(es[k] - (a + b * ss[k])) <= tol) n++;
        if (n > bn) { bn = n; best = [a, b]; }
      }
      if (best) {
        let lo = Infinity, hi = -Infinity;
        const on = []; for (const k of idx) if (Math.abs(es[k] - (best[0] + best[1] * ss[k])) <= tol) { lo = Math.min(lo, ss[k]); hi = Math.max(hi, ss[k]); on.push(ss[k]); }
        // (or the sheet's edge seen only along a part of the side — where a shadow darkened it — but
        // unbroken, and running into a corner of the page: a barline never does)
        let run = 0, rlo = 0, rhi = -1;
        for (let a = 0, b = 0; b < on.length; b++) { if (b > a && on[b] - on[b - 1] > S.n * 0.03) a = b; if (on[b] - on[a] > run) { run = on[b] - on[a]; rlo = on[a]; rhi = on[b]; } }
        const corner = (run >= S.n * 0.12 && (rlo <= S.n * 0.04 || rhi >= S.n * 0.96)) || (run >= S.n * 0.04 && (rlo <= S.n * 0.01 || rhi >= S.n * 0.99) && best[0] + best[1] * (rlo + rhi) / 2 <= S.dim * 0.015);
        if ((bn >= need && hi - lo >= S.n * 0.25) || corner) {
          if (!(bn >= need && hi - lo >= S.n * 0.25)) { lo = rlo; hi = rhi; }
          // (a sheet's edge runs on into the corner: near one, it is followed all the way)
          const ext = S.n * 0.05, s0 = lo - ext <= S.n * 0.1 ? 0 : Math.floor(lo - ext), s1 = hi + ext >= S.n * 0.9 ? S.n : Math.ceil(hi + ext);
          for (let s = Math.max(0, s0); s < Math.min(S.n, s1); s++) cut[s] = Math.min(D - 1, best[0] + best[1] * s + tol);
          // (a mark just past the line, at that row, goes with it: the edge is never perfectly straight)
          for (let i = 0; i < ss.length; i++) { const L = best[0] + best[1] * ss[i]; if (es[i] >= 0 && es[i] - L <= tol * 2.5) for (let s = ss[i]; s < Math.min(S.n, ss[i] + step); s++) cut[s] = Math.max(cut[s], es[i] + 1); }
        }
      }
    }
    // (a dark sliver from the border inwards, narrow, all along a long stretch of the side: the table —
    // a barline or a bracket cut by the border is far shorter)
    const narrow = Math.max(6, Math.round(S.dim * 0.008)), long = S.n * 0.2;
    for (let i = 0; i < ss.length;) {
      if (!(solid[i] >= 0 && solid[i] <= narrow)) { i++; continue; }
      let j = i; while (j + 1 < ss.length && solid[j + 1] >= 0 && solid[j + 1] <= narrow && ss[j + 1] - ss[j] <= step * 3) j++;
      if (ss[j] - ss[i] >= long) for (let k = i; k <= j; k++) for (let s = ss[k]; s < Math.min(S.n, ss[k] + step); s++) cut[s] = Math.max(cut[s], solid[k] + 1);
      i = j + 1;
    }
    // (a dark block from the border inwards, wider than any line and with nothing past it: a corner of
    // the table)
    for (let i = 0; i < ss.length; i++) if (solid[i] > narrow && solid[i] >= es[i] - 1) for (let s = ss[i]; s < Math.min(S.n, ss[i] + step); s++) cut[s] = Math.max(cut[s], solid[i] + 1);
    for (let s = 0; s < S.n; s++) {
      const m = Math.min(D - 1, Math.round(cut[s]));
      for (let k = 0; k <= m; k++) { const [x, y] = S.px(s, k); const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = paper; changed++; }
    }
  }
  if (changed) g.putImageData(img, 0, 0);
  return c;
}

// The last touch of a good scanner on a cleaned page: the ink's edges drawn in (a wide, gentle
// sharpening — the camera's softness is a couple of pixels wide), the faintest grey left by the
// paper taken to white and the ink's body to black. Letters and notes come out crisp and dark;
// pencil stays, lighter. Only for the page as it is kept and shown (reading works on the page before).
export function finishPage(c) {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, w, h), d = img.data, N = w * h;
  const L = new Float32Array(N); for (let j = 0, i = 0; j < N; j++, i += 4) L[j] = lumOf(d, i);
  const r = Math.max(1, Math.round(Math.max(w, h) / 1800));
  let B = boxBlur(L, w, h, r); B = boxBlur(B, w, h, r); B = boxBlur(B, w, h, r);
  const lut = new Uint8ClampedArray(512);
  for (let k = 0; k < 512; k++) { const v = k - 128; let t = (v - 40) / 175; t = t < 0 ? 0 : t > 1 ? 1 : t; lut[k] = Math.round(255 * Math.pow(t, 1.2)); }
  for (let j = 0, i = 0; j < N; j++, i += 4) {
    const L0 = L[j]; if (L0 >= 250 && B[j] >= 250) continue;
    let v = Math.round(L0 + 1.2 * (L0 - B[j])) + 128; v = v < 0 ? 0 : v > 511 ? 511 : v;
    // (never lighter than it was: a thin line's half-lit pixels, where it steps from row to row, stay)
    const y = Math.min(lut[v], L0);
    if (d[i] === d[i + 1] && d[i + 1] === d[i + 2]) { d[i] = d[i + 1] = d[i + 2] = y; }
    else { const k2 = y / Math.max(1, L0); d[i] = Math.min(255, d[i] * k2); d[i + 1] = Math.min(255, d[i + 1] * k2); d[i + 2] = Math.min(255, d[i + 2] * k2); }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---- two pages in one photo ------------------------------------------------------------------------
// An open book, or two pages side by side on a screen, taken in one photo: where the one page ends and
// the other begins, as a share of the width (0..1), or null when this is one page. Wider than tall, and
// near the middle either a valley of darker paper from top to bottom (the spine's shadow, the screen's
// gap between pages) that comes back to paper on both sides, or a thin dark line through the whole
// height, margins included (a flat book's spine, a screen's divider): never a barline, which stops
// with the music.
export function findGutter(src) {
  if (src.width < src.height * 1.1) return null;
  const c = small(src, 700), w = c.width, h = c.height;
  if (w < 120 || h < 80) return null;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) L[j] = lumOf(d, i);
  const y0 = Math.round(h * 0.03), y1 = Math.round(h * 0.97);
  // each column's paper: a high percentile of its brightness (the ink left out)
  const P = new Float32Array(w), col = new Float32Array(y1 - y0);
  for (let x = 0; x < w; x++) { for (let y = y0; y < y1; y++) col[y - y0] = L[y * w + x]; const s = col.slice().sort(); P[x] = s[Math.floor(s.length * 0.85)]; }
  const paper = (() => { const v = Array.from(P).sort((a, b) => a - b); return v[Math.floor(v.length * 0.75)]; })();
  if (paper < 90) return null;
  const xa = Math.round(w * 0.3), xb = Math.round(w * 0.7);
  // (a valley: darker than the paper on both sides by a clear step, back to paper within a short way)
  let best = null;
  for (let x = xa; x < xb; x++) {
    const v = P[x]; if (v > paper * 0.965) continue;
    // (a book's spine shadow can be wide: up to a quarter of the width each way)
    let l = 0, r = 0; const reach = Math.round(w * 0.25), back = v + (paper - v) * 0.7;
    for (let k = 1; k <= reach; k++) { if (x - k >= 0 && P[x - k] >= back) { l = k; break; } }
    for (let k = 1; k <= reach; k++) { if (x + k < w && P[x + k] >= back) { r = k; break; } }
    if (!l || !r) continue;
    const depth = paper - v, score = depth - Math.abs(x - w / 2) * 0.02;
    if (!best || score > best.score) best = { x, score, depth };
  }
  if (best && best.depth >= paper * 0.035) {
    // (the deepest part of the valley, its middle)
    let a = best.x, b = best.x; while (a > xa && P[a - 1] <= P[best.x] + best.depth * 0.25) a--; while (b < xb && P[b + 1] <= P[best.x] + best.depth * 0.25) b++;
    return ((a + b) / 2 + 0.5) / w;
  }
  // (a thin line, upright or a little slanted, dark along nearly all its length, margins included)
  const rows = 100, maxS = Math.round(w * 0.04), band = Math.round(rows * 0.08), dark = paper * 0.7;
  let line = null;
  for (let x0 = xa; x0 < xb; x0++) for (let sh = -maxS; sh <= maxS; sh += 2) {
    let hit = 0, top = 0, bot = 0;
    for (let r = 0; r < rows; r++) {
      const y = Math.round(y0 + (r / (rows - 1)) * (y1 - y0)), x = Math.round(x0 + sh * r / (rows - 1));
      let m = 255; for (let k = -1; k <= 1; k++) { const xx = x + k; if (xx >= 0 && xx < w) m = Math.min(m, L[y * w + xx]); }
      if (m < dark) { hit++; if (r < band) top++; if (r >= rows - band) bot++; }
    }
    if (hit >= rows * 0.8 && top >= band * 0.75 && bot >= band * 0.75 && (!line || hit > line.hit)) line = { x: x0 + sh / 2, hit };
  }
  if (!line) return null;
  // (paper on both sides of it: two pages, not a dark frame)
  const side = (a2, b2) => { let s = 0, n = 0; for (let x = Math.max(0, Math.round(a2)); x < Math.min(w, Math.round(b2)); x++) { s += P[x]; n++; } return n ? s / n : 0; };
  if (side(line.x - w * 0.1, line.x - 4) < paper * 0.8 || side(line.x + 4, line.x + w * 0.1) < paper * 0.8) return null;
  return (line.x + 0.5) / w;
}

// ---- an open book --------------------------------------------------------------------------------
// The camera on one page of an open book takes in the edge of the other page too: the page found runs
// over the spine. The spine is a dark valley from top to bottom with paper on both sides of it; the
// page is cut there, keeping the side the camera was pointed at (the bigger one). Returns the canvas,
// cut or as it was.
export function cutAtSpine(src) {
  const c = small(src, 700), w = c.width, h = c.height;
  if (w < 120 || h < 120) return src;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  // each column's paper: a high percentile of its brightness (the ink left out), rows 5–95 %
  const P = new Float32Array(w), y0 = Math.round(h * 0.05), y1 = Math.round(h * 0.95), col = new Float32Array(y1 - y0);
  for (let x = 0; x < w; x++) {
    for (let y = y0; y < y1; y++) col[y - y0] = lumOf(d, (y * w + x) * 4);
    const s = col.slice().sort(); P[x] = s[Math.floor(s.length * 0.85)];
  }
  const Ps = P.map((_, x) => { let s = 0, n = 0; for (let k = -2; k <= 2; k++) if (x + k >= 0 && x + k < w) { s += P[x + k]; n++; } return s / n; });
  const med = (a, b) => { const v = Array.from(Ps.slice(Math.max(0, a), Math.min(w, b))).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : 0; };
  let best = null;
  for (let x = Math.round(w * 0.08); x < Math.round(w * 0.92); x++) {
    const v = Ps[x];
    const L = med(x - w * 0.3, x - w * 0.05), R = med(x + w * 0.05, x + w * 0.3);
    // (paper on both sides, the valley clearly darker than the darker of them, and the deepest point)
    if (L < 120 || R < 120 || v > Math.min(L, R) * 0.82) continue;
    const depth = Math.min(L, R) - v;
    if (!best || depth > best.depth) best = { x, depth };
  }
  if (!best) return spineLine(src, c, d, w, h);
  // (a valley, not a dark band: it comes back to paper within a short way on each side)
  const back = (dir) => { for (let k = 1; k < w * 0.12; k++) { const x = best.x + dir * k; if (x < 0 || x >= w) return false; if (Ps[x] > Ps[best.x] + best.depth * 0.7) return true; } return false; };
  if (!back(-1) || !back(1)) return src;
  const keepLeft = best.x > w / 2, k = src.width / w;
  const cutX = Math.round(best.x * k);
  const o = document.createElement('canvas');
  o.width = keepLeft ? cutX : src.width - cutX; o.height = src.height;
  o.getContext('2d').drawImage(src, keepLeft ? 0 : cutX, 0, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
// A copied or flattened book shows its spine as a thin dark line from top to bottom (often a little
// slanted), not a shadow: looked for as a straight line dark along nearly all its length, with paper on
// both sides; the page cut along its far edge, keeping the bigger side.
function spineLine(src, c, d, w, h) {
  const L = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) L[j] = lumOf(d, i);
  const y0 = Math.round(h * 0.04), y1 = Math.round(h * 0.96), rows = 120, maxS = Math.round(w * 0.16);
  const paper = (() => { const v = Array.from(L).filter((_, j) => j % 7 === 0).sort((a, b) => a - b); return v[Math.floor(v.length * 0.8)]; })();
  const dark = paper * 0.62;
  let best = null;
  for (let x0 = 2; x0 < w - 2; x0++) {
    for (let sh = -maxS; sh <= maxS; sh += 2) {
      const xe = x0 + sh; if (xe < 2 || xe > w - 3) continue;
      // (well inside the picture at one end at least: not the page's own edge along the border)
      if (Math.max(x0, xe) < w * 0.03 || Math.min(x0, xe) > w * 0.97) continue;
      let hit = 0, top = 0, bot = 0; const band = Math.round(rows * 0.07);
      for (let r = 0; r < rows; r++) {
        const y = Math.round(y0 + (r / (rows - 1)) * (y1 - y0)), x = Math.round(x0 + sh * (y - y0) / (y1 - y0));
        let m = 255; for (let k = -1; k <= 1; k++) { const xx = x + k; if (xx >= 0 && xx < w) m = Math.min(m, L[y * w + xx]); }
        if (m < dark) { hit++; if (r < band) top++; if (r >= rows - band) bot++; }
      }
      // (through the margins too, above the first line of music and below the last: the line joining
      // a system's staves, or a barline through a full score, stops with the music)
      if (hit / rows >= 0.7 && top >= band * 0.75 && bot >= band * 0.75 && (!best || hit > best.hit)) best = { x0, sh, hit };
    }
  }
  if (globalThis.__spineDbg) globalThis.__spineDbg.best = best;
  if (!best) return src;
  const xa = best.x0, xb = best.x0 + best.sh, lo = Math.min(xa, xb), hi = Math.max(xa, xb);
  // (paper on both sides of it, and not the page's own edge)
  const colPaper = (x) => { let s = 0, n = 0; for (let y = y0; y < y1; y += 4) { s += L[y * w + x]; n++; } return s / n; };
  const side = (a2, b2) => { let s = 0, n = 0; for (let x = Math.max(0, Math.round(a2)); x < Math.min(w, Math.round(b2)); x++) { s += colPaper(x); n++; } return n ? s / n : 0; };
  if (globalThis.__spineDbg) Object.assign(globalThis.__spineDbg, { L: side(lo - w * 0.08, lo - 3), R: side(hi + 3, hi + w * 0.08), paper });
  if (side(lo - w * 0.08, lo - 3) < paper * 0.6 || side(hi + 3, hi + w * 0.08) < paper * 0.6) return src;
  const keepLeft = (lo + hi) / 2 > w / 2, k = src.width / w;
  if ((keepLeft ? w - lo : hi) > w * 0.35) return src;   // (only a strip of the other page is ever cut away)
  // (the other side of the line made paper, along the slant, then the page cut where the line is
  // furthest out, so nothing of the kept page is lost)
  const o0 = document.createElement('canvas'); o0.width = src.width; o0.height = src.height;
  const g0 = o0.getContext('2d'); g0.drawImage(src, 0, 0);
  const pv = Math.round(paper), Y0 = y0 * k, Y1 = y1 * k, X = (y) => (xa + (xb - xa) * (y / k - y0) / (y1 - y0)) * k;
  const m = 3 * k;
  g0.fillStyle = `rgb(${pv},${pv},${pv})`; g0.beginPath();
  if (keepLeft) { g0.moveTo(X(0) - m, 0); g0.lineTo(src.width, 0); g0.lineTo(src.width, src.height); g0.lineTo(X(src.height) - m, src.height); }
  else { g0.moveTo(0, 0); g0.lineTo(X(0) + m, 0); g0.lineTo(X(src.height) + m, src.height); g0.lineTo(0, src.height); }
  g0.closePath(); g0.fill(); void Y0; void Y1;
  const cutX = Math.round(keepLeft ? Math.max(X(0), X(src.height)) : Math.min(X(0), X(src.height)));
  if (cutX <= 0 || cutX >= src.width) return o0;
  const o = document.createElement('canvas');
  o.width = keepLeft ? cutX : src.width - cutX; o.height = src.height;
  o.getContext('2d').drawImage(o0, keepLeft ? 0 : cutX, 0, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
// The paper curling down into the spine bends the staff lines near it. Their bend is followed across
// the page — the rows of ink in narrow upright strips matched strip by strip from the straightest part
// of the page outwards — and each column moved up or down by it, so every staff line runs level again.
// Kept only when the lines are measured to be clearly more level after; otherwise the page as it was.
export function unbendStaves(src) {
  const c = small(src, 900), w = c.width, h = c.height;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const Lm = new Float32Array(w * h); for (let i = 0, j = 0; j < w * h; i += 4, j++) Lm[j] = lumOf(d, i);
  const bg = boxBlur(Lm, w, h, 12);
  // how dark each point is against its paper, smoothed along the rows (lines stand out, stems fade)
  const D = new Float32Array(w * h); for (let j = 0; j < w * h; j++) D[j] = Math.max(0, bg[j] - Lm[j]) / Math.max(1, bg[j]);
  const Hs = runMean(D, w, h, 6, true);
  const NS = 48, sw = w / NS, prof = [];
  for (let k = 0; k < NS; k++) {
    const a = Math.round(k * sw), b = Math.round((k + 1) * sw), p = new Float32Array(h);
    for (let y = 0; y < h; y++) { let s = 0; for (let x = a; x < b; x++) s += Hs[y * w + x]; p[y] = s / Math.max(1, b - a); }
    prof.push(p);
  }
  const NB = 32, bh = h / NB, win = Math.round(bh * 1.3), MAXS = 5;
  const at = (p, y) => { const y0 = Math.floor(y); if (y0 < 0 || y0 + 1 >= h) return 0; const f = y - y0; return p[y0] * (1 - f) + p[y0 + 1] * f; };
  // the strip to start from: the most lines in the middle half of the page
  let k0 = Math.round(NS / 2), bv = -1;
  for (let k = Math.round(NS * 0.25); k < Math.round(NS * 0.75); k++) { let m = 0, v = 0; for (const q of prof[k]) m += q; m /= h; for (const q of prof[k]) v += (q - m) * (q - m); if (v > bv) { bv = v; k0 = k; } }
  const S = Array.from({ length: NS }, () => new Float32Array(NB).fill(NaN)); S[k0].fill(0);
  const match = (kFrom, kTo) => {
    const A = prof[kFrom], B = prof[kTo];
    for (let j = 0; j < NB; j++) {
      const prev = S[kFrom][j]; if (Number.isNaN(prev)) continue;
      const yc = (j + 0.5) * bh;
      let ma = 0, va = 0, n = 0; for (let y = yc - win; y <= yc + win; y++) { const q = at(A, y + prev); ma += q; n++; } ma /= n;
      for (let y = yc - win; y <= yc + win; y++) { const q = at(A, y + prev) - ma; va += q * q; }
      if (va / n < 1e-5) continue;   // (no lines here)
      let bs = -Infinity, bsh = 0; const sc = [];
      for (let s = -MAXS; s <= MAXS; s++) {
        let mb = 0; for (let y = yc - win; y <= yc + win; y++) mb += at(B, y + prev + s); mb /= n;
        let cv = 0, vb = 0; for (let y = yc - win; y <= yc + win; y++) { const qa = at(A, y + prev) - ma, qb = at(B, y + prev + s) - mb; cv += qa * qb; vb += qb * qb; }
        const r = cv / Math.sqrt(va * vb + 1e-12); sc.push(r); if (r > bs) { bs = r; bsh = s; }
      }
      if (bs < 0.6) continue;
      // (to a fraction of a point: the peak of a parabola through the best and its neighbours)
      const i = bsh + MAXS; let fine = bsh;
      if (i > 0 && i < sc.length - 1) { const den = sc[i - 1] - 2 * sc[i] + sc[i + 1]; if (den < 0) fine = bsh + 0.5 * (sc[i - 1] - sc[i + 1]) / den; }
      S[kTo][j] = prev + fine;
    }
    // (a block not matched takes its neighbours' bend, so the next strip can go on from it)
    fillGaps(S[kTo]);
  };
  const fillGaps = (row) => {
    const ok = []; row.forEach((v, j) => { if (!Number.isNaN(v)) ok.push(j); });
    if (!ok.length) return;
    for (let j = 0; j < row.length; j++) {
      if (!Number.isNaN(row[j])) continue;
      const a = ok.filter((q) => q < j).pop(), b = ok.find((q) => q > j);
      row[j] = a === undefined ? row[b] : b === undefined ? row[a] : row[a] + (row[b] - row[a]) * (j - a) / (b - a);
    }
  };
  for (let k = k0 + 1; k < NS; k++) match(k - 1, k);
  for (let k = k0 - 1; k >= 0; k--) match(k + 1, k);
  for (const row of S) if (row.some(Number.isNaN)) row.fill(0);
  // smoothed across the strips and down the blocks
  const Sm = S.map((row, k) => row.map((_, j) => { let s = 0, n = 0; for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) { const kk = k + dk, jj = j + dj; if (kk < 0 || kk >= NS || jj < 0 || jj >= NB) continue; const wt = (dk ? 0.5 : 1) * (dj ? 0.5 : 1); s += S[kk][jj] * wt; n += wt; } return s / n; }));
  let big = 0; for (const row of Sm) for (const v of row) big = Math.max(big, Math.abs(v));
  if (big < 1.2) return src;   // (the lines are level already)
  const out = remapRows(src, Sm, NS, NB, src.height / h);
  const before = offLevel(src), after = offLevel(out);
  return before != null && after != null && after < before * 0.8 ? out : src;
}
// each column moved up or down by the bend found on a grid (strips × blocks, in the small picture's
// points, scaled by k)
function remapRows(src, Sm, NS, NB, k) {
  const W = src.width, H = src.height, sd = src.getContext('2d').getImageData(0, 0, W, H).data;
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const og = o.getContext('2d'), img = og.createImageData(W, H), od = img.data, pv = inkLevels(src).paper;
  const colS = new Float32Array(NB);
  for (let x = 0; x < W; x++) {
    const fk = clampN((x + 0.5) / W * NS - 0.5, 0, NS - 1), k0 = Math.floor(fk), k1 = Math.min(NS - 1, k0 + 1), fx = fk - k0;
    for (let j = 0; j < NB; j++) colS[j] = Sm[k0][j] * (1 - fx) + Sm[k1][j] * fx;
    for (let y = 0; y < H; y++) {
      const fj = clampN((y + 0.5) / H * NB - 0.5, 0, NB - 1), j0 = Math.floor(fj), j1 = Math.min(NB - 1, j0 + 1), fy = fj - j0;
      const ys = y + (colS[j0] * (1 - fy) + colS[j1] * fy) * k, y0 = Math.floor(ys), f = ys - y0, oi = (y * W + x) * 4;
      if (y0 < 0 || y0 + 1 >= H) { od[oi] = od[oi + 1] = od[oi + 2] = pv; od[oi + 3] = 255; continue; }
      const i0 = (y0 * W + x) * 4, i1 = i0 + W * 4;
      od[oi] = sd[i0] + (sd[i1] - sd[i0]) * f; od[oi + 1] = sd[i0 + 1] + (sd[i1 + 1] - sd[i0 + 1]) * f; od[oi + 2] = sd[i0 + 2] + (sd[i1 + 2] - sd[i0 + 2]) * f; od[oi + 3] = 255;
    }
  }
  og.putImageData(img, 0, 0);
  return o;
}
const clampN = (v, a, b) => (v < a ? a : v > b ? b : v);


// Specks of dust and grain on the paper (a screen's pattern, an old print's noise) taken away: a dot
// of ink far smaller than any sign of the music, with no other ink near it. (A staccato dot or a
// dotted note's dot stands close to its note: kept.)
export function despeckle(c) {
  const w = c.width, h = c.height; if (w * h > 16e6) return 0;
  const g = c.getContext('2d', { willReadFrequently: true });
  const im = g.getImageData(0, 0, w, h), d = im.data, N = w * h;
  const ink = new Uint8Array(N); for (let j = 0, i = 0; j < N; j++, i += 4) ink[j] = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 < 160 ? 1 : 0;
  const side = Math.max(w, h);
  const r = Math.max(2, Math.round(side * 0.0045));            // how near other ink counts as near
  const amax = Math.max(4, Math.round((side * 0.0016) ** 2));   // the largest a speck may be
  const near = dilate(ink, w, h, r);
  const { lab } = components(near, w, h);
  const area = new Int32Array(lab.reduce((a, b) => Math.max(a, b), 0) + 1);
  for (let j = 0; j < N; j++) if (ink[j]) area[lab[j]]++;
  let n = 0;
  for (let j = 0; j < N; j++) if (ink[j] && area[lab[j]] <= amax) { const i = j * 4; d[i] = d[i + 1] = d[i + 2] = 255; n++; }
  if (n) g.putImageData(im, 0, 0);
  return n;
}

// Along each side of a page (a strip of 5 %), each column or row whose middle value is darker than the
// paper is lifted by that much: a shadow falling in from the edge goes, the ink in it stays.
function edgeShade(m, w, h) {
  const ref = (() => { const a = []; for (let y = Math.floor(h * 0.2); y < h * 0.8; y += 17) for (let x = Math.floor(w * 0.2); x < w * 0.8; x += 17) a.push(m[y * w + x]); a.sort((p, q) => p - q); return a[a.length >> 1] || 1; })();
  const med = (a) => { const b = Array.from(a).sort((p, q) => p - q); return b[b.length >> 1]; };
  // the middle value of each line across the strip, then the middle of those over about 1 % of the page
  // (a shadow is broad and smooth; a brace, a thick bar line or a note is narrow and is left alone)
  const side = (n, len, at) => {
    const band = Math.max(4, Math.round(n * 0.05)), prof = new Float32Array(band * 2);
    const idx = (k) => (k < band ? k : n - 2 * band + k);
    for (let k = 0; k < band * 2; k++) { const a = []; for (let t = 0; t < len; t += 3) a.push(m[at(idx(k), t)]); prof[k] = med(a); }
    const r = Math.max(4, Math.round(Math.max(w, h) * 0.006));
    for (let k = 0; k < band * 2; k++) {
      const lo = k < band ? 0 : band, hi = k < band ? band : band * 2;
      const v = med(prof.subarray(Math.max(lo, k - r), Math.min(hi, k + r + 1)));
      if (v < ref * 0.97 && v > 0.15) { const f = Math.min(3, ref / v), x = idx(k); for (let t = 0; t < len; t++) m[at(x, t)] *= f; }
    }
  };
  side(w, h, (x, y) => y * w + x);
  side(h, w, (y, x) => y * w + x);
}

// A page as a good document scanner gives it (Genius Scan, the phones' own): the paper made evenly
// white by dividing by its own light (measured on a smaller copy, closed over the ink), the grain of
// the photo or the screen calmed, then one soft curve — white above a point near the paper, the ink
// darkened — keeping every grey of the ink's edges. Nothing is cut to black and white, so thin staff
// lines stay whole and notes stay round. (Measured beside Genius Scan on the user's own photos.)
export function cleanSoft(c, { contrast = 55 } = {}) {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true });
  const im = g.getImageData(0, 0, w, h), d = im.data, N = w * h;
  const L = new Float32Array(N); for (let j = 0, i = 0; j < N; j++, i += 4) L[j] = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
  // the paper's light: a copy about 400 px across, the ink closed over (largest of the neighbours, then
  // smallest), blurred, read back at full size
  const f = Math.max(1, Math.round(Math.max(w, h) / 400)), sw = Math.ceil(w / f), sh = Math.ceil(h / f);
  let S = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let m = 0; for (let dy = 0; dy < f; dy++) { const yy = Math.min(h - 1, y * f + dy); for (let dx = 0; dx < f; dx++) { const v = L[yy * w + Math.min(w - 1, x * f + dx)]; if (v > m) m = v; } }
    S[y * sw + x] = m;
  }
  const r = Math.max(2, Math.round(Math.max(sw, sh) / 45));
  const pass = (A, fn, horiz) => { const B = new Float32Array(A.length); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let m = A[y * sw + x]; for (let k = -r; k <= r; k++) { const xx = horiz ? x + k : x, yy = horiz ? y : y + k; if (xx < 0 || yy < 0 || xx >= sw || yy >= sh) continue; m = fn(m, A[yy * sw + xx]); } B[y * sw + x] = m; } return B; };
  S = pass(pass(S, Math.max, true), Math.max, false); S = pass(pass(S, Math.min, true), Math.min, false);
  for (let it = 0; it < 3; it++) { const B = new Float32Array(S.length); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let s = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= sh || xx >= sw) continue; s += S[yy * sw + xx]; n++; } B[y * sw + x] = s / n; } S = B; }
  const paperAt = (x, y) => { const fx = Math.min(sw - 1.001, Math.max(0, x / f - 0.5)), fy = Math.min(sh - 1.001, Math.max(0, y / f - 0.5)); const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0; const i = y0 * sw + x0; return (S[i] * (1 - ax) + S[i + 1] * ax) * (1 - ay) + (S[i + sw] * (1 - ax) + S[i + sw + 1] * ax) * ay; };
  const n = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = y * w + x; n[j] = Math.min(1.2, L[j] / Math.max(8, paperAt(x, y))); }
  // the grain calmed: each pixel the middle of its 3×3 neighbours
  const m = new Float32Array(N); const q = new Float32Array(9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { m[y * w + x] = n[y * w + x]; continue; }
    let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) q[k++] = n[(y + dy) * w + x + dx];
    q.sort(); m[y * w + x] = q[4];
  }
  // the edges' shadows (the fold of a book, a hand, the rim of a stand): within a strip along each side,
  // every column (or row) brought to the paper's own white by its own middle value — the middle of a
  // line across the page is paper, the ink being far less than half of it
  if (globalThis.__edgeShade !== 0) edgeShade(m, w, h);
  // how grainy the paper is (a dark room, a screen): the paper's own spread, measured on the lighter
  // half, and the white point set below the grain so the paper comes out clean white
  let wNoise = 1;
  if (globalThis.__grainWhite !== 0) {
    // how grainy: the paper's light is measured by its brightest points, so on a grainy page (a dark
    // room) the paper's own middle comes out well below that light — about 0.97 on a clean photo,
    // 0.85 on a dark, grainy one
    const pv = []; const st = Math.max(1, Math.floor(N / 80000));
    for (let j = 0; j < N; j += st) if (m[j] > 0.6) pv.push(m[j]);
    if (pv.length > 500) {
      pv.sort((a, b) => a - b); const med = pv[pv.length >> 1];
      c.__grain = 1 - med;
      // a grainy page: averaged along the lines and along the stems (the grain melts; the darker of the
      // two is kept, so staff lines, stems and beams stay whole), and the white set at the paper's own
      // middle, so what grain is left goes white
      if (med < (globalThis.__grainAt ?? 0.93)) {
        const k = Math.max(2, Math.round(Math.max(w, h) / 700));
        const H = new Float32Array(N);
        for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) { let s = 0; for (let t = -k; t <= k; t++) s += m[o + Math.min(w - 1, Math.max(0, x + t))]; H[o + x] = s / (2 * k + 1); } }
        for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { let s = 0; for (let t = -k; t <= k; t++) s += m[Math.min(h - 1, Math.max(0, y + t)) * w + x]; const j = y * w + x; H[j] = Math.min(H[j], s / (2 * k + 1)); }
        m.set(H);
        wNoise = Math.max(0.7, (med - 0.03) / 0.97);
      }
      if (globalThis.__grainLog) console.log('GRAIN', w, h, med.toFixed(3), wNoise.toFixed(3));
    }
  }
  // the ink's own black (the darkest hundredth or so), the paper's white a little below the paper, a
  // soft curve between (darker with the "darkness of the ink" slider)
  const hist = new Uint32Array(256); for (let j = 0; j < N; j++) hist[Math.max(0, Math.min(255, Math.round(m[j] * 212)))]++;
  let acc = 0, bp = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > N * 0.008) { bp = v / 212; break; } }
  const white = (globalThis.__softWhite ?? 0.85) * Math.min(1, wNoise), gam = (globalThis.__softGamma ?? 2.0) * (1 + (contrast - 55) / 90);
  const T = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) { const t = Math.max(0, Math.min(1, (v / 212 - bp) / Math.max(0.05, white - bp))); T[v] = Math.round(255 * Math.pow(t, gam)); }
  for (let j = 0, i = 0; j < N; j++, i += 4) { const v = T[Math.max(0, Math.min(255, Math.round(m[j] * 212)))]; d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(im, 0, 0);
  c.__cleanedNew = true; c.__softDone = true;   // (already as kept: no last crisping)
  return c;
}
