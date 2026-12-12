// Capture's second reader: a neural network that reads one staff at a time (NetEase's
// Polyphonic-TrOMR, Apache-2.0 — vendor/tromr/NOTICE), run on the device by onnxruntime-web
// (WebAssembly). Stand's own reader still finds the lines, the clef, key and time, the barlines,
// the words, dynamics and marks; each line of music is read by both, and the reading whose bars
// add up best is kept. Everything is loaded only when Capture is used, and from the app itself:
// it works offline. When the network cannot be loaded or fails, Stand's own reading is used.
import { recogniseBest, WHOLE } from './omr.js';

const BASE = new URL('../vendor/', import.meta.url).href;
let loading = null;
// The runtime and the two models (the picture's encoder, one step of the decoder)
export function nnLoad() {
  if (globalThis.__nnOff) return Promise.resolve(null);
  if (!loading) {
    loading = (async () => {
      const t0 = performance.now();
      const ort = await import(BASE + 'ort/ort.wasm.min.mjs');
      ort.env.wasm.wasmPaths = BASE + 'ort/';
      ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
      const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      const [enc, step, voc] = await Promise.all([
        ort.InferenceSession.create(BASE + 'tromr/enc.onnx', opt),
        ort.InferenceSession.create(BASE + 'tromr/step.onnx', opt),
        fetch(BASE + 'tromr/vocab.json').then((r) => r.json()),
      ]);
      if (globalThis.__nnDbg) console.log('NN loaded ' + Math.round(performance.now() - t0) + ' ms');
      return { ort, enc, step, voc };
    })().catch((err) => { console.warn('staff reader not available', err); loading = null; return null; });
  }
  return loading;
}

// ---------- the staff's picture, as the network was taught to see it ----------
// Each staff alone, laid straight (along its own lines, so a turned or curved page reads as a flat
// one), 128 pixels high with the staff a fifth of that in the middle, its width a multiple of 16
// (at most 1280); grey, scaled as in training (mean .7931, deviation .1738).
const ROWS = 128;
export function staffPicture(canvas, st, all = [], o = {}) {
  const sp = st.sp;
  const ABOVE = o.above ?? globalThis.__nnAbove ?? 8, BELOW = o.below ?? globalThis.__nnBelow ?? 8, CUT = globalThis.__nnCut ?? 0.5, LEFT = globalThis.__nnLeft ?? 1.5;
  // (the staves above and below are not part of it: the picture stops halfway to them, as the
  // network saw only one staff at a time)
  const over = (o) => o !== st && Math.min(o.x1, st.x1) - Math.max(o.x0, st.x0) > (st.x1 - st.x0) * 0.2;
  const upGap = Math.min(...all.filter((o) => over(o) && o.bottom < st.top).map((o) => st.top - o.bottom), Infinity);
  const dnGap = Math.min(...all.filter((o) => over(o) && o.top > st.bottom).map((o) => o.top - st.bottom), Infinity);
  const cutUp = Math.max(1.5, Math.min(ABOVE, (upGap * CUT) / sp)), cutDn = Math.max(1.5, Math.min(BELOW, (dnGap * CUT) / sp));
  const span = ABOVE + 4 + BELOW;
  const e = st.edge && st.edge.length >= 2 ? st.edge : [[st.x0, st.top, st.bottom], [st.x1, st.top, st.bottom]];
  const xa = Math.max(0, st.x0 - LEFT * sp), xb = Math.min(canvas.width, st.x1 + 1 * sp);
  // (drawn twice as large first, then halved: the way the network's training pictures were made smaller)
  const k = (ROWS * 2) / (span * sp);
  let W = Math.floor(((xb - xa) * k) / 2 / 16) * 16;
  W = Math.max(32, Math.min(1280, W));
  const W2 = W * 2, H2 = ROWS * 2, kx = W2 / (xb - xa);
  const c = document.createElement('canvas'); c.width = W2; c.height = H2;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, W2, H2); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  let j = 0;
  const at = (x) => {
    while (j < e.length - 2 && e[j + 1][0] < x) j++;
    while (j > 0 && e[j][0] > x) j--;
    const a = e[j], b = e[Math.min(e.length - 1, j + 1)];
    const f = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  const STRIP = 8;
  // (the staff's part of the page first copied once, at the picture's scale — drawing every strip
  // straight from a large page is slow in WebKit)
  const strips = [];
  let y0 = Infinity, y1 = -Infinity;
  for (let dx = 0; dx < W2; dx += STRIP) {
    const sx = xa + dx / kx, sw = STRIP / kx;
    const [yT, yB] = at(sx + sw / 2);
    let s = (yB - yT) / 4; if (!(s > sp * 0.6 && s < sp * 1.6)) s = sp;
    const cy = (yT + yB) / 2 + (BELOW - ABOVE) * s / 2, sh = span * s;
    strips.push([dx, cy - sh / 2, sh]); y0 = Math.min(y0, cy - sh / 2); y1 = Math.max(y1, cy + sh / 2);
  }
  const TS = globalThis.__nnTcScale ?? 2;
  const ky = (TS * H2) / (span * sp), th = Math.max(1, Math.ceil((y1 - y0) * ky));
  const tc = document.createElement('canvas'); tc.width = W2 * TS; tc.height = th;
  const tg = tc.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, W2 * TS, th); tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high';
  tg.drawImage(canvas, xa, y0, xb - xa, y1 - y0, 0, 0, W2 * TS, th);
  if (globalThis.__nnOldPic) for (let i = 0; i < strips.length; i++) { const [dx, top, sh] = strips[i]; g.drawImage(canvas, xa + dx / kx, top, STRIP / kx, sh, dx, 0, STRIP, H2); }
  else for (const [dx, top, sh] of strips) g.drawImage(tc, dx * TS, (top - y0) * ky, STRIP * TS, sh * ky, dx, 0, STRIP, H2);
  tc.width = tc.height = 0;

  const rowOf = (u) => Math.round((u / span) * H2);
  if (cutUp < ABOVE) g.fillRect(0, 0, W2, rowOf(ABOVE - cutUp));
  if (cutDn < BELOW) { const y = rowOf(ABOVE + 4 + cutDn); g.fillRect(0, y, W2, H2 - y); }
  const d = g.getImageData(0, 0, W2, H2).data;
  c.width = c.height = 0;
  // grey, halved (each pixel the mean of four), the paper made white
  const gray = new Float32Array(W * ROWS);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (const [oy, ox] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const i = ((y * 2 + oy) * W2 + x * 2 + ox) * 4; s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; }
    gray[y * W + x] = s / 4;
  }
  const hist = new Uint32Array(256); for (const v of gray) hist[Math.max(0, Math.min(255, v | 0))]++;
  let acc = 0, paper = 255; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= gray.length * 0.5) { paper = v; break; } }
  const lift = paper > 120 && paper < 250 ? 255 / paper : 1;
  const out = new Float32Array(W * ROWS);
  const bin = o.bin ?? globalThis.__nnBin ?? 0;
  for (let i = 0; i < gray.length; i++) { let v = Math.min(255, gray[i] * lift); if (bin) v = v < 255 * bin ? 0 : 255; out[i] = (v / 255 - 0.7931) / 0.1738; }
  // (laid on a white page 1280 wide, as some readers do)
  if (globalThis.__nnPad) {
    const W1 = 1280, o2 = new Float32Array(W1 * ROWS).fill((1 - 0.7931) / 0.1738);
    for (let y = 0; y < ROWS; y++) o2.set(out.subarray(y * W, y * W + W), y * W1);
    return { data: o2, w: W1, x0: xa, x1: xb };
  }
  return { data: out, w: W, x0: xa, x1: xb };
}

// ---------- reading: the encoder once, then the decoder one symbol at a time (greedy) ----------
export async function readStaff(N, pic) {
  const { ort, enc, step } = N;
  const { ck, cv } = await enc.run({ image: new ort.Tensor('float32', pic.data, [1, 1, ROWS, pic.w]) });
  let pk = new ort.Tensor('float32', new Float32Array(4 * 8 * 64), [4, 8, 1, 64]), pv = pk;
  const out = []; let r = 1, p = 0, l = 0;
  const i64 = (v, dims) => new ort.Tensor('int64', BigInt64Array.of(BigInt(v)), dims);
  const best = (a) => { let k = 0, m = -Infinity; for (let i = 0; i < a.length; i++) if (a[i] > m) { m = a[i]; k = i; } let s = 0; for (let i = 0; i < a.length; i++) s += Math.exp(a[i] - m); return [k, 1 / s]; };
  for (let t = 0; t < 256; t++) {
    const o = await step.run({ r: i64(r, [1, 1]), p: i64(p, [1, 1]), l: i64(l, [1, 1]), pos: i64(t, [1]), pk, pv, ck, cv });
    pk = o.nk; pv = o.nv;
    const [rr, pr] = best(o.lr.data), [pp] = best(o.lp.data), [ll] = best(o.ll.data);
    if (rr === 2) break;
    out.push([rr, pp, ll, pr]); r = rr; p = pp; l = ll;
  }
  return out;
}

// ---------- the symbols as bars of notes, the way Stand's reader gives them ----------
const CLEF = { G2: 'treble', F4: 'bass', C3: 'alto', C4: 'tenor', C1: 'soprano', C2: 'mezzo', C5: 'baritoneC', F3: 'baritoneF', G1: 'frenchviolin', F5: 'bass' };
const BOTTOM = { treble: 30, bass: 18, alto: 24, tenor: 22, treble8: 23, bass8: 11, perc: 30, treble8va: 37, bass8va: 25, soprano: 28, mezzo: 26, baritoneC: 20, baritoneF: 20, frenchviolin: 32 };
const KEYS = { CM: 0, GM: 1, DM: 2, AM: 3, EM: 4, BM: 5, 'F#M': 6, 'C#M': 7, FM: -1, BbM: -2, EbM: -3, AbM: -4, DbM: -5, GbM: -6, CbM: -7 };
const VAL = { breve: 1, whole: 1, half: 2, quarter: 4, eighth: 8, sixteenth: 16, thirty_second: 32, sixty_fourth: 64, hundred_twenty_eighth: 64, long: 1, '256th': 64, '512th': 64 };
const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3];
const keyAlter = (f, s) => { const sc = ((s % 7) + 7) % 7; return f > 0 && SHARPS.slice(0, f).includes(sc) ? 1 : f < 0 && FLATS.slice(0, -f).includes(sc) ? -1 : 0; };
const ticks = (it) => (WHOLE / it.t) * (it.dots === 1 ? 1.5 : it.dots === 2 ? 1.75 : 1) * (it.tup ? it.tup.m / it.tup.n : 1);
const barLen = (time) => (WHOLE * time[0]) / time[1];

// One staff's symbols: its clef, key and time where they are given, and its bars (each with the
// clef, key, time it starts in when they change on it)
export function tokensToBars(N, toks, start) {
  const V = N.voc;
  // (the network places each note on the staff well; which clef the staff starts in, Stand's reader,
  // which looks at the whole page, may know better: the line's first clef can be Stand's, the notes
  // keep their places on the staff and are read in it)
  let netClef = start.clef, clef = start.clef, key = start.key, time = start.time;
  const bars = []; let cur = [], head = {}, local = {}, chord = false, sawClef = false, sawKey = false, sawTime = false, notes = 0;
  // (a whole rest written with notes — small cue notes of another instrument over the bar's rest — is
  // a bar of rest: the cue notes are not this part's)
  let cueRest = false;
  const close = () => { if (cueRest && (globalThis.__nnCueRest ?? 1)) cur = [{ rest: true, t: 1, dots: 0, full: true }]; if (cur.length) { cur.head = head; bars.push(cur); } cur = []; head = {}; local = {}; cueRest = false; };
  for (const [ri, pi, li, prob] of toks) {
    const r = V.r[ri] || '', p = V.p[pi] || '', l = V.l[li] || '';
    if (r.startsWith('clef-')) {
      const c0 = CLEF[r.slice(5)];
      if (c0) {
        const c = c0 === 'treble' && start.clef === 'treble8' ? 'treble8' : c0;
        netClef = c;
        // (the notes stay where the network put them on the staff — in its clef — and are read in the
        // tenor clef: see altoIsTenor)
        const cr = c === 'alto' && start.altoIsTenor ? 'tenor' : c;
        clef = !notes && start.standClef && (globalThis.__nnStandClef ?? 1) ? start.standClef : cr;
        head.clef = clef; sawClef = true;
      }
      continue;
    }
    if (r.startsWith('keySignature-')) { const k = KEYS[r.slice(13)]; if (k !== undefined) { key = k; head.key = k; sawKey = true; } continue; }
    if (r.startsWith('timeSignature-')) {
      const t = r.slice(14); let tt = null;
      if (t === 'C') tt = [4, 4]; else if (t === 'C/') tt = [2, 2]; else { const m = /^(\d+)\/(\d+)$/.exec(t); if (m && [2, 4, 8, 16].includes(+m[2]) && +m[1] > 0 && +m[1] <= 16) tt = [+m[1], +m[2]]; }
      if (tt) { time = tt; head.time = tt; sawTime = true; }
      continue;
    }
    if (r === 'barline') { close(); continue; }
    if (r === '|') { chord = true; continue; }
    if (r.startsWith('multirest-')) { close(); const n = Math.min(200, +r.slice(10) || 1); for (let i = 0; i < n; i++) { const b = [{ rest: true, t: 1, dots: 0, full: true }]; b.head = i ? {} : head; bars.push(b); } head = {}; continue; }
    const m = /^(note|rest)-([a-z0-9_]+?)(\.*)$/.exec(r);
    if (!m) continue;
    const t = VAL[m[2]] || 4, dots = Math.min(2, m[3].length);
    // (a rest written with a chord — a voice resting under another — takes no time of its own)
    if (m[1] === 'rest') { if (chord && cur.length && t <= 1 && cur.some((q) => !q.rest)) cueRest = true; if (!chord || !cur.length) cur.push({ rest: true, t, dots, prob }); chord = false; continue; }
    const pm = /^note-([A-G])(\d)$/.exec(p);
    if (!pm) { chord = false; continue; }
    notes++;
    // its place on the staff, as the network read it in its own clef; its step in the clef kept
    const pos = +pm[2] * 7 + STEP[pm[1]] - BOTTOM[netClef];
    const s = pos + BOTTOM[clef];
    const lift = l.replace('lift_', '');
    const exp = { '#': 1, '##': 2, b: -1, bb: -2, N: 0 }[lift];
    let alter;
    if (exp !== undefined) { alter = exp; local[s] = exp; } else if (local[s] !== undefined) alter = local[s]; else alter = keyAlter(key, s);
    const prev = cur[cur.length - 1];
    if (chord && prev && !prev.rest) {
      if (!prev.ps.includes(pos)) { prev.ps.push(pos); prev.ps.sort((a, b) => a - b); }
      if (alter !== keyAlter(key, s)) prev.acc[pos] = alter;
      // (two voices in one chord: the shorter value counts)
      if (t > prev.t) { prev.t = t; prev.dots = dots; }
    } else cur.push({ t, dots, ps: [pos], acc: alter !== keyAlter(key, s) ? { [pos]: alter } : {}, clef, prob });
    chord = false;
  }
  close();
  return { bars, clef, key, time, sawClef, sawKey, sawTime };
}

// A bar that holds more than its time allows: the network writes triplets as plain notes — runs of
// three equal notes become triplets (those starting on a beat first) until it fits; then a note
// that only repeats the one before it (the same pitch and value) is dropped when that makes it fit.
export function mendBar(bar, time, opts = {}) {
  const total = barLen(time);
  const sum = (b) => b.reduce((a, it) => a + (it.full ? total : ticks(it)), 0);
  let b = bar.map((it) => ({ ...it }));
  if (b.length === 1 && b[0].rest && b[0].t <= 1) { b[0].full = true; return b; }
  if (sum(b) <= total + 1) return b;
  const compound = time[1] === 8 && time[0] % 3 === 0;
  const beat = compound ? (WHOLE * 3) / 8 : WHOLE / time[1];
  const tryTrip = (startsOnBeat) => {
    let pos = 0;
    for (let i = 0; i + 2 < b.length && sum(b) > total + 1; ) {
      const [a1, a2, a3] = [b[i], b[i + 1], b[i + 2]];
      const ok = !a1.tup && !a2.tup && !a3.tup && !a1.full && a1.t === a2.t && a2.t === a3.t && !a1.dots && !a2.dots && !a3.dots && a1.t >= 4 && (!startsOnBeat || Math.abs(pos / beat - Math.round(pos / beat)) < 0.01);
      if (ok) { for (let k = 0; k < 3; k++) b[i + k].tup = { n: 3, m: 2, i: k, base: a1.t }; pos += ticks(b[i]) * 3; i += 3; } else { pos += ticks(b[i]); i++; }
    }
  };
  if (!compound && opts.triplets !== false) { tryTrip(true); if (sum(b) > total + 1 && opts.triplets === true) tryTrip(false); }
  if (sum(b) > total + 1) {
    // undo triplets that did not bring it to fit
    if (b.some((it) => it.tup)) { const nb = bar.map((it) => ({ ...it })); if (Math.abs(sum(nb) - total) < Math.abs(sum(b) - total)) b = nb; }
    for (let i = b.length - 1; i > 0 && sum(b) > total + 1; i--) {
      const a = b[i], p = b[i - 1];
      if (!a.rest && !p.rest && a.t === p.t && a.dots === p.dots && a.ps.join() === p.ps.join() && sum(b) - ticks(a) >= total - 1) b.splice(i, 1);
    }
  }
  return b;
}

// Where each note stands along the staff (for the words and marks found around it): bar by bar
// between the staff's barlines when there are as many, else spread along the staff by time
function placeAlong(bars, st) {
  const sx = st.startX || st.x0;
  const bx = (st.bars || []).map((q) => q.x).filter((x) => x > sx + st.sp * 1.2 && x < st.x1 + st.sp).sort((a, b) => a - b);
  const segs = []; let a = sx; for (const x of bx) { if (x - a > st.sp) segs.push([a, x]); a = x; } if (st.x1 - a > st.sp * 2) segs.push([a, st.x1]);
  const lens = bars.map((b) => b.reduce((s, it) => s + (it.full ? 1 : ticks(it)), 0) || 1);
  if (segs.length === bars.length) {
    bars.forEach((b, i) => { const [x0, x1] = segs[i]; let o = 0; for (const it of b) { it.x = x0 + (x1 - x0) * (0.12 + 0.82 * (o / lens[i])); o += it.full ? 1 : ticks(it); } });
    return true;
  }
  const tot = lens.reduce((s, v) => s + v, 0); let o = 0;
  bars.forEach((b) => { for (const it of b) { it.x = sx + (st.x1 - sx) * (o / tot); o += it.full ? 1 : ticks(it); } });
  return false;
}

// The marks Stand's reader found on a note (dynamics, articulations, fingering, slurs, hairpins,
// ties, a grace note before it) go to the same note in the network's reading
const MARKS = ['art', 'dyn', 'fing', 'slurStart', 'slurEnd', 'hp', 'hpEnd', 'ott', 'grace', 'txt', 'txtBelow'];
function carryMarks(nbars, sbars) {
  // the two readings' notes of the line lined up (the longest run of notes alike, in order),
  // whatever bars they were put in
  const nn = nbars.flat().filter((q) => !q.rest), sn = sbars.flat().filter((q) => !q.rest && q.ps);
  const same = (a, b) => a.ps.some((p) => b.ps.includes(p));
  const n = nn.length, m = sn.length;
  if (!n || !m || n * m > 250000) return;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = same(nn[i], sn[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (same(nn[i], sn[j]) && L[i][j] === L[i + 1][j + 1] + 1) {
      const a = nn[i], b = sn[j];
      for (const f of MARKS) if (b[f] !== undefined && b[f] !== null && a[f] === undefined) a[f] = b[f];
      if (b.ties && b.ties.length) { const tt = b.ties.filter((p) => a.ps.includes(p)); if (tt.length) a.ties = tt; }
      i++; j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
}

// How well a line was read: the share of its bars (not counting a first or last one, which may be
// short) that add up to the time
function fitShare(bars, timeOf) {
  const inner = bars.length > 2 ? bars.slice(1, -1) : bars;
  const ok = (b, i) => { if (b.length === 1 && b[0].full) return true; const s = b.reduce((a, it) => a + (it.full ? barLen(timeOf(i)) : ticks(it)), 0); return Math.abs(s - barLen(timeOf(i))) < 2; };
  const used = inner.filter((b) => !(b.length === 1 && b[0].full));
  if (!used.length) return 0.5;
  return used.filter((b) => ok(b, bars.indexOf(b))).length / used.length;
}

// ---------- Capture: Stand's reading, and each of its lines read again by the network ----------
export async function recogniseCapture(canvas, opts = {}) {
  const res = await recogniseBest(canvas, opts);
  if (!res || !res.analysis || !res.analysis.staves.length || globalThis.__nnOff) return res;
  try {
    const out = await withNet(canvas, res, opts);
    return out || res;
  } catch (err) { console.warn('staff reader', err); return res; }
}

// (the same, from a reading of Stand's already made)
// A clef sign along the line that Stand's reader saw and the network did not (a small clef at the end of
// a bar, just before the barline, or in a crowded beamed group): from there the notes are read in Stand's
// clef, bar by bar, as long as the network itself shows no clef and both found the same notes. Stand's
// clef is taken only from a sign it saw on this line, never from a clef it carried in from before.
function standClefs(nb, S, res, netClefs) {
  const sCl = (q) => q.b.filter((e) => !e.rest && !e.grace).map((e) => e.clef || q.clef);
  const nCl = (b) => b.filter((e) => !e.rest && !e.grace).map((e) => e.clef);
  let seen = null;   // the clef of the last sign Stand saw on this line
  let nnPrev = null;
  for (let k = 0; k < nb.length; k++) {
    const q = S[k], b = nb[k];
    const chg = (res.changes && res.changes[q.i]) || {};
    if (k > 0 && chg.clef) seen = chg.clef;
    const sc = sCl(q); for (let j = 1; j < sc.length; j++) if (sc[j] !== sc[j - 1]) seen = sc[j];
    const nc = nCl(b);
    // (the network showed a clef in this bar: its own from here on)
    const nnSign = (b.head && b.head.clef) || nc.some((c, j) => j > 0 && c !== nc[j - 1]) || (nnPrev && nc.length && nc[0] !== nnPrev);
    if (nc.length) nnPrev = nc[nc.length - 1];
    if (nnSign) { seen = null; continue; }
    if (!seen || sc.length !== nc.length || !sc.length || (netClefs && !netClefs.has(seen))) continue;
    if (sc.every((c, j) => c === nc[j])) continue;
    if (!sc.every((c) => c === seen || c === sc[0])) continue;
    let j = 0; for (const e of b) if (!e.rest && !e.grace) e.clef = sc[j++];
  }
}

// A rest of several bars (a number over a thick bar) the network reads as one bar's rest, without its
// number; Stand's reader counts the bars. Where the two readings of a line agree bar for bar apart
// from such rests, each run of the network's bar rests is made as long as Stand's.
function standMultiRests(nb, S) {
  if (S.length <= nb.length) return nb;
  const isR = (b) => b.length === 1 && b[0].rest && (b[0].full || b[0].t === 1);
  const runs = (list) => { const o = []; for (const b of list) { const r = isR(b); const q = o[o.length - 1]; if (q && q.r && r) q.n++; else o.push({ r, n: 1 }); } return o; };
  const a = runs(nb), s = runs(S.map((q) => q.b));
  if (a.length !== s.length || a.some((q, k) => q.r !== s[k].r || (q.r ? s[k].n < q.n : s[k].n !== q.n))) return nb;
  const out = []; let i = 0;
  a.forEach((q, k) => {
    for (let m = 0; m < q.n; m++) out.push(nb[i++]);
    if (q.r) for (let m = q.n; m < s[k].n; m++) { const r = [{ rest: true, t: 1, dots: 0, full: true }]; r.head = {}; r.time = out[out.length - 1].time; out.push(r); }
  });
  return out;
}

// A barline the network did not see: one of its bars holds exactly two (or three) bars' worth, and a
// note ends exactly where the barline should be. Split there, as long as the line then has no more
// bars than Stand's reader found on it.
function splitJoined(nb, S) {
  let room = S.length - nb.length;
  if (room <= 0) return nb;
  const out = [];
  for (const b of nb) {
    const total = b.time ? barLen(b.time) : 0;
    const sum = b.reduce((a, it) => a + (it.full ? total : ticks(it)), 0);
    const k = total ? Math.round(sum / total) : 1;
    if (room > 0 && k >= 2 && k - 1 <= room && Math.abs(sum - k * total) < 1 && !b.some((it) => it.full)) {
      const parts = []; let cur = [], acc = 0, ok = true;
      for (const it of b) { cur.push(it); acc += ticks(it); if (Math.abs(acc - total * (parts.length + 1)) < 1) { parts.push(cur); cur = []; } else if (acc > total * (parts.length + 1) + 1) { ok = false; break; } }
      if (ok && parts.length === k && !cur.length && parts.every((p) => p.length)) {
        parts.forEach((p, j) => { p.head = j ? {} : b.head; p.time = b.time; out.push(p); });
        room -= k - 1; continue;
      }
    }
    out.push(b);
  }
  return out;
}

export async function recogniseWith(canvas, res, opts = {}) { try { return (await withNet(canvas, res, opts)) || res; } catch (err) { console.warn('staff reader', err); return res; } }
async function withNet(canvas, res, opts) {
  const N = await nnLoad(); if (!N) return null;
  const A = res.analysis, pick = opts.staff || 0;
  const staffIn = (sys) => A.staves[sys[Math.min(pick, sys.length - 1)]];
  const T0 = performance.now();
  // Stand's bars, line by line, with the clef, key and time in force at each
  const nSys = A.systems.length;
  const sBars = A.systems.map(() => []);
  { let clef = res.clef, key = res.key, time = res.time;
    res.bars.forEach((b, i) => {
      const ch = (res.changes && res.changes[i]) || {};
      if (i > 0 && ch.clef) clef = ch.clef; if (i > 0 && ch.key !== undefined) key = ch.key; if (i > 0 && ch.time) time = ch.time;
      const si = res.barSys[i]; if (si === undefined || !sBars[si]) return;
      sBars[si].push({ b, i, clef, key, time, doubt: res.doubt && res.doubt[i], v2: res.v2 && res.v2[i], partial: res.partial && res.partial[i] });
    });
  }
  // the time the page is in: Stand's, unless only the network read the digits
  let pageTime = res.time;
  const lines = [];
  let prev = { clef: res.clef, key: res.key, time: res.time };
  let picMs = 0;
  for (let si = 0; si < nSys; si++) {
    const st = staffIn(A.systems[si]);
    if (opts.onProgress) opts.onProgress(si, nSys);
    const t1 = performance.now();
    let toks = [];
    let pic = null;
    try { const tp = performance.now(); pic = staffPicture(canvas, st, A.staves); picMs += performance.now() - tp; toks = await readStaff(N, pic); } catch (err) { console.warn('staff', si, err); }
    // A line whose bars do not add up is read again from a picture a little differently framed (the
    // staff a touch larger or smaller in it); the reading whose bars add up best, with about as many
    // bars as Stand's reader found, is kept. (The network's mistakes on a poor print change with the
    // framing; the bars' own arithmetic tells which reading is right.)
    if ((globalThis.__nnRetry ?? 1) && toks.length && sBars[si].length) {
      const time0 = sBars[si][0].time || res.time, want = sBars[si].length;
      const judge = (tk) => {
        const nn = tokensToBars(N, tk, { clef: 'treble', key: 0, time: time0 }); let t = time0;
        const bars = nn.bars.map((b) => { if (b.head && b.head.time) t = b.head.time; const m = mendBar(b, t, {}); m.time = t; return m; });
        return bars.length ? fitShare(bars, (i) => bars[i].time) - 0.5 * Math.abs(bars.length - want) / want : -1;
      };
      // (and the network must be about as sure of it as of the first: a reading it is less sure of
      // that happens to add up is usually wrong)
      // (nor may it stray further from the number of notes Stand's reader found on the line)
      const sN = sBars[si].reduce((a, q) => a + q.b.filter((x) => !x.rest).length, 0), notesOf = (tk) => tk.filter((q) => (N.voc.r[q[0]] || '').startsWith('note-')).length;
      const sure = (tk) => tk.reduce((a, q) => a + q[3], 0) / tk.length, P0 = sure(toks), MP = globalThis.__nnRetryP ?? 0.01;
      let best = judge(toks);
      if (best < 1 - 1e-9) for (const v of globalThis.__nnRetryVars || [{ above: 7, below: 7 }, { above: 9, below: 9 }]) {
        try { const t2 = await readStaff(N, staffPicture(canvas, st, A.staves, v)); const f2 = judge(t2); if (f2 > best + 1e-9 && f2 >= (globalThis.__nnRetryMin ?? -1) - 1e-9 && t2.length && sure(t2) >= P0 - MP && Math.abs(notesOf(t2) - sN) <= Math.abs(notesOf(toks) - sN)) { best = f2; toks = t2; } } catch (err) { console.warn('staff again', si, err); }
        if (best >= 1 - 1e-9) break;
      }
    }
    if ((globalThis.__nnDbg || 0) >= 2) (globalThis.__nnLast = globalThis.__nnLast || []).push({ si, pic, toks: toks.map(([r, p, l, q]) => [N.voc.r[r], N.voc.p[p], N.voc.l[l], +q.toFixed(2)]) });
    lines.push({ si, st, toks, ms: performance.now() - t1 });
    await new Promise((r) => setTimeout(r, 0));
  }
  // (a part that is ever in the bass clef — a cello's, a bassoon's, a trombone's — goes up into the tenor
  // clef, almost never the alto: a C clef the network read on the middle line there is the tenor clef,
  // one line higher — the two look alike, and one line wrong puts every note a step and more out)
  // (a cello's page: a good share of its lines begin in the bass clef; a viola's begin in the alto)
  const firstClef = (L) => { const t = L.toks.find((q) => (N.voc.r[q[0]] || '').startsWith('clef-')); return t ? N.voc.r[t[0]] : null; };
  const startsF = lines.filter((L) => firstClef(L) === 'clef-F4').length, startsC3 = lines.filter((L) => firstClef(L) === 'clef-C3').length;
  const hasBass = (globalThis.__nnTenorFix ?? 1) && startsF >= 1 && startsF >= lines.length * 0.25 && startsF > startsC3;
  // (the clefs the network saw on this page: a clef Stand's reader alone saw is taken only if it is one of them)
  const netClefs = new Set(); for (const L of lines) for (const q of L.toks) { const r = N.voc.r[q[0]] || ''; if (r.startsWith('clef-') && CLEF[r.slice(5)]) netClefs.add(CLEF[r.slice(5)]); }
  if (hasBass && netClefs.has('alto')) netClefs.add('tenor');
  for (const L of lines) {
    const toks = L.toks;
    const si = L.si, s0 = sBars[si][0];
    const start = { clef: (s0 && s0.clef) || prev.clef, key: s0 ? s0.key : prev.key, time: s0 ? s0.time : prev.time, standClef: s0 && s0.clef, altoIsTenor: hasBass };
    // (Stand's own first clef of the line read as alto in such a part: the tenor too)
    if (hasBass && start.standClef === 'alto') { start.standClef = 'tenor'; if (start.clef === 'alto') start.clef = 'tenor'; }
    const nn = tokensToBars(N, toks, start);
    if (si === 0 && nn.sawTime && !res.timeRead) pageTime = nn.time;
    L.nn = nn;
    prev = { clef: nn.clef, key: nn.key, time: nn.time };
  }
  if (opts.onProgress) opts.onProgress(nSys, nSys);
  // each line: the network's reading, or Stand's where Stand's adds up clearly better
  const outBars = [], outSys = [], outDoubt = [], outV2 = [], outPart = [], meta = [];
  const dbg = [];
  let time = pageTime, key = res.key;
  const tripletsSeen = res.bars.some((b) => b.some((q) => q.tupG)) || A.staves.some((q) => (q.heads || []).some((h) => h.tupG || h.tup3));
  // (or, without a printed 3, when several bars of the page come out right only as triplets: a page of
  // triplets written without their numbers; a bar or two that hold a note too many are not that)
  let tripBars = 0;
  { let t = pageTime;
    for (const L of lines) for (const b of L.nn.bars) {
      if (b.head && b.head.time) t = b.head.time;
      const total = barLen(t), sm = (x) => x.reduce((a, it) => a + (it.full ? total : ticks(it)), 0);
      if (sm(b) <= total + 1) continue;
      const m = mendBar(b, t, { triplets: true });
      if (m.some((q) => q.tup) && Math.abs(sm(m) - total) < 2) tripBars++;
    } }
  const tripletsPage = tripletsSeen || tripBars >= (globalThis.__nnTripMin ?? 3);
  for (const L of lines) {
    const S = sBars[L.si];
    const sFit = S.length ? fitShare(S.map((q) => q.b), (i) => S[i].time) : 0;
    // the time in force for the network's bars: changes it read, else the time in force before
    let t = time;
    // (triplets: where Stand's reader saw a printed 3 on the page, or made the same bar of triplets;
    // a bar that only holds a note too many is not made of triplets)
    const sTup = (k) => S.length === L.nn.bars.length && S[k] && S[k].b.some((q) => q.tup);
    // (a missed barline is split before the bars are mended: mending would squeeze the two bars into one)
    let raw = L.nn.bars;
    if (globalThis.__nnSplit ?? 1) { let t2 = time; for (const b of raw) { if (b.head && b.head.time) t2 = b.head.time; b.time = t2; } raw = splitJoined(raw, S); }
    let nb = raw.map((b, k) => { if (b.head && b.head.time) t = b.head.time; const m = mendBar(b, t, { triplets: tripletsPage || (S.length === raw.length && S[k] && S[k].b.some((q) => q.tup)) ? true : (globalThis.__nnTripOnBeat ?? 0) ? 'beat' : false }); m.head = b.head; m.time = t; return m; });
    if (globalThis.__nnMulti ?? 1) nb = standMultiRests(nb, S);
    // (a bar Stand's reader saw as a whole bar's rest, where the network read notes: small cue notes of
    // another instrument over the rest, which Stand's reader leaves out — the rest is the part's)
    if ((globalThis.__nnStandRest ?? 1) && S.length === nb.length) nb.forEach((b, k) => { const sb = S[k].b; if (sb.length === 1 && sb[0].rest && (sb[0].full || sb[0].t === 1) && b.some((q) => !q.rest)) { const r = [{ rest: true, t: 1, dots: 0, full: true }]; r.head = b.head; r.time = b.time; nb[k] = r; } });
    const nFit = nb.length ? fitShare(nb, (i) => nb[i].time) : 0;
    const nNotes = nb.reduce((a, b) => a + b.filter((q) => !q.rest).length, 0), sNotes = S.reduce((a, q) => a + q.b.filter((x) => !x.rest).length, 0);
    const meanP = L.toks.length ? L.toks.reduce((a, q) => a + q[3], 0) / L.toks.length : 0;
    const mode = globalThis.__nnMode || 'auto';
    let useNet = nb.length > 0 && nNotes > 0;
    if (mode === 'stand') useNet = false;
    else if (mode === 'auto' && useNet && S.length) {
      // (Stand's own reading kept when it adds up clearly better, or the network found far fewer notes)
      if (sFit > nFit + (globalThis.__nnMargin ?? 0.25)) useNet = false;
      if (nNotes < sNotes * 0.5) useNet = false;
      // (and the network's where Stand's found far fewer notes — held notes it did not see — and the network was sure of itself)
      if (!useNet && nNotes > 0 && sNotes < nNotes * 0.5 && meanP > 0.85 && nFit >= 0.5) useNet = true;
    }
    dbg.push({ si: L.si, nFit: +nFit.toFixed(2), sFit: +sFit.toFixed(2), nNotes, sNotes, nBars: nb.length, sBars: S.length, meanP: +meanP.toFixed(3), ms: Math.round(L.ms), use: useNet ? 'net' : 'stand' });
    if (useNet && (globalThis.__nnStandClefs ?? 1) && S.length === nb.length) standClefs(nb, S, res, netClefs);
    if (useNet) {
      placeAlong(nb, L.st);
      carryMarks(nb, S.map((q) => q.b));
      nb.forEach((b, k) => {
        const h = { ...(b.head || {}) };
        if (k === 0) { h.clef = h.clef || L.nn.bars[0].find((q) => q.clef)?.clef || (S[0] && S[0].clef); if (h.key === undefined) h.key = S[0] ? S[0].key : key; }
        if (h.key !== undefined) key = h.key;
        time = b.time; delete b.time; delete b.head;
        for (const it of b) delete it.prob;
        outBars.push(b); outSys.push(L.si); outV2.push(null); outPart.push(null);
        const sm = b.reduce((a, it) => a + (it.full ? barLen(time) : ticks(it)), 0);
        outDoubt.push(!(b.length === 1 && b[0].full) && Math.abs(sm - barLen(time)) >= 2);
        meta.push({ clef: h.clef, key: h.key, time });
      });
    } else {
      for (const q of S) {
        outBars.push(q.b); outSys.push(L.si); outV2.push(q.v2 || null); outPart.push(q.partial || null); outDoubt.push(!!q.doubt);
        meta.push({ clef: q.clef, key: q.key, time: q.time }); key = q.key; time = q.time;
      }
    }
  }
  if (!outBars.length) return null;
  // the first bar's clef, key and time are the capture's own; later ones are changes
  const clef0 = meta[0].clef || res.clef, key0 = meta[0].key ?? res.key, time0 = meta[0].time || res.time;
  let rc = clef0, rk = key0, rt = time0;
  const changes = meta.map((m, i) => {
    const o = {};
    if (i === 0) return o;
    if (m.time && (m.time[0] !== rt[0] || m.time[1] !== rt[1])) { o.time = m.time; rt = m.time; }
    if (m.clef && m.clef !== rc) { o.clef = m.clef; rc = m.clef; }
    if (m.key !== undefined && m.key !== null && m.key !== rk) { o.key = m.key; rk = m.key; }
    return o;
  });
  // (each note knows the clef it is written in, as Stand's reader marks a clef changed along a line)
  { let c = clef0; outBars.forEach((b, i) => { if (changes[i].clef) c = changes[i].clef; for (const it of b) if (!it.rest && !it.clef) it.clef = c; }); }
  const notes = outBars.flat().filter((n) => !n.rest);
  const v2 = outV2.some(Boolean) ? outV2 : null;
  const inner = outBars.map((_, i) => i).slice(1, -1);
  const fitRead = inner.length ? inner.filter((i) => !outDoubt[i]).length / inner.length : res.fitRead;
  if (globalThis.__nnDbg) console.log('NN ' + Math.round(performance.now() - T0) + ' ms pictures ' + Math.round(picMs) + ' ms ' + JSON.stringify(dbg));
  return { ...res, ...(globalThis.__nnBoth ? { _stand: res } : {}), fitRead, bars: outBars, ...(v2 ? { v2 } : { v2: undefined }), partial: outPart.some(Boolean) ? outPart : undefined, doubt: outDoubt, barSys: outSys, changes,
    notes: v2 ? [...notes, ...v2.flat().filter((n) => n && !n.rest)] : notes, clef: clef0, key: key0, time: time0, nn: dbg };
}
