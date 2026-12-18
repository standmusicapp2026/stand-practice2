// Studio: put the score on a recording, the way musicians share playing on Instagram.
// Draw around the music in a score; Stand finds the bars, lays them out as one line and moves
// along with your playing: it listens to the recording, reads the notes on the page and lines
// them up. Three looks (white paper, warm paper, or just the lines and notes with the video
// showing through), any size and place on the picture, images, trimming, vertical or square
// formats, and an export that is saved in Recordings and ready to share.
import { db, uid } from './db.js';
import { getCtx, wantAudio } from './audio.js';
import { detectPitch } from './tuner.js';
import { analyseCrisp, analyseBands, staffEvents } from './omr.js';
import { makeImpulse, ROOMS, computePeaks, peakOf, encodeWav } from './recorder.js';
import { videoThumb } from './video.js';
import { CLEFS, keyAlter, midiOf } from './compose/model.js';
import { onsetsOf, template, cosine, chromaOf, fftMag } from './listen.js';
import { Grader, LOOKS, lookParams, isNeutral, autoLook } from './grade.js';
import { hearNotes, NET_LO, NET_KEYS } from './ai/pitchnet.js';
import { barFeatures, wrongChance, SURE as GB_SURE, DOUBT as GB_DOUBT } from './confmodel.js';
const grader = new Grader();

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + r.toFixed(1).padStart(4, '0'); };
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

let D = {};
const ST = { take: null, P: null, media: null, url: null, pcm: null, sr: 48000, raf: 0, sel: null, strips: new Map(), images: new Map(), dur: 1, tapping: null, busy: null };
const FORMATS = { '9:16': [1080, 1920, 'Reels'], '4:5': [1080, 1350, 'Post'], '1:1': [1080, 1080, 'Square'], '16:9': [1920, 1080, 'Wide'], orig: [0, 0, 'Original'] };

export function initStudio(deps) {
  D = deps;
  wire();
}

// =====================================================================
// Opening and saving
// =====================================================================
// Studio is shown at once, with "Opening…" over it, and the recording's page is left only when it is
// there: before, the page went first and Studio came seconds later (the scores are drawn afresh when
// it opens), so the main screen showed in between — and if anything failed, it stayed there. Now a
// score that cannot be drawn is tried again, and if Studio cannot open, you are back on the recording.
// Returns true when Studio opened.
export async function openStudio(takeId) {
  if (ST.opening) return false;
  const me = ST.opening = {};
  $('#studio').hidden = false; document.body.classList.add('in-studio', 'st-opening');
  busy('Opening Studio…', '', 0.05);
  ST.busyCancel = () => { me.cancelled = true; if (ST.opening === me) ST.opening = null; };
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  let ok = false;
  try { ok = await openStudioNow(takeId, me); }
  catch (e) { console.error('studio open', e); ok = false; }
  if (ST.opening === me) ST.opening = null;
  document.body.classList.remove('st-opening');
  if (!ok) {
    busy(null);
    $('#studio').hidden = true; document.body.classList.remove('in-studio');
    if (!me.cancelled) D.toast('Studio could not open this recording. Try again in a moment.', 4500);
    return false;
  }
  busy(null);
  return true;
}
// The name of the recording, changed in Studio as on its card: a double tap on the title, typed over,
// kept with Enter or a tap elsewhere (Escape keeps the old one)
{
  const t = document.getElementById('stTitle');
  if (t) t.addEventListener('dblclick', () => {
    if (!ST.take || t.isContentEditable) return;
    const was = t.textContent; t.contentEditable = 'true'; t.classList.add('st-naming'); t.focus();
    try { const r = document.createRange(); r.selectNodeContents(t); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch {}
    const done = async (keep) => {
      t.removeEventListener('keydown', key); t.removeEventListener('blur', blur);
      t.contentEditable = 'false'; t.classList.remove('st-naming');
      const name = t.textContent.replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!keep || !name || name === was) { t.textContent = was; return; }
      t.textContent = name;
      try { const tk = await db.get('takes', ST.take.id); if (tk) { tk.name = name; await db.put('takes', tk); ST.take.name = name; if (D.onSaved) D.onSaved(); } } catch (e) { console.warn('name', e); t.textContent = was; }
    };
    const key = (e) => { if (e.key === 'Enter') { e.preventDefault(); t.blur(); } else if (e.key === 'Escape') { e.preventDefault(); done(false); } };
    const blur = () => done(true);
    t.addEventListener('keydown', key); t.addEventListener('blur', blur);
  });
}
async function openStudioNow(takeId, me) {
  const take = await db.get('takes', takeId);
  if (!take) { D.toast('That recording could not be opened.'); return false; }
  ST.take = take;
  const saved = await db.get('files', 'studio:' + takeId);
  ST.P = saved ? saved.data : { takeId, format: take.kind === 'video' ? '9:16' : '1:1', fit: 'fill', pan: { x: 0.5, y: 0.5 }, bg: '#14171f', overlays: [], trim: null, sound: { room: D.room ? D.room() : 'studio', wet: D.wet ? D.wet() : 0.18, level: true } };
  ST.strips.clear(); ST.images.clear();
  // media element: the video itself, or the recording as a sound file
  if (ST.url) URL.revokeObjectURL(ST.url);
  const af = await db.get('files', 'audio:' + takeId);
  ST.pcm = af ? af.data : null; ST.sr = take.sr || 48000;
  if (take.kind === 'video') {
    const vf = await db.get('files', 'video:' + takeId);
    if (!vf || !(vf.data || vf.path)) { D.toast('That video could not be opened.'); return false; }
    // (a video kept as a file by the app is played from there, in parts: any size)
    ST.url = vf.path || URL.createObjectURL(vf.data);
    const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = ST.url; v.muted = false;
    ST.media = v;
  } else {
    if (!ST.pcm) { D.toast('That recording could not be opened.'); return false; }
    ST.url = URL.createObjectURL(encodeWav([ST.pcm], ST.sr));
    const a = document.createElement('audio'); a.preload = 'auto'; a.src = ST.url;
    ST.media = a;
  }
  await new Promise((res) => { ST.media.onloadedmetadata = res; ST.media.onerror = res; setTimeout(res, 4000); });
  ST.dur = isFinite(ST.media.duration) && ST.media.duration > 0 ? ST.media.duration : (take.dur || 1);
  if (!ST.P.trim) ST.P.trim = { a: 0, b: ST.dur };
  ST.P.trim.b = Math.min(ST.P.trim.b, ST.dur);
  // (each score drawn in turn, the screen let breathe between; one that fails is tried once more —
  // a picture too big for the memory left at that moment is often fine a moment later)
  const nO = ST.P.overlays.length;
  for (let k = 0; k < nO; k++) {
    const o = ST.P.overlays[k];
    busy('Opening Studio…', o.kind === 'score' ? 'Laying out the bars.' : '', 0.15 + 0.8 * k / Math.max(1, nO));
    await new Promise((r) => setTimeout(r, 0));
    try { await prepareOverlay(o); }
    catch (e) {
      console.warn('overlay', e);
      await new Promise((r) => setTimeout(r, 250));
      try { await prepareOverlay(o); } catch (e2) { console.warn('overlay again', e2); }
    }
  }
  if (ST.opening !== me) return false;
  $('#studio').hidden = false; document.body.classList.add('in-studio');
  $('#stTitle').textContent = take.name || 'Studio';
  ST.sel = ST.P.overlays.find((o) => o.kind === 'score') ? { id: ST.P.overlays.find((o) => o.kind === 'score').id } : null;
  ST.at = null; ST.pend = null; ST.gradeKey = null; ST.media.currentTime = ST.P.trim.a;
  // (a picture of the first frame to show, and to draw the looks with)
  if (ST.media.readyState < 2) await new Promise((res) => { const done = () => { ST.media.removeEventListener('loadeddata', done); ST.media.removeEventListener('seeked', done); res(); }; ST.media.addEventListener('loadeddata', done); ST.media.addEventListener('seeked', done); setTimeout(done, 2500); });
  ST.tv = null; ST.tz = null; ST.tzT = null; ST.viewC = null; ST.selBar = null; ST.tapFrom = null; ST.tab = sheetMode() ? null : 'score';
  sizeCanvas(); renderSide(); renderTimeline(); frame();
  makeStrip();
  ST.media.addEventListener('seeked', () => { if (ST.pend) { const q = ST.pend; ST.pend = null; jump(q.t, q.quick); }
    // (the picture may come a moment after the jump: drawn again then, made afresh)
    ST.gradeKey = null; frame(); clearTimeout(ST.reGrade); ST.reGrade = setTimeout(() => { if (!ST.media.seeking) { ST.gradeKey = null; frame(); } }, 150); });
  ST.media.addEventListener('ended', () => { ST.playing = false; syncPlay(); lsStop(); });
  // the sound heard as it will be in the video (room, level): played alongside the picture
  ST.pk = ST.pcm ? peakOf(ST.pcm) : 1; LS.buf = null;
  ST.media.addEventListener('playing', () => lsStart());
  ST.media.addEventListener('pause', () => lsStop());
  ST.media.addEventListener('seeked', () => { if (!ST.media.paused) lsStart(); });
  return true;
}
// ---------- the sound while you watch, with the Sound settings ----------
// The recording's own sound is played by the sound system (with the room and the level chosen),
// in step with the picture, which plays silent; before, the picture's own sound played and the
// settings were only heard in the finished video.
const LS = { ctx: null, src: null, buf: null, irs: new Map() };
function lsGraph() {
  const ctx = getCtx();
  if (LS.ctx !== ctx) {
    LS.ctx = ctx; LS.buf = null; LS.irs.clear();
    LS.level = ctx.createGain(); LS.dry = ctx.createGain(); LS.conv = ctx.createConvolver(); LS.wet = ctx.createGain();
    LS.level.connect(LS.dry).connect(ctx.destination);
    LS.level.connect(LS.conv).connect(LS.wet).connect(ctx.destination);
  }
  lsApply();
  return ctx;
}
function lsApply() {
  if (!LS.ctx || !ST.P) return;
  const t = LS.ctx.currentTime, S = ST.P.sound || {};
  LS.level.gain.setTargetAtTime(S.level !== false && ST.pk > 0.001 ? Math.min(8, 0.89 / ST.pk) : 1, t, 0.03);
  const room = ROOMS[S.room];
  if (room) {
    if (!LS.irs.has(S.room)) LS.irs.set(S.room, makeImpulse(LS.ctx, room));
    if (LS.conv.buffer !== LS.irs.get(S.room)) LS.conv.buffer = LS.irs.get(S.room);
  }
  LS.wet.gain.setTargetAtTime(room ? (S.wet ?? 0.18) * 0.9 : 0, t, 0.03);
}
function lsStop() {
  if (LS.src) { const s = LS.src; LS.src = null; try { s.onended = null; s.stop(); } catch {} }
  wantAudio(false, 'studio');
}
function lsStart() {
  lsStop();
  const m = ST.media;
  if (!m || m.paused || ST.exporting || !ST.pcm) return;
  // (very long recordings: their own sound, as before; the copy for the sound system would be too big)
  if (ST.pcm.length > ST.sr * 60 * 15) { m.muted = false; return; }
  const ctx = lsGraph();
  // (the sound system asleep — after a call, another app, the iPad locked: woken; if it stays asleep,
  // the video's own sound is heard instead of none)
  if (ctx.state !== 'running') { try { ctx.resume(); } catch {} if (ctx.state === 'closed') { m.muted = false; return; } setTimeout(() => { if (LS.src === src && ctx.state !== 'running' && !m.paused) { lsStop(); m.muted = false; } }, 600); }
  if (!LS.buf || LS.buf.sampleRate !== ST.sr || LS.bufFor !== ST.pcm) { LS.buf = ctx.createBuffer(1, Math.max(1, ST.pcm.length), ST.sr); LS.buf.copyToChannel(ST.pcm, 0); LS.bufFor = ST.pcm; }
  m.muted = true;
  const src = ctx.createBufferSource(); src.buffer = LS.buf; src.playbackRate.value = m.playbackRate || 1; src.connect(LS.level);
  const at = Math.max(0, Math.min(LS.buf.duration - 0.01, m.currentTime));
  const when = ctx.currentTime + 0.01; src.start(when, at);
  LS.src = src; LS.c0 = when; LS.m0 = at;
  wantAudio(true, 'studio');
}
// (called every frame while playing: the sound kept with the picture)
function lsKeep() {
  if (!LS.src || !ST.media || ST.media.paused || LS.ctx !== getCtx()) { if (LS.src && LS.ctx !== getCtx()) lsStart(); return; }
  const heard = LS.m0 + (LS.ctx.currentTime - LS.c0) * (ST.media.playbackRate || 1);
  if (Math.abs(heard - ST.media.currentTime) > 0.12 && !ST.media.seeking) lsStart();
}
async function save() {
  if (!ST.P) return;
  await db.put('files', { id: 'studio:' + ST.take.id, data: ST.P });
}
let saveT; function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 600); }
function close() {
  pause(); lsStop(); save();
  $('#studio').hidden = true; document.body.classList.remove('in-studio');
  if (ST.media) { ST.media.removeAttribute('src'); ST.media.load(); }
  if (ST.url) URL.revokeObjectURL(ST.url); ST.url = null;
  for (const s of ST.strips.values()) { s.canvas.width = 0; if (s.mask) s.mask.width = 0; }
  ST.strips.clear();
  window.dispatchEvent(new Event('studio-closed'));
}

// =====================================================================
// The score: from the drawn region to a line of bars
// =====================================================================
// (second: another part on a line of its own under the first — a duet, two clarinets — each line
// following its own player)
async function addScore(opt = {}) {
  const second = opt === true || !!(opt && opt.second);
  pause();
  // (drawn bigger than for the page: the music is shown large on the video, and must stay sharp)
  const hi = /iPhone|iPod/.test(navigator.userAgent) ? 2600 : 3400;
  const region = await (typeof globalThis.__studioPick === 'function' ? globalThis.__studioPick : D.pickRegion)(null, null, { title: second ? 'Choose the same bars in the other part' : 'Choose the lines you play in this video', long: hi });
  if (!region) return;
  busy('Reading the score…', 'Finding the staves and the bars.', 0.2);
  try {
    // (the PDF's own signs, where it has them: its notes exact, the following is surer — 7.4% of bars off to 6.8%)
    if (globalThis.__studioGlyphs === 0) { delete region.canvas.glyphs; delete region.canvas.vec; }
    const A = await analyseBands(region.canvas, region.canvas.bands, { onBand: (f) => busy('Reading the score…', 'Finding the staves and the bars.', 0.2 + 0.7 * f) });
    if (!A.staves.length) { busy(null); D.toast('No staves found there. Draw a little wider than the music, around whole lines.', 5000); return; }
    const blob = await new Promise((res) => region.canvas.toBlob(res, 'image/png'));
    const o = {
      id: uid(), kind: 'score', title: region.source && region.source.title || 'Score', src: { scoreId: region.source && region.source.scoreId, page: region.page, box: region.box },
      img: blob, look: 'paper', ink: '#ffffff', mode: 'scroll', band: true, perView: { '9:16': 2, '4:5': 2, '1:1': 3 }[ST.P.format] || 4, size: ST.P.format === '9:16' || ST.P.format === '4:5' ? 0.96 : 0.9, pos: { x: 0.5, y: ST.P.format === '16:9' ? 0.8 : 0.78 }, opacity: 1, highlight: true,
      layout: stripLayout(A, region.canvas.width, region.canvas.height, region.canvas), times: null, synced: 'even',
    };
    if (!o.layout.bars.length) { busy(null); D.toast('No bars found there.', 4000); return; }
    o.times = evenTimes(o.layout.bars.length);
    putScore(o, second);
    await prepareOverlay(o);
    ST.sel = { id: o.id };
    busy(null);
    stackLines();
    saveSoon(); renderSide(); renderTimeline(); frame();
    // straight on to the playing: the bars as Stand found them and the line cleaned by itself (no
    // screen to look over first). To check the bars or wipe something more away: the score panel's
    // "Check the bars and cleaning", any time later
    o.reviewed = true; saveSoon(); renderSide();
    if (ST.pcm) { if (second && scoreLines().length === 2) syncBoth(); else autoSync(o); }
    else { ST.tab = 'timing'; renderSide(); D.toast(`${o.layout.bars.length} bars. Tap along to line them up with the video.`, 4500); }
  } catch (err) { console.error(err); busy(null); D.toast('That part of the score could not be read.'); }
}
// The score's lines on the video: one, or two (a part on each). A second line looks like the first
// (the same paper, size and way of moving: one system of two staves) and sits right under it.
const scoreLines = () => ST.P.overlays.filter((x) => x.kind === 'score');
const SHARED = ['look', 'ink', 'shade', 'shadeAmt', 'mode', 'band', 'perView', 'size', 'opacity', 'highlight'];
function putScore(o, second) {
  const first = scoreLines()[0];
  if (second && first) {
    for (const k of SHARED) if (first[k] !== undefined) o[k] = first[k];
    o.line = 2; first.line = 1;
    // (never more than two: a second line replaces the second line)
    ST.P.overlays = ST.P.overlays.filter((x) => x.kind !== 'score' || x === first);
    ST.P.overlays.splice(ST.P.overlays.indexOf(first) + 1, 0, o);
  } else {
    ST.P.overlays = ST.P.overlays.filter((x) => x.kind !== 'score');   // a new score: on its own
    ST.P.overlays.unshift(o);
  }
}
// the second line right under the first (moved up together when there is no room below)
function stackLines() {
  const [a, b] = scoreLines(); if (!a || !b) return;
  frame();
  const A = a._box, B = b._box; if (!A || !B || !A.H) return;
  const ha = A.h / A.H, hb = B.h / B.H, gap = 0.004;
  let ya = a.pos.y;
  if (ya + ha / 2 + gap + hb > 1) ya = 1 - hb - gap - ha / 2;
  if (ya - ha / 2 < 0) ya = ha / 2;
  a.pos = { x: a.pos.x, y: ya }; b.pos = { x: a.pos.x, y: ya + ha / 2 + gap + hb / 2 };
  frame();
}
// Two lines with the same bars (two parts of one piece): drawn on one grid, each bar as wide as the
// wider of the two, so bar 10 of one part stands right over bar 10 of the other, and the page moves
// for both together. (Not when the bars differ in number: then each line goes its own way.)
// (two lines set alike: the same way of moving, as many bars on screen, the same width and size)
const sameSet = (a, b) => togetherOn() && a.mode === b.mode && a.perView === b.perView && !!a.band === !!b.band && Math.abs((a.size ?? 1) - (b.size ?? 1)) < 0.005;
function jointOf(o) {
  const ls = scoreLines(); if (ls.length !== 2 || !ls.includes(o)) return null;
  const [a, b] = ls, n = a.layout.bars.length;
  if (n !== b.layout.bars.length || a.mode !== 'scroll' || b.mode !== 'scroll' || !a.times || !b.times) return null;
  if (!sameSet(a, b)) return null;   // (each line set on its own: each goes its own way)
  // (each line tapped or set on its own, the bars at different moments: each goes its own way)
  if (a.times.length !== b.times.length || a.times.some((t, k) => Math.abs(t - b.times[k]) > 0.02)) return null;
  // (one line keeping other bars than the other: each waits on its own first bar)
  if (String(shownBars(a)) !== String(shownBars(b))) return null;
  const hOf = (L) => { const hs = L.segs.map((s) => s.h).sort((p, q) => p - q); return hs[hs.length >> 1] || L.height; };
  const rb = hOf(a.layout) / hOf(b.layout);           // the second line's pixels in the first one's
  const key = `${a.id}|${b.id}|${n}|${a.layout.width}|${b.layout.width}`;
  let J = ST._joint;
  if (!J || J.key !== key) {
    const cw = a.layout.bars.map((q, k) => Math.max(q.x1 - q.x0, (b.layout.bars[k].x1 - b.layout.bars[k].x0) * rb));
    const cx = []; let s = 0; for (const w2 of cw) { cx.push(s); s += w2; }
    J = ST._joint = { key, cw, cx, width: s };
  }
  J.r = (x) => (x === b ? rb : 1);
  // a place in a line (its own pixels, in bar k) on the shared grid
  J.toCommon = (x, pos, k) => { const q = x.layout.bars[k]; return J.cx[k] + clamp((pos - q.x0) / Math.max(1, q.x1 - q.x0), 0, 1) * J.cw[k]; };
  // where both are at time t, by the first line's bars (evenly through each bar: the page glides)
  const at = (t) => { const { b: k, f } = barAt(a, t); return k < 0 ? 0 : k >= n ? J.width : J.cx[k] + f * J.cw[k]; };
  J.viewAt = (t) => { const T = a.times, ts = [], xs = []; for (let k = 0; k <= n; k++) { ts.push(T[k]); xs.push(k < n ? J.cx[k] : J.width); } return glide(ts, xs, t); };
  void at;
  return J;
}
// The bars of a line that are on the video: all of them, or from one bar to another (bars of rest at
// the start taken out: the video starts at the first bar kept). Each line has its own.
function shownBars(o) {
  const n = o && o.layout ? o.layout.bars.length : 0; if (!n) return [0, -1];
  return [0, n - 1];
}
// a change to a line's settings: that line only (each line has its own — the second line starts as a
// copy of the first, then goes its own way)
// (two lines moving together — one system: the way of moving, the bars on screen, the full width and
// the size are the same for both, and one red line runs through both; switched off, each its own)
function togetherOn() {
  // (a project from before: together when its two lines were already set alike)
  if (ST.P.together === undefined) { const [a, b] = scoreLines(); if (!a || !b) return true; ST.P.together = ['mode', 'perView', 'band', 'size'].every((k) => a[k] === b[k]); }
  return ST.P.together !== false;
}
const together = () => scoreLines().length === 2 && togetherOn();
function sharedChange(o, fn, sys = false) { fn(o); if (sys && together()) for (const x of scoreLines()) if (x !== o) fn(x); }
// (the size of a full-width line: the music made bigger or smaller as a whole — fewer or more bars
// on screen — never squashed or stretched)
const zoomOf = (o) => (o.band && o.mode === 'scroll' ? clamp((o.size || 0.96) / 0.96, 0.25, 2) : 1);
// Bars in reading order: each system cut at its barlines; later systems without their clef.
const s0Of = (sts) => sts[0];
function stripLayout(A, W, H, canvas) {
  const sp = A.sp;
  // (where the clef — and key — at the start of a later line ends: the first clear gap of about a
  // space after them, between the staff's own lines. The first note read is not enough: an open
  // note, a half or a whole, may not be read as a note, and the bar it is in was lost)
  let px = null;
  try { if (canvas) px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data; } catch { px = null; }
  const clefEnd = (st) => {
    if (!px) return null;
    const ya = Math.max(0, Math.round(st.top)), yb = Math.min(H - 1, Math.round(st.bottom)), xa = Math.max(0, Math.round(st.x0));
    const lim = Math.min(W - 1, Math.round(st.x0 + sp * 12));
    const dark = (x) => { let n = 0; for (let y = ya; y <= yb; y++) if (px[(y * W + x) * 4] < 150) n++; return n; };
    const cs = []; for (let x = xa; x <= lim; x++) cs.push(dark(x));
    const base = [...cs].sort((a, b) => a - b)[Math.floor(cs.length * 0.3)];
    const busy = (k) => cs[k] > base + Math.max(2, sp * 0.15);
    let k = 0; while (k < cs.length && !busy(k)) k++;
    if (k >= sp * 3) return null;   // (no clef there)
    // (the clef is about two and a half spaces wide: past at least one and a half of them, it ends at
    // the first clear column. A note may follow it closely — a gap of a space was not always there, and
    // the first note went with the clef)
    const k0 = k, gapNeed = Math.max(2, Math.round(sp * 0.2));
    const runEnd = (from) => { let j = from; while (j < cs.length && busy(j)) j++; return j; };
    const gapEnd = (from) => { let j = from; while (j < cs.length && !busy(j)) j++; return j; };
    k = k0 + Math.round(sp * 1.6);
    for (let run = 0; k < cs.length; k++) { if (busy(k)) run = 0; else if (++run >= gapNeed) break; }
    if (k >= cs.length) return null;
    let end = k - gapNeed + 1;
    // (then the key: as many marks as it has sharps or flats, each a narrow one)
    const nk = Math.min(7, Math.abs(st.key || 0));
    for (let j = 0, at = end; j < nk; j++) {
      const a = gapEnd(at); if (a >= cs.length || a - at > sp * 1.2) break;
      const b = runEnd(a); if (b - a > sp * 1.3) break;
      end = at = b;
    }
    return xa + end;
  };
  const segs = [], bars = [], notes = [], events = [], rests = [];
  let sx = 0;
  // every note of a staff as sounding pitch classes, with the clef and key as they change along the
  // line and the accidentals carried through the bar (as the score follower reads them)
  const pcsOf = (st, k, n) => {
    const clef0 = CLEFS[st.clef] ? st.clef : k > 0 && n === 2 ? 'bass' : 'treble';
    const bars = staffEvents(st); let key = st.key || 0; const out = [];
    bars.forEach((b, bi) => {
      if (bars.meta && bars.meta[bi] && bars.meta[bi].key !== undefined) key = bars.meta[bi].key;
      for (const it of b) {
        if (it.rest) { (out.rests ||= []).push(it.x); continue; }
        const bottom = (CLEFS[it.clef] || CLEFS[clef0]).bottom;
        const ms = it.ps.map((q) => { const s2 = bottom + q; const a = it.acc && it.acc[q] !== undefined ? it.acc[q] : keyAlter(key, s2); return midiOf(s2, a); });
        out.push({ x: it.x, pcs: ms.map((m) => ((m % 12) + 12) % 12), ms });
      }
    });
    return out;
  };
  let numOff = null;
  // (the time signature in force, from line to line: how long each bar is written, in whole notes)
  let curTime = null;
  A.systems.forEach((sys, si) => {
    const sts = sys.map((i) => A.staves[i]);
    const evAll = sts.map((st, k) => pcsOf(st, k, sts.length));
    // (the rests read in the top staff: a bar of rests only, at the start, is not played — tapping
    // along starts after them)
    const restXs = [], multis = [], lens = []; try { for (const b of staffEvents(s0Of(sts))) for (const it of b) { if (it.t > 0 && !lens.some((q) => Math.abs(q.x - it.x) < sp * 0.5)) lens.push({ x: it.x, t: it.t, full: !!(it.rest && it.full) }); if (it.rest) { restXs.push(it.x); if (it.multi > 1) multis.push({ x: it.x, n: it.multi }); } } } catch {}
    const top = clamp(Math.min(...sts.map((s) => s.top)) - sp * 3.6, 0, H), bot = clamp(Math.max(...sts.map((s) => s.bottom)) + sp * 3.6, 0, H);
    const s0 = sts[0];
    const firstHead = s0.heads.length ? Math.min(...s0.heads.map((h) => h.x)) : s0.x0 + sp * 4;
    let x0 = si === 0 ? Math.max(0, s0.x0 - sp * 0.5) : Math.max(s0.x0, firstHead - sp * 1.6);
    if (si > 0) { const ce = clefEnd(s0); if (ce != null && ce + sp * 0.3 < x0) x0 = ce + sp * 0.3; }
    const x1 = Math.min(W, s0.x1 + sp * 0.4);
    // (the barlines: with three staves or more — a part over its piano — those found in at least two of
    // them: a stem or a tie in the voice taken for a barline is not one, and a barline the voice's
    // reading missed but both hands have is one)
    let barXs = s0.bars.map((b) => b.x);
    if ((globalThis.__barVote ?? 1) && sts.length >= 3) {
      const all = sts.map((st) => (st.bars || []).map((b) => b.x));
      const cand = [...new Set(all.flat())].sort((a, b) => a - b), kept = [];
      for (const x of cand) {
        if (kept.some((y) => Math.abs(y - x) < sp * 0.8)) continue;
        const near = all.map((xs) => xs.find((y) => Math.abs(y - x) < sp * 0.8)).filter((y) => y !== undefined);
        if (near.length >= 2) { const mine = s0.bars.find((b) => Math.abs(b.x - x) < sp * 0.8); kept.push(mine ? mine.x : near.reduce((a, b) => a + b, 0) / near.length); }
      }
      barXs = kept;
    }
    const lines = barXs.filter((x) => x > x0 + sp * 1.2 && x < x1 - sp * 1.2).sort((a, b) => a - b);
    // a barline right at the start belongs to the previous line
    const cuts = [x0, ...lines, x1];
    // (the bar numbers printed over the music: a line that begins in the middle of a bar — the rest
    // of the bar before, a key changing there — has its first barline numbered as the bar before
    // was. That short piece is no bar of its own: it goes with the next)
    if (globalThis.__barNums ?? 1) {
      const nb0 = bars.length, wd = []; for (let k = 0; k + 1 < cuts.length; k++) wd.push(cuts[k + 1] - cuts[k]);
      const mw = [...wd].sort((a, b) => a - b)[wd.length >> 1] || 1;
      for (const q of s0.nums || []) {
        if (!(q.n > 0) || q.x < x0 - sp * 6 || q.x > x1) continue;
        let k = 0, bd = Infinity; for (let j = 0; j + 1 < cuts.length; j++) { const d = Math.abs(cuts[j] - q.x); if (d < bd) { bd = d; k = j; } }
        if (q.x < cuts[0] + sp * 1.5) k = 0; else if (bd > sp * 3) continue;
        const off = q.n - (nb0 + k + 1);
        if (numOff !== null && off === numOff - 1 && k === 1 && cuts.length > 3 && cuts[1] - cuts[0] < mw * 0.45) { cuts.splice(1, 1); break; }
        if (Math.abs(off) <= 2) numOff = off;
        break;
      }
    }
    const seg = { x: x0, y: top, w: x1 - x0, h: bot - top, sx, staff: s0.top - top, sX0: Math.max(0, s0.x0 - x0), sX1: Math.min(x1 - x0, s0.x1 - x0), sys: si };
    // (the first line: where its clef, key and time end — a bar deleted at the start keeps them)
    if (si === 0) { let hx = null; try { const ce = clefEnd(s0); if (ce != null) hx = ce + sp * 0.3; } catch {} if (hx == null && Number.isFinite(s0.startX) && s0.startX > s0.x0) hx = s0.startX; if (hx != null) seg.head = sx + Math.max(0, hx - x0); }
    segs.push(seg);
    const barTime = globalThis.__barTime ?? 1, tSigns = barTime ? (s0.signs || []).filter((g) => g.time && g.time[0] > 0 && g.time[1] > 0) : [];
    for (const g of tSigns) if (g.x < cuts[0] - sp * 0.5) curTime = g.time;
    // (the time signature at the head of the piece, when none came before)
    if (barTime && (globalThis.__headTime ?? 1) && !curTime && s0.time && s0.time[0] > 0 && s0.time[1] > 0) curTime = s0.time;
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = cuts[k], b = cuts[k + 1];
      for (const g of tSigns) if (g.x >= a - sp * 0.5 && g.x < b - sp * 0.5) curTime = g.time;
      const tl = curTime ? curTime[0] / curTime[1] : null;
      if (b - a < sp * 1.5) continue;
      // (past the line's last barline, a short stretch with no note on any staff: the next line's clef,
      // key or time shown in advance, not a bar)
      if ((globalThis.__tailSkip ?? 1) && k === cuts.length - 2 && k > 0 && b - a < sp * 7 && !sts.some((st) => st.heads.some((h) => h.x >= a + sp * 0.3 && h.x < b))) continue;
      const bi = bars.length;
      // the notes of this bar (top staff), for following the playing
      const inBar = s0.heads.filter((h) => h.x >= a && h.x < b).sort((p, q) => p.x - q.x);
      // (a bar that begins with a rest: its first beat has no note to be heard)
      const r0 = restXs.filter((x) => x >= a && x < b), firstR = r0.length ? Math.min(...r0) : Infinity, firstN0 = inBar.length ? inBar[0].x : Infinity;
      // (with a piano: the bar begins with a rest only when no staff plays at its start)
      const firstN = (globalThis.__rfAll ?? 1) ? Math.min(firstN0, ...sts.map((st) => { let m = Infinity; for (const h of st.heads) if (h.x >= a && h.x < b && h.x < m) m = h.x; return m; })) : firstN0;
      // (bars of rest counted together — a thick bar, or a rest, with the number of bars above it: as
      // many bars, each tapped, each its own place on the timeline)
      const mm = !inBar.length && multis.find((m) => m.x >= a && m.x < b);
      if (mm) {
        const bi0 = bars.length;
        for (let q = 0; q < mm.n; q++) bars.push({ x0: sx + (a - x0) + ((b - a) * q) / mm.n, x1: sx + (a - x0) + ((b - a) * (q + 1)) / mm.n, seg: segs.length - 1, rests: 1, restFirst: true, mm: { n: mm.n, i: q }, ...(tl ? { tl } : {}) });
        // (what the other staves play meanwhile, in the bar it falls in)
        evAll.forEach((evs, si2) => { if (si2 === 0) return; for (const e of evs) if (e.x >= a && e.x < b) events.push({ bar: bi0 + Math.min(mm.n - 1, Math.floor(((e.x - a) / (b - a)) * mm.n)), x: sx + (e.x - x0), pcs: [...e.pcs], ms: [...e.ms] }); });
        continue;
      }
      // (how long the bar is by what is written in it, in whole notes: a whole-bar rest says only "a
      // whole bar", so none)
      const inL = lens.filter((q) => q.x >= a && q.x < b), blen = inL.length && !inL.some((q) => q.full) ? inL.reduce((s2, q) => s2 + q.t, 0) : null;
      bars.push({ x0: sx + (a - x0), x1: sx + (b - x0), seg: segs.length - 1, rests: r0.length, restFirst: firstR < firstN - sp * 0.3, len: blen, ...(tl ? { tl } : {}) });
      const groups = [];
      for (const h of inBar) { const g = groups[groups.length - 1]; if (g && Math.abs(g.x - h.x) < sp * 0.5) g.ps.push({ p: h.p, acc: h.acc }); else groups.push({ x: h.x, ps: [{ p: h.p, acc: h.acc }] }); }
      for (const g of groups) notes.push({ bar: bi, x: sx + (g.x - x0), ps: g.ps });
      // every staff of the line together, as sounding pitch classes (for chords and the piano)
      const here = [];
      evAll.forEach((evs) => {
        for (const e of evs) if (e.x >= a && e.x < b) {
          const g = here.find((q) => Math.abs(q.x - e.x) < sp * 0.7);
          if (g) { for (const pc of e.pcs) if (!g.pcs.includes(pc)) g.pcs.push(pc); for (const m of e.ms) if (!g.ms.includes(m)) g.ms.push(m); } else here.push({ x: e.x, pcs: [...e.pcs], ms: [...e.ms] });
        }
      });
      here.sort((p2, q) => p2.x - q.x);
      for (const g of here) events.push({ bar: bi, x: sx + (g.x - x0), pcs: g.pcs, ms: g.ms });
      // (the rests of the top staff: where the soloist's notes stop sounding)
      for (const x of evAll[0].rests || []) if (x >= a && x < b) rests.push({ bar: bi, x: sx + (x - x0) });
    }
    sx += x1 - x0 + sp * 1.2;
  });
  // every line of music sits at the same height in the strip
  const above = Math.max(...segs.map((s) => s.staff)), below = Math.max(...segs.map((s) => s.h - s.staff));
  for (const s of segs) s.dy = above - s.staff;
  // (each staff's lines along it, and the line of music it belongs to: for laying each line straight
  // and keeping with it the slurs and marks that belong to it, wherever they reach)
  const sysOf = new Map(); A.systems.forEach((sys, si) => sys.forEach((i) => sysOf.set(i, si)));
  // (the rows of the picture each chosen line was put in, when the picker gave them: what lies there is
  // that line's, never the next one's however near)
  const bands = canvas && Array.isArray(canvas.bands) && canvas.bands.length ? canvas.bands : null;
  const bandOf = (st) => { if (!bands) return -1; const m = (st.top + st.bottom) / 2; return bands.findIndex(([a, b]) => m >= a && m <= b); };
  const staffs = A.staves.every((st) => st.edge) ? A.staves.map((st, i) => ({ sys: sysOf.has(i) ? sysOf.get(i) : -1, sp: st.sp, top: st.top, bottom: st.bottom, edge: st.edge, band: bandOf(st) })) : null;
  events.sort((p, q) => p.x - q.x);
  return { segs, bars, notes, events, width: sx - sp * 1.2, height: above + below, sp, clef: A.staves[0].clef, key: A.staves[0].key, staffs, bands, v: staffs ? 2 : 1, staffsN: Math.max(1, ...A.systems.map((sy) => sy.length)), rests };
}
function evenTimes(n) {
  const a = ST.P.trim.a + 0.4, b = ST.P.trim.b - 0.2;
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}
// The picture of the bars as one long line, plus a see-through version (just the ink).
async function prepareOverlay(o) {
  if (o.kind === 'image') {
    const bmp = await createImageBitmap(o.img).catch(() => null);
    if (bmp) ST.images.set(o.id, bmp);
    return;
  }
  const st = await buildStrip(o);
  // (what was wiped away by hand, wiped again; what was brought back, brought back)
  if (o.erase && o.erase.length) { try { applyErase(st, o.erase); } catch (e) { console.warn('erase', e); } }
  ST.strips.set(o.id, st);
}
async function buildStrip(o) {
  const st = await buildStripRaw(o);
  // the music made clean for the video: deep black ink, white paper, smooth sharp edges, enough pixels
  if ((globalThis.__cleanStrip ?? 1) && o.layout.sp) try { const s0 = o.layout.segs && o.layout.segs[0]; cleanStrip(st, o.layout.sp, s0 && s0.staff !== undefined ? ((s0.dy ?? 0) + s0.staff) * (st.k || 1) : null, spaceWanted(o)); } catch (e) { console.warn('clean strip', e); }
  return st;
}
// The line of music cleaned, as an engraver's print looks: deep ink, white paper, every outline smooth.
// A page often comes as a scan in black and white only (each of its dots a little square, so every
// slanted beam, slur and note head is a staircase), or drawn small; shown big on the video, those
// squares showed. So: the line drawn bigger, the paper's light made even, then the outline of the ink
// smoothed at the size of the scan's own dots (measured on the line itself), and only then made solid
// ink with a narrow soft edge. The staff lines are kept whole.
function grainOf(dk, W, H) {
  // the scan's dot: in a picture made of squares, no run of ink or paper along a row is shorter than
  // one square; in a fine picture short runs (the edge of a stroke) are common
  const hist = new Uint32Array(64);
  for (let y = 0; y < H; y += 3) {
    let prev = dk[y * W] > 0.5, run = 1, first = true;
    for (let x = 1; x < W; x++) {
      const v = dk[y * W + x] > 0.5;
      if (v === prev) { run++; continue; }
      if (!first) hist[Math.min(63, run)]++;
      first = false; prev = v; run = 1;
    }
  }
  let tot = 0; for (let i = 1; i < 64; i++) tot += hist[i];
  if (tot < 200) return 1;
  let acc = 0; for (let i = 1; i < 64; i++) { acc += hist[i]; if (acc >= tot * 0.08) return i; }
  return 1;
}
// (a box blur, along the rows or down the columns, by running sums: twice each way is near a bell curve)
function boxBlur(src, dst, W, H, r, horiz) {
  if (r < 1) { dst.set(src); return; }
  const n = 2 * r + 1;
  if (horiz) for (let y = 0; y < H; y++) {
    const o = y * W; let s = 0;
    for (let x = -r; x <= r; x++) s += src[o + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { dst[o + x] = s / n; s += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
  } else for (let x = 0; x < W; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += src[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { dst[y * W + x] = s / n; s += src[Math.min(H - 1, y + r + 1) * W + x] - src[Math.max(0, y - r) * W + x]; }
  }
}
// along each edge of the ink (see cleanStrip), on one piece of the line: dk the ink, sm it smoothed;
// gives sm smoothed along the edges
function alongEdges(dk, sm, W, H, gF, sig, spF, grain) {
  const N = W * H;
  const so = gblur(dk, W, H, Math.max(1, 0.6 * gF));
  const gx = new Float32Array(N), gy = new Float32Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    gx[i] = (so[i - W + 1] + 2 * so[i + 1] + so[i + W + 1]) - (so[i - W - 1] + 2 * so[i - 1] + so[i + W - 1]);
    gy[i] = (so[i + W - 1] + 2 * so[i + W] + so[i + W + 1]) - (so[i - W - 1] + 2 * so[i - W] + so[i - W + 1]);
  }
  const jxx = new Float32Array(N), jxy = new Float32Array(N), jyy = new Float32Array(N);
  for (let i = 0; i < N; i++) { jxx[i] = gx[i] * gx[i]; jxy[i] = gx[i] * gy[i]; jyy[i] = gy[i] * gy[i]; }
  // (an edge: anywhere the smoothed ink is neither paper nor solid ink, near enough)
  const edge = (v) => v > 0.02 && v < 0.98;
  // (the edge's way, and how clearly it has one, at a given reach)
  const orient = (R, edgeOf) => {
    const a = gblur(jxx, W, H, R), b = gblur(jxy, W, H, R), c = gblur(jyy, W, H, R);
    const tx = new Float32Array(N), ty = new Float32Array(N), coh = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      if (!edge(edgeOf[i])) continue;
      // (the tensor's eigenvectors: the gradient's way with the larger one, the edge across it)
      const p = a[i], q = b[i], r = c[i], d = Math.sqrt((p - r) * (p - r) + 4 * q * q), l1 = (p + r + d) / 2;
      let vx = q, vy = l1 - p; if (Math.abs(vx) + Math.abs(vy) < 1e-9) { vx = l1 - r; vy = q; }
      const m = Math.hypot(vx, vy) || 1;
      tx[i] = -vy / m; ty[i] = vx / m; coh[i] = d / (p + r + 1e-6);
    }
    return { tx, ty, coh };
  };
  const at = (img, x, y) => {
    x = x < 0 ? 0 : x > W - 1 ? W - 1 : x; y = y < 0 ? 0 : y > H - 1 ? H - 1 : y;
    const x0 = x | 0, y0 = y | 0, x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), ax = x - x0, ay = y - y0;
    return (img[y0 * W + x0] * (1 - ax) + img[y0 * W + x1] * ax) * (1 - ay) + (img[y1 * W + x0] * (1 - ax) + img[y1 * W + x1] * ax) * ay;
  };
  const WT = {}; const wts = (n) => WT[n] || (WT[n] = Array.from({ length: 2 * n + 1 }, (_, j) => Math.exp(-2 * ((j - n) / n) ** 2)));
  const along = (img, o, i, L, n) => {
    const x = i % W, y = (i / W) | 0, tx = o.tx[i], ty = o.ty[i], w = wts(n); let acc = 0, ws = 0;
    for (let k = -n; k <= n; k++) { const d = L * k / n; acc += w[k + n] * at(img, x + tx * d, y + ty * d); ws += w[k + n]; }
    return acc / ws;
  };
  { const o = orient(Math.max(1.5, 1.2 * gF), sm), base = gblur(dk, W, H, sig * 0.7), L = Math.min(2.5 * gF, 0.15 * spF), out = new Float32Array(sm);
    for (let i = 0; i < N; i++) { if (!edge(sm[i])) continue; const c = Math.min(1, Math.max(0, (o.coh[i] - 0.3) / 0.4)); if (c > 0) out[i] = c * along(base, o, i, L, 5) + (1 - c) * sm[i]; }
    sm = out; }
  if (grain >= 2) {
    const o = orient(0.4 * spF, sm), L = 1.2 * spF, out = new Float32Array(sm);
    for (let i = 0; i < N; i++) { if (!edge(sm[i])) continue; const c = Math.min(1, Math.max(0, (o.coh[i] - 0.75) / 0.15)); if (c > 0) out[i] = c * along(sm, o, i, L, 8) + (1 - c) * sm[i]; }
    sm = out;
  }

  return sm;
}
// (the largest value within r pixels, each way: rows then columns — van Herk / Gil-Werman, a few
// steps a pixel whatever the reach)
function maxLine(src, out, n, off, step, r, g, h) {
  const w = 2 * r + 1;
  for (let b0 = 0; b0 < n; b0 += w) {
    const b1 = Math.min(n, b0 + w);
    let m = -Infinity; for (let i = b0; i < b1; i++) { const v = src[off + i * step]; if (v > m) m = v; g[i] = m; }
    m = -Infinity; for (let i = b1 - 1; i >= b0; i--) { const v = src[off + i * step]; if (v > m) m = v; h[i] = m; }
  }
  for (let i = 0; i < n; i++) {
    const lo = i - r, hi = i + r;
    if (lo >= 0 && hi < n) { out[off + i * step] = Math.max(h[lo], g[hi]); continue; }
    // (near the ends the reach is cut short: looked at directly)
    let m = -Infinity; for (let q = Math.max(0, lo); q <= Math.min(n - 1, hi); q++) { const v = src[off + q * step]; if (v > m) m = v; }
    out[off + i * step] = m;
  }
}
function maxFilter(src, W, H, r) {
  const t = new Float32Array(src.length), out = new Float32Array(src.length);
  const L = Math.max(W, H), g = new Float32Array(L), h = new Float32Array(L);
  for (let y = 0; y < H; y++) maxLine(src, t, W, y * W, 1, r, g, h);
  for (let x = 0; x < W; x++) maxLine(t, out, H, x, W, r, g, h);
  return out;
}
// (a soft blur of about a given width: three box blurs each way)
function gblur(src, W, H, sig) {
  const out = new Float32Array(src);
  if (!(sig >= 0.5)) return out;
  const r = Math.max(1, Math.round((Math.sqrt(1 + 4 * sig * sig) - 1) / 2)), t = new Float32Array(src.length);
  for (let q = 0; q < 3; q++) { boxBlur(out, t, W, H, r, true); boxBlur(t, out, W, H, r, false); }
  return out;
}
// How many pixels a staff space should have in the line kept for the video: as many as the finished
// video shows it with (its size, how many bars at a time), so it is never drawn bigger than it was
// made — between 30 (as before) and 46 (more costs memory and time on the iPad)
function spaceWanted(o) {
  try {
    const L = o.layout, n = L.bars.length; if (!L.sp || !n) return 30;
    const f = FORMATS[ST.P && ST.P.format] || FORMATS['9:16'], W = f[0] || 1920;
    const band = o.band !== false && (o.mode || 'scroll') === 'scroll';
    const boxW = band ? W : W * (o.size || 0.9);
    const view = o.mode === 'static' || o.mode === 'lines' ? L.width / Math.max(1, (L.segs || []).length) : (L.width / n) * Math.max(1, o.perView || 4);
    const want = (boxW / Math.max(1, view)) * L.sp * (globalThis.__spaceK ?? 1);
    return Math.max(30, Math.min(globalThis.__spaceMax ?? 46, want));
  } catch { return 30; }
}
function cleanStrip(st, sp0, top0 = null, want = 30) {
  const T0 = performance.now(), __TM = (globalThis.__cleanT = []);
  const src = st.canvas, W0 = src.width, H0 = src.height, k0 = st.k || 1;
  const sp = sp0 * k0;
  // (the scan's dot, on the line as it is)
  let grain = 1;
  { const g0 = src.getContext('2d', { willReadFrequently: true }), d0 = g0.getImageData(0, 0, W0, H0).data, n0 = W0 * H0, dk0 = new Float32Array(n0);
    for (let i = 0, j = 0; i < n0; i++, j += 4) dk0[i] = 1 - (d0[j] * 299 + d0[j + 1] * 587 + d0[j + 2] * 114) / 255000;
    grain = Math.min(Math.max(1, sp * 0.2), grainOf(dk0, W0, H0));
    // (how much of it is in squares: a scan in black and white only has almost no grey at the edge
    // of its ink; a photo or a fine print has a soft edge all round)
    let mid = 0, ink = 0; for (let i = 0; i < n0; i += 2) { const v = dk0[i]; if (v > 0.5) ink++; if (v > 0.15 && v < 0.85) mid++; }
    st.squares = Math.min(1, Math.max(0, (0.6 - mid / Math.max(1, ink)) / 0.4)); }
  const LIMIT = /iPhone|iPod/.test(navigator.userAgent) ? 8e6 : 14e6;
  // bigger: a staff space of about 30 pixels (and more where the scan's dots are coarse)
  let f = Math.min(4, Math.max(1, want / sp));
  f = Math.min(f, Math.sqrt(LIMIT / (W0 * H0)), 32000 / W0);
  if (f < 1.08) f = 1;
  const W = Math.round(W0 * f), H = Math.round(H0 * f), spF = sp * f;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
  const id = g.getImageData(0, 0, W, H), d = id.data, N = W * H;
  const Lm = new Uint8ClampedArray(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) Lm[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;
  // the paper's own light, in blocks of a few spaces: the brightest of each block (its 90th per cent)
  const B = Math.max(16, Math.round(spF * 4)), bx = Math.ceil(W / B), by = Math.ceil(H / B), bg = new Float32Array(bx * by);
  const hist = new Uint32Array(256);
  for (let yb = 0; yb < by; yb++) for (let xb = 0; xb < bx; xb++) {
    hist.fill(0); let n = 0;
    for (let y = yb * B; y < Math.min(H, (yb + 1) * B); y += 2) for (let x = xb * B; x < Math.min(W, (xb + 1) * B); x += 2) { hist[Lm[y * W + x]]++; n++; }
    let k = 255, acc = 0; const want = n * 0.1; while (k > 0 && acc + hist[k] < want) acc += hist[k--];
    bg[yb * bx + xb] = Math.max(120, k);
  }
  const bgAt = (x, y) => { const fx = Math.min(bx - 1, Math.max(0, x / B - 0.5)), fy = Math.min(by - 1, Math.max(0, y / B - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(bx - 1, x0 + 1), y1 = Math.min(by - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    return (bg[y0 * bx + x0] * (1 - ax) + bg[y0 * bx + x1] * ax) * (1 - ay) + (bg[y1 * bx + x0] * (1 - ax) + bg[y1 * bx + x1] * ax) * ay; };
  // darkness against the paper (0 paper … 1 ink); the ink's own level: its darkest few per cent
  let dk = new Float32Array(N);
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const i = y * W + x; dk[i] = Math.max(0, 1 - Lm[i] / bgAt(x, y)); } }
  { const hs = new Uint32Array(256); let n = 0; for (let i = 0; i < N; i += 3) { const v = Math.round(dk[i] * 255); if (v > 40) { hs[v]++; n++; } }
    let k = 255, acc = 0; const want = Math.max(1, n * 0.08); while (k > 40 && acc + hs[k] < want) acc += hs[k--];
    const top = Math.max(0.25, k / 255); for (let i = 0; i < N; i++) dk[i] = Math.min(1, dk[i] / top); }
  __TM.push(['norm', Math.round(performance.now() - T0)]);
  // (the ink as printed, kept: the line cleaned below is checked against it, and never loses what is there)
  const dkN = new Float32Array(dk);
  // how soft the picture is: across the edges of its ink, how far from paper to ink (a fine print or a
  // scan: a pixel or two at this size; a soft photo or a small grey picture drawn big: many)
  let soft = 0;
  { // (measured on the edges of solid ink only — a note's head, a beam — where the picture goes from
    // paper all the way to ink: a thin line's edge never reaches full ink and would look softer than it is)
    // (on a stretch of the line in the middle: plenty of edges, a fraction of the work)
    const Wm = Math.min(W, Math.max(800, Math.round(spF * 90))), x0m = Math.max(0, Math.round((W - Wm) / 2)), Nm = Wm * H, sub = new Float32Array(Nm);
    for (let y = 0; y < H; y++) sub.set(dkN.subarray(y * W + x0m, y * W + x0m + Wm), y * Wm);
    const R = Math.max(2, Math.round(0.3 * spF)), pk = maxFilter(sub, Wm, H, R), inv = new Float32Array(Nm);
    for (let i = 0; i < Nm; i++) inv[i] = 1 - sub[i];
    const lw = maxFilter(inv, Wm, H, R);
    const ws = [];
    for (let y = 2; y < H - 2; y += 2) for (let x = 2; x < Wm - 2; x += 2) {
      const i = y * Wm + x, v = sub[i]; if (v < 0.4 || v > 0.6 || pk[i] < 0.85 || lw[i] < 0.9) continue;
      const gx = (sub[i + 1] - sub[i - 1]) / 2, gy = (sub[i + Wm] - sub[i - Wm]) / 2, gm = Math.hypot(gx, gy);
      if (gm < 0.01) continue;
      ws.push(Math.min(40, 0.5 / gm / 1.35));
    }
    // (the blur's width, as a bell curve's: the middle of what was measured)
    if (ws.length > 100) { ws.sort((p2, q2) => p2 - q2); soft = ws[ws.length >> 1]; } }
  st.soft = soft;
  __TM.push(['soft', Math.round(performance.now() - T0)]);
  // a soft picture made sharp before its outline is decided: the blur measured above undone a few rounds
  // (Richardson-Lucy), so a stem crossing a staff line stays a stem and a note's head keeps its shape
  const isSoft = (globalThis.__deblur ?? 1) && soft > Math.max(1.5, 1.1 * f);
  if (isSoft) {
    const sigB = Math.min(0.2 * spF, 0.85 * soft), it = 6, eps = 1e-3;
    const obs = new Float32Array(N); for (let i = 0; i < N; i++) obs[i] = dk[i] + eps;
    let est = new Float32Array(obs);
    for (let r = 0; r < it; r++) {
      const conv = gblur(est, W, H, sigB);
      for (let i = 0; i < N; i++) conv[i] = obs[i] / Math.max(eps, conv[i]);
      const back = gblur(conv, W, H, sigB);
      for (let i = 0; i < N; i++) est[i] = Math.min(1.5, est[i] * back[i]);
    }
    for (let i = 0; i < N; i++) dk[i] = Math.min(1, Math.max(0, est[i] - eps));
  }
  const dkD = isSoft ? new Float32Array(dk) : null;
  __TM.push(['rl', Math.round(performance.now() - T0)]);
  // the staff's five lines: each at its own height and thickness as measured on the line (before any
  // smoothing), and where along the line the staff is printed (most of its lines there, close by)
  const ls = []; let t0 = 0, cnt = null, need = 99;
  if (top0 !== null) {
    const prof = new Float32Array(H); for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x += 3) n += dk[y * W + x]; prof[y] = n / Math.ceil(W / 3); }
    for (let k = 0; k < 5; k++) {
      const want = top0 * f + k * spF; let best = -1, bv = -1;
      for (let y = Math.max(0, Math.round(want - spF * 0.3)); y <= Math.min(H - 1, Math.round(want + spF * 0.3)); y++) if (prof[y] > bv) { bv = prof[y]; best = y; }
      if (best < 0 || bv < 0.2) continue;
      // (its middle and thickness from the rows above half its darkness)
      let y0 = best, y1 = best; while (y0 > 0 && prof[y0 - 1] > bv * 0.5) y0--; while (y1 < H - 1 && prof[y1 + 1] > bv * 0.5) y1++;
      let sw = 0, sy = 0; for (let y = y0; y <= y1; y++) { sw += prof[y]; sy += prof[y] * y; }
      ls.push({ y: sy / sw, t: Math.max(1, Math.min(spF * 0.3, y1 - y0 + 1)) });
    }
    // (the lines found must be the page's own: evenly spaced, each on printed ink along most of the line)
    if (ls.length >= 4) {
      const ys = ls.map((q) => q.y).sort((p2, q2) => p2 - q2), gaps = ys.slice(1).map((y, i) => y - ys[i]), mg = gaps.reduce((p2, q2) => p2 + q2, 0) / gaps.length;
      const even = gaps.every((q2) => Math.abs(q2 - mg) < 0.12 * spF) && Math.abs(mg - spF) < 0.2 * spF;
      const ref = isSoft ? dk : dkN, onInk = ls.every((q) => { let on = 0, n = 0; const yy = Math.round(q.y); for (let x = 0; x < W; x += 4) { n++; if (ref[yy * W + x] > 0.3) on++; } return on > n * 0.5; });
      if (!even || !onInk) ls.length = 0;
    }
    if (ls.length >= 4) {
      t0 = ls.map((q) => q.t).sort((p2, q2) => p2 - q2)[ls.length >> 1];
      // (where the staff is printed: most of its lines there — then all five are drawn; a scan's
      // thinnest line, faint in places, is not left broken)
      const win = Math.max(4, Math.round(spF * 1.5));
      cnt = new Uint8Array(W);
      for (const q of ls) {
        const on = new Uint8Array(W);
        for (let x = 0; x < W; x++) { let m = 0; for (let y = Math.round(q.y - t0); y <= Math.round(q.y + t0); y++) if (y >= 0 && y < H && dk[y * W + x] > m) m = dk[y * W + x]; on[x] = m > 0.3 ? 1 : 0; }
        const cs = new Int32Array(W + 1); for (let x = 0; x < W; x++) cs[x + 1] = cs[x] + on[x];
        for (let x = 0; x < W; x++) { const a0 = Math.max(0, x - win), a1 = Math.min(W, x + win + 1); if (cs[a1] - cs[a0] >= (a1 - a0) * 0.6) cnt[x]++; }
      }
      need = Math.ceil(ls.length * 0.6);
      // the printed lines taken away where they are only line (no note, stem or sign on them), to be
      // drawn again straight and even: a scan's lines are beaded, broken, bent. Beside a wide sign (a
      // note's head, a C, a clef) a short stretch stays as printed: it may be the sign's own stroke.
      if ((globalThis.__staffOff ?? 1) && !isSoft) {
        const lim = t0 + Math.max(1.5, 0.05 * spF), minL = 0.3 * spF, wideL = 0.25 * spF, keepL = spF;
        for (const q of ls) {
          const rem = new Uint8Array(W), ra = new Int32Array(W), rb = new Int32Array(W);
          const ya = Math.floor(q.y - t0 / 2), yb = Math.ceil(q.y + t0 / 2);
          for (let x = 0; x < W; x++) {
            let a = -1, b = -1;
            for (let y = Math.max(0, ya); y <= Math.min(H - 1, yb); y++) if (dk[y * W + x] > 0.5) { if (a < 0) a = y; b = y; }
            if (a < 0) continue;
            while (a > 0 && dk[(a - 1) * W + x] > 0.5) a--;
            while (b < H - 1 && dk[(b + 1) * W + x] > 0.5) b++;
            if (b - a + 1 <= lim) { rem[x] = 1; ra[x] = a; rb[x] = b; }
          }
          const wide = (x0, d) => { let n = 0; for (let x = x0; x >= 0 && x < W && !rem[x] && n < wideL + 1; x += d) n++; return n >= wideL; };
          for (let x = 0; x < W;) {
            if (!rem[x]) { x++; continue; }
            let e = x; while (e + 1 < W && rem[e + 1]) e++;
            const len = e - x + 1, near = (x > 0 && wide(x - 1, -1)) || (e + 1 < W && wide(e + 1, 1));
            if (len >= minL && !(near && len < keepL)) for (let xx = x; xx <= e; xx++) for (let y = Math.max(0, ra[xx] - 2); y <= Math.min(H - 1, rb[xx] + 2); y++) dk[y * W + xx] = 0;
            x = e + 1;
          }
        }
      }
    }
  }
  __TM.push(['staff', Math.round(performance.now() - T0)]);
  // the outline smoothed: about as wide as the scan's own dots, or a touch for a fine print (still sharp
  // at the size it is shown)
  // (the scan's own squares count only as far as the scan is made of squares: a soft photo's
  // "grain" is its blur, not squares to be smoothed away)
  const sq = st.squares ?? 0, gF = f * (1 + (grain - 1) * sq);
  const sig = Math.max(spF * 0.06, 0.45 * gF * sq);
  let sm = gblur(dk, W, H, sig);
  // then along each edge: a coarse scan's stairs and beads smoothed out along the stroke (a curve's
  // too), and along an edge straight for a space or more (a beam, a hairpin, a slur) the stairs made
  // one straight edge. Only where there is an edge.
  if ((globalThis.__alongEdge ?? 1) && sq > 0) {
    // (in pieces along the line, each with a margin, so a long line never needs much memory at once)
    const M = Math.ceil(1.2 * spF + 1.2 * spF + 8), step = Math.max(256, Math.floor((globalThis.__tilePx ?? 1.5e6) / H) - 2 * M);
    if (W <= step + 2 * M) sm = alongEdges(dk, sm, W, H, gF, sig, spF, grain * sq);
    else {
      const out = new Float32Array(sm);
      for (let x0 = 0; x0 < W; x0 += step) {
        const a0 = Math.max(0, x0 - M), a1 = Math.min(W, x0 + step + M), w = a1 - a0;
        const d1 = new Float32Array(w * H), s1 = new Float32Array(w * H);
        for (let y = 0; y < H; y++) { d1.set(dk.subarray(y * W + a0, y * W + a1), y * w); s1.set(sm.subarray(y * W + a0, y * W + a1), y * w); }
        const r1 = alongEdges(d1, s1, w, H, gF, sig, spF, grain * sq);
        const e1 = Math.min(W, x0 + step);
        for (let y = 0; y < H; y++) out.set(r1.subarray(y * w + (x0 - a0), y * w + (e1 - a0)), y * W + x0);
      }
      sm = out;
    }
  }
  __TM.push(['along', Math.round(performance.now() - T0)]);
  // the thin strokes kept: a stem or a ledger line printed a hair wide (a pixel of a small scan) fades
  // to grey in the smoothing and would fall away with the paper. Where the ink as printed runs on in a
  // thin line for most of a space, that line is kept, as wide as printed.
  if (globalThis.__thinKeep ?? 1) {
    const th = 0.3, minRun = Math.max(6, 0.7 * spF), thin = Math.max(2, 0.22 * spF), gap = Math.max(2, Math.round(0.25 * spF));
    const hrun = new Uint16Array(N), vrun = new Uint16Array(N);
    for (let y = 0; y < H; y++) { let x = 0; while (x < W) { if (dk[y * W + x] <= th) { x++; continue; } let e = x; while (e < W && dk[y * W + e] > th) e++; const L = Math.min(65535, e - x); for (let q = x; q < e; q++) hrun[y * W + q] = L; x = e; } }
    for (let x = 0; x < W; x++) { let y = 0; while (y < H) { if (dk[y * W + x] <= th) { y++; continue; } let e = y; while (e < H && dk[e * W + x] > th) e++; const L = Math.min(65535, e - y); for (let q = y; q < e; q++) vrun[q * W + x] = L; y = e; } }
    // (upright and thin: a stem — its pieces joined across a small break, as a worn print has them)
    const thinV = (i) => dk[i] > th && hrun[i] <= thin, thinH = (i) => dk[i] > th && vrun[i] <= thin;
    for (let x = 0; x < W; x++) {
      let y = 0;
      while (y < H) {
        if (!thinV(y * W + x)) { y++; continue; }
        let e = y, last = y;
        while (e < H) { if (thinV(e * W + x)) { last = e; e++; continue; } if (e - last <= gap) { e++; continue; } break; }
        if (last - y + 1 >= minRun) for (let q = y; q <= last; q++) { const i = q * W + x; sm[i] = Math.max(sm[i], dk[i] > th ? 0.5 + 0.5 * Math.min(1, dk[i] / 0.6) : 0.85); }
        y = last + 1;
      }
    }
    // (flat and thin: a ledger line — above or below the staff only: inside it, a flat thin line is a
    // staff line's, drawn again below)
    const yTop = ls.length >= 4 ? Math.min(...ls.map((q) => q.y)) - spF * 0.5 : -1, yBot = ls.length >= 4 ? Math.max(...ls.map((q) => q.y)) + spF * 0.5 : -1;
    for (let y = 0; y < H; y++) {
      if (yTop >= 0 && y > yTop && y < yBot) continue;
      let x = 0;
      while (x < W) {
        if (!thinH(y * W + x)) { x++; continue; }
        let e = x, last = x;
        while (e < W) { if (thinH(y * W + e)) { last = e; e++; continue; } if (e - last <= gap) { e++; continue; } break; }
        if (last - x + 1 >= minRun) for (let q = x; q <= last; q++) { const i = y * W + q; if (dk[i] > th) sm[i] = Math.max(sm[i], 0.5 + 0.5 * Math.min(1, dk[i] / 0.6)); }
        x = last + 1;
      }
      // (a ledger line through a note's head: its ends beside the head are short, but the line with the
      // head is long — the ends kept, so the head stays a head with a line through it)
      for (let x2 = 0; x2 < W; x2++) { const i = y * W + x2; if (thinH(i) && hrun[i] >= minRun * 0.8 && sm[i] < 0.6) sm[i] = Math.max(sm[i], 0.5 + 0.5 * Math.min(1, dk[i] / 0.6)); }
    }
  }
  __TM.push(['thin', Math.round(performance.now() - T0)]);
  dk = sm;
  // the staff lines drawn again, straight and even, where the page has them (as thick as printed, but
  // never heavier than a fifth of a space)
  if (cnt) {
    const t = Math.min(Math.max(t0, 0.09 * spF), 0.2 * spF);
    for (const q of ls) for (let x = 0; x < W; x++) {
      if (cnt[x] < need) continue;
      for (let y = Math.floor(q.y - t / 2 - 1); y <= Math.ceil(q.y + t / 2 + 1); y++) {
        if (y < 0 || y >= H) continue;
        const v = Math.min(1, Math.max(0, t / 2 + 0.5 - Math.abs(y - q.y)));
        const i = y * W + x; if (v > dk[i]) dk[i] = v;
      }
    }
  }
  __TM.push(['redraw', Math.round(performance.now() - T0)]);
  // solid ink, white paper, a narrow smooth edge (about a pixel and a half of the line as drawn). A thin
  // stroke (a slur's end, a hairline of a digit or a letter) is fainter than a wide one once smoothed: it is
  // judged by its own darkness nearby, at half of it, so it keeps its printed width instead of breaking up.
  // (the edge about a pixel and a half wide however the line was smoothed: soft enough to stay smooth
  // when the line is shown a little bigger, never a hard step from paper to ink)
  const half = (globalThis.__edgeW ?? 1) ? Math.min(0.2, Math.max(0.09, 1.5 / (5.01 * sig))) : 0.09, A = new Float32Array(N);
  let peak = null;
  if (globalThis.__halfPeak ?? 1) { peak = maxFilter(dk, W, H, Math.max(2, Math.round(0.12 * spF))); }
  for (let i = 0; i < N; i++) {
    const mid = peak ? Math.min(0.5, Math.max(0.2, 0.5 * peak[i])) : 0.5;
    const lo = Math.max(0.08, mid - half), hi = mid + half;
    let a = (dk[i] - lo) / (hi - lo); a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
    A[i] = peak && peak[i] < 0.28 ? 0 : a;
  }
  __TM.push(['peak', Math.round(performance.now() - T0)]);
  // checked against the page as printed: no ink lost, none made up. If the cleaning went wrong here
  // (an unusual page), the line is shown as printed, only made clean and sharp — never worse.
  let lost = 0, made = 0, inkN = 0;
  { const near = maxFilter(A, W, H, Math.max(2, Math.round(0.08 * spF))), nearN = maxFilter(dkN, W, H, Math.max(2, Math.round(0.08 * spF)));
    for (let i = 0; i < N; i += 2) { if (dkN[i] > 0.5) { inkN++; if (near[i] < 0.25) lost++; } if (A[i] > 0.75 && nearN[i] < 0.15) made++; } }
  st.lost = lost / Math.max(1, inkN); st.made = made / Math.max(1, inkN);
  // (a soft picture is never cut into solid ink: blurred strokes run into each other, and a hard edge
  // there makes blots where a stem crosses a line. It is made sharp and clean, its tones kept)
  const gentle = (globalThis.__gentle ?? 0) || isSoft || st.lost > 0.02 || st.made > 0.12;
  st.gentle = !!gentle;
  if (gentle) {
    // (the page's own ink — or, if soft, the ink made sharp above — sharpened a little more, the paper
    // made white and the ink deep)
    const base = dkD || dkN, bl = gblur(base, W, H, Math.max(1, (dkD ? 1.2 : 0.6) * f)), amt = dkD ? 1.4 : 0.9, lo2 = dkD ? 0.16 : 0.12, wd = dkD ? 0.6 : 0.5;
    const sh = new Float32Array(N); for (let i = 0; i < N; i++) sh[i] = base[i] + amt * (base[i] - bl[i]);
    // (soft: each point judged against the darkest ink close by — where a stem crosses a line, the corner
    // between them is half as dark as the strokes and goes; a faint thin stroke is judged by its own ink)
    const veryS = dkD && soft > 2.4 * f, pk = veryS ? maxFilter(sh, W, H, Math.max(2, Math.round(0.1 * spF))) : null;
    for (let i = 0; i < N; i++) {
      const v = sh[i]; let a;
      if (pk) { const p2 = Math.min(1, Math.max(0.3, pk[i])); a = (v - 0.42 * p2) / (0.3 * p2); }
      else a = (v - lo2) / wd;
      A[i] = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
    }
    // (very soft: the staff's lines drawn again, straight and even, where the page has them)
    if (veryS && cnt) {
      const t = Math.min(Math.max(t0 * 0.6, 0.08 * spF), 0.14 * spF);
      for (const q of ls) for (let x = 0; x < W; x++) {
        if (cnt[x] < need) continue;
        for (let y = Math.floor(q.y - t / 2 - 1); y <= Math.ceil(q.y + t / 2 + 1); y++) { if (y < 0 || y >= H) continue; const v = Math.min(1, Math.max(0, t / 2 + 0.5 - Math.abs(y - q.y))), i = y * W + x; if (v > A[i]) A[i] = v; }
      }
    }
  }
  __TM.push(['check', Math.round(performance.now() - T0)]);
  for (let i = 0, j = 0; i < N; i++, j += 4) { const v = 255 - A[i] * (255 - 18); d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; }
  __TM.push(['out', Math.round(performance.now() - T0)]);
  g.putImageData(id, 0, 0);
  src.width = src.height = 0;
  st.canvas = c; st.k = k0 * f; st.grain = grain;
  if (st.mask) st.mask.width = st.mask.height = 0;
  st.mask = inkMask(c); st.tinted && st.tinted.clear(); dropMips(st);
  globalThis.__cleanMs = Math.round(performance.now() - T0);
  globalThis.__cleanInfo = { soft: +soft.toFixed(2), lost: +st.lost.toFixed(4), made: +st.made.toFixed(4), gentle: st.gentle, deblur: !!isSoft, staff: ls.length };
}
async function buildStripRaw(o) {
  const bmp = await createImageBitmap(o.img);
  const L = o.layout;
  if (L.staffs && L.segs.every((q) => q.sys !== undefined)) {
    try { const st = straightStrip(L, bmp); bmp.close && bmp.close(); return st; }
    catch (e) { console.warn('straight strip', e); }
  }
  const c = document.createElement('canvas'); c.width = Math.ceil(L.width); c.height = Math.ceil(L.height);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  for (const s of L.segs) g.drawImage(bmp, s.x, s.y, s.w, s.h, s.sx, s.dy ?? (c.height - s.h) / 2, s.w, s.h);
  bmp.close && bmp.close();
  // join the lines: the staff runs on through the gaps, so it reads as one endless line
  if (L.sp && L.segs.length > 1) {
    const s0 = L.segs[0], top = (s0.dy ?? 0) + s0.staff;
    g.fillStyle = '#1a1a1a';
    const th = Math.max(1, L.sp * 0.1);
    for (let i = 0; i + 1 < L.segs.length; i++) {
      const A = L.segs[i], B = L.segs[i + 1];
      const xa = A.sx + (A.sX1 ?? A.w) - 1, xb = B.sx + (B.sX0 ?? 0) + 1;
      if (A.sX1 !== undefined) g.fillStyle = '#fff', g.fillRect(xa + 2, (A.dy ?? 0), B.sx + (B.sX0 ?? 0) - xa - 2, c.height), g.fillStyle = '#1a1a1a';
      for (let k = 0; k < 5; k++) g.fillRect(xa, Math.round(top + k * L.sp - th / 2), xb - xa, th);
    }
  }
  // the ink alone: dark becomes opaque, paper becomes clear
  return { canvas: c, mask: inkMask(c), tinted: new Map() };
}
function inkMask(c, m = document.createElement('canvas')) {
  m.width = c.width; m.height = c.height;
  const id = c.getContext('2d').getImageData(0, 0, c.width, c.height); const d = id.data;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; const a = clamp((235 - v) * 1.6, 0, 255); d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a; }
  m.getContext('2d').putImageData(id, 0, 0);
  return m;
}
// Strokes on the long line (wipe away: paper over it; bring back: the line as it was, there). Kept in
// the line's own measure (its height is 1), so they fit however big the line is made.
function strokePath(g, k, H) {
  const p = k.p; g.beginPath(); g.moveTo(p[0] * H, p[1] * H);
  if (p.length === 2) g.lineTo(p[0] * H + 0.01, p[1] * H);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * H, p[i + 1] * H);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = k.r * 2 * H;
}
function paintStroke(c, k, orig) {
  const g = c.getContext('2d'), H = c.height;
  if (k.m === 'e' || !orig) { g.save(); strokePath(g, k, H); g.strokeStyle = '#fff'; g.stroke(); g.restore(); return; }
  // (brought back: only inside the stroke, the line as it first was)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < k.p.length; i += 2) { x0 = Math.min(x0, k.p[i]); x1 = Math.max(x1, k.p[i]); y0 = Math.min(y0, k.p[i + 1]); y1 = Math.max(y1, k.p[i + 1]); }
  const r = k.r * H, X0 = Math.max(0, Math.floor(x0 * H - r - 2)), Y0 = Math.max(0, Math.floor(y0 * H - r - 2)), X1 = Math.min(c.width, Math.ceil(x1 * H + r + 2)), Y1 = Math.min(H, Math.ceil(y1 * H + r + 2));
  if (X1 <= X0 || Y1 <= Y0) return;
  const t = document.createElement('canvas'); t.width = X1 - X0; t.height = Y1 - Y0;
  const tg = t.getContext('2d'); tg.translate(-X0, -Y0); strokePath(tg, k, H); tg.strokeStyle = '#000'; tg.stroke();
  tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.drawImage(orig, X0, Y0, t.width, t.height, 0, 0, t.width, t.height);
  g.drawImage(t, X0, Y0); t.width = t.height = 0;
}
function applyErase(st, strokes) {
  const needOrig = strokes.some((k) => k.m === 'r');
  let orig = null;
  if (needOrig) { orig = document.createElement('canvas'); orig.width = st.canvas.width; orig.height = st.canvas.height; orig.getContext('2d').drawImage(st.canvas, 0, 0); }
  for (const k of strokes) paintStroke(st.canvas, k, orig);
  if (orig) orig.width = orig.height = 0;
  inkMask(st.canvas, st.mask); st.tinted.clear(); dropMips(st);
}
// The long line, laid straight and whole. Every mark on the picture (a note, a slur, a dynamic, a
// fingering) is a piece of ink: each piece goes with the line of music it belongs to (the staff it
// touches, else the nearest one), so a slur reaching up over the line above is kept whole and the
// notes of the line above never come along. Each line is then laid straight (a scan a little turned
// or curved: its staff made level along its whole length), and the lines are joined at the same
// height, their staff lines running on from one to the next.
function straightStrip(L, bmp) {
  const W = bmp.width, H = bmp.height;
  const src = document.createElement('canvas'); src.width = W; src.height = H;
  const sg = src.getContext('2d', { willReadFrequently: true }); sg.fillStyle = '#fff'; sg.fillRect(0, 0, W, H); sg.drawImage(bmp, 0, 0);
  const px = sg.getImageData(0, 0, W, H).data; src.width = src.height = 0;
  const N = W * H, lum = new Uint8Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) lum[i] = (px[j] * 299 + px[j + 1] * 587 + px[j + 2] * 114) / 1000;
  // (ink: anything clearly darker than the paper, the thin grey staff lines of a page drawn small too)
  const INK = 215, SOFT = 248;
  // the pieces of ink (8 neighbours), by two passes and a union-find
  const lab = new Int32Array(N).fill(-1);
  let par = new Int32Array(1 << 16), nl = 0;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) { if (a < b) par[b] = a; else par[a] = b; } };
  for (let y = 0; y < H; y++) {
    const r = y * W;
    for (let x = 0; x < W; x++) {
      const i = r + x; if (lum[i] >= INK) continue;
      let l = -1;
      const nb = [x > 0 ? lab[i - 1] : -1, y > 0 && x > 0 ? lab[i - W - 1] : -1, y > 0 ? lab[i - W] : -1, y > 0 && x < W - 1 ? lab[i - W + 1] : -1];
      for (const q of nb) if (q >= 0) { if (l < 0) l = q; else unite(l, q); }
      if (l < 0) { if (nl >= par.length) { const p2 = new Int32Array(par.length * 2); p2.set(par); par = p2; } par[nl] = nl; l = nl++; }
      lab[i] = l;
    }
  }
  const box = new Map();   // root -> [x0, y0, x1, y1, n]
  for (let i = 0; i < N; i++) {
    if (lab[i] < 0) continue;
    const r = find(lab[i]); lab[i] = r;
    const x = i % W, y = (i / W) | 0; let b = box.get(r);
    if (!b) box.set(r, (b = [x, y, x, y, 0]));
    if (x < b[0]) b[0] = x; if (x > b[2]) b[2] = x; if (y < b[1]) b[1] = y; if (y > b[3]) b[3] = y; b[4]++;
  }
  // where a staff's top and bottom lines are at x (along its edge, a sample every few points)
  const edgeAt = (st, x) => {
    const e = st.edge; if (x <= e[0][0]) return [e[0][1], e[0][2]];
    for (let k = 1; k < e.length; k++) if (x <= e[k][0]) { const f = (x - e[k - 1][0]) / Math.max(1e-3, e[k][0] - e[k - 1][0]); return [e[k - 1][1] + f * (e[k][1] - e[k - 1][1]), e[k - 1][2] + f * (e[k][2] - e[k - 1][2])]; }
    const z = e[e.length - 1]; return [z[1], z[2]];
  };
  const staffs = L.staffs.filter((st) => st.sys >= 0);
  const owner = new Map(), loose = [];
  for (const [r, b] of box) {
    if (b[4] < 3) continue;   // (specks)
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    let best = -1, bo = 0, gap = Infinity, near = -1;
    const bi = L.bands ? L.bands.findIndex(([a, z]) => cy >= a && cy <= z) : -1;
    const cands = bi >= 0 && staffs.some((st) => st.band === bi) ? staffs.filter((st) => st.band === bi) : staffs;
    for (const st of cands) {
      const [yT, yB] = edgeAt(st, cx), m = st.sp * 0.3;
      const ov = Math.min(b[3], yB + m) - Math.max(b[1], yT - m);
      if (ov > bo) { bo = ov; best = st.sys; }
      const g = b[3] < yT ? yT - b[3] : b[1] > yB ? b[1] - yB : 0;
      if (g < gap) { gap = g; near = st.sys; }
    }
    // (a mark cut by the edge of the picture — words or a number above the first line or below the
    // last, half in the picture, or the bottom of the line above — is left out: only whole marks go on
    // the line, never halves. A note whose stem is cut stays: most of it is on its staff)
    const edge = b[1] <= 1 || b[3] >= H - 2 || b[0] <= 1 || b[2] >= W - 2;
    if (edge && bo < 0.3 * (b[3] - b[1] + 1)) { owner.set(r, -3); continue; }
    owner.set(r, best >= 0 ? best : near);
    if (best < 0) loose.push(r);
  }
  // (and what was written with it: the other letters of the same words, the dot of an i, the rest of a
  // number — marks off the staves lying close beside one left out go too, so no word is left half there)
  {
    const reach = Math.max(3, (L.sp || 10) * 0.6);
    let gone = [...owner].filter(([, v]) => v === -3).map(([r]) => box.get(r));
    for (let pass = 0; pass < 12 && gone.length; pass++) {
      const next = [];
      for (let k = loose.length - 1; k >= 0; k--) {
        const r = loose[k], b = box.get(r);
        if (gone.some((q) => b[0] - reach <= q[2] && q[0] - reach <= b[2] && b[1] - reach <= q[3] && q[1] - reach <= b[3])) { owner.set(r, -3); next.push(b); loose.splice(k, 1); }
      }
      gone = next;
    }
  }
  // (marks of the line before or after, whole but cut off from their own staff by the edge of the
  // picture — the dynamics and numbers under a line half in the picture — go with that line, not this
  // one: a mark between what the edge cut and the first (or last) staff goes with whichever it is nearer)
  {
    const topSt = (x) => Math.min(...staffs.map((st) => edgeAt(st, x)[0])), botSt = (x) => Math.max(...staffs.map((st) => edgeAt(st, x)[1]));
    const cut = [];
    for (const [r, v] of owner) if (v === -3) cut.push(box.get(r));
    const span = (L.sp || 10) * 3;
    if (staffs.length && cut.length) for (const r of loose) {
      if (owner.get(r) === -3) continue;
      const b = box.get(r), cx = (b[0] + b[2]) / 2, yT = topSt(cx), yB = botSt(cx);
      // (only what the edge cut near it, side by side with it, counts)
      let up = Infinity, down = Infinity;
      for (const q of cut) {
        if (q[2] < b[0] - span || q[0] > b[2] + span) continue;
        if (q[3] < b[1]) up = Math.min(up, b[1] - q[3]);
        if (q[1] > b[3]) down = Math.min(down, q[1] - b[3]);
      }
      if (b[3] < yT && up < (yT - b[3]) * 0.75) owner.set(r, -3);
      else if (b[1] > yB && down < (b[1] - yB) * 0.75) owner.set(r, -3);
    }
  }
  const ownerAt = (i) => (lab[i] >= 0 ? (owner.has(lab[i]) ? owner.get(lab[i]) : -2) : -1);
  // each line of music, laid straight
  const outs = L.segs.map((s) => {
    const first = staffs.find((st) => st.sys === s.sys) || staffs[0];
    const x0 = Math.max(0, Math.round(s.x)), w = Math.max(1, Math.min(W - x0, Math.round(s.w)));
    const mid = x0 + w / 2, [mT, mB] = edgeAt(first, mid), yc0 = (mT + mB) / 2;
    // (how far each column is moved to lay the staff level: a smooth curve through where the staff was
    // found — a slight turn and bow of a scan — never the little jumps of each measurement, which drew
    // a step in the staff lines; a staff already level is not moved at all)
    const spS = first.sp || L.sp || 10;
    const cen = new Float64Array(w); for (let x = 0; x < w; x++) { const [yT, yB] = edgeAt(first, x0 + x); cen[x] = (yT + yB) / 2; }
    // (averaged over about four spaces each side: the staff's own gentle curve kept, the jitter gone)
    const R = Math.max(6, Math.round(spS * 2)), pre = new Float64Array(w + 1); for (let x = 0; x < w; x++) pre[x + 1] = pre[x] + cen[x];
    const sm = (x) => { const a0 = Math.max(0, x - R), a1 = Math.min(w, x + R + 1); return (pre[a1] - pre[a0]) / (a1 - a0); };
    // (in whole pixels a staff line steps up or down a pixel where the shift changes: seen in a video
    // as dashes along it. By parts of a pixel it runs on smoothly; its edges, softer for it, are made
    // crisp again when the line is cleaned — without that, whole pixels)
    const exact = globalThis.__cleanStrip ?? 1;
    const d = new Float32Array(w); { const c0 = sm(Math.floor(w / 2)); for (let x = 0; x < w; x++) d[x] = exact ? c0 - sm(x) : Math.round(c0 - sm(x)); }
    let dmin = 0, dmax = 0; for (let x = 0; x < w; x++) { if (d[x] < dmin) dmin = d[x]; if (d[x] > dmax) dmax = d[x]; }
    if (dmax - dmin < 0.75) { d.fill(0); dmin = dmax = 0; }
    // the rows its ink reaches
    let top = Infinity, bot = -Infinity;
    for (const [r, b] of box) if (owner.get(r) === s.sys && b[2] >= x0 && b[0] < x0 + w) { if (b[1] < top) top = b[1]; if (b[3] > bot) bot = b[3]; }
    if (!isFinite(top)) { top = Math.max(0, Math.round(mT - s.staff)); bot = Math.min(H - 1, Math.round(top + s.h)); }
    top = Math.max(0, top - 2); bot = Math.min(H - 1, bot + 2);
    const oTop = top + Math.floor(dmin), h = bot - top + 2 + Math.ceil(dmax) - Math.floor(dmin);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const out = g.createImageData(w, h); const od = out.data; od.fill(255);
    const col = new Uint8Array(bot - top + 1);
    for (let x = 0; x < w; x++) {
      const X = x0 + x, dx = d[x];
      // (this column's ink that belongs to this line: the rest is paper)
      for (let y = top; y <= bot; y++) {
        const i = y * W + X, v = lum[i]; col[y - top] = 255; if (v >= SOFT) continue;
        let mine = ownerAt(i) === s.sys;
        // (the soft edge of a mark goes with the mark)
        if (!mine && lab[i] < 0) for (let dy = -1; dy <= 1 && !mine; dy++) for (let ddx = -1; ddx <= 1; ddx++) { const yy = y + dy, xx = X + ddx; if (yy < 0 || yy >= H || xx < 0 || xx >= W) continue; if (ownerAt(yy * W + xx) === s.sys) { mine = true; break; } }
        if (mine) col[y - top] = v;
      }
      // moved by dx (a part of a pixel too: the two rows it falls between, blended)
      const fl = Math.floor(dx), fr = dx - fl;
      for (let k = 0; k <= bot - top + 1; k++) {
        const a0 = k < col.length ? col[k] : 255, a1 = k > 0 ? col[k - 1] : 255;
        const v = fr ? a0 * (1 - fr) + a1 * fr : a0; if (v >= 254.5) continue;
        const oy = top + k + fl - oTop; if (oy < 0 || oy >= h) continue;
        const o = (oy * w + x) * 4; od[o] = od[o + 1] = od[o + 2] = v;
      }
    }
    g.putImageData(out, 0, 0);
    const lines = (xx) => { const [yT, yB] = edgeAt(first, x0 + xx), dd = d[Math.max(0, Math.min(w - 1, xx))]; return [yT + dd - oTop, yB + dd - oTop]; };
    return { c, staffTop: mT - oTop, h, lines };
  });
  // Where the five lines really are at each end of each line of music (a column near the end with just
  // the five lines in it: clear of barlines, clefs and notes), so one line's staff meets the next one's
  // exactly, line for line, however the picture was laid straight.
  const sp0 = L.sp || 10;
  const fiveAt = (q, from, dir) => {
    const cv = q.c, w = cv.width, h = cv.height; if (w < 4 || h < 4) return null;
    const d = cv.getContext('2d').getImageData(0, 0, w, h).data;
    for (let k = 0; k < sp0 * 14 && from + dir * k >= 0 && from + dir * k < w; k += 1) {
      const x = Math.round(from + dir * k), runs = []; let run = -1;
      for (let y = 0; y <= h; y++) { const dk = y < h && d[(y * w + x) * 4] < 205; if (dk && run < 0) run = y; if (!dk && run >= 0) { runs.push([run, y - 1]); run = -1; } }
      const thin = runs.filter((r) => r[1] - r[0] <= sp0 * 0.35);
      if (thin.length !== 5 || runs.length !== 5) continue;
      // (each line's middle weighed by how dark each of its rows is: to a part of a pixel)
      const mids = thin.map((r) => { let sw = 0, sy = 0; for (let y = Math.max(0, r[0] - 1); y <= Math.min(h - 1, r[1] + 1); y++) { const wv = 255 - d[(y * w + x) * 4]; sw += wv; sy += wv * y; } return sw > 0 ? sy / sw : (r[0] + r[1]) / 2; }), gaps = mids.slice(1).map((m, i) => m - mids[i]);
      if (gaps.every((gg) => Math.abs(gg - sp0) < sp0 * 0.3)) {
        mids.x = x;
        // (the lines as they look on average over the columns beside it that hold nothing but them —
        // one column alone may be a little darker or lighter than the staff around it, and the join
        // then showed as darker pieces of line)
        const col = new Float32Array(h); let n = 0;
        for (let j = 0; j < sp0 * 4 && n < 16; j++) {
          const xx = Math.round(x + dir * j); if (xx < 0 || xx >= w) break;
          const rr = []; let r0 = -1;
          for (let y = 0; y <= h; y++) { const dk = y < h && d[(y * w + xx) * 4] < 205; if (dk && r0 < 0) r0 = y; if (!dk && r0 >= 0) { rr.push([r0, y - 1]); r0 = -1; } }
          if (rr.length !== 5 || rr.some((r, i2) => r[1] - r[0] > sp0 * 0.35 || Math.abs((r[0] + r[1]) / 2 - mids[i2]) > 1.2)) continue;
          for (let y = 0; y < h; y++) col[y] += d[(y * w + xx) * 4];
          n++;
        }
        if (!n) for (let y = 0; y < h; y++) col[y] = d[(y * w + x) * 4]; else for (let y = 0; y < h; y++) col[y] /= n;
        mids.col = col; mids.n = n || 1;
        return mids;
      }
    }
    return null;
  };
  outs.forEach((q, k) => {
    const s2 = L.segs[k], w = q.c.width;
    q.L = fiveAt(q, Math.min(w - 1, Math.round((s2.sX0 ?? 0) + sp0 * 0.5)), 1);
    q.R = fiveAt(q, Math.max(0, Math.round((s2.sX1 ?? w) - sp0 * 0.5)), -1);
  });
  // (a barline at the end of a line of music — within a space or so of where its staff was found to
  // end: a column dark from the staff's top line to its bottom line and not past them — a stem goes
  // on past — no wider than most of a space; the last column of it)
  const endBar = (q, e0) => {
    const cv = q.c, w = cv.width, h = cv.height, xs = Math.max(0, Math.round(e0 - sp0 * 1.2));
    if (w - xs < 2 || !(globalThis.__endBar ?? 1)) return [e0, e0];
    const d = cv.getContext('2d').getImageData(xs, 0, w - xs, h).data, ww = w - xs;
    const lv = (x, y) => (y < 0 || y >= h ? 255 : d[(y * ww + x - xs) * 4]);
    const isBar = (x) => {
      const [t0, b0] = q.R && Math.abs(x - q.R.x) < sp0 * 3 ? [q.R[0], q.R[4]] : q.lines(x), yT = Math.round(t0), yB = Math.round(b0);
      if (!(yB - yT > sp0 * 3)) return false;
      let n = 0; for (let y = yT + 1; y < yB; y++) if (lv(x, y) < 160) n++;
      const o = sp0 * 0.7; return n >= (yB - yT - 1) * 0.9 && lv(x, Math.round(t0 - o)) >= 160 && lv(x, Math.round(b0 + o)) >= 160;
    };
    let r = -1; for (let x = w - 1; x >= xs; x--) if (isBar(x)) { r = x; break; }
    if (r < 0) return [e0, e0];
    let l = r; while (l - 1 >= xs && isBar(l - 1)) l--;
    if (r - l + 1 > sp0 * 0.8) return [e0, e0];
    // (its first and last columns: the staff ends at it — the few columns after it, where the staff was
    // taken to end, are paper, and showed as a white gap through the lines)
    return [l, r];
  };
  // each line placed so its staff carries on from the one before (measured; else as worked out)
  const midOf = (q, side) => { const m = side === 'L' ? q.L : q.R; if (m) return m[2]; const [t, bb] = q.lines(side === 'L' ? 0 : q.c.width - 1); return (t + bb) / 2; };
  const off = [0];
  for (let k = 1; k < outs.length; k++) {
    const want = off[k - 1] + midOf(outs[k - 1], 'R') - midOf(outs[k], 'L');
    // (a measurement far from where the staff was worked out to be is not trusted)
    const plan = off[k - 1] + outs[k - 1].staffTop - outs[k].staffTop;
    off.push(Math.abs(want - plan) < sp0 * 1.5 ? want : plan);
  }
  const minOff = Math.min(...off);
  outs.forEach((q, k) => { q.top = off[k] - minOff; });
  globalThis.__stitch = outs.map((q, k) => ({ L: q.L, R: q.R, top: q.top, staffTop: q.staffTop, w: q.c.width, sX0: L.segs[k].sX0, sX1: L.segs[k].sX1, sx: L.segs[k].sx }));
  // the lines side by side, their staves at the same height
  const above = Math.max(...outs.map((q) => q.staffTop)), below = Math.max(...outs.map((q, k) => q.h - q.staffTop));
  const CH0 = Math.ceil(Math.max(...outs.map((q) => q.top + q.h))), CW0 = Math.ceil(L.width);
  void above; void below;
  // (a very long line is kept a little smaller: iOS will not keep a picture bigger than this, it would
  // come out blank; drawn back at its size, it is the same)
  const LIMIT = /iPhone|iPod/.test(navigator.userAgent) ? 8e6 : 14e6;
  const K = Math.min(1, Math.sqrt(LIMIT / (CW0 * CH0)), 32000 / CW0);
  const CW = Math.ceil(CW0 * K), CH = Math.ceil(CH0 * K);
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);
  g.imageSmoothingQuality = 'high';
  g.scale(K, K);
  L.segs.forEach((s, k) => { const q = outs[k]; s.dy = Math.round(q.top); s.h = q.h; s.staff = q.staffTop; g.drawImage(q.c, s.sx, s.dy); });
  L.height = CH0;
  // and the staff running on from one line to the next (each of its five lines, where it ends to
  // where the next one begins)
  if (L.sp && L.segs.length > 1) {
    // (as dark and as thick as the staff lines of the page itself)
    const look = (() => {
      const q = outs[0], w = q.c.width, x = Math.max(0, Math.round((L.segs[0].sX1 ?? w) - L.sp * 2));
      const d = q.c.getContext('2d').getImageData(x, 0, 1, q.c.height).data; const [yT, yB] = q.lines(x);
      const vals = [], th = [];
      for (let k = 0; k < 5; k++) {
        const y = Math.round(yT + (k * (yB - yT)) / 4); let mn = 255, n = 0;
        for (let dy = -3; dy <= 3; dy++) { const yy = y + dy; if (yy < 0 || yy >= q.c.height) continue; const v = d[yy * 4]; if (v < 235) n++; if (v < mn) mn = v; }
        vals.push(mn); th.push(n);
      }
      vals.sort((p, r) => p - r); th.sort((p, r) => p - r);
      return { v: vals[2] < 235 ? vals[2] : 40, t: Math.max(1, Math.min(L.sp * 0.2, th[2] || L.sp * 0.1)) };
    })();
    g.strokeStyle = `rgb(${look.v},${look.v},${look.v})`; g.lineWidth = look.t; g.lineCap = 'butt';
    const joinBars = [];
    for (let i = 0; i + 1 < L.segs.length; i++) {
      const A = L.segs[i], B = L.segs[i + 1], qa = outs[i], qb = outs[i + 1];
      // (the line of music's own last barline kept whole: where the staff was found to end can be a
      // little short of it — a scan, a photo — and the join then wiped it out. The staff carried on
      // from just after it; a line with none at its end is joined where its staff ends, as before)
      // (the staff carried on from the barline's first column — through its soft edge, else a pale seam
      // showed between it and the lines — the paper after its last column made white)
      const e00 = Math.round(A.sX1 ?? A.w) - 1, [ea, ef] = endBar(qa, e00), eb = Math.round(B.sX0 ?? 0);
      const xa = A.sx + ea, xb = B.sx + eb, xf = A.sx + ef;
      // (a line of music that ends with no barline of its own — the bar runs on to the next line — gets
      // one where the two meet: the bars read as bars on the joined line)
      if (ea === e00 && ef === e00 && (globalThis.__joinBar ?? 1)) {
        const tA = A.dy + (qa.R ? qa.R[0] : qa.lines(ea)[0]), bA = A.dy + (qa.R ? qa.R[4] : qa.lines(ea)[1]);
        joinBars.push({ x: (xa + xb) / 2, t: tA, b: bA });
      }
      g.fillStyle = '#fff'; g.fillRect(xf + 1, 0, Math.max(0, xb - xf - 1), CH0);
      const [aT, aB] = qa.lines(ea), [bT, bB] = qb.lines(eb);
      if (qa.R && qb.L && qa.R.col && qb.L.col && xb > xa) {
        // (the page's own staff carried across: each line as it is at the end of one line of music,
        // turning little by little into the same line as it is at the start of the next — the same
        // darkness and thickness at both ends, no join to be seen)
        const gw = Math.max(1, Math.ceil(xb + 1 - xa)), gh = CH0, hs = sp0 * 0.3;
        const gc = document.createElement('canvas'); gc.width = gw; gc.height = gh;
        // (clear where it draws no line: laid over the end of the line before, it never paints its last
        // column — the barline there — white; the paper under it is white already)
        const gg2 = gc.getContext('2d'), im = gg2.createImageData(gw, gh), dd = im.data; for (let o = 0; o < dd.length; o += 4) { dd[o] = dd[o + 1] = dd[o + 2] = 255; dd[o + 3] = 0; }
        const px = (col, y) => (y >= 0 && y < col.length ? col[y] : 255);   // (the line with its own soft edge, as on the page)
        const samp = (col, y) => { const y0 = Math.floor(y), f = y - y0; return px(col, y0) * (1 - f) + px(col, y0 + 1) * f; };
        for (let i = 0; i < gw; i++) {
          const f = Math.min(1, Math.max(0, (i + 0.5) / gw)), ff = f * f * (3 - 2 * f);
          for (let k = 0; k < 5; k++) {
            const ya = A.dy + qa.R[k], yb = B.dy + qb.L[k], yk = ya + ff * (yb - ya);
            for (let y = Math.max(0, Math.floor(yk - hs)); y <= Math.min(gh - 1, Math.ceil(yk + hs)); y++) {
              const dy = y - yk, v = (1 - ff) * samp(qa.R.col, qa.R[k] + dy) + ff * samp(qb.L.col, qb.L[k] + dy);
              const o = (y * gw + i) * 4; if (v < dd[o]) { dd[o] = dd[o + 1] = dd[o + 2] = v; dd[o + 3] = 255; }
            }
          }
        }
        gg2.putImageData(im, 0, 0);
        // (only ever darker: over the barline, the lines' soft edges never lighten it)
        g.globalCompositeOperation = 'darken'; g.drawImage(gc, xa, 0); g.globalCompositeOperation = 'source-over';
        continue;
      }
      for (let k = 0; k < 5; k++) {
        // (from where each line really ends to where the next one really begins)
        const ya = A.dy + (qa.R ? qa.R[k] : aT + (k * (aB - aT)) / 4), yb = B.dy + (qb.L ? qb.L[k] : bT + (k * (bB - bT)) / 4);
        // (a row of pixels n is drawn from n to n + 1: its middle is n + ½)
        g.beginPath(); g.moveTo(xa, ya + 0.5); g.lineTo(xb + 1, yb + 0.5); g.stroke();
      }
    }
    // (the barlines added where a bar ran on from one line to the next: as dark as the page's lines,
    // a little thicker, from the top line of the staff to the bottom one)
    g.fillStyle = `rgb(${look.v},${look.v},${look.v})`;
    for (const jb of joinBars) { const bw = Math.max(1, look.t * 1.4); g.fillRect(Math.round(jb.x - bw / 2), jb.t, bw, jb.b - jb.t + 1); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const q of outs) q.c.width = q.c.height = 0;
  // the ink alone: dark becomes opaque, paper becomes clear
  return { canvas: c, mask: inkMask(c), tinted: new Map(), k: K };
}
// The line at the size it is drawn: itself, or a copy halved once or more (each halving averages four
// pixels into one: no stairs, no broken thin lines). Kept with the line, made when first needed.
function stripLevel(st, img, px) {
  if ((globalThis.__stripMips ?? 1) === 0 || !(px > 0) || px >= 0.7) return img;
  // (the smallest copy still at least as big as what is drawn from it)
  const L = Math.min(5, Math.floor(Math.log2(1 / px) + 1e-6));
  if (L <= 0) return img;
  if (!st.mips) st.mips = new Map();
  let lv = st.mips.get(img);
  if (!lv || lv.w !== img.width || lv.h !== img.height) { lv = { w: img.width, h: img.height, c: [img] }; st.mips.set(img, lv); }
  while (lv.c.length <= L) {
    const a = lv.c[lv.c.length - 1], c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(a.width / 2)); c.height = Math.max(1, Math.round(a.height / 2));
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(a, 0, 0, c.width, c.height); lv.c.push(c);
  }
  return lv.c[L];
}
function dropMips(st) { if (st && st.mips) { for (const lv of st.mips.values()) for (const c of lv.c.slice(1)) c.width = c.height = 0; st.mips.clear(); } }
function tintedMask(st, color) {
  if (st.tinted.has(color)) return st.tinted.get(color);
  const t = document.createElement('canvas'); t.width = st.mask.width; t.height = st.mask.height;
  const g = t.getContext('2d'); g.drawImage(st.mask, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, t.width, t.height);
  st.tinted.set(color, t); return t;
}

// =====================================================================
// Following the playing: listen, read, line up
// =====================================================================
async function pitchTrack(pcm, sr, a, b, onProgress) {
  const N = 2048, hop = Math.round(sr * 0.01);
  const i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(pcm.length - N, Math.floor(b * sr));
  const frames = [];
  let k = 0;
  for (let i = i0; i < i1; i += hop) {
    const buf = pcm.subarray(i, i + N);
    let ms = 0; for (let j = 0; j < N; j += 4) ms += buf[j] * buf[j];
    const rms = Math.sqrt(ms / (N / 4));
    const r = rms > 0.004 ? detectPitch(buf, sr) : null;
    frames.push({ t: (i + N / 2) / sr, midi: r && r.clarity > 0.82 ? 69 + 12 * Math.log2(r.freq / 440) : NaN, rms });
    if (++k % 200 === 0) { onProgress && onProgress((i - i0) / (i1 - i0)); await new Promise((r2) => setTimeout(r2, 0)); }
  }
  return frames;
}
function notesFrom(frames) {
  const n = frames.length;
  const med = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const w = []; for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < n && !isNaN(frames[j].midi)) w.push(frames[j].midi);
    med[i] = w.length >= 3 ? w.sort((x, y) => x - y)[w.length >> 1] : NaN;
  }
  const notes = [];
  let cur = null, off = 0;
  const gate = Math.max(0.006, frames.reduce((m, f) => Math.max(m, f.rms), 0) * 0.04);
  for (let i = 0; i < n; i++) {
    const m = med[i], f = frames[i];
    // a new attack: the sound jumps up after a dip
    const prevMin = Math.min(...frames.slice(Math.max(0, i - 6), i).map((q) => q.rms), Infinity);
    const attack = f.rms > gate && f.rms > prevMin * 2.1 && (!cur || f.t - cur.t > 0.09);
    if (isNaN(m) || f.rms < gate) { if (cur && ++off > 4) { notes.push(cur); cur = null; } continue; }
    off = 0;
    if (!cur) { cur = { t: f.t, ps: [m] }; continue; }
    const cm = cur.ps.slice().sort((x, y) => x - y)[cur.ps.length >> 1];
    if (Math.abs(m - cm) > 0.6) {
      // only a real change if it lasts
      let stay = 0; for (let j = i; j < Math.min(n, i + 4); j++) if (!isNaN(med[j]) && Math.abs(med[j] - cm) > 0.6) stay++;
      if (stay >= 3) { notes.push(cur); cur = { t: f.t, ps: [m] }; continue; }
    } else if (attack) { notes.push(cur); cur = { t: f.t, ps: [m] }; continue; }
    cur.ps.push(m);
  }
  if (cur) notes.push(cur);
  return notes.filter((q) => q.ps.length >= 4).map((q) => ({ t: q.t, midi: q.ps.slice().sort((x, y) => x - y)[q.ps.length >> 1] }));
}
// Dynamic time warping between the notes on the page and the notes heard.
function align(scoreN, played) {
  const n = scoreN.length, m = played.length;
  const INF = 1e9, D = new Float64Array((n + 1) * (m + 1)).fill(INF), B = new Uint8Array((n + 1) * (m + 1));
  D[0] = 0;
  for (let i = 1; i <= n; i++) { D[i * (m + 1)] = i * 1.2; B[i * (m + 1)] = 2; }
  for (let j = 1; j <= m; j++) { D[j] = j * 0.9; B[j] = 3; }
  const cost = (i, j) => { let c = 99; const pm = played[j].midi; for (const sm of scoreN[i].midis) { const d = Math.abs(pm - sm); c = Math.min(c, d, Math.abs(d - 12) + 0.6, Math.abs(d - 24) + 1.2); } return Math.min(4, c); };
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const c = cost(i - 1, j - 1);
    const a = D[(i - 1) * (m + 1) + j - 1] + c, b = D[(i - 1) * (m + 1) + j] + 1.2, d = D[i * (m + 1) + j - 1] + 0.9;
    const k = i * (m + 1) + j;
    if (a <= b && a <= d) { D[k] = a; B[k] = 1; } else if (b <= d) { D[k] = b; B[k] = 2; } else { D[k] = d; B[k] = 3; }
  }
  // best end: the score may end before the recording does
  let best = INF, bj = m; for (let j = 1; j <= m; j++) { const v = D[n * (m + 1) + j] + (m - j) * 0.05; if (v < best) { best = v; bj = j; } }
  const match = new Array(n).fill(-1);
  let i = n, j = bj, good = 0;
  while (i > 0 && j > 0) {
    const b = B[i * (m + 1) + j];
    if (b === 1) { const c = cost(i - 1, j - 1); if (c < 1.1) { match[i - 1] = j - 1; good++; } i--; j--; } else if (b === 2) i--; else j--;
  }
  return { match, cost: best / Math.max(1, n), good: good / Math.max(1, n) };
}
// Chords heard against chords on the page: dynamic time warping on how well each fits,
// trying the music in other keys too (for instruments that sound in another key).
function alignChords(evs, ons) {
  const n = evs.length, m = ons.length;
  if (m < 3) return null;
  let best = null;
  for (const sh of [0, 10, 2, 9, 3, 7, 5]) {
    const tp = evs.map((e) => template(e.pcs.map((p) => (p + sh) % 12)));
    const fit = (i, j) => Math.max(0, Math.min(1, (cosine(ons[j].chroma, tp[i]) - 0.3) / 0.55));
    const W = m + 1, Dm = new Float64Array((n + 1) * W).fill(1e9), B = new Uint8Array((n + 1) * W);
    Dm[0] = 0;
    for (let j = 1; j <= m; j++) { Dm[j] = j * 0.15; B[j] = 3; }
    for (let i = 1; i <= n; i++) { Dm[i * W] = i * 0.9; B[i * W] = 2; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const c = 1 - fit(i - 1, j - 1);
      const a = Dm[(i - 1) * W + j - 1] + c, b = Dm[(i - 1) * W + j] + 0.9, d = Dm[i * W + j - 1] + 0.3;   // extra attacks (echoes, ornaments) are common
      const k = i * W + j;
      if (a <= b && a <= d) { Dm[k] = a; B[k] = 1; } else if (b <= d) { Dm[k] = b; B[k] = 2; } else { Dm[k] = d; B[k] = 3; }
    }
    let bc = 1e9, bj = m; for (let j = 1; j <= m; j++) { const v = Dm[n * W + j] + (m - j) * 0.15; if (v < bc) { bc = v; bj = j; } }
    const match = new Array(n).fill(-1); let i = n, j = bj, good = 0;
    while (i > 0 && j > 0) { const b = B[i * W + j]; if (b === 1) { if (fit(i - 1, j - 1) > 0.5) { match[i - 1] = j - 1; good++; } i--; j--; } else if (b === 2) i--; else j--; }
    const r = { good: good / n, cost: bc / n, shift: sh, match };
    if (!best || r.good - (sh ? 0.08 : 0) > best.good - (best.shift ? 0.08 : 0)) best = r;
  }
  best.evs = evs.map((e, i) => ({ bar: e.bar, x: e.x, src: e.src, t: best.match[i] >= 0 ? ons[best.match[i]].t : null }));
  best.how = 'chords';
  return best;
}
// The harmony heard, every tenth of a second: with a piano or an orchestra behind the soloist, the
// loudest pitch is often not the soloist's, and attacks blur; what still holds is which notes sound.
async function chromaFrames(pcm, sr, a, b, onProgress) {
  const N = 4096, hop = Math.round(sr * 0.1);
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(pcm.length - N, Math.floor(Math.min(b, pcm.length / sr) * sr));
  const out = []; let k = 0;
  for (let i = i0; i < i1; i += hop) {
    const re = new Float64Array(N), im = new Float64Array(N);
    let ms = 0; for (let j = 0; j < N; j++) { const v = pcm[i + j]; re[j] = v * win[j]; ms += v * v; }
    out.push({ t: (i + N / 2) / sr, c: chromaOf(fftMag(re, im), sr, N), rms: Math.sqrt(ms / N) });
    if (++k % 100 === 0) { onProgress && onProgress((i - i0) / Math.max(1, i1 - i0)); await new Promise((r) => setTimeout(r, 0)); }
  }
  // a little smoothing over time (a note rings on; the bow and the hammers add noise)
  return out.map((f, j) => { const c = new Float32Array(12); for (let q = Math.max(0, j - 1); q <= Math.min(out.length - 1, j + 1); q++) for (let x = 0; x < 12; x++) c[x] += out[q].c[x]; return { t: f.t, c, rms: f.rms }; });
}
// The notes on the page against the harmony heard, frame by frame (dynamic time warping over the
// whole passage): each note of the page lasts as many frames as it takes; the soloist may come in
// after the piano or the orchestra has begun, and may end before the recording does.
function alignFrames(evs, frames) {
  const n = evs.length, m = frames.length;
  if (n < 3 || m < n / 4) return null;
  const loud = Math.max(...frames.map((f) => f.rms), 1e-6);
  // (leaving out a moment of the recording costs as much as a note that does not fit: otherwise the
  // shortest path wins, and the whole page is squeezed into a few seconds)
  const SKIP = 0.45;
  let best = null;
  for (const sh of [0, 10, 2, 9, 3, 7, 5]) {
    // each note with a little of the one before (it rings on into the next)
    const tp = evs.map((e, i) => { const t = template(e.pcs.map((p) => (p + sh) % 12)); if (i) { const q = template(evs[i - 1].pcs.map((p) => (p + sh) % 12)); for (let x = 0; x < 12; x++) t[x] += q[x] * 0.35; } return t; });
    const cost = (i, j) => (frames[j].rms < loud * 0.02 ? 0.7 : 1 - cosine(frames[j].c, tp[i]));
    const W = m + 1, Dm = new Float64Array((n + 1) * W).fill(1e9), B = new Uint8Array((n + 1) * W);
    for (let j = 0; j <= m; j++) { Dm[j] = j * SKIP; B[j] = 3; }        // the soloist may come in later
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const c = cost(i - 1, j - 1), k = i * W + j;
      const a = Dm[(i - 1) * W + j - 1] + c, st = Dm[i * W + j - 1] + c, up = Dm[(i - 1) * W + j] + c + 0.6;
      if (a <= st && a <= up) { Dm[k] = a; B[k] = 1; } else if (st <= up) { Dm[k] = st; B[k] = 3; } else { Dm[k] = up; B[k] = 2; }
    }
    let bc = 1e9, bj = m; for (let j = 1; j <= m; j++) { const v = Dm[n * W + j] + (m - j) * SKIP; if (v < bc) { bc = v; bj = j; } }
    // back along the path: where each note begins, and how well its frames fit
    const start = new Array(n).fill(-1), fitSum = new Float64Array(n), fitN = new Uint32Array(n);
    let i = n, j = bj;
    while (i > 0 && j > 0) {
      const b = B[i * W + j];
      fitSum[i - 1] += 1 - cost(i - 1, j - 1); fitN[i - 1]++; start[i - 1] = j - 1;
      if (b === 1) { i--; j--; } else if (b === 3) j--; else i--;
    }
    let good = 0; for (let q = 0; q < n; q++) if (fitN[q] && fitSum[q] / fitN[q] > 0.6) good++;
    const r = { good: good / n, cost: bc / Math.max(1, n), shift: sh, start };
    if (!best || r.good - (sh ? 0.06 : 0) > best.good - (best.shift ? 0.06 : 0)) best = r;
  }
  // (a note on the same pitches as the one before cannot be told from it by the harmony: where it
  // starts is a guess, and is not used for moving the line through the bar)
  const same = (p, q) => p.length === q.length && p.every((x) => q.includes(x));
  best.evs = evs.map((e, q) => ({ bar: e.bar, x: e.x, src: e.src, rep: q > 0 && same(e.pcs, evs[q - 1].pcs), t: best.start[q] >= 0 ? frames[best.start[q]].t : null }));
  best.how = 'harmony';
  return best;
}
async function autoSync(o, { from = 0 } = {}) {
  if (!ST.pcm) { D.toast('This recording has no sound to follow. Use Tap along.'); return; }
  // "Follow from here": the bars before this one stay where they are (set by hand, or right); the
  // playing is followed again from this bar's start to the end
  const full = o.layout;
  from = o.times && from > 0 && from < full.bars.length ? from : 0;
  const L = from ? { ...full, bars: full.bars.slice(from), notes: full.notes.filter((n) => n.bar >= from).map((n) => ({ ...n, bar: n.bar - from })), events: (full.events || []).filter((e) => e.bar >= from).map((e) => ({ ...e, bar: e.bar - from })), rests: (full.rests || []).filter((e) => e.bar >= from).map((e) => ({ ...e, bar: e.bar - from })) } : full;
  const A = from ? clamp(o.times[from] - 0.3, ST.P.trim.a, ST.P.trim.b - 1) : ST.P.trim.a, B = ST.P.trim.b;
  // (the top staff alone may be empty — a part resting at the top of a score — with the notes in the
  // staves below it)
  if (L.notes.length < 3 && !((L.events || []).filter((e) => e.ms && e.ms.length).length >= 3)) { D.toast('Not enough notes were found in the score to follow. Use Tap along.', 4000); return; }
  busy('Following your playing…', 'Listening to the recording.', 0);
  let cancelled = false; ST.busyCancel = () => { cancelled = true; };
  try {
    // what sounds at each pitch, the page's notes followed through it (followSalience): with a piano
    // behind the soloist as well as alone, and for the piano itself
    let sal = null;
    if ((globalThis.__salFollow ?? 1) && globalThis.__studioHow !== 'notes') {
      sal = await followSalience(L, A, B, (f) => busy('Following your playing…', 'Listening to the recording.', f * 0.85), () => cancelled);
      if (cancelled) return;
      try { window.__studioPickInfo = { chosen: sal ? 'pitches' : null, good: sal && +sal.good.toFixed(3), cost: sal && +sal.cost.toFixed(3), shift: sal && sal.shift }; } catch {}
    }
    if (sal) {
      const nb = L.bars.length, byBar = Array.from({ length: nb }, () => []);
      for (const e of sal.evs) byBar[e.bar].push({ x: e.x, t: e.t });
      return finishSync(o, L, from, A, B, sal.T, byBar, sal);
    }
    // two ways of listening: note by note (one line at a time) and chord by chord (the piano,
    // double stops, an ensemble). Both are tried; the one that fits the page best wins.
    const frames = await pitchTrack(ST.pcm, ST.sr, A, B, (f) => busy('Following your playing…', 'Listening to the recording.', f * 0.45));
    if (cancelled) return;
    const played = notesFrom(frames);
    let best = null; ST._lastCh = ST._lastHm = null;
    if (played.length >= 3) {
      // the page does not say which clef or instrument: try each and keep the best fit
      const clefs = L.clef ? [L.clef, ...['treble', 'bass', 'alto', 'tenor'].filter((c) => c !== L.clef)] : ['treble', 'bass', 'alto', 'tenor'];
      for (const clef of clefs) {
        for (const shift of [0, -12, 12, -2, -9, -7, 2, -24, 24]) {
          const sn = L.notes.map((nt) => ({ bar: nt.bar, midis: nt.ps.map(({ p, acc }) => { const s2 = CLEFS[clef].bottom + p; const a = acc !== undefined ? acc : keyAlter(L.key || 0, s2); return midiOf(s2, a) + shift; }) }));
          const r = align(sn, played);
          const score = r.cost - r.good * 0.8 + (clef === L.clef ? -0.15 : 0) + (shift ? 0.05 : 0);
          if (!best || score < best.score) best = { ...r, score, clef, shift };
        }
      }
      best.evs = L.notes.map((nt, i) => ({ bar: nt.bar, x: nt.x, src: nt.src, t: best.match[i] >= 0 ? played[best.match[i]].t : null }));
      best.how = 'notes';
    }
    const notesBest = best;
    if (L.events && L.events.length >= 3 && (!best || best.good < 0.8 || L.events.some((e) => e.pcs.length > 1))) {
      busy('Following your playing…', 'Listening for chords.', 0.5);
      const ons = await onsetsOf(ST.pcm, ST.sr, A, B, (f) => busy('Following your playing…', 'Listening for chords.', 0.5 + f * 0.35));
      if (cancelled) return;
      const ch = alignChords(L.events, ons);
      // a page with chords is better followed chord by chord, unless that clearly fails
      const chordy = L.events.filter((e) => e.pcs.length > 1).length > L.events.length * 0.2;
      if (ch) { ch.alt = best ? best.good : null; ST._lastCh = ch; }
      if (ch && (!best || (chordy ? ch.good > 0.45 || ch.good > best.good : ch.good > best.good + 0.05))) best = ch;
    }
    // neither fits well (a piano or an orchestra behind the soloist): follow the harmony heard
    if (L.events && L.events.length >= 3 && (!best || best.good < 0.55)) {
      busy('Following your playing…', 'Listening to the harmony.', 0.85);
      const fr = await chromaFrames(ST.pcm, ST.sr, A, B, (f) => busy('Following your playing…', 'Listening to the harmony.', 0.85 + f * 0.05));
      if (cancelled) return;
      const hm = alignFrames(L.events, fr);
      try { window.__studioHarmony = hm ? { good: hm.good, shift: hm.shift, events: L.events.length } : { none: true, events: L.events.length }; } catch {}
      if (hm) ST._lastHm = hm;
      if (hm && (!best || hm.good > best.good + 0.1)) { hm.alt = best ? best.good : null; best = hm; }
    }
    // (for the tests: how well each way of listening fitted; and one may be asked for)
    try { window.__studioPickInfo = { notes: notesBest && +notesBest.good.toFixed(3), chosen: best && best.how, good: best && +best.good.toFixed(3), alt: best && best.alt }; } catch {}
    if (globalThis.__studioHow === 'notes' && notesBest) best = notesBest;
    if (!best) { busy(null); D.toast('Not enough clear notes were heard. Use Tap along.', 4500); return; }
    busy('Following your playing…', 'Lining them up with the score.', 0.9);
    await new Promise((r) => setTimeout(r, 30));
    const nb = L.bars.length;
    // each way of listening that fitted at all is taken to the end (its bar times, in time with the
    // whole playing); of these, the one under which more of what is heard is what the page has at
    // that moment is kept — judged the same way for all (the pitches heard and all that sounds)
    const cands = [best];
    if (globalThis.__judgeFinal ?? 1) for (const c of [notesBest, ST._lastCh, ST._lastHm]) if (c && !cands.includes(c) && c.good > 0.3 && globalThis.__studioHow !== 'notes') cands.push(c);
    ST._lastCh = ST._lastHm = null;
    const cache = {};
    const chromaOf = async () => cache.c || (cache.c = obsOfChroma(await chromaFrames(ST.pcm, ST.sr, A, B)));
    let fin = null;
    for (const c of cands) {
      const r = await finishTimes(c, notesBest, frames, L, A, B, chromaOf, () => cancelled);
      if (cancelled) return;
      if (!r) continue;
      if (cands.length > 1) {
        const sn = pitchSamples(L, (notesBest && notesBest.clef) || L.clef || 'treble', (notesBest && notesBest.shift) || 0);
        cache.p ||= obsOfPitches(frames);
        r.judge = frameAgreement(sn, nb, r.fitT, cache.p) + frameAgreement(sn, nb, r.fitT, await chromaOf()) + (c === best ? 0.08 : 0);
      }
      if (globalThis.__fitDbg) (globalThis.__fitDbg.judge ||= []).push({ how: c.how, good: c.good, judge: r.judge });
      if (!fin || r.judge > fin.judge) fin = { ...r, c };
    }
    if (fin) best = fin.c;
    try { if (window.__studioPickInfo) window.__studioPickInfo.final = best.how; } catch {}
    let fitT = fin && fin.fitT;
    const byBar = fin ? fin.byBar : [];
    if (fin) best.evs = fin.evs;
    if (!fitT) { busy(null); D.toast('Your playing could not be matched with the score. Use Tap along.', 5000); return; }
    return finishSync(o, L, from, A, B, fitT, byBar, best);
  } catch (err) { console.error(err); busy(null); D.toast('Following the playing did not work here. Use Tap along.'); }
}
// A bar put right by hand (dragged, nudged, or started at the red line): it is pinned there, and a
// moment after the last change the AI lines up all the other bars again around the pins — one bar put
// right usually puts right the bars around it. Only where the following listened (not tapped bars).
function putRight(o, k) {
  if (!o || !o.times || !o.layout || k >= o.layout.bars.length) return;
  const how = o.syncInfo && o.syncInfo.how;
  if (!(how === 'ai' || how === 'pitches') || !ST.pcm || scoreLines().length > 1) return;
  o.anchors = (o.anchors || []).filter((a) => a.k !== k); o.anchors.push({ k, t: o.times[k] });
  if (o.conf) o.conf[k] = 1;
  clearTimeout(ST.realignT); ST.realignT = setTimeout(() => realign(o), 1100);
}
async function realign(o) {
  if (!o || !o.anchors || !o.anchors.length || !o.layout || !ST.pcm) return;
  if (ST.realigning) { clearTimeout(ST.realignT); ST.realignT = setTimeout(() => realign(o), 600); return; }
  ST.realigning = true;
  const L = o.layout, nb = L.bars.length, A = ST.P.trim.a, B = ST.P.trim.b;
  const anchors = o.anchors.map((a) => ({ ...a }));
  const tag = $('#stBarNow'); const was = tag ? tag.textContent : '';
  if (tag) tag.textContent = 'Lining up the other bars…';
  try {
    const sal = await followSalience(L, A, B, null, () => false, { anchors, shift: o.syncInfo && o.syncInfo.shift });
    // (a newer pin while it listened: that one wins, the work starts again)
    if (!sal || JSON.stringify(anchors) !== JSON.stringify(o.anchors)) return;
    const times = sal.T.slice(0, nb + 1);
    for (const a of anchors) times[a.k] = a.t;
    times[nb] = Math.max(times[nb], times[nb - 1] + 0.2);
    o.times = times.map((t) => clamp(t, A, B));
    for (const a of anchors) o.times[a.k] = a.t;
    const byBar = Array.from({ length: nb }, () => []);
    for (const e of sal.evs) byBar[e.bar].push({ x: e.x, t: e.t });
    o.knots = knotsOf(byBar, o.times, L.bars); o._evs = sal.evs;
    o.conf = sal.conf.slice(); o.confRisk = sal.risk || false; for (const a of anchors) if (a.k < nb) o.conf[a.k] = 1;
    o.synced = 'auto';
    saveSoon(); renderTimeline(); frame(); if (ST.tab === 'timing') renderSide();
  } catch (err) { console.warn('realign', err); }
  finally { ST.realigning = false; if (tag && tag.textContent === 'Lining up the other bars…') tag.textContent = was; updateHead(); }
}
// The bar times found, put on the line: the last bar's end, the bars kept (from a bar), the line's
// movement inside each bar.
function finishSync(o, L, from, A, B, fitT, byBar, best) {
  try {
    const nb = L.bars.length;
    const times = fitT.slice(0, nb);
    // (the end of the last bar: where the pace puts it, not past the last note heard by much)
    const lastPlayed = Math.max(...best.evs.map((e) => e.t || 0)) + 0.6;
    const pace = (times[nb - 1] - times[0]) / Math.max(1, nb - 1);
    // (fewer bars chosen than were played: the music after the last bar is not its last note held —
    // the end as the following found it)
    times[nb] = Math.min(ST.P.trim.b, Math.max(times[nb - 1] + pace * 0.5, Math.min(best.part ? fitT[nb] : Math.max(fitT[nb], lastPlayed), times[nb - 1] + pace * 1.5)));
    // (from a bar: that bar starts where it was put, the ones before are kept)
    if (from) times[0] = o.times[from];
    for (let k = 1; k <= nb; k++) if (times[k] < times[k - 1] + 0.12) times[k] = times[k - 1] + 0.12;
    const newTimes = times.map((t) => clamp(t, A, B));
    const allTimes = from ? [...o.times.slice(0, from), ...newTimes] : newTimes;
    // inside each bar: where each heard note is, as a share of the bar's width and of its time,
    // so the line moves note by note with the playing (and still fits if bars are moved by hand)
    const newKnots = knotsOf(byBar, newTimes, L.bars);
    o._evs = from ? null : best.evs;
    o.times = allTimes;
    // (the bars kept keep their own; one that had none gets none: the line then moves evenly in it)
    o.knots = from ? [...Array.from({ length: from }, (_, k) => (o.knots && o.knots[k]) || []), ...newKnots] : newKnots;
    o.synced = 'auto'; o.syncInfo = { good: best.good, clef: best.clef, shift: best.shift, how: best.how, alt: best.alt };
    // (how sure each bar is; the bars put right by hand start again)
    if (best.conf && best.conf.length === nb) o.confRisk = best.risk || false;
    if (best.conf && best.conf.length === nb) o.conf = from ? [...Array.from({ length: from }, (_, k) => (o.conf && o.conf[k] != null ? o.conf[k] : 1)), ...best.conf] : best.conf.slice(); else if (!from) o.conf = null;
    if (!from) o.anchors = []; else if (o.anchors) o.anchors = o.anchors.filter((a) => a.k < from);
    busy(null);
    saveSoon(); renderSide(); renderTimeline(); frame();
    // (the AI's message by how sure it is of each bar: how many notes matched says little when a
    // piano plays with the soloist, and bars that are right were called into doubt)
    const nChk = o.conf ? placesToCheck(o).length : -1;
    if (best.how === 'ai' && nChk >= 0) D.toast(!nChk ? 'The score is lined up with your playing: every bar is sure.' : nChk === 1 ? 'The score is lined up with your playing. 1 place to check: marked in amber.' : `The score is lined up with your playing. ${nChk} places to check: marked in amber and red.`, 4600);
    else D.toast(best.how === 'ai' ? (best.good > 0.55 ? `The score is lined up with your playing (${Math.round(best.good * 100)}% of the notes heard).` : 'Lined up as well as possible. Check the bars on the timeline, or use Tap along.')
      : best.good > 0.55 ? `Lined up with your playing (${Math.round(best.good * 100)}% of the notes matched).` : 'Lined up as well as possible. Check the bars on the timeline, or use Tap along.', 4200);
  } catch (err) { console.error(err); busy(null); D.toast('Following the playing did not work here. Use Tap along.'); }
}
// One way of listening taken to the end: the bar times from the notes it matched (fitBarTimes),
// then, against the whole playing in time (pacedAlign), kept when that fits clearly better. Returns
// { fitT, evs, byBar } (its own copy of the notes matched), or null.
async function finishTimes(best, notesBest, frames, L, A, B, chromaOf, stop) {
  const nb = L.bars.length;
  const evs = best.evs.map((e) => ({ ...e }));
  const byBar = Array.from({ length: nb }, () => []);
  for (const e of evs) byBar[e.bar].push({ x: e.x, t: e.t, rep: e.rep });
  // the bar times: every note heard, where it stands in its bar, against when it was heard, with
  // the pace allowed to change only gradually (a slowing down, a speeding up) — see fitBarTimes
  let fitT = fitBarTimes(evs, L.bars, L.notes);
  // and the whole playing against the whole page in time (see pacedAlign): note by note, music that
  // repeats itself (a tremolo, the same bar again) can be matched a bar or two out, the page squeezed
  // into the first part of the playing; in time it cannot. Of the two, the one under which more of
  // what was heard is what the page says at that moment is kept.
  // (a line of single notes: the pitches heard are the soloist's. With an orchestra or a piano
  // behind, or notes the pitch could not be heard clearly in, this is tried too, in the keys the
  // instrument most likely sounds in, and kept only when it clearly fits better)
  if (L.notes.length >= 4) {
    try {
      const clef = (notesBest && notesBest.clef) || L.clef || 'treble';
      const solo = best.how === 'notes';
      const kinds = [obsOfPitches(frames)];
      // (with something behind the soloist: what sounds as a whole, too)
      if (!solo) kinds.push(await chromaOf());
      if (stop()) return null;
      const shifts = solo ? [notesBest.shift || 0] : [...new Set([notesBest ? notesBest.shift || 0 : 0, best.shift !== undefined && best.how !== 'notes' ? best.shift : 0, -2, 0, -9, 2])];
      const ref = fitT ? medianDur(fitT) : null;
      const paces = ref && solo ? [ref] : [ref, 1.2, 1.8, 2.6].filter((q) => q > 0.2);
      let pick = null;
      for (const obs of kinds) for (const sh of shifts) {
        const sn = pitchSamples(L, clef, sh);
        const a0 = fitT ? frameAgreement(sn, L.bars.length, fitT, obs) : -1;
        for (const pc of paces) {
          const T = pacedAlign(sn, L.bars.length, obs, pc, A, B);
          if (!T) continue;
          const a = frameAgreement(sn, L.bars.length, T, obs);
          if (!pick || a - a0 > pick.gain) pick = { T, a, a0, gain: a - a0 };
          if (globalThis.__fitDbg) (globalThis.__fitDbg.cands ||= []).push({ how: best.how, kind: obs === kinds[0] ? 'p' : 'c', sh, pc: Math.round(pc * 100) / 100, a: Math.round(a * 1000) / 1000, a0: Math.round(a0 * 1000) / 1000, T: T.map((x) => Math.round(x * 10) / 10) });
        }
        await new Promise((r) => setTimeout(r, 0));
      }
      const a1 = pick ? pick.a0 : -1, a2 = pick ? pick.a : -1, paced = pick && pick.T;
      if (globalThis.__fitDbg) Object.assign(globalThis.__fitDbg, { a1, a2 });
      if (paced && a2 > a1 + (best.how === 'notes' ? 0.02 : 0.1) && a2 > 0.3) {
        fitT = paced;
        // (the notes matched far from where the page now puts them were matched wrongly: left out)
        for (const e of evs) { if (e.t === null) continue; const b = L.bars[e.bar], f = clamp((e.x - b.x0) / Math.max(1, b.x1 - b.x0), 0, 1), want = fitT[e.bar] + f * (fitT[e.bar + 1] - fitT[e.bar]); if (Math.abs(e.t - want) > (fitT[e.bar + 1] - fitT[e.bar]) * 0.3) e.t = null; }
        for (let k = 0; k < nb; k++) byBar[k] = [];
        for (const e of evs) byBar[e.bar].push({ x: e.x, t: e.t, rep: e.rep });
      }
    } catch (err) { console.warn('paced', err); }
  }
  return fitT ? { fitT, evs, byBar, judge: 0 } : null;
}
// ---- following by what sounds at each pitch ----
// With a piano (or anything) behind the soloist, the one pitch heard loudest is often not the
// soloist's, and the harmony as a whole (pitch classes) says little about which note of the line is
// being played. What does hold: the soloist's own note is there, with its overtones, at its own
// pitch. So the recording is heard as how strongly each semitone sounds (its partials added up), and
// the page is followed through it: at each moment, how strongly the notes the page has there sound.
const SAL_LO = 28, SAL_HI = 104;
// How much new sound begins at each moment from a to b, every 10 ms (the spectrum's rise, up to about
// 8.6 kHz, less its own local level): where whoever plays strikes their notes.
function fluxEnv(pcm, sr, a, b) {
  const N = 2048, hop = Math.max(1, Math.round(sr * 0.01)), nb = Math.min(N / 2, Math.round((8600 * N) / sr));
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(pcm.length - N, Math.floor(b * sr));
  const re = new Float64Array(N), im = new Float64Array(N), fl = []; let prev = null;
  for (let i = i0; i <= i1; i += hop) {
    for (let j = 0; j < N; j++) { re[j] = (pcm[i + j] || 0) * win[j]; im[j] = 0; }
    const mag = fftMag(re, im), cur = new Float32Array(nb);
    for (let q = 0; q < nb; q++) cur[q] = Math.log1p(100 * N * mag[q]);
    if (prev) { let v = 0; for (let q = 0; q < nb; q++) v += Math.max(0, cur[q] - prev[q]); fl.push(v); }
    prev = cur;
  }
  const out = new Float32Array(fl.length);
  for (let j = 0; j < fl.length; j++) { let s = 0, c = 0; for (let q = Math.max(0, j - 15); q < Math.min(fl.length, j + 15); q++) { s += fl[q]; c++; } out[j] = Math.max(0, fl[j] - s / Math.max(1, c)); }
  return out;
}
async function salienceFrames(pcm, sr, a, b, onProgress) {
  // (a copy at about 22 kHz: enough for the partials that matter, and quicker)
  const dec = Math.max(1, Math.round(sr / 22050)), r = sr / dec;
  const i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(pcm.length, Math.floor(Math.min(b, pcm.length / sr) * sr));
  const n = Math.floor((i1 - i0) / dec), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const k = i0 + i * dec; for (let j = 0; j < dec; j++) s += pcm[k + j] || 0; x[i] = s / dec; }
  const N = 4096, hop = 512;
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const NP = SAL_HI - SAL_LO + 1;
  // (for each semitone and each of its first partials: the bins within a quarter tone of it)
  const H = 8, lob = [], hib = [];
  for (let p = 0; p < NP; p++) for (let h = 1; h <= H; h++) {
    const f = 440 * Math.pow(2, (p + SAL_LO - 69) / 12) * h, bn = (f * N) / r;
    lob.push(Math.floor(bn * Math.pow(2, -1 / 48))); hib.push(Math.ceil(bn * Math.pow(2, 1 / 48)));
  }
  const frames = [], re = new Float64Array(N), im = new Float64Array(N);
  let k = 0;
  for (let i = 0; i + N <= n; i += hop) {
    let ms = 0; for (let j = 0; j < N; j++) { const v = x[i + j]; re[j] = v * win[j]; im[j] = 0; ms += v * v; }
    const mag = fftMag(re, im);
    for (let q = 0; q < mag.length; q++) mag[q] = Math.log1p(mag[q] * N * 20);
    const s = new Float32Array(NP);
    let mx = 1e-6;
    for (let p = 0; p < NP; p++) {
      let v = 0, w = 1;
      for (let h = 0; h < H; h++) {
        const a2 = lob[p * H + h], b2 = hib[p * H + h];
        if (b2 < mag.length) { let m = 0; for (let q = a2; q <= b2; q++) if (mag[q] > m) m = mag[q]; v += w * m; }
        w *= 0.85;
      }
      s[p] = v; if (v > mx) mx = v;
    }
    // (each semitone against the strongest of that moment)
    for (let p = 0; p < NP; p++) s[p] /= mx;
    // (and how much each has just grown: a note beginning at that pitch)
    const on = new Float32Array(NP), p1 = frames[frames.length - 1], p2 = frames[frames.length - 2];
    if (p1) for (let p = 0; p < NP; p++) on[p] = Math.max(0, s[p] - Math.max(p1.s[p], p2 ? p2.s[p] : 0));
    // (the moment a frame stands for: a little past its middle — a note shows in a frame a little
    // before it begins)
    frames.push({ t: a + (i * dec + N * dec * 0.75) / sr, s, on, rms: Math.sqrt(ms / N) });
    if (++k % 120 === 0) { onProgress && onProgress(i / n); await new Promise((r2) => setTimeout(r2, 0)); }
  }
  return frames;
}
// What sounds at each pitch, heard by the AI (the neural network in ai/pitchnet.js): for each semitone,
// how likely it is sounding, and beginning — the same picture as salienceFrames, but learned from a
// great many recordings: the piano behind a singer, a choir, an orchestra, a bowed note's partials are
// told apart from the note itself. Returns frames as salienceFrames does, or null (the network could not
// run here: then the old way is used).
async function salienceFramesAI(pcm, sr, a, b, onProgress, stop) {
  let h = null;
  try { h = await hearNotes(pcm, sr, a, b, onProgress, stop); } catch (err) { console.warn('AI hearing', err); return null; }
  if (!h || h.n < 8) return null;
  const NP = SAL_HI - SAL_LO + 1, frames = [];
  const G = globalThis.__aiGamma ?? 0.5, OFF = globalThis.__aiOff ?? 0, OW = globalThis.__aiOnW ?? 1;
  for (let i = 0; i < h.n; i++) {
    const s = new Float32Array(NP), on = new Float32Array(NP);
    for (let p = 0; p < NP; p++) {
      const k = p + SAL_LO - NET_LO; if (k < 0 || k >= NET_KEYS) continue;
      s[p] = Math.pow(h.note[i * NET_KEYS + k], G);
      on[p] = Math.min(1, h.onset[i * NET_KEYS + k] * OW);
    }
    frames.push({ t: h.t0 + i / h.fps + OFF, s, on, rms: h.rms[i] });
  }
  return frames;
}
// Both hearings together: the AI's (which notes sound) and the old one (how strongly each pitch and its
// partials sound). Each moment of the old picture, with the AI's picture of that moment mixed in.
async function salienceFramesBoth(pcm, sr, a, b, onProgress, stop, mix) {
  const ai = await salienceFramesAI(pcm, sr, a, b, (f) => onProgress && onProgress(f * 0.7), stop);
  if (!ai || (stop && stop())) return null;
  const old = await salienceFrames(pcm, sr, a, b, (f) => onProgress && onProgress(0.7 + f * 0.3));
  const NP = SAL_HI - SAL_LO + 1;
  let q = 0;
  for (const f of old) {
    while (q < ai.length - 1 && ai[q + 1].t <= f.t) q++;
    // (the AI's frames are shorter: the strongest of the ones this frame covers)
    const s = new Float32Array(NP), on = new Float32Array(NP);
    for (let j = Math.max(0, q - 1); j <= Math.min(ai.length - 1, q + 1); j++) for (let p = 0; p < NP; p++) { if (ai[j].s[p] > s[p]) s[p] = ai[j].s[p]; if (ai[j].on[p] > on[p]) on[p] = ai[j].on[p]; }
    for (let p = 0; p < NP; p++) { f.s[p] = (1 - mix) * f.s[p] + mix * s[p]; f.on[p] = (1 - mix) * f.on[p] + mix * on[p]; }
  }
  return old;
}
// The page as pitches through time (as pitchSamples, but the notes' own pitches, octave and all): each
// bar cut into steps; each step the notes sounding there. A bar's music begins a little after its
// barline (as far as its first note usually stands); a bar that begins with a rest begins with it.
function midiSteps(L, clef, shift) {
  const nb = L.bars.length, out = Array.from({ length: nb * PSTEPS }, () => null);
  const cl = CLEFS[clef] || CLEFS.treble;
  // (a piano page: both hands, each staff in its own clef; else the soloist's notes)
  // (the notes as the reader spelled them: each staff in its own clef as it changes along the line, the
  // accidentals carried through the bar; a piano page with both hands. Else the top staff's notes.)
  const useEv = (globalThis.__salEv ?? 1) && L.events && L.events.length && L.events.every((e) => e.ms);
  let items = useEv ? L.events.map((e) => ({ bar: e.bar, x: e.x, ms: e.ms.map((m) => m + shift) }))
    : L.notes.map((nt) => ({ bar: nt.bar, x: nt.x, ms: nt.ps.map(({ p, acc }) => { const s2 = cl.bottom + p; const a = acc !== undefined ? acc : keyAlter(L.key || 0, s2); return midiOf(s2, a) + shift; }) }));
  // (one line of music: its rests are where its notes stop sounding)
  const withRests = (globalThis.__salRests ?? 1) && L.rests && (L.staffsN || 1) === 1;
  if (withRests) items = items.concat(L.rests.map((r) => ({ bar: r.bar, x: r.x, ms: null })));
  const fs = [];
  for (let k = 0; k < nb; k++) { const b = L.bars[k], xs = items.filter((n) => n.bar === k && n.ms).map((n) => n.x); if (xs.length && !b.restFirst) fs.push((Math.min(...xs) - b.x0) / Math.max(1, b.x1 - b.x0)); }
  fs.sort((p, q) => p - q);
  const lead = fs.length ? clamp(fs[fs.length >> 1], 0.02, 0.2) : 0.08;
  const xAt = new Map();
  // (a first bar much shorter than the rest, by what is written in it — a pickup: its notes are the end
  // of a bar, so they take only the last steps of it, and the playing may begin there)
  let pick = 0;
  if ((globalThis.__pickup ?? 1) && (L.staffsN || 1) > 1 && nb >= 4) {
    const ls = L.bars.slice(1, 4).map((b) => b.len).filter((v) => v > 0).sort((p, q) => p - q), full = ls.length >= 2 ? ls[ls.length >> 1] : 0;
    const b0 = L.bars[0], f = full > 0 && b0.len > 0 ? b0.len / full : 1;
    // (and drawn short too, from its first note to its end — a first bar whose top staff only rests
    // says nothing of its length)
    const x0n = Math.min(...items.filter((n) => n.bar === 0 && n.ms).map((n) => n.x)), b1 = L.bars[1];
    const drawnShort = !(globalThis.__pickDrawn ?? 1) || (L.notes.some((n) => n.bar === 0) && b0.x1 - x0n < 0.6 * (b1.x1 - b1.x0));
    if (f < 0.5 && drawnShort && !b0.restFirst && items.some((n) => n.bar === 0 && n.ms)) pick = Math.min(PSTEPS - 2, Math.round(PSTEPS * (1 - Math.max(f, 0.08))));
  }
  for (let k = 0; k < nb; k++) {
    const b = L.bars[k], ns = items.filter((n) => n.bar === k).sort((p, q) => p.x - q.x);
    let xs = b.x0 + (b.x1 - b.x0) * lead; if (ns.length && !b.restFirst) xs = Math.min(xs, ns[0].x);
    // (a bar that begins with a rest: the bar begins with it)
    if (ns.length && !ns[0].ms) xs = Math.min(xs, ns[0].x);
    const W = Math.max(1, b.x1 - xs);
    ns.forEach((n, i) => {
      const fa = clamp((n.x - xs) / W, 0, 1); let fb = i + 1 < ns.length ? clamp((ns[i + 1].x - xs) / W, 0, 1) : 1;
      let a0 = i === 0 && !b.restFirst ? 0 : Math.round(fa * PSTEPS);
      if (k === 0 && pick) { a0 = pick + Math.round((i === 0 ? 0 : fa) * (PSTEPS - pick)); fb = (pick + fb * (PSTEPS - pick)) / PSTEPS; }
      if (!n.ms) return;
      for (let q = a0; q < Math.max(a0 + 1, Math.round(fb * PSTEPS)); q++) if (q < PSTEPS) out[k * PSTEPS + q] = n.ms;
      if (a0 < PSTEPS) xAt.set(k * PSTEPS + a0, n.x);
    });
  }
  out.xAt = xAt; out.pick = pick;
  // (bars written much shorter than the others — a bar of 1/4 among bars of 3/4: their steps may be
  // passed three at a time)
  const tls = L.bars.map((b) => b.tl).filter((v) => v > 0).sort((p, q) => p - q);
  if ((globalThis.__shortBars ?? 1) && tls.length >= nb * 0.8) {
    const md = tls[tls.length >> 1];
    const sh = L.bars.map((b) => (b.tl > 0 && b.tl < md * 0.6 ? 1 : 0));
    if (sh.some(Boolean)) out.short = sh;
  }
  return out;
}
// The page through the recording (dynamic time warping with the pace held, as pacedAlign): at each
// moment, how strongly the page's notes sound. Returns { T: bar starts (nb + 1), at: the moment of each
// step, cost } or null.
function pacedSalience(sn, nb, fr0, pace, onw, anch, fast3) {
  if (!(pace > 0.2) || fr0.length < 4) return null;
  const dt = pace / PSTEPS, NP = SAL_HI - SAL_LO + 1;
  // (what sounds in moments a page step long at this pace: the strongest of the frames in each)
  const fr = [];
  let q0 = 0;
  for (let t = fr0[0].t; t < fr0[fr0.length - 1].t; t += dt) {
    while (q0 < fr0.length - 1 && fr0[q0].t < t) q0++;
    const s = new Float32Array(NP), on = new Float32Array(NP); let rms = 0, q = q0;
    do { const f = fr0[q]; for (let p = 0; p < NP; p++) { if (f.s[p] > s[p]) s[p] = f.s[p]; if (f.on[p] > on[p]) on[p] = f.on[p]; } if (f.rms > rms) rms = f.rms; q++; } while (q < fr0.length && fr0[q].t < t + dt);
    fr.push({ t, s, on, rms });
  }
  const n = sn.length, m = fr.length;
  if (m < 4 || n < 4 || n * m > 2.5e7) return null;
  const loud = Math.max(...fr.map((f) => f.rms), 1e-6);
  // (the cost of each step at each moment, worked out once per distinct set of notes; each step keeps
  // only a reference to its row — little memory, even for a long recording)
  const rows = new Array(n), seen = new Map(), ONW = onw ?? globalThis.__onW ?? 0.8;
  const SPOW = globalThis.__salPow ?? globalThis.__salPowAuto ?? 1;
  for (let i = 0; i < n; i++) {
    const ms = sn[i];
    // (a note's first step: where the note begins, it should be heard beginning)
    const first = ms && ONW > 0 && (i === 0 || sn[i - 1] !== ms);
    // (a note only a step or two long — a piano's running notes — begins too soon after the last to be
    // heard beginning in a moment as long as ours: less weight on it)
    let ow = ONW;
    if (first && onDense) { let e = i; while (e < n && sn[e] === ms) e++; ow = ONW * Math.min(1, (e - i) / onDense); }
    const key = ms ? ms.join(',') + (first ? '+' + ow.toFixed(2) : '') : '';
    let row = seen.get(key);
    if (!row) {
      row = new Float32Array(m);
      for (let j = 0; j < m; j++) {
        const f = fr[j];
        if (!ms) { row[j] = f.rms < loud * 0.05 ? 0.1 : 0.5; continue; }
        if (f.rms < loud * 0.03) { row[j] = 0.9; continue; }
        let v = 0, c = 0, o2 = 0; for (const mm of ms) { const p = mm - SAL_LO; if (p >= 0 && p < NP) { v += SPOW === 1 ? f.s[p] : Math.pow(f.s[p], SPOW); if (f.on[p] > o2) o2 = f.on[p]; } c++; }
        row[j] = 1 - v / Math.max(1, c) + (first ? ow * (1 - Math.min(1, o2 * 2.5)) : 0);
      }
      seen.set(key, row);
    }
    rows[i] = row;
  }
  // (the sums kept for the last three steps of the page only; the way back, one byte a cell)
  // (leaving out a moment of the recording costs the same per second at every pace)
  const SKIP = 0.4 * ((globalThis.__skipTime ?? 0) ? dt / 0.075 : 1), W = m + 1;
  // (bars put right by hand: the bar's first step must fall where it was put; the rest follows)
  const pen = new Array(n).fill(null);
  if (anch && anch.length) for (const a of anch) {
    const i = a.k * PSTEPS; if (i < 0 || i >= n) continue;
    const r = new Float32Array(m); for (let j = 0; j < m; j++) r[j] = Math.abs(fr[j].t - a.t) <= Math.max(0.06, dt * 1.01) ? 0 : 60;
    pen[i] = r;
  }
  const HOLD = globalThis.__hold ?? 0.6;
  let D3 = new Float32Array(W).fill(1e9), D2 = new Float32Array(W).fill(1e9), D1 = new Float32Array(W), D0 = new Float32Array(W);
  const P = new Uint8Array((n + 1) * W);
  const shB = sn.short || null;
  // (the playing may also pass three steps at a moment anywhere, at a price: a pace that jumps — a
  // slow opening, then quick — more than the steps held to the pace allow. Only when every pace is
  // tried: at the one pace the key is first looked for, a slow piece would rush through its page)
  // (the playing may end before the page does — a take of the first lines with the whole page chosen,
  // or a recording cut while the music plays: the page's steps not played are left, at a price each,
  // instead of the whole page squeezed into what was recorded. Only when every pace is tried)
  const cutNow = cutTail != null && fr0[fr0.length - 1].t >= cutTail - 0.05;
  const CS = !fast3 ? 0 : cutNow ? (globalThis.__cutStop ?? 0.5) : (globalThis.__stopAll ?? 0.5), E = CS > 0 ? new Float32Array(n + 1).fill(1e9) : null, EJ = E ? new Int32Array(n + 1) : null;
  const F3 = fast3 && (globalThis.__fast3 ?? 1), F3P = globalThis.__fast3P ?? 0.1, SP2 = globalThis.__stepP2 ?? 0, SP3 = globalThis.__stepP3 ?? 0;
  for (let j = 0; j <= m; j++) D1[j] = j * SKIP * 0.5;   // (the music may begin later)
  const pk = sn.pick || 0;   // (a pickup: the playing may begin at its notes, the bar's start unplayed)
  for (let i = 1; i <= n; i++) {
    const ri = rows[i - 1], rp = i >= 2 ? rows[i - 2] : null, pi = pen[i - 1], pp = i >= 2 ? pen[i - 2] : null;
    // (three steps at once, in a bar written short)
    const r3s = shB && i >= 3 && shB[Math.floor((i - 1) / PSTEPS)] && shB[Math.floor((i - 3) / PSTEPS)];
    const r3 = (r3s || (F3 && i >= 3)) && !pi && !pp && !pen[i - 3] ? rows[i - 3] : null, p3 = r3s ? 0 : F3P;
    D0.fill(1e9, 0, 1);
    for (let j = 1; j <= m; j++) {
      const c = ri[j - 1] + (pi ? pi[j - 1] : 0);
      let v = D1[j - 1] + c, how = 1;
      if (pk && i === pk + 1) { const v6 = (j - 1) * SKIP * 0.5 + c; if (v6 < v) { v = v6; how = 6; } }
      if (rp) { const v2 = D2[j - 1] + rp[j - 1] + (pp ? pp[j - 1] : 0) + c + SP2; if (v2 < v) { v = v2; how = 2; } }
      if (r3) { const v7 = D3[j - 1] + r3[j - 1] + rp[j - 1] + c + p3; if (v7 < v) { v = v7; how = 7; } }
      if (j >= 2) { const v3 = D1[j - 2] + ri[j - 2] + c + SP3; if (v3 < v) { v = v3; how = 3; } }
      // (a note held three times as long: a pause, the end of a phrase)
      if (j >= 3) { const v4 = D1[j - 3] + ri[j - 3] + ri[j - 2] + c + 0.35; if (v4 < v) { v = v4; how = 4; } }
      // (a step held longer still — a pause, a held last chord: each moment more at a small price)
      if (HOLD > 0 && j >= 2) { const v5 = D0[j - 1] + c + HOLD; if (v5 < v) { v = v5; how = 5; } }
      D0[j] = v; P[i * W + j] = how;
    }
    const t = D3; D3 = D2; D2 = D1; D1 = D0; D0 = t;
    if (E) {
      if (cutNow) { E[i] = D1[m]; EJ[i] = m; }
      else { let bv = 1e9, bjj = m; for (let j2 = 1; j2 <= m; j2++) { const v = D1[j2] + (m - j2) * SKIP * 0.5; if (v < bv) { bv = v; bjj = j2; } } E[i] = bv; EJ[i] = bjj; }
    }
  }
  // (a recording cut while the music plays: what sounds after the page's end is the music going on, so
  // leaving it out costs less — else the last bars are drawn out over it)
  const TK = cutTail != null && fr0[fr0.length - 1].t >= cutTail - 0.05 ? (globalThis.__cutSkip ?? 1) : 1;
  let bj = m, bc = 1e9; for (let j = 1; j <= m; j++) { const v = D1[j] + (m - j) * SKIP * 0.5 * TK; if (v < bc) { bc = v; bj = j; } }
  let iE = n;
  // (only where what was played fits clearly better than the whole page does at this pace: a page squeezed
  // into a recording that stopped early fits badly all along; a key or a pace that is wrong fits
  // badly anyway, and is never made to look better by playing less of the page)
  if (E) { const full = bc / n, Q = globalThis.__stopQ ?? 0.75;
    for (let i2 = Math.max(PSTEPS * 2, Math.ceil(n * (globalThis.__stopMin ?? 0.35))); i2 <= n - Math.max((globalThis.__stopBars ?? 2) * PSTEPS, n * (globalThis.__stopLeft ?? 0.2)); i2++) {
      if (E[i2] / i2 > Q * full) continue;
      const v = E[i2] + (n - i2) * CS; if (v < bc) { bc = v; iE = i2; bj = EJ[i2]; }
    } }
  const at = new Float64Array(n).fill(-1), sc = new Float32Array(n);
  let i = iE, j = bj, cells = 0;
  while (i > 0 && j > 0) {
    at[i - 1] = fr[j - 1].t; sc[i - 1] = rows[i - 1][j - 1];
    const h = P[i * W + j];
    if (h === 1) { i--; j--; cells++; } else if (h === 7) { for (let q = 2; q <= 3; q++) { at[i - q] = fr[j - 1].t; sc[i - q] = rows[i - q][j - 1]; } i -= 3; j--; cells += 3; } else if (h === 2) { at[i - 2] = fr[j - 1].t; sc[i - 2] = rows[i - 2][j - 1]; i -= 2; j--; cells += 2; } else if (h === 3) { at[i - 1] = fr[j - 2].t; i--; j -= 2; cells += 2; } else if (h === 5) { j--; cells++; } else if (h === 6) { cells++; j--; i = 0; } else { at[i - 1] = fr[j - 3].t; i--; j -= 3; cells += 3; }
  }
  // (the cost of each moment of the path: the same measure whatever the pace — a slow pace, its page
  // squeezed into few moments, is not cheaper for it)
  const pm = globalThis.__perMode ?? 1;
  const per = pm === 2 ? bc / m : pm === 1 ? bc / Math.max(1, cells + (j + (m - bj)) * (dt / 0.075)) : bc / n;
  if (at[pk] < 0) return null;
  // (how many of the page's notes were clearly heard where they were put: most of their steps sounding)
  let heard = 0, notes = 0;
  for (let q = 0; q < n; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q])) {
    let e = q, sum = 0; while (e < n && sn[e] === sn[q]) { sum += Math.min(1, sc[e]); e++; }
    notes++; if (sum / (e - q) < 0.5) heard++;
  }
  const pts = [];
  const FW = globalThis.__firstW ?? 1;
  for (let q = 0; q < n; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q]) && at[q] >= 0) pts.push({ k: Math.floor(q / PSTEPS), f: (q % PSTEPS) / PSTEPS, t: at[q], w: 1, b: q % PSTEPS === 0 ? FW : 1 });
  if (anch) for (const a of anch) if (a.k >= 0 && a.k <= nb) pts.push({ k: a.k, f: 0, t: a.t, w: 40 });
  const T = smoothFit(pts, nb, globalThis.__sfLam ?? 0.08);
  if (T && anch) fixAnchors(T, anch, nb);
  // (the page left unfinished: the bars not played go on at the pace of those played)
  if (T && iE < n) {
    const kP = Math.max(1, Math.floor(iE / PSTEPS)), d = []; for (let k = 0; k < kP; k++) d.push(T[k + 1] - T[k]); d.sort((a, b) => a - b);
    const md = Math.max(0.12, d[d.length >> 1] || 1); for (let k = kP + 1; k <= nb; k++) T[k] = T[k - 1] + md;
  }
  return T ? { T, at, sc, cost: per, costN: bc / n, heard: heard / Math.max(1, notes), stop: iE <= n - PSTEPS } : null;
}
// Following the playing by what sounds at each pitch: the clef and the key the instrument sounds in
// tried (as written, an octave either way, a B-flat or E-flat instrument...), and the pace; the best
// fit kept. Bars of rest before the soloist comes in: from when the music begins to the bar the
// soloist comes in, evenly (the piano plays them; its notes are not on the page).
// (the music as written is the likeliest; an octave below it less so than it seems: what sounds an
// octave lower has every other partial of the note itself)
// (a page of more than one staff — a piano's, both hands — is played as written: another key, much less
// likely than for a singer or a B-flat instrument)
let shExtra = 0, onDense = 0, cutTail = null;   // (onDense: a piano's running notes, see pacedSalience)
const shPen = (sh) => (sh === 0 ? 0 : 0.01 + shExtra + (sh % 12 && !shExtra ? (globalThis.__transPen ?? 0) : 0) + (sh <= -12 ? (globalThis.__octPen ?? 0.035) * Math.floor(-sh / 12) : 0) + (sh >= 24 ? 0.03 : 0));
// how much of what sounds is what the page has at that moment, with the bars at times T (from each
// small frame of the recording: the page's notes there, how strongly they sound; a moment of the
// recording loud with music outside the bars counts as nothing heard)
// (fewer bars chosen than were played — partOf: the music before and after the chosen bars is the
// rest of the playing, not the page's: only the loud moments within a bar or so of the chosen bars'
// ends count against, so that they are not cut short either)
let partOf = 0;
// (judged so, a way that squeezes the bars into their best few moments, or stretches them, looks as
// good: once the chosen bars are found in the playing, their ends are moved by a bar at most — partMoved)
function agreeOf(T, sn, nb, fr, freeEnd, part = partOf) {
  const NP = SAL_HI - SAL_LO + 1, loud = Math.max(...fr.map((f) => f.rms), 1e-6);
  let ok = 0, all = 0, k = 0;
  const pw = part > 0 ? part * medianDur(T) : 0;
  // (the playing just before the chosen bars is often more of the same piece, and fits them a little:
  // counted in full against them, the first bars were drawn back into it — it counts for half)
  const POA = globalThis.__partOutA ?? 0.5;
  for (const f of fr) {
    if (f.t < T[0] || f.t >= T[nb]) { if (pw > 0 && (f.t < T[0] - pw || f.t >= T[nb] + pw)) continue; if (f.rms > loud * 0.12 && !(freeEnd > 0 && f.t >= T[nb] && f.t < T[nb] + freeEnd)) all += pw > 0 && f.t < T[0] ? POA : 1; continue; }
    while (k < nb - 1 && f.t >= T[k + 1]) k++;
    const u = (f.t - T[k]) / Math.max(1e-3, T[k + 1] - T[k]), q = sn[k * PSTEPS + Math.min(PSTEPS - 1, Math.max(0, Math.floor(u * PSTEPS)))];
    if (!q) continue;
    let v = 0; for (const m of q) { const p = m - SAL_LO; if (p >= 0 && p < NP) v += f.s[p]; }
    ok += v / q.length; all++;
  }
  return ok / Math.max(1, all);
}
// (how much of the loud playing lies within the bars at times T)
function partMoved(T0, T1, n0, n1 = n0, k0 = 0) {
  if (!partOf) return false;
  const md = medianDur(T0); return Math.abs(T1[0] - T0[k0]) > md || Math.abs(T1[n1] - T0[k0 + n0]) > md;
}
function coverOf(T, nb, fr) {
  const loud = Math.max(...fr.map((f) => f.rms), 1e-6); let a = 0, c = 0;
  for (const f of fr) if (f.rms > loud * 0.12) { a++; if (f.t >= T[0] && f.t < T[nb]) c++; }
  return c / Math.max(1, a);
}
// (a part alone on its page, heard with others playing: only its clearly sounding notes count, so the
// others' louder notes do not drown it)
async function followSalience(L, A, B, onProgress, stop, opts = {}) {
  globalThis.__salPowAuto = (L.staffsN || 1) > 1 ? 1 : 2;
  partOf = 0;
  // (the AI's hearing first; the old way if the network cannot run on this device)
  const MIX = globalThis.__aiMix ?? 0.25;   // (measured on 96 recordings with their bar times)
  let fr = globalThis.__frGive ? globalThis.__frGive.fr : (globalThis.__useAI ?? 1) ? (MIX >= 1 ? await salienceFramesAI(ST.pcm, ST.sr, A, B, onProgress, stop) : await salienceFramesBoth(ST.pcm, ST.sr, A, B, onProgress, stop, MIX)) : null;
  if (stop && stop()) return null;
  const ai = globalThis.__frGive ? globalThis.__frGive.ai : !!fr;
  if (!fr) fr = await salienceFrames(ST.pcm, ST.sr, A, B, onProgress);
  if (globalThis.__frDumpOn) globalThis.__frDumped = { fr, ai, A, B, sr: ST.sr, L: JSON.stringify({ bars: L.bars, notes: L.notes, events: L.events, rests: L.rests, staffsN: L.staffsN, clef: L.clef, key: L.key }) };
  // (with the AI, where each note begins counts for more: the network hears beginnings well)
  const onw = ai ? (globalThis.__onWai ?? 1.6) : undefined;
  if (stop && stop()) return null;
  if (fr.length < 8) return null;
  const nb = L.bars.length;
  const clef = L.clef && CLEFS[L.clef] ? L.clef : 'treble';
  // (the recording stops while the music still plays — a passage cut from a longer piece: the last
  // sound is where the recording was cut, not where the page ends; music past the page's end then
  // does not count against a way of following that ends before it)
  let cutEnd = false;
  { const ECR = globalThis.__endCut ?? 0.1;
    if (ai && ECR > 0) { const lv = fr.map((f2) => f2.rms || 0), ref = lv.slice().sort((a, b) => a - b)[Math.floor(lv.length * 0.9)] || 0, tE = fr[fr.length - 1].t; let s = 0, c = 0; for (let j = fr.length - 1; j >= 0 && fr[j].t > tE - 0.5; j--) { s += lv[j]; c++; } cutEnd = ref > 0 && c > 0 && s / c > ref * ECR; } }
  // (as long as a few bars: music for longer past the end is the following lost, not the page ended)
  const feOf = (T) => { const d = []; for (let k = 0; k + 1 < T.length; k++) d.push(T[k + 1] - T[k]); d.sort((a, b) => a - b); return (globalThis.__cutGap ?? 4) * (d[d.length >> 1] || 1); };
  const fe = cutEnd && (globalThis.__cutAgree ?? 1);
  cutTail = cutEnd ? fr[fr.length - 1].t : null;
  let best = null;
  // (the key the music sounds in: every key from a little over an octave below to a little over an
  // octave above the page — an instrument that sounds as written, a B-flat or E-flat instrument, a
  // guitar an octave down, a piece played in another key — first each at one pace, then the likeliest
  // few at every pace)
  // (the key first, from all that sounds against all the page has, by pitch class: with a piano behind
  // the soloist the whole recording is in the key of the page, moved as the instrument or singer moves
  // it. Then the octave, by following.)
  const coarse = [];
  // (a single line — a singer, a soloist — may be in any key: every key tried, the likeliest by the
  // whole recording's notes missing the singer's own often enough. A piano page: the keys it suggests)
  if (globalThis.__keyFirst ?? ((L.staffsN || 1) > 1 ? 1 : 0)) {
    const NP = SAL_HI - SAL_LO + 1, ha = new Float64Array(12), hs = new Float64Array(12);
    for (const f of fr) for (let p = 0; p < NP; p++) ha[(p + SAL_LO) % 12] += f.s[p];
    for (const ms of midiSteps(L, clef, 0)) if (ms) for (const m of ms) hs[((m % 12) + 12) % 12] += 1 / ms.length;
    const z = (a) => { const m = a.reduce((x, y) => x + y, 0) / 12; let v = 0; const o = a.map((x) => x - m); for (const x of o) v += x * x; return o.map((x) => x / Math.sqrt(Math.max(1e-9, v))); };
    const za = z(Array.from(ha)), zs = z(Array.from(hs));
    const keys = []; for (let d = 0; d < 12; d++) { let c = 0; for (let q = 0; q < 12; q++) c += zs[q] * za[(q + d) % 12]; keys.push({ d, c }); }
    keys.sort((a, b) => b.c - a.c);
    if (globalThis.__salDbg) globalThis.__salDbg.push(['keys', keys.slice(0, 4).map((k) => [k.d, +k.c.toFixed(3)])]);
    // (a note's partials hold its fifth: the key a fifth away from the one played often ranks first.
    // The likeliest keys, and the keys a fifth either side of the first two)
    const ds = keys.slice(0, globalThis.__nKeys ?? 4).map((k) => k.d);
    if (globalThis.__keyFifths ?? 1) for (const k of keys.slice(0, 2)) for (const f of [5, 7]) { const d = (k.d + f) % 12; if (!ds.includes(d)) ds.push(d); }
    for (const kd of ds) for (const o of [-24, -12, 0, 12]) { const d = kd + o; if (d >= -26 && d <= 14) coarse.push(d); }
  } else {
    for (let d = -14; d <= 14; d++) coarse.push(d);
    coarse.push(-24, 24);
  }
  shExtra = (L.staffsN || 1) > 1 ? (globalThis.__pianoSh ?? 0.05) : 0;
  onDense = (L.staffsN || 1) > 1 ? (globalThis.__onDense ?? 2) : 0;
  const first = [];
  // (fewer bars chosen than were played: the keys that fit best within the bars are tried too)
  const FPW = ai && !(opts.anchors && opts.anchors.length) ? (globalThis.__partW ?? 1) * (globalThis.__partFirst ?? 1) : 0;
  const s0 = midiSteps(L, clef, 0);
  if (s0.filter(Boolean).length < 4) return null;
  // (bars put right by hand: the key already found kept, every pace tried through those bars)
  const anch = opts.anchors && opts.anchors.length ? opts.anchors : null;
  if (anch && opts.shift !== undefined && opts.shift !== null) coarse.length = 0;
  if (Array.isArray(globalThis.__shifts)) coarse.splice(0, coarse.length, ...globalThis.__shifts);
  for (const shift of coarse) {
    const sn = midiSteps(L, clef, shift);
    const r = pacedSalience(sn, nb, fr, 2.2, onw);
    if (r) first.push({ shift, c: (globalThis.__firstAgree ?? 1) ? -(agreeOf(r.T, sn, nb, fr) - shPen(shift) * 1.5) : r.cost + shPen(shift), cIn: FPW > 0 ? -(agreeOf(r.T, sn, nb, fr, 0, FPW) - shPen(shift) * 1.5) : 0 });
    if (globalThis.__salDbg && r) globalThis.__salDbg.push([shift, 2.2, +r.cost.toFixed(4), +r.heard.toFixed(3)]);
    if (first.length % 6 === 0) { await new Promise((r2) => setTimeout(r2, 0)); if (stop && stop()) return null; }
  }
  // (a quick piece cannot be followed at that pace: then the keys are tried at quicker ones)
  for (const pace of [1.2, 0.8]) {
    if (first.length || coarse.length < 2 || !(globalThis.__coarseFit ?? 1)) break;
    for (const shift of coarse) {
      const sn = midiSteps(L, clef, shift);
      const r = pacedSalience(sn, nb, fr, pace, onw);
      if (r) first.push({ shift, c: (globalThis.__firstAgree ?? 1) ? -(agreeOf(r.T, sn, nb, fr) - shPen(shift) * 1.5) : r.cost + shPen(shift) });
      if (globalThis.__salDbg && r) globalThis.__salDbg.push([shift, +pace.toFixed(2), +r.cost.toFixed(4), +r.heard.toFixed(3)]);
      if (first.length % 6 === 0) { await new Promise((r2) => setTimeout(r2, 0)); if (stop && stop()) return null; }
    }
  }
  first.sort((p, q) => p.c - q.c);
  if (globalThis.__salDbg) globalThis.__salDbg.push(['first', first.slice(0, 10).map((q) => [q.shift, +q.c.toFixed(4)])]);
  const shifts = anch && opts.shift !== undefined && opts.shift !== null ? [opts.shift] : [...new Set([...first.slice(0, globalThis.__nShift ?? 5).map((q) => q.shift), 0])];
  if (FPW > 0 && !(anch && opts.shift !== undefined && opts.shift !== null)) { const fi = first.slice().sort((p, q) => p.cIn - q.cIn); for (const q of fi.slice(0, globalThis.__nShiftIn ?? 2)) if (!shifts.includes(q.shift)) shifts.push(q.shift); }
  let all = null, best0 = null; const cands = [], byShift = new Map();
  const PW = ai && !(anch && anch.length) ? (globalThis.__partW ?? 1) : 0;
  for (const shift of shifts) {
    const sn = midiSteps(L, clef, shift);
    // (seconds a bar: from a quick two-in-a-bar to a very slow song, seven seconds a bar)
    for (const pace of (globalThis.__paces || [0.8, 1.2, 1.8, 2.6, 3.6, 5.0, 7.0])) {
      const r = pacedSalience(sn, nb, fr, pace, onw, anch, true);
      if (globalThis.__salDbg && r) globalThis.__salDbg.push([shift, pace, +r.cost.toFixed(4), +r.heard.toFixed(3)]);
      // (judged in time, the same for every pace: of all that sounds from the first bar to the last,
      // how much is what the page has there — and loud music outside the bars counts against)
      if (r && (globalThis.__judgeTime ?? 1)) r.agree = agreeOf(r.T, sn, nb, fr) - shPen(shift) * 1.5;
      // (and as if fewer bars were chosen than played: only what sounds within and near the bars)
      if (r && PW > 0) { r.agIn = agreeOf(r.T, sn, nb, fr, 0, PW) - shPen(shift) * 1.5; r.cov = coverOf(r.T, nb, fr); if (globalThis.__salDbg) globalThis.__salDbg.push(['part', shift, pace, +r.agree.toFixed(4), +r.agIn.toFixed(4), +r.cov.toFixed(3)]); }
      if (globalThis.__salDbg && r) globalThis.__salDbg.push(['agree', shift, pace, +(r.agree ?? 0).toFixed(4)]);
      if (globalThis.__salDbgT && r) globalThis.__salDbg.push(['T', shift, pace, Array.from(r.T, (v) => +v.toFixed(2))]);
      // (a pace the playing did not keep: the bars found are much longer or shorter than it — the page
      // stretched or squeezed to fit — counts against)
      if (r && (globalThis.__paceOk ?? 0)) { const d = []; for (let k = 0; k < nb; k++) d.push(r.T[k + 1] - r.T[k]); d.sort((a, b) => a - b); const md = d[d.length >> 1], q = md / pace; if (q > 1.5 || q < 0.67) r.cost += 0.05 * Math.abs(Math.log(q)) / Math.log(1.5); }
      if (r && (globalThis.__hybrid ?? 0)) { (all ||= []).push({ ...r, shift, pace, sn }); continue; }
      if (r) cands.push({ T: r.T, agree: r.agree, shift, pace, at: r.at, sc: r.sc, agIn: r.agIn, cov: r.cov, r: { ...r, shift, pace, sn } });
      if (r && (!best || ((globalThis.__judgeTime ?? 1) ? r.agree > best.agree : r.cost + shPen(shift) < best.cost + shPen(best.shift)))) best = { ...r, shift, pace, sn };
      if (r && shift === 0 && (globalThis.__judgeTime ?? 1) && (!best0 || r.agree > best0.agree)) best0 = { ...r, shift, pace, sn };
      if (r && (globalThis.__judgeTime ?? 1) && (!byShift.has(shift) || r.agree > byShift.get(shift).agree)) byShift.set(shift, { ...r, shift, pace, sn });
    }
    await new Promise((r2) => setTimeout(r2, 0));
    if (stop && stop()) return null;
  }
  // (another key only when it fits clearly better than the page as written: an instrument really in
  // another key — a B-flat clarinet, a horn in F, a singer lower — fits it by 0.17 or more on recordings
  // moved to those keys; a part that only seemed to fit elsewhere, among others playing, by 0.09 at most)
  // (a far key that is a near one an octave away — a singer a semitone lower, heard an octave down
  // among the piano's notes — is that near key when it fits about as well)
  // Two keys that fit about as well in time (often a key and the one a fifth from it, whose
  // notes sit in each other's partials): take the one whose notes are heard clearly more often.
  if ((globalThis.__costTie ?? 1) && best && (globalThis.__judgeTime ?? 1)) {
    let bc = null; for (const r of byShift.values()) if (!bc || r.cost + shPen(r.shift) < bc.cost + shPen(bc.shift)) bc = r;
    if (globalThis.__salDbg && bc) globalThis.__salDbg.push(['tie', best.shift, bc.shift, +(best.agree - bc.agree).toFixed(4), +(best.cost - bc.cost).toFixed(4)]);
    if (bc && bc !== best && best.agree - bc.agree < (globalThis.__tieA ?? 0.03) && best.cost + shPen(best.shift) - bc.cost - shPen(bc.shift) > (globalThis.__tieC ?? 0.06)) best = bc;
  }
  const KM = globalThis.__keyMargin ?? 0.12;
  if (KM > 0 && best && Math.abs(best.shift) >= (globalThis.__keyMarginMin ?? 5)) {
    const oct = (globalThis.__keyOct ?? 1) ? [best.shift - 12, best.shift + 12].find((q) => q !== 0 && Math.abs(q) < (globalThis.__keyMarginMin ?? 5) && byShift.has(q)) : undefined;
    // (two octaves away: no instrument reads its line so — another instrument's line was followed; a
    // larger margin wanted)
    const KM2 = Math.abs(best.shift) >= 24 ? (globalThis.__keyMargin24 ?? 0.2) : KM;
    if (oct !== undefined && best.agree - byShift.get(oct).agree < KM) best = byShift.get(oct);
    else if (best0 && best.agree - best0.agree < KM2) best = best0;
  }
  // (the key by the page's notes heard step by step; then, in that key, the pace by how well every
  // moment of the playing fits)
  if (all && all.length) {
    let bk = null; for (const r of all) if (!bk || r.costN + shPen(r.shift) < bk.costN + shPen(bk.shift)) bk = r;
    for (const r of all) if (r.shift === bk.shift && (!best || r.cost < best.cost)) best = r;
  }
  if (!best) return null;
  // (fewer bars chosen than were played — the middle of a piece chosen, the whole played; the first
  // lines chosen, more played: the chosen bars are where they fit the playing, the rest of the
  // playing left outside them — not the bars stretched over all of it. Only when a way of following
  // that leaves much of the playing outside the bars fits clearly better within them than the best
  // way over all of it: a whole take is followed as before)
  if (PW > 0 && best.cov != null) {
    // (in any of the keys tried: over all of the playing, a wrong key can fit about as badly as the
    // right one. A far key only when it fits clearly better than the page as written, as above)
    // (the key as written at the same pace)
    // (of the ways that fit about as well within their bars, the one that also leaves least of the
    // music around them out: within the bars alone, a page squeezed into a few of its best moments
    // looks as good)
    let pb = null; for (const c of cands) if (c.agIn != null && (!pb || c.agIn > pb.agIn)) pb = c;
    if (pb) { const top = pb.agIn - (globalThis.__partEps ?? 0.03); for (const c of cands) if (c.agIn != null && c.agIn >= top && c.agree > pb.agree) pb = c; }
    const PC = globalThis.__partCov ?? 0.8, PM = globalThis.__partM ?? 0.08;
    const pb0 = pb && cands.find((c) => c.shift === 0 && c.pace === pb.pace && c.agIn != null);
    if (globalThis.__salDbg && pb0) globalThis.__salDbg.push(['partKey', pb.shift, pb.pace, +pb.agIn.toFixed(4), +pb0.agIn.toFixed(4)]);
    if (pb && pb0 && Math.abs(pb.shift) >= (globalThis.__keyMarginMin ?? 5) && pb.agIn - pb0.agIn < KM) pb = pb0;
    if (globalThis.__salDbg && pb) globalThis.__salDbg.push(['partDec', best.shift, best.pace, +best.agIn.toFixed(4), +best.cov.toFixed(3), pb.pace, +pb.agIn.toFixed(4), +pb.cov.toFixed(3)]);
    if (pb && pb.cov < PC && pb.agIn > best.agIn + PM && (globalThis.__part ?? 1)) {
      partOf = PW;
      for (const c of cands) if (c.agIn != null) c.agree = c.agIn;
      best = { ...pb.r, agree: pb.agIn };
    } else if (best.cov < (globalThis.__partCovB ?? 0.7) && best.agIn > best.agree + PM && (globalThis.__part ?? 1)) {
      // (the best way over all of the playing already leaves much of it outside the bars, and fits
      // clearly better within them: the chosen bars are part of a longer playing all the same — their
      // ends are not drawn out to the playing's own)
      partOf = PW;
      for (const c of cands) if (c.agIn != null) c.agree = c.agIn;
      best = { ...best, agree: best.agIn };
    }
  }
  // (the pace bends through the piece — a slow opening, then quick: the recording's clock bent by the
  // pace the following found, a few bars at a time, so the page goes at one pace through it; followed
  // again so, and kept only when it fits the playing clearly better)
  if ((globalThis.__norm2 ?? 1) && !(anch && anch.length) && best.sn && nb >= 6) {
    const T1 = best.T, d = []; for (let k = 0; k < nb; k++) d.push(Math.max(0.05, T1[k + 1] - T1[k]));
    const md = d.slice().sort((a, b) => a - b)[nb >> 1], HW = globalThis.__normW ?? 2, AL = globalThis.__normA ?? 1;
    const H = [0]; for (let k = 0; k < nb; k++) { let ls = 0, c = 0; for (let q = Math.max(0, k - HW); q <= Math.min(nb - 1, k + HW); q++) { ls += Math.log(d[q]); c++; } H.push(H[k] + d[k] * Math.pow(md / Math.exp(ls / c), AL)); }
    const sc0 = (H[1] - H[0]) / d[0], scN = (H[nb] - H[nb - 1]) / d[nb - 1];
    const fwd = (t) => { if (t <= T1[0]) return (t - T1[0]) * sc0; if (t >= T1[nb]) return H[nb] + (t - T1[nb]) * scN; let lo = 0, hi = nb - 1; while (lo < hi) { const m2 = (lo + hi + 1) >> 1; if (T1[m2] <= t) lo = m2; else hi = m2 - 1; } return H[lo] + ((t - T1[lo]) / d[lo]) * (H[lo + 1] - H[lo]); };
    const back = (u) => { if (u <= 0) return T1[0] + u / sc0; if (u >= H[nb]) return T1[nb] + (u - H[nb]) / scN; let lo = 0, hi = nb - 1; while (lo < hi) { const m2 = (lo + hi + 1) >> 1; if (H[m2] <= u) lo = m2; else hi = m2 - 1; } return T1[lo] + ((u - H[lo]) / Math.max(1e-9, H[lo + 1] - H[lo])) * d[lo]; };
    const OFF = 1 - fwd(fr[0].t), fr2 = fr.map((f) => ({ ...f, t: fwd(f.t) + OFF }));
    const pm = H[nb] / nb; let b2 = null;
    for (const f of (globalThis.__normF || [0.85, 1, 1.18])) {
      const r = pacedSalience(best.sn, nb, fr2, pm * f, onw); if (!r) continue;
      const T2 = r.T.map((u) => back(u - OFF)), ag = agreeOf(T2, best.sn, nb, fr) - shPen(best.shift) * 1.5;
      if (globalThis.__salDbg) globalThis.__salDbg.push(['norm2', +f.toFixed(2), +ag.toFixed(4), +(best.agree ?? 0).toFixed(4)]);
      if (!b2 || ag > b2.agree) b2 = { ...r, T: T2, at: Float64Array.from(r.at, (v) => (v >= 0 ? back(v - OFF) : -1)), agree: ag };
    }
    if (b2 && partMoved(best.T, b2.T, nb)) b2 = null;
    if (b2 && (!(globalThis.__judgeTime ?? 1) || b2.agree > (best.agree ?? -1e9) + (globalThis.__normM ?? 0.05))) best = { ...best, T: b2.T, at: b2.at, sc: b2.sc, heard: b2.heard, agree: b2.agree };
  }
  // (the pace changes on the way — a slow opening, then quick: no one pace follows all of it, but the
  // ways followed at other paces meet the best one at some bars. Between two such meetings (or before
  // the first, after the last) another way's bars taken where the whole then fits the playing better)
  if ((globalThis.__splice ?? 1) && !(anch && anch.length) && best.sn && nb >= 6) {
    const SM = globalThis.__spliceM ?? 0.004, sn = best.sn;
    let cT = best.T.slice(), cAt = best.at ? Float64Array.from(best.at) : null, cSc = best.sc ? Float32Array.from(best.sc) : null, cA = agreeOf(cT, sn, nb, fr, fe ? feOf(cT) : 0);
    for (const c of cands) {
      if (c.shift !== best.shift || c.T === best.T || !(c.agree > cA - (globalThis.__spliceA ?? 1))) continue;
      const tol = (k) => Math.max(0.08, (globalThis.__spliceTol ?? 0.1) * Math.max(0.05, (cT[Math.min(nb, k + 1)] - cT[Math.max(0, k - (k >= nb ? 1 : 0))]) || 0));
      const J = []; for (let k = 0; k <= nb; k++) if (Math.abs(c.T[k] - cT[k]) <= tol(k)) J.push(k);
      if (!J.length) continue;
      const segs = [[0, J[0]]]; for (let i = 0; i + 1 < J.length; i++) if (J[i + 1] - J[i] > 1) segs.push([J[i] + 1, J[i + 1]]); segs.push([J[J.length - 1] + 1, nb + 1]);
      for (const [a, b] of segs) {
        if (b - a < 1) continue;
        const T2 = cT.slice(); for (let k = a; k < b; k++) T2[k] = c.T[k];
        let ok = true; for (let k = 0; k < nb; k++) if (!(T2[k + 1] > T2[k])) { ok = false; break; }
        if (!ok) continue;
        const a2 = agreeOf(T2, sn, nb, fr, fe ? feOf(T2) : 0);
        if (partMoved(cT, T2, nb)) continue;
        if (globalThis.__salDbg) globalThis.__salDbg.push(['splice', c.pace, a, b, +a2.toFixed(4), +cA.toFixed(4)]);
        if (a2 > cA + SM) {
          cT = T2; cA = a2;
          const qa = Math.max(0, a - 1) * PSTEPS, qb = Math.min(nb, b) * PSTEPS;
          if (cAt && c.at) for (let q = qa; q < qb; q++) cAt[q] = c.at[q];
          if (cSc && c.sc) for (let q = qa; q < qb; q++) cSc[q] = c.sc[q];
        }
      }
    }
    if (cT !== best.T) best = { ...best, T: cT, at: cAt || best.at, sc: cSc || best.sc, agree: cA };
  }
  const T = best.T.slice();
  // (a pickup: the first bar begins where its notes were heard)
  if (best.sn && best.sn.pick && best.at && best.at[best.sn.pick] >= 0 && best.at[best.sn.pick] < T[1]) T[0] = best.at[best.sn.pick];
  // (bars put right by hand cut the music into stretches: each followed again on its own, at its own
  // pace — a song whose tempo changes from one part to the next is followed at one pace no more —
  // and kept where it hears more of the page than the whole-piece following did)
  const sn0 = best.sn;
  const redo = (ka, kb, ta, tb, free = 0) => {
      const n = kb - ka; if (n < 2) return;
      // (with the bar after the stretch, when there is one: the stretch's end is that bar's start)
      // (at the music's end, an empty bar after it, so that the end can be held)
      const m = tb != null ? n + 1 : n;
      const sub = tb != null && kb >= nb ? [...sn0.slice(ka * PSTEPS, kb * PSTEPS), ...new Array(PSTEPS).fill(null)] : sn0.slice(ka * PSTEPS, (ka + m) * PSTEPS);
      if (sub.filter(Boolean).length < 4) return;
      const t0 = ta ?? T[ka], t1 = tb ?? T[kb];
      const tEnd = m > n ? tb + Math.max(0.3, kb < nb ? (T[kb + 1] ?? tb + 1) - T[kb] : 1) : (tb ?? B);
      const frs = fr.filter((f) => f.t >= (ta ?? A) - 0.3 && f.t <= tEnd + 0.3);
      if (frs.length < 8) return;
      const p0 = Math.max(0.3, (t1 - t0) / n), loc = [];
      if (ta != null) loc.push({ k: 0, t: ta }); if (tb != null && m > n) loc.push({ k: n, t: tb });
      let bl = null;
      for (const f of (ta != null && tb != null ? [0.8, 0.9, 1, 1.12, 1.25] : [0.6, 0.75, 0.9, 1, 1.12, 1.3, 1.6])) {
        const r = pacedSalience(sub, m, frs, p0 * f, onw, loc); if (!r) continue;
        const ag = agreeOf(r.T.slice(0, n + 1), sub, n, frs, free); if (!bl || ag > bl.ag) bl = { ag, T: r.T };
      }
      if (!bl) return;
      if (partMoved(T, bl.T, n, n, ka)) return;
      const agG = agreeOf(T.slice(ka, kb + 1), sub, n, frs, free);
      if (free > 0 && !(bl.ag > agG + 0.002)) return;
      if (bl.ag > agG + 0.002) for (let j = 1; j < n; j++) T[ka + j] = bl.T[j];
      if (ta == null) T[ka] = bl.T[0]; if (tb == null) T[kb] = bl.T[n];
      return true;
    };
  // (the music's ends: the first bar starts with the first note heard when it begins with a note, the
  // last ends with the last sound — a long last chord, a pause, a slow end are not cut short — and
  // the bars near them are followed again between those ends)
  let soundEnd = null, soundOn = null;
  if (ai && !(anch && anch.length) && (globalThis.__ends ?? 1)) {
    const NP = SAL_HI - SAL_LO + 1;
    // (loudness: the salience is scaled frame by frame, so silence and music look alike in it)
    const lv = fr.map((f2) => f2.rms || 0);
    const ref = lv.slice().sort((a, b) => a - b)[Math.floor(lv.length * 0.9)] || 0;
    if (ref > 0) {
      // (the room's own noise: the quietest moments of the recording)
      const srt = lv.slice().sort((a, b) => a - b), flo = srt[Math.floor(srt.length * 0.02)] || 0;
      // (a soft start counts: a note heard faintly above that noise that lasts, not a click)
      const thOn = (globalThis.__onFloor ?? 1) ? Math.max(flo * 3, ref * 0.03) : ref * 0.15;
      const on = lv.findIndex((v, i) => v > thOn && lv.slice(i, i + 8).filter((u) => u > thOn * 0.8).length >= 6);
      // (the end: the last sound above the room's own noise — a quiet last chord dies away slowly)
      const pre = on > 8 ? lv.slice(0, on).sort((a, b) => a - b) : srt, tl = lv.slice(-20).sort((a, b) => a - b), flo2 = Math.min(flo, pre[pre.length >> 1], tl[tl.length >> 1]);
      let off = lv.length - 1; while (off > 0 && lv[off] <= Math.max(flo2 * 2, ref * 0.015)) off--;
      let tOn = on >= 0 ? fr[on].t : null, tOff = fr[off].t;
      // (fewer bars chosen than were played: the playing's own ends are the chosen bars' only when they
      // are within a bar or so of them — else the playing goes on past them)
      if (partOf) { const md = medianDur(T), PN = globalThis.__partNear ?? 1.5; if (tOn != null && T[0] - tOn > PN * md) tOn = null; if (tOff - T[nb] > PN * md) tOff = null; }
      soundEnd = tOff; soundOn = tOn;
      if (globalThis.__salDbg) globalThis.__salDbg.push(['ends', tOn, tOff, +T[0].toFixed(2), +T[nb].toFixed(2), cutEnd]);
      const opens = sn0.slice(0, Math.max(1, PSTEPS >> 3)).some(Boolean);
      if (tOn != null && opens && T[0] - tOn > 0.6 && T[0] - tOn < 20) { const k2 = Math.min(nb, 4); redo(0, k2, tOn, T[k2]); T[0] = tOn; }
      // (the more music past where the following ended, the more bars before the end followed again)
      // (a recording cut while the music plays: the sound to its end is the music going on past the page,
      // not the page's last bars held. The last bars drawn out over it — longer than the bars before
      // them — are followed again at the pace of those bars, the music after the page's end left free.
      // Measured on 245 recordings cut from longer pieces: 25 fewer bars wrong of 8156)
      const ECK = cutEnd && !partOf ? (globalThis.__endCutKeep ?? 3) : 0;
      if (ECK === 3 && nb >= 12) {
        const NE = globalThis.__endCutN ?? 8, k1 = nb - NE, dd = []; for (let k = Math.max(0, k1 - 8); k < k1; k++) dd.push(T[k + 1] - T[k]); dd.sort((a, b) => a - b);
        const md = dd[dd.length >> 1] || 1; let mx = 0; for (let k = k1; k < nb; k++) mx = Math.max(mx, (T[k + 1] - T[k]) / md);
        if (mx > (globalThis.__endCutR ?? 1.4)) { const keep = T[nb]; T[nb] = T[k1] + NE * md; if (!redo(k1, nb, T[k1], null, 1e9) || T[nb] === T[k1] + NE * md) T[nb] = keep; }
      }
      else if (ECK === 2 && tOff - T[nb] > 1 && tOff - T[nb] < 30) { const k1 = Math.max(0, nb - (globalThis.__endCutN ?? 6)); redo(k1, nb, T[k1], null); }
      if (!ECK && tOff != null && tOff - T[nb] > 1 && tOff - T[nb] < 30) { const dd = []; for (let k = 0; k < nb; k++) dd.push(T[k + 1] - T[k]); dd.sort((a, b) => a - b); const md = dd[nb >> 1] || 1; const k1 = Math.max(0, nb - 4 - 2 * Math.ceil((tOff - T[nb]) / md)); T[nb] = tOff; redo(k1, nb, T[k1], tOff); }
      // (a first bar of a note or two after the clef — an upbeat: it lasts only as long as those notes,
      // and the first full bar begins where its own first notes are struck)
      const kz = sn0.xAt ? [...sn0.xAt.entries()].filter(([q]) => q < PSTEPS) : [];
      if ((globalThis.__upbeat ?? 1) && tOn != null && nb >= 6 && kz.length && kz.length <= 3 && sn0[PSTEPS]) {
        const wd = L.bars.slice(1, 9).map((b) => b.x1 - b.x0).sort((a, b) => a - b), mw = wd[wd.length >> 1];
        const fx = Math.min(...kz.map(([, x]) => x)), frac = (L.bars[0].x1 - fx) / Math.max(1, mw);
        if (frac < 0.45) {
          const per = (T[5] - T[1]) / 4, ms1 = sn0[PSTEPS], ms0 = sn0[kz[0][0]] || ms1;
          const strike = (ms, j) => { let v = 0; for (const mm of ms) { const p = mm - SAL_LO; if (p >= 0 && p < NP) v += fr[j].on[p]; } return v; };
          const best = (ms, ta, tb) => { let bj = -1, bv = 0; for (let j = 0; j < fr.length; j++) { if (fr[j].t < ta) continue; if (fr[j].t > tb) break; const v = strike(ms, j); if (v > bv) { bv = v; bj = j; } } return bj; };
          const j0 = best(ms0, tOn - 0.25, tOn + 0.6), t0 = j0 >= 0 ? fr[j0].t : tOn;
          const j1 = best(ms1, t0 + 0.12, t0 + Math.max(1.0, frac * per * 2.2));
          if (j1 >= 0 && fr[j1].t < T[2] - 0.3) { T[0] = t0; T[1] = fr[j1].t; redo(1, Math.min(nb, 5), T[1], T[Math.min(nb, 5)]); }
        }
      }
      // (a last bar of one chord: it begins where the last chord is struck — the last sudden rise in
      // the sound — however long the bar before it is held)
      const kL = (nb - 1) * PSTEPS, keys = sn0.xAt ? [...sn0.xAt.keys()].filter((q) => q >= kL && q < kL + PSTEPS) : [];
      if ((globalThis.__lastChord ?? 1) && tOff != null && nb >= 3 && keys.length === 1 && keys[0] === kL && sn0[kL]) {
        const tA = T[nb - 2] + 0.25 * (T[nb - 1] - T[nb - 2]);
        for (let j = off - 3; j > 3 && fr[j].t > tA; j--) {
          const before = Math.max(lv[j - 1], lv[j - 2], lv[j - 3]), after = Math.max(lv[j + 1], lv[j + 2], lv[j + 3]);
          if (after > before * 3 && after > Math.max(flo2 * 6, ref * 0.02)) {
            let j0 = j; while (j0 > 1 && lv[j0 - 1] < lv[j0]) j0--;
            const tn = fr[j0].t;
            if (Math.abs(tn - T[nb - 1]) > 0.3 && tn < T[nb] - 0.3) { const k1 = Math.max(0, nb - 5); T[nb - 1] = tn; redo(k1, nb - 1, T[k1], tn); }
            break;
          }
        }
      }
    }
  }
  // (bars squeezed to a fraction of those around them, two or more running: the following slipped
  // there — that stretch followed again between the bars on either side, at its own pace)
  if (ai && !(anch && anch.length) && (globalThis.__sqRun ?? 1)) {
    const d = []; for (let k = 0; k < nb; k++) d.push(T[k + 1] - T[k]);
    const locMd = (k) => { const w = d.slice(Math.max(0, k - 8), Math.min(nb, k + 9)).sort((a, b) => a - b); return w[w.length >> 1]; };
    for (let k = 0; k < nb; k++) {
      if (!(d[k] < locMd(k) * 0.6)) continue;
      let b = k; while (b + 1 < nb && d[b + 1] < locMd(b + 1) * 0.6) b++;
      if (b > k) { const ka = Math.max(0, k - 2), kb = Math.min(nb, b + 4); redo(ka, kb, T[ka], kb < nb ? T[kb] : null); for (let j = ka; j < kb; j++) d[j] = T[j + 1] - T[j]; }
      k = b;
    }
    // (and a bar held far longer than those around it after bars a little short: the following ran
    // ahead and waited there — the bars before it followed again up to the one after it)
    for (let k = 2; k < nb; k++) {
      if (!(d[k] > locMd(k) * 1.6 && d[k - 1] < locMd(k) * 0.9)) continue;
      const ka = Math.max(0, k - 6), kb = Math.min(nb, k + 2); redo(ka, kb, T[ka], kb < nb ? T[kb] : null); for (let j = ka; j < kb; j++) d[j] = T[j + 1] - T[j];
    }
  }
  // (the pace changes within a song — a quick part, then a slow one: each few bars followed again
  // between their ends at their own pace, kept where they then fit the playing better)
  if (ai && !(anch && anch.length) && (globalThis.__localRe ?? 1)) {
    const W = globalThis.__localW ?? 3;
    for (let ka = 1; ka + W <= nb; ka += Math.max(1, W >> 1)) redo(ka, ka + W, T[ka], ka + W < nb ? T[ka + W] : T[nb]);
  }
  // (each bar that begins with notes: its start put where those notes are struck, when that is clearly
  // a little before or after where the following put it)
  if (ai && !(anch && anch.length) && (globalThis.__snap ?? 1)) {
    const NP = SAL_HI - SAL_LO + 1, tt = fr.map((f2) => f2.t);
    const at = (t) => { let lo = 0, hi = tt.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (tt[md] < t) lo = md + 1; else hi = md; } return lo; };
    const strike = (ms, j) => { let v = 0; for (let q = j; q < Math.min(fr.length, j + 3); q++) for (const mm of ms) { const p = mm - SAL_LO; if (p >= 0 && p < NP) v += fr[q].on[p]; } return v / ms.length; };
    for (let k = 1; k < nb; k++) {
      const ms = sn0[k * PSTEPS]; if (!ms || (sn0[k * PSTEPS - 1] === ms)) continue;
      const w = Math.min(globalThis.__snapW ?? 0.9, 0.25 * (T[k + 1] - T[k]), 0.25 * (T[k] - T[k - 1]));
      if (!(w > 0.1)) continue;
      const jc = at(T[k]); let cur = 0; for (let j = Math.max(0, jc - 2); j <= Math.min(fr.length - 1, jc + 2); j++) cur = Math.max(cur, strike(ms, j));
      let bj = -1, bv = 0; for (let j = at(T[k] - w); j < fr.length && tt[j] <= T[k] + w; j++) { const v = strike(ms, j); if (v > bv) { bv = v; bj = j; } }
      if (bj >= 0 && bv > cur * (globalThis.__snapR ?? ((L.staffsN || 1) > 1 ? 2 : 3.5)) * (tt[bj] < T[k] ? (globalThis.__snapE ?? 2) : 1) && bv > 0.15 && Math.abs(tt[bj] - T[k]) > 0.2) T[k] = tt[bj];
    }
  }
  if (anch && anch.length && (globalThis.__segFollow ?? 1)) {
    const at = new Map(); for (const a of anch) if (a.k >= 0 && a.k <= nb) at.set(a.k, a.t);
    const ks = [...at.keys()].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ks.length; i++) redo(ks[i], ks[i + 1], at.get(ks[i]), at.get(ks[i + 1]));
    if (ks.length && ks[ks.length - 1] < nb - 1) redo(ks[ks.length - 1], nb, at.get(ks[ks.length - 1]), null);
    if (ks.length && ks[0] > 1) redo(0, ks[0], null, at.get(ks[0]));
    fixAnchors(T, anch, nb);
  }
  // (where the page has only rests, the others play: their bars pass as their notes are struck — a
  // held chord or a pause takes time but few bars — partly, and partly as the clock runs)
  const WA = globalThis.__restWarp ?? 0.3;
  const osC = []; { let c = 0; const NP = SAL_HI - SAL_LO + 1; for (let j = 0; j < fr.length; j++) { const f2 = fr[j]; let v = 0; for (let p = 0; p < NP; p++) v += f2.on[p]; c += v; osC.push(c); } }
  const tIdx = (t) => { let lo = 0, hi = fr.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (fr[md].t < t) lo = md + 1; else hi = md; } return lo; };
  const warpAt = (ta, tb, u) => {
    const lin = ta + (tb - ta) * u; if (!(WA > 0) || !(tb - ta > 1)) return lin;
    const ja = tIdx(ta), jb = tIdx(tb), ca = osC[ja], cb = osC[jb]; if (!(cb - ca > 1e-6)) return lin;
    const want = ca + (cb - ca) * u; let j = ja; while (j < jb && osC[j] < want) j++;
    return WA * fr[j].t + (1 - WA) * lin;
  };
  // (bars of rest the others fill: their beats, found where the notes struck fall at a steady,
  // slowly bending pace — from ta to tb, nb beats each — not just shared out by how much is struck)
  const BL = globalThis.__beatDP ?? 0;
  const beatsOf = (k) => { const tl = L.bars[k] && L.bars[k].tl; if (!(tl > 0)) return 0; const q = tl * 4; return Math.abs(q - Math.round(q)) < 0.01 ? Math.round(q) : Math.round(tl * 8); };
  const beatBars = (ta, tb, bb) => {
    const N = bb.reduce((a2, v) => a2 + v, 0); if (globalThis.__salDbg) globalThis.__salDbg.push(['beat', ta, tb, bb, L.bars.slice(0, 12).map((b) => b.tl ?? null)]); if (!(BL > 0) || !(N >= 2) || bb.some((v) => !(v > 0)) || !(tb - ta > 1)) return null;
    const ja = tIdx(ta), jb = tIdx(tb); if (!(jb - ja > N * 4)) return null;
    const NP = SAL_HI - SAL_LO + 1, env = new Float32Array(jb - ja + 1);
    for (let j = ja; j <= jb; j++) { let v = 0; for (let p = 0; p < NP; p++) v += fr[j].on[p]; env[j - ja] = v; }
    const mx = Math.max(...env, 1e-9); for (let j = 0; j < env.length; j++) env[j] /= mx;
    const P = (jb - ja) / N; let prev = new Map([[0, [0, -1, 0]]]); const hist = [prev];
    for (let k = 1; k <= N; k++) {
      const cur = new Map(); let lo = Math.max(1, Math.floor(k * P * 0.75)), hi = Math.min(jb - ja, Math.ceil(k * P * 1.25));
      if (k === N) lo = hi = jb - ja;
      for (let p = lo; p <= hi; p++) {
        let best = null;
        for (const [q, [sc, , iv]] of prev) {
          const d = p - q; if (d < P * 0.6 || d > P * 1.5) continue;
          const pen = iv ? BL * Math.log(d / iv) ** 2 : BL * 0.5 * Math.log(d / P) ** 2, s = sc + env[p] - pen * 10;
          if (!best || s > best[0]) best = [s, q, d];
        }
        if (best) cur.set(p, best);
      }
      if (!cur.size) return null; prev = cur; hist.push(cur);
    }
    const pos = [jb - ja]; let p = jb - ja;
    for (let k = N; k > 0; k--) { const h = hist[k].get(p); if (!h) return null; p = h[1]; pos.push(p); }
    pos.reverse(); const out = []; let c = 0;
    for (const v of bb) { out.push(c === 0 ? ta : fr[ja + pos[c]].t); c += v; }
    if (globalThis.__salDbg) globalThis.__salDbg.push(['beatOut', +(fr[1].t - fr[0].t).toFixed(4), out.map((v) => +v.toFixed(2)), pos.map((p) => +fr[ja + p].t.toFixed(2))]);
    return out;
  };
  // (the bars of rest before the soloist's first note)
  const items = midiSteps(L, clef, 0), q0 = items.findIndex(Boolean), k0 = Math.floor(q0 / PSTEPS);
  // (the bar the soloist comes in during, with rest before the first note: its start is not heard in
  // the soloist's line, so it is put a bar before the next, at the pace of the bars after — no earlier
  // than the music begins)
  if ((globalThis.__entryBar ?? 1) && !(anch && anch.length) && (L.staffsN || 1) === 1 && (q0 % PSTEPS) / PSTEPS > 0.1 && k0 + 3 < T.length) {
    const d = [T[k0 + 2] - T[k0 + 1], T[k0 + 3] - T[k0 + 2]].sort((p, q) => p - q), bd = (d[0] + d[1]) / 2, t0 = T[k0 + 1] - bd;
    const on0 = k0 >= 1 ? (() => { const loud = Math.max(...fr.map((f) => f.rms), 1e-6); return (fr.find((f) => f.rms > loud * 0.03) || fr[0]).t; })() : null;
    if (bd > 0 && (k0 === 0 || t0 > (on0 != null ? on0 + 0.5 : T[k0 - 1]))) T[k0] = Math.max(t0, fr[0].t);
  }
  if (k0 >= 1) {
    const loud = Math.max(...fr.map((f) => f.rms), 1e-6), on = (fr.find((f) => f.rms > loud * (globalThis.__onLoud ?? 0.03)) || fr[0]).t - (globalThis.__onBack ?? 0.2);
    // (each bar its share by how long it is written: a short first bar — a pickup — a short share)
    const ls = L.bars.map((b) => b.len).filter((v) => v > 0).sort((p, q) => p - q), full = ls.length ? ls[ls.length >> 1] : null;
    const w = []; for (let k = 0; k < k0; k++) { const v = L.bars[k].len; w.push((globalThis.__introW ?? 1) && full && k === 0 && v > 0 && v < full * 0.8 ? v / full : 1); }
    const tot = w.reduce((a2, v) => a2 + v, 0);
    // (fewer bars chosen than played: the music before them is the playing before, not these bars of
    // rest — they go back from the entry at the pace that follows)
    if (partOf && k0 + 2 < T.length && !(anch && anch.some((a) => a.k <= k0))) {
      const d = []; for (let q = k0; q < Math.min(nb, k0 + 4); q++) d.push(T[q + 1] - T[q]); d.sort((p, q) => p - q);
      const bd = d[d.length >> 1]; let c = tot; for (let k = 0; k < k0; k++) { T[k] = Math.max(fr[0].t + 0.02 * k, T[k0] - c * bd); c -= w[k]; }
    } else if (on < T[k0] - 0.5 && !(anch && anch.some((a) => a.k <= k0))) { const bt = beatBars(on, T[k0], w.map((v, k) => beatsOf(k) ? Math.max(1, Math.round(beatsOf(k) * v)) : 0)); let c = 0; for (let k = 0; k < k0; k++) { T[k] = bt ? bt[k] : warpAt(on, T[k0], c / tot); c += w[k]; } }
    // (the bars of rest far quicker than the bars played after them: the recording began partway in,
    // the first of them before it — back from the entry at the pace that follows, none before the start)
    const IP = globalThis.__introPace ?? 0;
    if (IP > 0 && k0 + 4 < T.length && !(anch && anch.some((a) => a.k <= k0))) {
      const d = []; for (let q = k0; q < k0 + 4; q++) d.push(T[q + 1] - T[q]); d.sort((p, q) => p - q);
      const bd = (d[1] + d[2]) / 2, have = (T[k0] - T[0]) / Math.max(1e-6, tot);
      if (bd > 0.3 && have < bd * IP) { let c = tot; for (let k = 0; k < k0; k++) { T[k] = Math.max(fr[0].t, T[k0] - c * bd); c -= w[k]; } }
    }
  }
  // (bars where the page has only rests — the piano's interludes — evenly between the bars around them
  // that have notes, or that were put by hand: nothing on the page says otherwise, and the pace holds)
  if (globalThis.__restEven ?? 1) {
    const has = new Array(nb).fill(false);
    for (let q = 0; q < items.length; q++) if (items[q]) has[Math.floor(q / PSTEPS)] = true;
    if (anch) for (const a of anch) if (a.k >= 0 && a.k < nb) has[a.k] = true;
    let i = -1;
    for (let k = 0; k <= nb; k++) {
      if (k < nb && !has[k]) continue;
      // (bars i+1 .. k-1 have no notes; i and k do — or k is the end)
      // (the bars after the soloist's last notes, the others playing on to the end: from there to
      // where the music stops sounding)
      if ((globalThis.__postlude ?? 1) && k === nb && i >= 0 && nb - i > 2 && soundEnd != null && soundEnd > T[i + 1] + 1) {
        // (from the start of the soloist's last bar — its last note may be held well past the bar — at
        // the pace of the bars before it, as long as the music sounds)
        if (globalThis.__postPace ?? 1) {
          const d = []; for (let q = Math.max(0, i - 4); q < i; q++) d.push(T[q + 1] - T[q]); d.sort((p2, q2) => p2 - q2);
          const bd = d.length ? d[d.length >> 1] : 0, ta = T[i], tb = soundEnd, n = nb - i;
          if (bd > 0 && tb > ta) { const step = Math.min(bd, (tb - ta) / n); for (let q = i + 1; q <= nb; q++) T[q] = ta + step * (q - i); }
        } else {
        const ta = T[i + 1], tb = soundEnd, n = nb - i - 1;
        if (Math.abs(T[nb] - tb) > 0.5) for (let q = i + 2; q <= nb; q++) T[q] = warpAt(ta, tb, (q - i - 1) / n);
        }
      }
      if (i >= 0 && k - i > 2 && k < nb) {
        const ta = T[i + 1], tb = T[k], n = k - i - 1;
        // (each its share by how long it is written, when the time signatures say: a bar of 1/4 a third of one of 3/4)
        const wl = []; for (let q = i + 1; q < k; q++) wl.push(L.bars[q].tl);
        const byTime = (globalThis.__restTime ?? 1) && wl.every((v) => v > 0) && wl.some((v) => v !== wl[0]), tot = byTime ? wl.reduce((a2, v) => a2 + v, 0) : n;
        const bt = beatBars(ta, tb, wl.map((_, m) => beatsOf(i + 1 + m)));
        let cum = 0;
        for (let q = i + 2; q < k; q++) { cum += byTime ? wl[q - i - 2] : 1; T[q] = bt ? bt[q - i - 1] : warpAt(ta, tb, cum / tot); }
      }
      i = k;
    }
  }
  // (a bar stretched to many times the others beside bars squeezed to slivers: the following lost its
  // way there — a pace does not jump tenfold. The stretch evenly between its ends)
  if (globalThis.__unsqueeze ?? 1) {
    const fixedK = new Set((anch || []).map((a) => a.k));
    const d = []; for (let k = 0; k < nb; k++) d.push(T[k + 1] - T[k]);
    const md = d.slice().sort((a, b) => a - b)[nb >> 1];
    for (let k = 0; k < nb; k++) {
      if (!(d[k] > md * 3)) continue;
      let a = k, b = k + 1;
      while (a > 0 && d[a - 1] < md * 0.75 && !fixedK.has(a)) a--;
      while (b < nb && d[b] < md * 0.75 && !fixedK.has(b)) b++;
      if (b - a < 3) continue;
      for (let j = a + 1; j < b; j++) if (!fixedK.has(j)) T[j] = T[a] + ((T[b] - T[a]) * (j - a)) / (b - a);
      for (let j = a; j < b; j++) d[j] = T[j + 1] - T[j];
    }
  }
  // (the bars of rest shared out quicker than the bars played after them: either the others hurry
  // there, or the recording began partway in. The others' own playing tells: how strongly the sound
  // there repeats itself a bar apart — at the length of the bars shared out, or at the length of the
  // bars played after. When at the latter, those bars go back from the entry at that length, found
  // where the repeating is strongest, and the first of them fall before the recording)
  if ((globalThis.__introAcf ?? 1) && k0 >= 2 && k0 < nb && k0 + 4 <= nb && !(anch && anch.some((a) => a.k <= k0))) {
    const ls = L.bars.map((b) => b.len).filter((v) => v > 0).sort((p, q) => p - q), full = ls.length ? ls[ls.length >> 1] : null;
    const w = []; for (let k = 0; k < k0; k++) { const v = L.bars[k].len; w.push((globalThis.__introW ?? 1) && full && k === 0 && v > 0 && v < full * 0.8 ? v / full : 1); }
    const tot = w.reduce((a2, v) => a2 + v, 0);
    const dd = []; for (let q = k0; q < nb; q++) dd.push(T[q + 1] - T[q]); dd.sort((p, q) => p - q);
    const p = dd[dd.length >> 1], ta = T[0], tb = T[k0], gi = (tb - ta) / Math.max(1e-6, tot);
    if (p > 0.2 && tb - ta > p && gi < p * (globalThis.__introAcfR ?? 0.95)) {
      const env = fluxEnv(ST.pcm, ST.sr, ta, tb), H = 0.01, RG = globalThis.__introAcfG ?? 0.06;
      const ac = (lag) => {
        const L = Math.round(lag / H); if (L >= env.length - 10) return -1;
        let m = 0; for (const v of env) m += v; m /= env.length;
        let ab = 0, aa = 0, bb = 0; for (let j = 0; j + L < env.length; j++) { const x = env[j] - m, y = env[j + L] - m; ab += x * y; aa += x * x; bb += y * y; }
        return ab / Math.sqrt(aa * bb + 1e-9);
      };
      // (a bar apart and half a bar apart together: the beats inside the bar repeat too, and the two
      // together stand out of the noise better than either)
      const AH = globalThis.__introAcfH ?? 1, sc = (lag) => ac(lag) + (AH ? AH * ac(lag / 2) : 0);
      const peak = (lag) => { let b = [-9, lag]; const n = Math.round(RG * 200); for (let i = 0; i <= n; i++) { const f = 1 - RG + (2 * RG * i) / n, c = sc(lag * f); if (c > b[0]) b = [c, lag * f]; } return b; };
      const [cg] = peak(gi), [cp, lp] = peak(p);
      if (globalThis.__salDbg) globalThis.__salDbg.push(['introAcf', +gi.toFixed(3), +p.toFixed(3), +cg.toFixed(3), +cp.toFixed(3), +lp.toFixed(3), +ta.toFixed(3), +tb.toFixed(3), k0, w]);
      // (over six bars or more of the others' playing, the bars after are the better guess at their
      // length even when the repeating says nothing clear: that much music shared out quicker means
      // the recording began partway in)
      if (((globalThis.__introAcfAll ?? 1) && tb - ta >= (globalThis.__introAcfAllN ?? 6) * p) || cp > cg + (globalThis.__introAcfM ?? 0)) { let c = tot; for (let k = 0; k < k0; k++) { T[k] = Math.max(ta + 0.02 * k, tb - c * lp); c -= w[k]; } }
    }
  }
  // (fewer bars chosen than were played: the first and the last chosen bar have music on their far
  // side too — the playing before and after — and were drawn out over it, or pulled into it. The last,
  // when clearly longer or shorter than the bars before it, is made as long as they are; the first, when
  // clearly longer than the bars after it, too, and then begins where its own first notes are struck,
  // when that is near)
  if (partOf && nb >= 5 && (globalThis.__partEnds ?? 1)) {
    // (by the bars' written lengths when the time signatures say so: a bar of 2/4 among bars of 4/4 half
    // as long — the lengths read from the notes are not sure enough)
    const tls = L.bars.map((b) => b.tl).filter((v) => v > 0).sort((p, q) => p - q), mtl = tls.length ? tls[tls.length >> 1] : 0;
    const wOf = (k) => { const v = L.bars[k] && L.bars[k].tl; return mtl > 0 && v > 0 ? v / mtl : 1; };
    const per = (ks) => { const u = ks.map((k) => (T[k + 1] - T[k]) / wOf(k)).sort((p, q) => p - q); return u[u.length >> 1]; };
    const PE = globalThis.__partEndR ?? 1.15;
    const uE = per([nb - 4, nb - 3, nb - 2]), wantE = uE * wOf(nb - 1);
    if (T[nb] - T[nb - 1] > PE * wantE || T[nb] - T[nb - 1] < wantE / PE) T[nb] = T[nb - 1] + wantE;
    // (the first few bars drawn back together into the playing before them, each longer than the bars
    // further in: made as long as those, from the inside out — then the first, as below)
    if ((globalThis.__partRun ?? 1) && k0 === 0 && nb >= 10 && !(soundOn != null && Math.abs(T[0] - soundOn) < 0.5)) {
      const uR = per([3, 4, 5, 6, 7, 8]);
      for (let j = 2; j >= 1; j--) { const want = uR * wOf(j); if (T[j + 1] - T[j] > (globalThis.__partRunR ?? 1.6) * want) T[j] = T[j + 1] - want; }
    }
    const uS = per([1, 2, 3]), wantS = uS * wOf(0);
    // (the first only when drawn out: a first bar shorter than those after it can be a pickup)
    let capped = false;
    // (not when it begins with the playing itself: nothing before it to have been drawn into)
    if (k0 === 0 && T[1] - T[0] > PE * wantS && !(soundOn != null && Math.abs(T[0] - soundOn) < 0.5)) { T[0] = Math.max(fr[0].t, T[1] - wantS); capped = true; }
    const ms = sn0[0];
    if (ms && capped && (globalThis.__partSnap ?? 1)) {
      const NP = SAL_HI - SAL_LO + 1, w = Math.min(0.9, 0.3 * (T[1] - T[0]));
      const strike = (j) => { let v = 0; for (let q = j; q < Math.min(fr.length, j + 3); q++) for (const mm of ms) { const pp = mm - SAL_LO; if (pp >= 0 && pp < NP) v += fr[q].on[pp]; } return v / ms.length; };
      let bj = -1, bv = 0, cur = 0;
      for (let j = 0; j < fr.length; j++) { const t = fr[j].t; if (t < T[0] - w) continue; if (t > T[0] + w) break; const v = strike(j); if (Math.abs(t - T[0]) <= 0.05) cur = Math.max(cur, v); if (v > bv) { bv = v; bj = j; } }
      if (bj >= 0 && bv > 0.15 && bv > cur * (globalThis.__partSnapR ?? 1.5) && fr[bj].t < T[1] - 0.3 * wantS) T[0] = fr[bj].t;
    }
    if (globalThis.__salDbg) globalThis.__salDbg.push(['partEnds', +uS.toFixed(3), +uE.toFixed(3), +T[0].toFixed(2), +T[nb].toFixed(2)]);
  }
  // the notes as heard: each note's first step, the moment it was matched
  const evs = [];
  const sn = best.sn;
  for (let q = 0; q < sn.length; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q])) {
    const k = Math.floor(q / PSTEPS), b = L.bars[k];
    evs.push({ bar: k, x: sn.xAt && sn.xAt.has(q) ? sn.xAt.get(q) : b.x0 + ((q % PSTEPS) / PSTEPS) * (b.x1 - b.x0), t: best.at[q] >= 0 ? best.at[q] : null });
  }
  // how sure each bar is: its notes heard where they were put (1 sure .. 0 not at all); a bar with no
  // notes of its own (rests) is as sure as its neighbours
  // (and where the other likely ways of following put the bar elsewhere: a bar every way puts in the
  // same place is sure; one they disagree on is not)
  const conf = barConfidence(sn, nb, best.sc);
  const others = cands.filter((c) => c.T !== best.T && c.agree > best.agree - (globalThis.__confAg ?? 0.05));
  const spread = new Array(nb).fill(0);
  if (others.length) for (let k = 0; k < nb; k++) { const d = others.map((c) => Math.abs(c.T[k] - best.T[k])).sort((a, b) => a - b); spread[k] = d[d.length >> 1]; }
  const conf2 = spread.map((d) => Math.exp(-d / (globalThis.__confD ?? 0.6)));
  const ev = barEvidence(sn, nb, fr, T);
  if (globalThis.__confDbg) globalThis.__confDbg.push({ conf: conf.slice(), conf2: conf2.slice(), n: others.length, ev: ev.map((e) => e && [+e.m.toFixed(4), +e.e0.toFixed(4), e.n]) });
  // (measured on 96 recordings: the ways' agreement tells wrong bars far better than how well the notes
  // fit — of the bars shown sure, 97% were right; of the doubtful ones, half were wrong)
  const sureOf = others.length ? conf2.map((_, k) => (conf2[Math.max(0, k - 1)] + conf2[k] + conf2[Math.min(nb - 1, k + 1)]) / 3) : conf.map((v) => Math.min(1, v / 0.45));
  // (how sure each bar is: one less the chance it is wrong, by the model above, where the AI heard)
  const risk = ai && others.length && (globalThis.__riskConf ?? 1) ? barRisk(nb, T, sureOf, conf2, ev, best.heard) : null;
  let confOut = risk ? risk.map((p) => 1 - p) : sureOf, riskOut = !!risk;
  // (and over all of that, the model learned from recordings followed and checked bar by bar: the
  // bars it calls sure were wrong once in a thousand, on pieces it had not learned from)
  if (ai && (globalThis.__gbConf ?? 1) && T.length > nb) {
    try {
      const nn = new Array(nb).fill(0);
      for (const q of L.notes) if (q.bar >= 0 && q.bar < nb) nn[q.bar]++;
      const F = barFeatures({ conf, conf2, bconf: confOut, ev: ev.map((e) => e && [+e.m.toFixed(4), +e.e0.toFixed(4), e.n]), nn, T, n: others.length, staffsN: L.staffsN, risk: riskOut });
      const p = F.map(wrongChance);
      if (p.every(Number.isFinite)) { confOut = p.map((v) => 1 - v); riskOut = 'gb'; }
    } catch (err) { console.warn('conf model', err); }
  }
  // (a note is heard a moment after it is struck — its attack takes a few frames to show: each bar
  // a touch earlier, as the hand placed none of them)
  const LEAD = globalThis.__tLead ?? 0.04;
  if (ai && LEAD > 0 && !(anch && anch.length)) for (let k = 0; k < T.length; k++) if (T[k] != null) T[k] = Math.max(0, T[k] - LEAD);
  return { T, evs, conf: confOut, cost: best.cost, shift: best.shift, pace: best.pace, clef, good: best.heard, how: ai ? 'ai' : 'pitches', risk: riskOut, part: !!partOf };
}
// How sure each bar is, by the evidence: its written notes heard at their places, against the same
// notes with the bar moved half a bar or a bar either way. A bar whose notes sound where it was put,
// and clearly not elsewhere, is sure; one that would fit as well moved is not. Each bar's margin
// (null where the bar has no notes of its own).
function barEvidence(sn, nb, fr, T) {
  const n = fr.length; if (!n) return new Array(nb).fill(null);
  const t0 = fr[0].t, dt = n > 1 ? (fr[n - 1].t - t0) / (n - 1) : 0.01;
  const NP = SAL_HI - SAL_LO + 1;
  const mean = fr.map((f) => { let a = 0; for (let p = 0; p < NP; p++) a += f.s[p]; return a / NP; });
  const val = (t, ms) => {
    const i = Math.round((t - t0) / dt); let best = 0;
    for (let j = i - 1; j <= i + 1; j++) { if (j < 0 || j >= n) continue; const f = fr[j]; let v = 0, c = 0; for (const m of ms) { const p = m - SAL_LO; if (p < 0 || p >= NP) continue; v += f.s[p] + (f.on ? f.on[p] : 0); c++; } if (c) best = Math.max(best, v / c - mean[j]); }
    return best;
  };
  const out = new Array(nb).fill(null);
  for (let k = 0; k < nb; k++) {
    const on = []; for (let q = k * PSTEPS; q < (k + 1) * PSTEPS; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q])) on.push([(q - k * PSTEPS) / PSTEPS, sn[q]]);
    if (!on.length) continue;
    const d = T[k + 1] - T[k]; if (!(d > 0)) continue;
    const E = (delta) => on.reduce((a, [fx, ms]) => a + val(T[k] + fx * d + delta, ms), 0) / on.length;
    const e0 = E(0); let alt = -Infinity;
    for (const f of [-1, -0.5, 0.5, 1]) { const delta = f * d; if (Math.abs(delta) < 0.45) continue; alt = Math.max(alt, E(delta)); }
    out[k] = { m: alt === -Infinity ? e0 : e0 - alt, e0, n: on.length };
  }
  return out;
}
// How likely each bar is to be wrong (0..1): from the ways' agreement, the evidence of its notes, and
// how the pace jumps there — a model fitted on 42 recordings whose bar times are known, read from
// their PDFs as the app reads them (tested on songs it was not fitted on).
function barRisk(nb, T, sureOf, conf2, ev, good) {
  const fill = (a) => { const out = a.slice(); for (let k = 0; k < nb; k++) if (out[k] == null) { const v = [a[k - 1], a[k + 1]].filter((x) => x != null); out[k] = v.length ? Math.min(...v) : 0; } return out; };
  const m = fill(ev.map((e) => (e ? e.m : null))), e0 = fill(ev.map((e) => (e ? e.e0 : null))), nn = ev.map((e) => (e ? e.n : 0));
  const d = []; for (let k = 0; k < nb; k++) d.push(T[k + 1] - T[k]);
  const md = d.slice().sort((a, b) => a - b)[nb >> 1];
  const out = [];
  for (let k = 0; k < nb; k++) {
    const nbh = [d[k - 1], d[k + 1]].filter((x) => x !== undefined);
    const jump = Math.abs(Math.log(Math.max(0.05, d[k]) / Math.max(0.05, nbh.reduce((a, b) => a + b, 0) / nbh.length)));
    const rel = Math.abs(Math.log(Math.max(0.05, d[k]) / md));
    const sm = (m[Math.max(0, k - 1)] + m[k] + m[Math.min(nb - 1, k + 1)]) / 3;
    let run = 0; for (let j = k; j >= 0 && !nn[j]; j--) run++; for (let j = k + 1; j < nb && !nn[j]; j++) run++;
    const z = 0.082 - 0.37 * sureOf[k] - 2.89 * conf2[k] - 3.943 * m[k] - 3.801 * sm - 0.234 * e0[k] + 1.445 * jump + 1.214 * rel - 1.061 * (nn[k] ? 0 : 1) - 0.146 * Math.min(run, 8) / 8 - 0.746 * good;
    out.push(1 / (1 + Math.exp(-z)));
  }
  return out;
}
// (the bars put by hand exactly where they were put; the bars between, kept in order)
function fixAnchors(T, anch, nb) {
  for (const a of anch) if (a.k >= 0 && a.k <= nb) T[a.k] = a.t;
  const fixed = new Set(anch.map((a) => a.k));
  for (let k = 1; k <= nb; k++) if (!fixed.has(k) && T[k] <= T[k - 1] + 0.05) T[k] = T[k - 1] + 0.05;
  for (let k = nb - 1; k >= 0; k--) if (!fixed.has(k) && T[k] >= T[k + 1] - 0.05) T[k] = T[k + 1] - 0.05;
}
function barConfidence(sn, nb, sc) {
  const conf = new Array(nb).fill(null);
  for (let k = 0; k < nb; k++) {
    let sum = 0, c = 0;
    for (let q = k * PSTEPS; q < (k + 1) * PSTEPS; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q])) { sum += Math.exp(-(globalThis.__confK ?? 1.2) * sc[q]); c++; }
    if (c) conf[k] = sum / c;
  }
  for (let k = 0; k < nb; k++) if (conf[k] === null) { let a = k - 1, b = k + 1; while (a >= 0 && conf[a] === null) a--; while (b < nb && conf[b] === null) b++; const v = [a >= 0 ? conf[a] : null, b < nb ? conf[b] : null].filter((x) => x !== null && x !== undefined); conf[k] = v.length ? Math.min(...v) : 0.5; }
  // (a mistake runs over several bars, and a recording followed badly is followed badly throughout:
  // each bar with its neighbours, and half the whole recording's own measure)
  const sorted = conf.slice().sort((a, b) => a - b), med = sorted[sorted.length >> 1], out = new Array(nb);
  for (let k = 0; k < nb; k++) { let sum = 0, c = 0; for (let d = -2; d <= 2; d++) { const q = Math.max(0, Math.min(nb - 1, k + d)); sum += conf[q]; c++; } out[k] = 0.5 * (sum / c) + 0.5 * med; }
  return out;
}
// (how a bar's confidence is shown: sure, check, doubtful)
export const CONF_SURE = 0.7, CONF_DOUBT = 0.4;
// ---- following in time ----
// The page as pitches through time: each bar cut into small steps, each step with the pitch classes
// the page has sounding there (a note lasts to the next one), or none.
const PSTEPS = 24;
function pitchSamples(L, clef, shift) {
  const nb = L.bars.length, out = Array.from({ length: nb * PSTEPS }, () => null);
  const cl = CLEFS[clef] || CLEFS.treble;
  for (let k = 0; k < nb; k++) {
    const b = L.bars[k], ns = L.notes.filter((n) => n.bar === k).sort((p, q) => p.x - q.x);
    ns.forEach((n, i) => {
      const fa = clamp((n.x - b.x0) / Math.max(1, b.x1 - b.x0), 0, 1), fb = i + 1 < ns.length ? clamp((ns[i + 1].x - b.x0) / Math.max(1, b.x1 - b.x0), 0, 1) : 1;
      const pcs = n.ps.map(({ p, acc }) => { const s2 = cl.bottom + p; const a = acc !== undefined ? acc : keyAlter(L.key || 0, s2); return (((midiOf(s2, a) + shift) % 12) + 12) % 12; });
      // (the first note of a bar from the bar's start: what stands before it is the bar's beginning)
      const a0 = i === 0 ? 0 : Math.round(fa * PSTEPS);
      for (let q = a0; q < Math.max(a0 + 1, Math.round(fb * PSTEPS)); q++) if (q < PSTEPS) out[k * PSTEPS + q] = pcs;
    });
  }
  return out;
}
function medianDur(T) { const d = []; for (let k = 1; k < T.length; k++) d.push(T[k] - T[k - 1]); d.sort((a, b) => a - b); return d[d.length >> 1]; }
// What was heard, as moments { t, w (how strongly each of the 12 pitch classes sounds, the
// strongest 1; null: no clear pitch), rms }: from the pitches found (one at a time) or from the
// harmony heard (all that sounds: the soloist with an orchestra or a piano behind).
function obsOfPitches(frames) { return frames.map((f) => { if (isNaN(f.midi)) return { t: f.t, w: null, rms: f.rms }; const w = new Float32Array(12); w[((Math.round(f.midi) % 12) + 12) % 12] = 1; return { t: f.t, w, rms: f.rms }; }); }
function obsOfChroma(fr) { const loud = Math.max(...fr.map((f) => f.rms), 1e-6); return fr.map((f) => { if (f.rms < loud * 0.03) return { t: f.t, w: null, rms: f.rms }; const mx = Math.max(...f.c, 1e-9), w = new Float32Array(12); for (let x = 0; x < 12; x++) w[x] = f.c[x] / mx; return { t: f.t, w, rms: f.rms }; }); }
// (how well what sounds fits the pitch classes the page has: 1, the strongest heard is one of them)
const fitPcs = (w, q) => { let m = 0; for (const pc of q) if (w[pc] > m) m = w[pc]; return m; };
// how much of what was heard is what the page has sounding at that moment, with the bars at times T
function frameAgreement(sn, nb, T, obs) {
  let ok = 0, all = 0;
  for (const f of obs) {
    if (!f.w || f.t < T[0] || f.t >= T[nb]) continue;
    let k = 0; while (k < nb - 1 && f.t >= T[k + 1]) k++;
    const u = (f.t - T[k]) / Math.max(1e-3, T[k + 1] - T[k]), q = sn[k * PSTEPS + Math.min(PSTEPS - 1, Math.floor(u * PSTEPS))];
    all++; if (q) ok += fitPcs(f.w, q);
  }
  // (what was heard outside the bars counts against: the page squeezed into part of the playing)
  const out = obs.filter((f) => f.w && (f.t < T[0] - 0.3 || f.t > T[nb] + 0.3)).length;
  return ok / Math.max(1, all + out);
}
// The whole playing against the whole page through time (dynamic time warping with the pace held:
// one step of the page against one moment of the playing, or two against one, or one against two or
// three — never much faster or slower than the pace from moment to moment). The playing may begin
// late and go on after the page ends. Returns the bar starts (nb + 1), or null.
function pacedAlign(sn, nb, obs, pace, A, B) {
  if (!(pace > 0.2)) return null;
  // (what was heard in moments a page step long at the pace found)
  const dt = pace / PSTEPS, fr = [];
  let q0 = 0;
  for (let t = A; t < B; t += dt) {
    while (q0 < obs.length && obs[q0].t < t) q0++;
    let w = null, nv = 0, n2 = 0, rms = 0;
    for (let q = q0; q < obs.length && obs[q].t < t + dt; q++) { n2++; rms = Math.max(rms, obs[q].rms); if (obs[q].w) { if (!w) w = new Float32Array(12); for (let x = 0; x < 12; x++) w[x] += obs[q].w[x]; nv++; } }
    if (w && nv * 2 >= n2) { const mx = Math.max(...w); for (let x = 0; x < 12; x++) w[x] /= mx; } else w = null;
    fr.push({ t, w, rms });
  }
  const n = sn.length, m = fr.length;
  if (m < 4 || n < 4 || n * m > 1.2e7) return null;
  const loud = Math.max(...fr.map((f) => f.rms), 1e-6);
  const cost = (i, j) => { const q = sn[i], f = fr[j]; if (!f.w) return f.rms < loud * 0.05 ? (q ? 0.45 : 0.1) : 0.5; if (!q) return 0.75; return 1 - fitPcs(f.w, q); };
  const SKIP = 0.4;
  const W = m + 1, D = new Float32Array((n + 1) * W).fill(1e9), P = new Uint8Array((n + 1) * W);
  for (let j = 0; j <= m; j++) D[j] = j * SKIP * 0.5;   // (the playing may begin later)
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const c = cost(i - 1, j - 1);
    let v = D[(i - 1) * W + j - 1] + c, how = 1;
    if (i >= 2) { const v2 = D[(i - 2) * W + j - 1] + cost(i - 2, j - 1) + c; if (v2 < v) { v = v2; how = 2; } }
    if (j >= 2) { const v3 = D[(i - 1) * W + j - 2] + cost(i - 1, j - 2) + c; if (v3 < v) { v = v3; how = 3; } }
    // (a note held three times as long: a pause, the end of a phrase)
    if (j >= 3) { const v4 = D[(i - 1) * W + j - 3] + cost(i - 1, j - 3) + cost(i - 1, j - 2) + c + 0.35; if (v4 < v) { v = v4; how = 4; } }
    D[i * W + j] = v; P[i * W + j] = how;
  }
  let bj = m, bc = 1e9; for (let j = 1; j <= m; j++) { const v = D[n * W + j] + (m - j) * SKIP * 0.5; if (v < bc) { bc = v; bj = j; } }
  // back along the path: the moment each page step is at
  const at = new Float64Array(n).fill(-1);
  let i = n, j = bj;
  while (i > 0 && j > 0) {
    at[i - 1] = fr[j - 1].t;
    const h = P[i * W + j];
    if (h === 1) { i--; j--; } else if (h === 2) { at[i - 2] = fr[j - 1].t; i -= 2; j--; } else if (h === 3) { at[i - 1] = fr[j - 2].t; i--; j -= 2; } else { at[i - 1] = fr[j - 3].t; i--; j -= 3; }
  }
  if (at[0] < 0) return null;
  // (where each note of the page begins, and when: the points the bars are then laid through; the
  // steps between notes and the bars of rests follow the pace)
  const pts = [];
  for (let q = 0; q < n; q++) if (sn[q] && (q === 0 || sn[q - 1] !== sn[q]) && at[q] >= 0) pts.push({ k: Math.floor(q / PSTEPS), f: (q % PSTEPS) / PSTEPS, t: at[q], w: 1 });
  // (many points, each placed in time already: the pace may turn quickly, a held note, a breath)
  return smoothFit(pts, nb, 0.08);
}
// The bar times from the notes heard. Each note heard is a point: where it stands in the score (its
// bar, and how far along the bar it is printed) against when it was heard. The bar starts are then
// those that pass closest to all the points at once while the pace changes only gradually from bar
// to bar — a slowing down at the end, a speeding up, a held note are followed, but one note matched
// in the wrong place cannot pull a bar out of line (points far from the rest count less and less),
// a bar whose first note was not read or not heard still starts where the pace puts it (not at its
// first note heard, later in the bar), and bars where nothing was heard (rests, a first bar that
// is only a rest) take the pace of the bars around them.
function fitBarTimes(evs, bars, notes) {
  const nb = bars.length; if (!nb) return null;
  // (where a bar's music begins: a little after its barline; as far as the first note usually stands)
  const lead = (() => {
    const fs = []; for (let k = 0; k < nb; k++) { const ns = notes.filter((n) => n.bar === k); if (!ns.length) continue; const b = bars[k]; fs.push((Math.min(...ns.map((n) => n.x)) - b.x0) / Math.max(1, b.x1 - b.x0)); }
    fs.sort((a, b) => a - b); return fs.length ? clamp(fs[fs.length >> 1], 0.02, 0.2) : 0.08;
  })();
  const pts = [];
  for (const e of evs) {
    if (e.t === null || e.t === undefined || e.rep) continue;
    const b = bars[e.bar], xs = b.x0 + (b.x1 - b.x0) * lead;
    pts.push({ k: e.bar, f: clamp((e.x - xs) / Math.max(1, b.x1 - xs), 0, 0.98), t: e.t, w: 1 });
  }
  if (globalThis.__fitDbg) globalThis.__fitDbg.pts = pts;
  return smoothFit(pts, nb);
}
// bar starts (nb + 1) through points { k: bar, f: share of the bar, t: time }, the pace changing gradually
function smoothFit(pts, nb, lam = 0.6) {
  if (pts.length < 2 || new Set(pts.map((q) => q.k)).size < 2) return null;
  // unknowns: the starts of bars 0..nb (nb + 1). A first guess: an even pace through the points.
  const n = nb + 1;
  pts.sort((a, b) => a.k + a.f - (b.k + b.f));
  const p0 = pts[0], p1 = pts[pts.length - 1];
  const pace0 = Math.max(0.2, (p1.t - p0.t) / Math.max(0.5, p1.k + p1.f - p0.k - p0.f));
  let T = Array.from({ length: n }, (_, k) => p0.t + (k - p0.k - p0.f) * pace0);
  for (let it = 0; it < 12; it++) {
    // weights: near the line, full; far, less (a wrong match among the right ones)
    const res = pts.map((q) => q.t - (T[q.k] + q.f * (T[q.k + 1] - T[q.k])));
    const ab = res.map(Math.abs).sort((a, b) => a - b), med = ab[ab.length >> 1] || 0;
    const c = Math.max(0.12, med * 2.5);
    pts.forEach((q, i) => { const r = Math.abs(res[i]); q.w = (q.b ?? 1) * (it < 2 ? 1 : r <= c ? 1 : r > c * 4 ? 0.02 : c / r); });
    // the normal equations (banded): data terms and the even-pace terms
    const M = Array.from({ length: n }, () => new Float64Array(n)), v = new Float64Array(n);
    for (const q of pts) {
      const a = 1 - q.f, b = q.f, i = q.k, j = q.k + 1;
      M[i][i] += q.w * a * a; M[i][j] += q.w * a * b; M[j][i] += q.w * a * b; M[j][j] += q.w * b * b;
      v[i] += q.w * a * q.t; v[j] += q.w * b * q.t;
    }
    // (the pace from bar to bar: T[k+1] - 2T[k] + T[k-1] near 0)
    for (let k = 1; k < n - 1; k++) { const ix = [k - 1, k, k + 1], cf = [1, -2, 1]; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) M[ix[x]][ix[y]] += lam * cf[x] * cf[y]; }
    for (let k = 0; k < n; k++) M[k][k] += 1e-6;
    // (solved: the system is symmetric and positive, and banded — elimination along the band)
    const A2 = M.map((r) => Array.from(r)), bb = Array.from(v), BW = 3;
    for (let col = 0; col < n; col++) {
      const d = A2[col][col]; if (Math.abs(d) < 1e-12) continue;
      for (let r = col + 1; r < Math.min(n, col + BW); r++) { const m = A2[r][col] / d; if (!m) continue; for (let x = col; x < Math.min(n, col + BW); x++) A2[r][x] -= m * A2[col][x]; bb[r] -= m * bb[col]; }
    }
    const X = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let sum = bb[r]; for (let x = r + 1; x < Math.min(n, r + BW); x++) sum -= A2[r][x] * X[x]; X[r] = Math.abs(A2[r][r]) > 1e-12 ? sum / A2[r][r] : T[r]; }
    T = X;
  }
  for (let k = 1; k < n; k++) if (T[k] < T[k - 1] + 0.12) T[k] = T[k - 1] + 0.12;
  return T;
}
// inside each bar: where each heard note is, as a share of the bar's width and of its time
function knotsOf(byBar, times, bars) {
  return byBar.map((ns, k) => {
    const T0 = times[k], T1 = times[k + 1], b = bars[k];
    const out = []; let lx = 0, lt = 0;
    for (const n of ns.filter((q) => q.t !== null && !q.rep).sort((p, q) => p.x - q.x)) {
      const fx = (n.x - b.x0) / Math.max(1, b.x1 - b.x0), ft = (n.t - T0) / Math.max(0.01, T1 - T0);
      // (a note heard far from where it stands in the bar is a mismatch: left out, the line keeps an even pace)
      if (fx > lx + 0.02 && ft > lt + 0.02 && fx < 0.98 && ft < 0.98 && Math.abs(fx - ft) < 0.38) { out.push([ft, fx]); lx = fx; lt = ft; }
    }
    return out;
  });
}
// A steady pace: a bar whose start sits well off the pace of the bars around it (a note heard in the
// wrong place, a bar where nothing clear was heard) is put back on it. Only clear slips are moved, so
// a real slowing down or speeding up stays.
function steadyTimes(times, known = null) {
  const T = times.slice(), n = T.length;
  if (n < 6) return T;
  const ok = T.map((_, k) => !known || known[k] !== false);
  // where bar k would start by the pace of the bars around it (the middle of their slopes and
  // offsets, so one slip among them does not move it; a bar where nothing was heard does not count)
  const want = (k, least) => {
    const ks = []; for (let q = Math.max(0, k - 3); q <= Math.min(n - 1, k + 3); q++) if (q !== k && ok[q]) ks.push(q);
    if (ks.length < 4) for (let q = Math.max(0, k - 6); q <= Math.min(n - 1, k + 6); q++) if (Math.abs(q - k) > 3 && ok[q]) ks.push(q);
    if (ks.length < least) return null;
    const sl = []; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) sl.push((T[ks[j]] - T[ks[i]]) / (ks[j] - ks[i]));
    sl.sort((p, q) => p - q); const pace = sl[sl.length >> 1];
    if (!(pace > 0.05)) return null;
    const off = ks.map((q) => T[q] - pace * q).sort((p, q) => p - q);
    return { t: (off[(off.length - 1) >> 1] + off[off.length >> 1]) / 2 + pace * k, pace };
  };
  // bars where nothing was heard: on the pace of the ones around them
  for (let k = 0; k < n; k++) if (!ok[k]) { const w = want(k, 2); if (w) T[k] = w.t; }
  // then the clearest slip first, and look again (each one put right helps to see the next)
  for (let it = 0; it < n; it++) {
    let worst = -1, by = 0.25, to = 0;
    for (let k = 0; k < n; k++) { const w = want(k, 4); if (!w) continue; const r = Math.abs(T[k] - w.t) / w.pace; if (r > by) { by = r; worst = k; to = w.t; } }
    if (worst < 0) break;
    T[worst] = to;
  }
  for (let k = 1; k < n; k++) if (T[k] < T[k - 1] + 0.12) T[k] = T[k - 1] + 0.12;
  return T;
}
// Two parts of one piece (a duet: often one plays while the other rests): followed together, as one
// score, so whoever is playing keeps the time for both, and both lines get the same bar times.
async function syncBoth() {
  const ls = scoreLines();
  const [a, b] = ls;
  if (!b || a.layout.bars.length !== b.layout.bars.length) { for (const x of ls) await autoSync(x); return; }
  if (!ST.pcm) { D.toast('This recording has no sound to follow. Use Tap along.'); return; }
  const A = a.layout, B = b.layout;
  const mapX = (x, k) => { const p = A.bars[k], q = B.bars[k]; return p.x0 + ((x - q.x0) / Math.max(1, q.x1 - q.x0)) * (p.x1 - p.x0); };
  const near = (k) => (A.bars[k].x1 - A.bars[k].x0) * 0.02;
  const merge = (xs, add) => {
    xs.sort((p, q) => p.bar - q.bar || p.x - q.x);
    const out = [];
    for (const e of xs) { const l = out[out.length - 1]; if (l && l.bar === e.bar && Math.abs(l.x - e.x) < near(e.bar)) { add(l, e); l.src.push(...e.src); } else out.push(e); }
    return out;
  };
  // the notes of both (when both are read the same way: the same clef and key)
  const sameRead = (A.clef || null) === (B.clef || null) && (A.key || 0) === (B.key || 0);
  const notes = merge([
    ...A.notes.map((nt) => ({ ...nt, ps: [...nt.ps], src: [{ line: 0, x: nt.x }] })),
    ...(sameRead ? B.notes.map((nt) => ({ ...nt, x: mapX(nt.x, nt.bar), ps: [...nt.ps], src: [{ line: 1, x: nt.x }] })) : []),
  ], (l, e) => { for (const q of e.ps) if (!l.ps.some((r) => r.p === q.p)) l.ps.push(q); });
  const events = merge([
    ...(A.events || []).map((e) => ({ ...e, pcs: [...e.pcs], ...(e.ms ? { ms: [...e.ms] } : {}), src: [{ line: 0, x: e.x }] })),
    ...(B.events || []).map((e) => ({ ...e, x: mapX(e.x, e.bar), pcs: [...e.pcs], ...(e.ms ? { ms: [...e.ms] } : {}), src: [{ line: 1, x: e.x }] })),
  ], (l, e) => { for (const pc of e.pcs) if (!l.pcs.includes(pc)) l.pcs.push(pc); if (l.ms && e.ms) { for (const m of e.ms) if (!l.ms.includes(m)) l.ms.push(m); } else delete l.ms; });
  // (two lines: neither one's rests are silence)
  const j = { id: a.id, layout: { ...A, notes, events, rests: [], staffsN: 2 }, times: null, knots: null };
  await autoSync(j);
  if (!j.times || !j._evs) return;
  try { window.__jointRaw = j.times.slice(); } catch {}
  // (a bar start pushed against the start of the recording was not heard there: it starts before)
  const A0 = ST.P.trim.a, known = j.times.map((t, k) => !(t <= A0 + 0.02 && k < j.times.length - 1 && j.times[k + 1] - t < 1.2 * ((j.times[j.times.length - 1] - j.times[0]) / (j.times.length - 1))));
  const T = steadyTimes(j.times, known);
  // the end of the last bar is not heard (the next one is not on the page): at the pace of the bars
  // before it, unless the playing clearly stopped sooner
  { const m = T.length - 1, d = []; for (let k = Math.max(1, m - 4); k < m; k++) d.push(T[k] - T[k - 1]); d.sort((p, q) => p - q);
    const pace = d[d.length >> 1]; if (pace > 0) T[m] = Math.min(ST.P.trim.b + pace, Math.max(T[m], T[m - 1] + pace)); }
  // each line moves note by note with its own notes, on the shared bar times
  ls.forEach((x, li) => {
    const byBar = Array.from({ length: x.layout.bars.length }, () => []);
    for (const e of j._evs) for (const s of e.src || []) if (s.line === li) byBar[e.bar].push({ x: s.x, t: e.t, rep: e.rep });
    x.times = T.slice(); x.knots = knotsOf(byBar, T, x.layout.bars);
    x.synced = 'auto'; x.syncInfo = { ...j.syncInfo, both: true };
  });
  saveSoon(); renderSide(); renderTimeline(); frame();
}
// Tap along: a tap on each bar's first beat. A tap lands a little off the beat it means (the finger,
// and the sound reaching the ear a moment after the picture's clock), so each tap is then drawn to
// the note that starts nearest to it in the recording, when one starts clearly there.
function startTap(o, from = 0) {
  pause(); stopGlide();
  // (from a bar: the bars before it are kept, or, when they are only rests and nothing was set yet,
  // put before it at the pace of the taps; the recording starts a little before that bar)
  from = from > 0 && from < o.layout.bars.length ? from : 0;
  const unset = !o.times || o.synced === 'even';
  ST.tapping = { o, k: from, from, times: from && !unset ? o.times.slice(0, from) : Array(from).fill(null), orig: o.times ? o.times.slice() : null, back: from > 0 && unset };
  // (from the first bar: from the very start of the recording, wherever Stand thought the playing
  // begins — it may begin sooner. From a later bar: a little before it)
  const t0 = from === 0 ? ST.P.trim.a : Math.max(ST.P.trim.a, (o.times && !unset ? o.times[from] : ST.P.trim.a) - 2);
  ST.at = null; ST.pend = null; clearTimeout(ST.exactT); ST.media.currentTime = t0;
  $('#studio').classList.add('tapping');
  // (over the clock and the play button only: the timeline stays in sight, the bars falling into place)
  { const pad = $('#stTapPad'), st = $('#studio').getBoundingClientRect(), tt = $('#stTransport').getBoundingClientRect(); pad.style.top = Math.max(0, tt.top - st.top) + 'px'; pad.style.height = tt.height + 'px'; pad.hidden = false; }
  tapLabel();
  // (the notes' starts, found while you tap)
  if (ST.pcm && !(ST.onsets && ST.onsets.a === ST.P.trim.a && ST.onsets.b === ST.P.trim.b)) {
    const a = ST.P.trim.a, b = ST.P.trim.b;
    ST.onsets = { a, b, list: null, job: onsetsOf(ST.pcm, ST.sr, a, b).then((l) => { if (ST.onsets && ST.onsets.a === a && ST.onsets.b === b) ST.onsets.list = l; return l; }).catch(() => null) };
  }
  play();
}
// the big button says which bar the next tap is for
function tapLabel() {
  const T = ST.tapping; if (!T) return;
  const n = T.o.layout.bars.length;
  $('#stTapBar').textContent = T.k < n ? `Bar ${T.k + 1}` : 'End';
  $('#stTapInfo').textContent = T.k < n ? (T.k === T.from ? 'Tap on its first beat' : `of ${n}`) : 'Tap where the last bar ends';
}
// while tapping: the bars tapped so far, and the ones to come at their pace, so the music on the
// picture already moves with you and you see which bar comes next
function tapPreview() {
  const T = ST.tapping; if (!T) return;
  const n = T.o.layout.bars.length, tp = T.times.slice(T.from);
  if (!tp.length) return;
  const iv = []; for (let i = 1; i < tp.length; i++) iv.push(tp[i] - tp[i - 1]);
  const pace = iv.length ? iv.slice(-4).reduce((a, b) => a + b, 0) / Math.min(4, iv.length) : (T.orig && T.orig[T.from + 1] - T.orig[T.from] > 0.2 ? T.orig[T.from + 1] - T.orig[T.from] : 2);
  const out = [];
  for (let k = 0; k <= n; k++) {
    if (k < T.from) out.push(T.times[k] != null ? T.times[k] : tp[0] - (T.from - k) * pace);
    else if (k - T.from < tp.length) out.push(tp[k - T.from]);
    else out.push(out[k - 1] + pace);
  }
  T.o.times = out;
}
// the clock of what is heard: the media's own time, made smooth between its updates
function heardTime() {
  const m = ST.media, now = performance.now(), ct = m.currentTime;
  const c = ST.clk;
  if (!c || c.ct !== ct || m.paused) ST.clk = { ct, p: now };
  const at = ST.clk.ct + (m.paused ? 0 : Math.min(0.3, (now - ST.clk.p) / 1000) * (m.playbackRate || 1));
  return at;
}
function tap(e) {
  const T = ST.tapping; if (!T) return;
  // (the moment the finger landed, not when the page got round to it: a busy iPad may be a little late)
  const lag = e && e.timeStamp > 0 ? Math.max(0, Math.min(0.15, (performance.now() - e.timeStamp) / 1000)) : 0;
  const t = heardTime() - lag * (ST.media.playbackRate || 1);
  T.times.push(t); T.k++;
  const n = T.o.layout.bars.length;
  const pad = $('#stTap'); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
  tapLabel(); tapPreview(); TL.curB = -2;
  // (the bars already tapped: their notes as they were heard, so the line follows the playing)
  if (ST.onsets && ST.onsets.list && T.k - 1 > T.from) {
    try { const kn = notesHeard(T.o, T.o.times, ST.onsets.list); T.o.knots = T.o.knots || Array.from({ length: n }, () => []); for (let k = T.from; k < T.k - 1 && k < n; k++) T.o.knots[k] = kn[k]; } catch {}
  }
  // (the bars on the timeline as they are tapped)
  try { renderTimeline(); } catch {}
  if (T.k > n) finishTap();
}
// The notes of each bar matched with the note starts heard between its two taps, in order: each note
// to the start nearest where it stands in the bar (as far along the bar as it is along the page), so
// the line reaches every note as it sounds.
export function notesHeard(o, times, onsets, sr = ST.sr || 48000) {
  const L = o.layout, bars = L.bars, n = bars.length;
  const late = 3072 / sr - 0.012;
  const on = onsets.map((x) => x.t + late).sort((a, b) => a - b);
  const byBar = Array.from({ length: n }, () => []);
  for (let k = 0; k < n; k++) {
    const T0 = times[k], T1 = times[k + 1], b = bars[k]; if (!(T1 > T0)) continue;
    const span = T1 - T0, xs = [...new Set(L.notes.filter((q) => q.bar === k).map((q) => q.x))].sort((p, q) => p - q);
    let j = 0;
    for (const x of xs) {
      const fx = (x - b.x0) / Math.max(1, b.x1 - b.x0); if (fx < 0.06) continue;   // (the first note is the tap itself)
      const e = T0 + fx * span, win = Math.max(0.06, span * 0.18);
      while (j < on.length && on[j] < e - win) j++;
      let best = -1, bd = win;
      for (let q = j; q < on.length && on[q] <= e + win; q++) { if (on[q] <= T0 + 0.04 || on[q] >= T1 - 0.04) continue; const d = Math.abs(on[q] - e); if (d < bd) { bd = d; best = q; } }
      if (best >= 0) { byBar[k].push({ x, t: on[best] }); j = best + 1; }
    }
  }
  return knotsOf(byBar, times, bars);
}
// each tap to the clearest note start near it (from a little before to a little after the tap)
export function snapTaps(times, onsets, sr = 48000, win = [-0.2, 0.12], silent = null) {
  if (!onsets || onsets.length < 2) return times.slice();
  // (a note start is found a little early, by most of the listening window: put back where it is heard)
  const late = 3072 / sr - 0.012;
  onsets = onsets.map((x) => ({ t: x.t + late, fl: x.fl }));
  const fls = onsets.map((x) => x.fl).sort((x, y) => x - y), med = fls[fls.length >> 1] || 1;
  const out = times.map((t, i) => {
    // (a bar that begins with a rest: nothing is heard on its first beat, and the note nearest the
    // tap is one before or after it — the tap is kept as it was)
    if (silent && silent[i]) return t - 0.03;
    let best = null, bs = 0;
    for (const on of onsets) {
      const d = on.t - t; if (d < win[0] || d > win[1]) continue;
      const sc = (on.fl / med) * Math.exp(-Math.pow((d + 0.03) / 0.09, 2));
      if (sc > bs) { bs = sc; best = on.t; }
    }
    return best !== null && bs > 0.45 ? best : t - 0.03;
  });
  for (let i = 1; i < out.length; i++) if (out[i] <= out[i - 1] + 0.05) out[i] = Math.max(times[i], out[i - 1] + 0.05);
  return out;
}
async function finishTap() {
  const T = ST.tapping; if (!T) return; ST.tapping = null;
  $('#stTapPad').hidden = true; $('#studio').classList.remove('tapping');
  pause();
  const n = T.o.layout.bars.length, from = T.from || 0;
  const tapped = T.times.length - from;
  // (too few taps to go by: everything as it was)
  if (tapped < (from && !T.back ? 1 : 2)) { if (T.orig) T.o.times = T.orig; renderSide(); renderTimeline(); frame(); return; }
  let raw = T.times.slice(from, n + 1);
  if (ST.onsets && (ST.onsets.list || ST.onsets.job)) {
    if (!ST.onsets.list) busy('Lining up your taps…', 'Listening for the notes.', 0.5);
    const list = ST.onsets.list || await ST.onsets.job; busy(null);
    // (only the new taps: the bars kept stay exactly where they were)
    const bars = T.o.layout.bars;
    raw = snapTaps(raw, list, ST.sr, undefined, raw.map((_, i) => !!(bars[from + i] && bars[from + i].restFirst)));
    T.heard = list;
  }
  for (let i = 1; i < raw.length; i++) if (raw[i] <= raw[i - 1] + 0.05) raw[i] = raw[i - 1] + 0.05;
  // (a tap clearly off the pace of the ones around it, a slip of the finger, is put back on it; a
  // real slowing down stays)
  if (raw.length >= 6) raw = steadyTimes(raw);
  const pace = (raw[raw.length - 1] - raw[0]) / Math.max(1, raw.length - 1);
  // the bars before: kept, or (only rests, nothing set before) counted back at the pace of the taps
  const head = T.back ? Array.from({ length: from }, (_, k) => raw[0] - (from - k) * pace) : (T.orig || []).slice(0, from);
  const times = [...head, ...raw];
  // (stopped before the end: the bars after keep their times when they still come after the last
  // tap; else they go on at the pace of the taps)
  const old = T.orig || [], lastTap = times[times.length - 1];
  if (from && !T.back && old.length === n + 1 && times.length < n + 1 && old[times.length] > lastTap + 0.12) times.push(...old.slice(times.length));
  while (times.length < n + 1) times.push(Math.min(ST.P.trim.b, times[times.length - 1] + pace));
  for (let i = Math.max(1, from); i < times.length; i++) if (times[i] <= times[i - 1] + 0.05) times[i] = times[i - 1] + 0.05;
  T.o.times = times; T.o.synced = 'tap';
  const kept = (k) => k < from && !T.back;
  // (inside each bar tapped, the line moves with the notes as they are heard — through a rest and
  // on to the next note — and not evenly at the pace of the taps)
  const heardKn = T.heard ? notesHeard(T.o, times, T.heard) : null;
  const knots0 = T.o.knots || Array.from({ length: n }, () => []);
  T.o.knots = knots0.map((kn, k) => (kept(k) || (from && k >= T.times.length && old[k] === times[k]) ? kn : (heardKn && heardKn[k]) || []));
  // (only this line: the other one keeps its own bars — each line is tapped on its own, so either can be put right)
  saveSoon(); D.toast(from ? `Bars from ${from + 1} set from your taps.` : 'Bars set from your taps.', 2200);
  renderSide(); renderTimeline(); frame();
}

// =====================================================================
// Drawing a frame
// =====================================================================
function outSize() {
  const f = FORMATS[ST.P.format] || FORMATS['9:16'];
  if (ST.P.format === 'orig') {
    const vw = ST.media.videoWidth || 1280, vh = ST.media.videoHeight || 720;
    const k = Math.min(1, 1920 / Math.max(vw, vh)); return [Math.round(vw * k / 2) * 2, Math.round(vh * k / 2) * 2];
  }
  return [f[0], f[1]];
}
function sizeCanvas() {
  const [W, H] = outSize();
  const stage = $('#stStage').getBoundingClientRect();
  const k = Math.min((stage.width - 36) / W, (stage.height - 36) / H);
  const c = $('#stCanvas');
  c.style.width = Math.round(W * k) + 'px'; c.style.height = Math.round(H * k) + 'px';
  const dpr = Math.min(2, devicePixelRatio || 1);
  const q = Math.min(1, (W * k * dpr) / W);
  c.width = Math.round(W * q); c.height = Math.round(H * q);
  ST.view = { W, H, q, k };
}
let blurC = null;
// The video, covering the frame, very soft and a little darker: behind a video shown whole.
function softBack(m, W, H) {
  const vw = m.videoWidth, vh = m.videoHeight;
  if (!blurC) blurC = { a: document.createElement('canvas'), b: document.createElement('canvas'), out: document.createElement('canvas') };
  // the frame's shape at 40 px across, the picture covering it
  const sw = W >= H ? 40 : Math.round(40 * W / H), sh = W >= H ? Math.round(40 * H / W) : 40;
  const A = blurC.a; A.width = sw; A.height = sh;
  const ga = A.getContext('2d'); ga.imageSmoothingEnabled = true; ga.imageSmoothingQuality = 'high';
  const cov = Math.max(sw / vw, sh / vh); ga.drawImage(m, (sw - vw * cov) / 2, (sh - vh * cov) / 2, vw * cov, vh * cov);
  // grown back in steps of two, to about a quarter of the frame
  let src = A, w = sw, h = sh; const tw = Math.max(sw, Math.round(W / 4)), th = Math.max(sh, Math.round(H / 4));
  let flip = false;
  while (w < tw) {
    const nw = Math.min(tw, w * 2), nh = Math.min(th, h * 2);
    const D = flip ? blurC.a : blurC.b; if (D === src) break;
    D.width = nw; D.height = nh; const gd = D.getContext('2d'); gd.imageSmoothingEnabled = true; gd.imageSmoothingQuality = 'high';
    gd.drawImage(src, 0, 0, w, h, 0, 0, nw, nh);
    src = D; w = nw; h = nh; flip = !flip;
  }
  const O = blurC.out; O.width = w; O.height = h;
  const go = O.getContext('2d'); go.imageSmoothingEnabled = true; go.imageSmoothingQuality = 'high';
  go.drawImage(src, 0, 0, w, h);
  go.fillStyle = 'rgba(0,0,0,0.28)'; go.fillRect(0, 0, w, h);
  return O;
}
// Draw the picture at time t into ctx sized W x H (any scale).
function drawFrame(g, W, H, t, forExport) {
  const P = ST.P, m = ST.media;
  g.save();
  // (the video made bigger or smaller with the best smoothing there is)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // (only what is drawn over the video, on a clear picture: for putting it over the original video
  // elsewhere, at the original's own quality)
  const onlyOver = !!globalThis.__studioOverlaysOnly;
  if (onlyOver) g.clearRect(0, 0, W, H); else { g.fillStyle = P.bg || '#14171f'; g.fillRect(0, 0, W, H); }
  const isVideo = ST.take.kind === 'video' && m.videoWidth;
  if (onlyOver) { /* nothing under the overlays */ }
  else if (isVideo) {
    const vw = m.videoWidth, vh = m.videoHeight;
    const cover = Math.max(W / vw, H / vh), contain = Math.min(W / vw, H / vh);
    if (P.fit === 'fit') {
      // a soft blurred copy fills the space around a fitted video
      // (a real blur, smooth at any size: the picture made very small, then grown back in gentle
      // steps, each step smoothing the last; one big step from a tiny picture showed squares)
      g.save(); g.drawImage(softBack(m, W, H), 0, 0, W, H); g.restore();
      const dw = vw * contain, dh = vh * contain;
      drawVideo(g, m, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      const dw = vw * cover, dh = vh * cover;
      const x = (W - dw) * (P.pan ? P.pan.x : 0.5), y = (H - dh) * (P.pan ? P.pan.y : 0.5);
      drawVideo(g, m, x, y, dw, dh);
    }
  } else {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1b2a4a'); gr.addColorStop(1, '#3a2433');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `600 ${Math.round(W * 0.045)}px ui-serif, Georgia, serif`; g.textAlign = 'center';
    g.fillText(ST.take.name || '', W / 2, H * 0.2);
  }
  for (const o of P.overlays) {
    if (o.kind === 'image') drawImage(g, W, H, o, t);
    else drawScore(g, W, H, o, t, forExport);
  }
  g.restore();
}
function drawVideo(g, m, x, y, w, h) {
  // the chosen look, worked out on the graphics chip for each frame
  let src = m;
  if (ST.P.look && !isNeutral(ST.P.look)) {
    // (worked out at the size it is seen: on the preview that is the screen's own pixels, not the film's;
    // for the film itself the drawing is at full size, so this is as before)
    let seen = 1; try { const T = g.getTransform(); seen = Math.min(1, Math.hypot(T.a, T.b) || 1); } catch {}
    const k = Math.min(1, 2048 / Math.max(w, h), seen);
    const gw = Math.min(m.videoWidth || w, w * k), gh = Math.min(m.videoHeight || h, h * k);
    // (the same picture of the video in the same look, at the same size: the last one made is used again;
    // moving the line along the timeline then costs nothing for the video until its picture changes)
    const key = m.currentTime + '|' + Math.round(gw) + 'x' + Math.round(gh) + '|' + JSON.stringify(ST.P.look);
    const preview = g.canvas && g.canvas.id === 'stCanvas';
    if (!preview || !m.paused || m.seeking || key !== ST.gradeKey || !ST.graded) { ST.graded = grader.render(m, gw, gh, ST.P.look); ST.gradeKey = ST.graded && !m.seeking ? key : null; }
    const graded = ST.graded;
    if (graded) src = graded;
  }
  if (ST.take.mirror) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(src, 0, 0, w, h); g.restore(); }
  else g.drawImage(src, x, y, w, h);
}
// a still of the current frame in a look, for the look buttons
function lookThumb(c, look) {
  const m = ST.media; if (!m || !m.videoWidth) return;
  const g = c.getContext('2d'); const vw = m.videoWidth, vh = m.videoHeight, s = Math.max(c.width / vw, c.height / vh);
  const graded = isNeutral(look) ? m : grader.render(m, vw * s, vh * s, look);
  g.drawImage(graded || m, (c.width - vw * s) / 2, (c.height - vh * s) / 2, vw * s, vh * s);
  // (the look's picture is made in the same place as the preview's: the preview's is made again)
  if (graded && graded !== m) ST.gradeKey = null;
}
function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function barAt(o, t) {
  const T = o.times; const n = o.layout.bars.length;
  if (!T || t < T[0]) return { b: -1, f: 0 };
  for (let k = 0; k < n; k++) if (t < T[k + 1]) return { b: k, f: (t - T[k]) / Math.max(0.01, T[k + 1] - T[k]) };
  return { b: n, f: 0 };
}
// where the music is at time t, in the strip: note by note when the playing was followed
function posAt(o, t) {
  const L = o.layout, bars = L.bars, n = bars.length;
  const { b, f } = barAt(o, t);
  if (b < 0) return bars[0].x0;
  if (b >= n) return bars[n - 1].x1;
  const kn = o.knots && o.knots[b];
  let fx = f;
  if (kn && kn.length) {
    let pt = 0, px = 0;
    for (const [ft, x] of kn) { if (f < ft) { fx = px + ((f - pt) / Math.max(1e-3, ft - pt)) * (x - px); pt = -1; break; } pt = ft; px = x; }
    if (pt >= 0) fx = px + ((f - pt) / Math.max(1e-3, 1 - pt)) * (1 - px);
  }
  return bars[b].x0 + fx * (bars[b].x1 - bars[b].x0);
}
// the same, smoothed over a quarter of a second, for moving the page without jolts
// Where the page is at time t: a gentle curve through the start of each bar (its speed changes
// smoothly from bar to bar, never in a jolt), so the music glides by.
function glide(ts, xs, t) {
  const n = ts.length; if (n < 2) return xs[0] || 0;
  if (t <= ts[0]) return xs[0]; if (t >= ts[n - 1]) return xs[n - 1];
  let k = 0; while (k < n - 2 && t >= ts[k + 1]) k++;
  const sl = (i) => (xs[i + 1] - xs[i]) / Math.max(1e-3, ts[i + 1] - ts[i]);
  // (the speed at each bar start: between the bars around it, never overshooting: Fritsch–Carlson)
  const m = (i) => { if (i <= 0) return sl(0); if (i >= n - 1) return sl(n - 2); const a = sl(i - 1), b = sl(i); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = ts[k + 1] - ts[k], u = (t - ts[k]) / Math.max(1e-3, h), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * xs[k] + (u3 - 2 * u2 + u) * h * m(k) + (-2 * u3 + 3 * u2) * xs[k + 1] + (u3 - u2) * h * m(k + 1);
}
// (held between two ends, coming to rest at them gently rather than stopping dead)
function softClamp(v, a, b, k) {
  if (b <= a) return a;
  k = Math.min(k, (b - a) / 3);
  const smax = (x, y) => (x + y + Math.sqrt((x - y) * (x - y) + k * k)) / 2, smin = (x, y) => (x + y - Math.sqrt((x - y) * (x - y) + k * k)) / 2;
  return clamp(smin(smax(v, a + k / 2), b - k / 2), a, b);
}
function viewAt(o, t) {
  const T = o.times, bars = o.layout.bars; if (!T) return posAt(o, t);
  const ts = [], xs = [];
  for (let k = 0; k < bars.length; k++) { ts.push(T[k]); xs.push(bars[k].x0); }
  ts.push(T[bars.length]); xs.push(bars[bars.length - 1].x1);
  return glide(ts, xs, t);
}
// Two lines not on one grid, both sliding: the scale that gives the music of both the same height on
// the picture — the smaller of the two each would have alone (so neither grows past its place)
function eqScale(o, W) {
  const ls = scoreLines(); if (ls.length !== 2 || !ls.includes(o) || (globalThis.__eqLines ?? 1) === 0) return null;
  if (ls.some((x) => x.mode !== 'scroll' || !x.layout || !x.layout.bars.length) || jointOf(o)) return null;
  // (only while the two lines are set alike: one line set on its own — more bars, smaller — is never
  // changed by the other)
  if (!sameSet(ls[0], ls[1])) return null;
  const hOf = (L) => { const hs = (L.segs || []).map((q) => q.h).sort((p, q) => p - q); return hs[hs.length >> 1] || L.height; };
  // (the height of a staff on the picture, for each line as it would be drawn alone)
  const one = (x) => { const L = x.layout, [a, z] = shownBars(x), n = z - a + 1, w = Math.max(1, Math.min(L.width, L.bars[z].x1) - Math.max(0, L.bars[a].x0)), vw = Math.min(w, (w / n) * Math.max(1, x.perView)); return ((x.band ? W * zoomOf(x) : W * x.size) / vw) * hOf(L); };
  const target = Math.min(one(ls[0]), one(ls[1]));
  return target / hOf(o.layout);
}
function drawScore(g, W, H, o, t) {
  const st = ST.strips.get(o.id); if (!st) return;
  const L = o.layout, bars = L.bars, n = bars.length;
  const { b, f } = barAt(o, t);
  const cb = clamp(b, 0, n - 1);
  // which part of the line is on show
  let vx0, vx1, cursor = null;
  // (only the bars chosen are ever shown: the music before the first and after the last — bars not
  // chosen, or taken away in Edit the bars — stays off the picture, on the screen and in the video)
  const [ba, bz] = shownBars(o), cbS = clamp(cb, ba, Math.max(ba, bz)), inShow = b >= ba && b <= bz && b < n;
  const Lx0 = n ? Math.max(0, bars[ba].x0) : 0, Lx1 = n ? Math.min(L.width, bars[bz].x1) : L.width, Lw = Math.max(1, Lx1 - Lx0);
  const avg = Lw / Math.max(1, bz - ba + 1);
  if (o.mode === 'lines') {
    // one line of the page at a time; the next one fades in as you reach the end of a line
    const segs = L.segs;
    const segOf = (k) => bars[clamp(k, ba, bz)].seg;
    let si = segOf(cbS);
    const lastOfSeg = (q) => { let k = n - 1; while (k > 0 && bars[k].seg !== q) k--; return k; };
    if (inShow && b === lastOfSeg(si) && b < bz && f > 0.72 && si < segs.length - 1) si++;
    const fullW = Math.max(...segs.map((q) => q.w));
    // (only the bars kept: a line's bars taken out at the start or the end stay off)
    const view = (q) => { const v0 = Math.max(segs[q].sx, Lx0); return [v0, Math.max(v0 + 1, Math.min(segs[q].sx + segs[q].w, Lx1))]; };
    // how far into the change from the previous line
    const firstBar = Math.max(ba, bars.findIndex((q) => q.seg === si));
    const lastPrev = firstBar > ba ? firstBar - 1 : -1;
    let fade = 1;
    if (lastPrev >= 0 && o.times) {
      const tSwitch = o.times[lastPrev] + 0.72 * (o.times[lastPrev + 1] - o.times[lastPrev]);
      fade = clamp((t - tSwitch) / 0.28, 0, 1);
    }
    // (the paper stays; the old line's music goes, then the new one's comes: two lines faded over
    // each other at once showed a ghost of one in the other)
    if (fade < 1 && si > segOf(ba)) {
      if (fade < 0.5) { const [p0, p1] = view(si - 1); paint(p0, p1, 1, null, fullW, 1 - fade * 2); }
      else { const [v0, v1] = view(si); paint(v0, v1, 1, null, fullW, fade * 2 - 1); }
      return;
    }
    const [v0, v1] = view(si);
    paint(v0, v1, 1, null, fullW);
    return;
  }
  const J = o.mode === 'scroll' ? jointOf(o) : null;
  if (J) {
    // two parts as one system: the same bar over the same bar, the page moving for both together
    // (the bars kept by either line: from the first kept by one to the last kept by the other)
    const ls2 = scoreLines(), sa = Math.min(...ls2.map((x) => shownBars(x)[0])), sz = Math.max(...ls2.map((x) => shownBars(x)[1]));
    const J0 = J.cx[sa] ?? 0, J1 = sz >= 0 ? (J.cx[sz] ?? 0) + (J.cw[sz] ?? 0) : J.width, JW = Math.max(1, J1 - J0);
    const per = Math.max(1, o.perView), vw = Math.min(JW, (JW / Math.max(1, sz - sa + 1)) * per) / zoomOf(o);
    const smooth = J.viewAt(t);
    vx0 = softClamp(smooth - vw * (o.band ? 0.22 : 0.32), J0, Math.max(J0, J1 - vw), vw * 0.12); vx1 = vx0 + vw;
    // (the red line where the page is: it stays still while the music slides, and only moves at the
    // start and the end, where the page stops)
    if (inShow) cursor = smooth;
    else if (b > bz && bz === n - 1) cursor = J1 - 1;   // (at the end it stays on the last barline)
    paint(vx0, vx1, 1, cursor, null, 1, J);
    return;
  }
  if (o.mode === 'static') { vx0 = Lx0; vx1 = Lx1; }
  else if (o.mode === 'bars') {
    const per = Math.max(1, o.perView | 0); const g0 = ba + Math.floor((cbS - ba) / per) * per;
    vx0 = bars[g0].x0; vx1 = bars[Math.min(bz, g0 + per - 1)].x1;
  } else {
    const per = Math.max(1, o.perView);
    // (two lines: the music the same size in both — the line whose picture was taken larger shows
    // a little more of its bars, the other a little fewer — never one line big and one small)
    const eq = eqScale(o, W);
    const vw = eq ? Math.max(avg * 0.5, (o.band ? W * zoomOf(o) : W * o.size) / eq) / (o.band ? zoomOf(o) : 1) : Math.min(Lw, avg * per) / zoomOf(o);
    const pos = posAt(o, t), smooth = viewAt(o, t);
    // the score slides under a still line, like a film; at the very start and end the music stays
    // put and the line moves instead, so there is never paper without music (or an empty band)
    vx0 = softClamp(smooth - vw * (o.band ? 0.22 : 0.32), Lx0, Math.max(Lx0, Lx1 - vw), vw * 0.12);
    vx1 = vx0 + vw;
    if (inShow) cursor = o.times ? smooth : pos;
  }
  paint(vx0, vx1, 1, cursor, null);
  function paint(vx0, vx1, alpha, cursor, fullW, inkA = 1, joint = null) {
  if (cursor !== null) cursor = clamp(cursor, vx0 + (vx1 - vx0) * 0.004, vx1 - (vx1 - vx0) * 0.004);   // (never off the music at the very start or end)
  o._motion = { vx0, cursor };   // (where the page and the line are: for the tests)
  // (the music made bigger smoothly, never in squares)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  const vw = vx1 - vx0, vh = L.height, SK = st.k || 1;
  const band = !!o.band && o.mode === 'scroll';
  const boxW0 = band ? W : W * o.size, scale = boxW0 / (fullW || vw), boxW = vw * scale, boxH = vh * scale * (joint ? joint.r(o) : 1);
  const pad = band ? Math.round(boxH * 0.06) : o.look === 'lines' ? 0 : Math.round(boxW * 0.025);
  const cx = band ? W / 2 : clamp(o.pos.x * W, boxW / 2 + pad, W - boxW / 2 - pad), cy = clamp(o.pos.y * H, boxH / 2 + pad, H - boxH / 2 - pad);
  const x = cx - boxW / 2, y = cy - boxH / 2;
  // only the part of the strip that exists (an endless line starts and ends in blank paper)
  const sx0 = Math.max(Lx0, vx0), sx1 = Math.min(Lx1, vx1);
  // (the line is kept large, and is drawn much smaller on the video and the screen: it is taken from a
  // copy halved as often as needed, each halving averaging its pixels, so the music comes out smooth and
  // sharp — drawn down several times in one step, WebKit took a pixel here and there, and the edges
  // came out in stairs, thin lines broken)
  const dev = (() => { try { const m = g.getTransform(); return Math.hypot(m.a, m.b) || 1; } catch { return 1; } })();
  const level = (img) => { const lv = stripLevel(st, img, (boxH / (vh * SK)) * dev); return [lv, lv.width / img.width]; };
  const blit = joint ? (img0) => {
    // bar by bar, each into its place on the shared grid (cut at the edges of the view)
    const [img, r] = level(img0), K2 = SK * r;
    const ja = g.globalAlpha; g.globalAlpha = ja * inkA;
    bars.forEach((bb, k) => {
      if (k < ba || k > bz) return;   // (a bar this line does not keep)
      const c0 = joint.cx[k], c1 = c0 + joint.cw[k], d0 = Math.max(c0, vx0), d1 = Math.min(c1, vx1);
      if (d1 <= d0) return;
      const s0 = bb.x0 + ((d0 - c0) / (c1 - c0)) * (bb.x1 - bb.x0), s1 = bb.x0 + ((d1 - c0) / (c1 - c0)) * (bb.x1 - bb.x0);
      if (s1 - s0 > 0.5) g.drawImage(img, s0 * K2, 0, (s1 - s0) * K2, Math.min(img.height, vh * K2), x + (d0 - vx0) * scale, y, (d1 - d0) * scale, boxH);
    });
    g.globalAlpha = ja;
  } : (img0) => { if (sx1 > sx0 && inkA > 0.001) { const [img, r] = level(img0), K2 = SK * r; const a0 = g.globalAlpha; g.globalAlpha = a0 * inkA; g.drawImage(img, sx0 * K2, 0, Math.min(img.width - sx0 * K2, (sx1 - sx0) * K2), Math.min(img.height, vh * K2), x + (sx0 - vx0) * scale, y, (sx1 - sx0) * scale, boxH); g.globalAlpha = a0; } };
  o._box = { x: x - pad, y: y - pad, w: boxW + pad * 2, h: boxH + pad * 2, W, H };
  g.save(); g.globalAlpha = (o.opacity ?? 1) * alpha;
  if (o.look !== 'lines') {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = boxW * 0.03; g.shadowOffsetY = boxW * 0.006;
    g.fillStyle = o.look === 'warm' ? '#FBF6EA' : '#ffffff';
    const rad = band ? 0 : Math.round(boxW * 0.02);
    rr(g, x - (band ? 0 : pad), y - pad, boxW + (band ? 0 : pad * 2), boxH + pad * 2, rad); g.fill(); g.restore();
    g.save(); rr(g, x - (band ? 0 : pad), y - pad, boxW + (band ? 0 : pad * 2), boxH + pad * 2, rad); g.clip();
    if (o.highlight && inShow && o.mode !== 'scroll' && bars[b].x0 >= vx0 - 1 && bars[b].x1 <= vx1 + 1) {
      g.fillStyle = 'rgba(255, 210, 90, 0.32)';
      const hx0 = x + (bars[b].x0 - vx0) * scale, hx1 = x + (bars[b].x1 - vx0) * scale;
      g.fillRect(hx0, y - pad, hx1 - hx0, boxH + pad * 2);
    }
    if (o.look === 'warm') g.globalCompositeOperation = 'multiply';
    blit(st.canvas);
    g.restore();
  } else {
    const ink = o.ink || '#ffffff';
    const mk = tintedMask(st, ink);
    // a soft shadow keeps white lines readable on bright video
    // (the soft shade behind the lines: how strong, from none to full; switched off, none)
    const sa = o.shade === false ? 0 : clamp(o.shadeAmt ?? 1, 0, 1), shade = sa > 0.001;
    g.save(); g.shadowColor = ink === '#ffffff' ? `rgba(0,0,0,${0.55 * sa})` : `rgba(255,255,255,${0.6 * sa})`; g.shadowBlur = shade ? Math.max(2, boxW * 0.006) : 0;
    if (band && shade) {
      // a soft band behind the music, fading out above and below (no hard dark strip)
      g.save(); g.shadowBlur = 0;
      const col = ink === '#ffffff' ? '0,0,0' : '255,255,255', a = (ink === '#ffffff' ? 0.45 : 0.55) * sa, f = boxH * 0.22;
      const gr = g.createLinearGradient(0, y - pad - f, 0, y + boxH + pad + f);
      const H2 = boxH + pad * 2 + f * 2, e = f / H2;
      gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(e, `rgba(${col},${a})`); gr.addColorStop(1 - e, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(0, y - pad - f, W, H2); g.restore();
    }
    blit(mk); g.restore();
    if (o.highlight && inShow && o.mode !== 'scroll' && bars[b].x0 >= vx0 - 1 && bars[b].x1 <= vx1 + 1) {
      const hx0 = x + (bars[b].x0 - vx0) * scale, hx1 = x + (bars[b].x1 - vx0) * scale;
      g.fillStyle = ink === '#ffffff' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)'; rr(g, hx0, y, hx1 - hx0, boxH, boxW * 0.01); g.fill();
    }
  }
  if (cursor !== null && o.highlight !== false) {
    const cxp = x + (cursor - vx0) * scale;
    g.fillStyle = o.look === 'lines' ? (o.ink === '#000000' ? 'rgba(216,52,58,0.9)' : 'rgba(255,90,95,0.95)') : 'rgba(216,52,58,0.85)';
    const lw = Math.max(2, boxW * 0.003);
    const t0 = o.band ? y - boxH * 0.06 : y + boxH * 0.12, t1 = o.band ? y + boxH * 1.06 : y + boxH * 0.88;
    if (joint) {
      // (two lines as one system: one red line from the top of the first to the bottom of the second)
      const ls = scoreLines();
      if (o === ls[0]) ST._jc = { x: cxp, y0: t0, y1: t1 };
      else { const q = ST._jc; ST._jc = null; const a0 = q ? Math.min(q.y0, t0) : t0, a1 = q ? Math.max(q.y1, t1) : t1; g.fillRect(cxp - lw / 2, a0, lw, a1 - a0); }
    } else g.fillRect(cxp - lw / 2, t0, lw, t1 - t0);
  }
  g.restore();
  }
}

function drawImage(g, W, H, o, t) {
  if (t < o.t0 || t > o.t1) return;
  const bmp = ST.images.get(o.id); if (!bmp) return;
  const w = W * o.size, h = (w * bmp.height) / bmp.width;
  const x = clamp(o.pos.x * W - w / 2, 0, W - w), y = clamp(o.pos.y * H - h / 2, 0, H - h);
  let a = o.opacity ?? 1;
  if (o.fade) a *= clamp(Math.min((t - o.t0) / 0.35, (o.t1 - t) / 0.35), 0, 1);
  g.save(); g.globalAlpha = a;
  if (o.round) { rr(g, x, y, w, h, w * 0.04); g.clip(); }
  g.drawImage(bmp, x, y, w, h);
  g.restore();
  o._box = { x, y, w, h, W, H };
}
function frame() {
  if (!ST.media || $('#studio').hidden) return;
  const c = $('#stCanvas'), g = c.getContext('2d');
  const { W, H, q } = ST.view;
  g.setTransform(q, 0, 0, q, 0, 0);
  drawFrame(g, W, H, nowT());
  // selection frame on the preview
  const o = selected();
  if (o && o._box && !ST.playing) { g.save(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.setLineDash([12, 8]); g.lineWidth = 3 / q; g.strokeRect(o._box.x, o._box.y, o._box.w, o._box.h); g.restore(); }
  updateHead();
}
function loop() { frame(); lsKeep(); if (ST.playing) ST.raf = requestAnimationFrame(loop); }
function play() {
  clearTimeout(ST.exactT); ST.pend = null;
  if (ST.at != null) { if (Math.abs(ST.media.currentTime - ST.at) > 0.001) ST.media.currentTime = ST.at; ST.at = null; }
  if (ST.media.currentTime >= ST.P.trim.b - 0.05 || ST.media.currentTime < ST.P.trim.a) ST.media.currentTime = ST.P.trim.a;
  ST.media.play().catch(() => {}); ST.playing = true; syncPlay(); loop();
  ST.stopAt = setInterval(() => { if (ST.media.currentTime >= ST.P.trim.b) { pause(); if (ST.tapping) finishTap(); } }, 50);
}
function pause() { if (!ST.media) return; ST.media.pause(); ST.playing = false; clearInterval(ST.stopAt); cancelAnimationFrame(ST.raf); syncPlay(); frame(); }
function syncPlay() { const b = $('#stPlay'); b.innerHTML = ST.playing ? '<svg><use href="#i-pause"/></svg>' : '<svg><use href="#i-play"/></svg>'; b.setAttribute('aria-label', ST.playing ? 'Pause' : 'Play'); }
const selected = () => (ST.sel ? ST.P.overlays.find((o) => o.id === ST.sel.id) : null);

// =====================================================================
// Timeline
// =====================================================================
// The timeline's red line stays in the middle, at the moment on show, and the recording moves under
// it (as in iMovie): a finger drags the recording along, and flicked it runs on and slows. z is the
// points one second takes: the whole recording across the lane, or closer (two fingers, the
// magnifier, or a finger held still a moment opens it out around what it holds).
const TL = { W: 600, left: 0, z: 0, mom: 0, curB: -2 };
function laneBox() { const r = $('#stScoreLane').getBoundingClientRect(); if (r.width > 0) { TL.W = r.width; TL.left = r.left; } return r; }
const zFit = () => TL.W / Math.max(0.5, ST.dur);
const zMax = () => 700;   // (a hundredth of a second: 7 points)
const zNow = () => clamp(ST.tzT || ST.tz || zFit(), zFit() * 0.5, zMax());
// the moment in the middle: the one on show, or, while something is moved along, where it was then
const tCenter = () => (ST.viewC != null ? ST.viewC : nowT());
function tx(t) { return TL.W / 2 + (t - tCenter()) * zNow(); }
function tAt(clientX) { return clamp(tCenter() + (clientX - TL.left - TL.W / 2) / zNow(), 0, ST.dur); }
const tview = () => { const z = zNow(), c = tCenter(); return { a: c - TL.W / 2 / z, b: c + TL.W / 2 / z }; };
const scoreOv = () => ST.P.overlays.find((x) => x.kind === 'score');
// the second line, if there are two; and the line being set now (the one chosen, else the first)
const lineTwo = () => scoreLines()[1] || null;
const selLine = () => { const s = selected(); return s && s.kind === 'score' ? s : scoreOv(); };
function renderTimeline() {
  if (!ST.media) return;
  laneBox();
  const z = zNow(); TL.z = z; TL.curB = -2;
  const W = Math.max(1, ST.dur * z);
  for (const id of ['stScoreRoll', 'stScoreRoll2', 'stImgRoll', 'stMediaRoll']) $('#' + id).style.width = W + 'px';
  // (two lines: each its own row of bars, the second under the first — each tapped and set on its own)
  const o = scoreOv(), o2 = lineTwo();
  $('#stScoreTrack2').hidden = !o2;
  $('#stScoreTrack').querySelector('.st-tlabel').classList.toggle('st-tnum', !!o2);
  $('#stScoreTrack').querySelector('.st-tlabel').innerHTML = o2 ? '1' : '<svg><use href="#i-passage"/></svg>';
  for (const [x, roll, lane] of [[o, $('#stScoreRoll'), $('#stScoreLane')], [o2, $('#stScoreRoll2'), $('#stScoreLane2')]]) {
    roll.textContent = ''; lane.querySelector('.st-lanehint')?.remove();
    if (!lane.isConnected || (x === o2 && !o2)) continue;
    const mine = selLine() === x;
    if (x && x.times) {
      x.layout.bars.forEach((bar, k) => {
        const [sa, sz] = shownBars(x);
        const d = el('div', 'st-bar' + (mine && ST.selBar === k ? ' sel' : '') + confClass(x, k) + (k < sa || k > sz ? ' out' : ''));
        d.dataset.bar = k;
        const edge = el('span', 'edge'); edge.dataset.k = k; d.append(edge); placeBarEl(d, x, k, z);
        roll.append(d);
      });
      // the end of the last bar
      const end = el('div', 'st-bar end'); end.style.left = (x.times[x.times.length - 1] * z) + 'px';
      const e2 = el('span', 'edge'); e2.dataset.k = x.times.length - 1; end.append(e2); roll.append(end);
    } else lane.append(el('div', 'st-lanehint', x ? 'The bars of the score come here' : 'Add the score to see its bars here'));
  }
  const il = $('#stImgRoll'); il.textContent = '';
  for (const im of ST.P.overlays.filter((x) => x.kind === 'image')) {
    const d = el('div', 'st-img' + (ST.sel && ST.sel.id === im.id ? ' sel' : ''));
    d.style.left = (im.t0 * z) + 'px'; d.style.width = Math.max(14, (im.t1 - im.t0) * z) + 'px';
    d.append(el('span', '', 'Image'));
    const l = el('span', 'edge l'), r = el('span', 'edge r'); l.dataset.img = im.id; l.dataset.side = 'a'; r.dataset.img = im.id; r.dataset.side = 'b';
    d.append(l, r); d.dataset.img = im.id; d.dataset.side = 'move';
    il.append(d);
  }
  placeTrim(); placeRolls(true);
  $('#stZoomOut').hidden = !(zNow() > zFit() * 1.04);
  $('#stLoupe').classList.toggle('on', !!ST.tz && ST.tz > zFit() * 1.5);
}
// (how sure the following is of a bar, shown by its colour; a bar put right by hand has a pin)
function confClass(o, k) {
  const fixed = o.anchors && o.anchors.some((a) => a.k === k);
  if (fixed) return ' fixed';
  if (!o.conf || o.synced === 'tap' || o.synced === 'even' || o.conf[k] == null) return '';
  const t = confThr(o);
  return o.conf[k] < t.doubt ? ' doubt' : o.conf[k] < t.sure ? ' check' : '';
}
// (the lines between sure, to check and doubtful: for the chance of being wrong, a bar is to check from
// 8% — of the wrong bars, four in five are among them — and doubtful from 30%)
function confThr(o) { return o && o.confRisk === 'gb' ? { sure: 1 - GB_SURE, doubt: 1 - GB_DOUBT } : o && o.confRisk ? { sure: 0.92, doubt: 0.7 } : { sure: CONF_SURE, doubt: CONF_DOUBT }; }
// the places to check: the bars to check, those next to each other (or one bar apart) together — a
// mistake runs over a few bars, and putting right the first bar of it lines up the rest
function placesToCheck(o) {
  const chk = barsToCheck(o), out = [];
  for (const k of chk) { const last = out[out.length - 1]; if (last && k - last.b <= 2) last.b = k; else out.push({ a: k, b: k }); }
  return out;
}
// the bars still to check (doubtful first), from bar k on
function barsToCheck(o) { if (!o.conf || o.synced === 'tap' || o.synced === 'even') return []; const fixed = new Set((o.anchors || []).map((a) => a.k)); const out = []; for (let k = 0; k < o.conf.length; k++) if (!fixed.has(k) && o.conf[k] < confThr(o).sure) out.push(k); return out; }
function placeBarEl(d, o, k, z = zNow()) {
  const l0 = Math.max(0, o.times[k]) * z, w = Math.max(2, o.times[k + 1] * z - l0 - 1);
  d.style.left = l0 + 'px'; d.style.width = w + 'px';
  const label = w >= 15 ? String(k + 1) : '';
  // (a bar's start is taken with a finger only where the bar is wide enough; narrower, a tap chooses
  // the bar, and the magnifier or the buttons in Timing move its start)
  const edge = d.querySelector('.edge'); if (edge) { const ew = clamp(w * 0.28, 0, 14); edge.style.width = ew + 'px'; edge.style.left = -(ew / 2) + 'px'; edge.style.pointerEvents = w < 40 ? 'none' : ''; }
  if (d.firstChild && d.firstChild.nodeType === 3) d.firstChild.nodeValue = label; else d.insertBefore(document.createTextNode(label), d.firstChild);
}
// the recording moved under the red line: the lanes slide, the strip and the ruler are drawn again
function placeRolls(force, light) {
  const z = zNow();
  if (!force && Math.abs(z - TL.z) > 1e-6) { renderTimeline(); return; }
  const x = TL.W / 2 - tCenter() * z;
  for (const id of ['stScoreRoll', 'stScoreRoll2', 'stImgRoll', 'stMediaRoll']) $('#' + id).style.transform = `translate3d(${x}px,0,0)`;
  // (while a finger moves: the strip and the ruler drawn once a screen picture, with everything else)
  if (light) onceAFrame('wave', () => { drawWave(); drawRuler(); }); else { drawWave(); drawRuler(); }
}
function updateHead(light) {
  if (!ST.media) return;
  const t = nowT();
  placeRolls(false, light);
  $('#stTime').textContent = fmt(t);
  const o = scoreOv();
  let b = -1;
  if (o && o.times) b = barAt(o, t).b;
  { const g = $('#stTapGo'), on = !!(o && o.layout && o.layout.bars.length); if (g.hidden === on) g.hidden = !on; }
  if (b !== TL.curB) {
    TL.curB = b;
    $('#stScoreRoll').querySelectorAll('.st-bar[data-bar]').forEach((d) => d.classList.toggle('cur', +d.dataset.bar === b));
    { const o2 = lineTwo(), b2 = o2 && o2.times ? barAt(o2, t).b : -1; $('#stScoreRoll2').querySelectorAll('.st-bar[data-bar]').forEach((d) => d.classList.toggle('cur', +d.dataset.bar === b2)); }
    const n = o && o.layout ? o.layout.bars.length : 0;
    $('#stBarNow').textContent = o && o.times ? (b >= 0 && b < n ? `Bar ${b + 1} of ${n}` : t < o.times[0] ? 'Before bar 1' : 'After the last bar') : fmt(ST.dur) + ' in all';
  }
}
function placeTrim() {
  const z = TL.z || zNow();
  const L = $('#stTrimL'), R = $('#stTrimR'), box = $('#stTrimBox');
  L.style.left = (ST.P.trim.a * z) + 'px'; R.style.left = (ST.P.trim.b * z) + 'px';
  box.style.left = (ST.P.trim.a * z) + 'px'; box.style.width = Math.max(0, (ST.P.trim.b - ST.P.trim.a) * z) + 'px';
}
function drawRuler() {
  const c = $('#stRulerC'); if (!c) return;
  const r = c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(10, Math.round(r.width * dpr)), h = Math.max(10, Math.round(r.height * dpr));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  const z = zNow(), V = tview();
  // (marks far enough apart to read: about one per 64 points)
  const step = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300].find((q) => q * z >= 64) || 600;
  g.fillStyle = css('--muted') || '#888'; g.strokeStyle = css('--line') || '#ccc';
  g.font = `600 ${10 * dpr}px ${css('--font-num') || 'system-ui'}`; g.textAlign = 'center'; g.textBaseline = 'top';
  const lab = (s) => { if (step >= 1) return fmt(s).replace(/\.\d$/, ''); const m = Math.floor(s / 60), sec = s - m * 60; return m + ':' + sec.toFixed(step < 0.1 ? 2 : 1).padStart(step < 0.1 ? 5 : 4, '0'); };
  for (let s = Math.max(0, Math.ceil(V.a / step) * step); s <= Math.min(ST.dur, V.b) + 1e-6; s += step) {
    const x = (TL.W / 2 + (s - tCenter()) * z) * dpr;
    g.fillText(lab(+s.toFixed(3)), x, 2 * dpr);
    g.fillRect(x - 0.5 * dpr, h - 4 * dpr, 1 * dpr, 4 * dpr);
  }
}
// The strip under the trim handles: small pictures of the video along it (as in Photos), with the
// sound's waveform over their lower part; what is trimmed away is dimmed.
const STRIP = { pics: [], key: '', busy: false };
async function makeStrip() {
  if (ST.take.kind !== 'video' || !ST.url) return;
  const key = ST.take.id; if (STRIP.key === key || STRIP.busy) return;
  STRIP.busy = true; STRIP.key = key; STRIP.pics = [];
  try {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = ST.url;
    await new Promise((res) => { v.onloadeddata = res; v.onerror = res; setTimeout(res, 4000); });
    const ar = (v.videoWidth || 9) / (v.videoHeight || 16);
    const h = 112, w = Math.max(24, Math.round(h * ar));   // (sharp on the iPad's screen)
    const n = clamp(Math.round(ST.dur * 2), 12, 120);   // (two a second, enough to open out a little)
    for (let k = 0; k < n; k++) {
      if (STRIP.key !== key) return;
      const t = ((k + 0.5) / n) * ST.dur;
      await new Promise((res) => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 1200); });
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      try { c.getContext('2d').drawImage(v, 0, 0, w, h); } catch {}
      STRIP.pics.push({ t, c });
      if (k % 6 === 5) drawWave();
    }
    v.removeAttribute('src'); v.load();
  } finally { STRIP.busy = false; drawWave(); }
}
function drawWave() {
  const c = $('#stWave'); const r = c.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
  const cw = Math.max(10, Math.round(r.width * dpr)), ch = Math.max(10, Math.round(r.height * dpr));
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (!ST.media) return;
  const V = tview(), span = V.b - V.a;
  const X = (t) => ((t - V.a) / span) * c.width;
  const x0 = Math.max(0, X(0)), x1 = Math.min(c.width, X(ST.dur));
  const ax = X(ST.P.trim.a), bx = X(ST.P.trim.b);
  const pics = STRIP.key === (ST.take && ST.take.id) ? STRIP.pics : [];
  if (pics.length) {
    // the pictures, side by side from the recording's start, each the one nearest its place in time
    const ph = c.height, pw = Math.max(4, Math.round(ph * (pics[0].c.width / pics[0].c.height)));
    g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, c.height); g.clip();
    const k0 = Math.floor((x0 - X(0)) / pw);
    for (let x = X(0) + k0 * pw; x < x1; x += pw) {
      const t = V.a + ((x + pw / 2) / c.width) * span;
      let best = pics[0]; for (const p of pics) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
      g.drawImage(best.c, x, 0, pw, ph);
    }
    g.restore();
  }
  const peaks = ST.take.peaks;
  if (peaks && peaks.length) {
    let max = 0.0001; for (const p of peaks) max = Math.max(max, p);
    const colW = 3 * dpr;
    const H = pics.length ? c.height * 0.42 : c.height - 10 * dpr, base = pics.length ? c.height - 3 * dpr : c.height / 2;
    for (let x = x0; x < x1; x += colW) {
      const t0 = V.a + (x / c.width) * span, t1 = V.a + ((x + colW) / c.width) * span;
      const a = Math.floor((t0 / ST.dur) * peaks.length), b = Math.max(a + 1, Math.floor((t1 / ST.dur) * peaks.length));
      let m = 0; for (let j = Math.max(0, a); j < Math.min(peaks.length, b); j++) m = Math.max(m, peaks[j]);
      const h = Math.max(1.5 * dpr, Math.pow(m / max, 0.8) * H);
      if (pics.length) { g.fillStyle = '#ffffff'; g.globalAlpha = 0.85; g.fillRect(x, base - h, 2 * dpr, h); }
      else { g.fillStyle = css('--accent-text'); g.globalAlpha = x >= ax && x <= bx ? 0.75 : 0.22; g.fillRect(x, (c.height - h) / 2, 2 * dpr, h); }
    }
  }
  g.globalAlpha = 1;
  // (what is cut away, dimmed)
  if (pics.length) { g.fillStyle = 'rgba(0,0,0,0.55)'; if (ax > x0) g.fillRect(x0, 0, Math.min(x1, ax) - x0, c.height); if (bx < x1) g.fillRect(Math.max(x0, bx), 0, x1 - Math.max(x0, bx), c.height); }
}
// Moving along the timeline. The line under the finger, the time and the music on the picture go
// exactly where the finger is, at once. The video follows as fast as the iPhone or iPad can find
// its pictures: while the finger moves, the nearest picture it can show quickly (one jump at a time,
// the newest place kept for when it lands — a big video asked to jump on every move never finished
// any jump, and stood still under the finger); the finger resting or let go, the exact picture.
function seek(t, how = 'exact') {
  t = clamp(t, 0, ST.dur);
  ST.at = t; clearTimeout(ST.exactT);
  if (how === 'scrub') { jump(t, true); ST.exactT = setTimeout(() => { if (ST.at != null) jump(ST.at, false); }, 140); }
  else jump(t, false);
  updateHead(true);
  onceAFrame('seek', frame);
}
function jump(t, quick) {
  const m = ST.media;
  if (m.seeking && ST.seekAt && performance.now() - ST.seekAt < 700) { ST.pend = { t, quick }; return; }
  ST.pend = null; ST.seekAt = performance.now();
  if (quick && typeof m.fastSeek === 'function') { try { m.fastSeek(t); return; } catch {} }
  m.currentTime = t;
}
// (work asked for many times while a finger moves, done once for each picture the screen shows)
const onceAFrame = (k, fn) => { ST.af = ST.af || {}; if (ST.af[k]) return; ST.af[k] = requestAnimationFrame(() => { ST.af[k] = 0; fn(); }); };
// (the moment on show: where the finger is, even while the picture is still on its way there)
const nowT = () => (!ST.playing && ST.at != null ? ST.at : ST.media.currentTime);
// the time over a trim handle while it is moved (to the hundredth when opened out)
function trimTip(side) {
  const tip = $('#stTrimTip'), t = ST.P.trim[side];
  tip.hidden = false;
  const s2 = zNow() > zFit() * 2 ? (Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0')) : fmt(t);
  tip.innerHTML = ''; tip.append(s2); const sm = document.createElement('small'); sm.textContent = '· ' + fmt(ST.P.trim.b - ST.P.trim.a); tip.append(sm);
  const half = (tip.offsetWidth || 120) / 2; tip.style.left = (40 + clamp(tx(t), half - 40, TL.W - half + 40)) + 'px';
}
// (the moment in the middle, gliding there: a tap on the timeline or on a bar)
function stopGlide() { cancelAnimationFrame(TL.mom); TL.mom = 0; }
function glideTo(t, ms = 260) {
  stopGlide(); t = clamp(t, 0, ST.dur);
  const from = nowT(), t0 = performance.now();
  if (Math.abs(t - from) < 1e-3 || matchMedia('(prefers-reduced-motion: reduce)').matches) { seek(t); return; }
  const step = () => {
    const f = Math.min(1, (performance.now() - t0) / ms), e2 = 1 - Math.pow(1 - f, 3);
    if (f < 1) { seek(from + (t - from) * e2, 'scrub'); TL.mom = requestAnimationFrame(step); } else { TL.mom = 0; seek(t); }
  };
  TL.mom = requestAnimationFrame(step);
}
// let go while moving: the recording runs on under the red line and slows (v: seconds a millisecond)
function flingTime(v) {
  stopGlide(); let last = performance.now();
  const step = () => {
    const now2 = performance.now(), dt = Math.min(40, now2 - last); last = now2;
    let t = nowT() + v * dt;
    if (t <= 0 || t >= ST.dur) { t = clamp(t, 0, ST.dur); v = 0; }
    v *= Math.pow(0.997, dt);
    if (Math.abs(v * zNow()) < 0.03) { TL.mom = 0; seek(t); return; }
    seek(t, 'scrub'); TL.mom = requestAnimationFrame(step);
  };
  TL.mom = requestAnimationFrame(step);
}
// closer or further: two fingers, the magnifier, the wheel (null: the whole recording)
function setZoom(z) {
  if (z != null) z = clamp(z, zFit() * 0.5, zMax());
  ST.tz = z == null || Math.abs(z / zFit() - 1) < 0.04 ? null : z;
  renderTimeline();
}
function zoomGlide(to, ms = 220, then) {
  const from = zNow(), t0 = performance.now();
  cancelAnimationFrame(ST.zoomRaf);
  const step = () => {
    const f = Math.min(1, (performance.now() - t0) / ms), e2 = 1 - Math.pow(1 - f, 3);
    ST.tz = from * Math.pow(to / from, e2);
    if (f < 1) { renderTimeline(); ST.zoomRaf = requestAnimationFrame(step); } else { setZoom(to); if (then) then(); }
  };
  step();
}
function toggleLoupe() {
  if (ST.tz && ST.tz > zFit() * 1.5) { zoomGlide(zFit()); return; }
  // (about four seconds across, or less of a short recording)
  zoomGlide(clamp(TL.W / Math.min(4, ST.dur / 3), zFit() * 2, zMax()));
}
// Held still a moment, a handle, a bar's start or the red line: the timeline opens out around it (a
// loupe), for the exact moment; let go, it closes again.
function loupeOn(drag) {
  const z0 = zNow(), z1 = clamp(TL.W / clamp(ST.dur / 8, 1.5, 6), z0, zMax());
  if (z1 < z0 * 1.3) return;
  drag.loupe = { z0 }; try { navigator.vibrate && navigator.vibrate(8); } catch {}
  $('#stTimeline').classList.add('loupe');
  if (drag.kind === 'trim') { $('#stTrim' + (drag.side === 'a' ? 'L' : 'R')).classList.add('zoom'); $('.st-media').classList.add('zoomed'); }
  const fx = drag.lastX - TL.left;   // (what is held stays under the finger)
  const val = drag.kind === 'scrub' ? null : drag.val();
  const t0 = performance.now(), ms = 220;
  cancelAnimationFrame(ST.zoomRaf);
  const step = () => {
    const f = Math.min(1, (performance.now() - t0) / ms), e2 = 1 - Math.pow(1 - f, 3);
    ST.tzT = z0 * Math.pow(z1 / z0, e2);
    if (val != null) ST.viewC = val - (fx - TL.W / 2) / ST.tzT;
    ST.tv = tview();
    renderTimeline();
    if (drag.kind === 'trim') trimTip(drag.side);
    if (f < 1) ST.zoomRaf = requestAnimationFrame(step);
    else { drag.x0 = drag.lastX; drag.v0 = val; drag.c0 = nowT(); }
  };
  step();
}
function loupeOff(drag) {
  const L = drag.loupe; if (!L) return; drag.loupe = null;
  $('#stTimeline').classList.remove('loupe'); $('.st-media').classList.remove('zoomed');
  $('#stTrimL').classList.remove('zoom'); $('#stTrimR').classList.remove('zoom');
  const from = zNow(), to = ST.tz || zFit(), t0 = performance.now(), ms = 220;
  cancelAnimationFrame(ST.zoomRaf);
  const step = () => {
    const f = Math.min(1, (performance.now() - t0) / ms), e2 = 1 - Math.pow(1 - f, 3);
    ST.tzT = f < 1 ? from * Math.pow(to / from, e2) : null;
    ST.tv = f < 1 ? tview() : null;
    renderTimeline();
    if (f < 1) ST.zoomRaf = requestAnimationFrame(step);
  };
  step();
}
// (a handle or a bar's start moved: the picture showed that moment; let go, back to the red line)
function restoreView() {
  if (ST.viewC == null) return;
  const back = ST.backTo; ST.viewC = null; ST.backTo = null;
  if (back != null) seek(back); else updateHead();
}
// A bar chosen on the timeline: the picture goes to its start, and Timing shows it to the hundredth
function selectBar(k, { open = true, o = selLine() } = {}) {
  if (!o || !o.times) return;
  ST.selBar = clamp(k, 0, o.layout.bars.length - 1); ST.sel = { id: o.id };
  glideTo(Math.max(0, o.times[ST.selBar] + 0.005));
  ST.sub = ST.sub || {}; ST.sub.timing = 'bar';
  if (open) { openTab.keep = true; openTab('timing'); openTab.keep = false; } else renderSide();
  renderTimeline();
}
function wireTimeline() {
  const tl = $('#stTimeline');
  const P = new Map(); let drag = null;
  // (near an end of the lane while something is moved: the recording runs along under it)
  let autoRaf = 0;
  const autoRun = () => {
    autoRaf = 0; if (!drag || !drag.val || !drag.moved) return;
    const fx = drag.lastX - TL.left, edge = 34;
    const dir = fx < edge ? -1 : fx > TL.W - edge ? 1 : 0;
    if (!dir) return;
    const over = dir < 0 ? edge - fx : fx - (TL.W - edge);
    const dt = (dir * Math.min(1, over / edge) * 9) / zNow();
    ST.viewC = clamp((ST.viewC ?? nowT()) + dt, 0, ST.dur);
    drag.v0 += dt; applyMove(drag);
    autoRaf = requestAnimationFrame(autoRun);
  };
  const applyMove = (d) => {
    const z = zNow(), dt = (d.lastX - d.x0) / z;
    if (d.kind === 'trim') {
      const want = d.v0 + dt;
      if (d.side === 'a') ST.P.trim.a = clamp(want, 0, ST.P.trim.b - 0.5); else ST.P.trim.b = clamp(want, ST.P.trim.a + 0.5, ST.dur);
      seek(ST.P.trim[d.side], 'scrub');
      onceAFrame('tl', () => { placeTrim(); placeRolls(); if (drag === d) trimTip(d.side); });
    } else if (d.kind === 'bar') {
      const o = d.o || scoreOv(); if (!o) return; const T = o.times, k = d.k;
      T[k] = clamp(d.v0 + dt, k > 0 ? T[k - 1] + 0.08 : Math.min(0, T[0]), k < T.length - 1 ? T[k + 1] - 0.08 : ST.dur);
      o.synced = 'hand';
      seek(Math.max(0, T[k] + 0.005), 'scrub');
      onceAFrame('tl', () => { const roll = o === lineTwo() ? $('#stScoreRoll2') : $('#stScoreRoll'); for (const j of [k - 1, k]) { const e2 = roll.querySelector(`.st-bar[data-bar="${j}"]`); if (e2) placeBarEl(e2, o, j); } const endEl = roll.querySelector('.st-bar.end'); if (endEl && k === T.length - 1) endEl.style.left = (T[k] * zNow()) + 'px'; barCardTime(); });
    } else if (d.kind === 'img') {
      const o = d.o;
      if (d.side === 'a') o.t0 = clamp(d.a + dt, 0, o.t1 - 0.3);
      else if (d.side === 'b') o.t1 = clamp(d.b + dt, o.t0 + 0.3, ST.dur);
      else { const len = d.b - d.a; o.t0 = clamp(d.a + dt, 0, ST.dur - len); o.t1 = o.t0 + len; }
      onceAFrame('tl', renderTimeline); seek(d.side === 'b' ? o.t1 - 0.05 : o.t0 + 0.05, 'scrub');
    }
  };
  tl.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { tl.setPointerCapture(e.pointerId); } catch {}
    laneBox();
    if (P.size === 2) {
      // two fingers: closer or further, about the red line
      if (drag) { clearTimeout(drag.hold); if (drag.loupe) loupeOff(drag); if (drag.kind !== 'scrub') restoreView(); }
      const [a, b] = [...P.values()]; drag = { kind: 'pinch', d0: Math.max(10, Math.abs(a.x - b.x)), z0: zNow() }; stopGlide(); return;
    }
    if (P.size > 2) return;
    stopGlide();
    const x = e.clientX;
    const trim = e.target.closest('.st-trim'), edge = e.target.closest('.edge'), img = e.target.closest('[data-img]'), barEl = e.target.closest('.st-bar[data-bar]');
    const base = { x0: x, lastX: x, t0: performance.now(), moved: false };
    const holdFor = (d) => { d.hold = setTimeout(() => { if (drag === d && !d.moved) loupeOn(d); }, 380); };
    if (trim) {
      const side = trim.id === 'stTrimL' ? 'a' : 'b'; pause(); ST.backTo = nowT(); ST.viewC = nowT();
      drag = { ...base, kind: 'trim', side, v0: ST.P.trim[side], val: () => ST.P.trim[side] }; holdFor(drag); trimTip(side); return;
    }
    if (edge && edge.dataset.k !== undefined) {
      const o = edge.closest('#stScoreRoll2') ? lineTwo() : scoreOv(); if (!o || !o.times) return;
      const k = +edge.dataset.k; pause(); ST.backTo = nowT(); ST.viewC = nowT();
      if (k < o.layout.bars.length) { ST.selBar = k; ST.sel = { id: o.id }; }
      drag = { ...base, kind: 'bar', o, k, v0: o.times[k], val: () => o.times[k] }; holdFor(drag); return;
    }
    if (img) {
      const o = ST.P.overlays.find((q) => q.id === img.dataset.img); if (!o) return;
      ST.sel = { id: o.id }; pause(); ST.backTo = nowT(); ST.viewC = nowT();
      drag = { ...base, kind: 'img', o, side: img.dataset.side, a: o.t0, b: o.t1, val: () => (img.dataset.side === 'b' ? o.t1 : o.t0), v0: 0 };
      if (ST.tab !== 'image') openTab('image'); else renderSide();
      renderTimeline(); frame(); return;
    }
    drag = { ...base, kind: 'scrub', c0: nowT(), bar: barEl ? +barEl.dataset.bar : null, barO: barEl && barEl.closest('#stScoreRoll2') ? lineTwo() : null, vs: [[e.timeStamp || performance.now(), x]] }; holdFor(drag);
  });
  tl.addEventListener('pointermove', (e) => {
    const p = P.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (!drag) return;
    if (drag.kind === 'pinch') {
      if (P.size < 2) return;
      const [a, b] = [...P.values()], d = Math.max(10, Math.abs(a.x - b.x));
      const want = drag.z0 * (d / drag.d0); onceAFrame('pinch', () => setZoom(want)); return;
    }
    if (drag.kind === 'none') return;
    drag.lastX = e.clientX;
    if (!drag.moved && Math.abs(e.clientX - drag.x0) > 6) { drag.moved = true; clearTimeout(drag.hold); if (drag.loupe) { drag.x0 = e.clientX; drag.c0 = nowT(); if (drag.val) drag.v0 = drag.val(); } }
    if (!drag.moved) return;
    if (drag.kind === 'scrub') {
      if (ST.playing) pause();
      drag.vs.push([e.timeStamp || performance.now(), e.clientX]); if (drag.vs.length > 10) drag.vs.shift();
      seek(drag.c0 - (e.clientX - drag.x0) / zNow(), 'scrub'); return;
    }
    applyMove(drag);
    if (!autoRaf) autoRaf = requestAnimationFrame(autoRun);
  });
  const end = (e) => {
    P.delete(e.pointerId);
    if (!drag) return;
    if (drag.kind === 'pinch') { if (P.size < 2) drag = P.size ? { kind: 'none' } : null; return; }
    if (drag.kind === 'none') { if (!P.size) drag = null; return; }
    const d = drag; drag = null; clearTimeout(d.hold); cancelAnimationFrame(autoRaf); autoRaf = 0;
    if (d.loupe) loupeOff(d);
    if (d.kind === 'trim') { $('#stTrimTip').hidden = true; restoreView(); saveSoon(); renderSide(); return; }
    if (d.kind === 'bar') { restoreView(); if (d.moved) putRight(d.o || scoreOv(), d.k); saveSoon(); renderTimeline(); if (ST.tab === 'timing') renderSide(); return; }
    if (d.kind === 'img') { restoreView(); saveSoon(); renderTimeline(); return; }
    // the red line: a tap goes there (a bar: to its start, and it is chosen); let go while moving, it runs on
    if (!d.moved) {
      if (e.type === 'pointercancel') return;
      if (d.bar != null) selectBar(d.bar, { o: d.barO || scoreOv() }); else if (!d.loupe) glideTo(tAt(e.clientX));
      return;
    }
    const tEnd = e.timeStamp || performance.now(), vs = d.vs.filter((q) => tEnd - q[0] < 100);
    let v = 0;
    if (vs.length >= 2 && tEnd - vs[vs.length - 1][0] < 80) {
      const mt = vs.reduce((a, q) => a + q[0], 0) / vs.length, mx = vs.reduce((a, q) => a + q[1], 0) / vs.length;
      let num = 0, den = 0; for (const q of vs) { num += (q[0] - mt) * (q[1] - mx); den += (q[0] - mt) * (q[0] - mt); }
      v = den > 0 ? num / den : 0;
    }
    if (Math.abs(v) > 0.25 && !d.loupe) flingTime(clamp(-v, -8, 8) / zNow());
    else { clearTimeout(ST.exactT); if (ST.at != null) jump(ST.at, false); }
  };
  tl.addEventListener('pointerup', end); tl.addEventListener('pointercancel', end);
  // a mouse or a trackpad: the wheel moves along, with ctrl (a pinch on the trackpad) closer or further
  tl.addEventListener('wheel', (e) => {
    e.preventDefault(); laneBox();
    if (e.ctrlKey) { setZoom(zNow() * Math.exp(-e.deltaY * 0.01)); return; }
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (ST.playing) pause();
    seek(nowT() + d / zNow(), 'scrub');
  }, { passive: false });
  $('#stLoupe').addEventListener('click', () => { laneBox(); toggleLoupe(); });
  $('#stZoomOut').addEventListener('click', () => { laneBox(); zoomGlide(zFit()); });
  // (the timeline and the picture take what room there is: drawn again when it changes)
  try {
    const ro = new ResizeObserver(() => { if ($('#studio').hidden || !ST.media || ST.opening) return; onceAFrame('resize', () => { sizeCanvas(); renderTimeline(); frame(); }); });
    ro.observe($('#stStage')); ro.observe($('#stScoreLane'));
  } catch {}
}
// Drag the score or an image on the picture to place it; pinch or the slider to size it.
function wireStage() {
  const c = $('#stCanvas');
  let d = null;
  c.addEventListener('pointerdown', (e) => {
    const r = c.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * ST.view.W, py = ((e.clientY - r.top) / r.height) * ST.view.H;
    const hit = [...ST.P.overlays].reverse().find((o) => o._box && px >= o._box.x && px <= o._box.x + o._box.w && py >= o._box.y && py <= o._box.y + o._box.h && (o.kind !== 'image' || (ST.media.currentTime >= o.t0 && ST.media.currentTime <= o.t1)));
    try { c.setPointerCapture(e.pointerId); } catch {}
    if (hit) { ST.sel = { id: hit.id }; d = { o: hit, x: e.clientX, y: e.clientY, pos: { ...hit.pos } }; const want = hit.kind === 'image' ? 'image' : 'score'; if (!sheetMode() || ST.tab) { if (ST.tab !== want && !(want === 'score' && ST.tab === 'timing')) { openTab.keep = true; openTab(want); openTab.keep = false; } else renderSide(); } frame(); return; }
    // drag the video itself to choose the part on show (filled formats)
    d = { video: true, x: e.clientX, y: e.clientY, pan: { ...(ST.P.pan || { x: 0.5, y: 0.5 }) } };
  });
  c.addEventListener('pointermove', (e) => {
    if (!d) return;
    const r = c.getBoundingClientRect();
    // (drawn once for each picture the screen shows, however many moves of the finger come in)
    if (d.o) { d.o.pos = { x: clamp(d.pos.x + (e.clientX - d.x) / r.width, 0, 1), y: clamp(d.pos.y + (e.clientY - d.y) / r.height, 0, 1) }; onceAFrame('stage', frame); }
    else if (d.video && ST.P.fit !== 'fit') { ST.P.pan = { x: clamp(d.pan.x - (e.clientX - d.x) / r.width, 0, 1), y: clamp(d.pan.y - (e.clientY - d.y) / r.height, 0, 1) }; onceAFrame('stage', frame); }
  });
  const end = () => { if (d) { saveSoon(); frame(); } d = null; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}

// =====================================================================
// Side panel: what is selected
// =====================================================================
function seg(items, value, on) {
  const s = el('div', 'seg full');
  for (const [v, label] of items) { const b = el('button', v === value ? 'on' : '', label); b.addEventListener('click', () => on(v)); s.append(b); }
  return s;
}
function slider(label, value, min, max, step, fmtv, on) {
  const row = el('label', 'st-row'); row.append(el('span', '', label));
  const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value;
  const v = el('span', 'num', fmtv(value));
  i.addEventListener('input', () => { v.textContent = fmtv(+i.value); on(+i.value); });
  row.append(i, v); return row;
}
const sec = (title) => { const s = el('section', 'st-sec'); if (title) s.append(el('div', 'ctl-head', title)); return s; };
const check = (label, on, fn) => { const l = el('label', 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!on; l.append(cb, document.createTextNode(' ' + label)); cb.addEventListener('change', () => fn(cb.checked)); return l; };
// The iPhone held upright shows a tool's settings only when it is open (over the timeline's top);
// elsewhere one tool is always open beside the picture.
const sheetMode = () => { try { return matchMedia('(max-width: 600px) and (orientation: portrait)').matches; } catch { return false; } };
function openTab(t) {
  if (sheetMode() && ST.tab === t && !openTab.keep) ST.tab = null; else ST.tab = t;
  renderSide();
}
// (on the iPhone held upright, a tool opens as a sheet with its name and Done at the top. The looks
// — the score's, the video's — take the place of the timeline, with the picture kept big; the tools
// that work with the timeline keep it, and show one part at a time, chosen at the top)
const TAB_NAMES = { score: 'Score', timing: 'Timing', image: 'Images', frame: 'Frame', look: 'Look and sound' };
const TALL = new Set(['score', 'look']);
function subPick(side, tab, items, def) {
  ST.sub = ST.sub || {};
  if (!sheetMode()) return null;
  if (!items.some(([k]) => k === ST.sub[tab])) ST.sub[tab] = def;
  const s = seg(items, ST.sub[tab], (v) => { ST.sub[tab] = v; renderSide(); });
  s.classList.add('st-subpick'); side.append(s);
  return ST.sub[tab];
}
function renderSide() {
  $('#stCanvas').style.touchAction = 'none';
  if (!ST.tab && !sheetMode()) ST.tab = 'score';
  const tab = ST.tab;
  $('#studio').classList.toggle('sheet-open', !!tab);
  $('#studio').classList.toggle('sheet-tall', !!tab && sheetMode() && TALL.has(tab));
  for (const b of $('#stTabs').querySelectorAll('button')) { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }
  const side = $('#stSide'); side.textContent = '';
  $('#stEmpty').hidden = !!scoreOv();
  if (!tab) return;
  if (sheetMode()) {
    const hd = el('div', 'st-sheethead'); hd.append(el('b', '', TAB_NAMES[tab] || ''));
    const dn = el('button', 'btn small primary', 'Done'); dn.id = 'stSheetDone';
    dn.addEventListener('click', () => { ST.tab = null; renderSide(); frame(); });
    hd.append(dn); side.append(hd);
  }
  ({ score: renderScoreTab, timing: renderTimingTab, image: renderImageTab, frame: renderFormat, look: renderLookTab })[tab](side);
}
const change = (fn, re = false) => { fn(); saveSoon(); frame(); if (re) renderSide(); };
function noScoreYet(side, what) {
  side.append(el('h3', '', 'No score yet'));
  side.append(el('p', 'hint', what));
  const b = el('button', 'btn primary'); b.append(el('span', '', 'Add the score')); b.addEventListener('click', () => addScore()); side.append(b);
}
function renderScoreTab(side) {
  const ls = scoreLines(), two = ls.length > 1;
  let o = selected(); if (!o || o.kind !== 'score') o = ls[0];
  if (!o) { noScoreYet(side, 'Choose the score from your library, a photo or a PDF, and tap the lines you play. They appear over the video and move along with your playing.'); return; }
  if (!ST.sel || ST.sel.id !== o.id) ST.sel = { id: o.id };
  side.append(el('h3', '', two ? 'Score: two lines' : 'Score'));
  // (two lines: which one these settings are for — each line has its own)
  if (two) side.append(seg(ls.map((x, i) => [x.id, i === 0 ? 'Line 1 (top)' : 'Line 2 (under)']), o.id, (v) => { ST.sel = { id: v }; renderSide(); frame(); }));
  if (two) {
    const tg = el('div', 'set-rows st-together');
    tg.append(switchRow('Move together', 'One size and one red line for both', together(), (v) => change(() => {
      ST.P.together = v;
      if (v) for (const x of ls) if (x !== o) for (const k of ['mode', 'perView', 'band', 'size']) x[k] = o[k];
      stackLines();
    }, true)));
    side.append(tg);
  }
  side.append(el('p', 'hint', `${o.title} · ${o.layout.bars.length} bars`));
  // (each group in its own grey box; the switches and the line's tools as rows inside it)
  // What is changed every time is in view: the look, the size and the place. The rest — the shade,
  // the opacity, the way it moves — is under More settings.
  const look = sec('Look'), lk = stBox(look);
  const looks = el('div', 'st-looks');
  for (const [k, label] of [['paper', 'Paper'], ['warm', 'Warm'], ['lines', 'Just the lines']]) {
    const b = el('button', o.look === k ? 'on' : ''); const sw = el('i', k); b.append(sw, document.createTextNode(label));
    b.addEventListener('click', () => change(() => { sharedChange(o, (x) => { x.look = k; }); stackLines(); }, true)); looks.append(b);
  }
  lk.append(looks);
  if (o.look === 'lines') lk.append(seg([['#ffffff', 'White ink'], ['#000000', 'Black ink']], o.ink, (v) => change(() => { sharedChange(o, (x) => { x.ink = v; }); }, true)));
  side.append(look);
  const place = sec('Size and place'), pb = stBox(place);
  // (a full-width line: its size is how big the music is — more or fewer bars on screen with it)
  const bandScroll = o.band && o.mode === 'scroll';
  pb.append(slider('Size', Math.round(o.size * 100), 30, bandScroll ? 150 : 100, 1, (x) => x + '%', (v) => change(() => { sharedChange(o, (x) => { x.size = v / 100; }, true); stackLines(); })));
  pb.append(seg([['0.16', 'Top'], ['0.5', 'Middle'], ['0.82', 'Bottom']], String((two ? ls[0] : o).pos.y), (v) => change(() => { (two ? ls[0] : o).pos = { x: 0.5, y: +v }; stackLines(); }, true)));
  pb.append(el('p', 'hint', 'Or drag the score on the picture.'));
  side.append(place);
  const moreB = goRow(ST.moreOpen ? 'Fewer settings' : 'More settings', () => { ST.moreOpen = !ST.moreOpen; renderSide(); }, 'stMore');
  moreB.classList.add('st-more'); if (ST.moreOpen) moreB.classList.add('open');
  const mr = el('div', 'set-rows st-morerow'); mr.append(moreB); side.append(mr);
  if (ST.moreOpen) {
    const scr = sec('On screen'), sb = stBox(scr);
    sb.append(seg([['scroll', 'Endless line'], ['lines', 'Line by line'], ['bars', 'Bars'], ['static', 'All']], o.mode, (v) => change(() => { sharedChange(o, (x) => { x.mode = v; }, true); stackLines(); }, true)));
    sb.lastChild.classList.add('st-four');
    if (o.mode !== 'static' && o.mode !== 'lines' && !bandScroll) sb.append(slider('Bars', o.perView, 1, Math.min(8, o.layout.bars.length), 1, (x) => String(x), (v) => change(() => { sharedChange(o, (x) => { x.perView = v; }, true); stackLines(); })));
    const sw = el('div', 'set-rows');
    if (o.mode === 'scroll') sw.append(switchRow('Full width', 'Sliding under a still line', o.band, (v) => change(() => { sharedChange(o, (x) => { x.band = v; }, true); stackLines(); }, true)));
    sw.append(o.mode === 'scroll' ? switchRow('Show where you are', 'A red line', o.highlight !== false, (v) => change(() => { o.highlight = v; })) : switchRow('Light up the bar being played', '', o.highlight !== false, (v) => change(() => { o.highlight = v; })));
    sb.append(sw);
    // (the shade behind the lines, one slider: none at the left, full at the right)
    if (o.look === 'lines') sb.append(slider('Shade', o.shade === false ? 0 : Math.round((o.shadeAmt ?? 1) * 100), 0, 100, 1, (x) => (x ? x + '%' : 'None'), (v) => change(() => { sharedChange(o, (x) => { x.shade = v > 0; x.shadeAmt = v / 100; }); })));
    sb.append(slider('Opacity', Math.round((o.opacity ?? 1) * 100), 30, 100, 1, (x) => x + '%', (v) => change(() => { sharedChange(o, (x) => { x.opacity = v / 100; }); })));
    side.append(scr);
  }
  const line = sec('The line of music'), lb = stBox(line), rows = el('div', 'set-rows');
  if (o.reviewed) {
    lb.append(el('p', 'hint', 'Stand found its bars and cleaned it when it was chosen. To see where each bar begins, or to wipe away something more:'));
    rows.append(goRow('Check the bars and cleaning', () => checkLine(o), 'stCheckLine'));
    rows.append(goRow('Choose the score again', () => addScore(o.line === 2 ? { second: true } : {})));
  } else {
    rows.append(goRow(o.layout.bars0 ? 'Edit the bars (changed)' : 'Edit the bars', () => openBars(o)));
    rows.append(el('p', 'hint st-rowhint', 'See where each bar begins on the line, and add, move or remove a barline.'));
    rows.append(goRow((o.erase && o.erase.length) ? 'Edit what is shown (changed)' : 'Edit what is shown', () => openEraser(o)));
    rows.append(el('p', 'hint st-rowhint', 'See the whole line as it goes into the video, and wipe away anything that should not be there.'));
  }
  // another part, on a line of its own under this one
  if (!two) rows.append(goRow('Add a second line (another part)', () => addScore({ second: true })));
  lb.append(rows);
  const del = el('button', 'btn danger-text', two ? 'Remove this line' : 'Remove the score'); del.addEventListener('click', () => { ST.P.overlays = ST.P.overlays.filter((x) => x !== o); const rest = scoreLines(); if (rest.length === 1) delete rest[0].line; ST.sel = rest[0] ? { id: rest[0].id } : null; ST.selBar = null; saveSoon(); renderSide(); renderTimeline(); frame(); });
  line.append(del);
  side.append(line);
}
// (the Score tab's pieces: a grey box, a switch as a row, a row that opens something)
function stBox(sec) { const b = el('div', 'st-box'); sec.append(b); return b; }
function switchRow(label, small, on, fn) {
  const r = el('label', 'set-row'); const t = el('span'); t.append(el('b', '', label)); if (small) t.append(el('small', '', small));
  const s = el('span', 'switch'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!on; cb.addEventListener('change', () => fn(cb.checked)); s.append(cb, el('span'));
  r.append(t, s); return r;
}
function goRow(label, fn, id) {
  const b = el('button', 'set-row set-go st-go'); if (id) b.id = id;
  b.append(el('span', '', label)); b.insertAdjacentHTML('beforeend', '<svg class="chev"><use href="#i-back"/></svg>');
  b.addEventListener('click', fn); return b;
}
// the first bar played: after the bars at the start that hold only rests
function firstPlayed(o) {
  const L = o.layout; if (!L || !L.bars) return 0;
  const withNotes = new Set((L.notes || []).map((n) => n.bar));
  let k = 0; while (k < L.bars.length - 1 && !withNotes.has(k) && L.bars[k].rests > 0) k++;
  return k;
}
function renderTimingTab(side) {
  const ls = scoreLines();
  let o = selected(); if (!o || o.kind !== 'score') o = ls[0];
  if (!o) { noScoreYet(side, 'Add the score first: then Stand follows your playing, or you tap along, and every bar can be set to the hundredth.'); return; }
  const n = o.layout.bars.length;
  side.append(el('h3', '', 'Timing'));
  // (two lines: each one's bars are set on their own — which one these are for)
  if (ls.length === 2) side.append(seg(ls.map((x, i) => [x.id, i === 0 ? 'Line 1' : 'Line 2']), o.id, (v) => { ST.sel = { id: v }; ST.selBar = null; renderSide(); renderTimeline(); frame(); }));
  const part = subPick(side, 'timing', [['follow', 'Follow'], ['tap', 'Tap along'], ['bar', 'Bar times']], o.synced === 'even' ? 'follow' : 'bar');
  const show = (k) => !part || part === k;
  side.append(el('p', 'st-sync-state ' + (o.synced === 'auto' && o.syncInfo && (o.syncInfo.how === 'ai' && o.conf ? !barsToCheck(o).length : o.syncInfo.good > 0.55) ? 'good' : o.synced === 'even' ? 'warn' : ''),
    o.synced === 'auto' && o.conf && o.syncInfo && o.syncInfo.how === 'ai' ? (() => { const pl = placesToCheck(o).length; return !pl ? 'Follows your playing: every bar is sure.' : pl === 1 ? 'Follows your playing: 1 place to check.' : `Follows your playing: ${pl} places to check.`; })() :
    o.synced === 'auto' ? `Follows your playing${o.syncInfo ? ` (${Math.round(o.syncInfo.good * 100)}% of notes matched)` : ''}.` : o.synced === 'tap' ? 'Set by your taps.' : o.synced === 'hand' ? 'Adjusted by hand.' : 'Spread evenly for now. Line it up with your playing:'));
  // following the playing (from the start, or from the bar at the red line: the bars before stay)
  const fol = sec('1 · Stand listens and lines up the bars');
  const here = o.times ? barAt(o, ST.media ? nowT() + 0.02 : 0).b : -1;
  const row = el('div', 'st-pair');
  const auto = el('button', 'btn small primary'); auto.append(el('span', '', 'Listen from the start')); auto.disabled = !ST.pcm;
  // (two lines: only the line chosen above is set again — the other one stays as it is)
  auto.addEventListener('click', () => autoSync(o));
  row.append(auto);
  if (here > 0 && here < n) { const fromB = el('button', 'btn small'); fromB.append(el('span', '', `From bar ${here + 1}`)); fromB.disabled = !ST.pcm; fromB.addEventListener('click', () => autoSync(o, { from: here })); row.append(fromB); }
  fol.append(row);
  if (!ST.pcm) fol.append(el('p', 'hint', 'This recording has no sound to listen to: tap along instead.'));
  else fol.append(el('p', 'hint', 'It hears your playing and puts each bar where you play it.'));
  // (the bars the AI is not sure of: one after another, to look at and put right)
  const chk = barsToCheck(o);
  if (o.conf && (o.synced === 'auto' || o.synced === 'hand')) {
    const box = el('div', 'st-check');
    if (!chk.length) box.append(el('span', 'hint', 'Every bar is sure.'));
    else {
      const pl = placesToCheck(o);
      box.append(el('span', '', pl.length === 1 ? '1 place to check' : `${pl.length} places to check`));
      const cur = ST.selBar ?? -1, nx = pl.find((q) => q.a > cur) || pl[0];
      const go = el('button', 'btn small'); go.append(el('span', '', nx.b > nx.a ? `Check bars ${nx.a + 1}–${nx.b + 1}` : `Check bar ${nx.a + 1}`)); go.addEventListener('click', () => selectBar(nx.a));
      box.append(go);
    }
    fol.append(box);
    fol.append(el('p', 'hint', 'Amber and red bars may be off: put the first one of each place right and the rest follow.'));
  }
  if (show('follow')) side.append(fol);
  // tapping along, from the bar chosen (at first, the first bar with notes: the rests before are counted for you)
  const tp = sec('2 · Or tap along yourself');
  const fp = firstPlayed(o);
  if (ST.tapFrom == null || ST.tapFrom >= n || ST.tapFromFor !== o.id) { ST.tapFrom = fp; ST.tapFromFor = o.id; }
  const fromRow = el('div', 'st-tapfrom'); fromRow.append(el('span', '', 'Start at bar'));
  const step = el('div', 'st-step'); const minus = el('button', '', '−'), num = el('span', 'num', String(ST.tapFrom + 1)), plus = el('button', '', '+');
  minus.setAttribute('aria-label', 'Earlier bar'); plus.setAttribute('aria-label', 'Later bar');
  const setFrom = (k) => { ST.tapFrom = clamp(k, 0, n - 1); renderSide(); };
  minus.addEventListener('click', () => setFrom(ST.tapFrom - 1)); plus.addEventListener('click', () => setFrom(ST.tapFrom + 1));
  step.append(minus, num, plus); fromRow.append(step); tp.append(fromRow);
  const tapB = el('button', 'btn small primary'); tapB.append(el('span', '', `Tap along from bar ${ST.tapFrom + 1}`));
  tapB.addEventListener('click', () => startTap(o, ST.tapFrom));
  tp.append(tapB);
  if (show('tap')) side.append(tp);
  tp.append(el('p', 'hint', (fp > 0 && ST.tapFrom === fp ? `Bars 1–${fp} are rests, so you start at bar ${fp + 1}. ` : '') + (scoreLines().length === 2 ? 'Only this line is tapped. ' : '') + 'Tap on the first beat of each bar; the big button shows which bar.'));
  // one bar, to the hundredth
  const k = ST.selBar != null && ST.selBar < n ? ST.selBar : clamp(here, 0, n - 1);
  const bs = sec('3 · Put one bar right');
  const card = el('div', 'st-barcard');
  const nav = el('div', 'st-barnav');
  const prev = el('button', 'icon-btn'); prev.innerHTML = '<svg><use href="#i-back"/></svg>'; prev.setAttribute('aria-label', 'The bar before');
  const next = el('button', 'icon-btn'); next.innerHTML = '<svg style="transform:scaleX(-1)"><use href="#i-back"/></svg>'; next.setAttribute('aria-label', 'The next bar');
  prev.disabled = k <= 0; next.disabled = k >= n - 1;
  prev.addEventListener('click', () => selectBar(k - 1, { open: false })); next.addEventListener('click', () => selectBar(k + 1, { open: false }));
  nav.append(prev, next);
  const t = el('b', '', `Bar ${k + 1}`), tt = el('span', 'num'); tt.id = 'stBarTime'; tt.textContent = fmt2(o.times[k]);
  card.append(t, tt, nav);
  const nudge = el('div', 'st-nudge');
  for (const [d, label] of [[-0.1, '−0.1'], [-0.01, '−0.01'], [0.01, '+0.01'], [0.1, '+0.1']]) {
    const b = el('button', '', label); b.setAttribute('aria-label', `${d > 0 ? 'Later' : 'Earlier'} by ${Math.abs(d)} s`);
    // (held: again and again, faster)
    let rep = 0, wait = 0;
    const go = () => nudgeBar(o, k, d);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); go(); wait = setTimeout(function r() { go(); rep = setTimeout(r, 70); }, 420); });
    const stop = () => { clearTimeout(wait); clearTimeout(rep); };
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    nudge.append(b);
  }
  card.append(nudge);
  bs.append(card);
  const atLine = el('button', 'btn small'); atLine.append(el('span', '', `Start bar ${k + 1} at the red line`));
  // (the red line may be past the bars around it, when the AI put this bar far off: they make way, and
  // the AI lines them up again around the bar put right)
  atLine.addEventListener('click', () => { const T = o.times; const v = clamp(nowT(), -1, ST.dur); const fixed = new Set((o.anchors || []).map((a) => a.k));
    for (let j = k - 1; j >= 0 && T[j] > v - 0.08 * (k - j); j--) { if (fixed.has(j)) break; T[j] = v - 0.08 * (k - j); }
    for (let j = k + 1; j < T.length && T[j] < v + 0.08 * (j - k); j++) { if (fixed.has(j)) break; T[j] = Math.min(ST.dur, v + 0.08 * (j - k)); }
    // (the bars made to give way, spread evenly up to the next one that did not move, until the AI has lined them up)
    { let m = k + 1; while (m < T.length && T[m] <= v + 0.08 * (m - k) + 1e-6 && !fixed.has(m)) m++; if (m > k + 1 && m < T.length) { const step = (T[m] - v) / (m - k); for (let j = k + 1; j < m; j++) T[j] = v + step * (j - k); } }
    { let m = k - 1; while (m >= 0 && T[m] >= v - 0.08 * (k - m) - 1e-6 && !fixed.has(m)) m--; if (m < k - 1 && m >= 0) { const step = (v - T[m]) / (k - m); for (let j = m + 1; j < k; j++) T[j] = T[m] + step * (j - m); } }
    const lo = k > 0 ? T[k - 1] + 0.08 : -1, hi = k < T.length - 1 ? T[k + 1] - 0.08 : ST.dur;
    nudgeBar(o, k, clamp(v, lo, hi) - T[k], { stay: true }); });
  bs.append(atLine);
  bs.append(el('p', 'hint', 'Choose a bar on the timeline below, or drag its start there.'));
  { const eb = el('button', 'btn small ghost'); eb.append(el('span', '', 'A bar missing, or one too many? Edit the bars'));
    eb.addEventListener('click', () => (o.reviewed ? checkLine(o) : openBars(o))); bs.append(eb); }
  if (show('bar')) side.append(bs);
}
const fmt2 = (s) => { const neg = s < 0; s = Math.abs(s); const m = Math.floor(s / 60), r = s - m * 60; return (neg ? '−' : '') + m + ':' + r.toFixed(2).padStart(5, '0'); };
function barCardTime() { const e = $('#stBarTime'); const o = selLine(); if (e && o && o.times && ST.selBar != null) e.textContent = fmt2(o.times[ST.selBar]); }
// a bar's start moved a little (the bars around it keep theirs; the other line keeps its own)
function nudgeBar(o, k, d, { stay = false } = {}) {
  const T = o.times; if (!T) return;
  T[k] = clamp(T[k] + d, k > 0 ? T[k - 1] + 0.08 : Math.min(-1, T[0]), k < T.length - 1 ? T[k + 1] - 0.08 : ST.dur);
  T[k] = Math.round(T[k] * 1000) / 1000;
  putRight(o, k);
  o.synced = 'hand'; ST.selBar = k;
  saveSoon(); renderTimeline(); barCardTime();
  if (!stay) seek(Math.max(0, T[k] + 0.005)); else frame();
}
function renderImageTab(side) {
  const ims = ST.P.overlays.filter((x) => x.kind === 'image');
  let o = selected(); if (o && o.kind !== 'image') o = null;
  if (!o) {
    side.append(el('h3', '', 'Images'));
    side.append(el('p', 'hint', 'A photo or a title card that comes and goes over the video: added at the red line, for four seconds.'));
    const add = el('button', 'btn primary'); add.append(el('span', '', 'Add an image')); add.addEventListener('click', () => $('#stImageInput').click()); side.append(add);
    if (ims.length) { const list = sec('On the video'); ims.forEach((im, i) => { const b = el('button', 'btn small', `Image ${i + 1} · ${fmt(im.t0)}–${fmt(im.t1)}`); b.addEventListener('click', () => { ST.sel = { id: im.id }; glideTo(im.t0 + 0.05); renderSide(); renderTimeline(); frame(); }); list.append(b); }); side.append(list); }
    return;
  }
  side.append(el('h3', '', 'Image'));
  const pl = sec('');
  pl.append(slider('Size', Math.round(o.size * 100), 10, 100, 1, (x) => x + '%', (v) => change(() => { o.size = v / 100; })));
  pl.append(slider('Opacity', Math.round((o.opacity ?? 1) * 100), 10, 100, 1, (x) => x + '%', (v) => change(() => { o.opacity = v / 100; })));
  pl.append(seg([['0.16', 'Top'], ['0.5', 'Middle'], ['0.82', 'Bottom']], String(o.pos.y), (v) => change(() => { o.pos = { x: 0.5, y: +v }; }, true)));
  for (const [k, label] of [['round', 'Rounded corners'], ['fade', 'Fade in and out']]) pl.append(check(label, o[k], (v) => change(() => { o[k] = v; })));
  side.append(pl);
  side.append(el('p', 'hint', 'On the timeline, drag the image to move it in time, or its ends to make it shorter or longer. Drag it on the picture to place it.'));
  const row = el('div', 'st-pair');
  const done = el('button', 'btn small', 'Done'); done.addEventListener('click', () => { ST.sel = null; renderSide(); renderTimeline(); frame(); });
  const del = el('button', 'btn small danger-text', 'Remove'); del.addEventListener('click', () => { ST.P.overlays = ST.P.overlays.filter((x) => x !== o); ST.sel = null; saveSoon(); renderSide(); renderTimeline(); frame(); });
  row.append(done, del); side.append(row);
}
function renderLookTab(side) {
  if (ST.take.kind === 'video') renderLook(side);
  const sd = el('section', 'sub-card'); sd.append(el('h3', '', 'Sound'));
  sd.append(seg([['dry', 'Dry'], ['studio', 'Studio'], ['hall', 'Hall'], ['church', 'Church']], ST.P.sound.room, (v) => { ST.P.sound.room = v; saveSoon(); lsApply(); renderSide(); }));
  sd.append(slider('Room', Math.round((ST.P.sound.wet ?? 0.18) * 100), 0, 100, 1, (x) => x + '%', (v) => { ST.P.sound.wet = v / 100; saveSoon(); lsApply(); }));
  sd.append(check('Bring the sound to a good level', ST.P.sound.level !== false, (v) => { ST.P.sound.level = v; saveSoon(); lsApply(); }));
  sd.append(el('p', 'hint', 'You hear the room and the level as you watch; they go into the exported video.'));
  side.append(sd);
}
// The look of the video: a few ready-made looks, and four simple controls on top
function renderLook(side) {
  const card = el('section', 'sub-card st-look');
  const head = el('div', 'sub-head'); head.append(el('h3', '', 'Look'));
  const reset = el('button', 'btn small ghost', 'Reset'); reset.hidden = !ST.P.look || isNeutral(ST.P.look);
  reset.addEventListener('click', () => { ST.P.look = null; saveSoon(); frame(); renderSide(); });
  head.append(reset); card.append(head);
  // Auto: the video looked at, and set for its light, colour, noise and detail
  const autoRow = el('div', 'st-auto');
  const autoB = el('button', 'btn small ' + (ST.P.look && ST.P.look.auto && ST.P.look.autoOn !== false ? 'on-auto' : 'primary'));
  autoB.append(el('span', '', ST.P.look && ST.P.look.auto && ST.P.look.autoOn !== false ? 'Auto is on' : 'Auto: make it look its best'));
  autoB.addEventListener('click', async () => {
    const lk = ST.P.look || (ST.P.look = { preset: 'natural', adj: {} });
    if (lk.auto && lk.autoOn !== false) { lk.autoOn = false; saveSoon(); frame(); renderSide(); return; }
    autoB.disabled = true; autoB.querySelector('span').textContent = 'Looking at the video…';
    try { const fr = await grabFrames(8); if (!fr.length) throw new Error('no frames'); lk.auto = autoLook(fr); lk.autoOn = true; if (lk.autoAmt === undefined) lk.autoAmt = 1; } catch (e) { console.warn(e); D.toast('The video could not be looked at just now. Play it for a moment, then try again.', 4000); }
    saveSoon(); frame(); renderSide();
  });
  autoRow.append(autoB);
  card.append(autoRow);
  if (ST.P.look && ST.P.look.auto && ST.P.look.autoOn !== false) {
    card.append(slider('Auto amount', Math.round((ST.P.look.autoAmt ?? 1) * 100), 0, 150, 1, (x) => x + '%', (v) => { ST.P.look.autoAmt = v / 100; saveSoon(); frame(); }));
    card.append(el('p', 'hint', 'Light, white balance, contrast, noise and sharpness set for this video. A look and the sliders go on top.'));
  }
  const cur = (ST.P.look && ST.P.look.preset) || 'natural';
  const strip = el('div', 'st-look-strip');
  for (const [k, v] of Object.entries(LOOKS)) {
    const b = el('button', k === cur ? 'on' : ''); const c = el('canvas'); c.width = 96; c.height = 120;
    b.append(c, el('span', '', v.label));
    lookThumb(c, { preset: k });
    b.addEventListener('click', () => { const keep = ST.P.look || {}; ST.P.look = { preset: k, adj: {}, ...(keep.auto ? { auto: keep.auto, autoOn: keep.autoOn, autoAmt: keep.autoAmt } : {}) }; saveSoon(); frame(); renderSide(); });
    strip.append(b);
  }
  card.append(strip);
  const adj = () => { if (!ST.P.look) ST.P.look = { preset: 'natural', adj: {} }; if (!ST.P.look.adj) ST.P.look.adj = {}; return ST.P.look.adj; };
  const ctl = (key, label, lo = -100, hi = 100) => slider(label, Math.round(((ST.P.look && ST.P.look.adj && ST.P.look.adj[key]) || 0) * 100), lo, hi, 1, (x) => (x > 0 ? '+' : '') + x, (v) => { adj()[key] = v / 100; reset.hidden = isNeutral(ST.P.look); saveSoon(); frame(); });
  card.append(ctl('light', 'Light'), ctl('contrast', 'Contrast'), ctl('warmth', 'Warmth'), ctl('colour', 'Colour'));
  const more = el('details', 'st-look-more'); more.append(el('summary', '', 'More'));
  more.append(ctl('clarity', 'Clarity'), ctl('sharp', 'Sharpness'), ctl('denoise', 'Less noise', 0, 100), ctl('shadows', 'Shadows'), ctl('highlights', 'Highlights'), ctl('tint', 'Tint'), ctl('vignette', 'Vignette', 0, 100));
  card.append(more);
  side.append(card);
}
// a few frames from across the video (for Auto), the playing place put back after
async function grabFrames(n) {
  const m = ST.media, back = m.currentTime, out = [];
  if (!m.videoWidth) return out;
  const a = ST.P.trim ? ST.P.trim.a : 0, b = ST.P.trim ? ST.P.trim.b : ST.dur;
  for (let i = 0; i < n; i++) {
    const t = a + ((b - a) * (i + 0.5)) / n;
    await new Promise((res) => { const done = () => { m.removeEventListener('seeked', done); res(); }; m.addEventListener('seeked', done); m.currentTime = t; setTimeout(done, 1500); });
    // (the new frame must be there before it is copied: on an iPad it comes a moment after the jump)
    await new Promise((res) => { let ok = false; const go = () => { if (!ok) { ok = true; res(); } }; if (m.requestVideoFrameCallback) m.requestVideoFrameCallback(go); setTimeout(go, 160); });
    const c = document.createElement('canvas'); const k = 192 / Math.max(m.videoWidth, m.videoHeight); c.width = Math.round(m.videoWidth * k); c.height = Math.round(m.videoHeight * k);
    const g2 = c.getContext('2d', { willReadFrequently: true }); g2.drawImage(m, 0, 0, c.width, c.height);
    // (an empty frame, not yet drawn, is not looked at)
    const d = g2.getImageData(0, 0, c.width, c.height).data; let sum = 0; for (let j = 0; j < d.length; j += 16) sum += d[j] + d[j + 1] + d[j + 2];
    if (sum / (d.length / 16) > 4) out.push(c);
  }
  m.currentTime = back;
  return out;
}
function renderFormat(side) {
  side.append(el('h3', '', 'Frame'));
  const part = subPick(side, 'frame', [['shape', 'Shape'], ['trim', 'Trim']], 'shape');
  const f = el('div', 'st-formats');
  for (const [k, [w, h, label]] of Object.entries(FORMATS)) {
    const b = el('button', ST.P.format === k ? 'on' : ''); const i = el('i');
    const vw = k === 'orig' ? (ST.media.videoWidth || 16) : w, vh = k === 'orig' ? (ST.media.videoHeight || 9) : h;
    const s = 26 / Math.max(vw, vh); i.style.width = Math.round(vw * s) + 'px'; i.style.height = Math.round(vh * s) + 'px';
    b.append(i, el('span', '', k === 'orig' ? 'Original' : `${k} ${label}`.replace(' Reels', '').replace(' Post', '').replace(' Square', '').replace(' Wide', '')));
    b.title = label;
    b.addEventListener('click', () => { ST.P.format = k; saveSoon(); sizeCanvas(); renderSide(); frame(); });
    f.append(b);
  }
  const shapeAt = side.childNodes.length;
  side.append(f);
  side.append(el('p', 'hint', ST.P.format === '9:16' ? 'Vertical, for Reels and Stories.' : ST.P.format === '4:5' ? 'For Instagram posts.' : ST.P.format === '1:1' ? 'Square.' : ST.P.format === '16:9' ? 'Wide, for YouTube.' : 'As it was filmed.'));
  if (ST.take.kind === 'video') {
    side.append(seg([['fill', 'Fill the frame'], ['fit', 'Show it all']], ST.P.fit || 'fill', (v) => { ST.P.fit = v; saveSoon(); frame(); renderSide(); }));
    if (ST.P.fit !== 'fit') side.append(el('p', 'hint', 'Drag the video to choose the part on show.'));
  }
  const tr = sec('Trim');
  tr.append(el('p', 'hint', `From ${fmt2(ST.P.trim.a)} to ${fmt2(ST.P.trim.b)} (${fmt(ST.P.trim.b - ST.P.trim.a)}). Drag the yellow ends on the timeline, or:`));
  const row = el('div', 'st-pair');
  const a = el('button', 'btn small', 'Start at the red line'), bb = el('button', 'btn small', 'End at the red line');
  a.addEventListener('click', () => { ST.P.trim.a = clamp(nowT(), 0, ST.P.trim.b - 0.5); saveSoon(); renderTimeline(); renderSide(); });
  bb.addEventListener('click', () => { ST.P.trim.b = clamp(nowT(), ST.P.trim.a + 0.5, ST.dur); saveSoon(); renderTimeline(); renderSide(); });
  row.append(a, bb); tr.append(row);
  if (ST.P.trim.a > 0.01 || ST.P.trim.b < ST.dur - 0.01) { const all = el('button', 'btn small ghost', 'Keep it all'); all.addEventListener('click', () => { ST.P.trim = { a: 0, b: ST.dur }; saveSoon(); renderTimeline(); renderSide(); }); tr.append(all); }
  if (part === 'shape') return;
  if (part === 'trim') { while (side.childNodes.length > shapeAt) side.lastChild.remove(); tr.querySelector('.ctl-head')?.remove(); }
  side.append(tr);
}

// =====================================================================
// What the video shows: the whole long line, to wipe away by hand what should not be in it (a mark
// of the line above, a page number, a smudge) and to bring back what was wiped. One finger paints;
// two fingers move along and closer; the little line under it shows where you are.
// =====================================================================
// The line of music looked over once, just after it is chosen: where each bar is (and put right by
// hand), and what is shown of it (anything wiped away). Two views of the same line, a switch between
// them; Done, and the Studio goes on with it. (Later, to look again, the score is chosen again.)
function reviewLine(o, then) {
  const rv = { review: true, then, go: (v) => (v === 'clean' ? openEraser(o, rv) : openBars(o, rv)) };
  openBars(o, rv);
}
// (later, from the score panel: the same two views, for the line as it is now; Done goes back to the
// Studio — the bars left as they were keep their times, as when the bars are edited)
function checkLine(o) {
  pause();
  reviewLine(o, () => { saveSoon(); renderSide(); renderTimeline(); frame(); });
}
const reviewSwitch = (rv, now, save) => seg([['bars', 'Bars'], ['clean', 'Clean']], now, (v) => { if (v === now) return; save(); rv.go(v); });
async function openEraser(o, rv = null) {
  pause();
  const box = $('#stEraser'); box.textContent = ''; box.hidden = false;
  busy('Getting the line ready…', '', 0.4);
  let orig;
  try { orig = await buildStrip(o); } catch (e) { console.warn(e); busy(null); box.hidden = true; D.toast('The line could not be opened.'); return; }
  busy(null);
  const H = orig.canvas.height, W = orig.canvas.width;
  const work = document.createElement('canvas'); work.width = W; work.height = H;
  const strokes = (o.erase || []).map((k) => ({ m: k.m, r: k.r, p: k.p.slice() }));
  const rebuild = () => { const g = work.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(orig.canvas, 0, 0); g.globalCompositeOperation = 'source-over'; for (const k of strokes) paintStroke(work, k, orig.canvas); };
  rebuild();
  const E = { mode: 'e', size: 'm', s: 1, ox: 0 };
  const R = { s: 0.022, m: 0.055, l: 0.11 };
  // the bar
  const top = el('div', 'st-er-top');
  const cancel = el('button', 'btn small ghost', 'Cancel');
  const title = el('b', '', 'What the video shows');
  const undo = el('button', 'icon-btn'); undo.innerHTML = '<svg><use href="#i-undo"/></svg>'; undo.setAttribute('aria-label', 'Undo');
  const done = el('button', 'btn small primary', 'Done');
  top.append(cancel, title, undo, done);
  const keep = () => {
    o.erase = strokes.filter((k) => k.p.length >= 2);
    const old = ST.strips.get(o.id); if (old) { old.canvas.width = 0; if (old.mask) old.mask.width = 0; }
    ST.strips.set(o.id, { canvas: work, mask: inkMask(work), tinted: new Map(), k: orig.k });
  };
  if (rv) { cancel.hidden = true; top.replaceChild(reviewSwitch(rv, 'clean', () => { keep(); close2(); saveSoon(); frame(); }), title); }
  const view = el('div', 'st-er-view'); const vc = el('canvas'); const ring = el('div', 'st-er-ring'); ring.hidden = true; view.append(vc, ring);
  const map = el('div', 'st-er-map'); const mc = el('canvas'); const win = el('div', 'st-er-win'); map.append(mc, win);
  const HINT = 'Paint over the line of music to wipe away · Slide above or below it to move along · Two fingers to zoom';
  const hint = el('p', 'st-er-hint', HINT);
  const tools = el('div', 'st-er-tools');
  // (a third way: Delete bars — tap a bar, it is chosen; Delete takes it out of the line and the video)
  const delBtn = el('button', 'btn small danger', 'Delete bar'); delBtn.hidden = true;
  const undoDel = el('button', 'btn small ghost', 'Bring back the bars deleted'); undoDel.hidden = !canUndoDelete(o);
  const setMode = (v) => {
    E.mode = v; E.bar = null; tools.replaceChild(modeSeg(), tools.firstChild);
    const bars = v === 'b'; tools.children[1].hidden = bars; allBack.hidden = bars; delBtn.hidden = true;
    hint.textContent = bars ? 'Tap a bar, then Delete bar: it is gone from the line and from the video.' : HINT;
    // (the whole line in view: easier to find the bars to delete)
    E.s = bars ? sLow() : sMin(); clampView();
    draw();
  };
  const modeSeg = () => seg([['e', 'Wipe away'], ['r', 'Bring back'], ['b', 'Delete bars']], E.mode, setMode);
  const sizeSeg = () => seg([['s', 'Fine'], ['m', 'Medium'], ['l', 'Broad']], E.size, (v) => { E.size = v; tools.replaceChild(sizeSeg(), tools.children[1]); });
  const allBack = el('button', 'btn small ghost', 'Bring it all back');
  tools.append(modeSeg(), sizeSeg(), allBack, delBtn, undoDel);
  box.append(top, view, map, hint, tools);
  if (rv) box.insertBefore(el('p', 'st-er-hint st-review-lead', 'Clean the line for the video: wipe away anything that should not be in it. Bars, to check them again.'), hint);
  const dpr = Math.min(2, devicePixelRatio || 1);
  let VW = 0, VH = 0;
  const fit = () => { const r = view.getBoundingClientRect(); VW = r.width; VH = r.height; vc.width = Math.round(VW * dpr); vc.height = Math.round(VH * dpr); vc.style.width = VW + 'px'; vc.style.height = VH + 'px'; };
  const room = () => (VH < 240 ? 0.6 : 0.78);
  const sMin = () => Math.min((VH * room()) / H, VW / Math.min(W, H * 2.2)) * 0.98;
  // (never so close that the line fills the whole height: above and below it, one finger moves along)
  const sMax = () => Math.max(sMin(), Math.min(sMin() * 8, (VH * room()) / H));
  // (deleting bars: further out — five bars or more in view, the whole line when it fits)
  const sLow = () => (E.mode === 'b' ? Math.min(sMin(), Math.max((VW / W) * 0.98, VW / ((W / Math.max(1, o.layout.bars.length)) * 6))) : sMin());
  const clampView = () => { E.s = clamp(E.s, sLow(), sMax()); const vis = VW / E.s; E.ox = W <= vis ? (W - vis) / 2 : clamp(E.ox, 0, W - vis); };
  const oy = () => (VH - H * E.s) / 2;
  const draw = () => {
    const g = vc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = getComputedStyle(view).backgroundColor || '#ddd'; g.fillRect(0, 0, vc.width, vc.height);
    g.setTransform(E.s * dpr, 0, 0, E.s * dpr, -E.ox * E.s * dpr, oy() * dpr);
    g.imageSmoothingQuality = 'high'; g.drawImage(work, 0, 0);
    // (where the bars begin: the line is easier to find one's way along)
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(0,0,0,0.45)'; g.font = `600 ${11 * dpr}px ${css('--font-num') || 'system-ui'}`;
    o.layout.bars.forEach((b, k) => { const x = (b.x0 * (orig.k || 1) - E.ox) * E.s; if (x > -20 && x < VW) g.fillText(String(k + 1), (x + 3) * dpr, (oy() + 12) * dpr); });
    // (the bar chosen to delete)
    if (E.mode === 'b' && E.bar != null && o.layout.bars[E.bar]) {
      const b = o.layout.bars[E.bar], kk = orig.k || 1, xa = (b.x0 * kk - E.ox) * E.s, xb = (b.x1 * kk - E.ox) * E.s;
      g.fillStyle = 'rgba(214,48,49,0.16)'; g.fillRect(xa * dpr, oy() * dpr, (xb - xa) * dpr, H * E.s * dpr);
      g.strokeStyle = 'rgba(214,48,49,0.9)'; g.lineWidth = 2 * dpr; g.strokeRect(xa * dpr, oy() * dpr, (xb - xa) * dpr, H * E.s * dpr);
    }
    const mr = map.getBoundingClientRect(); const vis = VW / E.s;
    win.style.left = (Math.max(0, E.ox) / W * mr.width) + 'px'; win.style.width = Math.min(mr.width, vis / W * mr.width) + 'px';
  };
  const drawMap = () => { const r = map.getBoundingClientRect(); mc.width = Math.round(r.width * dpr); mc.height = Math.round(r.height * dpr); const g = mc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, mc.width, mc.height); const k = Math.min(mc.width / W, mc.height / H); g.drawImage(work, 0, (mc.height - H * k) / 2 + 0, W * k, H * k); g.globalCompositeOperation = 'source-over'; if (k * W < mc.width) { /* fills from the left */ } };
  fit(); E.s = sMin(); E.ox = 0; clampView(); draw(); drawMap();
  // painting and moving
  const P = new Map(); let g2 = null, cur = null, pan = null;
  const toStrip = (cx, cy) => { const r = view.getBoundingClientRect(); return [((cx - r.left) / E.s + E.ox) / H, ((cy - r.top - oy()) / E.s) / H]; };
  const showRing = (cx, cy) => { const r = view.getBoundingClientRect(); const d = R[E.size] * H * E.s * 2; ring.hidden = false; ring.style.left = (cx - r.left) + 'px'; ring.style.top = (cy - r.top) + 'px'; ring.style.width = ring.style.height = d + 'px'; ring.style.borderColor = E.mode === 'e' ? 'var(--rec)' : 'var(--good)'; };
  view.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch {}
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 2) {
      // (a stroke only just started becomes the start of a move)
      if (cur && cur.p.length <= 8) { strokes.pop(); rebuild(); draw(); }
      cur = null; pan = null; ring.hidden = true;
      const [a, b] = [...P.values()]; g2 = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx0: (a.x + b.x) / 2, s0: E.s, ox0: E.ox }; return;
    }
    if (P.size > 2) return;
    // (a finger above or below the line of music moves along it; on the line, it paints)
    { const r = view.getBoundingClientRect(), y0 = r.top + oy(), y1 = y0 + H * E.s;
      if (e.clientY < y0 || e.clientY > y1) { pan = { x: e.clientX, ox0: E.ox }; cur = null; return; } }
    pan = null;
    const [x, y] = toStrip(e.clientX, e.clientY);
    if (E.mode === 'b') {
      const lx = (x * H) / (orig.k || 1), k = o.layout.bars.findIndex((b) => lx >= b.x0 && lx < b.x1);
      E.bar = k >= 0 ? k : null; delBtn.hidden = E.bar == null || o.layout.bars.length < 2; if (E.bar != null) delBtn.textContent = `Delete bar ${E.bar + 1}`; draw(); return;
    }
    cur = { m: E.mode, r: R[E.size], p: [+x.toFixed(4), +y.toFixed(4)] }; strokes.push(cur);
    paintStroke(work, cur, orig.canvas); draw(); showRing(e.clientX, e.clientY);
  });
  view.addEventListener('pointermove', (e) => {
    const p = P.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') showRing(e.clientX, e.clientY); return; }
    p.x = e.clientX; p.y = e.clientY;
    if (g2 && P.size >= 2) {
      const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2;
      const r = view.getBoundingClientRect(); const fx = g2.cx0 - r.left;
      const sx = g2.ox0 + fx / g2.s0;   // (the point under the fingers at the start stays under them)
      E.s = g2.s0 * (d / g2.d0); clampView(); E.ox = sx - (cx - r.left) / E.s; clampView();
      onceAFrame('er', draw); return;
    }
    if (pan && P.size === 1) { E.ox = pan.ox0 - (e.clientX - pan.x) / E.s; clampView(); onceAFrame('er', draw); return; }
    if (!cur) return;
    const [x, y] = toStrip(e.clientX, e.clientY);
    const lx = cur.p[cur.p.length - 2], ly = cur.p[cur.p.length - 1];
    if (Math.hypot(x - lx, y - ly) < cur.r * 0.15) return;
    const seg2 = { m: cur.m, r: cur.r, p: [lx, ly, +x.toFixed(4), +y.toFixed(4)] };
    cur.p.push(+x.toFixed(4), +y.toFixed(4));
    paintStroke(work, seg2, orig.canvas); showRing(e.clientX, e.clientY); onceAFrame('er', draw);
  });
  const up = (e) => { P.delete(e.pointerId); if (P.size < 2) g2 = null; if (!P.size) { if (cur) drawMap(); cur = null; pan = null; if (e.pointerType !== 'mouse') ring.hidden = true; } };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) { const r = view.getBoundingClientRect(); const sx = E.ox + (e.clientX - r.left) / E.s; E.s *= Math.exp(-e.deltaY * 0.01); clampView(); E.ox = sx - (e.clientX - r.left) / E.s; } else E.ox += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / E.s; clampView(); onceAFrame('er', draw); }, { passive: false });
  // the little line: where you are along it; drag or tap to go there
  const goMap = (cx) => { const r = map.getBoundingClientRect(); E.ox = ((cx - r.left) / r.width) * W - VW / E.s / 2; clampView(); onceAFrame('er', draw); };
  let mapDown = false;
  map.addEventListener('pointerdown', (e) => { mapDown = true; try { map.setPointerCapture(e.pointerId); } catch {} goMap(e.clientX); });
  map.addEventListener('pointermove', (e) => { if (mapDown) goMap(e.clientX); });
  map.addEventListener('pointerup', () => { mapDown = false; }); map.addEventListener('pointercancel', () => { mapDown = false; });
  undo.addEventListener('click', () => { if (!strokes.length) return; strokes.pop(); rebuild(); draw(); drawMap(); });
  const again = async (fn) => {
    o.erase = strokes.filter((k) => k.p.length >= 2);
    busy('Deleting…', '', 0.4); let ok = false;
    try { ok = await fn(); } catch (err) { console.warn('delete bars', err); }
    busy(null); close2(); work.width = work.height = 0;
    if (!ok) D.toast('That could not be done.');
    await openEraser(o, rv); if (ST.eraser && ST.eraser.setMode) ST.eraser.setMode('b');
  };
  delBtn.addEventListener('click', () => { if (E.bar == null) return; const k = E.bar; again(() => deleteBars(o, [k])); });
  undoDel.addEventListener('click', () => again(() => undoDelete(o)));
  allBack.addEventListener('click', () => { strokes.length = 0; rebuild(); draw(); drawMap(); });
  const ro = new ResizeObserver(() => { fit(); clampView(); draw(); drawMap(); }); ro.observe(view);
  ST.eraser = { view: E, H, oy, strokes, clampView, setMode };
  const close2 = () => { ro.disconnect(); box.hidden = true; box.textContent = ''; orig.canvas.width = orig.canvas.height = 0; if (orig.mask) orig.mask.width = 0; };
  cancel.addEventListener('click', () => { work.width = work.height = 0; close2(); });
  done.addEventListener('click', () => {
    keep();
    close2(); saveSoon(); frame(); renderSide();
    if (rv) { rv.then(); return; }
    D.toast(o.erase.length ? 'The video shows the line as you left it.' : 'The line is shown as it was read.', 2200);
  });
}

// =====================================================================
// Bars deleted: gone from the line itself — its picture, its bars, its notes and its times. The line as
// it is (cleaned by hand too) is cut where those bars were and the rest joined up; it is then a picture
// of its own, the bars after them moved along. (A bar at the start keeps the clef, key and time before
// it.) Each deletion can be undone while the Studio is open.
// =====================================================================
export async function deleteBars(o, ks) {
  const L = o.layout, n = L.bars.length;
  ks = [...new Set(ks)].filter((k) => k >= 0 && k < n).sort((a, b) => a - b);
  if (!ks.length || ks.length >= n) return false;
  const raw = await buildStripRaw(o);
  if (o.erase && o.erase.length) { try { applyErase(raw, o.erase); } catch (e) { console.warn('erase', e); } }
  const K = raw.k || 1, src = raw.canvas, sp = L.sp || 10;
  // the stretches cut away (in the line's measure)
  const head0 = L.segs[0] && L.segs[0].head !== undefined ? L.segs[0].head : null;
  const firstOfSeg = (k) => k === 0 || L.bars[k - 1].seg !== L.bars[k].seg;
  const lastOfSeg = (k) => k === n - 1 || L.bars[k + 1].seg !== L.bars[k].seg;
  let cut = ks.map((k) => {
    const b = L.bars[k]; let a = b.x0, z = b.x1;
    if (firstOfSeg(k)) {
      // (the first bar of the first line: its clef, key and time stay; the bar after it goes on from there)
      if (b.seg === 0) {
        // (the first note or rest of the bar: the clef, key and time are before it. Where the clef and
        // key end is known, a time signature just after them stays too)
        const xs = [...(L.notes || []), ...(L.rests || []), ...(L.events || [])].filter((q) => q.bar === k).map((q) => q.x);
        const first = xs.length ? Math.min(...xs) - sp * 1.2 : a + sp * 9;
        a = head0 !== null ? Math.max(a, head0, Math.min(first, head0 + sp * 3)) : Math.max(a, Math.min(first, a + sp * 12));
      }
      if (!lastOfSeg(k)) z = Math.min(b.x1 + sp * 0.25, L.bars[k + 1].x1 - sp);   // (and its barline too)
    } else if (lastOfSeg(k)) a = b.x0 + sp * 0.25;                                // (the barline before it stays: the end)
    return [a, Math.max(a, z), firstOfSeg(k), k];
  }).filter(([a, z]) => z - a > 0.5).sort((p, q) => p[0] - q[0]);
  const mg = []; for (const c of cut) { const m = mg[mg.length - 1]; if (m && c[0] <= m[1] + 0.5) { m[1] = Math.max(m[1], c[1]); m[3] = c[3]; } else mg.push([...c]); }
  // (bars deleted at the start of a line piece: the barline after the last of them goes too — the
  // music after the clef starts without one)
  for (const m of mg) if (m[2] && !lastOfSeg(m[3])) m[1] = Math.max(m[1], Math.min(L.bars[m[3]].x1 + sp * 0.25, L.bars[m[3] + 1].x1 - sp));
  cut = mg.map(([a, z]) => [a, z]);
  const gone = (x) => { let d = 0; for (const [a, z] of cut) { if (x >= z) d += z - a; else if (x > a) d += x - a; } return d; };
  const fx = (x) => (x - gone(x)) * K;
  // the new picture
  const W0 = src.width, H0 = src.height, cutPx = cut.reduce((t, [a, z]) => t + (z - a) * K, 0);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W0 - cutPx)); c.height = H0;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  let from = 0, at = 0;
  for (const [a, z] of [...cut, [W0 / K, W0 / K]]) {
    const x0 = Math.round(from * K), x1 = Math.round(Math.min(W0, a * K));
    if (x1 > x0) { g.drawImage(src, x0, 0, x1 - x0, H0, at, 0, x1 - x0, H0); at += x1 - x0; }
    from = z;
  }
  src.width = src.height = 0; if (raw.mask) raw.mask.width = 0;
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  c.width = c.height = 0;
  if (!blob) return false;
  // the bars, notes and line pieces moved along (in the new picture's own pixels)
  const keep = L.bars.map((b, k) => !ks.includes(k)), newIdx = []; let m = 0; keep.forEach((v, k) => { newIdx[k] = v ? m++ : -1; });
  const segIdx = [], segs = [];
  L.segs.forEach((q, i) => {
    const a = fx(q.sx), z = fx(q.sx + q.w);
    if (z - a < 1 || !L.bars.some((b, k) => keep[k] && b.seg === i)) { segIdx[i] = -1; return; }
    segIdx[i] = segs.length;
    const dy = (q.dy ?? (L.height - q.h) / 2) * K;
    segs.push({ x: a, y: dy, w: z - a, h: q.h * K, sx: a, staff: q.staff * K, dy, ...(q.head !== undefined && i === 0 ? { head: fx(q.head) } : {}) });
  });
  const bars = L.bars.filter((b, k) => keep[k]).map((b) => ({ ...b, x0: fx(b.x0), x1: fx(b.x1), seg: Math.max(0, segIdx[b.seg]) }));
  // (the first bar of each line piece begins where the piece does: the first line's clef, key and time
  // go with its first bar, as when it was read)
  bars.forEach((q, k) => { if (k === 0 || bars[k - 1].seg !== q.seg) { const sg = segs[q.seg]; if (sg) q.x0 = Math.min(q.x0, sg.sx); } });
  const mv = (list) => (list || []).filter((q) => q.bar >= 0 && keep[q.bar]).map((q) => ({ ...q, bar: newIdx[q.bar], x: fx(q.x) }));
  // (what to bring back on Undo)
  (ST.delUndo ||= new Map());
  const st0 = ST.delUndo.get(o.id) || []; st0.push({ img: o.img, layout: L, erase: o.erase, times: o.times && o.times.slice(), knots: o.knots && o.knots.map((q) => q.map((p) => p.slice())), synced: o.synced }); ST.delUndo.set(o.id, st0);
  const nl = { segs, bars, notes: mv(L.notes), events: mv(L.events), rests: mv(L.rests), width: fx(L.width), height: L.height * K, sp: sp * K, clef: L.clef, key: L.key, staffsN: L.staffsN, v: 1 };
  // the times: each bar kept keeps its start; a bar deleted at the end takes its end with it
  if (o.times && o.times.length === n + 1) {
    const T = o.times.slice();
    for (const k of [...ks].reverse()) { if (k === T.length - 2 && ks.length) T.splice(k + 1, 1); else T.splice(k, 1); }
    o.times = T;
  } else o.times = evenTimes(bars.length);
  if (o.knots && o.knots.length === n) o.knots = o.knots.filter((q, k) => keep[k]);
  o.img = blob; o.layout = nl; o.erase = []; delete o.show;
  if (ST.tapFromFor === o.id) ST.tapFrom = null;
  await refreshLine(o);
  return true;
}
// Undo the last bars deleted on a line
export async function undoDelete(o) {
  const st0 = ST.delUndo && ST.delUndo.get(o.id); if (!st0 || !st0.length) return false;
  const u = st0.pop();
  o.img = u.img; o.layout = u.layout; o.erase = u.erase; o.times = u.times; o.knots = u.knots; o.synced = u.synced;
  await refreshLine(o);
  return true;
}
const canUndoDelete = (o) => !!(ST.delUndo && (ST.delUndo.get(o.id) || []).length);
async function refreshLine(o) {
  const old = ST.strips.get(o.id); if (old) { dropMips(old); old.canvas.width = 0; if (old.mask) old.mask.width = 0; ST.strips.delete(o.id); }
  await prepareOverlay(o);
  ST.selBar = null; ST._joint = null;
  saveSoon(); renderSide(); renderTimeline(); frame();
}

// =====================================================================
// The bars: where each one is on the line (when one was missed, or seen where there is none)
// =====================================================================
// The bars changed by hand: the new bars (each its start and end on the line, and the line of music it
// is on) take the times of the old ones wherever they stand where they were; a new barline gets the
// moment the music passed that place; a barline taken away leaves that moment in the bar (the line still
// moves through it as it did). The notes go with the bar they are now in.
export function rebar(o, nb) {
  const L = o.layout, ob = L.bars, T = o.times, ok = o.knots;
  const same = (p, q) => p.seg === q.seg && Math.abs(p.x0 - q.x0) < 0.5 && Math.abs(p.x1 - q.x1) < 0.5;
  // (the music's place against its time in an old bar: through the notes heard in it, when there are)
  const pts = (k) => [[0, 0], ...((ok && ok[k]) || []), [1, 1]];
  const timeAt = (x, seg) => {
    let k = ob.findIndex((b) => b.seg === seg && x >= b.x0 - 0.5 && x <= b.x1 + 0.5);
    if (k < 0) { let best = Infinity; ob.forEach((b, i) => { const d = (b.seg === seg ? 0 : 1e6) + Math.min(Math.abs(x - b.x0), Math.abs(x - b.x1)); if (d < best) { best = d; k = i; } }); }
    const b = ob[k], fx = clamp((x - b.x0) / Math.max(1, b.x1 - b.x0), 0, 1), P = pts(k);
    let ft = fx;
    for (let i = 1; i < P.length; i++) if (fx <= P[i][1]) { const [t0, x0] = P[i - 1], [t1, x1] = P[i]; ft = t0 + ((fx - x0) / Math.max(1e-6, x1 - x0)) * (t1 - t0); break; }
    return T[k] + ft * (T[k + 1] - T[k]);
  };
  const bars = nb.map((q) => { const old = ob.find((b) => same(b, q)); return old ? { ...old } : { x0: q.x0, x1: q.x1, seg: q.seg, rests: 0, restFirst: false }; });
  const barOf = (x) => { let k = bars.findIndex((b) => x >= b.x0 - 0.5 && x < b.x1); if (k < 0) { let best = Infinity; bars.forEach((b, i) => { const d = Math.min(Math.abs(x - b.x0), Math.abs(x - b.x1)); if (d < best) { best = d; k = i; } }); } return k; };
  const notes = L.notes.map((n) => ({ ...n, bar: barOf(n.x) }));
  const events = (L.events || []).map((e) => ({ ...e, bar: barOf(e.x) }));
  // (a new bar begins with a rest when nothing is played in its first part)
  bars.forEach((b, k) => { if (ob.some((p) => same(p, b))) return; const ns = notes.filter((n) => n.bar === k); const first = ns.length ? Math.min(...ns.map((n) => n.x)) : Infinity; b.restFirst = first > b.x0 + (b.x1 - b.x0) * 0.4; b.rests = ns.length ? 0 : 1; });
  let times = null, knots = null;
  if (T && T.length === ob.length + 1 && o.synced !== 'even') {
    times = bars.map((b) => timeAt(b.x0, b.seg)); times.push(timeAt(bars[bars.length - 1].x1, bars[bars.length - 1].seg));
    for (let i = 1; i < times.length; i++) if (times[i] <= times[i - 1] + 0.02) times[i] = times[i - 1] + 0.02;
    // the way through each bar: the old one's where the bar is the same; else every place known inside
    // it (notes heard, a barline taken away), as parts of the new bar
    const abs = [];
    ob.forEach((b, k) => { if (k > 0) abs.push({ t: T[k], x: b.x0, seg: b.seg }); for (const [ft, fx] of (ok && ok[k]) || []) abs.push({ t: T[k] + ft * (T[k + 1] - T[k]), x: b.x0 + fx * (b.x1 - b.x0), seg: b.seg }); });
    knots = bars.map((b, k) => {
      const old = ob.findIndex((p) => same(p, b)); if (old >= 0) return ((ok && ok[old]) || []).map((q) => q.slice());
      const T0 = times[k], T1 = times[k + 1], out = []; let lt = 0, lx = 0;
      for (const p of abs.filter((p) => p.seg === b.seg && p.x > b.x0 + 0.5 && p.x < b.x1 - 0.5).sort((p, q) => p.x - q.x)) {
        const ft = (p.t - T0) / Math.max(0.01, T1 - T0), fx = (p.x - b.x0) / Math.max(1, b.x1 - b.x0);
        if (ft > lt + 0.01 && fx > lx + 0.01 && ft < 0.99 && fx < 0.99) { out.push([+ft.toFixed(4), +fx.toFixed(4)]); lt = ft; lx = fx; }
      }
      return out;
    });
  }
  return { bars, notes, events, times, knots };
}
// what was read at first, kept the first time the bars are changed (to go back to it)
function barsRead(o) { return o.layout.bars0 || o.layout.bars; }
// The bars on the line, to put right: every barline shown over the music. A tap where a bar begins
// adds one (it finds the barline printed there), a line is dragged to where it belongs, a tap on a
// line chooses it and it can be taken away. One finger elsewhere moves along the line, two fingers
// move and come closer.
async function openBars(o, rv = null) {
  pause();
  const box = $('#stEraser'); box.textContent = ''; box.hidden = false; box.classList.add('bars');
  let strip = ST.strips.get(o.id), own = false;
  if (!strip) {
    busy('Getting the line ready…', '', 0.4);
    try { strip = await buildStrip(o); own = true; } catch (e) { console.warn(e); busy(null); box.hidden = true; D.toast('The line could not be opened.'); return; }
    busy(null);
  }
  const L = o.layout, sp = L.sp || 10, K = strip.k || 1, src = strip.canvas, W = src.width, H = src.height;
  const minW = sp * 0.9;
  const copy = (bs) => bs.map((b) => ({ x0: b.x0, x1: b.x1, seg: b.seg, ...(b.mm ? { mm: b.mm } : {}) }));
  const read = copy(barsRead(o)), start = copy(L.bars);
  let B = copy(L.bars); const hist = [];
  const key = (bs) => bs.map((b) => `${b.seg}:${Math.round(b.x0)}-${Math.round(b.x1)}`).join(',');
  let sel = -1;   // (the line chosen: the one after bar sel)
  let popG = null;   // (a rest of several bars whose count is being changed)
  // the bar over everything
  const top = el('div', 'st-er-top');
  const cancel = el('button', 'btn small ghost', 'Cancel');
  const title = el('b', '', 'Bars');
  const undo = el('button', 'icon-btn'); undo.innerHTML = '<svg><use href="#i-undo"/></svg>'; undo.setAttribute('aria-label', 'Undo');
  const done = el('button', 'btn small primary', 'Done');
  top.append(cancel, title, undo, done);
  // (two layers: the music, drawn again only when the view moves; over it the barlines and numbers,
  // drawn again with the finger, so a line dragged follows it smoothly)
  const view = el('div', 'st-er-view st-bars-view'); const bgc = el('canvas'), vc = el('canvas');
  const rm = el('button', 'st-bars-rm', 'Remove'); rm.hidden = true; rm.setAttribute('aria-label', 'Remove this barline');
  // (a rest of several bars: how many, one less or one more)
  const pop = el('div', 'st-bars-pop'); pop.hidden = true;
  const pMinus = el('button', 'icon-btn', '−'), pN = el('b', ''), pPlus = el('button', 'icon-btn', '+');
  pMinus.setAttribute('aria-label', 'One bar fewer'); pPlus.setAttribute('aria-label', 'One bar more');
  pop.append(pMinus, pN, pPlus);
  view.append(bgc, vc, rm, pop);
  const map = el('div', 'st-er-map'); const mc = el('canvas'); const win = el('div', 'st-er-win'); map.append(mc, win);
  // (how it works, in one short line under the music; it says what a tap does next)
  const hint = el('p', 'st-er-hint st-bars-hint');
  const HINT = { none: 'Tap the music to add a barline · Tap a line to choose it · Drag a line to move it', sel: 'Remove takes this barline away · Drag it to move it · Tap elsewhere to add one' };
  hint.textContent = HINT.none;
  const foot = el('div', 'st-er-tools st-bars-foot');
  const count = el('span', 'st-bars-count');
  const asRead = el('button', 'btn small ghost', 'Back to as read');
  foot.append(count, asRead);
  box.append(top, view, map, hint, foot);
  if (rv) box.insertBefore(el('p', 'st-er-hint st-review-lead', 'Check where each bar begins: each has its number. Then Clean, to wipe away what should not be in the video.'), hint);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const E = { s: 1, ox: 0 }; let VW = 0, VH = 0;
  let bgKey = '';
  const fit = () => { const r = view.getBoundingClientRect(); VW = r.width; VH = r.height; for (const c of [bgc, vc]) { c.width = Math.round(VW * dpr); c.height = Math.round(VH * dpr); c.style.width = VW + 'px'; c.style.height = VH + 'px'; } bgKey = ''; };
  // (the music at half, a quarter… of its size, made once when needed: far out, a smaller copy is
  // drawn, quicker and smoother than the whole line scaled down every time)
  const mips = [src];
  const mip = (l) => { while (mips.length <= l) { const a = mips[mips.length - 1], c = document.createElement('canvas'); c.width = Math.max(1, Math.round(a.width / 2)); c.height = Math.max(1, Math.round(a.height / 2)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, c.height); mips.push(c); } return mips[l]; };
  // (closest: the line as high as the view; farthest: a staff space still a few pixels; at first,
  // about four bars across, large enough to touch a line)
  const sMax = () => Math.min(VH / H, VW / Math.min(W, H * 2.2)) * 0.98 * 3;
  const sMin = () => Math.min(sMax() / 3, Math.max(5 / (sp * K), VW / W));
  const sFirst = () => clamp(VW / ((L.width / Math.max(1, B.length)) * K * (VW < 560 ? 3 : 4.2)), sMin(), sMax() / (VW < 560 ? 1.8 : 3));
  const clampView = () => { E.s = clamp(E.s, sMin(), sMax()); const vis = VW / E.s; E.ox = W <= vis ? (W - vis) / 2 : clamp(E.ox, 0, W - vis); };
  const oy = () => (VH - H * E.s) / 2;
  const sx = (x) => (x * K - E.ox) * E.s;                 // (a place on the line, on the screen)
  const lx = (cx) => { const r = view.getBoundingClientRect(); return ((cx - r.left) / E.s + E.ox) / K; };
  // (the staves of a line of music, top to bottom, in the strip's pixels)
  const rows = (seg) => { const s = L.segs[seg] || L.segs[0], dy = s.dy ?? 0; const a = (dy + s.staff) * K, b = Math.max(a + sp * 4 * K, (dy + s.h - sp * 3.6) * K); return [a, b]; };
  // (inside bars of rest counted together, a multi-bar rest: no barline is printed there, so none is
  // shown or touched; the rest shows as one bar numbered "2–3")
  const mmIn = (j) => { const a = B[j] && B[j].mm, b = B[j + 1] && B[j + 1].mm; return !!(a && b && a.n === b.n && b.i === a.i + 1); };
  const lines = () => { const out = []; for (let j = 0; j + 1 < B.length; j++) if (B[j].seg === B[j + 1].seg && !mmIn(j)) out.push(j); return out; };
  const groups = () => { const out = []; for (let k = 0; k < B.length; k++) { let e = k; while (e + 1 < B.length && mmIn(e)) e++; out.push([k, e]); k = e; } return out; };
  const accent = css('--accent') || '#3b6fd8';
  const drawBg = () => {
    const key = `${E.s}|${E.ox}|${VW}|${VH}`; if (key === bgKey) return; bgKey = key;
    const g = bgc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = getComputedStyle(view).backgroundColor || '#ddd'; g.fillRect(0, 0, bgc.width, bgc.height);
    let l = 0; while (E.s * dpr * (1 << (l + 1)) <= 1 && (src.width >> (l + 1)) > 64) l++;
    const m = mip(l), f = src.width / m.width;
    g.setTransform(E.s * dpr * f, 0, 0, E.s * dpr * f, -E.ox * E.s * dpr, oy() * dpr);
    g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0);
  };
  const draw = () => {
    drawBg();
    const g = vc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, vc.width, vc.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y0 = oy(), u = sp * K * E.s;
    // where the music's staff is on the screen, and a row above the line for the bars' numbers (never
    // over the notes)
    const fontN = css('--font-num') || 'system-ui';
    const staffTop = (seg) => y0 + rows(seg)[0] * E.s, staffBot = (seg) => y0 + rows(seg)[1] * E.s;
    const numY = E.numY = Math.max(6, Math.min(y0 - 34, staffTop(B[0] ? B[0].seg : 0) - u * 3.2 - 30));
    const selBars = sel >= 0 && sel + 1 < B.length ? [sel, sel + 1] : [];
    // the number of each bar over its middle, as plain figures (fewer when they would crowd: every
    // 2nd, 5th…); a rest of several bars: one number "2–3"; the two bars either side of the line
    // chosen: their numbers in the accent colour
    g.font = `600 15px ${fontN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; E.groupLabels = []; E.labels = [];
    const wBar = (VW / E.s) / K / Math.max(1, L.width / Math.max(1, B.length));
    const every = [1, 2, 5, 10, 20, 50].find((q) => (VW / Math.max(1, wBar)) * q >= 40) || 100;
    for (const [k0, k1] of groups()) {
      const a0 = sx(B[k0].x0), c0 = sx(B[k1].x1); if (c0 < -60 || a0 > VW + 60) continue;
      const n0 = k0 + 1, n1 = k1 + 1;
      let shown = every === 1 || n0 === 1; for (let q = n0; q <= n1 && !shown; q++) if (q % every === 0) shown = true;
      if (!shown) continue;
      const label = n1 > n0 ? `${n0}–${n1}` : String(n0);
      // (every bar keeps its number: in a narrow bar, smaller — a number left out read as a bar missing)
      let fs = 15; g.font = `600 ${fs}px ${fontN}`; let w = g.measureText(label).width;
      while (every === 1 && fs > 10 && c0 - a0 < w + 4) { fs--; g.font = `600 ${fs}px ${fontN}`; w = g.measureText(label).width; }
      const cx = clamp((a0 + c0) / 2, Math.max(a0, 0) + w / 2 + 4, Math.min(c0, VW) - w / 2 - 4);
      const on = selBars.some((k) => k >= k0 && k <= k1);
      if (on) { g.fillStyle = accent; rr(g, cx - w / 2 - 9, numY, w + 18, 24, 12); g.fill(); }
      g.fillStyle = on ? '#fff' : (css('--ink') || '#1b2240'); g.globalAlpha = on ? 1 : 0.8; g.fillText(label, cx, numY + 12.5); g.globalAlpha = 1;
      if (n1 > n0) E.groupLabels.push({ k0, k1, x0: cx - w / 2 - 12, x1: cx + w / 2 + 12 });
      E.labels.push(label);
    }
    g.textAlign = 'start'; g.textBaseline = 'alphabetic';
    // the barlines: a clear line over the printed one, through the staff, with a round handle under
    // it to drag it by (bigger when chosen)
    for (const j of lines()) {
      const x = sx(B[j].x1); if (x < -20 || x > VW + 20) continue;
      const ya = staffTop(B[j].seg) - u * 0.8, yb = staffBot(B[j].seg) + u * 0.8;
      const on = j === sel;
      g.strokeStyle = accent; g.lineWidth = on ? 3 : 2; g.globalAlpha = on ? 1 : 0.8;
      g.beginPath(); g.moveTo(x, ya); g.lineTo(x, yb); g.stroke();
      const r = on ? 9 : 6.5;
      g.beginPath(); g.arc(x, yb + r + 3, r, 0, Math.PI * 2); g.fillStyle = on ? accent : '#fff'; g.fill(); g.lineWidth = 2; g.stroke();
      g.globalAlpha = 1;
    }
    placeRm(); if (popG) placePop();
    hint.textContent = sel >= 0 ? HINT.sel : HINT.none;
    const mr = map.getBoundingClientRect(); const vis = VW / E.s;
    win.style.left = (Math.max(0, E.ox) / W * mr.width) + 'px'; win.style.width = Math.min(mr.width, vis / W * mr.width) + 'px';
    const n0 = read.length, n = B.length;
    count.textContent = n === n0 ? `${n} bars` : `${n} bars (read: ${n0})`;
    undo.disabled = !hist.length; asRead.disabled = key(B) === key(read);
  };
  const placeRm = () => {
    if (sel < 0 || sel + 1 >= B.length) { rm.hidden = true; return; }
    const x = sx(B[sel].x1), [ra] = rows(B[sel].seg), y = oy() + ra * E.s - sp * K * E.s * 0.9;
    void y; rm.hidden = !(x > 0 && x < VW); rm.style.left = x + 'px';
    // (above the bars' numbers when there is room, else under the line's grip)
    const under = oy() + rows(B[sel].seg)[1] * E.s + sp * K * E.s * 0.9 + 44;
    const below = (E.numY ?? 0) < 46 && under + 40 <= VH; rm.classList.toggle('below', below);
    rm.style.top = (below ? under : Math.max(40, (E.numY ?? 0) - 6)) + 'px';
  };
  const drawMap = () => {
    const r = map.getBoundingClientRect(); mc.width = Math.round(r.width * dpr); mc.height = Math.round(r.height * dpr);
    const g = mc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, mc.width, mc.height);
    const k = Math.min(mc.width / W, mc.height / H); g.drawImage(src, 0, (mc.height - H * k) / 2, W * k, H * k);
    g.fillStyle = accent; for (const j of lines()) g.fillRect(Math.round(B[j].x1 * K * k), 0, Math.max(1, dpr), mc.height);
  };
  const redraw = () => { draw(); drawMap(); };
  fit(); E.s = sFirst(); E.ox = 0; clampView(); redraw();
  // (where the barline printed near a place is: a dark column standing through the staves)
  let px = null;
  const snap = (x, seg) => {
    const [ra, rb] = rows(seg), r0 = Math.max(0, Math.round(ra)), r1 = Math.min(H - 1, Math.round(ra + sp * 4 * K)), nr = r1 - r0 + 1;
    // (only a printed barline right under the finger: a little under a staff space, or 10 points on the
    // screen — further off, the line stays exactly where it was put)
    const reach = Math.max(sp * 0.3, 10 / (E.s * K));
    const ext = Math.round(sp * K * 0.7), ya = Math.max(0, r0 - ext), yb = Math.min(H - 1, r1 + ext), nh = yb - ya + 1;
    const xa = Math.max(0, Math.floor((x - reach) * K)), xb = Math.min(W - 1, Math.ceil((x + reach) * K));
    if (nr < 4 || xb <= xa) return x;
    try { px = src.getContext('2d', { willReadFrequently: true }).getImageData(xa, ya, xb - xa + 1, nh); } catch { return x; }
    const w = xb - xa + 1, d = px.data; let best = -1, bx = null;
    const ink = (c, y) => { if (c < 0 || c >= w) return false; const i = (y * w + c) * 4; return d[i + 3] > 0 && d[i] < 150; };
    const col = (c, y) => ink(c, y) || ink(c - 1, y) || ink(c + 1, y);
    for (let c = 0; c < w; c++) {
      // (ink from the top line to the bottom one…)
      let n = 0; for (let y = r0 - ya; y <= r1 - ya; y++) if (col(c, y)) n++;
      if (n < nr * 0.93) continue;
      // (…and not on beyond the staff: a note's stem through the staff goes on above or below it)
      let out = 0; for (let y = 0; y < r0 - ya - 2; y++) if (ink(c, y)) out++; for (let y = r1 - ya + 3; y < nh; y++) if (ink(c, y)) out++;
      if (out > ext * 0.5) continue;
      const near = -Math.abs(xa + c - x * K);
      if (best === -1 || near > best) { best = near; bx = xa + c; }
    }
    void rb;
    let at = bx == null ? x : bx / K;
    // (where a barline was read at first, it goes back exactly there: its bar keeps its time)
    for (const b of read) if (b.seg === seg && Math.abs(b.x0 - at) < Math.max(sp * 0.25, 6 / (E.s * K))) { at = b.x0; break; }
    return at;
  };
  // (the rest of several bars from k0 to k1 made n bars, its span shared evenly)
  const setCount = (k0, k1, n) => {
    const a = B[k0].x0, z = B[k1].x1, seg = B[k0].seg, part = (z - a) / n;
    const nb = Array.from({ length: n }, (_, i) => ({ x0: a + part * i, x1: i === n - 1 ? z : a + part * (i + 1), seg, ...(n > 1 ? { mm: { n, i } } : {}) }));
    push(); B.splice(k0, k1 - k0 + 1, ...nb); popG = { k0, k1: k0 + n - 1 }; sel = -1; redraw(); placePop();
  };
  const placePop = () => {
    if (!popG || popG.k1 >= B.length) { pop.hidden = true; return; }
    const n = popG.k1 - popG.k0 + 1; pN.textContent = n === 1 ? '1 bar' : `${n} bars`; pMinus.disabled = n <= 1; pPlus.disabled = n >= 99;
    const cx = (sx(B[popG.k0].x0) + sx(B[popG.k1].x1)) / 2; pop.hidden = false;
    pop.style.left = clamp(cx, 80, VW - 80) + 'px'; pop.style.top = Math.max(8, (E.numY ?? 40) - 46) + 'px';
  };
  const openCount = (gl) => { popG = { k0: gl.k0, k1: gl.k1 }; sel = -1; draw(); placePop(); };
  pMinus.addEventListener('click', (e) => { e.stopPropagation(); if (popG && popG.k1 > popG.k0) setCount(popG.k0, popG.k1, popG.k1 - popG.k0); });
  pPlus.addEventListener('click', (e) => { e.stopPropagation(); if (popG) setCount(popG.k0, popG.k1, popG.k1 - popG.k0 + 2); });
  pop.addEventListener('pointerdown', (e) => e.stopPropagation());
  const push = () => { hist.push(copy(B)); if (hist.length > 60) hist.shift(); };
  const addAt = (x) => {
    const j = B.findIndex((b) => x > b.x0 + minW && x < b.x1 - minW);
    if (j < 0) return false;
    const b = B[j], s = snap(x, b.seg), at = s > b.x0 + minW && s < b.x1 - minW ? s : x;
    push(); B.splice(j, 1, { x0: b.x0, x1: at, seg: b.seg }, { x0: at, x1: b.x1, seg: b.seg }); sel = j; redraw(); return true;
  };
  const removeLine = (j) => { if (j < 0 || j + 1 >= B.length || B[j].seg !== B[j + 1].seg) return; push(); B.splice(j, 2, { x0: B[j].x0, x1: B[j + 1].x1, seg: B[j].seg }); sel = -1; redraw(); };
  const moveLine = (j, x) => { const lo = B[j].x0 + minW, hi = B[j + 1].x1 - minW; if (hi <= lo) return; x = clamp(x, lo, hi); B[j].x1 = B[j + 1].x0 = x; };
  // (a line is taken only by itself — a finger on it, over the staff — or by its round handle under
  // the staff: a finger sliding along the music near a line moves the music, never the line)
  const hitLine = (cx, cy, wide = false) => {
    const r = view.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; let best = -1, bd = Infinity;
    const u = sp * K * E.s, y0 = oy();
    for (const j of lines()) {
      const lxs = sx(B[j].x1), [ra, rb] = rows(B[j].seg), top = y0 + ra * E.s - u * 0.8, bot = y0 + rb * E.s + u * 0.8;
      const onHandle = Math.hypot(x - lxs, y - (bot + 12)) < 24;
      const onLine = Math.abs(x - lxs) < (wide ? 18 : 11) && y > top - 6 && y < bot + 6;
      if (!onHandle && !onLine) continue;
      const d = Math.abs(x - lxs); if (d < bd) { bd = d; best = j; }
    }
    return best;
  };
  rm.addEventListener('click', (e) => { e.stopPropagation(); removeLine(sel); });
  rm.addEventListener('pointerdown', (e) => e.stopPropagation());
  // touches
  const P = new Map(); let g2 = null, one = null;
  view.addEventListener('pointerdown', (e) => {
    if (e.target === rm) return;
    e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch {}
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 2) {
      if (one && one.drag && one.moved) { B = one.before; hist.pop(); }
      one = null;
      const [a, b] = [...P.values()]; g2 = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx0: (a.x + b.x) / 2, s0: E.s, ox0: E.ox }; redraw(); return;
    }
    if (P.size > 2) return;
    if (popG) { popG = null; pop.hidden = true; }
    const j = hitLine(e.clientX, e.clientY);
    one = { x: e.clientX, y: e.clientY, t: performance.now(), j, moved: false, ox0: E.ox, drag: j >= 0, before: null };
  });
  view.addEventListener('pointermove', (e) => {
    const p = P.get(e.pointerId); if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (g2 && P.size >= 2) {
      const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2;
      const r = view.getBoundingClientRect(); const at = g2.ox0 + (g2.cx0 - r.left) / g2.s0;
      E.s = g2.s0 * (d / g2.d0); clampView(); E.ox = at - (cx - r.left) / E.s; clampView();
      onceAFrame('bars', draw); return;
    }
    if (!one) return;
    if (!one.moved && Math.hypot(e.clientX - one.x, e.clientY - one.y) < 7) return;
    if (!one.moved) { one.moved = true; if (one.drag) { one.before = copy(B); push(); sel = one.j; } }
    if (one.drag) { moveLine(one.j, lx(e.clientX)); onceAFrame('bars', draw); }
    else { E.ox = one.ox0 - (e.clientX - one.x) / E.s; clampView(); onceAFrame('bars', draw); }
  });
  const up = (e) => {
    const had = P.has(e.pointerId); P.delete(e.pointerId); if (P.size < 2) g2 = null;
    if (!had || !one || P.size) { if (!P.size) one = null; return; }
    const u = one; one = null;
    if (e.type === 'pointercancel') { if (u.drag && u.moved) { B = u.before; hist.pop(); redraw(); } return; }
    if (u.drag && u.moved) { const j = u.j; moveLine(j, snap(B[j].x1, B[j].seg)); redraw(); return; }
    void 0;
    if (u.moved) { drawMap(); return; }
    // a tap: on a line, it is chosen (again: no longer); elsewhere, a new barline there
    // (one tap always does something: a line chosen, or a barline added there, even with another
    // line chosen; right beside a line, that line is chosen rather than a bar too thin to play)
    // (a tap on the number of a rest of several bars: how many bars it is)
    { const r = view.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top; const gl = (E.groupLabels || []).find((q) => tx > q.x0 && tx < q.x1 && ty > (E.numY ?? 0) - 8 && ty < (E.numY ?? 0) + 32); if (gl) { openCount(gl); return; } }
    // (only a tap on the line of music itself chooses or adds a line: above or below it, nothing
    // happens but a line chosen let go)
    { const r = view.getBoundingClientRect(), ty = e.clientY - r.top, u2 = sp * K * E.s, sg = (B.find((b) => lx(e.clientX) >= b.x0 && lx(e.clientX) <= b.x1) || B[0] || {}).seg ?? 0, [ra, rb] = rows(sg);
      if (u.j < 0 && (ty < oy() + ra * E.s - u2 * 1.2 || ty > oy() + rb * E.s + u2 * 1.2)) { if (sel >= 0) { sel = -1; draw(); } return; } }
    const jt = u.j >= 0 ? u.j : hitLine(e.clientX, e.clientY, true);
    if (jt >= 0) { sel = sel === jt ? -1 : jt; draw(); return; }
    const x = lx(e.clientX);
    if (addAt(x)) return;
    const near = lines().find((j) => Math.abs(B[j].x1 - x) <= minW + 1);
    if (near != null) { sel = near; draw(); return; }
    if (sel >= 0) { sel = -1; draw(); return; }
    view.classList.remove('nope'); void view.offsetWidth; view.classList.add('nope');
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey) { const r = view.getBoundingClientRect(); const at = E.ox + (e.clientX - r.left) / E.s; E.s *= Math.exp(-e.deltaY * 0.01); clampView(); E.ox = at - (e.clientX - r.left) / E.s; } else E.ox += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / E.s; clampView(); onceAFrame('bars', draw); }, { passive: false });
  const goMap = (cx) => { const r = map.getBoundingClientRect(); E.ox = ((cx - r.left) / r.width) * W - VW / E.s / 2; clampView(); onceAFrame('bars', draw); };
  let mapDown = false;
  map.addEventListener('pointerdown', (e) => { mapDown = true; try { map.setPointerCapture(e.pointerId); } catch {} goMap(e.clientX); });
  map.addEventListener('pointermove', (e) => { if (mapDown) goMap(e.clientX); });
  map.addEventListener('pointerup', () => { mapDown = false; }); map.addEventListener('pointercancel', () => { mapDown = false; });
  undo.addEventListener('click', () => { if (!hist.length) return; B = hist.pop(); sel = -1; popG = null; pop.hidden = true; redraw(); });
  asRead.addEventListener('click', () => { if (key(B) === key(read)) return; push(); B = copy(read); sel = -1; redraw(); });
  // (keys: Delete takes the chosen line away, the arrows move it a little)
  const onKey = (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close2(); }
    else if (sel >= 0 && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); removeLine(sel); }
    else if (sel >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); push(); moveLine(sel, B[sel].x1 + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? sp : 1) / (E.s * K)); redraw(); }
  };
  document.addEventListener('keydown', onKey, true);
  const ro = new ResizeObserver(() => { fit(); clampView(); redraw(); }); ro.observe(view);
  const close2 = () => { document.removeEventListener('keydown', onKey, true); ro.disconnect(); box.hidden = true; box.textContent = ''; box.classList.remove('bars'); if (own) { src.width = src.height = 0; if (strip.mask) strip.mask.width = 0; } };
  cancel.addEventListener('click', close2);
  const keepBars = () => { const changed = key(B) !== key(start); close2(); if (changed) applyBars(o, B); return changed; };
  if (rv) { cancel.hidden = true; top.replaceChild(reviewSwitch(rv, 'bars', () => { keepBars(); }), title); }
  done.addEventListener('click', () => {
    const changed = keepBars();
    if (rv) { rv.then(); return; }
    if (!changed) return;
    D.toast(`${B.length} bars now. The times of the bars you left as they were are kept.`, 2600);
  });
  ST.barsEditor = { get bars() { return B; }, view: E, rows, oy, addAt, removeLine, moveLine, snap, lines, sx,
    center: (j) => { const b = B[clamp(j, 0, B.length - 1)]; E.ox = b.x1 * K - VW / E.s / 2; clampView(); draw(); }, choose: (j) => { sel = j; draw(); }, px: () => sp * K * E.s };
}
// the new bars taken into the line: for the line of music and its timing
export function applyBars(o, nb) {
  const L = o.layout, r = rebar(o, nb);
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  const key = (bs) => bs.map((b) => `${b.seg}:${Math.round(b.x0 * 10)}-${Math.round(b.x1 * 10)}`).join(',');
  // (the first change: what was read is kept, the bars and their timing, to go back to it whole)
  if (!L.bars0) { L.bars0 = L.bars.map((b) => ({ ...b })); L.read0 = { notes: L.notes, events: L.events, times: o.times && o.times.slice(), knots: o.knots && o.knots.map((k) => k.map((q) => q.slice())) }; }
  const back = key(nb) === key(L.bars0) && L.read0 && same(o.times, L.timed);
  if (back) {
    L.bars = L.bars0.map((b) => ({ ...b })); L.notes = L.read0.notes; L.events = L.read0.events;
    o.times = L.read0.times ? L.read0.times.slice() : evenTimes(L.bars.length); o.knots = L.read0.knots ? L.read0.knots.map((k) => k.map((q) => q.slice())) : null;
  } else {
    L.bars = r.bars; L.notes = r.notes; L.events = r.events;
    if (r.times) { o.times = r.times; o.knots = r.knots; }
    else { o.times = evenTimes(r.bars.length); o.knots = null; }
  }
  // (the timing as these bars left it: if it is not changed since, going back to the bars as read
  // gives back their times as they were)
  L.timed = o.times.slice();
  o.perView = Math.min(o.perView || 2, Math.max(1, r.bars.length));
  // (the bars kept on the video: still within the line's bars)
  if (Array.isArray(o.show)) { const n2 = L.bars.length; if (o.show[0] > n2 - 1) delete o.show; else o.show = [o.show[0], Math.min(o.show[1], n2 - 1)]; }
  ST.selBar = null; ST._joint = null; if (ST.tapFromFor === o.id) ST.tapFrom = null;
  saveSoon(); renderSide(); renderTimeline(); frame();
}

// =====================================================================
// Images
// =====================================================================
async function addImage(file) {
  const o = { id: uid(), kind: 'image', img: file, size: 0.4, pos: { x: 0.5, y: 0.2 }, opacity: 1, round: true, fade: true, t0: ST.media.currentTime, t1: Math.min(ST.P.trim.b, ST.media.currentTime + 4) };
  ST.P.overlays.push(o); await prepareOverlay(o); ST.sel = { id: o.id }; ST.tab = 'image';
  saveSoon(); renderSide(); renderTimeline(); frame();
}

// =====================================================================
// Export: plays the edit once and records it (real time)
// =====================================================================
async function exportVideo() {
  if (videoOutNative()) {
    try { if (await exportNative()) return; }
    catch (err) { console.error(err); try { D.log && D.log('studio export (native): ' + (err && err.message)); } catch {} }
    if (ST.exportCancelled) { ST.exportCancelled = false; return; }
    // (once more the same way, simpler: the old way, played and recorded, could come out without
    // its sound on the iPad)
    try { if (await exportNative({ noOver: true })) return; }
    catch (err) { console.error(err); try { D.log && D.log('studio export (native, again): ' + (err && err.message)); } catch {} }
    if (ST.exportCancelled) { ST.exportCancelled = false; return; }
    // (if it could not be made that way, it is made the old way: played once and recorded)
  }
  return exportRealtime();
}
async function exportRealtime() {
  pause();
  const [W, H] = outSize();
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const ctx = getCtx();
  const a = ST.P.trim.a, b = ST.P.trim.b, total = b - a;
  // the sound: the recording with the room and level chosen
  const dest = ctx.createMediaStreamDestination();
  let src = null, mediaSrc = null;
  if (ST.pcm) {
    const i0 = Math.floor(a * ST.sr), i1 = Math.min(ST.pcm.length, Math.ceil(b * ST.sr));
    const part = ST.pcm.subarray(i0, i1);
    const buf = ctx.createBuffer(1, Math.max(1, part.length), ST.sr); buf.copyToChannel(part, 0);
    src = ctx.createBufferSource(); src.buffer = buf;
    const level = ctx.createGain(); const pk = peakOf(part); level.gain.value = ST.P.sound.level !== false && pk > 0.001 ? Math.min(8, 0.89 / pk) : 1;
    src.connect(level);
    level.connect(dest);
    const room = ROOMS[ST.P.sound.room];
    if (room) { const conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, room); const wet = ctx.createGain(); wet.gain.value = (ST.P.sound.wet ?? 0.18) * 0.9; level.connect(conv).connect(wet).connect(dest); }
  } else if (ST.take.kind === 'video') {
    try { /* (a video's sound can be taken only once: kept for the next video made) */ mediaSrc = ST.media._src && ST.media._src.context === ctx ? ST.media._src : (ST.media._src = ctx.createMediaElementSource(ST.media)); try { mediaSrc.disconnect(); } catch {} mediaSrc.connect(dest); mediaSrc.connect(ctx.destination); } catch { /* no sound */ }
  }
  const stream = canvas.captureStream(30);
  for (const t of dest.stream.getAudioTracks()) stream.addTrack(t);
  const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  let rec;
  try { rec = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: W * H > 1.5e6 ? 10_000_000 : 6_000_000, audioBitsPerSecond: 192_000 }); }
  catch (err) { D.toast('Video export needs iPadOS 15 or newer.'); return; }
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  let cancelled = false;
  ST.busyCancel = () => { cancelled = true; try { rec.stop(); } catch {} ST.media.pause(); };
  ST.exporting = true; lsStop();
  busy('Making the video…', 'It plays once while it is recorded.', 0);
  const done = new Promise((res) => { rec.onstop = res; });
  ST.media.muted = !!src;
  ST.media.currentTime = a;
  await new Promise((r) => { ST.media.onseeked = () => { ST.media.onseeked = null; r(); }; setTimeout(r, 1500); });
  rec.start(500);
  const t0 = ctx.currentTime + 0.15;
  if (src) src.start(t0);
  await new Promise((r) => setTimeout(r, 150));
  if (ST.take.kind === 'video') ST.media.play().catch(() => {});
  const audioOnly = ST.take.kind !== 'video';
  await new Promise((resolve) => {
    const tick = () => {
      if (cancelled) { resolve(); return; }
      const t = audioOnly ? a + (ctx.currentTime - t0) : ST.media.currentTime;
      // keep the video in step with the sound
      if (!audioOnly && src && Math.abs(ST.media.currentTime - (a + ctx.currentTime - t0)) > 0.12) ST.media.currentTime = a + ctx.currentTime - t0;
      if (audioOnly) try { ST.media.currentTime = t; } catch {}
      drawFrame(g, W, H, t, true);
      busy('Making the video…', `${fmt(t - a)} of ${fmt(total)}`, clamp((t - a) / total, 0, 1));
      if (t >= b - 0.02) { resolve(); return; }
      requestAnimationFrame(tick);
    };
    tick();
  });
  try { rec.stop(); } catch {}
  await done;
  ST.media.pause(); ST.media.muted = false; ST.exporting = false;
  if (src) try { src.stop(); } catch {}
  if (mediaSrc) try { mediaSrc.disconnect(); mediaSrc.connect(ctx.destination); } catch {}   // (the video heard again in Studio)
  busy(null);
  if (cancelled) { D.toast('Export cancelled.'); return; }
  const blob = new Blob(chunks, { type: (type || 'video/mp4').split(';')[0] });
  if (blob.size < 5000) { D.toast('The video could not be made.'); return; }
  await keepExport(blob, a, b, total);
}
// the finished video: kept in Recordings, then shared
// The finished video goes where it is sent; it is kept in Recordings only when asked for (the
// recording itself already keeps its score in Studio: no second copy of the video every time).
async function keepExport(blob, a, b, total, { share = true, keep = false } = {}) {
  const save = async () => {
    const id = uid();
    const take = { id, kind: 'video', mime: blob.type, scoreId: ST.take.scoreId, page: ST.take.page, name: (ST.take.name || 'Video') + ' · Studio', created: Date.now(), mirror: false, fav: false, thumb: await videoThumb(blob) };
    await db.put('files', { id: 'video:' + id, data: blob });
    if (ST.pcm) {
      const part = ST.pcm.slice(Math.floor(a * ST.sr), Math.min(ST.pcm.length, Math.ceil(b * ST.sr)));
      take.sr = ST.sr; take.dur = part.length / ST.sr; take.peaks = computePeaks(part); take.peak = peakOf(part); take.pcm = true;
      await db.put('files', { id: 'audio:' + id, data: part });
    } else { take.pcm = false; take.dur = total; }
    await db.put('takes', take);
    D.onSaved && D.onSaved(take);
    D.toast('Kept in Recordings.', 2500);
    return take;
  };
  ST.lastExport = { blob, save };
  const ext = blob.type.includes('webm') ? '.webm' : '.mp4';
  if (share) shareChooser(blob, (ST.take.name || 'Studio').replace(/[\\/:*?"<>|]+/g, '') + ' · Studio' + ext, save);
  return keep ? save() : null;
}

// ---------- Export in the app: every picture drawn here, the film made by iOS ----------
// Nothing is played in real time: each picture of the video is drawn exactly (the video's own frame
// at that moment, the score over it) and handed to iOS, which makes the film at the video's own frame
// rate and a high quality, with the original sound (or the one Studio makes with its room). Never a
// picture dropped because the iPad was busy, and the video is only made smaller once.
const videoOutNative = () => !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.standVideoOut && (window.standCaps || {}).videoOut);
const OUTQ = new Map();   // id -> { evs: [], wake }
window.standVideoOutEvent = (ev) => { const q = ev && OUTQ.get(ev.id); if (!q) return; q.evs.push(ev); if (q.wake) { const w = q.wake; q.wake = null; w(); } };
async function outNext(id, types, ms = 120000) {
  const q = OUTQ.get(id); const t0 = Date.now();
  for (;;) {
    const k = q.evs.findIndex((e) => e.type === 'error' || types.includes(e.type));
    if (k >= 0) { const ev = q.evs.splice(k, 1)[0]; if (ev.type === 'error') throw new Error(ev.message || 'export'); return ev; }
    if (Date.now() - t0 > ms) throw new Error('no answer from iOS (' + types.join('/') + ')');
    await new Promise((r) => { q.wake = r; setTimeout(r, 1000); });
  }
}
// (a picture from a canvas; when iOS is short of memory toBlob gives nothing, so the slower way is tried)
const encodeCanvas = (c, type, q) => new Promise((res) => { try { c.toBlob((b) => { if (b) return res(b); try { res(c.toDataURL(type, q)); } catch (e) { res(null); } }, type, q); } catch (e) { res(null); } });
const toB64 = (blob) => typeof blob === 'string' ? Promise.resolve(blob.split(',')[1] || '') : !blob ? Promise.reject(new Error('the picture could not be made (memory)')) : new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
// Several frames made into PNGs at once, each on a core of its own (pngworker.js); where the web view
// cannot (no OffscreenCanvas in a worker), null: one at a time on the page, as before.
function pngPool() {
  try {
    if (!(globalThis.__pngPool ?? 1) || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined' || !OffscreenCanvas.prototype.convertToBlob) return null;
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    const ws = Array.from({ length: n }, () => new Worker(new URL('./pngworker.js', import.meta.url)));
    const wait = new Map(); let seq = 0, rr = 0;
    for (const w of ws) w.onmessage = (e) => { const p = wait.get(e.data.id); if (!p) return; wait.delete(e.data.id); if (e.data.error) p.rej(new Error(e.data.error)); else p.res(e.data.data); };
    return {
      n,
      // (a copy of the canvas as it is now, handed on; the canvas can be drawn again at once)
      async png(canvas) { const bmp = await createImageBitmap(canvas); const id = ++seq; const w = ws[rr++ % n]; return new Promise((res, rej) => { wait.set(id, { res, rej }); w.postMessage({ id, bmp }, [bmp]); }); },
      end() { for (const w of ws) w.terminate(); for (const p of wait.values()) p.rej(new Error('stopped')); wait.clear(); },
    };
  } catch { return null; }
}
// a file handed to iOS in pieces (never whole in one message)
async function outUpload(id, op, blob, name) {
  const post = (m) => window.webkit.messageHandlers.standVideoOut.postMessage({ op, id, ...m });
  post({ part: 'begin', name }); await outNext(id, ['chunk']);
  const CH = 3 << 20;
  for (let o = 0; o < blob.size; o += CH) { post({ part: 'chunk', data: await toB64(blob.slice(o, o + CH)) }); await outNext(id, ['chunk']); }
  post({ part: 'end' });
  return op === 'src' ? outNext(id, ['src']) : outNext(id, ['chunk']);
}
// the sound as Studio makes it (level and room), worked out at once, not in real time
async function studioSound(a, b, { wetOnly = false } = {}) {
  const sr = ST.sr, i0 = Math.floor(a * sr), i1 = Math.min(ST.pcm.length, Math.ceil(b * sr));
  const part = ST.pcm.subarray(i0, i1);
  const room = ROOMS[ST.P.sound.room];
  const tail = room ? Math.round(sr * 2) : 0;
  const oc = new OfflineAudioContext(2, Math.max(1, part.length + tail), sr);
  const buf = oc.createBuffer(1, Math.max(1, part.length), sr); buf.copyToChannel(part, 0);
  const src = oc.createBufferSource(); src.buffer = buf;
  const level = oc.createGain(); const pk = peakOf(part); level.gain.value = ST.P.sound.level !== false && pk > 0.001 ? Math.min(8, 0.89 / pk) : 1;
  src.connect(level); if (!wetOnly) level.connect(oc.destination);
  if (room) { const conv = oc.createConvolver(); conv.buffer = makeImpulse(oc, room); const wet = oc.createGain(); wet.gain.value = (ST.P.sound.wet ?? 0.18) * 0.9; level.connect(conv).connect(wet).connect(oc.destination); }
  src.start(0);
  const out = await oc.startRendering();
  const n = part.length;   // (as long as the pictures)
  return encodeWav([out.getChannelData(0).subarray(0, n), out.getChannelData(1).subarray(0, n)], sr);
}
// Where on the picture what Studio draws over the video can be, over the whole part (a few moments
// looked at; a picture placed over it may be anywhere): only that part is made for each frame.
function overBox(W, H, a, b) {
  const P = ST.P; if (!P.overlays.length) return { x: 0, y: 0, w: 2, h: 2 };
  if (P.overlays.some((o) => o.kind === 'image' || !o.layout)) return { x: 0, y: 0, w: W, h: H };
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  globalThis.__studioOverlaysOnly = true;
  try {
    for (let k = 0; k <= 6; k++) {
      const t = a + ((b - a) * k) / 6;
      for (const o of P.overlays) o._box = null;
      drawFrame(g, W, H, t, true);
      for (const o of P.overlays) { const q = o._box; if (!q) { x0 = 0; y0 = 0; x1 = W; y1 = H; continue; } x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h); }
    }
  } finally { globalThis.__studioOverlaysOnly = false; c.width = c.height = 0; }
  if (!isFinite(x0)) return { x: 0, y: 0, w: W, h: H };
  // (room for the soft shadow round it)
  const m = Math.round(Math.max(W, H) * 0.04);
  x0 = Math.max(0, Math.floor(x0 - m)); y0 = Math.max(0, Math.floor(y0 - m)); x1 = Math.min(W, Math.ceil(x1 + m)); y1 = Math.min(H, Math.ceil(y1 + m));
  return { x: x0, y: y0, w: Math.max(2, x1 - x0), h: Math.max(2, y1 - y0) };
}
async function exportNative({ share = true, noOver = false } = {}) {
  pause();
  const [W, H] = outSize();
  const a = ST.P.trim.a, b = ST.P.trim.b, total = b - a;
  const id = 'x' + uid();
  OUTQ.set(id, { evs: [], wake: null });
  const post = (m) => window.webkit.messageHandlers.standVideoOut.postMessage({ id, ...m });
  let cancelled = false; ST.exportCancelled = false;
  ST.busyCancel = () => { cancelled = true; ST.exportCancelled = true; try { post({ op: 'cancel' }); } catch {} try { ST.media.pause(); } catch {} };
  ST.exporting = true; lsStop();
  busy('Making the video…', 'Getting the video ready.', 0);
  const isVideo = ST.take.kind === 'video';
  try {
    // the original video goes to iOS first: its frame rate, and its own sound
    let fps = 30, srcInfo = null;
    post({ op: 'begin', w: W, h: H, fps: 30 });
    await outNext(id, ['ready']);
    if (isVideo) {
      const vf = await db.get('files', 'video:' + ST.take.id);
      if (vf && vf.path) { post({ op: 'src', part: 'path', path: vf.path }); srcInfo = await outNext(id, ['src']); }
      else if (vf && vf.data) srcInfo = await outUpload(id, 'src', vf.data, ST.take.mime && /mp4/.test(ST.take.mime) ? 'v.mp4' : 'v.mov');
      // (the video's own frame rate, wherever it is kept: a video kept as a file of the app was made at 30)
      if (srcInfo && srcInfo.fps > 1) fps = Math.max(24, Math.min(60, Math.round(srcInfo.fps)));
    }
    if (cancelled) return false;
    // (the film at the video's own frame rate)
    if (fps !== 30) { post({ op: 'set', fps }); await outNext(id, ['ready']); }
    // the sound: the original as it is (only made louder when Studio levels it), unless a room is
    // added: then the one Studio makes
    let audio = 'none', gain = 1;
    const room = ROOMS[ST.P.sound.room];
    if (isVideo && srcInfo && srcInfo.hasAudio && (!room || (ST.pcm && total <= 240))) {
      // the original sound as it is (both sides, its own quality); a room is added over it
      audio = room ? 'mix' : 'src';
      if (ST.P.sound.level !== false && ST.pcm) { const i0 = Math.floor(a * ST.sr), i1 = Math.min(ST.pcm.length, Math.ceil(b * ST.sr)); const pk = peakOf(ST.pcm.subarray(i0, i1)); gain = pk > 0.001 ? Math.min(8, 0.89 / pk) : 1; }
      if (room) { busy('Making the video…', 'Making the sound.', 0.01); await outUpload(id, 'wav', await studioSound(a, b, { wetOnly: true })); }
    } else if (ST.pcm) {
      busy('Making the video…', 'Making the sound.', 0.01);
      await outUpload(id, 'wav', await studioSound(a, b));
      audio = 'wav';
    } else if (isVideo && srcInfo && srcInfo.hasAudio) {
      // (a room chosen but no sound of the recording kept to make it with: the video's own sound, as
      // it is — never a film without sound)
      audio = 'src';
    }
    if (cancelled) return false;
    // Over the original video itself: only what Studio draws over it is made here (see-through), and
    // iOS lays that on the original, at the original's own size — the video is never drawn again, so
    // it keeps all its quality (and nothing has to be looked for in it: much quicker too).
    let outW = W, outH = H, overUsed = false;
    const SEEKS = {}, t0 = performance.now(); let tDraw = 0, tJpg = 0, tSeek = 0;
    const canOver = !noOver && !globalThis.__noOver && isVideo && srcInfo && srcInfo.w > 0 && srcInfo.h > 0 && (window.standCaps || {}).videoOver
      && ST.P.fit !== 'fit' && (!ST.P.look || isNeutral(ST.P.look)) && !ST.take.mirror;
    let sent = 0;
    if (canOver) {
      const vw = srcInfo.w, vh = srcInfo.h, orig = ST.P.format === 'orig';
      const c0 = Math.max(W / vw, H / vh);
      const cw = orig ? vw : Math.min(vw, W / c0), ch = orig ? vh : Math.min(vh, H / c0);
      const px = ST.P.pan ? ST.P.pan.x : 0.5, py = ST.P.pan ? ST.P.pan.y : 0.5;
      const cx = (vw - cw) * px, cy = (vh - ch) * py;
      const q = Math.min(1, 3840 / Math.max(cw, ch));
      const Wo = Math.max(16, Math.round((cw * q) / 2) * 2), Ho = Math.max(16, Math.round((ch * q) / 2) * 2);
      // (the music moves 30 times a second at most: a film at 60 has each of its pictures twice)
      const ofps = Math.min(fps, globalThis.__overFps ?? 30);
      post({ op: 'over', a, b, fps: ofps, w: Wo, h: Ho, crop: [cx, cy, cw, ch] });
      let ready = true;
      try { await outNext(id, ['ready']); } catch (e) { ready = false; console.warn('over', e); }
      if (ready) {
        try {
          // (only the part of the picture the music and pictures can be in, at the film's own sharpness)
          // (where it goes on the film, in the film's own pixels; drawn no sharper than half again the
          // size it is shown at in Studio — iOS lays it on at the film's size — and each frame made into
          // its picture side by side with the next ones, on the other cores)
          const box = overBox(W, H, a, b), sc = Wo / W, scd = Math.min(sc, globalThis.__overScale ?? 1.5);
          const oc = document.createElement('canvas'); oc.width = Math.max(2, Math.round(box.w * scd)); oc.height = Math.max(2, Math.round(box.h * scd));
          const og = oc.getContext('2d');
          const rect = [box.x * sc, box.y * sc, box.w * sc, box.h * sc];
          const N = Math.max(1, Math.ceil(total * ofps - 1e-6));
          const t0o = performance.now();
          const pool = pngPool();
          let pend = null; const queue = [];
          const sendOne = async (q) => {
            const data = await q.data;
            if (pend) await pend;
            if (cancelled) return;
            post({ op: 'oframe', i: q.i, t: q.t - a, data, rect });
            pend = outNext(id, ['ack'], 180000); pend.catch(() => {});   // (looked at below; a failure is not left unseen)
            sent++;
          };
          try {
            for (let i = 0; i < N; i++) {
              if (cancelled) return false;
              const t = a + i / ofps;
              globalThis.__studioOverlaysOnly = true;
              try { og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, oc.width, oc.height); og.setTransform(scd, 0, 0, scd, -box.x * scd, -box.y * scd); drawFrame(og, W, H, t, true); }
              finally { globalThis.__studioOverlaysOnly = false; og.setTransform(1, 0, 0, 1, 0, 0); }
              const data = pool ? pool.png(oc) : toB64(await encodeCanvas(oc, 'image/png'));
              data.catch(() => {});
              queue.push({ i, t, data });
              // (as many on their way as there are cores making them; sent to iOS in order)
              while (queue.length > (pool ? pool.n + 1 : 0)) await sendOne(queue.shift());
              if (cancelled) return false;
              if (i % 6 === 0) {
                const f = clamp((t - a) / Math.max(0.01, total), 0, 1), left = f > 0.03 ? ((performance.now() - t0o) / f) * (1 - f) / 1000 : null;
                busy('Making the video…', `${fmt(t - a)} of ${fmt(total)}` + (left ? ` · about ${fmt(left)} left` : ''), 0.03 + 0.92 * f);
              }
            }
            while (queue.length) await sendOne(queue.shift());
          } finally { if (pool) pool.end(); }
          if (cancelled) return false;
          if (pend) await pend;
          outW = Wo; outH = Ho; overUsed = true;
        } catch (e) {
          // (anything wrong on the way: made the other way, picture by picture)
          if (cancelled) return false;
          console.warn('over failed', e);
          try { post({ op: 'cancel' }); } catch {}
          ST.exporting = false; OUTQ.delete(id);
          return exportNative({ share, noOver: true });
        }
      }
    }
    if (!overUsed) {
    // every picture, drawn exactly at its moment
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const m = ST.media;
    const N = Math.max(1, Math.round(total * fps));
    const seekTo = (t) => new Promise((res) => {
      let ok = false; const done = (how) => { if (ok) return; ok = true; SEEKS[how] = (SEEKS[how] || 0) + 1; res(); };
      // (the picture shown from i/fps to (i+1)/fps: asking for its middle never lands on the one before)
      if (m.requestVideoFrameCallback) m.requestVideoFrameCallback(() => done('frame'));
      m.addEventListener('seeked', () => setTimeout(() => done('seeked'), m.requestVideoFrameCallback ? 120 : 30), { once: true });
      m.currentTime = t; setTimeout(() => done('late'), 3000);
    });
    let pending = null;
    let skipped = 0, rate = 0.5;
    const progress = (tt) => {
      const f = clamp((tt - a) / Math.max(0.01, total), 0, 1), left = f > 0.03 ? ((performance.now() - t0) / f) * (1 - f) / 1000 : null;
      busy('Making the video…', `${fmt(tt - a)} of ${fmt(total)}` + (left ? ` · about ${fmt(left)} left` : ''), 0.03 + 0.92 * f);
    };
    // one picture to iOS, in order (with its moment in the video, so the film keeps the video's own timing)
    let chain = Promise.resolve();
    const hand = (jpgP, t) => { const k = sent++; chain = chain.then(async () => {
      const data = await toB64(await jpgP);
      if (pending) await pending;
      if (cancelled) return;
      post({ op: 'frame', i: k, t: t - a, data });
      pending = outNext(id, ['ack'], 60000); pending.catch(() => {});   // (a refused picture is told by the next one's wait, never left unheard)
    }); return chain; };
    if (isVideo && m.requestVideoFrameCallback) {
      // The video plays (silently) and stops at each of its pictures: it is drawn the moment it is
      // shown, and the video goes on to the next. Every picture once, at its own time, without
      // looking for each one (much faster than seeking). A picture the iPad still let pass is looked
      // for and drawn before going on, so none is ever missing.
      await seekTo(a);
      m.muted = true; m.playbackRate = rate = 1;
      let last = null, inFlight = 0, drain = null;
      const doFrame = (t) => {
        const q = performance.now();
        drawFrame(g, W, H, t, true);
        tDraw += performance.now() - q;
        const jp = encodeCanvas(canvas, 'image/jpeg', 0.97);
        inFlight++;
        hand(jp, t).catch(() => {}).then(() => { inFlight--; if (drain && inFlight < 3) { const d = drain; drain = null; d(); } });
        if (sent % 6 === 0) progress(t);
      };
      // (the first picture: the one shown at the start of the part)
      doFrame(a); last = a;
      await new Promise((resolve, reject) => {
        let over = false;
        const finish = () => { if (over) return; over = true; m.pause(); document.removeEventListener('visibilitychange', wake); resolve(); };
        const wake = () => { if (!document.hidden && !over && m.paused && !busyNow) m.play().catch(() => {}); };
        let busyNow = false;
        document.addEventListener('visibilitychange', wake);
        const onFrame = async (now, md) => {
          if (over) return;
          m.pause(); busyNow = true;
          try {
            if (cancelled) { finish(); return; }
            const t = md.mediaTime;
            if (t >= b - 0.25 / fps) { finish(); return; }
            if (t >= a - 0.5 / fps && (last === null || t > last + 0.001)) {
              if (last !== null && t - last > 1.6 / fps) {
                // (pictures passed by unseen: each looked for in turn, then back to this one)
                const n = Math.round((t - last) * fps) - 1;
                for (let k = 1; k <= n && !cancelled; k++) { const tt = last + (k * (t - last)) / (n + 1); await seekTo(tt + 0.3 / fps); doFrame(tt); skipped++; }
                await seekTo(t + 0.3 / fps);
              }
              doFrame(t); last = t;
              // (never more than a few pictures waiting for iOS: the video waits for them)
              if (inFlight >= 6) await new Promise((r) => { drain = r; });
            }
            busyNow = false;
            if (cancelled) { finish(); return; }
            m.requestVideoFrameCallback(onFrame);
            if (!document.hidden) m.play().catch((e) => { if (e && e.name === 'AbortError') return; over = true; reject(e); });
          } catch (e) { over = true; reject(e); }
        };
        m.requestVideoFrameCallback(onFrame);
        m.addEventListener('ended', finish, { once: true });
        m.play().catch((e) => { if (e && e.name === 'AbortError') return; reject(e); });   // (stopped by our own pause at a picture: not a failure)
      });
      m.playbackRate = 1; m.muted = false;
      await chain;
      if (cancelled) return false;
      SEEKS.playback = sent; SEEKS.skipped = skipped;
    } else {
      // (no way to see each picture as it is shown: each one looked for in turn, or a recording
      // without pictures)
      for (let i = 0; i < N; i++) {
        if (cancelled) return false;
        const t = a + i / fps;
        let q = performance.now();
        if (isVideo) await seekTo(Math.min(b - 0.001, t + 0.5 / fps));
        tSeek += performance.now() - q; q = performance.now();
        drawFrame(g, W, H, t, true);
        tDraw += performance.now() - q;
        await hand(encodeCanvas(canvas, 'image/jpeg', 0.97), t);
        if (i % 5 === 0) progress(t);
      }
    }
    if (pending) await pending;
    }
    busy('Making the video…', 'Putting the sound in.', 0.96);
    post({ op: 'end', audio, a, b, gain, dur: total });
    const done = await outNext(id, ['done'], 600000);
    const res = await fetch(done.path); if (!res.ok) throw new Error('the film is missing');
    const blob = new Blob([await res.blob()], { type: 'video/mp4' });
    try { window.webkit.messageHandlers.standDone.postMessage({ path: done.path }); } catch {}
    busy(null);
    window.__studioExport = { w: outW, h: outH, over: overUsed, fps, frames: sent, size: blob.size, audio, seeks: SEEKS, ms: { seek: Math.round(tSeek), draw: Math.round(tDraw), jpg: Math.round(tJpg), all: Math.round(performance.now() - t0) } };
    await keepExport(blob, a, b, total, { share });
    return true;
  } finally {
    ST.exporting = false; OUTQ.delete(id);
    if (cancelled) { busy(null); D.toast('Export cancelled.'); }
  }
}
// Where the finished video goes: straight to one of the apps people post in (the video is put in
// Photos and that app opens), or anywhere else with the usual share sheet.
// (plain symbols in the app's own style, not the apps' logos)
const SOCIAL = [
  ['instagram', 'Instagram', 'Reels and posts · 9:16 or 4:5', '<path d="M12 19s-6.5-4-6.5-8.6A3.6 3.6 0 0 1 12 8.4a3.6 3.6 0 0 1 6.5 2c0 4.6-6.5 8.6-6.5 8.6z"/>'],
  ['tiktok', 'TikTok', 'Upright · 9:16', '<circle cx="8.5" cy="17" r="2.5"/><path d="M11 17V5l7 2v3"/>'],
  ['youtube', 'YouTube', 'Shorts 9:16 · videos 16:9', '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4"/>'],
  ['facebook', 'Facebook', 'Any shape', '<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="10" r="2.4"/><path d="M15 14.2a4.5 4.5 0 0 1 5.5 4.8"/>'],
  ['whatsapp', 'WhatsApp', 'To a person or a group', '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16h0.5A2.5 2.5 0 0 1 5 13.5z"/>'],
];
export function shareChooser(blob, name, save = null) {
  const native = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.standShare);
  const wrap = el('div', 'st-busy st-share'); const card = el('div', 'st-busy-card');
  card.append(el('b', '', 'Share your video'), el('span', 'hint', 'Send it to:'));
  const grid = el('div', 'st-share-grid');
  const go = (to) => { wrap.remove(); D.shareBlob(blob, name, to); };
  if (native) for (const [k, label, tip, svg] of SOCIAL) {
    const b = el('button', 'st-share-btn');
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`;
    b.append(el('span', 'st-share-name', label), el('span', 'st-share-tip', tip));
    b.addEventListener('click', () => go(k)); grid.append(b);
  }
  const more = el('button', 'st-share-btn');
  more.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M6 11v8h12v-8"/></svg>';
  more.append(el('span', 'st-share-name', 'Other apps'), el('span', 'st-share-tip', 'Messages, Mail, Files, AirDrop…'));
  more.addEventListener('click', () => go('')); grid.append(more);
  const close = el('button', 'btn small', 'Not now'); close.addEventListener('click', () => wrap.remove());
  const row = el('div', 'st-share-row');
  if (save) { const keepB = el('button', 'btn small', 'Keep a copy in Recordings'); keepB.addEventListener('click', async () => { keepB.disabled = true; await save(); keepB.textContent = 'Kept in Recordings'; }); row.append(keepB); }
  row.append(close);
  card.append(grid, row); wrap.append(card);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  $('#studio').append(wrap);
}

// =====================================================================
// Busy card
// =====================================================================
function busy(title, text, f) {
  const b = $('#stBusy');
  if (title === null) { b.hidden = true; ST.busyCancel = null; return; }
  // (a step of work cancelled a moment ago telling its progress: the card stays away)
  if (b.hidden && f > 0 && performance.now() - (ST.busyHeld || 0) < 4000 && !ST.busyCancel) return;
  b.hidden = false; $('#stBusyTitle').textContent = title; $('#stBusyText').textContent = text || '';
  $('#stBusyBar').style.width = Math.round((f || 0) * 100) + '%';
}

function wire() {
  if (!$('#studio')) return;
  $('#stBack').addEventListener('click', close);
  $('#stPlay').addEventListener('click', () => (ST.playing ? pause() : play()));
  // the Tap ball: tap along at once, from the bar playing now (from the start when the bars were never
  // set, or when it is at the first bar); the bars before it stay as they are
  $('#stTapGo').addEventListener('click', () => {
    const o = selLine(); if (!o || !o.layout || !o.layout.bars.length || ST.tapping) return;
    const n = o.layout.bars.length, set = o.times && o.synced !== 'even';
    const cur = o === scoreOv() ? TL.curB : (o.times ? barAt(o, nowT()).b : -1);
    const k = set && cur > 0 && cur < n ? cur : 0;
    ST.tapFrom = k; ST.tapFromFor = o.id; startTap(o, k);
  });
  $('#stEmptyAdd').addEventListener('click', () => addScore());
  for (const b of $('#stTabs').querySelectorAll('button')) b.addEventListener('click', () => { if (ST.tapping) return; if (b.dataset.tab !== 'image' && b.dataset.tab !== 'score') { const o = selected(); if (o && o.kind === 'image') ST.sel = null; } openTab(b.dataset.tab); frame(); });
  $('#stTapStop').addEventListener('click', () => finishTap());
  $('#stImageInput').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) addImage(f); });
  $('#stExport').addEventListener('click', exportVideo);
  $('#stTap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tap(e); });
  // (the Tap ball, and the ball you tap while tapping: big, over the picture, in its bottom right-hand
  // corner — where the thumb is, nothing of the timeline under it)
  { const stg = $('#stStage'); stg.append($('#stTapGo'), $('#stTap')); $('#stTapGo').addEventListener('pointerdown', (e) => e.stopPropagation()); }
  // (at the touch itself, not the click after it: while the video is being made Stand is busy, and the
  // click came late or not at all — Cancel seemed to do nothing and the card came back)
  const cancelBusy = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } const f = ST.busyCancel; busy(null); ST.busyHeld = performance.now(); if (f) f(); };
  $('#stBusyCancel').addEventListener('pointerdown', cancelBusy);
  $('#stBusyCancel').addEventListener('click', (e) => { if (performance.now() - (ST.busyHeld || 0) > 800) cancelBusy(e); });
  wireTimeline(); wireStage();
  window.addEventListener('resize', () => { if (!$('#studio').hidden && ST.media) { if (!sheetMode() && !ST.tab) ST.tab = 'score'; sizeCanvas(); renderSide(); renderTimeline(); frame(); } });
  document.addEventListener('keydown', (e) => {
    if ($('#studio').hidden || e.target.matches('input, select, textarea') || e.target.isContentEditable) return;
    if (e.key === ' ') { e.preventDefault(); if (ST.tapping) tap(e); else ST.playing ? pause() : play(); }
    if (e.key === 'Escape' && ST.tapping) finishTap();
    // (the arrows: a tenth of a second along, with shift a second)
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ST.tapping && !e.target.closest('.st-panel')) { e.preventDefault(); if (ST.playing) pause(); seek(nowT() + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1)); }
  });
}
export const _studio = ST;
export const _followSalience = (...a) => followSalience(...a);
export const _posAt = (o, t) => posAt(o, t);
export const _alignChords = (e, o) => alignChords(e, o);
// (for the tests: a score put on the video without the picker)
export async function _addScoreFrom(canvas, opt = {}) {
  if (globalThis.__studioGlyphs === 0) { delete canvas.glyphs; delete canvas.vec; }
  const A = await analyseBands(canvas, canvas.bands);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  const o = { id: uid(), kind: 'score', title: 'Score', src: {}, img: blob, look: 'paper', ink: '#ffffff', mode: 'scroll', band: true, perView: 2, size: 0.96, pos: { x: 0.5, y: 0.78 }, opacity: 1, highlight: true, layout: stripLayout(A, canvas.width, canvas.height, canvas), times: null, synced: 'even' };
  o.times = evenTimes(o.layout.bars.length);
  putScore(o, !!opt.second);
  await prepareOverlay(o); ST.sel = { id: o.id }; stackLines(); renderSide(); renderTimeline(); frame();
  return o;
}
export const _frame = () => frame();
export const _addScore = (opt) => addScore(opt);   // (tests: with globalThis.__studioPick standing for the picker)
export const _prepare = (o) => prepareOverlay(o);
// (for the tests: following the playing, and one frame of the export drawn at a time)
export const _autoSync = (o, opt) => autoSync(o, opt);
export const _syncBoth = () => syncBoth();
export const _steady = (t) => steadyTimes(t);
export const _tapFrom = (o, k) => startTap(o, k);
export const _finishTap = () => finishTap();
export const _overBox = (W, H, a, b) => overBox(W, H, a, b);
export const _drawFrame = (g, W, H, t, ex) => drawFrame(g, W, H, t, ex);
export function _drawAt(canvas, t) { const [W, H] = outSize(); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } drawFrame(canvas.getContext('2d'), W, H, t, true); }
export const _stack = () => stackLines();
export const _exportNative = (o) => exportNative(o);
// A video cut in Recordings, by iOS: what is kept is copied as it is (nothing made again, nothing lost,
// at once). null where iOS cannot do it (then it is cut the old way).
export async function cutVideoNative(blob, segs, mime) {
  if (!videoOutNative()) return null;
  // (a recording's video kept as a file by the app: cut where it is, the result kept the same way)
  const kept = blob && !(blob instanceof Blob) && typeof blob.path === 'string' ? blob.path : null;
  const ext = /mp4/.test(mime || (kept ? kept : blob.type) || '') ? 'mp4' : 'mov';
  const id = 'c' + uid(); OUTQ.set(id, { evs: [], wake: null });
  const post = (m) => window.webkit.messageHandlers.standVideoOut.postMessage({ id, ...m });
  try {
    post({ op: 'begin', w: 16, h: 16, fps: 30 }); await outNext(id, ['ready']);
    if (kept) { post({ op: 'src', part: 'path', path: kept }); await outNext(id, ['src']); }
    else await outUpload(id, 'src', blob, 'v.' + ext);
    post({ op: 'cut', segs: segs.map((q) => [+q[0], +q[1]]) });
    const done = await outNext(id, ['done'], 600000);
    if (/^\/__media\//.test(done.path || '')) return { path: done.path, type: ext === 'mp4' ? 'video/mp4' : 'video/quicktime' };
    const res = await fetch(done.path); if (!res.ok) throw new Error('missing');
    const out = new Blob([await res.blob()], { type: ext === 'mp4' ? 'video/mp4' : 'video/quicktime' });
    try { window.webkit.messageHandlers.standDone.postMessage({ path: done.path }); } catch {}
    return out;
  } finally { OUTQ.delete(id); }
}
