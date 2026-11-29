// The edge of a cut-out subject, made clean. The system's mask is soft and a little too wide: at its
// edge the photo's background shows through (a light halo round dark hair) and the hair is rough.
// Here the mask is (1) snapped to the edges in the photo with a guided filter (the photo's own
// brightness guides where the edge goes, so single hairs keep their shape), (2) choked by about a
// pixel and given a firmer edge, and (3) the colours at the edge are taken from inside the subject
// (each edge pixel gets the colour of the subject next to it, not of the background behind it). The
// result is one image the size of the photo: the subject's own colours, see-through where it is not.
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// the mean of a w × h plane over a (2r+1)² box, by a summed-area table (the edges count only what is inside)
function boxMean(src, w, h, r, out = new Float32Array(w * h)) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += src[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
// the smallest value in a (2r+1)² box (two passes, a row then a column)
function minFilter(src, w, h, r) {
  const t = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 1; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { const v = src[y * w + xx]; if (v < m) m = v; } } t[y * w + x] = m; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 1; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { const v = t[yy * w + x]; if (v < m) m = v; } } out[y * w + x] = m; }
  return out;
}

// rgba: the photo's pixels (w × h, RGBA bytes); mask: its mask at the same size (RGBA bytes; the
// subject where alpha is high, or, for a mask with no see-through, where it is bright). Returns the
// subject as RGBA bytes.
export function refineEdge(rgba, mask, w, h) {
  const n = w * h, I = new Float32Array(n), p = new Float32Array(n);
  let opaque = true; for (let i = 3; i < mask.length; i += 4 * 97) if (mask[i] < 250) { opaque = false; break; }
  for (let i = 0; i < n; i++) {
    I[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255;
    p[i] = opaque ? mask[i * 4] / 255 : mask[i * 4 + 3] / 255;
  }
  // 1. the guided filter (He, Sun and Tang): the mask follows the photo's edges
  const r = Math.max(2, Math.round(Math.min(w, h) / 320)), eps = 4e-4;
  const mI = boxMean(I, w, h, r), mp = boxMean(p, w, h, r), Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mIp = boxMean(Ip, w, h, r), mII = boxMean(II, w, h, r), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = mII[i] - mI[i] * mI[i], c = mIp[i] - mI[i] * mp[i]; a[i] = c / (v + eps); b[i] = mp[i] - a[i] * mI[i]; }
  const ma = boxMean(a, w, h, r), mb = boxMean(b, w, h, r), q = new Float32Array(n);
  // (only near the edge: deep inside and far outside the mask stays as it was)
  for (let i = 0; i < n; i++) q[i] = p[i] > 0.985 || p[i] < 0.015 ? p[i] : clamp01(ma[i] * I[i] + mb[i]);
  // 2. where the subject and what is behind it differ in colour, the edge is worked out from the
  //    colours themselves: the subject's colour (F, the mean of the solid pixels near by) and the
  //    background's (B, the mean of the clear ones), and each edge pixel is the mix of the two that
  //    comes closest to it: I = αF + (1 − α)B. Its colour is then the subject's alone: the light of a
  //    wall behind the hair is taken out of the hair.
  const R = Math.max(6, Math.round(Math.min(w, h) / 55)), wF = new Float32Array(n), wB = new Float32Array(n);
  const ch3 = (k) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = rgba[i * 4 + k]; return o; };
  const Rr = ch3(0), Gg = ch3(1), Bb = ch3(2), tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) { const f = p[i] ** 8, g = (1 - p[i]) ** 8; wF[i] = f; wB[i] = g; }
  const mean = (c, wt) => { for (let i = 0; i < n; i++) tmp[i] = c[i] * wt[i]; return boxMean(tmp, w, h, R); };
  const sF = boxMean(wF, w, h, R), sB = boxMean(wB, w, h, R);
  const Fr = mean(Rr, wF), Fg = mean(Gg, wF), Fb = mean(Bb, wF), Br = mean(Rr, wB), Bg = mean(Gg, wB), Bbl = mean(Bb, wB);
  const A = new Float32Array(n), out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    if (p[i] <= 0.015) continue;
    const okF = sF[i] > 1e-4, okB = sB[i] > 1e-4;
    // (inside the mask the photo stays as it is, unless the background is near and the pixel is
    // plainly the background's colour: the wall seen between strands of hair the mask took whole)
    if (p[i] >= 0.985) {
      let solid = true;
      if (okF && okB) {
        const bk = [Br[i] / sB[i], Bg[i] / sB[i], Bbl[i] / sB[i]], f0 = [Fr[i] / sF[i], Fg[i] / sF[i], Fb[i] / sF[i]], d = [f0[0] - bk[0], f0[1] - bk[1], f0[2] - bk[2]], den = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        if (den > 2500) { const ac = ((rgba[o] - bk[0]) * d[0] + (rgba[o + 1] - bk[1]) * d[1] + (rgba[o + 2] - bk[2]) * d[2]) / den; if (ac < 0.5) solid = false; }
      }
      if (solid) { A[i] = 1; out[o] = rgba[o]; out[o + 1] = rgba[o + 1]; out[o + 2] = rgba[o + 2]; out[o + 3] = 255; continue; }
    }
    const f = okF ? [Fr[i] / sF[i], Fg[i] / sF[i], Fb[i] / sF[i]] : [rgba[o], rgba[o + 1], rgba[o + 2]];
    let al = q[i], col = [rgba[o], rgba[o + 1], rgba[o + 2]];
    if (okF && okB) {
      const bk = [Br[i] / sB[i], Bg[i] / sB[i], Bbl[i] / sB[i]], d = [f[0] - bk[0], f[1] - bk[1], f[2] - bk[2]], den = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      if (den > 900) {
        // (the colour's answer, kept within reach of the guided one: it is trusted most where the two
        // colours are far apart)
        const ac = clamp01(((rgba[o] - bk[0]) * d[0] + (rgba[o + 1] - bk[1]) * d[1] + (rgba[o + 2] - bk[2]) * d[2]) / den), tr = Math.min(1, den / 6000);
        al = clamp01(tr * ac + (1 - tr) * q[i]);
        // (the subject's own colour, kept between the photo's and the subject's near by)
        if (al > 0.01) col = [0, 1, 2].map((k) => { const v = (rgba[o + k] - (1 - al) * bk[k]) / al, lo = Math.min(f[k], rgba[o + k]) - 24, hi = Math.max(f[k], rgba[o + k]) + 24; return v < lo ? lo : v > hi ? hi : v; });
      } else col = [0, 1, 2].map((k) => (1 - al) * f[k] + al * rgba[o + k]);
    }
    // (a faint pixel takes its colour more from the subject near by than from its own few photons)
    const m = al < 0.35 ? al / 0.35 : 1;
    A[i] = al;
    out[o] = m * col[0] + (1 - m) * f[0]; out[o + 1] = m * col[1] + (1 - m) * f[1]; out[o + 2] = m * col[2] + (1 - m) * f[2];
  }
  // 3. a firmer edge, choked by about a pixel where the mask was only guessed (the faint outer rim goes)
  const ch = minFilter(A, w, h, 1);
  for (let i = 0; i < n; i++) {
    if (A[i] >= 1 || A[i] <= 0) { out[i * 4 + 3] = A[i] >= 1 ? 255 : 0; continue; }
    const v = 0.6 * A[i] + 0.4 * ch[i], t = clamp01((v - 0.06) / 0.9);
    out[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  return out;
}

const loadImg = (blob) => new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(blob); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('image')); }; im.src = u; });
// the photo and its mask (Blobs) to the subject, with a clean edge, as a PNG (at most max px long)
export async function refineCutout(photo, mask, max = 1600) {
  const [pi, mi] = await Promise.all([loadImg(photo), loadImg(mask)]);
  const k = Math.min(1, max / Math.max(pi.naturalWidth, pi.naturalHeight)), w = Math.max(1, Math.round(pi.naturalWidth * k)), h = Math.max(1, Math.round(pi.naturalHeight * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(pi, 0, 0, w, h); const rgba = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(mi, 0, 0, w, h); const m = g.getImageData(0, 0, w, h).data;
  const out = refineEdge(rgba, m, w, h);
  g.putImageData(new ImageData(out, w, h), 0, 0);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  c.width = c.height = 0;
  return blob;
}
