// Realistic drawing materials for notebooks, designs and templates. Used for the lines drawn there
// with this version on (they carry r: 1); everything drawn before, and all markings on scores, are
// drawn the first way, exactly as they were.
//
// A stroke is painted the way real tools leave their mark: the tip is pressed onto the paper many
// times along the line (a "dab" every fraction of its width), each dab as wide as the pressure
// makes it. The dabs go into a small canvas of the stroke's own, carrying in their colour
// channels what the tool knows at that spot (how hard it was pressed, how slowly it moved, how dry
// it ran). One pass over that canvas then turns it into the material: graphite caught by the
// paper's tooth, ink pooling where the pen slowed, a marker's darker rim, watercolour drying at
// its edges, a brush's hairs running dry. The paper's grain is fixed to the page, so it is the
// same under every stroke and at every zoom.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const hexRgb = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- paper ----------
// Tileable noise at a few sizes, made once. Values 0..1, the "hills" of the paper.
const TEX = {};
// drawing paper: thousands of little fibres pressed together, plus a fine tooth
function paperTex() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  let seed = 97; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let k = 0; k < 2600; k++) {
    const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI * 2, L = 4 + rnd() * rnd() * 34, bend = (rnd() - 0.5) * 0.9;
    const light = rnd() < 0.55;
    g.strokeStyle = light ? `rgba(255,255,255,${0.08 + rnd() * 0.2})` : `rgba(0,0,0,${0.06 + rnd() * 0.16})`; g.lineWidth = 0.5 + rnd() * 1.4;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      g.beginPath(); g.moveTo(x + dx, y + dy);
      g.quadraticCurveTo(x + dx + Math.cos(a + bend) * L * 0.5, y + dy + Math.sin(a + bend) * L * 0.5, x + dx + Math.cos(a) * L, y + dy + Math.sin(a) * L); g.stroke();
    }
  }
  const d = g.getImageData(0, 0, N, N).data, out = new Float32Array(N * N), fine = tex('fine');
  for (let i = 0; i < N * N; i++) out[i] = (d[i * 4] / 255) * 0.7 + fine[i] * 0.3;
  let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}
function tex(kind) {
  if (TEX[kind]) return TEX[kind];
  if (kind === 'paper') return (TEX.paper = paperTex());
  const N = 256, out = new Float32Array(N * N);
  let seed = { fine: 11, coarse: 23, wax: 37, cold: 41, fibre: 53 }[kind] || 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const octave = (G, amp, sx = 1, sy = 1) => {
    const gw = Math.round(G * sx), gh = Math.round(G * sy), grid = new Float32Array(gw * gh); for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = (x / N) * gw, gy = (y / N) * gh, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const sx2 = fx * fx * (3 - 2 * fx), sy2 = fy * fy * (3 - 2 * fy);
      const v = (i, j) => grid[((j % gh) * gw) + (i % gw)];
      out[y * N + x] += amp * ((v(x0, y0) * (1 - sx2) + v(x0 + 1, y0) * sx2) * (1 - sy2) + (v(x0, y0 + 1) * (1 - sx2) + v(x0 + 1, y0 + 1) * sx2) * sy2);
    }
  };
  if (kind === 'fine') { octave(256, 0.35); octave(128, 0.4); octave(64, 0.25); }          // drawing paper: fine tooth
  else if (kind === 'coarse') { octave(64, 0.45); octave(32, 0.35); octave(8, 0.2); }    // pastel paper
  else if (kind === 'wax') { octave(96, 0.5, 1, 0.5); octave(32, 0.3); octave(8, 0.2); }  // crayon: a little streaky
  else if (kind === 'cold') { octave(24, 0.5); octave(10, 0.3); octave(64, 0.2); }       // watercolour paper
  else { octave(160, 0.6, 1, 0.25); octave(40, 0.4); }                                    // fibre
  // spread to 0..1
  let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  TEX[kind] = out; return out;
}

// box blur of an alpha map (two passes ≈ gaussian); r in pixels
function blur(a, w, h, r) {
  r = Math.max(1, Math.round(r));
  const t = new Float32Array(a.length), o = new Float32Array(a.length), k = 1 / (2 * r + 1);
  for (let pass = 0; pass < 2; pass++) {
    const src = pass ? o : a;
    for (let y = 0; y < h; y++) { let s = 0; const row = y * w; for (let x = -r; x <= r; x++) s += src[row + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[row + x] = s * k; s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s * k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  }
  return o;
}

// ---------- the tools ----------
// P: how much pressure widens the line, sp: dab spacing (times the dab's width), taper: start/end
// taper (times the size), tip: the dab's shape, tex: the paper it shows, tilt: how much wider it gets
// when the Pencil lies flat
const TOOLS = {
  fountain: { P: 0.75, sp: 0.12, taper: [0.6, 1.2], tip: 'round' },
  ball: { P: 0.15, sp: 0.15, taper: [0.3, 0.6], tip: 'round' },
  fine: { P: 0, sp: 0.15, taper: [0, 0], tip: 'round', tex: 'paper' },
  gel: { P: 0.2, sp: 0.12, taper: [0.2, 0.4], tip: 'round' },
  calli: { P: 0.5, sp: 0.08, taper: [0, 0], tip: 'nib' },
  pencil: { P: 0.3, sp: 0.15, taper: [0.8, 1.4], tip: 'round', tex: 'paper', tilt: 5 },
  charcoal: { P: 0.4, sp: 0.1, taper: [0.6, 1], tip: 'rough', tex: 'paper', tilt: 3 },
  crayon: { P: 0.15, sp: 0.1, taper: [0.2, 0.3], tip: 'rough', tex: 'paper', tilt: 2 },
  pastel: { P: 0.3, sp: 0.1, taper: [0.4, 0.6], tip: 'rough', tex: 'paper', tilt: 3 },
  marker: { P: 0, sp: 0.06, taper: [0, 0], tip: 'chisel' },
  felt: { P: 0.1, sp: 0.1, taper: [0.2, 0.3], tip: 'round', tex: 'fibre' },
  // (neon keeps the first way: its glow there is already right)
  brush: { P: 0.85, sp: 0.06, taper: [2.5, 4], tip: 'hairs', tex: 'fine' },
  paint: { P: 0.35, sp: 0.06, taper: [0.8, 1.6], tip: 'hairs', tex: 'fine' },
  water: { P: 0.5, sp: 0.1, taper: [0.8, 1.6], tip: 'round', tex: 'cold' },
  air: { P: 0.6, sp: 0.12, taper: [0, 0], tip: 'spray', tex: 'fine', tilt: 1.5 },
  rainbow: { P: 0.05, sp: 0.12, taper: [0.2, 0.3], tip: 'round' },
  glitter: { P: 0.2, sp: 0.12, taper: [0.2, 0.3], tip: 'round', tex: 'fine' },
};
export const handles = (kind) => !!TOOLS[kind];
// (a number from 0 to 1 that is always the same for the same i: a dab looks the same however often
// the stroke is drawn, even while it is still being drawn)
const hash = (i, s = 0) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };

// The dabs along the line: x, y, half-width, pressure, tilt, slowness (wet), dryness, direction,
// length so far, the turn of the Pencil. live: the line is still being drawn (its end not tapered).
function dabs(pts, size, T, P, scale, live) {
  const raw = [];
  let L = 0, t = 0, az = null, az0 = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.max(0, i - 1)], d = i ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0;
    // (a point without the Pencil's tilt — a predicted one, the catch-up at the end — keeps the last)
    if (p[3] != null) t = clamp(p[3]);
    // (the turn of the Pencil since the line began, never jumping a whole turn where the angle wraps round)
    if (p[4] != null) { if (az0 == null) { az0 = p[4]; az = 0; } else { let dd = p[4] - az0; dd -= Math.round(dd / 6.2832) * 6.2832; az = az + dd; az0 = p[4]; } }
    L += d; raw.push({ x: p[0], y: p[1], p: p[2] ?? 0.5, t, az: az == null ? 0 : clamp(az, -1.2, 1.2), v: d / scale, L });
  }
  for (let i = 0; i < raw.length; i++) { let s = 0, n = 0; for (let k = Math.max(1, i - 3); k <= Math.min(raw.length - 1, i + 3); k++) { s += raw[k].v; n++; } raw[i].vs = n ? s / n : 0; }
  const total = live ? Infinity : L, out = [];
  const half = (r) => {
    let w = (size / 2) * (1 - P + P * 2 * r.p) * (T.tilt ? 1 + T.tilt * Math.pow(clamp(r.t), 1.4) : 1);
    const [t0, t1] = T.taper; if (t0) w *= 0.25 + 0.75 * sstep(0, t0 * size, r.L); if (t1 && total < Infinity) w *= 0.2 + 0.8 * sstep(0, t1 * size, total - r.L);
    return Math.max(0.35 * scale, w);
  };
  const push = (r, dir) => out.push({ x: r.x, y: r.y, w: half(r), p: r.p, t: r.t, az: r.az, wet: clamp(1 - r.vs / 3.2), dry: clamp((r.vs - 2.2) / 5), dir, L: r.L });
  if (raw.length === 1) { push(raw[0], 0); return { list: out, L }; }
  let carry = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i], d = b.L - a.L, dir = Math.atan2(b.y - a.y, b.x - a.x);
    if (i === 1) push(a, dir);
    let s = carry;
    while (s < d) {
      const f = d ? s / d : 0, r = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, p: a.p + (b.p - a.p) * f, t: a.t + (b.t - a.t) * f, az: a.az + (b.az - a.az) * f, vs: a.vs + (b.vs - a.vs) * f, L: a.L + d * f };
      push(r, dir);
      s += Math.max(0.25 * scale, half(r) * 2 * T.sp);
    }
    carry = s - d;
  }
  push(raw[raw.length - 1], out.length ? out[out.length - 1].dir : 0);
  // the way the line goes, over about a tip's width (hairs and flat tips don't flick at every wobble)
  for (let j = 0, a = 0, b = 0; j < out.length; j++) {
    const d = out[j], reach = Math.max(2 * scale, d.w * 1.2);
    while (a < j && d.L - out[a].L > reach) a++;
    while (b < out.length - 1 && out[b].L - d.L < reach) b++;
    if (b > a) d.dir = Math.atan2(out[b].y - out[a].y, out[b].x - out[a].x);
  }
  return { list: out, L };
}

// Draw dabs i0 … i1-1 into a mask (g, offset ox, oy). Channels: R pressure, G slowness (or a hair's
// tone, or where along the line), B dryness (or the Pencil's tilt).
function drawDabs(g, list, i0, i1, kind, T, size, scale, ox, oy, seed) {
  const col = (r, gg, b) => `rgb(${Math.round(clamp(r) * 255)},${Math.round(clamp(gg) * 255)},${Math.round(clamp(b) * 255)})`;
  if (T.tip === 'hairs') {
    // a brush: hairs across its width, each with its own ink that runs out along the stroke, each
    // leaving a thread from where it was at the last dab to where it is now
    const n = kind === 'brush' ? 18 : 24;
    const hairs = Array.from({ length: n }, (_, k) => ({ o: ((k + 0.5) / n) * 2 - 1 + (hash(k, seed) - 0.5) * 1.2 / n, r: 0.55 + hash(k + 50, seed) * 0.7, ink: 0.6 + hash(k + 99, seed) * 0.8, tone: hash(k + 150, seed) }));
    const at = (d, h) => { const off = h.o * d.w * 0.82; return [d.x - ox - Math.sin(d.dir) * off, d.y - oy + Math.cos(d.dir) * off]; };
    g.lineCap = 'round';
    for (const h of hairs) {
      // (one path per run of a hair whose look stays about the same: far fewer strokes to draw)
      let open = false, key = '';
      for (let i = Math.max(1, i0); i < i1; i++) {
        const d = list[i], e = list[i - 1];
        const runOut = Math.min(0.5, d.L / Math.max(size * 260, 1));
        const dry = clamp(d.dry * 0.75 + runOut / h.ink - 0.2 + (1 - d.p) * 0.2 * (kind === 'brush' ? 1 : 0.3));
        const k2 = col(d.p, h.tone, dry), lw = Math.max(0.8, (d.w / n) * 3.8 * h.r);
        const kk = k2 + '|' + lw.toFixed(1);
        if (kk !== key) { if (open) g.stroke(); g.strokeStyle = k2; g.lineWidth = lw; g.beginPath(); const [x, y] = at(e, h); g.moveTo(x, y); key = kk; open = true; }
        const [x, y] = at(d, h); g.lineTo(x, y);
      }
      if (open) g.stroke();
    }
    return;
  }
  if (T.tip === 'spray') {
    // spray: a soft round of fine drops; the drops add up where the line goes over itself
    for (let i = i0; i < i1; i++) {
      const d = list[i], X = d.x - ox, Y = d.y - oy, r = d.w * 1.1;
      const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
      const a = 0.05 + 0.1 * d.p;
      gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let k = 0; k < 6; k++) { const an = hash(i * 7 + k, seed) * 6.2832, rr = Math.sqrt(hash(i * 13 + k, seed + 1)) * r * 1.15, s = Math.max(0.5 * scale, r * 0.03 * (0.5 + hash(i + k * 3, seed + 2))); g.beginPath(); g.arc(X + Math.cos(an) * rr, Y + Math.sin(an) * rr, s, 0, 6.2832); g.fill(); }
    }
    return;
  }
  for (let i = i0; i < i1; i++) {
    const d = list[i], X = d.x - ox, Y = d.y - oy;
    g.fillStyle = col(d.p, kind === 'rainbow' ? (d.L / Math.max(1, size * 150)) % 1 : d.wet, T.tilt ? d.t : d.dry);
    g.beginPath();
    if (T.tip === 'round') g.arc(X, Y, d.w, 0, 6.2832);
    else if (T.tip === 'chisel' || T.tip === 'nib') {
      // a flat tip, at the angle it is held (turning the Pencil turns it)
      const a = (T.tip === 'nib' ? -0.7 : -0.6) + d.az, L = d.w * (T.tip === 'nib' ? 1 : 1.15), Wd = T.tip === 'nib' ? Math.max(0.5 * scale, size * 0.07) : d.w * 0.42;
      const cx = Math.cos(a), sy = Math.sin(a);
      g.moveTo(X + cx * L - sy * Wd, Y + sy * L + cx * Wd); g.lineTo(X + cx * L + sy * Wd, Y + sy * L - cx * Wd); g.lineTo(X - cx * L + sy * Wd, Y - sy * L - cx * Wd); g.lineTo(X - cx * L - sy * Wd, Y - sy * L + cx * Wd); g.closePath();
      // (joined to the last dab, so quick strokes stay whole)
      if (i > 0) { const e = list[i - 1], EX = e.x - ox, EY = e.y - oy, ea = (T.tip === 'nib' ? -0.7 : -0.6) + e.az, ec = Math.cos(ea), es = Math.sin(ea), EL = e.w * (T.tip === 'nib' ? 1 : 1.15); g.moveTo(EX + ec * EL, EY + es * EL); g.lineTo(X + cx * L, Y + sy * L); g.lineTo(X - cx * L, Y - sy * L); g.lineTo(EX - ec * EL, EY - es * EL); g.closePath(); }
    } else {
      // a rough stick (charcoal, chalk, wax): a ragged round
      const k = 9, rot = hash(i, seed) * 6.28;
      for (let j = 0; j <= k; j++) { const a = rot + (j / k) * 6.2832, r = d.w * (0.78 + hash(i * 11 + j, seed + 3) * 0.3); if (j) g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); else g.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); }
      g.closePath();
    }
    g.fill();
  }
}

// how far beyond the dabs the material reaches (glow, dust, a wash's edge)
const reachOf = (kind, size, wmax) => Math.ceil(wmax * 1.3 + 4 + size * (kind === 'water' ? 0.6 : kind === 'pencil' || kind === 'crayon' ? 0.55 : 0.3));
// the blur each material needs (0: none)
const blurOf = (kind, size) => kind === 'water' ? size * 0.22 : kind === 'pencil' || kind === 'crayon' ? Math.max(1.2, size * 0.5) : kind === 'charcoal' || kind === 'pastel' ? Math.max(1.2, size * 0.25) : kind === 'marker' || kind === 'felt' || kind === 'fountain' ? Math.max(1.2, size * 0.12) : kind === 'gel' || kind === 'rainbow' || kind === 'glitter' ? Math.max(1, size * 0.18) : 0;

// Turn a mask (img: its pixels; at ox, oy of the page) into the material, in place.
function shade(kind, T, img, W, H, ox, oy, color, size, scale) {
  const D = img.data, N = W * H;
  const A = new Float32Array(N); for (let i = 0; i < N; i++) A[i] = D[i * 4 + 3] / 255;
  const tx = T.tex ? tex(T.tex) : null, tsc = 1 / Math.max(0.25, scale);   // (the grain is fixed to the page)
  const bil = (t, fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, X0 = x0 & 255, X1 = (x0 + 1) & 255, Y0 = (y0 & 255) * 256, Y1 = ((y0 + 1) & 255) * 256;
    return (t[Y0 + X0] * (1 - ax) + t[Y0 + X1] * ax) * (1 - ay) + (t[Y1 + X0] * (1 - ax) + t[Y1 + X1] * ax) * ay; };
  const grain = (i) => tx ? bil(tx, (ox + (i % W)) * tsc, (oy + ((i / W) | 0)) * tsc) : 0.5;
  const grain2 = (i, k) => bil(tex('cold'), (ox + (i % W)) * tsc * k, (oy + ((i / W) | 0)) * tsc * k);
  const [cr, cg, cb] = hexRgb(color);
  const br = blurOf(kind, size), B = br ? blur(A, W, H, br) : null;
  for (let i = 0; i < N; i++) {
    const a = A[i]; if (a <= 0 && !(B && B[i] > 0.01)) { D[i * 4 + 3] = 0; continue; }
    const pr = D[i * 4] / 255, gch = D[i * 4 + 1] / 255, bch = D[i * 4 + 2] / 255, wet = gch, dry = bch;
    let o = a, R = cr, G = cg, Bl = cb;
    switch (kind) {
      case 'calli': o = a * 0.97; break;
      case 'fountain': {
        // ink soaks in: lighter on a quick stroke, darker where the pen slowed and pooled
        const edge = clamp((a - B[i]) * 2.2), fast = 1 - wet;
        o = a * (0.86 + 0.1 * wet + 0.04 * edge);
        const lt = 0.16 * fast; R += (255 - R) * lt; G += (255 - G) * lt; Bl += (255 - Bl) * lt;
        const dk = 0.25 * wet * wet + 0.05 * edge; R *= 1 - dk; G *= 1 - dk; Bl *= 1 - dk;
        break;
      }
      case 'ball': { const gr = grain2(i, 3); o = a * (0.86 - 0.35 * dry * (gr < 0.45 ? 1 : 0.2)); break; }
      case 'fine': { const gr = grain(i); o = a * (0.93 + 0.07 * gr); break; }   // (the ink sits a touch unevenly in the paper)
      case 'gel': case 'rainbow': case 'glitter': {
        // a raised, glossy line: lit from the top left, a soft shine along its upper side
        const up = i >= W + 1 ? B[i - W - 1] : 0, dn = i + W + 1 < N ? B[i + W + 1] : 0, sh = clamp((dn - up) * 3.2);
        if (kind === 'rainbow') { const h = gch * 6, x = 1 - Math.abs((h % 2) - 1), c = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h) % 6]; R = 40 + 200 * c[0]; G = 40 + 200 * c[1]; Bl = 40 + 200 * c[2]; }
        o = a;
        if (kind === 'glitter') {
          // tiny flakes, each catching the light its own way
          const gr = grain(i), fl = hash(((ox + (i % W)) | 0) * 7919 + ((oy + ((i / W) | 0)) | 0), 5);
          const k = (fl - 0.5) * 0.55 + (gr - 0.5) * 0.3; if (k > 0) { R += (255 - R) * k; G += (255 - G) * k; Bl += (255 - Bl) * k; } else { R *= 1 + k; G *= 1 + k; Bl *= 1 + k; }
          if (fl > 0.985) { R = G = Bl = 255; }
        }
        const s2 = sh * (kind === 'gel' ? 0.55 : 0.4); R += (255 - R) * s2; G += (255 - G) * s2; Bl += (255 - Bl) * s2;
        break;
      }
      case 'pencil': {
        // graphite only on the paper's hills: light pressure catches the tops, firm fills the hollows;
        // lying flat, the side of the lead only brushes the tops of the fibres (wide, soft, light)
        const gr = grain(i), t = dry, th = 0.75 - 0.6 * pr + 0.22 * t, u = (1 - t) * (1 - t), soft = a * u + clamp(B[i] * 1.5) * Math.min(a * 1.5, 1) * (1 - u);
        o = soft * (sstep(th - 0.2 - 0.1 * t, th + 0.3, gr) * (0.55 + 0.4 * pr) * (1 - 0.3 * t) + (0.12 + 0.1 * pr) * (1 - t));
        const sheen = 0.12 * pr; R = R * (1 - sheen) + 90 * sheen; G = G * (1 - sheen) + 95 * sheen; Bl = Bl * (1 - sheen) + 105 * sheen;
        break;
      }
      case 'charcoal': { const gr = grain(i), th = 0.8 - 0.55 * pr + 0.2 * dry; o = Math.max(a * (sstep(th - 0.25, th + 0.25, gr) * 0.72 + 0.16 * (1 - dry)), B[i] * 0.2 * gr); break; }
      case 'crayon': {
        const gr = grain(i), th = 0.42 - 0.3 * pr + 0.25 * dry, t = dry, soft = a * (1 - t) + clamp(B[i] * 1.4) * Math.min(a * 1.5, 1) * t;
        o = soft * (sstep(th - 0.06, th + 0.08, gr) * 0.82 + 0.1);
        break;
      }
      case 'pastel': {
        const gr = grain(i), th = 0.55 - 0.45 * pr + 0.15 * dry, rim = clamp((B[i] - 0.25) * 2.2 + (gr - 0.5) * 0.8);
        o = a * rim * (sstep(th - 0.2, th + 0.25, gr) * 0.72 + 0.14);
        const l = 0.14; R += (255 - R) * l; G += (255 - G) * l; Bl += (255 - Bl) * l;
        break;
      }
      case 'marker': case 'felt': {
        // the colour lies even; the rim and the slow parts hold a little more ink
        const edge = clamp((a - B[i]) * 2.6), fib = tx ? grain(i) : 0.5;
        o = a * (kind === 'marker' ? 0.72 + 0.2 * edge + 0.06 * wet : 0.8 + 0.12 * edge + 0.06 * (fib - 0.5));
        break;
      }
      case 'brush': {
        // sumi ink: the hairs leave the paper showing where the brush ran dry (G: the hair)
        const gr = grain(i);
        o = a * (dry > 0.05 ? sstep(dry - 0.08, dry + 0.08, 0.65 * gch + 0.35 * gr) : 1) * 0.96;
        const dk = 0.1 * (1 - dry); R *= 1 - dk; G *= 1 - dk; Bl *= 1 - dk;
        break;
      }
      case 'paint': {
        // gouache: each hair a little lighter or darker, dry streaks on quick strokes, and the thinner
        // hairs let a little of what is under show, so colours brushed over each other mingle
        const gr = grain(i), tone = gch;
        o = a * (dry > 0.05 ? sstep(dry - 0.08, dry + 0.08, 0.65 * tone + 0.35 * gr) : 1) * (0.78 + 0.2 * tone);
        const t = (tone - 0.5) * 0.26; if (t > 0) { R += (255 - R) * t; G += (255 - G) * t; Bl += (255 - Bl) * t; } else { R *= 1 + t; G *= 1 + t; Bl *= 1 + t; }
        break;
      }
      case 'water': {
        // a clear wash, ragged at its edge, darker where it dried, the paper's grain settling in it
        const gr = grain(i), bb = B[i];
        const shape = sstep(0.32, 0.58, bb + (gr - 0.5) * 0.28);
        const rim = clamp(1 - Math.abs(bb + (gr - 0.5) * 0.28 - 0.45) / 0.12) * 0.9;
        o = shape * (0.26 + 0.12 * pr) * (0.8 + 0.45 * gr) + rim * 0.28;
        break;
      }
      case 'air': { const gr = grain(i); o = a * (0.85 + 0.3 * (gr - 0.5)); break; }
    }
    D[i * 4] = R; D[i * 4 + 1] = G; D[i * 4 + 2] = Bl; D[i * 4 + 3] = clamp(o) * 255;
  }
}

let scratch = null;
const scratchOf = (w, h) => {
  if (!scratch) scratch = document.createElement('canvas');
  if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(w, scratch.width); scratch.height = Math.max(h, scratch.height); }
  return scratch;
};
const comp = (kind) => (kind === 'marker' || kind === 'felt' || kind === 'water' ? 'multiply' : 'source-over');
const seedOf = (pts) => Math.round(pts[0][0] * 7 + pts[0][1] * 13) % 9973;

// The whole stroke into a canvas of its own: { canvas, ox, oy } (null when it cannot be drawn so)
function render(kind, color, pts, size, scale, pv, flat) {
  const T = flat ? { ...TOOLS[kind], taper: [0, 0] } : TOOLS[kind], P = pv ?? T.P;   // (flat: a clean shape, no thinner ends)
  const { list } = dabs(pts, size, T, P, scale, false);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, wmax = 0;
  for (const d of list) { if (d.x < x0) x0 = d.x; if (d.y < y0) y0 = d.y; if (d.x > x1) x1 = d.x; if (d.y > y1) y1 = d.y; if (d.w > wmax) wmax = d.w; }
  const m = reachOf(kind, size, wmax);
  const ox = Math.floor(x0 - m), oy = Math.floor(y0 - m), W = Math.ceil(x1 + m) - ox, H = Math.ceil(y1 + m) - oy;
  if (!(W > 0 && H > 0) || W * H > 12e6) return null;
  const c = scratchOf(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = T.tip === 'spray' ? 'source-over' : 'lighten'; g.globalAlpha = 1;
  drawDabs(g, list, 0, list.length, kind, T, size, scale, ox, oy, seedOf(pts));
  const img = g.getImageData(0, 0, W, H);
  shade(kind, T, img, W, H, ox, oy, color, size, scale);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  out.getContext('2d').putImageData(img, 0, 0);
  if (W * H > 4e6) { c.width = c.height = 1; }   // (a very big working canvas is not kept: memory)
  return { canvas: out, ox, oy, px: W * H };
}

// ---------- kept strokes ----------
// A stroke is worked out once and kept as a picture; drawing the page again only lays the pictures
// down. The oldest go first when they would take too much memory.
const KEPT = new WeakMap(), LRU = new Map();
let keptPx = 0;
const BUDGET = () => (globalThis.__brushBudget || (Math.min(innerWidth, innerHeight) < 600 ? 6e6 : 16e6));
function keep(s, key, r) {
  const old = KEPT.get(s); if (old && LRU.has(old)) { LRU.delete(old); keptPx -= old.px; }
  const e = { key, ...r }; KEPT.set(s, e); LRU.set(e, e.px); keptPx += e.px;
  for (const [x, px] of LRU) { if (keptPx <= BUDGET() || x === e) break; LRU.delete(x); keptPx -= px; x.canvas.width = x.canvas.height = 0; x.dead = true; }
  return e;
}
export function forgetStrokes() { for (const [x] of LRU) { x.canvas.width = x.canvas.height = 0; x.dead = true; } LRU.clear(); keptPx = 0; }

// ---------- the line being drawn ----------
// Only its end is worked out again at each frame: the part already behind the Pencil is kept.
const LV = { key: null, W: 0, H: 0, mask: null, out: null, frozen: 0, prev: null, box: null };
function liveStroke(ctx, s, kind, pts, size, scale, PW, PH) {
  const T = s.sh ? { ...TOOLS[kind], taper: [0, 0] } : TOOLS[kind], P = s.pv ?? T.P;
  // (only the part of the page on screen: zoomed in, the whole page would be far too big a picture)
  const m = ctx.getTransform();
  let ox = 0, oy = 0, VW = PW, VH = PH;
  if (!m.b && !m.c && m.a === 1 && m.d === 1) { ox = Math.max(0, Math.floor(-m.e)); oy = Math.max(0, Math.floor(-m.f)); VW = Math.min(PW, Math.ceil(ctx.canvas.width - m.e)) - ox; VH = Math.min(PH, Math.ceil(ctx.canvas.height - m.f)) - oy; }
  if (VW <= 0 || VH <= 0) return true;
  if (VW * VH > 12e6) return false;
  const vk = [PW, PH, ox, oy, VW, VH].join(',');
  if (LV.key !== s.p[0] || LV.vk !== vk || !LV.mask) {
    LV.key = s.p[0]; LV.vk = vk; LV.frozen = 0; LV.prev = null; LV.box = null;
    for (const k of ['mask', 'out']) { if (!LV[k]) LV[k] = document.createElement('canvas'); const c = LV[k]; if (c.width !== VW || c.height !== VH) { c.width = VW; c.height = VH; } else c.getContext('2d').clearRect(0, 0, VW, VH); }
  }
  const { list, L } = dabs(pts, size, T, P, scale, true);
  if (!list.length) return true;
  let wmax = 0; for (const d of list) if (d.w > wmax) wmax = d.w;
  const seed = seedOf(pts);
  // dabs far enough behind the Pencil no longer change: into the kept mask, once
  const keepTo = Math.max(LV.frozen, list.findIndex((d) => d.L > L - ((T.tip === 'hairs' ? 2 : 4) * wmax + 10 * scale)));
  const frozenTo = keepTo < 0 ? LV.frozen : keepTo;
  const mg = LV.mask.getContext('2d');
  mg.globalCompositeOperation = T.tip === 'spray' ? 'source-over' : 'lighten';
  if (frozenTo > LV.frozen) drawDabs(mg, list, LV.frozen, frozenTo, kind, T, size, scale, ox, oy, seed);
  // the part to work out again: from the first dab that changed to the end, and last frame's end
  const from = Math.max(0, Math.min(LV.frozen, frozenTo) - 1);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = from; i < list.length; i++) { const d = list[i]; if (d.x < x0) x0 = d.x; if (d.y < y0) y0 = d.y; if (d.x > x1) x1 = d.x; if (d.y > y1) y1 = d.y; }
  const pad = reachOf(kind, size, wmax);
  let R = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
  if (LV.prev) R = { x0: Math.min(R.x0, LV.prev.x0), y0: Math.min(R.y0, LV.prev.y0), x1: Math.max(R.x1, LV.prev.x1), y1: Math.max(R.y1, LV.prev.y1) };
  const reach = Math.ceil(blurOf(kind, size) * 2) + 2;
  const rx0 = Math.max(ox, Math.floor(R.x0 - reach)), ry0 = Math.max(oy, Math.floor(R.y0 - reach)), rx1 = Math.min(ox + VW, Math.ceil(R.x1 + reach)), ry1 = Math.min(oy + VH, Math.ceil(R.y1 + reach));
  const W = rx1 - rx0, H = ry1 - ry0;
  LV.frozen = frozenTo;
  if (W <= 0 || H <= 0) return true;
  const c = scratchOf(W, H), g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(LV.mask, rx0 - ox, ry0 - oy, W, H, 0, 0, W, H);
  g.globalCompositeOperation = T.tip === 'spray' ? 'source-over' : 'lighten';
  drawDabs(g, list, frozenTo, list.length, kind, T, size, scale, rx0, ry0, seed);
  const img = g.getImageData(0, 0, W, H);
  shade(kind, T, img, W, H, rx0, ry0, s.c, size, scale);
  // only the part that changed goes into the picture of the line (its edge worked out with what is round it)
  const dx = Math.max(0, Math.floor(R.x0) - rx0), dy = Math.max(0, Math.floor(R.y0) - ry0);
  const dw = Math.min(W - dx, Math.ceil(R.x1) - rx0 - dx), dh = Math.min(H - dy, Math.ceil(R.y1) - ry0 - dy);
  if (dw > 0 && dh > 0) LV.out.getContext('2d').putImageData(img, rx0 - ox, ry0 - oy, dx, dy, dw, dh);
  LV.prev = { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
  const b = LV.box = LV.box ? { x0: Math.min(LV.box.x0, rx0 + dx), y0: Math.min(LV.box.y0, ry0 + dy), x1: Math.max(LV.box.x1, rx0 + dx + dw), y1: Math.max(LV.box.y1, ry0 + dy + dh) } : { x0: rx0 + dx, y0: ry0 + dy, x1: rx0 + dx + dw, y1: ry0 + dy + dh };
  ctx.save(); ctx.globalAlpha = s.a ?? 1; ctx.globalCompositeOperation = comp(kind);
  if (b.x1 > b.x0 && b.y1 > b.y0) ctx.drawImage(LV.out, b.x0 - ox, b.y0 - oy, b.x1 - b.x0, b.y1 - b.y0, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  ctx.restore();
  return true;
}

// ---------- a whole page ----------
// Drawing a page full of lines must never hold the page up: when a page's lines are not worked out
// yet (a page just opened, or zoomed to a new sharpness), as many as fit in a few milliseconds are
// done at once; the rest are drawn the first way for a moment and worked out in the background,
// a little at a time, then the page is drawn again with them.
let spent = 0, burst = 0, onKept = null, queueT = 0;
const QUEUE = new Map(), TRIED = new WeakMap();
export function setKeptHandler(fn) { onKept = fn; }
function later(s, key, args) {
  if (QUEUE.has(s)) return;
  const t = TRIED.get(s); if (t && t.key === key && performance.now() - t.at < 8000) return;   // (never round and round)
  QUEUE.set(s, { key, args });
  if (!queueT) queueT = setTimeout(work, 30);
}
function work() {
  queueT = 0;
  const t0 = performance.now();
  for (const [s, q] of QUEUE) {
    QUEUE.delete(s);
    const e = KEPT.get(s);
    if (e && !e.dead && e.key === q.key) continue;
    TRIED.set(s, { key: q.key, at: performance.now() });
    const r = render(...q.args); if (r) keep(s, q.key, r);
    if (performance.now() - t0 > 10) break;
  }
  if (QUEUE.size) queueT = setTimeout(work, 16);
  else if (onKept) onKept();
}

// Paint one stroke s (its points already in canvas pixels: pts; its width: size; W, H: the page in
// canvas pixels). live: the line is being drawn; defer: part of a whole page being drawn (may be
// worked out later). False when this way does not draw it now (then the first way does).
export function paintStroke(ctx, s, pts, size, W, H, live, defer) {
  const kind = s.pk || 'fountain';
  if (!TOOLS[kind] || !pts.length) return false;
  const scale = W / 1200;
  if (live) { try { return liveStroke(ctx, s, kind, pts, size, scale, Math.round(W), Math.round(H)); } catch { return false; } }
  const key = Math.round(W) + 'x' + Math.round(H);
  let e = KEPT.get(s);
  if (!e || e.dead || e.key !== key) {
    const now = performance.now(); if (now - burst > 40) { burst = now; spent = 0; }
    const args = [kind, s.c, pts, size, scale, s.pv, !!s.sh];
    if (defer && spent > 10) { later(s, key, args); return false; }
    const r = render(...args);
    spent += performance.now() - now;
    if (!r) return false;
    e = keep(s, key, r);
  } else { LRU.delete(e); LRU.set(e, e.px); }
  ctx.save(); ctx.globalAlpha = s.a ?? 1; ctx.globalCompositeOperation = comp(kind);
  ctx.drawImage(e.canvas, e.ox, e.oy);
  ctx.restore();
  return true;
}

// ---------- the finger ----------
// It drags what is on the page along the stroke, softly, as a fingertip drags charcoal or pastel.
// It reads the canvas it is drawn on (ctx: no turn, only a shift or a scale). from: carry on from
// an earlier call (the line while it is being drawn); returns where it stopped.
export function smudgeStroke(ctx, pts, size, strength = 0.5, from = null) {
  if (pts.length < 2) return from;
  const m = ctx.getTransform(); if (m.b || m.c) return from;
  const k = m.a, r = Math.max(2, (size / 2) * k), D = Math.ceil(r * 2) + 2;
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = D; const t = tmp.getContext('2d');
  const mask = t.createRadialGradient(D / 2, D / 2, 0, D / 2, D / 2, r);
  mask.addColorStop(0, 'rgba(0,0,0,1)'); mask.addColorStop(0.6, 'rgba(0,0,0,0.7)'); mask.addColorStop(1, 'rgba(0,0,0,0)');
  const round = document.createElement('canvas'); round.width = round.height = D; { const q = round.getContext('2d'); q.fillStyle = mask; q.fillRect(0, 0, D, D); }
  const step = Math.max(1, r * 0.18), dev = (q) => [q[0] * m.a + m.e, q[1] * m.d + m.f];
  let st = from || { i: 1, carry: step, at: dev(pts[0]) };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = st.i; i < pts.length; i++) {
    const a = dev(pts[i - 1]), b = dev(pts[i]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let d = st.carry;
    for (; d <= L; d += step) {
      const x = a[0] + (b[0] - a[0]) * (d / L), y = a[1] + (b[1] - a[1]) * (d / L), pr = pts[i - 1][2] ?? 0.5;
      t.globalCompositeOperation = 'copy'; t.drawImage(ctx.canvas, st.at[0] - D / 2, st.at[1] - D / 2, D, D, 0, 0, D, D);
      t.globalCompositeOperation = 'destination-in'; t.fillStyle = mask; t.fillRect(0, 0, D, D);
      // (the page there becomes a mix of what was there and what the finger brought: never darker,
      // never more than was there — out with part of the old, in with as much of the new)
      const k = clamp(strength * (0.6 + 0.6 * pr));
      ctx.globalAlpha = k; ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(round, x - D / 2, y - D / 2);
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(tmp, x - D / 2, y - D / 2);
      ctx.globalCompositeOperation = 'source-over';
      st.at = [x, y];
    }
    st.carry = d - L; st.i = i + 1;
  }
  ctx.restore();
  return st;
}
