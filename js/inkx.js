// The notebook's drawing materials: pens of different kinds (fountain pen, ballpoint, pencil,
// marker, brush, calligraphy nib, watercolour), photos you place, crop and adjust, and text boxes
// for titles and notes. Everything is in page fractions, like the other markings.
import { drawTable, drawChart, HIDE_BLK } from './edblocks.js';
import { db } from './db.js';
import { drawElement, ELEMENT_BY_KEY } from './elements.js';
import { drawMusic } from './engrave.js';

export const PEN_KINDS = [
  { k: 'fountain', label: 'Fountain pen', g: 'Pens' },
  { k: 'ball', label: 'Ballpoint', g: 'Pens' },
  { k: 'fine', label: 'Fineliner', g: 'Pens' },
  { k: 'gel', label: 'Gel pen', g: 'Pens' },
  { k: 'calli', label: 'Calligraphy', g: 'Pens' },
  { k: 'pencil', label: 'Pencil', g: 'Pencils & chalk' },
  { k: 'charcoal', label: 'Charcoal', g: 'Pencils & chalk' },
  { k: 'crayon', label: 'Crayon', g: 'Pencils & chalk' },
  { k: 'pastel', label: 'Soft pastel', g: 'Pencils & chalk' },
  { k: 'marker', label: 'Marker', g: 'Markers' },
  { k: 'felt', label: 'Felt tip', g: 'Markers' },
  { k: 'neon', label: 'Neon', g: 'Markers' },
  { k: 'brush', label: 'Ink brush', g: 'Paint' },
  { k: 'paint', label: 'Gouache', g: 'Paint' },
  { k: 'water', label: 'Watercolour', g: 'Paint' },
  { k: 'air', label: 'Airbrush', g: 'Paint' },
  { k: 'rainbow', label: 'Rainbow', g: 'Effects' },
  { k: 'glitter', label: 'Glitter', g: 'Effects' },
];
// how much wider than the plain pen each kind draws, at the same thickness setting
export const PEN_WIDTH = { fountain: 1, ball: 0.75, fine: 0.7, gel: 1.05, pencil: 1.35, charcoal: 2.6, crayon: 2.3, pastel: 3.2, marker: 3.4, felt: 1.7, brush: 3, paint: 3.4, calli: 2.6, water: 4.2, air: 6, neon: 1.6, rainbow: 2.4, glitter: 2.2 };
// how much a kind answers the Pencil's pressure (0 none … 1 a lot), unless set otherwise
export const PEN_PRESSURE = { fountain: 0.55, ball: 0.12, fine: 0, gel: 0.2, pencil: 0.28, charcoal: 0.4, crayon: 0.15, pastel: 0.3, marker: 0, felt: 0.1, brush: 0.82, paint: 0.35, calli: 0.5, water: 0.5, air: 0.6, neon: 0.05, rainbow: 0.05, glitter: 0.2 };

export const PALETTE = [
  '#16181d', '#3d4350', '#7a808c', '#b9bec7', '#ffffff',
  '#7a1520', '#d12f2f', '#ef6b5b', '#f4a3a3', '#c2185b',
  '#a8440f', '#ea7a17', '#f5a742', '#e6b800', '#f3dd6d',
  '#1f5c2e', '#2f9e55', '#7cc47f', '#0f8f8f', '#7fd1cc',
  '#1f3a8f', '#2b6fd6', '#6fa8ec', '#7b3fc4', '#b493e0',
  '#7a4b2a', '#b98a5e', '#d9c3a0', '#c9a227', '#4b5d73',
];

// colour palettes that belong together, like a designer's mood board
export const PALETTES = [
  ['Navy & sky', ['#2f4156', '#567c8d', '#c8d9e6', '#f5efeb', '#ffffff']],
  ['Sage & bloodstone', ['#5d0d18', '#9fb2ac', '#fff9eb', '#3e4a46', '#d9cbb3']],
  ['Olive', ['#2c3527', '#475540', '#6b7b5a', '#98a581', '#d4dbc4']],
  ['Burgundy & cream', ['#4a0d16', '#7d1f2c', '#b98389', '#e7dcd2', '#f6f0ea']],
  ['Sand & gold', ['#3d2e22', '#8a6a4a', '#c9a96e', '#e8d9bf', '#f8f3ea']],
  ['Blush', ['#7d3346', '#d1798e', '#f0b3bf', '#fbe1e4', '#fff6f6']],
  ['Ocean', ['#0b3c5d', '#1d6a96', '#5fb3d4', '#bfe3ef', '#f1f8fb']],
  ['Sunset', ['#3a1c4a', '#b23a48', '#f26b38', '#f7b267', '#ffe3b3']],
  ['Ink & paper', ['#111317', '#3b3f47', '#8b8f97', '#e9e6df', '#faf8f3']],
];
// metal finishes: a gradient with a shine in it
export const METALS = { gold: ['#a87b25', '#f3d98b', '#c99a3a', '#f8e6a6', '#9c7020'], rose: ['#a8645a', '#f4c7bb', '#c98273', '#fbdcd3', '#99564c'], silver: ['#7d838c', '#f1f3f6', '#a5abb3', '#ffffff', '#6f757d'], copper: ['#8a4a22', '#eaa775', '#b4642f', '#f6c39a', '#7a3f1b'] };
export function metalGradient(ctx, metal, x0, y0, x1, y1) {
  const st = METALS[metal] || METALS.gold, g = ctx.createLinearGradient(x0, y0, x1, y1);
  st.forEach((c, i) => g.addColorStop(i / (st.length - 1), c)); return g;
}

// ---------- textures: paper tooth for pencils, chalk and crayon ----------
// Made once (always the same: a page looks the same every time it is drawn), in the colour asked,
// and laid on the page at the page's own scale (s: canvas pixels per 1000th of the page), so the
// grain is the same whether the page is drawn small or zoomed in.
const grains = new Map();
const noiseOf = new Map();
function noise(kind) {
  if (noiseOf.has(kind)) return noiseOf.get(kind);
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), d = g.createImageData(N, N);
  let seed = { pencil: 7, charcoal: 11, crayon: 23, pastel: 31, water: 43 }[kind] || 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // a little smooth value noise (the paper's hills), plus fine speckle
  const G = kind === 'water' ? 8 : 32, grid = Array.from({ length: (G + 1) * (G + 1) }, () => rnd());
  const at = (x, y) => { const gx = (x / N) * G, gy = (y / N) * G, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), v = (i, j) => grid[((j % G) * (G + 1)) + (i % G)];
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hill = at(x, y), sp = rnd();
    let a;
    // (the paper's tooth: the tops of its little hills catch the colour, the hollows stay white)
    if (kind === 'charcoal') a = sp < 0.3 * hill ? 30 : 140 + (1 - hill) * 70 + sp * 45;
    else if (kind === 'crayon') a = sp * 0.55 + hill * 0.6 > 0.82 ? 10 : 200 + sp * 55;
    else if (kind === 'pastel') a = sp * 0.5 + hill * 0.65 > 0.8 ? 30 : 150 + sp * 80;
    else if (kind === 'water') a = 150 + (hill - 0.5) * 160 + (sp - 0.5) * 50;
    else a = sp < 0.18 ? 40 : sp < 0.5 ? 150 : 235;   // pencil
    d.data[(y * N + x) * 4 + 3] = Math.max(0, Math.min(255, a));
  }
  g.putImageData(d, 0, 0);
  noiseOf.set(kind, c);
  return c;
}
function grainPattern(ctx, color, kind = 'pencil', scale = 1) {
  const key = kind + color;
  let c = grains.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(noise(kind), 0, 0);
    grains.set(key, c);
    if (grains.size > 80) grains.delete(grains.keys().next().value);
  }
  const p = ctx.createPattern(c, 'repeat');
  try { if (p.setTransform && scale !== 1) p.setTransform(new DOMMatrix().scale(scale)); } catch {}
  return p;
}
const seeded = (pts) => { let seed = (Math.round((pts[0][0] * 7 + pts[0][1] * 13) * 10) % 2147483646) + 1; if (seed <= 0) seed += 2147483646; return () => (seed = (seed * 16807) % 2147483647) / 2147483647; };
const darken = (c, f) => { const [r, g, b] = hexRgb(c); return `rgb(${Math.round(r * (1 - f))},${Math.round(g * (1 - f))},${Math.round(b * (1 - f))})`; };
// the line's middle, with how wide it is at each point and which way is across
function spine(pts, size, pv) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const sp = i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0;
    out.push({ x: p[0], y: p[1], nx: -dy, ny: dx, w: (size / 2) * (1 - pv + pv * 2 * (p[2] ?? 0.5)), sp });
  }
  return out;
}
// Hairs of a brush: thin lines along the stroke, across its width; quick parts of the stroke run
// dry (the hairs part and the paper shows between them)
function bristles(ctx, sp, color, alpha, n, rnd, opts = {}) {
  const hairs = Array.from({ length: n }, (_, k) => ({ o: ((k + 0.5) / n) * 2 - 1 + (rnd() - 0.5) * (1.4 / n), a: 0.55 + rnd() * 0.45, w: 0.7 + rnd() * 0.8, gap: rnd() }));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const h of hairs) {
    const col = opts.vary ? (h.gap < 0.33 ? lighten(color, opts.vary) : h.gap > 0.7 ? darken(color, opts.vary * 0.6) : color) : color;
    ctx.strokeStyle = col;
    let open = false; ctx.beginPath();
    for (let i = 0; i < sp.length; i++) {
      const q = sp[i], dry = opts.dry ? Math.min(1, Math.max(0, (q.sp / Math.max(1, q.w * 2) - 0.55) * 1.6)) : 0;
      // (dry: this hair lifts off here)
      if (dry > 0 && h.gap < dry * 0.75) { if (open) { ctx.stroke(); ctx.beginPath(); open = false; } continue; }
      const x = q.x + q.nx * q.w * h.o * 0.92, y = q.y + q.ny * q.w * h.o * 0.92;
      if (!open) { ctx.moveTo(x, y); open = true; } else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = alpha * h.a * (opts.alpha || 1);
    ctx.lineWidth = Math.max(0.6, (sp.reduce((m, q) => m + q.w, 0) / Math.max(1, sp.length)) * 2 / n * h.w * (opts.thick || 1.5));
    if (open) ctx.stroke();
  }
}

// stroke options for perfect-freehand by kind
export function strokeOptions(kind, size, hasPressure, live, pv) {
  // little streamline: the line stays right under the Pencil's tip (it smooths without lagging)
  const base = { size, smoothing: 0.55, streamline: 0.25, easing: (t) => t, start: { cap: true, taper: 0 }, end: { cap: true, taper: 0 }, last: !live };
  let o;
  switch (kind) {
    case 'ball': o = { ...base, thinning: 0.12, simulatePressure: false, streamline: 0.3 }; break;
    case 'fine': o = { ...base, thinning: 0, simulatePressure: false, smoothing: 0.5, streamline: 0.32 }; break;
    case 'gel': o = { ...base, thinning: hasPressure ? 0.2 : 0.08, simulatePressure: false, smoothing: 0.6, streamline: 0.3 }; break;
    case 'pencil': o = { ...base, thinning: hasPressure ? 0.28 : 0.1, simulatePressure: !hasPressure }; break;
    case 'charcoal': o = { ...base, thinning: hasPressure ? 0.4 : 0.2, simulatePressure: !hasPressure, smoothing: 0.65, start: { cap: true, taper: size * 0.6 }, end: { cap: true, taper: size * 0.8 } }; break;
    case 'crayon': o = { ...base, thinning: 0.15, simulatePressure: false, smoothing: 0.6, streamline: 0.35 }; break;
    case 'pastel': o = { ...base, thinning: hasPressure ? 0.3 : 0.15, simulatePressure: !hasPressure, smoothing: 0.7, streamline: 0.4 }; break;
    case 'neon': case 'rainbow': o = { ...base, thinning: 0.05, simulatePressure: false, smoothing: 0.6, streamline: 0.5 }; break;
    case 'glitter': o = { ...base, thinning: 0.2, simulatePressure: false }; break;
    case 'marker': o = { ...base, thinning: 0, simulatePressure: false, smoothing: 0.5, streamline: 0.5 }; break;
    case 'felt': o = { ...base, thinning: 0.1, simulatePressure: false, smoothing: 0.55, streamline: 0.4 }; break;
    case 'brush': o = { ...base, thinning: 0.82, simulatePressure: !hasPressure, smoothing: 0.7, streamline: 0.45, start: { taper: size * 3, cap: true }, end: { taper: size * 4, cap: true } }; break;
    case 'paint': o = { ...base, thinning: hasPressure ? 0.35 : 0.2, simulatePressure: !hasPressure, smoothing: 0.75, streamline: 0.5, start: { taper: size * 0.8, cap: true }, end: { taper: size * 1.8, cap: true } }; break;
    case 'water': o = { ...base, thinning: 0.5, simulatePressure: !hasPressure, smoothing: 0.8, streamline: 0.55, start: { cap: true, taper: size * 0.3 }, end: { cap: true, taper: size * 0.9 } }; break;
    case 'air': o = { ...base, thinning: 0, simulatePressure: false, smoothing: 0.8, streamline: 0.5 }; break;
    default: o = { ...base, thinning: hasPressure ? 0.55 : 0.3, simulatePressure: !hasPressure };
  }
  // the pressure chosen for the pen (0 … 1): how much the line answers it (with the Pencil; with a
  // finger the speed stands in for it)
  if (pv !== undefined && pv !== null) { o.thinning = Math.max(0, Math.min(0.9, pv * 0.95)); if (pv === 0) o.simulatePressure = false; }
  return o;
}
// paint a pen outline the way its kind looks
const hexRgb = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
const lighten = (c, f) => { const [r, g, b] = hexRgb(c); return `rgb(${Math.round(r + (255 - r) * f)},${Math.round(g + (255 - g) * f)},${Math.round(b + (255 - b) * f)})`; };
export function paintKind(ctx, kind, color, alpha, pathFn, size, pts, scale = 1, pv) {
  const P = pv ?? PEN_PRESSURE[kind] ?? 0.4;
  if (kind === 'fine') { ctx.globalAlpha = alpha; ctx.fillStyle = color; pathFn(); ctx.fill(); return; }
  if (kind === 'gel' && pts && pts.length) {
    // a glossy line: the colour, with a thin light shine along it
    ctx.globalAlpha = alpha; ctx.fillStyle = color; pathFn(); ctx.fill();
    if (size >= 2.5 && pts.length > 1) {
      ctx.save(); ctx.clip();
      ctx.globalAlpha = alpha * 0.4; ctx.strokeStyle = lighten(color, 0.55); ctx.lineWidth = Math.max(0.6, size * 0.16); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const o = size * 0.2; ctx.beginPath(); ctx.moveTo(pts[0][0] - o * 0.5, pts[0][1] - o); for (const p of pts) ctx.lineTo(p[0] - o * 0.5, p[1] - o); ctx.stroke();
      ctx.restore();
    }
    return;
  }
  if ((kind === 'charcoal' || kind === 'crayon' || kind === 'pastel') && pts && pts.length) {
    // dry media: the colour only where the paper's tooth catches it
    const col = kind === 'pastel' ? lighten(color, 0.12) : color;
    if (kind === 'charcoal') {
      // a little dust round it
      ctx.save(); ctx.globalAlpha = alpha * 0.12; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = Math.max(1, size * 0.35); pathFn(); ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = alpha * (kind === 'crayon' ? 0.95 : kind === 'pastel' ? 0.85 : 0.9);
    ctx.fillStyle = grainPattern(ctx, col, kind, scale); pathFn(); ctx.fill();
    ctx.globalAlpha = alpha * (kind === 'crayon' ? 0.3 : kind === 'pastel' ? 0.2 : 0.35); ctx.fillStyle = col; ctx.fill();
    return;
  }
  if (kind === 'felt' && pts && pts.length) {
    // a water-based felt tip: a little darker where the line crosses itself and at its ends
    ctx.globalAlpha = alpha * 0.86; ctx.fillStyle = color; pathFn(); ctx.fill();
    ctx.globalAlpha = alpha * 0.25; const a = pts[0], b = pts[pts.length - 1], r = size * 0.45;
    ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, Math.PI * 2); ctx.arc(b[0], b[1], r, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (kind === 'brush' && pts && pts.length > 2) {
    // an ink brush: a body of ink with its hairs showing at the edges, running dry when quick
    const rnd = seeded(pts), sp = spine(pts, size, P);
    ctx.globalAlpha = alpha * 0.8; ctx.fillStyle = color; pathFn(); ctx.fill();
    ctx.save(); ctx.clip(); bristles(ctx, sp, darken(color, 0.25), alpha, Math.max(6, Math.min(16, Math.round(size / 2))), rnd, { dry: true, thick: 0.9, alpha: 0.7 }); ctx.restore();
    return;
  }
  if (kind === 'paint' && pts && pts.length > 2) {
    // gouache: opaque, with the brush's streaks lighter and darker in it
    const rnd = seeded(pts), sp = spine(pts, size, P);
    ctx.globalAlpha = alpha * 0.96; ctx.fillStyle = color; pathFn(); ctx.fill();
    ctx.save(); ctx.clip(); bristles(ctx, sp, color, alpha, Math.max(10, Math.min(26, Math.round(size / 1.2))), rnd, { vary: 0.18, alpha: 0.35, thick: 0.8 }); ctx.restore();
    return;
  }
  if (kind === 'air' && pts && pts.length) {
    // spray: soft round puffs along the line, and fine drops round them
    const rnd = seeded(pts), R = size / 2;
    let carry = 0;
    const puff = (x, y, pr) => {
      const r = R * (0.65 + 0.7 * pr), g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const [cr, cg, cb] = hexRgb(color); g.addColorStop(0, `rgba(${cr},${cg},${cb},0.16)`); g.addColorStop(0.55, `rgba(${cr},${cg},${cb},0.07)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.globalAlpha = alpha * (0.5 + pr); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      for (let k = 0; k < 5; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 1.05, s = Math.max(0.5, R * 0.035 * (0.5 + rnd())); ctx.globalAlpha = alpha * (0.15 + rnd() * 0.35); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, Math.PI * 2); ctx.fill(); }
    };
    const step = Math.max(1, R * 0.32);
    puff(pts[0][0], pts[0][1], pts[0][2] ?? 0.5);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t = step - carry;
      while (t <= L) { const f = t / L; puff(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (a[2] ?? 0.5) + ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * f); t += step; }
      carry = L - (t - step);
    }
    return;
  }
  if (kind === 'neon') {
    // a glowing tube: the colour shines around a bright core
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = Math.max(4, size * 2.2);
    pathFn(); ctx.fill(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * 0.75; ctx.fillStyle = lighten(color, 0.7); ctx.fill();
    return;
  }
  if (kind === 'rainbow' && pts && pts.length) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const gr = ctx.createLinearGradient(x0, y0, Math.max(x1, x0 + 1), Math.max(y1, y0 + 1));
    ['#ff4d4d', '#ff9f1c', '#ffd60a', '#3ddc84', '#2ec4ff', '#5b6cff', '#c86bfa'].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
    ctx.globalAlpha = alpha; ctx.fillStyle = gr; pathFn(); ctx.fill();
    return;
  }
  if (kind === 'glitter' && pts && pts.length) {
    ctx.globalAlpha = alpha * 0.9; ctx.fillStyle = color; pathFn(); ctx.fill();
    // sparkles that stay where they are (the same every time the page is drawn)
    let seed = Math.round(pts[0][0] * 7 + pts[0][1] * 13) || 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const light = lighten(color, 0.75);
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      for (let k = 0; k < 2; k++) {
        const a = rnd() * Math.PI * 2, r = rnd() * size * 0.45, d = Math.max(0.6, size * (0.06 + rnd() * 0.1));
        ctx.globalAlpha = alpha * (0.5 + rnd() * 0.5); ctx.fillStyle = rnd() < 0.4 ? '#ffffff' : light;
        ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, d, 0, Math.PI * 2); ctx.fill();
      }
    }
    return;
  }
  if (kind === 'pencil') {
    // graphite: the grain of the paper, a little darker where pressed
    const pr = pts && pts.length ? pts.reduce((m, p) => m + (p[2] ?? 0.5), 0) / pts.length : 0.5;
    ctx.globalAlpha = alpha * 0.95;
    ctx.fillStyle = grainPattern(ctx, color, 'pencil', scale);
    pathFn(); ctx.fill();
    ctx.globalAlpha = alpha * (0.32 + 0.36 * pr); ctx.fillStyle = color; ctx.fill();
    return;
  }
  if (kind === 'water') {
    // watercolour: a clear wash, a little grain in it, and its edges darker where the paint pooled as it
    // dried — soft, fading into the wash (a hard outline of one width made it look like a tube; the line
    // thins at its ends, as a brush lifts, instead of ending in a round blob)
    ctx.globalAlpha = alpha * 0.28; ctx.fillStyle = color; pathFn(); ctx.fill();
    ctx.globalAlpha = alpha * 0.16; ctx.fillStyle = grainPattern(ctx, darken(color, 0.1), 'water', scale); ctx.fill();
    if (globalThis.__waterSoft ?? 1) {
      // (the pooled edge: a shadow cast inwards from all round the wash — no line drawn, so where the
      // stroke crosses itself the paint only gets a little deeper, as two layers of wash do)
      ctx.save(); pathFn(); ctx.clip();
      pathFn(); ctx.rect(-1e5, -1e5, 2e5, 2e5);
      ctx.globalAlpha = alpha * 0.2; ctx.fillStyle = color;
      ctx.shadowColor = darken(color, 0.45); ctx.shadowBlur = Math.max(2, size * 0.5); ctx.fill('evenodd');
      ctx.restore();
    } else { ctx.save(); ctx.clip(); ctx.globalAlpha = alpha * 0.16; ctx.strokeStyle = darken(color, 0.15); ctx.lineWidth = Math.max(1, size * 0.1); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
    return;
  }
  if (kind === 'marker') { ctx.globalAlpha = alpha * 0.92; ctx.fillStyle = color; pathFn(); ctx.fill(); return; }
  ctx.globalAlpha = alpha; ctx.fillStyle = color; pathFn(); ctx.fill();
}
// A broad nib held at 40°: thick going one way, thin the other.
export function drawNib(ctx, pts, size, color, alpha) {
  if (!pts.length) return;
  const a = -0.7, nx = Math.cos(a), ny = Math.sin(a);
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath();
  const half = (p) => (size / 2) * (0.45 + (p[2] ?? 0.5) * 1.1);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], hp = half(p), hq = half(q);
    const quad = [[p[0] + nx * hp, p[1] + ny * hp], [q[0] + nx * hq, q[1] + ny * hq], [q[0] - nx * hq, q[1] - ny * hq], [p[0] - nx * hp, p[1] - ny * hp]];
    // the same winding for every piece, so the pieces join into one shape
    let area = 0; for (let k = 0; k < 4; k++) { const u = quad[k], v = quad[(k + 1) % 4]; area += u[0] * v[1] - v[0] * u[1]; }
    if (area < 0) quad.reverse();
    ctx.moveTo(quad[0][0], quad[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(quad[k][0], quad[k][1]); ctx.closePath();
  }
  if (pts.length === 1) { const p = pts[0], h = half(p); ctx.moveTo(p[0] + nx * h, p[1] + ny * h); ctx.lineTo(p[0] - nx * h, p[1] - ny * h); ctx.lineTo(p[0] - nx * h + 1, p[1] - ny * h + 1); ctx.closePath(); }
  ctx.fill('nonzero');
}

// ---------- shapes: hold the pen at the end and a drawn shape becomes a clean one ----------
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  let md = -1, mi = 0;
  const L = Math.hypot(bx - ax, by - ay) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((by - ay) * pts[i][0] - (bx - ax) * pts[i][1] + bx * ay - by * ax) / L;
    if (d > md) { md = d; mi = i; }
  }
  if (md < eps) return [pts[0], pts[pts.length - 1]];
  return [...rdp(pts.slice(0, mi + 1), eps).slice(0, -1), ...rdp(pts.slice(mi), eps)];
}
// pts in screen pixels (x, y); returns { kind, pts } in the same units, or null
export function recogniseShape(pts) {
  if (pts.length < 8) return null;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const a = pts[0], b = pts[pts.length - 1];
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h);
  if (diag < 30) return null;
  // open stroke: arrow (a line with a hook at the end) is left alone; only closed shapes here
  if (gap > Math.max(0.22 * len / 4, diag * 0.28)) return null;
  // a smooth loop is an ellipse; a loop with corners is a polygon (simplified in two halves,
  // split at the point farthest from the start, since the loop ends where it began)
  let far = 0, fd = -1;
  pts.forEach((p, i) => { const d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > fd) { fd = d; far = i; } });
  const eps = diag * 0.075;
  const poly = [...rdp(pts.slice(0, far + 1), eps).slice(0, -1), ...rdp([...pts.slice(far), pts[0]], eps)];
  let corners = poly.length - 1;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // how well an ellipse in the box fits
  let err = 0; for (const p of pts) { const r = Math.hypot((p[0] - cx) / (w / 2 || 1), (p[1] - cy) / (h / 2 || 1)); err += Math.abs(r - 1); }
  err /= pts.length;
  if (err < 0.12 || corners > 6) {
    const n = 64, out = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; out.push([cx + Math.cos(t) * w / 2, cy + Math.sin(t) * h / 2]); }
    return { kind: 'ellipse', pts: out, v: [[cx, cy], [cx + w / 2, cy], [cx, cy + h / 2]] };
  }
  if (corners === 4 || corners === 5) {
    // nearly level sides: an upright rectangle
    const c = poly.slice(0, 4);
    const level = c.every((p, i) => { const q = c[(i + 1) % 4]; const ang = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) * 180 / Math.PI; return Math.min(ang % 90, 90 - (ang % 90)) < 14; });
    const quad = level ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : c;
    return { kind: 'rect', pts: densify([...quad, quad[0]]), v: quad };
  }
  if (corners === 3) { const t = poly.slice(0, 3); return { kind: 'triangle', pts: densify([...t, t[0]]), v: t }; }
  return null;
}
function densify(poly) {
  const out = [];
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i];
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12));
    for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  out.push(poly[poly.length - 1]);
  return out;
}

// ---------- photos ----------
// The picture itself is kept once in the store ('img:<id>'); the page keeps where it is, its
// crop, rotation, look and frame.
const pics = new Map();       // id -> { img, ready, failed }
const looks = new Map();      // id|crop|look -> canvas
let onReady = null;
export function setAssetReady(fn) { onReady = fn; }
// (a picture that has just arrived — from someone playing together: looked for again)
export function forgetPicture(id) { const p = pics.get(id); if (p && !p.ready) pics.delete(id); }
export async function putPicture(blob) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // keep at most 2400 px on the long side, as a good JPEG (PNG when it has transparency)
  const bmp = await loadBitmap(blob);
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const png = /png|gif|webp/.test(blob.type) && hasAlpha(c);
  const out = await new Promise((res) => c.toBlob(res, png ? 'image/png' : 'image/jpeg', 0.9));
  await db.put('kv', { k: 'img:' + id, v: out });
  const im = new Image(); const url = URL.createObjectURL(out);
  await new Promise((r) => { im.onload = r; im.onerror = r; im.src = url; });
  pics.set(id, { img: im, ready: true });
  return { id, w: c.width, h: c.height };
}
function hasAlpha(c) {
  const d = c.getContext('2d').getImageData(0, 0, Math.min(c.width, 200), Math.min(c.height, 200)).data;
  for (let i = 3; i < d.length; i += 16) if (d[i] < 250) return true;
  return false;
}
function loadBitmap(blob) {
  // (the address of the original photo is let go of once it is drawn: it held the whole photo)
  return new Promise((res, rej) => { const im = new Image(); const u = URL.createObjectURL(blob); im.onload = () => { setTimeout(() => URL.revokeObjectURL(u), 0); res(im); }; im.onerror = (e) => { URL.revokeObjectURL(u); rej(e); }; im.src = u; });
}
function picture(id) {
  if (!id) return { ready: false, failed: true };
  let p = pics.get(id);
  if (!p) {
    p = { img: new Image(), ready: false };
    pics.set(id, p);
    db.get('kv', 'img:' + id).then((r) => {
      if (!r || !r.v) { p.failed = true; return; }
      p.img.onload = () => { p.ready = true; onReady && onReady(); };
      p.img.src = URL.createObjectURL(r.v);
    }).catch(() => { p.failed = true; });
  }
  return p;
}
// A cut-out of the subject (s.cut, optional, on a photo): a mask at the photo's own size, kept in the
// store as a see-through PNG ('img:<id>', like a photo), black where the subject is. Made on the iPad
// by the system's subject lifting; it fills what pops out of the frame, or stands in front of a word.
export async function putMask(blob) {
  const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await db.put('kv', { k: 'img:' + id, v: blob });
  const im = new Image(); const url = URL.createObjectURL(blob);
  await new Promise((r) => { im.onload = r; im.onerror = r; im.src = url; });
  pics.set(id, { img: im, ready: true });
  return id;
}
// the photo as it is kept (for the subject to be found in it)
export async function pictureBlob(id) { const r = await db.get('kv', 'img:' + id).catch(() => null); return r && r.v ? r.v : null; }
export async function preloadAssets(items) {
  const ids = items.filter((s) => s.t === 'img').flatMap((s) => (s.cut ? [s.id, s.cut] : [s.id]));
  await Promise.all(ids.map((id) => new Promise((res) => {
    const p = picture(id);
    if (p.ready || p.failed) return res();
    const t0 = Date.now();
    const iv = setInterval(() => { if (p.ready || p.failed || Date.now() - t0 > 5000) { clearInterval(iv); res(); } }, 40);
  })));
}
export const LOOK_DEFAULT = { b: 0, c: 0, s: 0, w: 0, bw: 0 };
// the photo cropped and with its look, at most 1800 px; kept while in use
function lookCanvas(s, p) {
  const f = s.f && typeof s.f === 'object' ? s.f : LOOK_DEFAULT, cr = s.cr || [0, 0, 1, 1];
  const key = `${s.id}|${cr.join(',')}|${f.b},${f.c},${f.s},${f.w},${f.bw},${f.bl || 0}`;
  let c = looks.get(key);
  if (c) { looks.delete(key); looks.set(key, c); return c; }   // (the most recently used stay)
  const iw = p.img.naturalWidth, ih = p.img.naturalHeight;
  const sx = cr[0] * iw, sy = cr[1] * ih, sw = Math.max(1, (cr[2] - cr[0]) * iw), sh = Math.max(1, (cr[3] - cr[1]) * ih);
  const k = Math.min(1, 1800 / Math.max(sw, sh));
  c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(p.img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  if (f.b || f.c || f.s || f.w || f.bw) {
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    const bright = 1 + f.b * 0.8, con = 1 + f.c, sat = f.bw ? 0 : 1 + f.s, warm = f.w * 22;
    for (let i = 0; i < a.length; i += 4) {
      let r = a[i] * bright, gg = a[i + 1] * bright, b = a[i + 2] * bright;
      r = (r - 128) * con + 128; gg = (gg - 128) * con + 128; b = (b - 128) * con + 128;
      const l = 0.299 * r + 0.587 * gg + 0.114 * b;
      r = l + (r - l) * sat + warm; gg = l + (gg - l) * sat + warm * 0.25; b = l + (b - l) * sat - warm;
      a[i] = r; a[i + 1] = gg; a[i + 2] = b;
    }
    g.putImageData(d, 0, 0);
  }
  // a soft, out-of-focus copy (f.bl: how soft, a part of the photo's width), as behind a sharp strip
  if (f.bl > 0) blurInto(c, f.bl);
  // (fewer kept, and the one let go of is emptied: iOS keeps a canvas's memory until it is shrunk)
  while (looks.size >= 12) { const k0 = looks.keys().next().value, c0 = looks.get(k0); looks.delete(k0); if (c0) { c0.width = 0; c0.height = 0; } }
  looks.set(key, c);
  return c;
}
// blur a canvas in place, by r (a part of its width): the browser's own blur where it has one, else made
// small step by step and grown back (smooth, with no hard blocks); the edges stay filled
function blurInto(c, bl) {
  // (made small step by step and grown back step by step: smooth, and the same in every browser —
  // WebKit takes a canvas filter without drawing it, so the browser's own blur is not relied on)
  const W = c.width, H = c.height, r = Math.max(1, bl * W), goal = Math.max(6, Math.round(W / (r * 1.8)));
  const steps = []; let src = c, w = W, h = H;
  while (w / 2 >= goal) { const n = document.createElement('canvas'); n.width = Math.max(2, Math.round(w / 2)); n.height = Math.max(2, Math.round(h / 2)); const ng = n.getContext('2d'); ng.imageSmoothingQuality = 'high'; ng.drawImage(src, 0, 0, n.width, n.height); steps.push(n); src = n; w = n.width; h = n.height; }
  // (a last soft pass: the smallest picture spread a little over itself, so no blocks show)
  if (steps.length) { const s = steps[steps.length - 1], g0 = s.getContext('2d'), k = document.createElement('canvas'); k.width = s.width; k.height = s.height; const kg = k.getContext('2d'); kg.drawImage(s, 0, 0); g0.globalAlpha = 0.5; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g0.drawImage(k, dx, dy); g0.globalAlpha = 1; k.width = k.height = 0; }
  for (let i = steps.length - 2; i >= 0; i--) { const t = steps[i], tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.clearRect(0, 0, t.width, t.height); tg.drawImage(src, 0, 0, t.width, t.height); src = t; }
  const cg = c.getContext('2d'); cg.imageSmoothingQuality = 'high'; cg.clearRect(0, 0, W, H); cg.drawImage(src, 0, 0, W, H);
  for (const n of steps) { n.width = n.height = 0; }
}
// (tests: a picture known by an id without being stored, for drawing layouts with a photo in them)
export function testPicture(id, img) { pics.set(id, { img, ready: true }); }
export function picSize(id) { const p = pics.get(id); return p && p.ready ? [p.img.naturalWidth, p.img.naturalHeight] : null; }

// An empty photo place (from a layout, waiting for its photo): a quiet, even tone, as a studio backdrop
// (the place's own colour, s.f, which follows the layout's colours, a little lighter in the middle),
// with a thin picture sign and the words "Add photo" in small spaced capitals.
// s.pv: a small preview (the layouts gallery), drawn without the sign.
// (the path of the place is the current path; the caller saved the context)
function drawPhotoPlace(ctx, s, w, h, m) {
  const base = /^#[0-9a-f]{6}$/i.test(s.f || '') ? s.f : '#c9c4bc';
  ctx.clip();
  const L = lum(base), dark = L < 0.42;
  ctx.fillStyle = base; ctx.fillRect(-w / 2, -h / 2, w, h);
  // the backdrop: lighter behind where a person would stand, a little deeper at the edges
  const R = Math.hypot(w, h) * 0.62, rg = ctx.createRadialGradient(0, -h * 0.08, 0, 0, -h * 0.08, R);
  rg.addColorStop(0, dark ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.22)'); rg.addColorStop(0.55, 'rgba(255,255,255,0)'); rg.addColorStop(1, dark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.08)');
  ctx.fillStyle = rg; ctx.fillRect(-w / 2, -h / 2, w, h);
  if (s.pv || m < 44) return;
  // the sign, in a deeper (or, on a dark place, lighter) tone of the place itself (s.hy: where it sits
  // up or down, a part of the place's height, when words are set over the middle of a big photo)
  if (s.hy != null || s.hx != null) ctx.translate(((s.hx ?? 0.5) - 0.5) * w, ((s.hy ?? 0.5) - 0.5) * h);
  const col = dark ? lighten(base, 0.5) : darken(base, 0.42);
  const fs = Math.max(8, Math.min(15, m * 0.045)), word = (globalThis.__tr ? globalThis.__tr('Add photo') : 'Add photo').toUpperCase();
  const ic = Math.max(14, Math.min(34, m * 0.11));
  ctx.font = `600 ${fs}px Inter, -apple-system, "Helvetica Neue", sans-serif`;
  const sp = fs * 0.22, tw = [...word].reduce((t, ch) => t + ctx.measureText(ch).width, 0) + sp * (word.length - 1);
  const showWord = tw <= w * 0.86 && m >= 90;
  const iy = showWord ? -ic * 0.75 : -ic * 0.4;
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1, ic * 0.055); ctx.lineJoin = 'round'; ctx.globalAlpha *= 0.9;
  ctx.beginPath(); ctx.rect(-ic / 2, iy - ic * 0.4, ic, ic * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-ic * 0.36, iy + ic * 0.28); ctx.lineTo(-ic * 0.1, iy - ic * 0.02); ctx.lineTo(ic * 0.08, iy + ic * 0.16); ctx.lineTo(ic * 0.2, iy + ic * 0.06); ctx.lineTo(ic * 0.36, iy + ic * 0.28); ctx.stroke();
  ctx.beginPath(); ctx.arc(ic * 0.2, iy - ic * 0.16, ic * 0.07, 0, Math.PI * 2); ctx.fill();
  if (showWord) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    let x = -tw / 2; const y = iy + ic * 0.4 + fs * 1.5;
    for (const ch of word) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + sp; }
  }
}
const lum = (hex) => { const v = parseInt(hex.slice(1), 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255; };
export const FRAMES = [['', 'None'], ['shadow', 'Shadow'], ['white', 'White border'], ['polaroid', 'Instant photo'], ['tape', 'Tape']];
// A shadow under a photo or a shape (s.shd, optional): 'soft' (the old "Shadow" frame, the same to the
// pixel) or 'hard' (a solid offset shadow with no blur, as in Canva's "Offset"). m: the thing's size.
function setShadow(ctx, kind, m, s) {
  if (kind === 'ds' && s && s.ds) { applyDs(ctx, s.ds, m); return; }
  if (kind === 'hard') { ctx.shadowColor = 'rgba(22,24,29,.88)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = m * 0.028; ctx.shadowOffsetY = m * 0.034; }
  else { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = m * 0.05; ctx.shadowOffsetY = m * 0.02; }
}
export function drawPicture(ctx, s, W, H) {
  const p = picture(s.id);
  const cx = s.x * W, cy = s.y * H, w = s.w * W, h = s.h * H;
  ctx.translate(cx, cy); if (s.rot) ctx.rotate(s.rot);
  ctx.globalAlpha = s.a ?? 1;
  const fr = s.fr || '', m = Math.min(w, h);
  const shd = s.ds ? 'ds' : s.shd || (fr === 'shadow' ? 'soft' : '');
  // frame behind the picture
  if (fr === 'white' || fr === 'polaroid') {
    const pad = m * 0.045, bottom = fr === 'polaroid' ? m * 0.2 : pad;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = m * 0.04; ctx.shadowOffsetY = m * 0.012;
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad + bottom); ctx.restore();
  }
  const rr = (s.rr || 0) * m / 2;
  ctx.save();
  if (s.fx || s.fy) ctx.scale(s.fx ? -1 : 1, s.fy ? -1 : 1);
  if (shd) setShadow(ctx, shd, m, s);
  // pop out: the photo comes out of its frame where it was painted (a head over the top of a circle)
  if (s.pop && s.id && s.mask !== 'word' && s.mask !== 'bloom') {
    drawPopOut(ctx, s, p, w, h, rr, shd, W);
    ctx.restore();
    return;
  }
  // the photo shows through the letters of a word (and stripes under it)
  if (s.mask === 'word' || s.mask === 'bloom') {
    if (s.fx || s.fy) ctx.scale(s.fx ? -1 : 1, s.fy ? -1 : 1);   // the letters never mirror
    if (shd) setShadow(ctx, shd, m, s);
    const T = ctx.getTransform(), k = Math.min(3, Math.hypot(T.a, T.b) || 1);
    // (the letters may show the photo, a colour, or nothing: the subject alone)
    if (!(s.pop && s.pop.bg === 'none')) ctx.drawImage(wordCanvas(s, p.ready ? p : null, w, h, k), -w / 2, -h / 2, w, h);
    // the subject in front of the letters (cut out, or painted): the person stands over the word
    if (p.ready && s.id && (s.cut || (s.pop && s.pop.st && s.pop.st.length))) {
      ctx.shadowColor = 'transparent';
      if (s.fx || s.fy) ctx.scale(s.fx ? -1 : 1, s.fy ? -1 : 1);
      ctx.drawImage(popCanvas(s, p, w, h, k), -w / 2, -h / 2, w, h);
    }
    ctx.restore();
    return;
  }
  // the photo can sit in a shape (circle, heart, arch...)
  if (s.mask) shapePath(ctx, s.mask, w, h);
  else { ctx.beginPath(); if (rr > 0.5) ctx.roundRect(-w / 2, -h / 2, w, h, rr); else ctx.rect(-w / 2, -h / 2, w, h); }
  if (p.ready) {
    if (shd) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; }
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(lookCanvas(s, p), -w / 2, -h / 2, w, h);
  } else if (!s.id) {
    if (shd) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; }
    drawPhotoPlace(ctx, s, w, h, m);
  } else {
    ctx.fillStyle = 'rgba(140,150,170,.16)'; ctx.fill();
  }
  ctx.restore();
  // a ring round the photo, in its shape (a photo that "pops" off a coloured page)
  if (s.ol) {
    ctx.save(); if (s.fx || s.fy) ctx.scale(s.fx ? -1 : 1, s.fy ? -1 : 1);
    if (s.mask) shapePath(ctx, s.mask, w, h); else { ctx.beginPath(); if (rr > 0.5) ctx.roundRect(-w / 2, -h / 2, w, h, rr); else ctx.rect(-w / 2, -h / 2, w, h); }
    ctx.strokeStyle = s.ol; ctx.lineWidth = Math.max(1, (s.olw || 0.008) * W); ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
  }
  if (fr === 'tape') {
    const tw = m * 0.34, th = m * 0.09;
    for (const [x, y, a] of [[-w / 2, -h / 2, -0.75], [w / 2, -h / 2, 0.75]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.62; ctx.fillStyle = '#efe3b8';
      ctx.fillRect(-tw / 2, -th / 2, tw, th); ctx.restore();
    }
  }
}

// ---------- pop out (a photo breaking out of its frame, as in Canva) ----------
// s.pop (optional): t, the room left above the frame (part of the photo's height, 0 to 0.6: the frame,
// in the photo's shape or a box, sits in the rest, at the bottom); st, the strokes painted over the
// part that comes out (each: p, points as fractions of the whole photo, so they stay on the subject
// when the photo is moved or zoomed in its frame; r, the brush's radius as a part of the photo's
// width; e, 1 for a stroke that rubs out); bg, a colour that fills the frame instead of the photo
// (then only what was painted shows: a cut-out on a coloured shape).
// The whole photo fills the box; inside the frame it shows as usual, and outside it only where painted.
export function popFrame(s) { const t = Math.max(0, Math.min(0.6, s.pop && s.pop.t != null ? s.pop.t : 0.22)); return t; }
function popPath(ctx, s, w, h, rr) {
  const t = popFrame(s), fh = h * (1 - t);
  ctx.save(); ctx.translate(0, (t * h) / 2);
  if (s.mask) shapePath(ctx, s.mask, w, fh);
  else { ctx.beginPath(); if (rr > 0.5) ctx.roundRect(-w / 2, -fh / 2, w, fh, Math.min(rr, fh / 2)); else ctx.rect(-w / 2, -fh / 2, w, fh); }
  ctx.restore();
}
function drawPopOut(ctx, s, p, w, h, rr, shd, W) {
  const bg = s.pop.bg || '', none = bg === 'none';
  popPath(ctx, s, w, h, rr);
  // (bg 'none': no frame at all, the subject alone)
  if (!none && (shd || bg)) { ctx.fillStyle = bg || '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; ctx.shadowBlur = 0; }
  if (none) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; }
  if (p.ready && !bg) { ctx.save(); ctx.clip(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(lookCanvas(s, p), -w / 2, -h / 2, w, h); ctx.restore(); }
  if (s.ol && !none) { popPath(ctx, s, w, h, rr); ctx.strokeStyle = s.ol; ctx.lineWidth = Math.max(1, (s.olw || 0.008) * W); ctx.lineJoin = 'round'; ctx.stroke(); }
  if (p.ready && ((s.pop.st && s.pop.st.length) || s.cut)) {
    const T = ctx.getTransform(), k = Math.min(3, Math.hypot(T.a, T.b) || 1);
    ctx.drawImage(popCanvas(s, p, w, h, k), -w / 2, -h / 2, w, h);
  }
}
// what was painted, cut out of the photo (with a soft edge), at the size it is drawn; kept while the
// same (each change makes a new pop object)
const pops = new WeakMap();
// (half in, half out: below the line hy, a part of the box's height, the subject is not in front — it
// shows only through the letters; the line is softened a little)
function belowLine(c, s) {
  const hy = s.pop && s.pop.hy; if (hy == null || hy >= 1) return c;
  const g = c.getContext('2d'), y0 = hy * c.height, f = Math.max(2, c.height * 0.025);
  g.save(); g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, y0 - f, 0, y0 + f); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr; g.fillRect(0, y0 - f, c.width, c.height); g.restore();
  return c;
}
// (while the brush is going: a lighter picture of what pops out — smaller and without the soft edge,
// so it keeps up with the finger; the full one when the finger lifts)
let POP_FAST = false;
export function setPopFast(on) { POP_FAST = !!on; }
function popCanvas(s, p, w, h, k) {
  const fast = POP_FAST;
  const sc = Math.min(k, (fast ? 760 : 1600) / Math.max(w, h, 1)), Wc = Math.max(8, Math.round(w * sc)), Hc = Math.max(8, Math.round(h * sc));
  const f = s.f || LOOK_DEFAULT, cr = s.cr || [0, 0, 1, 1];
  // (the subject's cut-out first, when there is one: the painted strokes then add to it or rub out)
  const cm = s.cut ? picture(s.cut) : null, cmOk = !!(cm && cm.ready && cm.img.naturalWidth);
  const key = [Wc, Hc, cr.join(), f.b, f.c, f.s, f.w, f.bw, f.bl || 0, s.cut || '', cmOk ? 1 : 0, s.cutc ? 1 : 0, (s.pop && s.pop.hy) ?? '', fast ? 'f' : ''].join('|');
  const st0 = (s.pop && s.pop.st) || [], holder = s.pop || s;
  const had = pops.get(holder); if (had && had.key === key) return had.c;
  const cw = Math.max(1e-6, cr[2] - cr[0]), ch = Math.max(1e-6, cr[3] - cr[1]);
  // (a mask of the strokes: each in turn adds (in front) or takes away (behind); base: start full)
  const strokes = (base) => {
    const k = document.createElement('canvas'); k.width = Wc; k.height = Hc;
    const q = k.getContext('2d'); q.lineCap = 'round'; q.lineJoin = 'round'; q.strokeStyle = '#000'; q.fillStyle = '#000';
    if (base) q.fillRect(0, 0, Wc, Hc);
    for (const st of st0) {
      const pts = (st.p || []).map(([u, v]) => [((u - cr[0]) / cw) * Wc, ((v - cr[1]) / ch) * Hc]), lw = Math.max(1, (2 * (st.r || 0.03) / cw) * Wc);
      if (!pts.length) continue;
      q.globalCompositeOperation = st.e ? 'destination-out' : 'source-over';
      q.lineWidth = lw; q.beginPath(); q.moveTo(pts[0][0], pts[0][1]);
      if (pts.length === 1) q.lineTo(pts[0][0] + 0.01, pts[0][1]); else for (const pt of pts.slice(1)) q.lineTo(pt[0], pt[1]);
      q.stroke();
    }
    return k;
  };
  // A cut-out with its own clean edge (its colours taken from inside the subject, cutrefine.js): the
  // subject as it was cut, less what was painted behind, then what was painted in front from the photo
  if (cmOk && s.cutc) {
    const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
    const g3 = c.getContext('2d'); g3.imageSmoothingQuality = 'high';
    g3.drawImage(lookCanvas({ ...s, id: s.cut }, cm), 0, 0, Wc, Hc);
    if (st0.length) {
      const soft = Math.max(0.6, Wc / 500).toFixed(2), keep = strokes(true), add = strokes(false);
      g3.globalCompositeOperation = 'destination-in'; if (!fast) try { g3.filter = `blur(${soft}px)`; } catch {} g3.drawImage(keep, 0, 0); g3.filter = 'none';
      const a2 = document.createElement('canvas'); a2.width = Wc; a2.height = Hc; const q2 = a2.getContext('2d');
      if (!fast) try { q2.filter = `blur(${soft}px)`; } catch {} q2.drawImage(add, 0, 0); q2.filter = 'none';
      q2.globalCompositeOperation = 'source-in'; q2.imageSmoothingQuality = 'high'; q2.drawImage(lookCanvas(s, p), 0, 0, Wc, Hc);
      g3.globalCompositeOperation = 'source-over'; g3.drawImage(a2, 0, 0);
      keep.width = add.width = a2.width = 0;
    }
    belowLine(c, s);
    if (had && had.c) { had.c.width = 0; had.c.height = 0; }
    pops.set(holder, { key, c });
    return c;
  }
  const m = document.createElement('canvas'); m.width = Wc; m.height = Hc;
  const g = m.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.fillStyle = '#000';
  if (cmOk) { const iw = cm.img.naturalWidth, ih = cm.img.naturalHeight; g.imageSmoothingQuality = 'high'; g.drawImage(cm.img, cr[0] * iw, cr[1] * ih, cw * iw, ch * ih, 0, 0, Wc, Hc); }
  for (const st of st0) {
    const pts = (st.p || []).map(([u, v]) => [((u - cr[0]) / cw) * Wc, ((v - cr[1]) / ch) * Hc]), lw = Math.max(1, (2 * (st.r || 0.03) / cw) * Wc);
    if (!pts.length) continue;
    g.globalCompositeOperation = st.e ? 'destination-out' : 'source-over';
    g.lineWidth = lw; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) g.lineTo(pts[0][0] + 0.01, pts[0][1]); else for (const q of pts.slice(1)) g.lineTo(q[0], q[1]);
    g.stroke();
  }
  // a soft edge, so the cut-out sits in the page like a photo, not a sticker
  const c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const g2 = c.getContext('2d');
  // (a cut-out already has a soft edge of its own: only painted strokes are softened more)
  if (!fast) try { g2.filter = `blur(${Math.max(0.6, Wc / (cmOk ? 1400 : 500)).toFixed(2)}px)`; } catch {}
  g2.drawImage(m, 0, 0); g2.filter = 'none';
  g2.globalCompositeOperation = 'source-in'; g2.imageSmoothingQuality = 'high'; g2.drawImage(lookCanvas(s, p), 0, 0, Wc, Hc);
  m.width = m.height = 0;
  belowLine(c, s);
  if (had && had.c) { had.c.width = 0; had.c.height = 0; }
  pops.set(holder, { key, c });
  return c;
}

const words = new Map();
function wordCanvas(s, p, w, h, k) {
  const sc = Math.min(k, 2400 / Math.max(w, h, 1)), Wc = Math.max(8, Math.round(w * sc)), Hc = Math.max(8, Math.round(h * sc));
  const f = s.f && typeof s.f === 'object' ? s.f : LOOK_DEFAULT, word = (s.word || (s.mask === 'bloom' ? 'ENCORE' : 'MUSIC')).trim().slice(0, 16) || ' ';
  const wfont = FONTS[s.wf || 'condensed'] || FONTS.condensed; needFont({ ff: s.wf || 'condensed', b: 1 });
  let ready = 1; try { if (wfont.web && document.fonts) ready = document.fonts.check(`700 20px "${wfont.web}"`) ? 1 : 0; } catch {}
  const lc = s.pop && /^#[0-9a-f]{6}$/i.test(s.pop.bg || '') ? s.pop.bg : '';
  const key = [s.id, p ? 1 : 0, lc, s.mask, word, s.wf, Wc, Hc, (s.cr || []).join(), f.b, f.c, f.s, f.w, f.bw, f.bl, s.fx, s.fy, typeof s.f === 'string' ? s.f : '', ready].join('|');
  let c = words.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const g = c.getContext('2d'), css = (FONTS[s.wf || 'condensed'] || FONTS.condensed).css, bold = s.wf === 'script' ? 400 : 800;
  // fit the word across the box, then stretch it to the height it may take
  // the word across the whole box: as wide as it can be, as tall as the box allows (a poster
  // letter may be stretched a little, never squashed out of shape)
  const fitWord = (bandH, top) => {
    let px = bandH; g.font = `${bold} ${px}px ${css}`;
    let m = g.measureText(word); px *= Math.min(6, (Wc * 0.96) / Math.max(1, m.width)); g.font = `${bold} ${px}px ${css}`; m = g.measureText(word);
    let asc = m.actualBoundingBoxAscent || px * 0.72, desc = m.actualBoundingBoxDescent || 0, th = Math.max(1, asc + desc);
    // (a narrow word, one tall letter: as big as the height allows, never cut off at the top or bottom)
    if (bandH / th < 0.9) { px *= bandH / th / 0.9; g.font = `${bold} ${px}px ${css}`; m = g.measureText(word); asc = m.actualBoundingBoxAscent || px * 0.72; desc = m.actualBoundingBoxDescent || 0; th = Math.max(1, asc + desc); }
    const sy = Math.max(0.6, Math.min(2.2, bandH / th)), hh = th * sy;
    g.save(); g.translate(Wc / 2, top + (bandH - hh) / 2); g.scale(1, sy); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(word, 0, asc); g.restore();
  };
  g.fillStyle = '#000';
  fitWord(Hc * 0.96, Hc * 0.02);
  g.globalCompositeOperation = 'source-in';
  if (lc) { g.fillStyle = lc; g.fillRect(0, 0, Wc, Hc); }
  else if (p) {
    g.save(); if (s.fx || s.fy) { g.translate(s.fx ? Wc : 0, s.fy ? Hc : 0); g.scale(s.fx ? -1 : 1, s.fy ? -1 : 1); }
    g.imageSmoothingQuality = 'high'; g.drawImage(lookCanvas(s, p), 0, 0, Wc, Hc); g.restore();
  } else { g.fillStyle = /^#[0-9a-f]{6}$/i.test(s.f || '') ? s.f : 'rgba(120,132,160,.4)'; g.fillRect(0, 0, Wc, Hc); }
  if (words.size > 10) words.delete(words.keys().next().value);
  words.set(key, c);
  return c;
}

// ---------- text boxes (like a design app: many typefaces, combinations and effects) ----------
// Fonts that come with the iPad, each with a fallback for elsewhere.
export const FONTS = {
  serif: { label: 'Iowan', css: '"Iowan Old Style", "Palatino", Georgia, serif' },
  times: { label: 'Times', css: '"Times New Roman", Times, "Liberation Serif", serif' },
  sans: { label: 'SF Pro', css: '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif' },
  avenir: { label: 'Avenir Next', css: '"Avenir Next", "Avenir", "Helvetica Neue", sans-serif' },
  condensed: { label: 'Condensed', css: '"Avenir Next Condensed", "Futura-CondensedExtraBold", "Arial Narrow", sans-serif' },
  futura: { label: 'Futura', css: 'Futura, "Century Gothic", "Avenir Next", sans-serif' },
  gill: { label: 'Gill Sans', css: '"Gill Sans", "Gill Sans MT", Calibri, sans-serif' },
  optima: { label: 'Optima', css: 'Optima, Candara, "Avenir Next", sans-serif' },
  round: { label: 'Rounded', css: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Avenir Next", sans-serif' },
  display: { label: 'Didot', css: 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif' },
  // (typefaces that come with Stand itself, so the editorial layouts look the same everywhere)
  anton: { label: 'Anton', css: 'Anton, "Avenir Next Condensed", "Arial Narrow", sans-serif', web: 'Anton' },
  playfair: { label: 'Playfair', css: '"Playfair Display", Didot, "Bodoni 72", Georgia, serif', web: 'Playfair Display' },
  cormorant: { label: 'Cormorant', css: '"Cormorant Garamond", "Hoefler Text", Garamond, Georgia, serif', web: 'Cormorant Garamond' },
  inter: { label: 'Inter', css: 'Inter, -apple-system, "Helvetica Neue", Arial, sans-serif', web: 'Inter' },
  bodoni: { label: 'Bodoni', css: '"Bodoni 72", "Bodoni MT", Didot, Georgia, serif' },
  baskerville: { label: 'Baskerville', css: 'Baskerville, "Baskerville Old Face", Georgia, serif' },
  hoefler: { label: 'Hoefler', css: '"Hoefler Text", Garamond, Georgia, serif' },
  cochin: { label: 'Cochin', css: 'Cochin, Georgia, serif' },
  rockwell: { label: 'Rockwell', css: 'Rockwell, "Courier New", serif' },
  copper: { label: 'Copperplate', css: 'Copperplate, "Copperplate Gothic Light", fantasy' },
  hand: { label: 'Bradley Hand', css: '"Bradley Hand", "Segoe Print", cursive' },
  note: { label: 'Noteworthy', css: 'Noteworthy, "Comic Sans MS", cursive' },
  marker: { label: 'Marker Felt', css: '"Marker Felt", "Comic Sans MS", cursive' },
  chalk: { label: 'Chalkboard', css: '"Chalkboard SE", "Comic Sans MS", cursive' },
  chalkdust: { label: 'Chalkduster', css: 'Chalkduster, "Comic Sans MS", cursive' },
  script: { label: 'Snell', css: '"Snell Roundhand", "Apple Chancery", cursive' },
  savoye: { label: 'Savoye', css: '"Savoye LET", "Snell Roundhand", cursive' },
  zapfino: { label: 'Zapfino', css: 'Zapfino, "Snell Roundhand", cursive' },
  party: { label: 'Party', css: '"Party LET", "Snell Roundhand", cursive' },
  papyrus: { label: 'Papyrus', css: 'Papyrus, fantasy' },
  mono: { label: 'Typewriter', css: '"American Typewriter", "Courier New", monospace' },
  code: { label: 'Menlo', css: 'Menlo, Consolas, monospace' },
};
// The typefaces that come with Stand are fetched when first used; the page is drawn again once they are here.
const webWait = new Set();
function needFont(s) {
  const F = FONTS[s.ff]; if (!F || !F.web || !document.fonts) return;
  const spec = `${s.i ? 'italic ' : ''}${s.b ? 700 : 400} 20px "${F.web}"`;
  if (webWait.has(spec)) return;
  try { if (document.fonts.check(spec)) return; } catch { return; }
  webWait.add(spec);
  document.fonts.load(spec).then(() => { fits.clear(); onReady && onReady(); }).catch(() => {});
}
// all of them at once (before a gallery of layouts is drawn)
export function loadWebFonts() {
  if (!document.fonts) return Promise.resolve();
  const specs = [];
  for (const F of Object.values(FONTS)) if (F.web) for (const w of ['400', '700', 'italic 400', 'italic 700']) specs.push(`${w} 20px "${F.web}"`);
  return Promise.all(specs.map((q) => document.fonts.load(q).catch(() => {}))).then(() => { fits.clear(); });
}
// Words that fit their place (s.fit, as a design app's "auto-size"): the type gets smaller, never bigger
// than it was set, so that no word is cut in two and, with s.mh (the most height the box may take, a
// part of the page's height), the box stays inside its place however much is typed in it.
const fits = new Map();
export function tbFitFs(s, W, H = W * 1.414) {
  if (!s.fit || !s.fs) return s.fs;
  const key = [s.txt, s.fs, s.w, s.ff, s.b, s.i, s.caps, s.ls, s.lh, s.mh || 0, s.list, s.bg, s.pad, s.curve, s.pi || 0, s.hang || 0, s.al, s.md || 0, W, H].join('\u0001');
  const had = fits.get(key); if (had != null) return had;
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  const tooBig = (fs) => {
    const t = { ...s, fs }, px = fs * W, ls = (t.ls || 0) * px, maxW = t.w * W - pad(t, W) * 2;
    mctx.font = tbFont(t, px);
    for (const word of tbText(t).split(/\s+/)) if (word && spaced(mctx, word, ls) > maxW - 0.5) return true;
    return !!(t.mh && rawHeight(t, W, H) > t.mh + 1e-4);
  };
  let fs = s.fs;
  if (tooBig(fs)) {
    // (halving the gap between too big and small enough, a dozen times: exact to a fraction of a pixel)
    let lo = s.fs * 0.12, hi = s.fs;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (tooBig(mid)) hi = mid; else lo = mid; }
    fs = lo;
  }
  if (fits.size > 400) fits.clear();
  fits.set(key, fs);
  return fs;
}
const fitted = (s, W, H) => (s.fit ? { ...s, fs: tbFitFs(s, W, H) } : s);
// ready-made combinations, like the ones in a design app
export const TEXT_STYLES = [
  { k: 'title', label: 'Title', ff: 'display', fs: 0.062, b: 1, al: 'left' },
  { k: 'heading', label: 'Heading', ff: 'avenir', fs: 0.038, b: 1, al: 'left' },
  { k: 'body', label: 'Text', ff: 'serif', fs: 0.022, b: 0, al: 'left', lh: 1.35 },
  { k: 'note', label: 'Handwritten', ff: 'hand', fs: 0.032, b: 0, al: 'left' },
  { k: 'label', label: 'Label', ff: 'round', fs: 0.024, b: 1, al: 'center', bg: '#ffe9a8', c: '#1d1d1f' },
  { k: 'fancy', label: 'Script', ff: 'script', fs: 0.058, b: 0, al: 'center' },
  { k: 'poster', label: 'POSTER', ff: 'condensed', fs: 0.075, b: 1, al: 'center', caps: 1, ls: 0.02 },
  { k: 'elegant', label: 'Elegant', ff: 'bodoni', fs: 0.05, b: 0, i: 1, al: 'center', ls: 0.04 },
  { k: 'neon', label: 'Neon sign', ff: 'round', fs: 0.05, b: 1, al: 'center', c: '#ff4fd8', fx: 'neon' },
  { k: 'retro', label: 'Retro', ff: 'rockwell', fs: 0.05, b: 1, al: 'center', c: '#e2543a', fx: 'echo', fc: '#2a3d7c' },
  { k: 'chalk', label: 'Chalkboard', ff: 'chalkdust', fs: 0.04, b: 0, al: 'center', c: '#ffffff', bg: '#2f3b33' },
  { k: 'typewriter', label: 'Typewriter', ff: 'mono', fs: 0.026, b: 0, al: 'left' },
  { k: 'outline', label: 'OUTLINE', ff: 'futura', fs: 0.066, b: 1, al: 'center', caps: 1, fx: 'outline' },
  { k: 'shadow', label: 'Shadow', ff: 'avenir', fs: 0.054, b: 1, al: 'center', fx: 'shadow' },
  { k: 'arc', label: 'Curved', ff: 'copper', fs: 0.042, b: 1, al: 'center', caps: 1, ls: 0.08, curve: 45 },
  { k: 'checklist', label: 'Checklist', ff: 'avenir', fs: 0.026, b: 0, al: 'left', lh: 1.7, list: 'check' },
  { k: 'bullets', label: 'Bullet list', ff: 'serif', fs: 0.024, b: 0, al: 'left', lh: 1.5, list: 'bullet' },
  { k: 'sticky', label: 'Sticky note', ff: 'note', fs: 0.03, b: 0, al: 'left', bg: '#fff3a0', c: '#3a3320', pad: 1 },
  { k: 'headline', label: 'HEADLINE', ff: 'futura', fs: 0.07, b: 1, al: 'left', caps: 1, ls: 0.01, lh: 1.02 },
  { k: 'magazine', label: 'Magazine', ff: 'display', fs: 0.085, b: 0, i: 1, al: 'center', lh: 1.0 },
  { k: 'spaced', label: 'S P A C E D', ff: 'gill', fs: 0.03, b: 0, al: 'center', caps: 1, ls: 0.38 },
  { k: 'signature', label: 'Signature', ff: 'savoye', fs: 0.085, b: 0, al: 'center' },
  { k: 'gold', label: 'GOLD FOIL', ff: 'bodoni', fs: 0.064, b: 1, al: 'center', caps: 1, ls: 0.06, fx: 'gold' },
  { k: 'gradient', label: 'Gradient', ff: 'avenir', fs: 0.066, b: 1, al: 'center', c: '#7b3fc4', fx: 'gradient', fc: '#ff6b8b' },
  { k: 'marker', label: 'Highlighted', ff: 'marker', fs: 0.042, b: 0, al: 'left', fx: 'highlight', fc: '#ffe066' },
  { k: 'splice', label: 'Splice', ff: 'futura', fs: 0.07, b: 1, al: 'center', caps: 1, c: '#ffffff', fx: 'splice', fc: '#16181d' },
  { k: 'zapf', label: 'Flourish', ff: 'zapfino', fs: 0.04, b: 0, al: 'center' },
  { k: 'chapter', label: 'Chapter One', ff: 'hoefler', fs: 0.05, b: 0, i: 0, al: 'center', caps: 1, ls: 0.12 },
];
export const TEXT_EFFECTS = [['', 'None'], ['gradient', 'Gradient'], ['shadow', 'Shadow'], ['lift', 'Lift'], ['outline', 'Outline'], ['hollow', 'Hollow'], ['neon', 'Neon'], ['echo', 'Echo'], ['splice', 'Splice'], ['glitch', 'Glitch'], ['highlight', 'Highlight'], ['gold', 'Gold foil']];
export const tbFont = (s, px) => `${s.i ? 'italic ' : ''}${s.b ? 700 : 400} ${px}px ${(FONTS[s.ff] || FONTS.serif).css}`;
const tbText = (s) => {
  let t = s.caps ? String(s.txt || '').toUpperCase() : String(s.txt || '');
  // lists: a box to tick (a line starting with x or ✓ is ticked) or a bullet before every line
  if (s.list === 'check') t = t.split('\n').map((l) => (/^\s*(x|✓|✔)\s+/i.test(l) ? '☑ ' + l.replace(/^\s*(x|✓|✔)\s+/i, '') : '☐ ' + l)).join('\n');
  else if (s.list === 'bullet') t = t.split('\n').map((l) => '•  ' + l).join('\n');
  return t;
};
let mctx = null;
const spaced = (ctx, t, ls) => ctx.measureText(t).width + (t.length > 1 ? ls * (t.length - 1) : 0);
// Words between underscores set in italic and between asterisks in bold, in a box that asks for it
// (s.md: the titles in a list of references, a heading run into its paragraph): the runs of a line,
// each with its look (st0: how the line starts, 1 italic + 2 bold)
const mdRuns = (t, st0) => { const out = []; let st = st0 | 0, cur = ''; for (const ch of t) { if (ch === '_' || ch === '*') { if (cur) out.push([cur, st]); cur = ''; st ^= ch === '_' ? 1 : 2; } else cur += ch; } if (cur) out.push([cur, st]); return out; };
const mdState = (t, st0) => { let st = st0 | 0; for (const ch of String(t)) if (ch === '_' || ch === '*') st ^= ch === '_' ? 1 : 2; return st; };
const mdLook = (s, st) => ({ ...s, i: st & 1 ? 1 : s.i, b: st & 2 ? 1 : s.b });
function mdWidth(ctx, s, px, t, it0, ls) {
  const f0 = ctx.font; let w = 0;
  for (const [r, st] of mdRuns(t, it0)) { ctx.font = tbFont(mdLook(s, st), px); w += spaced(ctx, r, ls); }
  ctx.font = f0; return w;
}
// a line of such a box drawn run by run (width: the room to fill when justified)
function mdLine(ctx, s, px, t, x, y, ls, align, stroke, it0, width = null) {
  const f0 = ctx.font, total = mdWidth(ctx, s, px, t, it0, ls), body = t.replace(/^ +| +$/g, ''), nsp = (body.match(/ /g) || []).length;
  let extra = width != null && nsp ? (width - total) / nsp : 0;
  if (extra < 0 || extra > px * 1.2) extra = 0;
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  for (const [r, st] of mdRuns(t, it0)) {
    ctx.font = tbFont(mdLook(s, st), px);
    for (const piece of r.split(/( +)/)) {
      if (!piece) continue;
      if (piece[0] === ' ') { cx += spaced(ctx, piece, ls) + extra * piece.length; continue; }
      if (stroke) ctx.strokeText(piece, cx, y); else ctx.fillText(piece, cx, y);
      cx += spaced(ctx, piece, ls);
    }
  }
  ctx.font = f0;
}
// lines of a text box at a page width W (in pixels)
// (a list set to the left: the box or bullet before each line, and a line that runs on starts under
// the words, as in a word processor; out.ind holds that indent for each line, in pixels)
const hangs = (s) => (s.list === 'check' || s.list === 'bullet') && (s.al || 'left') === 'left' && !s.curve;
const listPre = (s) => (s.list === 'check' ? '☐ ' : '•  ');
export function tbLines(s, W) {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  const px = s.fs * W, ls = (s.ls || 0) * px, maxW0 = Math.max(px, s.w * W - pad(s, W) * 2);
  mctx.font = tbFont(s, px);
  const out = [], ind = []; out.ind = ind;
  const hang = hangs(s), hw = hang ? spaced(mctx, listPre(s), ls) + ls : 0;
  const paras = hang ? tbText(s).split('\n').map((l) => { const k = l.startsWith('•  ') ? 3 : 2; return [l.slice(0, k), l.slice(k)]; }) : tbText(s).split('\n').map((l) => ['', l]);
  // (a paragraph's first line set in, s.pi, or the lines after it, s.hang, as a list of references has
  // them: parts of the page's width, for words set to the left or justified)
  const lft = !s.curve && (s.al || 'left') !== 'center' && s.al !== 'right';
  const pi = lft ? (s.pi || 0) * W : 0, hg = lft ? (s.hang || 0) * W : 0, last = [], its = []; out.last = last; out.it = its;
  for (const [pre, para] of paras) {
    let cur = '', first = true, it = 0;
    const maxW = () => Math.max(px, maxW0 - hw - (first ? pi : hg));
    const wid = (t) => (s.md ? mdWidth(mctx, s, px, t, it, ls) : spaced(mctx, t, ls));
    const push = (t, end = false) => { out.push(first ? pre + t : t); ind.push(first ? pi : hw + hg); last.push(end); its.push(it); if (s.md) it = mdState(t, it); first = false; };
    for (const word of para.split(/(\s+)/)) {
      const t = cur + word;
      if (cur && wid(t.trimEnd()) > maxW()) { push(cur.trimEnd()); cur = word.trimStart(); }
      else cur = t;
      // (a word too long for the line is cut, but only the word: the space typed after it does not
      // count, or a word that just fits was cut in two as soon as anything was typed after it)
      while (wid(cur.trimEnd()) > maxW() && cur.trimEnd().length > 1) {
        let n = cur.length - 1; while (n > 1 && wid(cur.slice(0, n)) > maxW()) n--;
        push(cur.slice(0, n)); cur = cur.slice(n);
      }
    }
    push(cur, true);
  }
  return out;
}
// The words being typed in a box are laid out by the browser, over the page's own drawing of them:
// for the two to fall on each other, the indent of a list's words, and how far below the top of its
// line the browser puts the first line's foot (its baseline) for this typeface.
export function tbIndent(s, W) {
  if (!hangs(s)) return 0;
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  const px = s.fs * W, ls = (s.ls || 0) * px; mctx.font = tbFont(s, px);
  return spaced(mctx, listPre(s), ls) + ls;
}
export function tbCssBaseline(s, px) {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  mctx.font = tbFont(s, px);
  const m = mctx.measureText('Hg'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
  if (!(A > 0) || !(D >= 0)) return px;
  return (px * lineH(s) - (A + D)) / 2 + A;
}
export const tbPad = (s, W) => pad(s, W);
const pad = (s, W) => (s.bg ? s.fs * W * (s.pad ? 0.8 : 0.45) : 0);
export const lineH = (s) => s.lh || 1.28;
// height of a text box as a fraction of the page height
export function tbHeight(s0, W, H) { return rawHeight(fitted(s0, W, H), W, H); }
// Words round a circle (a curve past 100, up to 133: the whole way round): how far down the arc goes
function arcDepth(s, W, lines) {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  const px = s.fs * W, ls = (s.ls || 0) * px; mctx.font = tbFont(s, px);
  const total = Math.max(1, ...lines.map((l) => spaced(mctx, l, ls))), span = (Math.min(133.4, Math.abs(s.curve)) / 100) * Math.PI * 1.5, R = total / span;
  return R * (1 - Math.cos(Math.min(span / 2, Math.PI)));
}
// Words along a path drawn on the page (s.tp: its points, as parts of the box's width from its top left)
const tpDepth = (s) => Math.max(0, ...s.tp.map((q) => q[1]));
function rawHeight(s, W, H) {
  if (s.tp && s.tp.length > 1) return (tpDepth(s) * s.w * W + s.fs * W * 0.5) / H;
  const n = Math.max(1, tbLines(s, W).length), px = s.fs * W;
  if (s.curve > 100) return (arcDepth(s, W, tbLines(s, W)) + px * 1.75 + (n - 1) * px * lineH(s) + pad(s, W) * 1.4) / H;
  const curveExtra = s.curve ? px * Math.min(3, Math.abs(s.curve) / 30) : 0;
  return (n * px * lineH(s) + pad(s, W) * 1.4 + curveExtra) / H;
}
// one line, with letter spacing when asked
function line(ctx, t, x, y, ls, align, stroke) {
  const draw = (tt, xx) => (stroke ? ctx.strokeText(tt, xx, y) : ctx.fillText(tt, xx, y));
  if (!ls) { ctx.textAlign = align; draw(t, x); return; }
  const w = spaced(ctx, t, ls);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.textAlign = 'left';
  // letter by letter, each where the words before it end (so the typeface's kerning is kept, as in
  // the words being typed), plus the spacing
  const chars = [...t]; let pre = '';
  chars.forEach((ch, i) => { draw(ch, cx + (i ? ctx.measureText(pre).width : 0) + ls * i); pre += ch; });
}
// a justified line: its words spread to fill the width, the space shared out between them
function justLine(ctx, t, x, y, ls, width, stroke) {
  const lead = /^\s*/.exec(t)[0], words = t.slice(lead.length).split(/ +/), x0 = x + (lead ? spaced(ctx, lead, ls) + ls : 0);
  const used = words.reduce((a, wd) => a + spaced(ctx, wd, ls), 0), gap = (width - (x0 - x) - used) / Math.max(1, words.length - 1);
  if (gap < 0 || gap > ctx.measureText(' ').width * 4) { line(ctx, t, x, y, ls, 'left', stroke); return; }
  let cx = x0;
  for (const wd of words) { line(ctx, wd, cx, y, ls, 'left', stroke); cx += spaced(ctx, wd, ls) + gap; }
}
// a line along an arc (curved text)
function arcLine(ctx, t, cx, baseY, ls, curve, px, stroke) {
  const chars = [...t], widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + ls * Math.max(0, chars.length - 1);
  const span = (Math.abs(curve) / 100) * Math.PI * 1.5;          // up to 270°
  if (span < 0.01 || total < 1) { line(ctx, t, cx, baseY, ls, 'center', stroke); return; }
  const R = total / span, up = curve > 0;
  const ccy = up ? baseY + R : baseY - R;
  let a = -span / 2;
  ctx.textAlign = 'center';
  chars.forEach((ch, i) => {
    const mid = a + widths[i] / 2 / R;
    ctx.save();
    if (up) { ctx.translate(cx + R * Math.sin(mid), ccy - R * Math.cos(mid)); ctx.rotate(mid); }
    else { ctx.translate(cx + R * Math.sin(-mid), ccy + R * Math.cos(mid)); ctx.rotate(mid); }
    if (stroke) ctx.strokeText(ch, 0, 0); else ctx.fillText(ch, 0, 0);
    ctx.restore();
    a += (widths[i] + ls) / R;
  });
}
// a line along a drawn path (pts in pixels of the box): each letter where it falls along the path,
// turned to the path's direction there (past either end the path runs on straight)
function pathLine(ctx, t, pts0, ls, align, stroke) {
  // (the line as drawn by a finger made smooth — corners rounded off, so the letters turn gently
  // instead of jumping at each point)
  let pts = pts0;
  for (let it = 0; it < 3 && pts.length > 2; it++) {
    const n = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; n.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); }
    n.push(pts[pts.length - 1]); pts = n;
  }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1]; if (!(L > 0)) return;
  // (each letter's own advance, with the font's kerning kept: measured as the text grows)
  const chars = [...t]; const adv = []; let prev = 0, acc = '';
  for (const c of chars) { acc += c; const m = ctx.measureText(acc).width; adv.push(Math.max(0, m - prev)); prev = m; }
  let tw = adv.reduce((x, y) => x + y, 0) + ls * Math.max(0, chars.length - 1);
  // (words longer than the line are made a little smaller so they fit on it, never run off its end)
  const k = tw > L * 0.98 ? (L * 0.98) / tw : 1; tw *= k;
  let at = align === 'center' ? (L - tw) / 2 : align === 'right' ? L - tw : 0;
  let j = 1;
  const pointAt = (d) => {
    d = Math.max(0, Math.min(L, d));
    if (cum[j - 1] > d) j = 1;
    while (j < cum.length - 1 && cum[j] < d) j++;
    const a = pts[j - 1], b = pts[j], len = cum[j] - cum[j - 1] || 1, f = (d - cum[j - 1]) / len;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  ctx.textAlign = 'center';
  chars.forEach((ch, i) => {
    const wv = adv[i] * k, mid = at + wv / 2;
    const [x, y] = pointAt(mid);
    // (the letter turned as the line runs under all of it, not at one point)
    const half = Math.max(wv / 2, 1), p0 = pointAt(mid - half), p1 = pointAt(mid + half);
    const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (k !== 1) ctx.scale(k, k);
    if (ch.trim()) { if (stroke) ctx.strokeText(ch, 0, 0); else ctx.fillText(ch, 0, 0); }
    ctx.restore(); at += wv + ls * k;
  });
}
export function drawTextBox(ctx, s0, W, H) {
  needFont(s0);
  const s = fitted(s0, W, H), px = s.fs * W, lines = tbLines(s, W), lh = px * lineH(s), P = pad(s, W), ls = (s.ls || 0) * px;
  const x = s.x * W, y = s.y * H, w = s.w * W, h = rawHeight(s, W, H) * H;
  ctx.translate(x, y); if (s.rot) { ctx.translate(w / 2, h / 2); ctx.rotate(s.rot); ctx.translate(-w / 2, -h / 2); }
  ctx.globalAlpha = s.a ?? 1;
  const color = s.c || '#16181d', fc = s.fc || '#16181d', fx = s.fx || '';
  if (s.bg) {
    ctx.save(); ctx.fillStyle = s.bg;
    if (s.pad) { ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = px * 0.5; ctx.shadowOffsetY = px * 0.15; ctx.fillRect(0, 0, w, h); }
    else { ctx.beginPath(); ctx.roundRect(0, 0, w, h, Math.min(px * 0.5, h / 2)); ctx.fill(); }
    ctx.restore();
  }
  ctx.font = tbFont(s, px); ctx.textBaseline = 'alphabetic';
  const align = s.al === 'center' ? 'center' : s.al === 'right' ? 'right' : 'left';
  const ax = s.al === 'center' ? w / 2 : s.al === 'right' ? w - P : P;
  const top = s.curve > 100 ? P * 0.7 - px * 0.12 : P * 0.7 + (s.curve > 0 ? px * Math.min(3, Math.abs(s.curve) / 30) : 0);
  let IND = 0, END = true, IT = false;
  const TP = s.tp && s.tp.length > 1 ? s.tp.map((q) => [q[0] * w, q[1] * w]) : null;
  const each = TP ? (fn) => fn(tbText(s).replace(/\s*\n\s*/g, ' '), 0) : (fn) => lines.forEach((l, i) => { IND = lines.ind[i] || 0; END = !lines.last || lines.last[i] !== false; IT = (lines.it && lines.it[i]) || 0; fn(l, top + i * lh + px); });
  // (justified: the room left on a line shared among its spaces, but not on a paragraph's last line)
  const just = s.al === 'justify' && !s.curve, room = w - P * 2;
  const put = (l, yy, dx = 0, dy = 0, stroke = false) => {
    if (TP) pathLine(ctx, l, TP.map((q) => [q[0] + dx, q[1] + dy]), ls, align, stroke);
    else if (s.curve) arcLine(ctx, l, w / 2 + dx, yy + dy, ls, s.curve, px, stroke);
    else if (s.md) mdLine(ctx, s, px, l, ax + IND + dx, yy + dy, ls, align, stroke, IT, just && !END ? room - IND : null);
    else if (just && !END && / /.test(l.trim())) justLine(ctx, l, ax + IND + dx, yy + dy, ls, room - IND, stroke);
    else line(ctx, l, ax + IND + dx, yy + dy, ls, align, stroke);
  };
  // highlight: a marker band behind each line
  if (fx === 'highlight') {
    ctx.save(); ctx.fillStyle = s.fc || '#ffe066'; ctx.globalAlpha = (s.a ?? 1) * 0.85;
    each((l, yy) => { const lw = spaced(ctx, l, ls); const lx = align === 'center' ? ax - lw / 2 : align === 'right' ? ax - lw : ax + IND; ctx.fillRect(lx - px * 0.15, yy - px * 0.62, lw + px * 0.3, px * 0.78); });
    ctx.restore();
  }
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineJoin = 'round';
  if (fx === 'gradient') { const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, color); g.addColorStop(1, s.fc && s.fc !== '#16181d' ? s.fc : '#ff7a59'); ctx.fillStyle = g; }
  if (fx === 'gold') ctx.fillStyle = metalGradient(ctx, s.metal || 'gold', 0, 0, w * 0.6, h);
  if (fx === 'shadow') { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = px * 0.18; ctx.shadowOffsetX = px * 0.06; ctx.shadowOffsetY = px * 0.08; }
  if (fx === 'lift') { ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = px * 0.45; ctx.shadowOffsetY = px * 0.12; }
  // (a shadow of its own: colour, softness, distance, direction and strength)
  if (s.ds) applyDs(ctx, s.ds, px);
  if (fx === 'neon') {
    ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = px * 0.6; ctx.globalAlpha = (s.a ?? 1) * 0.9;
    each((l, yy) => put(l, yy)); each((l, yy) => put(l, yy)); ctx.restore();
    ctx.fillStyle = lighten(color, 0.55); ctx.globalAlpha = (s.a ?? 1) * 0.9; each((l, yy) => put(l, yy));
    return;
  }
  if (fx === 'echo') {
    ctx.save(); ctx.fillStyle = fc;
    for (const k of [3, 2, 1]) { ctx.globalAlpha = (s.a ?? 1) * (0.25 + 0.15 * (3 - k)); each((l, yy) => put(l, yy, px * 0.05 * k, px * 0.05 * k)); }
    ctx.restore();
  }
  if (fx === 'splice') {
    ctx.save(); ctx.fillStyle = fc === '#16181d' ? '#ffb3c7' : fc; each((l, yy) => put(l, yy, px * 0.07, px * 0.07)); ctx.restore();
    ctx.lineWidth = Math.max(1, px * 0.05); each((l, yy) => put(l, yy, 0, 0, true));
    return;
  }
  if (fx === 'glitch') {
    ctx.save(); ctx.globalAlpha = (s.a ?? 1) * 0.8;
    ctx.fillStyle = '#00e5ff'; each((l, yy) => put(l, yy, -px * 0.04, 0));
    ctx.fillStyle = '#ff2e88'; each((l, yy) => put(l, yy, px * 0.04, 0));
    ctx.restore();
  }
  if (fx === 'outline' || fx === 'hollow') {
    // (s.tw: the outline's thickness, as a part of the type's size)
    ctx.lineWidth = Math.max(1, px * (s.tw ? s.tw / 2 : fx === 'hollow' ? 0.04 : 0.09));
    if (fx === 'outline') { ctx.save(); ctx.strokeStyle = s.fc && s.fc !== '#16181d' ? s.fc : '#ffffff'; ctx.lineWidth = px * (s.tw || 0.14); each((l, yy) => put(l, yy, 0, 0, true)); ctx.restore(); if (s.ds) ctx.shadowColor = 'transparent'; }
    else { each((l, yy) => put(l, yy, 0, 0, true)); return; }
  }
  each((l, yy) => put(l, yy));
  if (s.u && !TP) each((l, yy) => { const m = spaced(ctx, l, ls), ux = align === 'center' ? ax - m / 2 : align === 'right' ? ax - m : ax + IND; ctx.fillRect(ux, yy + px * 0.12, m, Math.max(1, px * 0.06)); });
}

// ---------- washi tape ----------
export const TAPES = [['stripes', 'Stripes'], ['dots', 'Dots'], ['grid', 'Grid'], ['plain', 'Plain'], ['hearts', 'Hearts'], ['notes', 'Notes']];
export function drawTape(ctx, s, W, H) {
  const ax = s.x0 * W, ay = s.y0 * H, bx = s.x1 * W, by = s.y1 * H;
  const L = Math.max(4, Math.hypot(bx - ax, by - ay)), w = s.w * W, ang = Math.atan2(by - ay, bx - ax);
  ctx.translate(ax, ay); ctx.rotate(ang);
  // torn ends: little zig-zags
  const tooth = Math.max(2, w / 7);
  ctx.beginPath(); ctx.moveTo(0, -w / 2);
  ctx.lineTo(L, -w / 2);
  for (let y = -w / 2, i = 0; y < w / 2; y += tooth, i++) ctx.lineTo(L + (i % 2 ? -tooth * 0.5 : 0), Math.min(w / 2, y + tooth));
  ctx.lineTo(0, w / 2);
  for (let y = w / 2, i = 0; y > -w / 2; y -= tooth, i++) ctx.lineTo(i % 2 ? tooth * 0.5 : 0, Math.max(-w / 2, y - tooth));
  ctx.closePath();
  ctx.save(); ctx.clip();
  ctx.globalAlpha = (s.a ?? 1) * 0.72; ctx.fillStyle = s.c; ctx.fillRect(-1, -w / 2 - 1, L + 2, w + 2);
  ctx.globalAlpha = (s.a ?? 1) * 0.55; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff';
  const step = w / 3;
  if (s.pat === 'stripes') { ctx.lineWidth = w / 9; for (let x = -w; x < L + w; x += step) { ctx.beginPath(); ctx.moveTo(x, w / 2); ctx.lineTo(x + w, -w / 2); ctx.stroke(); } }
  else if (s.pat === 'dots') { for (let x = step / 2; x < L; x += step) for (let y = -w / 2 + step / 2, r = 0; y < w / 2; y += step, r++) { ctx.beginPath(); ctx.arc(x + (r % 2) * step / 2, y, w / 14, 0, Math.PI * 2); ctx.fill(); } }
  else if (s.pat === 'grid') { ctx.lineWidth = Math.max(1, w / 24); for (let x = 0; x < L; x += step / 1.5) { ctx.beginPath(); ctx.moveTo(x, -w / 2); ctx.lineTo(x, w / 2); ctx.stroke(); } for (let y = -w / 2; y < w / 2; y += step / 1.5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(L, y); ctx.stroke(); } }
  else if (s.pat === 'hearts' || s.pat === 'notes') {
    ctx.font = `${w * 0.5}px "Apple Color Emoji", "Segoe UI Symbol", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const glyph = s.pat === 'hearts' ? '♥' : '♪';
    for (let x = step; x < L; x += w * 0.8) ctx.fillText(glyph, x, 0);
  }
  ctx.restore();
}
export function tapeBounds(s) {
  const r = s.w / 2;
  return { x0: Math.min(s.x0, s.x1) - r, y0: Math.min(s.y0, s.y1) - r * 1.414, x1: Math.max(s.x0, s.x1) + r, y1: Math.max(s.y0, s.y1) + r * 1.414 };
}
// how far a point is from the tape's middle line (page pixels)
export function tapeHit(s, x, y, r, W, H) {
  const ax = s.x0 * W, ay = s.y0 * H, bx = s.x1 * W, by = s.y1 * H, px = x * W, py = y * H;
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) < s.w * W / 2 + r * W;
}

// ---------- stickers ----------
export const STICKERS = [
  '🎻', '🎹', '🎸', '🎺', '🎷', '🥁', '🪕', '🎼', '🎵', '🎶', '🎤', '🎧',
  '⭐', '🌟', '✨', '💫', '❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '🖤',
  '🌸', '🌷', '🌻', '🍀', '🌿', '🍂', '🌈', '☀️', '🌙', '☁️', '⚡', '🔥',
  '✅', '❗', '❓', '💡', '📌', '📎', '🎯', '🏆', '🥇', '👏', '💪', '🙌',
  '😀', '😍', '😎', '🤓', '😴', '🤔', '🥳', '😅', '☕', '🍰', '🎉', '🎈',
];

// ---------- shapes (a design app's elements) ----------
// Each shape lives in a box (centre x, y; size w of the page width, h of the page height), can turn,
// flip, be filled (one colour or a gradient), outlined and cast a shadow.
export const SHAPES = [
  ['rect', 'Square'], ['round', 'Rounded'], ['circle', 'Circle'], ['triangle', 'Triangle'], ['star', 'Star'],
  ['heart', 'Heart'], ['hexagon', 'Hexagon'], ['diamond', 'Diamond'], ['arrow', 'Arrow'], ['line', 'Line'],
  ['bubble', 'Speech'], ['cloud', 'Thought'], ['arch', 'Arch'], ['blob', 'Blob'], ['banner', 'Ribbon'],
  ['glass', 'Glass'], ['bars', 'Stripes'], ['burst', 'Burst'], ['torn', 'Torn paper'],
  ['star4', '4-point star'], ['star6', '6-point star'], ['star8', '8-point star'], ['sparkle', 'Sparkle'], ['seal', 'Seal'],
  ['pentagon', 'Pentagon'], ['octagon', 'Octagon'], ['parallelogram', 'Parallelogram'], ['trapezoid', 'Trapezoid'], ['cross', 'Cross'],
  ['ring', 'Ring'], ['semicircle', 'Half circle'], ['moon', 'Moon'], ['drop', 'Teardrop'], ['bolt', 'Lightning'], ['shield', 'Shield'], ['frame', 'Frame'],
  ['arrow2', 'Double arrow'], ['arrowup', 'Arrow up'], ['chevron', 'Chevron'], ['curvearrow', 'Curved arrow'],
  ['oval', 'Oval speech'], ['callout', 'Callout'], ['shout', 'Shout'],
  ['ribbon', 'Folded ribbon'], ['scroll', 'Paper scroll'], ['tag', 'Tag'], ['flag', 'Flag'],
];
// the shapes in groups, as a design app shows them
export const SHAPE_GROUPS = [
  ['Basic', ['rect', 'round', 'circle', 'semicircle', 'triangle', 'diamond', 'pentagon', 'hexagon', 'octagon', 'parallelogram', 'trapezoid', 'cross', 'ring', 'frame', 'arch', 'blob', 'line', 'arrowline']],
  ['Stars and badges', ['star', 'star4', 'star6', 'star8', 'sparkle', 'burst', 'seal', 'heart', 'moon', 'drop', 'bolt', 'shield']],
  ['Arrows', ['arrow', 'arrow2', 'arrowup', 'chevron', 'curvearrow']],
  ['Speech and thought', ['bubble', 'oval', 'callout', 'cloud', 'shout']],
  ['Banners and labels', ['banner', 'ribbon', 'scroll', 'tag', 'flag', 'torn', 'bars', 'glass']],
];
// the shape's own height for its width (a ribbon is long and low, a drop tall), for a new one
export const SHAPE_ASPECT = { banner: 0.3, ribbon: 0.34, scroll: 0.36, bubble: 0.75, oval: 0.8, callout: 0.75, cloud: 0.75, arrow: 0.5, arrow2: 0.42, chevron: 0.7, flag: 0.75, tag: 0.5, bolt: 1.4, drop: 1.3, bars: 1, torn: 0.35, semicircle: 0.5, parallelogram: 0.6, trapezoid: 0.65, curvearrow: 0.8, shield: 1.15 };
// A shape drawn with the pen tool: its points (each [x, y] for a corner, or [x, y, ix, iy, ox, oy] with
// the handles of a curve), as parts of its box from −0.5 to 0.5; P.cl: joined up at the end
export function pathShape(ctx, P, w, h) {
  const N = (P && P.pts) || []; if (N.length < 2) return;
  ctx.moveTo(N[0][0] * w, N[0][1] * h);
  const seg = (a, b) => {
    const c1 = a.length > 4 ? [a[4], a[5]] : null, c2 = b.length > 4 ? [b[2], b[3]] : null;
    if (!c1 && !c2) ctx.lineTo(b[0] * w, b[1] * h);
    else { const p1 = c1 || [a[0], a[1]], p2 = c2 || [b[0], b[1]]; ctx.bezierCurveTo(p1[0] * w, p1[1] * h, p2[0] * w, p2[1] * h, b[0] * w, b[1] * h); }
  };
  for (let i = 1; i < N.length; i++) seg(N[i - 1], N[i]);
  if (P.cl) { seg(N[N.length - 1], N[0]); ctx.closePath(); }
}
// A shadow of any colour, softness, distance, direction and strength (ds: c colour, a opacity 0–1,
// b blur and d distance as parts of unit, an direction in degrees, 90 straight down), on whatever is
// drawn next. Canvas shadows ignore the drawing's scale: it is put in by hand.
export const DS_PRESETS = { soft: { c: '#000000', a: 0.3, b: 0.35, d: 0.08, an: 90 }, drop: { c: '#000000', a: 0.45, b: 0.12, d: 0.1, an: 45 }, hard: { c: '#16181d', a: 0.9, b: 0, d: 0.08, an: 45 }, glow: { c: '#ffffff', a: 0.9, b: 0.5, d: 0, an: 90 }, lift: { c: '#000000', a: 0.25, b: 0.6, d: 0.16, an: 90 } };
export function applyDs(ctx, ds, unit) {
  if (!ds) return false;
  const c = /^#[0-9a-f]{6}$/i.test(ds.c || '') ? ds.c : '#000000', r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  const T = ctx.getTransform(), sc = Math.hypot(T.a, T.b) || 1, d = (ds.d ?? 0.1) * unit * sc, an = ((ds.an ?? 90) * Math.PI) / 180;
  ctx.shadowColor = `rgba(${r},${g},${b},${Math.max(0, Math.min(1, ds.a ?? 0.35))})`;
  ctx.shadowBlur = Math.max(0, (ds.b ?? 0.3) * unit * sc); ctx.shadowOffsetX = Math.cos(an) * d; ctx.shadowOffsetY = Math.sin(an) * d;
  return true;
}
export function shapePath(ctx, k, w, h, P = null) {
  const x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (k) {
    case 'round': ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.22); break;
    case 'circle': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'triangle': ctx.moveTo(0, y); ctx.lineTo(w / 2, h / 2); ctx.lineTo(x, h / 2); ctx.closePath(); break;
    case 'diamond': ctx.moveTo(0, y); ctx.lineTo(w / 2, 0); ctx.lineTo(0, h / 2); ctx.lineTo(x, 0); ctx.closePath(); break;
    case 'hexagon': for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2); } ctx.closePath(); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2); } ctx.closePath(); break;
    case 'heart': ctx.moveTo(0, h * 0.42); ctx.bezierCurveTo(-w * 0.62, -h * 0.05, -w * 0.32, -h * 0.62, 0, -h * 0.22); ctx.bezierCurveTo(w * 0.32, -h * 0.62, w * 0.62, -h * 0.05, 0, h * 0.42); ctx.closePath(); break;
    case 'arrow': ctx.moveTo(x, -h * 0.17); ctx.lineTo(w * 0.18, -h * 0.17); ctx.lineTo(w * 0.18, y); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.18, h / 2); ctx.lineTo(w * 0.18, h * 0.17); ctx.lineTo(x, h * 0.17); ctx.closePath(); break;
    case 'line': ctx.moveTo(x, 0); ctx.lineTo(w / 2, 0); break;
    case 'bubble': ctx.roundRect(x, y, w, h * 0.78, Math.min(w, h) * 0.18); ctx.moveTo(-w * 0.2, y + h * 0.78 - 1); ctx.lineTo(-w * 0.32, h / 2); ctx.lineTo(-w * 0.02, y + h * 0.78 - 1); break;
    case 'cloud': { const bumps = [[-0.25, -0.12, 0.28], [0.05, -0.22, 0.32], [0.3, -0.05, 0.26], [0.12, 0.16, 0.27], [-0.18, 0.15, 0.27], [-0.36, 0.05, 0.2]];
      for (const [bx, by, br] of bumps) { ctx.moveTo(bx * w + br * w, by * h); ctx.ellipse(bx * w, by * h, br * w, br * h * 1.1, 0, 0, Math.PI * 2); } break; }
    case 'arch': ctx.moveTo(x, h / 2); ctx.lineTo(x, y + w / 2 > h / 2 ? 0 : y + w / 2); ctx.ellipse(0, Math.min(0, y + w / 2), w / 2, Math.min(w / 2, h / 2), 0, Math.PI, 0); ctx.lineTo(w / 2, h / 2); ctx.closePath(); break;
    case 'blob': ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.42, y, w * 0.55, -h * 0.1, w * 0.4, h * 0.22); ctx.bezierCurveTo(w * 0.26, h * 0.52, -w * 0.3, h * 0.52, -w * 0.44, h * 0.15); ctx.bezierCurveTo(-w * 0.58, -h * 0.2, -w * 0.38, y, 0, y); ctx.closePath(); break;
    case 'banner': ctx.moveTo(x, y + h * 0.2); ctx.lineTo(w / 2, y + h * 0.2); ctx.lineTo(w * 0.42, 0 + h * 0.05); ctx.lineTo(w / 2, h / 2 - h * 0.1); ctx.lineTo(x, h / 2 - h * 0.1); ctx.lineTo(x + w * 0.08, h * 0.05); ctx.closePath(); break;
    case 'glass': ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.1); break;
    case 'flower': { const n = 10, R = 0.5, r0 = 0.41; for (let i = 0; i <= n * 8; i++) { const a = (i / (n * 8)) * Math.PI * 2 - Math.PI / 2, rr = r0 + (R - r0) * Math.abs(Math.cos((a * n) / 2)); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr * w, Math.sin(a) * rr * h); } ctx.closePath(); break; }
    case 'squircle': { const n = 64; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); ctx[i ? 'lineTo' : 'moveTo'](Math.sign(c) * Math.pow(Math.abs(c), 0.5) * w / 2, Math.sign(sn) * Math.pow(Math.abs(sn), 0.5) * h / 2); } ctx.closePath(); break; }
    case 'stamp': { const nx = Math.max(6, Math.round(w / (Math.min(w, h) * 0.09))), ny = Math.max(6, Math.round(h / (Math.min(w, h) * 0.09))), rx = w / nx / 2.6, ry = h / ny / 2.6;
      ctx.moveTo(x, y);
      for (let i = 0; i < nx; i++) { const cx = x + (i + 0.5) * w / nx; ctx.lineTo(cx - rx, y); ctx.arc(cx, y, rx, Math.PI, 0, true); } ctx.lineTo(w / 2, y);
      for (let i = 0; i < ny; i++) { const cy = y + (i + 0.5) * h / ny; ctx.lineTo(w / 2, cy - ry); ctx.arc(w / 2, cy, ry, -Math.PI / 2, Math.PI / 2, true); } ctx.lineTo(w / 2, h / 2);
      for (let i = nx - 1; i >= 0; i--) { const cx = x + (i + 0.5) * w / nx; ctx.lineTo(cx + rx, h / 2); ctx.arc(cx, h / 2, rx, 0, Math.PI, true); } ctx.lineTo(x, h / 2);
      for (let i = ny - 1; i >= 0; i--) { const cy = y + (i + 0.5) * h / ny; ctx.lineTo(x, cy + ry); ctx.arc(x, cy, ry, Math.PI / 2, -Math.PI / 2, true); } ctx.closePath(); break; }
    case 'bars': { const n = 5, gap = w * 0.03, bw = (w - gap * (n - 1)) / n; for (let i = 0; i < n; i++) ctx.roundRect(x + i * (bw + gap), y, bw, h, bw * 0.28); break; }
    // a starburst, for a sticker ("Free entry!", "New!")
    case 'burst': { const n = 18; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? 0.84 : 1; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2); } ctx.closePath(); break; }
    // a strip of paper torn off at the top and bottom (the tear is the same every time)
    case 'torn': { let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, n = Math.max(8, Math.round(w / Math.max(4, Math.min(w, h) * 0.06))), d = Math.min(h * 0.12, Math.min(w, h) * 0.07);
      ctx.moveTo(x, y + r() * d); for (let i = 1; i <= n; i++) ctx.lineTo(x + (i * w) / n, y + r() * d);
      ctx.lineTo(w / 2, h / 2 - r() * d); for (let i = n - 1; i >= 0; i--) ctx.lineTo(x + (i * w) / n, h / 2 - r() * d); ctx.closePath(); break; }
    // ---- more of a design app's shapes: stars, polygons, arrows, speech, banners, badges ----
    case 'star4': case 'star6': case 'star8': { const n = { star4: 4, star6: 6, star8: 8 }[k], ri = { star4: 0.38, star6: 0.55, star8: 0.62 }[k]; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? ri : 1; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2); } ctx.closePath(); break; }
    case 'sparkle': ctx.moveTo(0, y); ctx.quadraticCurveTo(w * 0.06, -h * 0.06, w / 2, 0); ctx.quadraticCurveTo(w * 0.06, h * 0.06, 0, h / 2); ctx.quadraticCurveTo(-w * 0.06, h * 0.06, x, 0); ctx.quadraticCurveTo(-w * 0.06, -h * 0.06, 0, y); ctx.closePath(); break;
    case 'pentagon': case 'octagon': { const n = k === 'pentagon' ? 5 : 8, a0 = k === 'pentagon' ? -Math.PI / 2 : Math.PI / 8; for (let i = 0; i < n; i++) { const a = a0 + (i * 2 * Math.PI) / n; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2); } ctx.closePath(); break; }
    case 'parallelogram': ctx.moveTo(x + w * 0.22, y); ctx.lineTo(w / 2, y); ctx.lineTo(w / 2 - w * 0.22, h / 2); ctx.lineTo(x, h / 2); ctx.closePath(); break;
    case 'trapezoid': ctx.moveTo(x + w * 0.2, y); ctx.lineTo(w / 2 - w * 0.2, y); ctx.lineTo(w / 2, h / 2); ctx.lineTo(x, h / 2); ctx.closePath(); break;
    case 'cross': { const t = 0.17; ctx.moveTo(-w * t, y); ctx.lineTo(w * t, y); ctx.lineTo(w * t, -h * t); ctx.lineTo(w / 2, -h * t); ctx.lineTo(w / 2, h * t); ctx.lineTo(w * t, h * t); ctx.lineTo(w * t, h / 2); ctx.lineTo(-w * t, h / 2); ctx.lineTo(-w * t, h * t); ctx.lineTo(x, h * t); ctx.lineTo(x, -h * t); ctx.lineTo(-w * t, -h * t); ctx.closePath(); break; }
    case 'ring': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.moveTo(w * 0.3, 0); ctx.ellipse(0, 0, w * 0.3, h * 0.3, 0, 0, Math.PI * 2, true); break;
    case 'moon': ctx.moveTo(w * 0.1, y); ctx.bezierCurveTo(x - w * 0.12, y, x - w * 0.12, h / 2, w * 0.1, h / 2); ctx.bezierCurveTo(-w * 0.32, h * 0.32, -w * 0.32, -h * 0.32, w * 0.1, y); ctx.closePath(); break;
    case 'drop': ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.18, -h * 0.2, w / 2, h * 0.02, w / 2, h * 0.2); ctx.bezierCurveTo(w / 2, h * 0.4, w * 0.27, h / 2, 0, h / 2); ctx.bezierCurveTo(-w * 0.27, h / 2, x, h * 0.4, x, h * 0.2); ctx.bezierCurveTo(x, h * 0.02, -w * 0.18, -h * 0.2, 0, y); ctx.closePath(); break;
    case 'bolt': ctx.moveTo(w * 0.12, y); ctx.lineTo(x + w * 0.08, h * 0.06); ctx.lineTo(-w * 0.02, h * 0.06); ctx.lineTo(-w * 0.14, h / 2); ctx.lineTo(w / 2 - w * 0.06, -h * 0.1); ctx.lineTo(w * 0.04, -h * 0.1); ctx.lineTo(w * 0.24, y); ctx.closePath(); break;
    case 'shield': ctx.moveTo(0, y); ctx.lineTo(w / 2, y + h * 0.12); ctx.bezierCurveTo(w / 2, h * 0.15, w * 0.3, h * 0.38, 0, h / 2); ctx.bezierCurveTo(-w * 0.3, h * 0.38, x, h * 0.15, x, y + h * 0.12); ctx.closePath(); break;
    case 'arrow2': ctx.moveTo(x, 0); ctx.lineTo(x + w * 0.26, y); ctx.lineTo(x + w * 0.26, -h * 0.17); ctx.lineTo(w / 2 - w * 0.26, -h * 0.17); ctx.lineTo(w / 2 - w * 0.26, y); ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 - w * 0.26, h / 2); ctx.lineTo(w / 2 - w * 0.26, h * 0.17); ctx.lineTo(x + w * 0.26, h * 0.17); ctx.lineTo(x + w * 0.26, h / 2); ctx.closePath(); break;
    case 'chevron': ctx.moveTo(x, y); ctx.lineTo(w * 0.2, y); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.2, h / 2); ctx.lineTo(x, h / 2); ctx.lineTo(x + w * 0.3, 0); ctx.closePath(); break;
    case 'arrowup': ctx.moveTo(0, y); ctx.lineTo(w / 2, -h * 0.05); ctx.lineTo(w * 0.17, -h * 0.05); ctx.lineTo(w * 0.17, h / 2); ctx.lineTo(-w * 0.17, h / 2); ctx.lineTo(-w * 0.17, -h * 0.05); ctx.lineTo(x, -h * 0.05); ctx.closePath(); break;
    case 'curvearrow': { // a thick arrow bending up and over to the right
      ctx.moveTo(x, h / 2); ctx.bezierCurveTo(x, -h * 0.05, -w * 0.12, -h * 0.22, w * 0.18, -h * 0.22); ctx.lineTo(w * 0.18, y); ctx.lineTo(w / 2, -h * 0.12); ctx.lineTo(w * 0.18, h * 0.24); ctx.lineTo(w * 0.18, -h * 0.02);
      ctx.bezierCurveTo(-w * 0.04, -h * 0.02, x + w * 0.2, h * 0.1, x + w * 0.2, h / 2); ctx.closePath(); break; }
    case 'oval': ctx.ellipse(0, -h * 0.08, w / 2, h * 0.38, 0, Math.PI * 0.62, Math.PI * 0.62 + Math.PI * 1.9); ctx.lineTo(-w * 0.32, h / 2); ctx.closePath(); break;
    case 'callout': ctx.moveTo(x + w * 0.06, y); ctx.lineTo(w / 2 - w * 0.06, y); ctx.quadraticCurveTo(w / 2, y, w / 2, y + h * 0.08); ctx.lineTo(w / 2, h * 0.22); ctx.quadraticCurveTo(w / 2, h * 0.3, w / 2 - w * 0.06, h * 0.3); ctx.lineTo(w * 0.05, h * 0.3); ctx.lineTo(w * 0.3, h / 2); ctx.lineTo(-w * 0.12, h * 0.3); ctx.lineTo(x + w * 0.06, h * 0.3); ctx.quadraticCurveTo(x, h * 0.3, x, h * 0.22); ctx.lineTo(x, y + h * 0.08); ctx.quadraticCurveTo(x, y, x + w * 0.06, y); ctx.closePath(); break;
    case 'shout': { const n = 14; let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? 0.7 + r() * 0.06 : 0.94 + r() * 0.06; ctx[i ? 'lineTo' : 'moveTo']((Math.cos(a) * rr * w) / 2, (Math.sin(a) * rr * h) / 2); } ctx.closePath(); break; }
    case 'ribbon': { // a band with its two tails folded behind it, notched at the ends
      const P2 = (pts) => { pts.forEach(([u, v], i) => ctx[i ? 'lineTo' : 'moveTo'](u * w, v * h)); ctx.closePath(); };
      P2([[-0.38, -0.5], [0.38, -0.5], [0.38, 0.2], [-0.38, 0.2]]);
      P2([[-0.5, -0.2], [-0.3, -0.2], [-0.3, 0.5], [-0.5, 0.5], [-0.42, 0.15]]);
      P2([[0.5, -0.2], [0.42, 0.15], [0.5, 0.5], [0.3, 0.5], [0.3, -0.2]]); break; }
    case 'scroll': { // an unrolled scroll: the sheet and a roll at each end
      ctx.rect(-w * 0.4, -h * 0.36, w * 0.8, h * 0.72);
      ctx.moveTo(-w * 0.32, 0); ctx.ellipse(-w * 0.41, 0, w * 0.09, h / 2, 0, 0, Math.PI * 2);
      ctx.moveTo(w * 0.5, 0); ctx.ellipse(w * 0.41, 0, w * 0.09, h / 2, 0, 0, Math.PI * 2); break; }
    case 'tag': ctx.moveTo(x, y + h * 0.1); ctx.quadraticCurveTo(x, y, x + w * 0.06, y); ctx.lineTo(w * 0.22, y); ctx.lineTo(w / 2, 0); ctx.lineTo(w * 0.22, h / 2); ctx.lineTo(x + w * 0.06, h / 2); ctx.quadraticCurveTo(x, h / 2, x, h / 2 - h * 0.1); ctx.closePath(); { const r = Math.min(w, h) * 0.07; ctx.moveTo(w * 0.2 + r, 0); ctx.ellipse(w * 0.2, 0, r, r, 0, 0, Math.PI * 2, true); } break;
    case 'flag': ctx.moveTo(x, y); ctx.bezierCurveTo(x + w * 0.3, y - h * 0.12, w * 0.2, y + h * 0.16, w / 2, y); ctx.lineTo(w / 2, h * 0.3); ctx.bezierCurveTo(w * 0.2, h * 0.46, x + w * 0.3, h * 0.18, x, h * 0.3); ctx.closePath(); break;
    case 'seal': { const n = 24; for (let i = 0; i <= n * 6; i++) { const a = (i / (n * 6)) * Math.PI * 2 - Math.PI / 2, rr = 0.47 + 0.03 * Math.cos(a * n); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr * w, Math.sin(a) * rr * h); } ctx.closePath(); break; }
    case 'frame': ctx.rect(x, y, w, h); { const t = Math.min(w, h) * 0.12; ctx.moveTo(x + t, y + t); ctx.lineTo(x + t, h / 2 - t); ctx.lineTo(w / 2 - t, h / 2 - t); ctx.lineTo(w / 2 - t, y + t); ctx.closePath(); } break;
    case 'semicircle': ctx.moveTo(x, h / 2); ctx.ellipse(0, h / 2, w / 2, h, 0, Math.PI, 0); ctx.closePath(); break;
    case 'path': pathShape(ctx, P, w, h); break;
    default: ctx.rect(x, y, w, h);
  }
}
function fillStyleOf(ctx, s, w, h) {
  if (s.metal) return metalGradient(ctx, s.metal, -w / 2, -h / 2, w / 2, h / 2);
  // (a gradient across, or with gv straight down: a shade over a photo)
  if (s.g && s.g2 && isFinite(w) && isFinite(h)) { const g = s.gv ? ctx.createLinearGradient(0, -h / 2, 0, h / 2) : s.gh ? ctx.createLinearGradient(-w / 2, 0, w / 2, 0) : ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, s.f || '#ffffff'); g.addColorStop(1, s.g2); return g; }
  return s.f;
}
let musWait = null;
export function drawShape(ctx, s, W, H) {
  const w = s.w * W, h = s.h * H;
  ctx.translate(s.x * W, s.y * H); if (s.rot) ctx.rotate(s.rot); if (s.fx || s.fy) ctx.scale(s.fx ? -1 : 1, s.fy ? -1 : 1);
  ctx.globalAlpha = s.a ?? 1;
  if (s.k === 'glass') { drawGlass(ctx, s, w, h); return; }
  // a table or a chart: drawn from its own words and numbers (hidden while its cells are typed in over it)
  if (s.k === 'table') { if (s.tbl && !HIDE_BLK.has(s.bid)) drawTable(ctx, s.tbl, Math.abs(w), Math.abs(h)); return; }
  if (s.k === 'chart') { if (s.ch) drawChart(ctx, s.ch, Math.abs(w), Math.abs(h)); return; }
  // engraved music (a scale, a worksheet's examples): drawn with the music font, once it is here
  if (s.k === 'mus') {
    if (document.fonts && !document.fonts.check('12px Bravura')) { if (!musWait) musWait = document.fonts.load('40px Bravura').then(() => { musWait = null; onReady && onReady(); }).catch(() => {}); }
    if (s.m) drawMusic(ctx, s.m, w, h, s.f || '#16181d');
    return;
  }
  if (s.k && s.k.startsWith('e:')) { if (s.ds) applyDs(ctx, s.ds, Math.min(Math.abs(w), Math.abs(h))); drawElement(ctx, s.k.slice(2), w, h, fillStyleOf(ctx, s, w, h) || s.lc || '#16181d', s.lw ? s.lw * W : 0, s.lc && s.lw ? s.lc : '', s.ds ? 0 : s.sh); return; }
  // (a square or rounded box can have its corners rounded by s.rr, 0 to 1, as in a design app)
  if (s.rr && (s.k === 'rect' || s.k === 'round')) { ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, (s.rr * Math.min(w, h)) / 2); } else shapePath(ctx, s.k, w, h, s);
  if (s.ds) applyDs(ctx, s.ds, Math.min(w, h) || Math.max(w, h));
  else if (s.sh && s.shd === 'hard') setShadow(ctx, 'hard', Math.min(w, h));
  else if (s.sh) { ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = Math.min(w, h) * 0.08; ctx.shadowOffsetY = Math.min(w, h) * 0.03; }
  // (an open path is never filled; an outline alone casts the shadow when nothing is filled)
  const filled = !!s.f && s.k !== 'line' && !(s.k === 'path' && !s.cl);
  if (filled) { ctx.fillStyle = fillStyleOf(ctx, s, w, h); ctx.fill(); }
  if (filled || !s.ds) ctx.shadowColor = 'transparent';
  if (s.lc && (s.lw || s.k === 'line')) { ctx.strokeStyle = s.lc; ctx.lineWidth = Math.max(1, (s.lw || 0.004) * W); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  if (s.k === 'line' && s.ah) { // arrow head on a line
    const L = w / 2, hw = Math.max(4, (s.lw || 0.004) * W * 3.2);
    ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(L - hw * 1.6, -hw); ctx.lineTo(L - hw * 1.6, hw); ctx.closePath(); ctx.fillStyle = s.lc; ctx.fill();
  }
}

// Frosted glass: whatever is under the card shows through, softly blurred, with a light tint,
// a bright edge and a soft shadow.
const glassScratch = [document.createElement('canvas'), document.createElement('canvas'), document.createElement('canvas')];
const rimLayer = { c: document.createElement('canvas'), m: document.createElement('canvas') };
let canFilter = null;
function filterWorks() {
  if (window.__glassNoFilter) return false;
  if (canFilter !== null) return canFilter;
  try { const g = document.createElement('canvas').getContext('2d'); g.filter = 'blur(2px)'; canFilter = g.filter === 'blur(2px)'; } catch { canFilter = false; }
  return canFilter;
}
// A soft blur of part of a canvas, smooth at any size (no blocks): the browser's own blur where it
// has one (with the colours made a little livelier, as glass does), otherwise made smaller just as
// far as the blur needs and grown back step by step.
function blurRegion(cv, x0, y0, bw, bh, rad) {
  const [c1, c2, c3] = glassScratch;
  const pad = Math.ceil(rad * 2.5);
  const sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad);
  const ex = Math.min(cv.width, x0 + bw + pad), ey = Math.min(cv.height, y0 + bh + pad);
  const sw = ex - sx, sh = ey - sy;
  if (filterWorks()) {
    // (full size for a light blur; a heavy one can be worked out smaller)
    const q = rad > 14 ? 0.5 : 1;
    c1.width = Math.max(2, Math.round(sw * q)); c1.height = Math.max(2, Math.round(sh * q));
    const g1 = c1.getContext('2d'); g1.clearRect(0, 0, c1.width, c1.height);
    g1.drawImage(cv, sx, sy, sw, sh, 0, 0, c1.width, c1.height);
    c2.width = c1.width; c2.height = c1.height;
    const g2 = c2.getContext('2d'); g2.clearRect(0, 0, c2.width, c2.height);
    g2.filter = `blur(${(rad * q).toFixed(1)}px) saturate(1.45) brightness(1.06)`; g2.drawImage(c1, 0, 0); g2.filter = 'none';
    return { img: c2, sx: (x0 - sx) * q, sy: (y0 - sy) * q, sw: bw * q, sh: bh * q, full: c1, fq: q, fsx: (x0 - sx) * q, fsy: (y0 - sy) * q };
  }
  // halve until the blur is reached, then double back up: each step a gentle box filter
  let src = cv, cw = sw, ch = sh, ox = sx, oy = sy;
  const target = Math.max(6, Math.min(sw, sh) / Math.max(2, rad / 1.2));
  let flip = 0;
  while (Math.min(cw, ch) / 2 >= target) {
    const c = flip ? c2 : c1; flip ^= 1;
    const nw = Math.max(2, Math.round(cw / 2)), nh = Math.max(2, Math.round(ch / 2));
    const tmp = c === src ? c3 : c;
    tmp.width = nw; tmp.height = nh; const g = tmp.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.clearRect(0, 0, nw, nh); g.drawImage(src, ox, oy, cw, ch, 0, 0, nw, nh);
    src = tmp; cw = nw; ch = nh; ox = 0; oy = 0;
  }
  let gw = cw, gh = ch, cur = src;
  const goal = Math.max(gw, Math.round(sw / 2));
  while (gw * 2 <= goal) {
    const c = cur === c1 ? c2 : cur === c2 ? c3 : c1;
    c.width = gw * 2; c.height = gh * 2; const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(cur, 0, 0, gw, gh, 0, 0, gw * 2, gh * 2);
    cur = c; gw *= 2; gh *= 2;
  }
  const k = gw / sw;
  return { img: cur, sx: (x0 - sx) * k, sy: (y0 - sy) * k, sw: bw * k, sh: bh * k };
}
// Liquid glass: what is under the card shows through clearly, a little softened and livelier, bent
// at the rim like the edge of a lens, with light catching the top edge and a soft shadow.
// (s.blur: 0 clear .. 1 frosted; the old frosted look is s.frost)
function drawGlass(ctx, s, w, h) {
  const r = Math.min(w, h) * 0.1, a = s.a ?? 1, m = Math.min(w, h);
  const T = ctx.getTransform(), cv = ctx.canvas;
  const scale = Math.hypot(T.a, T.b) || 1;
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]);
  const x0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[0])))), y0 = Math.max(0, Math.floor(Math.min(...pts.map((q) => q[1]))));
  const x1 = Math.min(cv.width, Math.ceil(Math.max(...pts.map((q) => q[0])))), y1 = Math.min(cv.height, Math.ceil(Math.max(...pts.map((q) => q[1]))));
  const frost = s.frost ? 1 : s.blur ?? 0.25;
  const rad = Math.max(2, m * scale * (0.012 + frost * 0.06));
  let blurred = null;
  if (x1 - x0 > 4 && y1 - y0 > 4) {
    try { blurred = { ...blurRegion(cv, x0, y0, x1 - x0, y1 - y0, rad), bw: x1 - x0, bh: y1 - y0 }; } catch { blurred = null; }
  }
  const path = () => { ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); };
  // the shadow under it
  ctx.save(); path();
  ctx.shadowColor = 'rgba(20,24,35,.22)'; ctx.shadowBlur = m * 0.09; ctx.shadowOffsetY = m * 0.03;
  ctx.globalAlpha = a; ctx.fillStyle = '#f7f8fa'; ctx.fill(); ctx.restore();
  if (blurred) {
    // the middle: what is behind, softened
    ctx.save(); path(); ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(blurred.img, blurred.sx, blurred.sy, blurred.sw, blurred.sh, x0, y0, blurred.bw, blurred.bh);
    ctx.restore();
    // the rim: the same, drawn a little larger from the middle, fading in towards the edge (a lens)
    const bw = x1 - x0, bh = y1 - y0, band = Math.min(m * scale * 0.1, 46);
    if (band > 3 && bw > band * 3 && bh > band * 3) {
      const L = rimLayer.c, M = rimLayer.m;
      L.width = bw; L.height = bh; M.width = bw; M.height = bh;
      const lg = L.getContext('2d'), mg = M.getContext('2d');
      const k = 1 + (band * 2.4) / Math.max(bw, bh);
      lg.save(); lg.translate(bw / 2, bh / 2); lg.scale(k, k); lg.translate(-bw / 2, -bh / 2);
      lg.imageSmoothingQuality = 'high'; lg.drawImage(blurred.img, blurred.sx, blurred.sy, blurred.sw, blurred.sh, 0, 0, bw, bh); lg.restore();
      // the mask: the whole card, less its middle with a soft edge (a blurred shadow, cut out)
      const rr2 = Math.min(bw, bh) * 0.1;
      mg.clearRect(0, 0, bw, bh); mg.fillStyle = '#fff'; mg.beginPath(); mg.roundRect(0, 0, bw, bh, rr2); mg.fill();
      mg.globalCompositeOperation = 'destination-out';
      mg.shadowColor = '#000'; mg.shadowBlur = band * 0.9; mg.shadowOffsetX = bw * 4;
      mg.beginPath(); mg.roundRect(band - bw * 4, band, bw - band * 2, bh - band * 2, Math.max(0, rr2 - band)); mg.fill();
      mg.globalCompositeOperation = 'source-over'; mg.shadowColor = 'transparent';
      lg.globalCompositeOperation = 'destination-in'; lg.drawImage(M, 0, 0); lg.globalCompositeOperation = 'source-over';
      ctx.save(); path(); ctx.clip(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(L, x0, y0); ctx.restore();
    }
  }
  ctx.save(); path();
  // a light tint (the colour chosen for the glass)
  ctx.globalAlpha = a * (0.1 + frost * 0.18); ctx.fillStyle = s.f || '#ffffff'; ctx.fill();
  // light on the glass: brighter at the top, a sheen across
  const sh = ctx.createLinearGradient(0, -h / 2, 0, h / 2); sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(0.45, 'rgba(255,255,255,.04)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = a; ctx.fillStyle = sh; ctx.fill();
  // the edge: bright where the light catches it (top left), darker opposite
  const eg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  eg.addColorStop(0, 'rgba(255,255,255,.95)'); eg.addColorStop(0.35, 'rgba(255,255,255,.35)'); eg.addColorStop(0.65, 'rgba(255,255,255,.25)'); eg.addColorStop(1, 'rgba(255,255,255,.75)');
  ctx.strokeStyle = eg; ctx.lineWidth = Math.max(1, m * 0.008); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-w / 2 + m * 0.012, -h / 2 + m * 0.012, w - m * 0.024, h - m * 0.024, Math.max(0, r - m * 0.012));
  ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = Math.max(1, m * 0.006); ctx.stroke();
  ctx.restore();
}

// ---------- page backgrounds ----------
export const BACKGROUNDS = [
  ['#ffffff', ''], ['#fbf6ea', ''], ['#fdeef0', ''], ['#eaf4ec', ''], ['#e9f0fb', ''], ['#f1ecfa', ''], ['#fff6d6', ''], ['#1d2233', ''],
  ['#fde2e4', '#e2ece9'], ['#fff1c1', '#ffd6e0'], ['#d6e8ff', '#e9ddff'], ['#e3f2e1', '#fdf6e3'], ['#0f2027', '#2c5364'], ['#ffecd2', '#fcb69f'],
];
export const BG_PATTERNS = [['', 'Plain'], ['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Lines'], ['stripes', 'Stripes'], ['staves', 'Staves'], ['grain', 'Paper grain']];
// a fine grain, as on printed paper (the same every time; one small tile, repeated)
const grainTiles = {};
function grainTile(dark) {
  if (grainTiles[dark]) return grainTiles[dark];
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160), a = d.data;
  let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < a.length; i += 4) { const v = r(), lt = dark ? v > 0.5 : v > 0.62; a[i] = a[i + 1] = a[i + 2] = lt ? 255 : 0; a[i + 3] = Math.round((dark ? 6 : 5) + r() * (dark ? 12 : 11)); }
  g.putImageData(d, 0, 0); grainTiles[dark] = c; return c;
}
export function drawBackground(ctx, s, W, H) {
  if (s.c2) { const g = ctx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, s.c); g.addColorStop(1, s.c2); ctx.fillStyle = g; } else ctx.fillStyle = s.c;
  ctx.globalAlpha = s.a ?? 1; ctx.fillRect(0, 0, W, H);
  const dark = /^#([0-4])/.test(s.c || '');
  ctx.fillStyle = ctx.strokeStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(30,40,70,.12)';
  const step = W / 28;
  if (s.pb) { /* (the writing paper in a box: below) */ }
  else if (s.pat === 'dots') for (let y = step; y < H; y += step) for (let x = step; x < W; x += step) { ctx.beginPath(); ctx.arc(x, y, Math.max(1, W / 700), 0, Math.PI * 2); ctx.fill(); }
  else if (s.pat === 'grid') { ctx.lineWidth = Math.max(1, W / 1400); for (let x = step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  else if (s.pat === 'lines') { ctx.lineWidth = Math.max(1, W / 1200); for (let y = step * 3; y < H - step; y += step * 1.2) { ctx.beginPath(); ctx.moveTo(W * 0.06, y); ctx.lineTo(W * 0.94, y); ctx.stroke(); } }
  else if (s.pat === 'stripes') { ctx.lineWidth = step * 0.5; for (let x = -H; x < W; x += step * 1.6) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); } }
  else if (s.pat === 'grain') { const P = ctx.createPattern(grainTile(dark ? 1 : 0), 'repeat'); if (P) { ctx.save(); ctx.fillStyle = P; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
  else if (s.pat === 'staves') { ctx.lineWidth = Math.max(1, W / 1100); const sp = W / 110; for (let y = H * 0.1; y < H * 0.92; y += sp * 11) for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(W * 0.07, y + k * sp); ctx.lineTo(W * 0.93, y + k * sp); ctx.stroke(); } }
  if (s.pb) paperInBox(ctx, s, W, H, dark);
  ctx.globalAlpha = 1;
}
// The writing paper of a design's further pages: lines, squares, dots, staves… inside the design's
// frame (s.pb: the box, as parts of the page), in its own colour (s.pc). Part of the page itself —
// never moved, chosen or rubbed out by mistake. The squares are true squares, the box filled with
// whole ones and centred in it.
function paperInBox(ctx, s, W, H, dark) {
  const [bx0, by0, bx1, by1] = s.pb, X0 = bx0 * W, Y0 = by0 * H, X1 = bx1 * W, Y1 = by1 * H, BW = X1 - X0, BH = Y1 - Y0;
  const col = s.pc || (dark ? 'rgba(255,255,255,.22)' : 'rgba(40,60,110,.22)');
  const strong = s.pc2 || col;
  const thin = Math.max(1, W / 1500), mid = Math.max(1, W / 900);
  ctx.save(); ctx.globalAlpha = 1; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineCap = 'butt';
  const hl = (x0, x1, y, lw, c = col) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, Math.round(y) + 0.5); ctx.lineTo(x1, Math.round(y) + 0.5); ctx.stroke(); };
  const vl = (x, y0, y1, lw, c = col) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, y0); ctx.lineTo(Math.round(x) + 0.5, y1); ctx.stroke(); };
  const cell = W / 38;   // (about 5 mm on an A4 page)
  const grid = (c, every) => {
    const nx = Math.floor(BW / c), ny = Math.floor(BH / c), ox = X0 + (BW - nx * c) / 2, oy = Y0 + (BH - ny * c) / 2;
    for (let i = 0; i <= nx; i++) vl(ox + i * c, oy, oy + ny * c, every && i % every === 0 ? mid : thin, every && i % every === 0 ? strong : col);
    for (let j = 0; j <= ny; j++) hl(ox, ox + nx * c, oy + j * c, every && j % every === 0 ? mid : thin, every && j % every === 0 ? strong : col);
  };
  const ruled = (x0, x1, gap) => { for (let y = Y0 + gap; y <= Y1 + 0.5; y += gap) hl(x0, x1, y, thin); };
  const gapL = W / 26;   // (about 8 mm)
  switch (s.pat) {
    case 'squares': grid(cell, 0); break;
    case 'graph': grid(W / 76, 5); break;
    case 'dotgrid': { const nx = Math.floor(BW / cell), ny = Math.floor(BH / cell), ox = X0 + (BW - nx * cell) / 2, oy = Y0 + (BH - ny * cell) / 2, r = Math.max(1, W / 650);
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { ctx.beginPath(); ctx.arc(ox + i * cell, oy + j * cell, r, 0, Math.PI * 2); ctx.fill(); } break; }
    case 'lines': ruled(X0, X1, gapL); break;
    case 'columns': { const g = BW * 0.06, w = (BW - g) / 2; ruled(X0, X0 + w, gapL); ruled(X0 + w + g, X1, gapL); break; }
    case 'cornell': { const cx = X0 + BW * 0.3, sy = Y1 - BH * 0.2; for (let y = Y0 + gapL; y < sy - gapL * 0.4; y += gapL) hl(cx + W * 0.01, X1, y, thin);
      vl(cx, Y0, sy, mid, strong); hl(X0, X1, sy, mid, strong); for (let y = sy + gapL; y <= Y1 + 0.5; y += gapL) hl(X0, X1, y, thin); break; }
    case 'todo': { const b = gapL * 0.5; for (let y = Y0 + gapL; y <= Y1 + 0.5; y += gapL * 1.15) { ctx.lineWidth = mid; ctx.strokeStyle = strong; ctx.strokeRect(Math.round(X0) + 0.5, Math.round(y - b * 1.15) + 0.5, b, b); hl(X0 + b * 1.8, X1, y, thin); } break; }
    case 'staves': { const sp = W / 120, block = sp * 4, gap = sp * 7.5, n = Math.max(1, Math.floor((BH + gap) / (block + gap))), oy = Y0 + (BH - (n * block + (n - 1) * gap)) / 2;
      for (let k = 0; k < n; k++) for (let l = 0; l < 5; l++) hl(X0, X1, oy + k * (block + gap) + l * sp, Math.max(1, W / 1000), strong); break; }
    case 'music': { const sp = W / 120, block = sp * 4, gapS = gapL; const y0 = Y0 + BH * 0.02; let y = y0; let k = 0;
      while (y + block <= Y1) { for (let l = 0; l < 5; l++) hl(X0, X1, y + l * sp, Math.max(1, W / 1000), strong); y += block + gapS * 0.8; for (let m = 0; m < 2 && y <= Y1; m++, y += gapS) hl(X0, X1, y, thin); y += gapS * 0.3; k++; } break; }
    default: break;
  }
  ctx.restore();
}

// ---------- photo looks (one tap) and photo shapes ----------
export const PHOTO_FILTERS = [
  ['none', 'Original', { b: 0, c: 0, s: 0, w: 0, bw: 0 }], ['vivid', 'Vivid', { b: 0.04, c: 0.18, s: 0.35, w: 0, bw: 0 }],
  ['warm', 'Warm', { b: 0.03, c: 0.06, s: 0.08, w: 0.45, bw: 0 }], ['cool', 'Cool', { b: 0, c: 0.08, s: 0, w: -0.45, bw: 0 }],
  ['vintage', 'Vintage', { b: 0.06, c: -0.15, s: -0.35, w: 0.35, bw: 0 }], ['mono', 'Mono', { b: 0, c: 0.15, s: 0, w: 0, bw: 1 }],
  ['soft', 'Soft', { b: 0.1, c: -0.22, s: -0.1, w: 0.1, bw: 0 }], ['drama', 'Drama', { b: -0.08, c: 0.4, s: 0.1, w: 0, bw: 0 }],
];
export const PHOTO_SHAPES = [['', 'Square'], ['circle', 'Circle'], ['round', 'Rounded'], ['arch', 'Arch'], ['heart', 'Heart'], ['star', 'Star'], ['hexagon', 'Hexagon'], ['blob', 'Blob'], ['flower', 'Flower'], ['squircle', 'Soft square'], ['stamp', 'Postage stamp'], ['diamond', 'Diamond'], ['bars', 'Stripes'], ['word', 'Inside a word']];
export const WORD_FONTS = [['anton', 'Anton'], ['playfair', 'Playfair'], ['condensed', 'Poster'], ['futura', 'Futura'], ['display', 'Didot'], ['rockwell', 'Slab'], ['script', 'Script'], ['round', 'Rounded']];
