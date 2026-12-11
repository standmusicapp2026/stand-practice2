// Review of pages before they join the library, like a scanner app: the page is found in the
// photo and flattened (its corners can be moved by hand), straightened by its staff lines, the
// shadows are taken out and the ink made black on white. Pages can be added, reordered, turned
// and trimmed. Used for the page scanner, the camera, and photos or images from Files.
import { ask } from './dialog.js';
import { detectPage, warpPage, estimateSkew, rotateSmall, bendFor, unbend, whitenPaper, crispInk, levels, trueAspect, cleanPage, trimEdges, finishPage, cutAtSpine, unbendStaves, findGutter, despeckle, cleanSoft } from './scan.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const DEFAULTS = () => ({ rot: 0, look: 'grey', clean: true, straight: true, contrast: 55, crop: { t: 0, b: 0, l: 0, r: 0 }, quad: undefined, skew: undefined });
const R = { pages: [], cur: 0, name: '', paths: [], token: 0, busy: false, editing: false };
let deps = { commit: null, toast: () => {} };
// (an iPhone upright: the tools in a bar at the bottom, the look in a sheet)
const narrow = () => matchMedia('(max-width: 600px) and (max-aspect-ratio: 1/1)').matches;
const small = () => narrow() || matchMedia('(max-height: 520px)').matches;
function sheet(on) { $('#review').classList.toggle('sheet', on); $('#revShade').hidden = !on; }

export function initReview(d) { deps = { ...deps, ...d }; wire(); }

export function openReview(blobs, name, { paths = [], onDone = null } = {}) {
  if (!blobs.length) return;
  // (a page the scanner has already flattened is not looked for again: it would be cut a second time)
  R.pages = blobs.map((b) => ({ src: b, bmp: null, ...DEFAULTS(), ...(b && b.__flat ? { quad: null, flat: true } : {}), ...(b && b.__enh ? { enh: true } : {}) }));
  R.cur = 0; R.name = name; R.paths = paths; R.onDone = onDone; R.editing = false;
  $('#review').hidden = false;
  document.body.classList.add('reviewing');
  syncTools(); draw(); strip();
  if (globalThis.__splitSpreads ?? 1) splitSpreads();
}
// more pages for the score being reviewed (from the page scanner, or photos), after the others
export function addReviewPages(blobs) {
  if ($('#review').hidden || !blobs.length) return false;
  const p0 = R.pages[R.cur] || DEFAULTS();
  for (const b of blobs) R.pages.push({ src: b, bmp: null, ...DEFAULTS(), look: p0.look, contrast: p0.contrast, clean: p0.clean, straight: p0.straight, ...(b && b.__flat ? { quad: null, flat: true } : {}), ...(b && b.__enh ? { enh: true } : {}) });
  R.cur = R.pages.length - 1; syncTools(); draw(); strip();
  if (globalThis.__splitSpreads ?? 1) splitSpreads();
  return true;
}
function closeReview() {
  sheet(false);
  $('#review').hidden = true;
  document.body.classList.remove('reviewing');
  for (const p of R.pages) if (p.bmp && p.bmp.close) p.bmp.close();
  const done = R.onDone; R.pages = []; R.onDone = null;
  if (done) done();
}

// ---------- image pipeline ----------
async function bitmapOf(p) { if (!p.bmp) p.bmp = await createImageBitmap(p.src); return p.bmp; }

// the photo turned by quarter turns, at most maxSide pixels
async function turned(p, maxSide) {
  const bmp = await bitmapOf(p);
  const rot = ((p.rot % 360) + 360) % 360, swap = rot === 90 || rot === 270;
  const W = swap ? bmp.height : bmp.width, H = swap ? bmp.width : bmp.height;
  const k = Math.min(1, maxSide / Math.max(W, H));
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2); g.rotate((rot * Math.PI) / 180);
  g.drawImage(bmp, (-bmp.width * k) / 2, (-bmp.height * k) / 2, bmp.width * k, bmp.height * k);
  return c;
}
// the page found once, the first time it is shown
async function ensureFound(p) {
  if (p.quad !== undefined) return;
  try { p.quad = detectPage(await turned(p, 900)); } catch { p.quad = null; }
}
// The shapes of printed music paper (height over width): A4 (and every A and B size), Letter, the
// 9 × 12 inch concert size, Tabloid, Legal.
const PAPERS = [1.4142, 1.2941, 1.3333, 1.5455, 1.6471];
// one shape for all the pages of a scan: the pages of one score are all the same size, so the shape
// they show most (snapped to a paper size when it is that close) is given to every one near it
function batchShape() {
  const a = R.pages.filter((q) => (q.quad || q.flat) && q.asp).map((q) => (q.asp >= 1 ? q.asp : 1 / q.asp)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a[a.length >> 1];
  const near = PAPERS.reduce((b, x) => (Math.abs(x / m - 1) < Math.abs(b / m - 1) ? x : b), PAPERS[0]);
  return Math.abs(near / m - 1) < 0.03 ? near : m;
}
// the page given its true shape (and the same size as the others): the photo's slant leaves it a
// little too short or too wide, never by more than a few hundredths
function giveShape(c, p, maxSide) {
  if (!(p.quad || p.flat) || !p.asp) return c;
  const own = p.asp >= 1 ? p.asp : 1 / p.asp, land = c.width > c.height;
  const all = R.pages.includes(p) ? batchShape() : null;
  const want = all && Math.abs(own / all - 1) < 0.08 ? all : own;
  const H = Math.round(land ? maxSide / want : maxSide), W = Math.round(land ? maxSide : maxSide / want);
  if (Math.abs(W - c.width) <= 1 && Math.abs(H - c.height) <= 1) return c;
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H);
  return o;
}
// (for the tests: a page rendered as kept)
globalThis.__reviewTest = { renderPage: (...a) => renderPage(...a), pages: () => R.pages };
// (the page's shape — found, flattened, cut and straightened — kept, so changing only its look or ink
// does not redo it: each move of the Ink slider used to redo every step)
const GEO = new Map(); let GID = 0;
function copyOf(c) { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; }
async function renderPage(p, maxSide, kept = true) {
  await ensureFound(p);
  const gk = JSON.stringify([maxSide, p.rot, p.quad, p.crop, p.straight, p.half, p.flat, R.pages.includes(p) ? batchShape() : 0]);
  // (only the last few are kept, whichever pages they are: a phone's memory holds a long scan)
  if (!p.gid) p.gid = ++GID;
  const key = p.gid + ':' + maxSide;
  const hit = (globalThis.__geoCache ?? 1) ? GEO.get(key) : null;
  let c = hit && hit.k === gk ? copyOf(hit.c) : null;
  if (!c) {
    c = await shapeOf(p, maxSide);
    if ((globalThis.__geoCache ?? 1) && maxSide >= 700 && maxSide <= 1600) { GEO.delete(key); GEO.set(key, { k: gk, c: copyOf(c) }); while (GEO.size > 6) GEO.delete(GEO.keys().next().value); }
  }
  return lookOf(c, p, maxSide, kept);
}
async function shapeOf(p, maxSide) {
  let c;
  if (p.quad) {
    const src = await turned(p, Math.round(maxSide * 1.35));
    // (the page's real shape, worked out from the slant of its corners)
    try { p.asp = trueAspect(p.quad.map(([x, y]) => [x * src.width, y * src.height]), src.width, src.height); } catch { p.asp = null; }
    c = warpPage(src, p.quad, maxSide);
  } else {
    c = await turned(p, maxSide);
    if (p.flat) p.asp = c.height / c.width;
  }
  const { t, b, l, r } = p.crop;
  const cropped = !!(t || b || l || r);
  // (one of two pages taken in one photo: its half, up to where the other page begins)
  if (p.half) c = halfOf(c, p);
  else if (!cropped) c = giveShape(c, p, maxSide);
  // (one page of an open book: the edge of the other page, over the spine, cut away)
  if (!cropped && !p.half && (globalThis.__spineCut ?? 1)) { try { c = cutAtSpine(c); } catch {} }
  if (t || b || l || r) {
    const sx = Math.round(l * c.width), sy = Math.round(t * c.height), sw = Math.max(1, Math.round(c.width * (1 - l - r))), sh = Math.max(1, Math.round(c.height * (1 - t - b)));
    const c1 = document.createElement('canvas'); c1.width = sw; c1.height = sh; c1.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh); c = c1;
  }
  if (p.straight) {
    if (p.skew === undefined) { try { p.skew = estimateSkew(c); } catch { p.skew = 0; } }
    if (p.skew) c = rotateSmall(c, p.skew);
    // (a page still leaning differently in different places — its corners taken a little wrong from
    // the photo — bent back so its staff lines run level everywhere; only when that is measured to help)
    const bk = JSON.stringify([p.skew, p.crop, p.quad]);
    if (p.bendKey !== bk) { try { p.bend = bendFor(c); } catch { p.bend = null; } p.bendKey = bk; }
    if (p.bend) c = unbend(c, p.bend);
    // (and the staff lines curling into the spine of a book laid level again: off until it is right on
    // real photos — on one it made the lines wavy)
    if (p.quad && (globalThis.__curl ?? 0)) { try { c = unbendStaves(c); } catch {} }
  }
  return c;
}
function lookOf(c, p, maxSide, kept) {
  if (p.look === 'none') return c;
  // (a page cleaned already by Apple's own document filter, in the scanner: only its look chosen here —
  // greys, black and white, or its colours — and the ink made lighter or darker; Stand's own cleaning,
  // which made a photo's notes look drawn, is not done again)
  if (p.enh && (globalThis.__enhLook ?? 1)) {
    if (p.look === 'bw') { cleanPage(c, { contrast: p.contrast, grey: true }); crispInk(c, p.contrast); return c; }
    inkLevel(c, p.contrast, p.look !== 'colour');
    return c;
  }
  // (cleaned as a good scanner does: shadows and the paper's tint gone, white paper, crisp dark ink)
  // (Scan: soft, as a good document scanner; Black and white: cut to ink and paper)
  if (p.clean && p.look !== 'bw' && p.look !== 'colour' && (globalThis.__softScan ?? 1)) cleanSoft(c, { contrast: p.contrast });
  else if (p.clean || p.look === 'bw') cleanPage(c, { contrast: p.contrast, grey: p.look !== 'colour' });
  // (what is left of the table along a found page's edges made paper)
  if ((p.quad || p.flat) && (p.clean || p.look === 'bw')) { try { trimEdges(c); } catch {} }
  if (p.look === 'bw') crispInk(c, p.contrast);
  else if (!p.clean) tone(c, p);
  // (the page as kept: its ink crisp and dark, as from a good scanner — a page cleaned the new way, a
  // dim photo's, is already so: the last touch would only make its ink heavier)
  else if (kept && !c.__cleanedNew) finishPage(c);
  // (specks of dust and grain on the paper away: dots far smaller than any sign, with no ink near)
  if (p.clean && p.look !== 'colour' && (globalThis.__despeckle ?? 1)) { try { despeckle(c); } catch {} }
  // a page taken small (two pages on a screen, a page from far away): enlarged once cleaned, smoothly,
  // and its ink's edges drawn firm again — notes round and lines even at the size they are seen, not
  // blown up from coarse pixels into blotches
  if ((globalThis.__upClean ?? 1) && kept && p.clean && p.look !== 'colour' && maxSide >= 2000) {
    const side = Math.max(c.width, c.height), want = Math.min(maxSide, 2800);
    if (side < want * 0.8) c = smoothUp(c, want / side, !c.__softDone);
  }
  return c;
}
// The ink made darker or lighter (55 leaves it as it is), the paper left white; in greys or in colour.
function inkLevel(c, contrast = 55, grey = true) {
  const g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const k = Math.max(0.55, Math.min(2.2, 1 + (contrast - 55) / 45));
  const T = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) T[v] = Math.round(255 * Math.pow(v / 255, k));
  for (let i = 0; i < d.length; i += 4) {
    if (grey) { const y = T[Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]; d[i] = d[i + 1] = d[i + 2] = y; }
    else { d[i] = T[d[i]]; d[i + 1] = T[d[i + 1]]; d[i + 2] = T[d[i + 2]]; }
  }
  g.putImageData(im, 0, 0);
}
// Enlarged smoothly, then the edges of the ink made firm: each pixel pushed toward paper or ink
// along a soft curve (grey only in a thin rim, as on a printed page).
function smoothUp(c, k, firm = true) {
  const u = document.createElement('canvas'); u.width = Math.round(c.width * k); u.height = Math.round(c.height * k);
  const g = u.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, u.width, u.height);
  if (!firm) return u;
  const im = g.getImageData(0, 0, u.width, u.height), d = im.data;
  const T = new Uint8ClampedArray(256); const s = globalThis.__upSoft ?? 16;
  for (let v = 0; v < 256; v++) T[v] = 255 / (1 + Math.exp(-(v - (globalThis.__upMid ?? 125)) / s));
  for (let i = 0; i < d.length; i += 4) { d[i] = T[d[i]]; d[i + 1] = T[d[i + 1]]; d[i + 2] = T[d[i + 2]]; }
  g.putImageData(im, 0, 0);
  return u;
}
// the left or right page of two taken together, cut at the gutter (a hair of it left to the paper)
function halfOf(c, p) {
  const x = Math.round(p.gutter * c.width), pad = Math.round(c.width * 0.004);
  const a = p.half === 'L' ? 0 : Math.min(c.width - 1, x + pad), b = p.half === 'L' ? Math.max(1, x - pad) : c.width;
  const o = document.createElement('canvas'); o.width = b - a; o.height = c.height;
  o.getContext('2d').drawImage(c, a, 0, b - a, c.height, 0, 0, b - a, c.height);
  return o;
}
// Two pages taken in one photo (an open book, two pages on a screen) become two pages, in order:
// looked at once for every new page.
async function splitSpreads() {
  let changed = false;
  for (let i = 0; i < R.pages.length; i++) {
    const p = R.pages[i];
    if (p.spread !== undefined || p.half) continue;
    p.spread = false;
    try {
      await ensureFound(p);
      const c = p.quad ? warpPage(await turned(p, 1300), p.quad, 900) : await turned(p, 900);
      const gx = findGutter(c);
      if (gx === null) continue;
      p.spread = true; p.half = 'L'; p.gutter = gx;
      const q = { ...p, crop: { ...p.crop }, quad: p.quad && p.quad.map((v) => v.slice()), half: 'R', skew: undefined, bend: undefined, bendKey: undefined };
      R.pages.splice(i + 1, 0, q); i++; changed = true;
    } catch {}
  }
  if (changed && !$('#review').hidden) { syncTools(); draw(); strip(); }
}
// contrast (and grey) for the colour and grey looks
function tone(c, p) {
  const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  const stretch = 0.8 + (p.contrast / 100) * 1.0, grey = p.look === 'grey';
  const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], gg = d[i + 1], b = d[i + 2];
    if (grey) { const y = 0.299 * r + 0.587 * gg + 0.114 * b; r = gg = b = y; }
    d[i] = cl((r - 128) * stretch + 128); d[i + 1] = cl((gg - 128) * stretch + 128); d[i + 2] = cl((b - 128) * stretch + 128);
  }
  g.putImageData(img, 0, 0);
}

// ---------- the screen ----------
let drawT = 0;
// (while a slider moves, the page is shown from a lighter picture, then sharp once the hand rests)
let fullT = 0;
function draw(quick = false) {
  clearTimeout(drawT); clearTimeout(fullT);
  if (quick && (globalThis.__quickDraw ?? 1)) fullT = setTimeout(() => draw(false), 320);
  drawT = setTimeout(async () => {
    const token = ++R.token;
    const p = R.pages[R.cur]; if (!p) return;
    $('#revBusy').hidden = false;
    const q = quick && (globalThis.__quickDraw ?? 1) && !R.editing;
    const c = R.editing ? await turned(p, 1400) : await renderPage(p, q ? 700 : 1300);
    if (token !== R.token) return;
    const view = $('#revCanvas');
    // (the light picture drawn at the size of the sharp one, so the page does not jump)
    const vw = q && view.width > c.width ? view.width : c.width, vh = q && view.width > c.width ? Math.round(view.width * c.height / c.width) : c.height;
    view.width = vw; view.height = vh;
    const g = view.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, vw, vh);
    if (q) { if (token === R.token) $('#revBusy').hidden = true; return; }
    if (R.editing) { R.photo = c; await ensureFound(p); if (!R.q) R.q = (p.quad || [[0.04, 0.04], [0.96, 0.04], [0.96, 0.96], [0.04, 0.96]]).map((x) => x.slice()); paintEdges(); }
    $('#revBusy').hidden = true;
    $('#revSub').textContent = `Page ${R.cur + 1} of ${R.pages.length}`;
    $('#revTitle').textContent = R.editing ? 'Crop' : 'Review';
    $('#revSave').disabled = !R.pages.length || R.editing;
  }, 40);
}
function paintEdges() {
  const view = $('#revCanvas'), g = view.getContext('2d'), W = view.width, H = view.height;
  g.drawImage(R.photo, 0, 0);
  const q = R.q.map(([x, y]) => [x * W, y * H]);
  g.save();
  g.fillStyle = 'rgba(8,12,24,0.45)';
  g.beginPath(); g.rect(0, 0, W, H); g.moveTo(q[0][0], q[0][1]); for (let i = 3; i >= 0; i--) g.lineTo(q[i][0], q[i][1]); g.closePath(); g.fill('evenodd');
  g.strokeStyle = '#3d7bff'; g.lineWidth = Math.max(2, W / 400);
  g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
  const r = Math.max(10, W / 60);
  for (const [x, y] of q) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); g.lineWidth = Math.max(2, W / 300); g.stroke(); }
  // (a bar in the middle of each side: drag it to move that whole side)
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.save(); g.translate(mx, my); g.rotate(ang); g.beginPath(); g.roundRect ? g.roundRect(-r * 1.6, -r * 0.45, r * 3.2, r * 0.9, r * 0.45) : g.rect(-r * 1.6, -r * 0.45, r * 3.2, r * 0.9);
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); g.lineWidth = Math.max(2, W / 300); g.stroke(); g.restore();
  }
  g.restore();
}
function paintThumb(p, cv) {
  return renderPage(p, 700, false).then((c) => {
    const k = Math.min(1, 200 / Math.max(c.width, c.height));
    cv.width = Math.max(1, Math.round(c.width * k)); cv.height = Math.max(1, Math.round(c.height * k));
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, cv.width, cv.height);
  }).catch(() => {});
}
// (after a change to one page, only its picture in the strip is made again, once the hand rests)
let thumbT = 0;
function refreshThumb(i) {
  clearTimeout(thumbT);
  thumbT = setTimeout(() => { const cv = $$('#revStrip .rev-thumb canvas')[i]; const p = R.pages[i]; if (cv && p) paintThumb(p, cv); }, 350);
}
async function strip() {
  const box = $('#revStrip'); box.textContent = '';
  R.pages.forEach((p, i) => {
    const b = el('button', 'rev-thumb' + (i === R.cur ? ' on' : ''));
    b.setAttribute('aria-label', `Page ${i + 1}`);
    const cv = el('canvas'); b.append(cv, el('span', 'num', String(i + 1)));
    b.addEventListener('click', () => { if (R.editing || R.dragged) return; R.cur = i; syncTools(); draw(); strip(); });
    holdToMove(b, i, cv);
    box.append(b);
    // (made at a size where the cleaning sees the notes, then shrunk smoothly: cleaned at its own tiny
    // size, every staff ran into a black bar)
    paintThumb(p, cv);
  });
  const add = el('button', 'rev-add'); add.append(el('b', '', '+'), document.createTextNode(deps.scanMore && deps.canScan && deps.canScan() ? 'Scan' : 'Page'));
  add.setAttribute('aria-label', 'Add a page');
  // (with the page scanner when this device has it — the same camera as Scan, the pages flattened
  // and found for you — else the camera or the photos)
  add.addEventListener('click', () => { if (deps.scanMore && deps.scanMore()) return; $('#revAddInput').click(); });
  box.append(add);
  const on = box.querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
}
const LOOK_HINT = { grey: 'White paper and dark ink, like a good scanner.', bw: 'Pure black and white: the sharpest print, smallest file. Very faint pencil may disappear.', colour: 'Keeps coloured markings and the paper tone.' };
function syncTools() {
  const p = R.pages[R.cur] || DEFAULTS();
  $$('#revColour button').forEach((b) => b.classList.toggle('on', b.dataset.look === p.look));
  $('#revLookHint').textContent = LOOK_HINT[p.look];
  $('#revContrastLabel').textContent = p.look === 'bw' ? 'Ink (more keeps faint marks)' : 'Ink';
  $('#revTip').textContent = R.pages.length > 1 ? (small() ? 'Hold a page to move it.' : 'Swipe to change page. Hold a page to move it.') : '';
  $('#revClean').checked = !!p.clean; $('#revClean').disabled = p.look === 'bw';
  $('#revStraight').checked = !!p.straight;
  $('#revContrast').value = p.contrast;
  for (const k of ['t', 'b', 'l', 'r']) $('#crop' + k.toUpperCase()).value = Math.round(p.crop[k] * 100);
  $('#revApplyAll').disabled = R.pages.length < 2;
  $('#revMoveL').disabled = R.cur === 0; $('#revMoveR').disabled = R.cur >= R.pages.length - 1;
}
function change(fn, quick = false) {
  const p = R.pages[R.cur]; if (!p) return;
  fn(p); syncTools(); draw(quick);
  if (globalThis.__fullStrip) strip(); else refreshThumb(R.cur);
}
// quarter turns carry the page corners with them
function turnQuad(p, cw) {
  if (p.quad) {
    const q = p.quad.map(([x, y]) => (cw ? [1 - y, x] : [y, 1 - x]));
    p.quad = cw ? [q[3], q[0], q[1], q[2]] : [q[1], q[2], q[3], q[0]];
  }
  p.skew = undefined;
}

function editEdges(on) {
  const p = R.pages[R.cur]; if (!p) return;
  R.editing = on; R.q = null;
  $('#revStage').classList.toggle('editing', on);
  $('#revEdgeBar').hidden = !on;
  if (on) $('#revStage').style.setProperty('--barh', ($('#revEdgeBar').offsetHeight + 12 + 32) + 'px');
  $('.rev-side').style.opacity = on ? 0.4 : ''; $('.rev-side').style.pointerEvents = on ? 'none' : '';
  draw();
}

// Hold a page in the strip and drag it to another place: it lifts, a blue bar shows where it will go,
// and it moves there when let go. (A quick touch still opens the page, a sideways slide still scrolls.)
function holdToMove(b, i, cv) {
  let timer = 0, sx = 0, sy = 0, live = false, float = null, to = i, pid = 0;
  const box = $('#revStrip');
  const cancel = () => { clearTimeout(timer); timer = 0; };
  const slotAt = (x, y) => {
    const th = [...box.querySelectorAll('.rev-thumb')]; let k = th.length;
    for (let j = 0; j < th.length; j++) { const r = th[j].getBoundingClientRect(); const rowY = y >= r.top - 8 && y <= r.bottom + 8; if (rowY && x < r.left + r.width / 2) { k = j; break; } if (!rowY && y < r.top - 8) { k = j; break; } }
    return k;
  };
  const showGap = (k) => {
    box.querySelectorAll('.rev-gap').forEach((g) => g.remove());
    const th = [...box.querySelectorAll('.rev-thumb')]; const gap = el('i', 'rev-gap');
    if (k < th.length) box.insertBefore(gap, th[k]); else box.insertBefore(gap, box.querySelector('.rev-add'));
  };
  const lift = () => {
    if (R.editing || R.pages.length < 2) return;
    live = true; R.dragged = true; b.classList.add('lift');
    try { navigator.vibrate && navigator.vibrate(10); } catch {}
    float = el('div', 'rev-drag'); const c2 = el('canvas'); c2.width = cv.width || 1; c2.height = cv.height || 1; try { c2.getContext('2d').drawImage(cv, 0, 0); } catch {} float.append(c2);
    document.body.append(float); move(sx, sy);
    setTimeout(() => b.classList.replace('lift', 'ghost'), 120);
    try { b.setPointerCapture(pid); } catch {}
  };
  const move = (x, y) => { if (!float) return; float.style.left = (x - 39) + 'px'; float.style.top = (y - 70) + 'px'; to = slotAt(x, y); showGap(to); };
  b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; sx = e.clientX; sy = e.clientY; pid = e.pointerId; R.dragged = false; cancel(); timer = setTimeout(lift, e.pointerType === 'mouse' ? 250 : 380); });
  b.addEventListener('pointermove', (e) => {
    if (live) { e.preventDefault(); move(e.clientX, e.clientY); return; }
    if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) { if (e.pointerType === 'mouse') { sx = e.clientX; sy = e.clientY; clearTimeout(timer); lift(); move(e.clientX, e.clientY); } else cancel(); }
  });
  const end = () => {
    cancel(); if (!live) return;
    live = false; if (float) float.remove(); float = null;
    box.querySelectorAll('.rev-gap').forEach((g) => g.remove()); b.classList.remove('lift', 'ghost');
    const dest = to > i ? to - 1 : to;
    if (dest !== i && dest >= 0 && dest < R.pages.length) { const cur = R.pages[R.cur]; const [p] = R.pages.splice(i, 1); R.pages.splice(dest, 0, p); R.cur = R.pages.indexOf(cur); }
    syncTools(); draw(); strip();
    setTimeout(() => { R.dragged = false; }, 50);
  };
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  // (on an iPad or iPhone: once the page is lifted the strip does not scroll under the finger)
  b.addEventListener('touchmove', (e) => { if (live) e.preventDefault(); }, { passive: false });
}
// Slide sideways on the big page to go to the next or the one before.
function swipePages() {
  const st = $('#revStage'); let x0 = null, y0 = 0, t0 = 0;
  st.addEventListener('pointerdown', (e) => { if (R.editing) return; x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
  st.addEventListener('pointerup', (e) => {
    if (x0 === null || R.editing) { x0 = null; return; }
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - t0 > 800) return;
    const j = R.cur + (dx < 0 ? 1 : -1); if (j < 0 || j >= R.pages.length) return;
    R.cur = j; syncTools(); draw(); strip();
  });
  st.addEventListener('pointercancel', () => { x0 = null; });
}

function wire() {
  swipePages();
  $('#revLookBtn').addEventListener('click', () => sheet(!$('#review').classList.contains('sheet')));
  $('#revShade').addEventListener('click', () => sheet(false));
  $('#revCancel').addEventListener('click', async () => {
    if (R.editing) { editEdges(false); return; }
    if (R.pages.length && !(await ask(R.pages.length === 1 ? 'Discard this page?' : `Discard these ${R.pages.length} pages?`, { ok: 'Discard', danger: true }))) return;
    closeReview();
    deps.toast('Nothing was added.');
  });
  $('#revRotL').addEventListener('click', () => change((p) => { p.rot = (p.rot + 270) % 360; turnQuad(p, false); }));
  $('#revRotR').addEventListener('click', () => change((p) => { p.rot = (p.rot + 90) % 360; turnQuad(p, true); }));
  $('#revDelete').addEventListener('click', () => {
    if (!R.pages.length) return;
    R.pages.splice(R.cur, 1);
    if (!R.pages.length) { closeReview(); deps.toast('No pages left.'); return; }
    R.cur = Math.min(R.cur, R.pages.length - 1); syncTools(); draw(); strip();
  });
  const move = (d) => { const j = R.cur + d; if (j < 0 || j >= R.pages.length) return; const [p] = R.pages.splice(R.cur, 1); R.pages.splice(j, 0, p); R.cur = j; syncTools(); draw(); strip(); };
  $('#revMoveL').addEventListener('click', () => move(-1));
  $('#revMoveR').addEventListener('click', () => move(1));
  $$('#revColour button').forEach((b) => b.addEventListener('click', () => change((p) => { p.look = b.dataset.look; })));
  $('#revClean').addEventListener('change', (e) => change((p) => { p.clean = e.target.checked; }));
  $('#revStraight').addEventListener('change', (e) => change((p) => { p.straight = e.target.checked; }));
  $('#revContrast').addEventListener('input', (e) => change((p) => { p.contrast = +e.target.value; }, true));
  for (const k of ['t', 'b', 'l', 'r']) $('#crop' + k.toUpperCase()).addEventListener('input', (e) => change((p) => { p.crop[k] = Math.min(0.4, +e.target.value / 100); }, true));
  $('#revApplyAll').addEventListener('click', () => {
    const p = R.pages[R.cur]; if (!p) return;
    for (const q of R.pages) { q.look = p.look; q.clean = p.clean; q.straight = p.straight; q.contrast = p.contrast; q.crop = { ...p.crop }; }
    deps.toast('Applied to all pages.'); draw(); strip();
  });
  $('#revAddInput').addEventListener('change', (e) => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
    const p0 = R.pages[R.cur] || DEFAULTS();
    for (const f of files) R.pages.push({ src: f, bmp: null, ...DEFAULTS(), look: p0.look, contrast: p0.contrast, clean: p0.clean, straight: p0.straight });
    R.cur = R.pages.length - 1; syncTools(); draw(); strip();
    if (globalThis.__splitSpreads ?? 1) splitSpreads();
  });
  // page edges: drag the corners
  $('#revEdges').addEventListener('click', () => { sheet(false); editEdges(true); });
  $('#revEdgeDone').addEventListener('click', () => { const p = R.pages[R.cur]; if (p && R.q) { p.quad = R.q.map((x) => x.slice()); p.skew = undefined; } editEdges(false); strip(); });
  $('#revWhole').addEventListener('click', () => { R.q = [[0, 0], [1, 0], [1, 1], [0, 1]]; paintEdges(); });
  $('#revFind').addEventListener('click', () => { const q = detectPage(R.photo); if (q) { R.q = q; paintEdges(); } else deps.toast('No page edges found. Drag the corners by hand.'); });
  const cv = $('#revCanvas');
  let drag = -1;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), r]; };
  cv.addEventListener('pointerdown', (e) => {
    if (!R.editing || !R.q) return;
    const [x, y, r] = at(e);
    let best = -1, bd = 1e9;
    R.q.forEach(([qx, qy], i) => { const d = Math.hypot((qx - x) * r.width, (qy - y) * r.height); if (d < bd) { bd = d; best = i; } });
    // (or the middle of a side: the side moves, both its corners with it)
    for (let i = 0; i < 4; i++) { const a = R.q[i], b2 = R.q[(i + 1) % 4]; const d = Math.hypot(((a[0] + b2[0]) / 2 - x) * r.width, ((a[1] + b2[1]) / 2 - y) * r.height); if (d < bd - 4) { bd = d; best = 4 + i; } }
    if (bd < 70) { drag = best; last = [x, y]; try { cv.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }
  });
  let last = [0, 0];
  cv.addEventListener('pointermove', (e) => {
    if (drag < 0) return; const [x, y] = at(e);
    if (drag < 4) R.q[drag] = [x, y];
    else { const i = drag - 4, dx = x - last[0], dy = y - last[1]; for (const k of [i, (i + 1) % 4]) R.q[k] = [Math.max(0, Math.min(1, R.q[k][0] + dx)), Math.max(0, Math.min(1, R.q[k][1] + dy))]; }
    last = [x, y]; paintEdges();
  });
  const up = () => { drag = -1; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('#revSave').addEventListener('click', save);
}

// Render every page at full size and add the result as one score.
async function save() {
  if (!R.pages.length || R.busy) return;
  R.busy = true; $('#revSave').disabled = true; $('#revBusy').hidden = false;
  try {
    const blobs = [];
    for (let i = 0; i < R.pages.length; i++) {
      $('#revSub').textContent = `Preparing page ${i + 1} of ${R.pages.length}…`;
      await new Promise((r) => setTimeout(r, 0));
      const p = R.pages[i];
      // (about 270 dpi on an A4 page, as a good office scanner keeps it: at 2600 the notes showed
      // their steps when zoomed in)
      const c = await renderPage(p, globalThis.__scanSide ?? 3000);
      // black and white pages are small as PNG and stay sharp; colour as JPEG
      blobs.push(await new Promise((res) => c.toBlob(res, p.look === 'bw' ? 'image/png' : 'image/jpeg', 0.9)));
    }
    const name = R.name || 'Scan.jpg';
    await deps.commit(blobs, name);
    closeReview();
  } catch (err) {
    console.error(err); deps.toast('Those pages could not be saved.', 3500);
  } finally {
    R.busy = false; $('#revSave').disabled = false; $('#revBusy').hidden = true;
  }
}

// A photo made ready to read: page found and flattened, straightened, paper whitened.
// Used by Capture and Studio when the music comes from a photo.
export async function cleanPhoto(src, { maxSide = 2600, look = 'grey', straight = true, clean = true } = {}) {
  const p = { src, bmp: null, ...DEFAULTS(), look, clean, straight };
  const c = await renderPage(p, maxSide, false);
  if (p.bmp && p.bmp.close) p.bmp.close();
  return { canvas: c, found: !!p.quad, skew: p.skew || 0 };
}
