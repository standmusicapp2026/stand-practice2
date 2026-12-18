// Apple Pencil markings. Strokes are stored in page-relative coordinates (0..1) so they stay
// in place at any zoom. Item types:
//   pen / hl    freehand strokes rendered with perfect-freehand
//   stamp       a music symbol or text placed at a point
//   white       a whiteout brush stroke (covers the printed score with paper colour)
//   mask        a precise whiteout of printed shapes found by the smart eraser
import { getStroke } from '../vendor/perfect-freehand.mjs';
import { db } from './db.js';
import { strokeOptions, paintKind, drawNib, drawPicture, drawTextBox, tbHeight, setAssetReady, PEN_WIDTH, drawTape, tapeBounds, tapeHit, drawShape, drawBackground, loadWebFonts } from './inkx.js';
export { preloadAssets } from './inkx.js';

export const COLORS = ['#16181d', '#5b616e', '#d12f2f', '#ea7a17', '#e6b800', '#2f9e55', '#0f8f8f', '#2b6fd6', '#1f3a8f', '#7b3fc4', '#d23c8f', '#7a4b2a'];

// SMuFL code points (Bravura)
const G = { p: '', m: '', f: '', s: '', z: '', r: '' };
export const STAMPS = [
  { k: 'pp', label: G.p + G.p, font: 'music' }, { k: 'p', label: G.p, font: 'music' }, { k: 'mp', label: G.m + G.p, font: 'music' },
  { k: 'mf', label: G.m + G.f, font: 'music' }, { k: 'f', label: G.f, font: 'music' }, { k: 'ff', label: G.f + G.f, font: 'music' },
  { k: 'sfz', label: G.s + G.f + G.z, font: 'music' }, { k: 'fp', label: G.f + G.p, font: 'music' },
  { k: 'cresc', label: '<', font: 'shape' }, { k: 'dim', label: '>', font: 'shape' },
  { k: 'down', label: '', font: 'music' }, { k: 'up', label: '', font: 'music' },
  { k: 'fermata', label: '', font: 'music' }, { k: 'breath', label: '', font: 'music' }, { k: 'tick', label: '', font: 'music' }, { k: 'caesura', label: '', font: 'music' },
  { k: 'accent', label: '', font: 'music' }, { k: 'tenuto', label: '', font: 'music' }, { k: 'stacc', label: '', font: 'music' }, { k: 'harm', label: '', font: 'music' },
  { k: 'sharp', label: '', font: 'music' }, { k: 'flat', label: '', font: 'music' }, { k: 'natural', label: '', font: 'music' },
  { k: '0', label: '0', font: 'finger' }, { k: '1', label: '1', font: 'finger' }, { k: '2', label: '2', font: 'finger' }, { k: '3', label: '3', font: 'finger' }, { k: '4', label: '4', font: 'finger' },
  { k: 'I', label: 'I', font: 'roman' }, { k: 'II', label: 'II', font: 'roman' }, { k: 'III', label: 'III', font: 'roman' }, { k: 'IV', label: 'IV', font: 'roman' },
  { k: 'rit', label: 'rit.', font: 'text' }, { k: 'atempo', label: 'a tempo', font: 'text' }, { k: 'pizz', label: 'pizz.', font: 'text' }, { k: 'arco', label: 'arco', font: 'text' },
  { k: 'slur', label: '⌒', font: 'shape' },
  { k: 'glasses', label: '👓', font: 'emoji' }, { k: 'circle', label: '○', font: 'shape' }, { k: 'box', label: '▢', font: 'shape' },
];
const STAMP_BY_KEY = Object.fromEntries(STAMPS.map((s) => [s.k, s]));

let fontReady = null;
export function loadMusicFont() {
  // (with the typefaces that come with Stand, which the layouts are set in)
  if (!fontReady) fontReady = document.fonts ? Promise.all([document.fonts.load('40px Bravura').catch(() => {}), loadWebFonts()]) : Promise.resolve();
  return fontReady;
}

let paperColor = '#ffffff';
export function setPaperColor(c) { paperColor = c; }

// Accept strokes saved by older versions of the app.
function normalise(s) {
  if (s.t) return s;
  return { t: s.tool === 'hl' ? 'hl' : 'pen', c: s.color, a: s.tool === 'hl' ? 0.35 : 1, s: s.tool === 'hl' ? 0.018 : 0.0034, p: s.pts };
}

function outlinePath(ctx, pts) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  ctx.closePath();
}

// Light smoothing of the raw pointer samples: removes the small zig-zags of fast, coalesced
// Pencil events while keeping corners.
function smoothPoints(pts) {
  if (pts.length < 4) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    out.push([(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, (a[2] + 2 * b[2] + c[2]) / 4]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const maskImages = new Map();
let onMaskReady = null;
export function setMaskReadyHandler(fn) { onMaskReady = fn; setAssetReady(fn); }
function maskImage(src) {
  let m = maskImages.get(src);
  if (!m) {
    m = { img: new Image(), ready: false };
    m.img.onload = () => { m.ready = true; onMaskReady && onMaskReady(); };
    m.img.src = src;
    maskImages.set(src, m);
  }
  return m;
}
// every whiteout of these markings loaded, so they are drawn (an export, a picture of the page)
export function preloadMasks(items) {
  // (never waits for ever: a picture that will not load is left out after a moment)
  return Promise.all(items.filter((s) => s && s.t === 'mask' && s.d).map((s) => { const m = maskImage(s.d); return m.ready ? null : new Promise((res) => { const done = () => res(); m.img.addEventListener('load', done, { once: true }); m.img.addEventListener('error', done, { once: true }); setTimeout(done, 3000); if (m.img.complete) { m.ready = !!m.img.naturalWidth; res(); } }); }));
}
let tintCanvas = null;

// Passages: a marked part of the music (any instrument). The kind sets the colour.
// ---------- layers of markings ----------
// A marking may belong to a named layer ('ly': e.g. notes taken while listening to someone play).
// Markings with no layer are the player's own. A hidden layer is not drawn anywhere (page, export,
// thumbnails, the iPhone) and cannot be touched, erased or selected until it is shown again.
let hidLy = new Set(), activeLy = '';
export function setHiddenLayers(ids) { hidLy = new Set(ids || []); }
export function setActiveLayer(id) { activeLy = id || ''; }
// (the passages' boxes on the music: shown, or put away — the passages themselves stay)
let passShown = true;
export function setPassagesShown(on) { passShown = on !== false; }
// ('~mine' in the hidden set: your own markings — those in no named set — are not shown either, the
// passages and notes aside: a score seen with only another set of markings)
export const isHiddenItem = (s) => !!(s && (s.ly ? hidLy.has(s.ly) : (hidLy.has('~mine') && s.t !== 'passage' && s.t !== 'note')));
const tagNew = (s) => { if (activeLy && s && !('ly' in s) && s.t !== 'passage' && s.t !== 'bg') s.ly = activeLy; return s; };
export const PASSAGE_KINDS = {
  melodic: { label: 'Melodic', color: '#2b6fd6' },
  technical: { label: 'Technical', color: '#d12f2f' },
  shift: { label: 'Shift', color: '#7b3fc4' },
  rhythm: { label: 'Rhythm', color: '#0f8f8f' },
  bowing: { label: 'Bowing & breath', color: '#ea7a17' },
};
// a passage is a light frame: a faint tint and a thin line a little outside the music, its name a
// small see-through tag sitting on the top line, so nothing in it or around it is hidden
function drawPassage(ctx, s, W, H) {
  const c = (PASSAGE_KINDS[s.kind] || PASSAGE_KINDS.melodic).color;
  const pad = Math.max(2, W / 400);
  const x = Math.min(s.x0, s.x1) * W - pad, y = Math.min(s.y0, s.y1) * H - pad;
  const w = Math.abs(s.x1 - s.x0) * W + pad * 2, h = Math.abs(s.y1 - s.y0) * H + pad * 2;
  ctx.globalAlpha = 1;
  ctx.fillStyle = c + '0a';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, W / 1100);
  ctx.setLineDash([]); ctx.stroke();
  const label = (s.name || PASSAGE_KINDS[s.kind]?.label || 'Passage').slice(0, 28);
  const fs = Math.max(10, Math.round(W / 110));
  ctx.font = `600 ${fs}px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif`;
  const tw = ctx.measureText(label).width + fs * 0.9, th = fs * 1.25;
  const lx = x + Math.min(10, w * 0.05), ly = y - th / 2;
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.roundRect(lx, ly, tw, th, th / 2); ctx.fill();
  ctx.fillStyle = c + '1f'; ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = c; ctx.textBaseline = 'middle';
  ctx.fillText(label, lx + fs * 0.45, ly + th / 2 + 0.5);
}

export function drawItem(ctx, s, W, H, live) {
  if (isHiddenItem(s) || s.t === 'note') return;   // (notes are cards over the page, never drawn into it)
  ctx.save();
  if (s.t === 'passage') { if (passShown) drawPassage(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'stamp') { drawStamp(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'mask') {
    const m = maskImage(s.d);
    if (m.ready) {
      const w = Math.max(1, Math.round(s.w * W)), h = Math.max(1, Math.round(s.h * H));
      if (!tintCanvas) tintCanvas = document.createElement('canvas');
      tintCanvas.width = w; tintCanvas.height = h;
      const t = tintCanvas.getContext('2d');
      t.clearRect(0, 0, w, h);
      t.imageSmoothingEnabled = true;
      t.drawImage(m.img, 0, 0, w, h);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = paperColor; t.fillRect(0, 0, w, h);
      ctx.drawImage(tintCanvas, Math.round(s.x * W), Math.round(s.y * H));
    }
    ctx.restore();
    return;
  }
  if (s.t === 'img') { drawPicture(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'tb') { drawTextBox(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'tape') { drawTape(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'shape') { drawShape(ctx, s, W, H); ctx.restore(); return; }
  if (s.t === 'bg') { drawBackground(ctx, s, W, H); ctx.restore(); return; }
  const raw = s.p.map((p) => [p[0] * W, p[1] * H, p[2] ?? 0.5]);
  if (!raw.length) { ctx.restore(); return; }
  const kind = s.t === 'pen' ? s.pk || 'fountain' : null;
  const pts = s.t === 'pen' && !s.sh ? smoothPoints(raw) : raw;
  const size = Math.max(1, s.s * W);
  const hasPressure = s.t === 'pen' && pts.some((p) => Math.abs(p[2] - 0.5) > 0.01);
  if (kind === 'calli') { drawNib(ctx, pts, size, s.c, s.a ?? 1); ctx.restore(); return; }
  let opts;
  if (s.t === 'pen') {
    opts = strokeOptions(kind, size, hasPressure, live, s.pv);
    if (s.sh) { opts.smoothing = 0.2; opts.streamline = 0; opts.thinning = Math.min(opts.thinning, 0.2); opts.simulatePressure = false; }
  } else {
    opts = { size, thinning: 0, smoothing: 0.62, streamline: 0.55, simulatePressure: false, easing: (t) => t, start: { cap: true, taper: 0 }, end: { cap: true, taper: 0 }, last: !live };
  }
  // (an end where the eraser cut the line: straight, as a real eraser leaves it)
  if (s.ca) opts.start = { cap: false, taper: 0 };
  if (s.cb) opts.end = { cap: false, taper: 0 };
  const outline = getStroke(pts, opts);
  if (s.t === 'pen') {
    // a neat shape can be filled with a light wash of its colour
    if (s.sh && s.fill && pts.length > 2) { ctx.save(); ctx.globalAlpha = (s.a ?? 1) * 0.22; ctx.fillStyle = s.c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill(); ctx.restore(); }
    paintKind(ctx, kind, s.c, s.a ?? 1, () => outlinePath(ctx, outline), size, pts, W / 1200, s.pv); ctx.restore(); return;
  }
  ctx.fillStyle = s.t === 'white' ? paperColor : s.c;
  ctx.globalAlpha = s.t === 'white' ? 1 : (s.a ?? 1);
  if (s.t === 'hl') ctx.globalCompositeOperation = 'multiply';
  outlinePath(ctx, outline);
  ctx.fill();
  ctx.restore();
}

function drawStamp(ctx, s, W, H) {
  const def = s.k === 'txt' ? { label: s.txt || '', font: 'words' } : s.k === 'emo' ? { label: s.e || '⭐', font: 'emoji' } : s.k === 'mus' ? { label: s.e || '', font: 'music' } : STAMP_BY_KEY[s.k] || { label: s.k, font: 'finger' };
  const size = s.s * W;
  const x = s.x * W, y = s.y * H;
  ctx.fillStyle = s.c; ctx.strokeStyle = s.c; ctx.globalAlpha = s.a ?? 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (def.font === 'words') {
    ctx.font = textFont(size, s.b);
    ctx.textAlign = s.al === 'l' ? 'left' : 'center';
    if (s.bg) {   // a paper box behind the words, for when they cannot sit clear of the notes
      const w = ctx.measureText(def.label).width, pad = size * 0.14;
      ctx.save();
      ctx.globalAlpha = 0.92; ctx.fillStyle = '#fff';
      ctx.fillRect(s.al === 'l' ? x - pad : x - w / 2 - pad, y - size * 0.55, w + pad * 2, size * 1.1);
      ctx.restore();
    }
    ctx.fillText(def.label, x, y);
  } else if (def.font === 'music') {
    ctx.font = `${size * 1.6}px Bravura`;
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(def.label);
    const asc = m.actualBoundingBoxAscent || size * 0.6, desc = m.actualBoundingBoxDescent || 0;
    ctx.fillText(def.label, x, y + (asc - desc) / 2);
  } else if (def.font === 'finger') {
    ctx.font = `700 ${size}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
    ctx.fillText(def.label, x, y);
  } else if (def.font === 'roman') {
    ctx.font = `600 ${size * 0.9}px "Times New Roman", Georgia, serif`;
    ctx.fillText(def.label, x, y);
  } else if (def.font === 'text') {
    ctx.font = `italic 600 ${size * 0.8}px "Times New Roman", Georgia, serif`;
    ctx.fillText(def.label, x, y);
  } else if (def.font === 'emoji') {
    ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.fillText(def.label, x, y);
  } else {
    ctx.lineWidth = Math.max(1.5, size * 0.07); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (s.k === 'cresc' || s.k === 'dim') {
      const L = size * 2.6, h = size * 0.38;
      if (s.k === 'cresc') { ctx.moveTo(x + L / 2, y - h); ctx.lineTo(x - L / 2, y); ctx.lineTo(x + L / 2, y + h); }
      else { ctx.moveTo(x - L / 2, y - h); ctx.lineTo(x + L / 2, y); ctx.lineTo(x - L / 2, y + h); }
    } else if (s.k === 'circle') ctx.arc(x, y, size * 0.7, 0, Math.PI * 2);
    else if (s.k === 'box') { const r = size * 0.7; ctx.rect(x - r * 1.4, y - r, r * 2.8, r * 2); }
    ctx.stroke();
  }
}

// Words typed with the text tool: the italic serif used for expression marks in printed music.
export const textFont = (size, bold) => `italic ${bold ? 700 : 500} ${size * 0.78}px "Times New Roman", Georgia, serif`;
let measureCtx = null;
function textHalfWidth(s) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = textFont(100, s.b);
  return (measureCtx.measureText(s.txt || '').width / 100) * s.s / 2;
}

// ---------- geometry helpers (selection, eraser) ----------
export function itemBounds(s) {
  if (s.t === 'note') return { x0: s.x, y0: s.y, x1: s.x + 0.04, y1: s.y + 0.03 };
  if (s.t === 'passage') return { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 };
  if (s.t === 'stamp' && s.k === 'txt') {
    const hw = textHalfWidth(s) + s.s * 0.15, hh = s.s * 0.55;
    const cx = s.al === 'l' ? s.x + hw - s.s * 0.15 : s.x;   // words that start at the tap run to the right
    return { x0: cx - hw, y0: s.y - hh, x1: cx + hw, y1: s.y + hh };
  }
  if (s.t === 'stamp') { const r = s.s * 1.2; return { x0: s.x - r, y0: s.y - r * 0.8, x1: s.x + r, y1: s.y + r * 0.8 }; }
  if (s.t === 'mask') return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
  if (s.t === 'img') {
    // a white border or instant-photo frame is part of what you select
    const m = Math.min(s.w, s.h * 1.414), pad = s.fr === 'white' || s.fr === 'polaroid' ? m * 0.045 : 0, bot = s.fr === 'polaroid' ? m * 0.2 : pad;
    if (!pad) return rotBounds(s.x, s.y, s.w, s.h, s.rot || 0);
    const dy = (bot - pad) / 2 / 1.414, c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
    return rotBounds(s.x - sn * dy * 1.414, s.y + c * dy, s.w + pad * 2, s.h + (pad + bot) / 1.414, s.rot || 0);
  }
  if (s.t === 'tb') { const h = s.h || 0.04; return s.rot ? rotBounds(s.x + s.w / 2, s.y + h / 2, s.w, h, s.rot) : { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + h }; }
  if (s.t === 'tape') return tapeBounds(s);
  if (s.t === 'shape') return rotBounds(s.x, s.y, s.w, s.h, s.rot || 0);
  if (s.t === 'bg') return { x0: 0, y0: 0, x1: 1, y1: 1 };
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const p of s.p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  const r = s.s / 2;
  return { x0: x0 - r, y0: y0 - r, x1: x1 + r, y1: y1 + r };
}
// the box around a rotated rectangle given by its centre (page fractions; the page is about 1:1.41)
function rotBounds(cx, cy, w, h, rot) {
  if (!rot) return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
  const A = 1.414, c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const hw = (w / 2) * c + (h * A / 2) * s, hh = ((w / 2) * s) / A + (h / 2) * c;
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}
// the height of a text box at the shape of the page
export function measureTextBox(s, W = 1000, H = 1414) { return { ...s, h: +tbHeight(s, W, H).toFixed(5) }; }
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// Items mostly inside a lasso polygon (page coordinates).
export function itemsInLasso(items, poly) {
  const sel = [];
  items.forEach((s, i) => {
    if (s.t === 'passage' || s.t === 'note' || isHiddenItem(s)) return;
    if (s.t === 'stamp') { if (inPoly(s.x, s.y, poly)) sel.push(i); return; }
    if (s.t === 'mask') { if (inPoly(s.x + s.w / 2, s.y + s.h / 2, poly)) sel.push(i); return; }
    if (s.t === 'bg' || s.lock) return;
    if (s.t === 'shape') { if (inPoly(s.x, s.y, poly)) sel.push(i); return; }
    if (s.t === 'tape') { if (inPoly((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, poly)) sel.push(i); return; }
    if (s.t === 'img' || s.t === 'tb') { const b = itemBounds(s); if (inPoly((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, poly)) sel.push(i); return; }
    let n = 0; for (const p of s.p) if (inPoly(p[0], p[1], poly)) n++;
    if (n >= Math.max(1, s.p.length * 0.5)) sel.push(i);
  });
  return sel;
}
// Move and scale an item about an origin (page coordinates).
export function transformItem(s, dx, dy, k, ox, oy) {
  const tx = (x) => ox + (x - ox) * k + dx, ty = (y) => oy + (y - oy) * k + dy;
  if (s.t === 'passage') return { ...s, x0: tx(s.x0), y0: ty(s.y0), x1: tx(s.x1), y1: ty(s.y1) };
  if (s.t === 'note') return { ...s, x: tx(s.x), y: ty(s.y) };
  if (s.t === 'stamp') return { ...s, x: tx(s.x), y: ty(s.y), s: s.s * k };
  if (s.t === 'mask') return { ...s, x: tx(s.x), y: ty(s.y), w: s.w * k, h: s.h * k };
  if (s.t === 'img') return { ...s, x: tx(s.x), y: ty(s.y), w: s.w * k, h: s.h * k };
  if (s.t === 'shape') return { ...s, x: tx(s.x), y: ty(s.y), w: s.w * k, h: s.h * k };
  if (s.t === 'bg') return s;
  if (s.t === 'tape') return { ...s, x0: tx(s.x0), y0: ty(s.y0), x1: tx(s.x1), y1: ty(s.y1), w: s.w * k };
  if (s.t === 'tb') return measureTextBox({ ...s, x: tx(s.x), y: ty(s.y), w: s.w * k, fs: s.fs * k, ...(s.mh ? { mh: s.mh * k } : {}) });
  return { ...s, s: s.s * k, p: s.p.map((p) => [+tx(p[0]).toFixed(5), +ty(p[1]).toFixed(5), p[2]]) };
}

export function itemHit(s, x, y, r, W, H) {
  if (s.t === 'passage' || s.t === 'note' || isHiddenItem(s)) return false;
  if (s.t === 'stamp' && s.k === 'txt') { const b = itemBounds(s); return x >= b.x0 - r && x <= b.x1 + r && y >= b.y0 - r && y <= b.y1 + r; }
  if (s.t === 'stamp') { const d = Math.hypot((s.x - x) * W, (s.y - y) * H); return d < Math.max(r * W, s.s * W); }
  if (s.t === 'mask') return x >= s.x - r && x <= s.x + s.w + r && y >= s.y - r && y <= s.y + s.h + r;
  if (s.t === 'img' || s.t === 'tb') { const b = itemBounds(s); return x >= b.x0 - r && x <= b.x1 + r && y >= b.y0 - r && y <= b.y1 + r; }
  if (s.t === 'tape') return tapeHit(s, x, y, r, W, H);
  if (s.t === 'bg') return false;
  if (s.t === 'shape') { const b = itemBounds(s); return x >= b.x0 - r && x <= b.x1 + r && y >= b.y0 - r && y <= b.y1 + r; }
  const rr = r + (s.s || 0) / 2;
  return s.p.some((p) => Math.hypot((p[0] - x) * W, (p[1] - y) * H) < rr * W);
}

// ---------- smart eraser for the printed score ----------
// Finds the printed shapes under a scribble (connected dark pixels) and returns a mask item
// that covers exactly those shapes. Shapes connected to staff lines or large note groups are
// left alone, so the music itself is never erased by accident.
export function smartMask(art, stroke, spread = 3) {
  const W = art.width, H = art.height;
  const g = art.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, W, H).data;
  const dark = (i) => { const o = i * 4; return img[o] + img[o + 1] + img[o + 2] < 3 * 175; };
  const maxW = W * 0.34, maxH = H * 0.055, maxPx = W * H * 0.006;
  const seen = new Uint8Array(W * H);
  const accepted = [];
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0, rejected = 0;
  const seeds = [];
  for (let i = 0; i < stroke.length; i++) {
    const [px, py] = stroke[i];
    const steps = i ? Math.ceil(Math.hypot((px - stroke[i - 1][0]) * W, (py - stroke[i - 1][1]) * H) / 2) : 1;
    for (let k = 0; k < steps; k++) {
      const t = steps === 1 ? 1 : k / steps;
      const x = Math.round((i ? stroke[i - 1][0] + (px - stroke[i - 1][0]) * t : px) * W);
      const y = Math.round((i ? stroke[i - 1][1] + (py - stroke[i - 1][1]) * t : py) * H);
      for (const oy of [-spread, 0, spread]) for (const ox of [-spread, 0, spread]) seeds.push([x + ox, y + oy]);
    }
  }
  for (const [sx, sy] of seeds) {
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
    const s0 = sy * W + sx;
    if (seen[s0] || !dark(s0)) continue;
    // flood fill with limits
    const stack = [s0]; const comp = []; seen[s0] = 1;
    let x0 = sx, x1 = sx, y0 = sy, y1 = sy, ok = true;
    while (stack.length) {
      const i = stack.pop(); comp.push(i);
      const x = i % W, y = (i / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x1 - x0 > maxW || y1 - y0 > maxH || comp.length > maxPx) { ok = false; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (!seen[j] && dark(j)) { seen[j] = 1; stack.push(j); }
      }
    }
    // long thin horizontal shapes are staff lines; never erase them
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (!ok || (w > W * 0.25 && h < 6)) { rejected++; continue; }
    accepted.push(comp);
    if (x0 < bx0) bx0 = x0; if (y0 < by0) by0 = y0; if (x1 > bx1) bx1 = x1; if (y1 > by1) by1 = y1;
  }
  if (!accepted.length) return { item: null, rejected };
  const pad = 3;
  bx0 = Math.max(0, bx0 - pad); by0 = Math.max(0, by0 - pad); bx1 = Math.min(W - 1, bx1 + pad); by1 = Math.min(H - 1, by1 + pad);
  const mw = bx1 - bx0 + 1, mh = by1 - by0 + 1;
  const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
  const mg = mc.getContext('2d');
  const md = mg.createImageData(mw, mh);
  // dilate by 2 px so anti-aliased edges disappear too
  for (const comp of accepted) for (const i of comp) {
    const x = (i % W) - bx0, y = ((i / W) | 0) - by0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
      md.data[(ny * mw + nx) * 4 + 3] = 255;
    }
  }
  mg.putImageData(md, 0, 0);
  return { item: { t: 'mask', x: bx0 / W, y: by0 / H, w: mw / W, h: mh / H, d: mc.toDataURL('image/png') }, rejected, count: accepted.length };
}

// Markings not yet written to the database, by page: the newest list is kept here at once, so a page
// laid out again (a turn of the iPad, the keyboard) shows it, and nothing written is lost.
const LIVE = new Map();      // key -> { items, t (timer) }
// While the Pencil is writing, nothing heavy runs between its strokes (writing a whole page to the
// database, drawing all the markings again under a zoomed page): that work waits for a pause in the
// writing (or 6 s at most), so the next stroke starts at once and never stops for a moment.
let inkBusyAt = 0;
export function inkActive() { inkBusyAt = performance.now(); }
// how much longer to wait (0: go now) for work that began waiting at t0
function idleWait(t0, quiet = 700, max = 6000) { const n = performance.now(); return n - inkBusyAt < quiet && n - t0 < max ? quiet - (n - inkBusyAt) + 20 : 0; }
// Reading a page's markings can fail (iOS drops the database connection now and then, mostly just
// back from the background). It is tried again; a page whose markings could still not be read is
// never written over: what is written on it is added to what is stored, once it can be read.
const UNREAD = new Map();    // key -> the layer whose stored markings could not be read
async function readInk(key) {
  let last;
  for (const wait of [0, 250, 800, 2000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try { return { rec: await db.get('ink', key) }; } catch (e) { last = e; }
  }
  return { failed: true, error: last };
}
async function writeLive(key) {
  const e = LIVE.get(key); if (!e) return;
  clearTimeout(e.t); e.t = 0;
  if (UNREAD.has(key)) {
    const r = await readInk(key);
    if (r.failed) { e.t = setTimeout(() => { e.t = 0; writeLive(key); }, 5000); return; }   // (kept: tried again)
    const L = UNREAD.get(key); UNREAD.delete(key);
    const stored = r.rec ? (r.rec.items || r.rec.strokes || []).map(normalise) : [];
    const mine = LIVE.get(key) ? LIVE.get(key).items : e.items;
    e.items = [...stored, ...mine];
    if (L && L.key === key) { L.items = e.items; L.redraw(); }
    try { globalThis.__standNote && globalThis.__standNote('ink', 'markings read late and kept', key); } catch {}
  }
  const items = e.items;
  // (kept here while the write fails: it is tried again with the next change, or when leaving)
  return db.put('ink', { key, items }).then(() => { const n = LIVE.get(key); if (n && n.items === items && !n.t) LIVE.delete(key); }, () => {});
}
// write everything waiting now (closing a score, the app going to the background)
export function flushInk() { return Promise.all([...LIVE.keys()].map(writeLive)); }
// forget what waits for a score (it is being deleted)
export function dropInk(scoreId) { for (const [k, e] of LIVE) if (k.startsWith(scoreId + ':')) { clearTimeout(e.t); LIVE.delete(k); } }
export function liveInk(key) { const e = LIVE.get(key); return e ? e.items : null; }

// Told whenever a page's markings are drawn again (the whole page, a part, or one new thing added):
// zoomed in, Stand shows the markings on a layer of its own lined up with the screen (see main.js).
export const inkHooks = { changed: null, defer: null, saved: null };
const told = (L, item, area) => { if (inkHooks.changed) try { inkHooks.changed(L, item, area); } catch {} };
export class InkLayer {
  constructor(ink, scoreId, page) {
    this.canvas = ink; this.scoreId = scoreId; this.page = page;
    this.items = []; this.key = scoreId + ':' + page;
    this._saveT = 0; this.loaded = this.load();
  }
  async load() {
    const live = LIVE.get(this.key);
    let rec = null;
    if (!live) { const r = await readInk(this.key); if (r.failed) UNREAD.set(this.key, this); else rec = r.rec; }
    const live2 = LIVE.get(this.key);   // (written to while reading)
    const stored = live2 ? live2.items.slice() : rec ? (rec.items || rec.strokes || []).map(normalise) : [];
    // anything added while loading is kept on top of what was stored
    this.items = this.fitText(this.touched ? [...stored, ...this.items] : stored);
    if (this.items.some((s) => s.t === 'stamp' || (s.t === 'shape' && s.k === 'mus'))) await loadMusicFont();
    this.ready = true;
    // (pages coming in while the pages are moved quickly: their markings are drawn one page a frame)
    if (this.items.length && inkHooks.defer && inkHooks.defer(this)) return;
    this.redraw();
  }
  save() {
    this.touched = true;
    if (!this.ready) { clearTimeout(this._saveT); this._saveT = setTimeout(() => this.loaded.then(() => this.save()), 50); return; }   // never overwrite markings not yet loaded
    const key = this.key, old = LIVE.get(key);
    if (old) clearTimeout(old.t);
    const e = { items: this.items, t: 0 };
    LIVE.set(key, e);
    // (told: a page of a notebook changed — its contents page and page numbers may follow it)
    if (inkHooks.saved) try { inkHooks.saved(this); } catch {}
    const t0 = performance.now();
    e.t = setTimeout(function go() { const w = idleWait(t0); if (w) { e.t = setTimeout(go, w); return; } e.t = 0; writeLive(key); }, 300);
  }
  // The canvas can hold the whole page, or (zoomed in) only the part on screen at full sharpness:
  // view is that part as page fractions { x, y, w, h }.
  get fullW() { return this.canvas.width / (this.view ? this.view.w : 1); }
  get fullH() { return this.canvas.height / (this.view ? this.view.h : 1); }
  prep(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.view) ctx.translate(-this.view.x * this.fullW, -this.view.y * this.fullH);
  }
  redraw(hide) {
    const c = this.canvas, ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const W = this.fullW, H = this.fullH;
    this.prep(ctx);
    const v = this.view;
    this.items.forEach((s, i) => {
      if ((hide && hide.has(i)) || i === this.liveOf) return;
      // zoomed in: what is off the part on show is not drawn at all
      if (v && s.t !== 'bg' && s.t !== 'passage') { const b = itemBounds(s); if (b && (b.x1 < v.x - 0.02 || b.x0 > v.x + v.w + 0.02 || b.y1 < v.y - 0.02 || b.y0 > v.y + v.h + 0.02)) return; }
      drawItem(ctx, s, W, H, false);
    });
    if (this.live) { this.prep(ctx); drawItem(ctx, this.live, W, H, false); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._hide = hide;
    if (v) this._baseLater();
    if (this.onItems) this.onItems();
    told(this);
  }
  // Back to the whole page: the canvas also goes back to covering the whole page. (It was left placed
  // over the part that was on screen, so after a zoom the page's markings were squeezed into that part,
  // in the wrong place and blurred, until the next sharpening.)
  resize(w, h) { const had = !!this.view; this.view = null; this._dropBase(); if (had) this.canvas.style.cssText = ''; if (had || this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.redraw(); } }
  setView(view, w, h) { const pw = this.view ? null : [this.canvas.width, this.canvas.height]; this.view = view; if (pw) this.pageSize = pw; this.canvas.width = Math.max(1, Math.round(w)); this.canvas.height = Math.max(1, Math.round(h)); this.redraw(); this._base(); }
  // Zoomed in, the sharp canvas holds only the part on screen. Under it, the whole page's markings
  // at a lower sharpness (the part the sharp canvas covers left empty), so while you pinch out or
  // move the page every marking is already there, in its place, before the sharp part is redrawn.
  _baseLater() { clearTimeout(this._baseT); const t0 = performance.now(), go = () => { const w = idleWait(t0, 600); if (w) { this._baseT = setTimeout(go, w); return; } this._base(); }; this._baseT = setTimeout(go, 120); }
  _dropBase() { clearTimeout(this._baseT); if (this.base) { this.base.width = this.base.height = 0; this.base.remove(); this.base = null; } }
  _base() {
    clearTimeout(this._baseT);
    const v = this.view, c = this.canvas;
    if (!v || !c.parentNode || !this.pageSize) { if (!v) this._dropBase(); return; }
    let b = this.base;
    if (!b) { b = this.base = document.createElement('canvas'); b.className = 'ink ink-base'; }
    if (b.nextSibling !== c) c.parentNode.insertBefore(b, c);
    const W = Math.max(1, Math.round(this.pageSize[0] * 0.6)), H = Math.max(1, Math.round(this.pageSize[1] * 0.6));
    if (b.width !== W || b.height !== H) { b.width = W; b.height = H; }
    const ctx = b.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    const hide = this._hide; this.items.forEach((s, i) => { if (!(hide && hide.has(i)) && i !== this.liveOf) drawItem(ctx, s, W, H, false); });
    if (this.live) drawItem(ctx, this.live, W, H, false);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // (where the sharp part is, nothing: a highlighter drawn twice would look darker)
    const x0 = Math.ceil(v.x * W), y0 = Math.ceil(v.y * H), x1 = Math.floor((v.x + v.w) * W), y1 = Math.floor((v.y + v.h) * H);
    if (x1 > x0 && y1 > y0) ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
  }
  commit(item) {
    tagNew(item);
    this.items = [...this.items, item];
    const ctx = this.canvas.getContext('2d');
    this.prep(ctx); drawItem(ctx, item, this.fullW, this.fullH, false); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.view) this._baseLater();
    told(this, item);
    this.save();
  }
  // Erases like a real eraser: the part of a pen or highlighter stroke under the eraser goes,
  // the rest of the stroke stays. Symbols, words and whiteouts go as a whole.
  eraseAt(x, y, r, whole) { this._rubLast = null; return this.eraseMany([[x, y]], r, whole); }
  // Rub out along several points at once (one redraw for a whole move of the Pencil).
  eraseMany(pts, r, whole) {
    const W = this.fullW, H = this.fullH;
    let changed = false, items = this.items;
    // (where something went: only there is the page drawn again)
    let d = null;
    const grow = (x0, y0, x1, y1) => { if (!d) d = { x0, y0, x1, y1 }; else { d.x0 = Math.min(d.x0, x0); d.y0 = Math.min(d.y0, y0); d.x1 = Math.max(d.x1, x1); d.y1 = Math.max(d.y1, y1); } };
    // (a line far from where the eraser went is passed over at once, by its box: rubbing out was slow on a
    // page with many markings, every point of every line measured at every move)
    let ex0 = Infinity, ey0 = Infinity, ex1 = -Infinity, ey1 = -Infinity;
    for (const [x, y] of pts) { if (x < ex0) ex0 = x; if (x > ex1) ex1 = x; if (y < ey0) ey0 = y; if (y > ey1) ey1 = y; }
    const far = (s) => { if (!s.p || s.p.length < 2 || s.t === 'passage' || s.t === 'note') return false; let b = SBOX.get(s); if (!b) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of s.p) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } b = { x0, y0, x1, y1 }; SBOX.set(s, b); } const m = r + (s.s || 0); return b.x1 + m < ex0 || b.x0 - m > ex1 || b.y1 + (m * W) / H < ey0 || b.y0 - (m * W) / H > ey1; };
    // Like a real eraser (unless asked for the old way): the ink is taken away all along the path the
    // eraser went — between one point of the Pencil and the next too, however quick — exactly where the
    // eraser touched it, and the line left ends there, cut straight (not rounded back over the hole, not
    // thinned to a point as a line's own end is). Before, the ink went only round each point the Pencil
    // gave, in steps, and the line's ends were rounded: rubbing out went in odd blocks.
    if (globalThis.__rubSweep ?? 1) {
      let prev = this._rubLast;
      for (const [x, y] of pts) {
        const a = prev || [x, y]; prev = [x, y];
        let hit = false; const out = [];
        for (const s of items) {
          if (far(s)) { out.push(s); continue; }
          if (s.t === 'img' || s.t === 'tb' || s.t === 'shape' || s.t === 'bg' || s.lock) { out.push(s); continue; }
          if (whole || !s.p || s.p.length < 2) {
            if (!itemHit(s, x, y, r, W, H) && !itemHit(s, a[0], a[1], r, W, H)) { out.push(s); continue; }
            hit = true; const b = itemBounds(s); if (b) grow(b.x0 - 0.004, b.y0 - 0.004, b.x1 + 0.004, b.y1 + 0.004); else grow(0, 0, 1, 1); continue;
          }
          const reach = r + (s.s || 0) * (globalThis.__rubEdge ?? 0.25);
          const parts = rubStroke(s, a[0], a[1], x, y, reach, W, H);
          if (!parts) { out.push(s); continue; }
          hit = true;
          grow(Math.min(a[0], x) - reach - (s.s || 0) - 0.004, Math.min(a[1], y) - ((reach + (s.s || 0)) * W) / H - 0.004, Math.max(a[0], x) + reach + (s.s || 0) + 0.004, Math.max(a[1], y) + ((reach + (s.s || 0)) * W) / H + 0.004);
          for (const q of parts) out.push(q);
        }
        if (hit) { items = out; changed = true; }
      }
      this._rubLast = prev;
      if (changed) { this.items = items; this.redrawArea(d); this.save(); }
      return changed;
    }
    for (const [x, y] of pts) {
      let hit = false; const out = [];
      for (const s of items) {
        if (far(s)) { out.push(s); continue; }
        if (s.t === 'img' || s.t === 'tb' || s.t === 'shape' || s.t === 'bg' || s.lock || !itemHit(s, x, y, r, W, H)) { out.push(s); continue; }
        hit = true;
        const reach = r + (s.s || 0);
        if (whole || !s.p || s.p.length < 2) { const b = itemBounds(s); if (b) grow(b.x0 - 0.004, b.y0 - 0.004, b.x1 + 0.004, b.y1 + 0.004); else grow(0, 0, 1, 1); continue; }
        grow(x - reach - 0.004, y - (reach * W) / H - 0.004, x + reach + 0.004, y + (reach * W) / H + 0.004);
        // (cut back by half the line's width beyond the eraser: the round end of what is left would
        // otherwise reach back over the hole — a highlighter, a wide line, looked barely rubbed out,
        // then gave way in jumps)
        CUTW = s.s || 0;
        for (const part of cutStroke(s.p, x, y, r + (s.s || 0) * (globalThis.__eraseCap ?? 0.5), W, H)) out.push({ ...s, p: part });
      }
      if (hit) { items = out; changed = true; }
    }
    if (changed) { this.items = items; this.redrawArea(d); this.save(); }
    return changed;
  }
  // Only the part of the page where something was rubbed out drawn again: the whole page's markings
  // drawn again at every move of the eraser made it slow on an older iPad. (b: page fractions)
  redrawArea(b) {
    if (!b || b.x1 - b.x0 > 0.6 || b.y1 - b.y0 > 0.6) { this.redraw(); return; }
    const c = this.canvas, ctx = c.getContext('2d'), W = this.fullW, H = this.fullH, v = this.view;
    const ox = v ? v.x * W : 0, oy = v ? v.y * H : 0;
    const px0 = Math.max(0, Math.floor(b.x0 * W - ox) - 2), py0 = Math.max(0, Math.floor(b.y0 * H - oy) - 2);
    const px1 = Math.min(c.width, Math.ceil(b.x1 * W - ox) + 2), py1 = Math.min(c.height, Math.ceil(b.y1 * H - oy) + 2);
    if (px1 <= px0 || py1 <= py0) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath(); ctx.rect(px0, py0, px1 - px0, py1 - py0); ctx.clip();
    ctx.clearRect(px0, py0, px1 - px0, py1 - py0);
    this.prep(ctx);
    // (in the box, back to page fractions, for choosing what to draw)
    const fx0 = (px0 + ox) / W, fy0 = (py0 + oy) / H, fx1 = (px1 + ox) / W, fy1 = (py1 + oy) / H, hide = this._hide;
    this.items.forEach((s, i) => {
      if ((hide && hide.has(i)) || i === this.liveOf) return;
      if (s.t !== 'bg' && s.t !== 'passage') { const bb = itemBounds(s); if (bb && (bb.x1 + 0.01 < fx0 || bb.x0 - 0.01 > fx1 || bb.y1 + 0.01 < fy0 || bb.y0 - 0.01 > fy1)) return; }
      drawItem(ctx, s, W, H, false);
    });
    if (this.live) { this.prep(ctx); drawItem(ctx, this.live, W, H, false); }
    ctx.restore();
    if (v) this._baseLater();
    told(this, null, b);
  }
  // Something being made, drawn on the page as it will be but not yet among its markings (never
  // saved): the text box being typed. of: the marking it stands in for, hidden meanwhile.
  setLive(item, of = -1) {
    const old = this.live; this.live = item || null; this.liveOf = item ? of : -1;
    const bs = [old, item].filter(Boolean).map((x) => itemBounds(x)).filter(Boolean);
    if (of >= 0 && this.items[of]) { const b = itemBounds(this.items[of]); if (b) bs.push(b); }
    if (!bs.length || bs.some((b) => b.rot)) { this.redraw(this._hide); return; }
    const u = bs.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
    this.redrawArea({ x0: u.x0 - 0.03, y0: u.y0 - 0.03, x1: u.x1 + 0.03, y1: u.y1 + 0.03 });
  }
  flushErase() { if (!this.erasing) return; this.erasing = false; this.redraw(); this.save(); }
  // (things added at the end are new: they go in the layer being written in; undo passes raw)
  // A text box's height (kept with it, for choosing and moving it) is measured on a page of A4's shape;
  // on a page of another shape (sideways, a square or a story for sharing) it is measured again for
  // that page, so the box chosen fits the words drawn.
  fitText(items) {
    const W = this.fullW, H = this.fullH; if (!(W > 0 && H > 0) || Math.abs(H / W - 1.4142) < 0.01) return items;
    let out = items;
    items.forEach((s, i) => {
      if (s.t !== 'tb') return;
      const h = +tbHeight(s, 1000, (1000 * H) / W).toFixed(5);
      if (Math.abs((s.h || 0) - h) > 1e-4) { if (out === items) out = items.slice(); out[i] = { ...s, h }; }
    });
    return out;
  }
  setItems(items, raw) {
    if (!raw && activeLy) { const had = new Set(this.items); for (let i = this.items.length; i < items.length; i++) if (!had.has(items[i])) items[i] = tagNew({ ...items[i] }); }
    { const f = this.fitText(items); if (f !== items) for (let i = 0; i < f.length; i++) items[i] = f[i]; }
    this.items = items; this.redraw(); this.save();
  }
}

// Remove the part of a stroke inside a circle; returns the pieces that remain.
const SBOX = new WeakMap();
let CUTW = 0;   // (the width of the line being cut, for cutStroke)
// A line rubbed out along the eraser's way from (ax, ay) to (bx, by), reach r (page fractions): the parts
// left, each cut exactly where the eraser's edge crossed the line, their cut ends marked (drawn straight,
// with no rounding or thinning); null when the eraser did not touch the line.
function rubStroke(s, ax, ay, bx, by, r, W, H) {
  const pts = s.p, R = r * W;
  // (how far a point is from the eraser's way, in pixels of the page's width)
  const dx = (bx - ax) * W, dy = (by - ay) * H, L2 = dx * dx + dy * dy;
  const dist = (p) => { const px = (p[0] - ax) * W, py = (p[1] - ay) * H; let t = L2 ? (px * dx + py * dy) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - t * dx, py - t * dy); };
  const inside = (p) => dist(p) < R;
  // points along long stretches, so the eraser's edge is found within a fraction of its size
  const step = Math.max(R * 0.25, 0.6);
  let any = false;
  const dense = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const sl = Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H);
    // (a stretch far from the eraser's way is not cut up: it cannot reach it)
    if (Math.min(dist(a), dist(b)) > R + sl) { dense.push(b); continue; }
    const n = Math.min(400, Math.ceil(sl / step));
    for (let k = 1; k < n; k++) { const t = k / n; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] ?? 0.5) + ((b[2] ?? 0.5) - (a[2] ?? 0.5)) * t]); }
    dense.push(b);
  }
  for (const p of dense) if (inside(p)) { any = true; break; }
  if (!any) return null;
  // (the exact place between a point outside and one inside: halved a few times)
  const edge = (o, n) => { let a = o, b = n; for (let k = 0; k < 10; k++) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] ?? 0.5) + (b[2] ?? 0.5)) / 2]; if (inside(m)) b = m; else a = m; } return a; };
  const r5 = (p) => [+p[0].toFixed(5), +p[1].toFixed(5), p[2]];
  const parts = []; let cur = [], curCutStart = false;
  for (let i = 0; i < dense.length; i++) {
    const p = dense[i];
    if (inside(p)) {
      if (cur.length) { cur.push(r5(edge(dense[i - 1], p))); parts.push({ p: cur, ca: curCutStart, cb: true }); cur = []; }
    } else {
      if (!cur.length && i > 0 && inside(dense[i - 1])) { cur.push(r5(edge(p, dense[i - 1]))); curCutStart = true; }
      else if (!cur.length) curCutStart = false;
      cur.push(r5(p));
    }
  }
  if (cur.length) parts.push({ p: cur, ca: curCutStart, cb: false });
  // (a crumb left — shorter than the line is wide — goes too)
  const len = (q) => { let n = 0; for (let i = 1; i < q.length; i++) n += Math.hypot((q[i][0] - q[i - 1][0]) * W, (q[i][1] - q[i - 1][1]) * H); return n / W; };
  const min = (globalThis.__crumb ?? 1) * Math.max(r * 0.3, (s.s || 0) * 0.9);
  // (each part keeps the line's own ends as they were: drawn as the line's ends, not as cuts)
  // (an end not cut now is the line's own end: it stays as it was — a cut from before, or the line's start)
  return parts.filter((q) => q.p.length > 1 && len(q.p) >= min).map((q) => {
    const o = { ...s, p: q.p }; delete o.ca; delete o.cb;
    if (q.ca || s.ca) o.ca = 1;
    if (q.cb || s.cb) o.cb = 1;
    return o;
  });
}
function cutStroke(pts, x, y, r, W, H) {
  // add points along long segments so a quick stroke can be cut in its middle
  const dense = [pts[0]];
  const step = Math.max(r * 0.4, 0.001);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const n = Math.ceil(Math.hypot((b[0] - a[0]) * W, (b[1] - a[1]) * H) / (step * W));
    for (let k = 1; k < n; k++) { const t = k / n; dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    dense.push(b);
  }
  const parts = []; let cur = [];
  for (const p of dense) {
    if (Math.hypot((p[0] - x) * W, (p[1] - y) * H) < r * W) { if (cur.length > 1) parts.push(cur); cur = []; }
    else cur.push([+p[0].toFixed(5), +p[1].toFixed(5), p[2]]);
  }
  if (cur.length > 1) parts.push(cur);
  // (a crumb left at the end of a line — shorter than the line is wide — goes too: drawn alone it made a
  // round dot, darker on a highlighter, where the line had been rubbed out)
  const len = (q) => { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot((q[i][0] - q[i - 1][0]) * W, (q[i][1] - q[i - 1][1]) * H); return L / W; };
  return parts.filter((q) => len(q) >= (globalThis.__crumb ?? 1) * Math.max(r * 0.6, (CUTW || 0) * 0.9));
}

export async function loadItems(key) {
  const live = LIVE.get(key); if (live && !UNREAD.has(key)) return live.items.slice();
  // (could not be read: an error, never an empty page that would then be written over)
  const r = await readInk(key); if (r.failed) throw r.error || new Error('markings could not be read');
  const rec = r.rec;
  return rec ? (rec.items || rec.strokes || []).map(normalise) : [];
}
export function saveItems(key, items) { const e = LIVE.get(key); if (e) { clearTimeout(e.t); LIVE.delete(key); } return db.put('ink', { key, items }).catch(() => {}); }
