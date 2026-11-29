// The parts of a theory paper that can be changed where they are: a chord, an interval, a note, a key
// signature, a time signature, a clef, a rhythm. Each is engraved music on the page that keeps what it
// is (ex) beside its music (m); tapping it opens a small chooser with the music as it will look, and
// whatever is chosen is spelled the way a musician writes it (a minor third above B is D, not C𝄪;
// every bar of a rhythm adds up to its time signature).
import { engrave, drawMusic, midiOf, majorFifths } from './engrave.js';
import { rhythm } from './edlayouts.js';
import { tr } from './i18n.js';
import { noteName } from './scaledlg.js';

const LET = 'CDEFGAB', ACC = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };
const ps = (n) => LET[n.L] + ACC[n.a] + n.o;
// ---------- spelling ----------
const BASE = [0, 0, 2, 4, 5, 7, 9, 11, 12];      // the major or perfect interval of each number, in semitones
export const isPerfect = (n) => n === 1 || n === 4 || n === 5 || n === 8;
// the note an interval above another (null when it would need more than a double sharp or flat)
export function above(nt, num, q) {
  const d = nt.L + num - 1, L = d % 7, o = nt.o + Math.floor(d / 7);
  let s = BASE[num];
  if (isPerfect(num)) { if (q === 'A') s += 1; else if (q === 'd') s -= 1; else if (q !== 'P') return null; }
  else { if (q === 'm') s -= 1; else if (q === 'A') s += 1; else if (q === 'd') s -= 2; else if (q !== 'M') return null; }
  const a = s - (midiOf(L, 0, o) - midiOf(nt.L, nt.a, nt.o));
  return Math.abs(a) <= 2 ? { L, a, o } : null;
}
const TRIADS = { maj: [['M', 3], ['P', 5]], min: [['m', 3], ['P', 5]], dim: [['m', 3], ['d', 5]], aug: [['M', 3], ['A', 5]] };
export const QUAL = { maj: 'major', min: 'minor', dim: 'diminished', aug: 'augmented' };
// a triad's notes from the bottom up, in its position (0 root, 1 first inversion, 2 second)
export function triadNotes(root, qual, inv = 0) {
  const [[q3, n3], [q5, n5]] = TRIADS[qual] || TRIADS.maj, t = above(root, n3, q3), f = above(root, n5, q5);
  if (!t || !f) return null;
  const up = (n) => ({ ...n, o: n.o + 1 });
  return inv === 1 ? [t, f, up(root)] : inv === 2 ? [f, up(root), up(t)] : [root, t, f];
}
// where a note of each clef sits best: the octave that puts it near the middle of the staff
const MID = { treble: 34, bass: 22, alto: 28, tenor: 26 };
export const bestOct = (L, clef, lift = -2) => Math.round(((MID[clef] ?? 30) + lift - L) / 7);
const IV_NAME = { 1: 'unison', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th', 7: '7th', 8: 'octave' };
const IQ_NAME = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished' };
const MAJ_NAMES = { '-7': 'C♭', '-6': 'G♭', '-5': 'D♭', '-4': 'A♭', '-3': 'E♭', '-2': 'B♭', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F♯', 7: 'C♯' };
const MIN_NAMES = { '-7': 'A♭', '-6': 'E♭', '-5': 'B♭', '-4': 'F', '-3': 'C', '-2': 'G', '-1': 'D', 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯', 5: 'G♯', 6: 'D♯', 7: 'A♯' };
export const keyName = (f) => MAJ_NAMES[f] + ' major · ' + MIN_NAMES[f] + ' minor';

// ---------- rhythms ----------
const BEATS = { w: 4, h: 2, q: 1, 8: 0.5, 16: 0.25 };
export const barLen = (time) => { const [a, b] = String(time).split('/').map(Number); return (a * 4) / b; };
// how long each bar of a rhythm is, in crotchets (a triplet's notes are two thirds of their value)
export function barSums(str) {
  const out = []; let sum = 0, trip = false;
  for (const tok of String(str).trim().split(/\s+/)) {
    if (tok === '|') { out.push(sum); sum = 0; continue; }
    if (tok.startsWith('3[')) trip = true;
    let t = tok.replace(/^3?\[/, '').replace(/\]$/, '').replace(/~$/, '');
    if (t.startsWith('r')) t = t.slice(1);
    const dot = t.endsWith('.'); if (dot) t = t.slice(0, -1);
    const v = BEATS[t]; if (v == null) return null;
    sum += v * (dot ? 1.5 : 1) * (trip ? 2 / 3 : 1);
    if (tok.endsWith(']')) trip = false;
  }
  out.push(sum);
  return out.map((x) => +x.toFixed(4));
}
// the bars that do not add up (1-based), or null when the rhythm cannot be read
export function wrongBars(str, time) { const s = barSums(str); if (!s) return null; const L = barLen(time); return s.map((x, i) => (Math.abs(x - L) > 1e-6 ? i + 1 : 0)).filter(Boolean); }
// a new rhythm that fits, beat by beat (simple time) or in dotted groups (compound time)
const SIMPLE1 = ['q', 'q', '[8 8]', '[8 8]', 'rq', '[16 16 16 16]', '[8 16 16]', '[16 16 8]', '3[8 8 8]'], SIMPLE2 = ['h', 'q. 8', 'h', '[8 8] q'], SIMPLE3 = ['h.'];
const COMP = ['q.', '[8 8 8]', 'q 8', '[8. 16 8]', 'rq.', '[16 16 16 16 8]'];
export function newRhythm(time, bars = 2, seed = Date.now()) {
  let sd = (seed % 2147483646) + 1; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(r() * a.length)];
  const [n, d] = String(time).split('/').map(Number), out = [];
  for (let b = 0; b < bars; b++) {
    const parts = [];
    if (d === 8 && n % 3 === 0) { for (let g = 0; g < n / 3; g++) parts.push(pick(COMP)); }
    else {
      // (beats of the bar's own note value: crotchets in 4, minims in 2, quavers in 8)
      const unit = 4 / d; let left = n;
      while (left > 0) {
        if (unit === 1 && left >= 3 && r() < 0.15) { parts.push(pick(SIMPLE3)); left -= 3; continue; }
        if (unit === 1 && left >= 2 && r() < 0.35) { parts.push(pick(SIMPLE2)); left -= 2; continue; }
        parts.push(unit === 1 ? pick(SIMPLE1) : unit === 2 ? pick(['h', 'q q', '[8 8 8 8]', 'q. 8']) : pick(['8', '8', '[16 16]', 'r8'])); left -= 1;
      }
    }
    out.push(parts.join(' '));
  }
  return out.join(' | ');
}

// ---------- the music of each kind ----------
export function exMusic(ex) { return { wrap: false, ...exMusic0(ex) }; }
function exMusic0(ex) {
  const clef = ex.clef || 'treble', key = ex.key ?? null, ws = ex.ws;
  switch (ex.kind) {
    case 'chord': { const ns = triadNotes(ex.root, ex.qual, ex.inv || 0) || [ex.root]; return { clef, key, ws: ws || 9, notes: [{ p: ns.map(ps), d: 'w' }] }; }
    case 'interval': {
      const t0 = above(ex.low, ex.num, ex.q) || ex.low, top = ex.c ? { ...t0, o: t0.o + ex.c } : t0;
      return ex.mel ? { clef, key, ws: ws || 13, notes: [{ p: ps(ex.low), d: 'w' }, { p: ps(top), d: 'w' }] } : { clef, key, ws: ws || 9, notes: [{ p: [ps(ex.low), ps(top)], d: 'w' }] };
    }
    case 'note': return { clef, key, ws: ws || 8, notes: [{ p: ps(ex.n), d: ex.d || 'w', ...(ex.dot ? { dot: 1 } : {}) }] };
    case 'key': return { clef, key: ex.fifths, ws: ws || 7 + Math.abs(ex.fifths) * 1.05, notes: [{ bar: '||' }] };
    case 'time': return { clef, key: null, time: ex.time, ws: ws || 9, notes: [{ bar: '||' }] };
    case 'clef': return { clef, key: null, ws: ws || 6, notes: [] };
    // (a question can hide the time signature, or the bar lines, for the candidate to add)
    case 'rhythm': return { staff: 1, time: ex.notime ? null : ex.time, ws: ws || 30, wrap: false, notes: rhythm(ex.nobars ? ex.r.replace(/\|/g, ' ') : ex.r) };
    default: return { clef, key, ws: 8, notes: [] };
  }
}
// what it is, in words (shown in the chooser; the paper itself never gives the answer away)
export function exName(ex) {
  const nm = (n) => noteName(n.L, n.a);
  switch (ex.kind) {
    case 'chord': return nm(ex.root) + ' ' + tr(QUAL[ex.qual]) + ' · ' + tr(['root position', 'first inversion', 'second inversion'][ex.inv || 0]);
    case 'interval': return tr(IQ_NAME[ex.q]) + ' ' + (ex.c ? (ex.num + 7 * ex.c) + 'th' : tr(IV_NAME[ex.num])) + ' · ' + nm(ex.low) + '–' + nm(above(ex.low, ex.num, ex.q) || ex.low);
    case 'note': return nm(ex.n) + ex.n.o;
    case 'key': return keyName(ex.fifths);
    case 'time': return ex.time;
    case 'clef': return tr({ treble: 'Treble clef', bass: 'Bass clef', alto: 'Alto clef', tenor: 'Tenor clef' }[ex.clef]);
    case 'rhythm': { const w = wrongBars(ex.r, ex.time); return w && w.length ? tr('Bar') + ' ' + w.join(', ') + ': ' + tr('does not add up') : tr('Every bar adds up'); }
    default: return '';
  }
}

// ---------- the chooser ----------
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
function seg(items, on, pick, cls = '') {
  const s = el('div', 'seg full ' + cls);
  for (const [v, label, dis] of items) {
    const b = el('button', '', label); b.type = 'button'; b.dataset.v = v; b.disabled = !!dis;
    b.classList.toggle('on', String(v) === String(on));
    b.addEventListener('click', () => { pick(v); s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
    s.append(b);
  }
  return s;
}
const field = (label, ctl) => { const f = el('div', 'field wide'); f.append(el('span', '', tr(label)), ctl); return f; };
const TITLE = { chord: 'Change the chord', interval: 'Change the interval', note: 'Change the note', key: 'Change the key signature', time: 'Change the time signature', clef: 'Change the clef', rhythm: 'Change the rhythm' };
export function openExamDialog(start) {
  return new Promise((resolve) => {
    const ex = JSON.parse(JSON.stringify(start));
    const back = el('div', 'ask-back'), box = el('div', 'ask scale-dlg ex-dlg'); box.setAttribute('role', 'dialog');
    box.append(el('p', 'ask-title', tr(TITLE[ex.kind] || 'Change')));
    const paper = el('div', 'sd-paper'), cv = el('canvas'); paper.append(cv);
    const what = el('p', 'hint ex-what'); what.setAttribute('translate', 'no');
    const body = el('div', 'sd-body');
    box.append(paper, what, body);
    const draw = () => {
      const m = exMusic(ex), L = engrave(m), dpr = Math.min(3, window.devicePixelRatio || 1);
      const W = Math.min(paper.clientWidth - 24 || 300, ex.kind === 'rhythm' ? 520 : 210), H = Math.round(W * (L.hs / L.ws));
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H / 2); drawMusic(g, m, W, H, '#1d1d1f');
      what.textContent = exName(ex);
      const bad = ex.kind === 'rhythm' && (wrongBars(ex.r, ex.time) || [1]).length > 0;
      what.classList.toggle('warn', bad); keep.disabled = bad;
    };
    const keep = el('button', 'btn primary', tr('Keep'));
    // a note: its letter, its sharp or flat, and its octave
    const noteRow = (get, set, dbl = false) => {
      const wrap = el('div', 'ex-note');
      const build = () => {
        wrap.textContent = '';
        const n = get();
        const lt = seg([0, 1, 2, 3, 4, 5, 6].map((i) => [i, noteName(i, 0)]), n.L, (v) => { const o = bestOct(+v, ex.clef || 'treble', ex.kind === 'chord' ? -3 : -2); set({ ...get(), L: +v, o: Math.abs(o - get().o) > 1 ? o : get().o }); build(); draw(); }, 'sd-letters');
        lt.setAttribute('translate', 'no');
        const accs = (dbl ? [[-2, '𝄫'], [-1, '♭'], [0, '♮'], [1, '♯'], [2, '𝄪']] : [[-1, '♭'], [0, '♮'], [1, '♯']]);
        const ac = seg(accs, n.a, (v) => { set({ ...get(), a: +v }); draw(); refresh(); }, 'sd-accs');
        const oct = el('div', 'sd-start');
        const lo = el('button', 'btn small', tr('Lower')), hi = el('button', 'btn small', tr('Higher')); lo.type = hi.type = 'button';
        lo.addEventListener('click', () => { const c = get(); if (c.o > 1) { set({ ...c, o: c.o - 1 }); draw(); } });
        hi.addEventListener('click', () => { const c = get(); if (c.o < 6) { set({ ...c, o: c.o + 1 }); draw(); } });
        oct.append(lo, hi);
        wrap.append(lt, ac, oct);
      };
      build();
      return wrap;
    };
    const clefSeg = (kinds = ['treble', 'bass', 'alto', 'tenor']) => seg(kinds.map((c) => [c, tr({ treble: 'Treble clef', bass: 'Bass clef', alto: 'Alto clef', tenor: 'Tenor clef' }[c])]), ex.clef || 'treble', (v) => {
      const was = ex.clef || 'treble'; ex.clef = v;
      // (the same note names, moved to the middle of the new staff)
      const shift = Math.round(((MID[v] ?? 30) - (MID[was] ?? 30)) / 7);
      for (const k of ['root', 'low', 'n']) if (ex[k]) ex[k] = { ...ex[k], o: ex[k].o + shift };
      draw();
    });
    let refresh = () => {};
    if (ex.kind === 'chord') {
      body.append(field('Root', noteRow(() => ex.root, (n) => { ex.root = n; })));
      const q = el('div'); refresh = () => {
        q.textContent = '';
        q.append(seg(Object.keys(QUAL).map((k) => [k, tr(QUAL[k][0].toUpperCase() + QUAL[k].slice(1)), !triadNotes(ex.root, k, 0)]), ex.qual, (v) => { ex.qual = v; draw(); }));
      };
      refresh();
      body.append(field('Kind', q), field('Position', seg([[0, tr('Root position')], [1, tr('1st inversion')], [2, tr('2nd inversion')]], ex.inv || 0, (v) => { ex.inv = +v; draw(); })), field('Clef', clefSeg()));
    } else if (ex.kind === 'interval') {
      body.append(field('Lower note', noteRow(() => ex.low, (n) => { ex.low = n; })));
      body.append(field('Number', seg([2, 3, 4, 5, 6, 7, 8].map((n) => [n, tr(IV_NAME[n])]), ex.num, (v) => { ex.num = +v; if (!above(ex.low, ex.num, ex.q)) ex.q = isPerfect(ex.num) ? 'P' : 'M'; refresh(); draw(); })));
      const q = el('div'); refresh = () => {
        q.textContent = '';
        const opts = (isPerfect(ex.num) ? ['d', 'P', 'A'] : ['d', 'm', 'M', 'A']).map((k) => [k, tr(IQ_NAME[k][0].toUpperCase() + IQ_NAME[k].slice(1)), !above(ex.low, ex.num, k)]);
        if (!opts.some(([k, , d]) => k === ex.q && !d)) ex.q = (opts.find(([, , d]) => !d) || ['P'])[0];
        q.append(seg(opts, ex.q, (v) => { ex.q = v; draw(); }));
      };
      refresh();
      body.append(field('Quality', q), field('Played', seg([[0, tr('Together')], [1, tr('One after the other')]], ex.mel ? 1 : 0, (v) => { ex.mel = +v ? 1 : 0; draw(); })), field('Clef', clefSeg()));
    } else if (ex.kind === 'note') {
      body.append(field('Note', noteRow(() => ex.n, (n) => { ex.n = n; }, true)), field('Length', seg([['w', tr('Whole')], ['h', tr('Half')], ['q', tr('Quarter')], ['8', tr('Eighth')]], ex.d || 'w', (v) => { ex.d = v; draw(); })), field('Clef', clefSeg()));
    } else if (ex.kind === 'key') {
      const sel = el('select');
      for (let f = -7; f <= 7; f++) { const o = el('option', '', keyName(f) + (f ? ' · ' + Math.abs(f) + ' ' + (f > 0 ? '♯' : '♭') : '')); o.value = f; sel.append(o); }
      sel.value = ex.fifths; sel.addEventListener('change', () => { ex.fifths = +sel.value; draw(); });
      body.append(field('Key', sel), field('Clef', clefSeg()));
    } else if (ex.kind === 'time') {
      const [n0, d0] = String(ex.time).split('/');
      const st = { n: n0, d: d0 }, set = () => { ex.time = st.n + '/' + st.d; draw(); };
      body.append(field('Beats in a bar', seg(['2', '3', '4', '5', '6', '7', '9', '12'].map((v) => [v, v]), st.n, (v) => { st.n = v; set(); })), field('Each beat', seg([['2', '2 · ' + tr('half')], ['4', '4 · ' + tr('quarter')], ['8', '8 · ' + tr('eighth')]], st.d, (v) => { st.d = v; set(); })), field('Clef', clefSeg()));
    } else if (ex.kind === 'clef') {
      body.append(field('Clef', clefSeg()));
    } else if (ex.kind === 'rhythm') {
      const inp = el('input'); inp.type = 'text'; inp.className = 'ex-rhythm'; inp.value = ex.r; inp.spellcheck = false; inp.autocomplete = 'off'; inp.setAttribute('translate', 'no');
      inp.addEventListener('input', () => { ex.r = inp.value.trim(); try { draw(); } catch { what.textContent = tr('Not a rhythm yet'); keep.disabled = true; } });
      const nw = el('button', 'btn small', tr('New rhythm')); nw.type = 'button';
      const bars = () => Math.max(1, (barSums(ex.r) || [0, 0]).length);
      nw.addEventListener('click', () => { ex.r = newRhythm(ex.time, bars()); inp.value = ex.r; draw(); });
      const ts = seg(['2/4', '3/4', '4/4', '2/2', '3/8', '6/8', '9/8', '12/8'].map((v) => [v, v]), ex.time, (v) => { ex.time = v; if ((wrongBars(ex.r, ex.time) || [1]).length) { ex.r = newRhythm(ex.time, bars()); inp.value = ex.r; } draw(); });
      const help = el('p', 'hint', tr('w whole · h half · q quarter · 8 eighth · 16 sixteenth · a dot after for dotted · r before for a rest · [ ] beamed · 3[ ] a triplet · | a bar line'));
      const row = el('div', 'ex-row'); row.append(inp, nw);
      body.append(field('Time', ts), field('Rhythm', row), help);
    }
    const row = el('div', 'ask-row'), no = el('button', 'btn', tr('Cancel'));
    row.append(no, keep); box.append(row); back.append(box); document.body.append(back);
    const done = (v) => { back.remove(); resolve(v); };
    no.addEventListener('click', () => done(null)); keep.addEventListener('click', () => done(ex));
    back.addEventListener('click', (e) => { if (e.target === back) done(null); });
    requestAnimationFrame(draw);
  });
}
