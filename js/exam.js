// The parts of a theory paper that can be changed where they are: a chord, an interval, a note, a key
// signature, a time signature, a clef, a rhythm. Each is engraved music on the page that keeps what it
// is (ex) beside its music (m); tapping it opens a small chooser with the music as it will look, and
// whatever is chosen is spelled the way a musician writes it (a minor third above B is D, not C𝄪;
// every bar of a rhythm adds up to its time signature).
import { engrave, drawMusic, midiOf, majorFifths, keyAccs, CLEFS, parsePitch, pitchStr } from './engrave.js';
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
const TRIADS = { maj: [['M', 3], ['P', 5]], min: [['m', 3], ['P', 5]], dim: [['m', 3], ['d', 5]], aug: [['M', 3], ['A', 5]],
  // (the sevenths: dominant, major, minor, half-diminished and diminished)
  dom7: [['M', 3], ['P', 5], ['m', 7]], maj7: [['M', 3], ['P', 5], ['M', 7]], min7: [['m', 3], ['P', 5], ['m', 7]], hdim7: [['m', 3], ['d', 5], ['m', 7]], dim7: [['m', 3], ['d', 5], ['d', 7]] };
export const QUAL = { maj: 'major', min: 'minor', dim: 'diminished', aug: 'augmented', dom7: 'dominant 7th', maj7: 'major 7th', min7: 'minor 7th', hdim7: 'half-diminished 7th', dim7: 'diminished 7th' };
export const isSeventh = (q) => /7$/.test(q || '');
// a chord's notes from the bottom up, in its position (0 root, 1 first inversion, 2 second, 3 third for a 7th)
export function triadNotes(root, qual, inv = 0) {
  const parts = TRIADS[qual] || TRIADS.maj, ns = [root];
  for (const [q, n] of parts) { const x = above(root, n, q); if (!x) return null; ns.push(x); }
  const k = Math.min(inv, ns.length - 1), up = (n) => ({ ...n, o: n.o + 1 });
  return [...ns.slice(k), ...ns.slice(0, k).map(up)];
}
// a chord symbol, as in a lead sheet or a jazz chart: C, Cm, C°, C+, C7, Cmaj7, Cm7, Cø7, C°7, and the bass
// after a slash when it is not the root (C/E)
const SYM_Q = { maj: '', min: 'm', dim: '°', aug: '+', dom7: '7', maj7: 'maj7', min7: 'm7', hdim7: 'ø7', dim7: '°7' };
const SYM_A = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
export function chordSymbol(ex) {
  const ns = triadNotes(ex.root, ex.qual, 0); if (!ns) return '';
  const nm = (n) => LET[n.L] + SYM_A[n.a], b = ex.inv ? ns[Math.min(ex.inv, ns.length - 1)] : null;
  return nm(ex.root) + SYM_Q[ex.qual] + (b ? '/' + nm(b) : '');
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

// ---------- melodies ----------
// A melody written out in a line of text, the way the rhythms are, with each note's pitch before its
// length: "D4/q F#4/q. [G4/8 A4/8] | B4/h r/q |." — a chord is "C4+E4+G4/h", a rest "r/q", an empty
// place for the answer "x/w", a tie "~" after the note, a stem up or down "^" or "_", words under the
// note in braces at the end ("{6,4}": a comma starts a new line, for the figures of a figured bass), and
// "/" alone starts a new line of music.
const BARS = new Set(['|', '||', '|.']);
function melTok(tok0) {
  let tok = tok0, lab = null, tu = 0, open = false, close = false, stem = 0;
  const lm = /\{([^}]*)\}$/.exec(tok); if (lm) { lab = lm[1].replace(/,/g, '\n').replace(/_/g, ' '); tok = tok.slice(0, lm.index); }
  if (/^3\[/.test(tok)) { tu = 3; tok = tok.slice(2); open = true; } else if (tok.startsWith('[')) { tok = tok.slice(1); open = true; }
  if (tok.endsWith(']')) { tok = tok.slice(0, -1); close = true; }
  const tie = tok.endsWith('~'); if (tie) tok = tok.slice(0, -1);
  if (tok.endsWith('^')) { stem = 1; tok = tok.slice(0, -1); } else if (tok.endsWith('_')) { stem = -1; tok = tok.slice(0, -1); }
  const dot = tok.endsWith('.'); if (dot) tok = tok.slice(0, -1);
  let pit, d;
  if (/^[rx]/.test(tok) && !tok.includes('/')) { pit = tok[0]; d = tok.slice(1); } else [pit, d] = tok.split('/');
  if (!(d in BEATS)) return null;
  const n = pit === 'r' || pit === 'x' ? { r: d, ...(pit === 'x' ? { hide: 1 } : {}) } : { p: pit.includes('+') ? pit.split('+') : pit, d };
  if (n.p && (Array.isArray(n.p) ? n.p : [n.p]).some((q) => !/^[A-G](bb|b|##|#|n)?\d$/.test(q))) return null;
  if (dot) n.dot = 1; if (tie) n.tie = 1; if (tu) n.tu = tu; if (stem && n.p) n.stem = stem; if (lab != null) n.lab = lab;
  return { n, open, close, rt: (tu ? '3[' : open ? '[' : '') + (n.r ? 'r' : '') + d + (dot ? '.' : '') + (close ? ']' : '') };
}
// the notes for the engraver (null when a note cannot be read)
export function melNotes(str) {
  const out = []; let inB = false, beam = [];
  const flush = () => { if (beam.length === 1) { delete beam[0].b; delete beam[0].tu; } else if (beam.length) { beam[0].b = '['; for (let i = 1; i < beam.length - 1; i++) beam[i].b = '-'; beam[beam.length - 1].b = ']'; } beam = []; };
  for (const tok of String(str).trim().split(/\s+/)) {
    if (!tok) continue;
    if (BARS.has(tok)) { out.push({ bar: tok }); continue; }
    if (tok === '/') { out.push({ brk: 1 }); continue; }
    const r = melTok(tok); if (!r) return null;
    if (r.open) { inB = true; beam = []; }
    out.push(r.n); if (inB && !r.n.r) beam.push(r.n);
    if (r.close) { flush(); inB = false; }
  }
  return out;
}
// the melody's rhythm alone, in the rhythms' own words (for adding up its bars)
export function melRhythm(str) {
  const out = [];
  for (const tok of String(str).trim().split(/\s+/)) {
    if (!tok || tok === '/') continue;
    if (BARS.has(tok)) { out.push('|'); continue; }
    const r = melTok(tok); if (!r) return null; out.push(r.rt);
  }
  while (out.length && out[out.length - 1] === '|') out.pop();
  return out.join(' ');
}
// the bars of a melody that do not add up (an upbeat, pick: the first bar and the last make one bar)
export function melWrong(ex) {
  const r = melRhythm(ex.s); if (r == null) return null;
  const s = barSums(r); if (!s) return null;
  const L = barLen(ex.time), bad = [];
  s.forEach((x, i) => { if (ex.pick && (i === 0 || i === s.length - 1)) return; if (Math.abs(x - L) > 1e-6) bad.push(i + 1); });
  if (ex.pick && (s.length < 2 || Math.abs(s[0] + s[s.length - 1] - L) > 1e-6 || s[0] >= L)) bad.unshift(1);
  return bad;
}

// ---------- the music of each kind ----------
export function exMusic(ex) { return { wrap: false, ...exMusic0(ex) }; }
function exMusic0(ex) {
  const clef = ex.clef || 'treble', key = ex.key ?? null, ws = ex.ws;
  switch (ex.kind) {
    // (sym: its chord symbol above the staff, as on a lead sheet; nosym: the symbol asked for, so not shown)
    case 'chord': { const ns = triadNotes(ex.root, ex.qual, ex.inv || 0) || [ex.root]; return { clef, key, ws: ws || 9, title: ex.sym ? chordSymbol(ex) : '', notes: ex.hide ? [{ r: 'w', hide: 1 }] : [{ p: ns.map(ps), d: 'w' }] }; }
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
    case 'melody': return { clef, key, time: ex.notime ? null : ex.time, ws: ws || 50, wrap: !!ex.wrap, even: ex.even ? 1 : 0, title: ex.title || '', notes: melNotes(ex.s) || [] };
    default: return { clef, key, ws: 8, notes: [] };
  }
}
// what it is, in words (shown in the chooser; the paper itself never gives the answer away)
export function exName(ex) {
  const nm = (n) => noteName(n.L, n.a);
  switch (ex.kind) {
    case 'chord': return (ex.sym || isSeventh(ex.qual) ? chordSymbol(ex) + ' · ' : '') + nm(ex.root) + ' ' + tr(QUAL[ex.qual]) + ' · ' + tr(['root position', 'first inversion', 'second inversion', 'third inversion'][ex.inv || 0]);
    case 'interval': return tr(IQ_NAME[ex.q]) + ' ' + (ex.c ? (ex.num + 7 * ex.c) + 'th' : tr(IV_NAME[ex.num])) + ' · ' + nm(ex.low) + '–' + nm(above(ex.low, ex.num, ex.q) || ex.low);
    case 'note': return nm(ex.n) + ex.n.o;
    case 'key': return keyName(ex.fifths);
    case 'time': return ex.time;
    case 'clef': return tr({ treble: 'Treble clef', bass: 'Bass clef', alto: 'Alto clef', tenor: 'Tenor clef' }[ex.clef]);
    case 'rhythm': { const w = wrongBars(ex.r, ex.time); return w && w.length ? tr('Bar') + ' ' + w.join(', ') + ': ' + tr('does not add up') : tr('Every bar adds up'); }
    case 'melody': { const w = melWrong(ex); return !w ? tr('Not a melody yet') : w.length ? tr('Bar') + ' ' + w.join(', ') + ': ' + tr('does not add up') : (ex.key != null ? keyName(ex.key) + ' · ' : '') + tr('Every bar adds up'); }
    default: return '';
  }
}

// ---------- changing a melody or a rhythm by touch ----------
// The notes as a list (a bar line, a new line, or a note or rest with its length, dot, tie, stem,
// words, and whether it is in a triplet), and back to the line of text, the quavers and semiquavers
// beamed beat by beat as a musician writes them.
export function exItems(ex) {
  const out = []; let trip = false;
  const str = ex.kind === 'rhythm' ? ex.r : ex.s;
  for (let tok of String(str || '').trim().split(/\s+/)) {
    if (!tok) continue;
    if (BARS.has(tok)) { out.push({ bar: tok }); continue; }
    if (tok === '/') { out.push({ brk: 1 }); continue; }
    const t3 = /^3\[/.test(tok); if (t3) trip = true;
    const close = /\](\{[^}]*\})?$/.test(tok);
    if (ex.kind === 'rhythm') {
      tok = tok.replace(/^3?\[/, '').replace(/\]$/, '');
      const tie = tok.endsWith('~'); if (tie) tok = tok.slice(0, -1);
      const dot = tok.endsWith('.'); if (dot) tok = tok.slice(0, -1);
      const rest = tok.startsWith('r'); if (rest) tok = tok.slice(1);
      if (!(tok in BEATS)) return null;
      out.push({ rest, d: tok, dot: dot ? 1 : 0, tie: tie ? 1 : 0, tu: trip ? 3 : 0 });
    } else {
      const r = melTok(tok); if (!r) return null; const n = r.n;
      out.push({ rest: !!n.r, hide: n.hide ? 1 : 0, p: n.p || null, d: n.r || n.d, dot: n.dot ? 1 : 0, tie: n.tie ? 1 : 0, stem: n.stem || 0, lab: n.lab ?? null, tu: trip ? 3 : 0 });
    }
    if (close) trip = false;
  }
  return out;
}
export function exWrite(ex, items) {
  const [tn, td] = String(ex.time || '4/4').split('/').map(Number);
  const beat = td === 8 && tn % 3 === 0 ? 1.5 : td === 2 ? 2 : td === 8 ? 0.5 : 1;
  const len = (it) => BEATS[it.d] * (it.dot ? 1.5 : 1) * (it.tu ? 2 / 3 : 1);
  const mk = items.map(() => ({ open: '', close: '' }));
  const beamable = (x) => x && !x.bar && !x.brk && !x.rest && !x.tu && (x.d === '8' || x.d === '16');
  let pos = 0, i = 0;
  while (i < items.length) {
    const it = items[i];
    if (it.bar || it.brk) { if (it.bar) pos = 0; i++; continue; }
    if (it.tu) { let j = i; while (j < items.length && items[j].tu && !items[j].bar && !items[j].brk && j - i < 3) j++;
      if (j - i > 1) { mk[i].open = '3['; mk[j - 1].close = ']'; } else items[i].tu = 0;
      for (let k = i; k < j; k++) pos += len(items[k]); i = j; continue; }
    if (beamable(it)) { const b0 = Math.floor(pos / beat + 1e-6); let j = i, p = pos;
      while (j < items.length && beamable(items[j]) && Math.floor(p / beat + 1e-6) === b0) { p += len(items[j]); j++; }
      if (j - i > 1) { mk[i].open = '['; mk[j - 1].close = ']'; }
      pos = p; i = j; continue; }
    pos += len(it); i++;
  }
  const toks = items.map((it, k) => {
    if (it.bar) return it.bar; if (it.brk) return '/';
    const tail = (it.dot ? '.' : '') + (it.stem ? (it.stem > 0 ? '^' : '_') : '') + (it.tie ? '~' : '') + mk[k].close;
    if (ex.kind === 'rhythm') return mk[k].open + (it.rest ? 'r' : '') + it.d + (it.dot ? '.' : '') + (it.tie ? '~' : '') + mk[k].close;
    const head = it.rest ? (it.hide ? 'x' : 'r') + '/' + it.d : (Array.isArray(it.p) ? it.p.join('+') : it.p) + '/' + it.d;
    return mk[k].open + head + tail + (it.lab != null ? '{' + String(it.lab).replace(/\n/g, ',').replace(/ /g, '_') + '}' : '');
  });
  return toks.join(' ');
}
const MID_P = { treble: 'B4', bass: 'D3', alto: 'C4', tenor: 'A3' };
// a pitch moved by steps of the scale (into the key's own sharps and flats), or put on a line or space
function stepPitch(p, k, key) { const q = parsePitch(p); if (!q) return p; let d = q.o * 7 + q.L + k; const L = ((d % 7) + 7) % 7, o = Math.floor(d / 7); return pitchStr(L, keyAccs(key ?? 0)[L], o); }
function pitchAt(step, clef, key) { const d = (CLEFS[clef] || CLEFS.treble).bottom + step, L = ((d % 7) + 7) % 7, o = Math.floor(d / 7); return pitchStr(L, keyAccs(key ?? 0)[L], o); }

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
const TITLE = { melody: 'Change the melody', chord: 'Change the chord', interval: 'Change the interval', note: 'Change the note', key: 'Change the key signature', time: 'Change the time signature', clef: 'Change the clef', rhythm: 'Change the rhythm' };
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
      // (the chord itself, even where the page shows only its symbol; the symbol is in the words under it)
      const m = exMusic(ex.kind === 'chord' ? { ...ex, hide: 0, sym: 0 } : ex), L = engrave(m), dpr = Math.min(3, window.devicePixelRatio || 1);
      const W = Math.min(paper.clientWidth - 24 || 300, ex.kind === 'rhythm' || ex.kind === 'melody' ? 520 : 210), H = Math.round(W * (L.hs / L.ws));
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      // (the note chosen to change: a soft mark behind it)
      const k = Math.min(W / L.ws, H / L.hs); geo = { L, W, H, k, ox: W / 2 - (L.ws * k) / 2, oy: H / 2 - (L.hs * k) / 2 };
      if (ed && ed.sel >= 0) { const c = colAt(ed.sel); if (c) { g.fillStyle = 'rgba(46,100,230,.15)';
        // (the whole height of its line, a little either side of the note)
        const x = geo.ox + (c.x - 0.9) * k, y = geo.oy + (c.sys.y0 + 0.2) * k, w = 2.6 * k, hh = Math.max(2, (c.sys.y1 - c.sys.y0 - 0.4)) * k;
        g.beginPath(); g.roundRect ? g.roundRect(x, y, w, hh, 0.7 * k) : g.rect(x, y, w, hh); g.fill(); } }
      g.save(); g.translate(W / 2, H / 2); drawMusic(g, m, W, H, '#1d1d1f'); g.restore();
      what.textContent = exName(ex);
      const bad = (ex.kind === 'rhythm' && (wrongBars(ex.r, ex.time) || [1]).length > 0) || (ex.kind === 'melody' && (melWrong(ex) || [1]).length > 0);
      // (music with mistakes on purpose — a question that asks for them to be found — keeps them)
      what.classList.toggle('warn', bad); keep.disabled = bad && !ex.mistakes;
    };
    const keep = el('button', 'btn primary', tr('Keep'));
    let geo = null, ed = null;
    // (the place of the n-th note or rest in the music drawn: its system and its middle)
    const colAt = (n) => { if (!geo) return null; let i = 0; for (const sys of geo.L.systems) for (const c of sys.cols) { if (c.kind !== 'note' && c.kind !== 'rest') continue; if (i === n) return { x: c.x, sys }; i++; } return null; };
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
    // (the line of text, for whoever wants to type it: folded away under the buttons)
    const typed = (...kids) => { const d = el('details', 'ex-typed'); d.append(el('summary', '', tr('Type the notes instead'))); d.append(...kids); return d; };
    // Tap a note on the staff to choose it (tap it again higher or lower to move it there); the
    // buttons give it another length, a dot, make it a rest, move it a step, sharpen or flatten it,
    // add a note after it, take it away, or add a bar at the end.
    function touchEditor(inp) {
      const mel = ex.kind === 'melody';
      ed = { sel: -1 };
      const items = () => exItems(ex) || [];
      const notesOf = (its) => its.map((x, i) => (x.bar || x.brk ? -1 : i)).filter((i) => i >= 0);
      const commit = (its, sel) => { const str = exWrite(ex, its); if (mel) ex.s = str; else ex.r = str; inp.value = str; ed.sel = sel; draw(); sync(); };
      const cur = () => { const its = items(), ns = notesOf(its); return { its, ns, i: ns[ed.sel] ?? -1 }; };
      const lastPitch = (its, before) => { for (let j = before; j >= 0; j--) if (its[j] && its[j].p) return Array.isArray(its[j].p) ? its[j].p[0] : its[j].p; return MID_P[ex.clef || 'treble'] || 'B4'; };
      const wrap = el('div', 'ex-touch');
      const hint = el('p', 'hint', tr(mel ? 'Tap a note to change it. Tap it again higher or lower to move it there.' : 'Tap a note to change it.'));
      const g1 = el('div', 'ex-tools ex-g7'), g2 = el('div', 'ex-tools ex-g5'), g3 = el('div', 'ex-tools ex-acts');
      const DUR = [['w', '\uE1D2', 'Whole'], ['h', '\uE1D3', 'Half'], ['q', '\uE1D5', 'Quarter'], ['8', '\uE1D7', 'Eighth'], ['16', '\uE1D9', 'Sixteenth']];
      const btn = (label, f, cls = '', aria = '') => { const b = el('button', 'btn small ' + cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', tr(aria)); b.addEventListener('click', f); return b; };
      // (a sign of the music font drawn centred in its button: the font's own baseline put them all
      // at different heights)
      const glyph = (b, gch) => { b.textContent = ''; const c = document.createElement('canvas'), z = Math.min(3, devicePixelRatio || 1), S = 30;
        c.width = c.height = S * z; c.style.width = c.style.height = S + 'px'; b.append(c);
        const draw = () => { const g = c.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, S, S); g.font = '24px Bravura'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
          g.fillStyle = getComputedStyle(b).color || '#111'; const m = g.measureText(gch);
          const w = (m.actualBoundingBoxRight || 0) + (m.actualBoundingBoxLeft || 0), h = (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0);
          g.fillText(gch, (S - w) / 2 + (m.actualBoundingBoxLeft || 0), (S - h) / 2 + (m.actualBoundingBoxAscent || 0)); };
        b.__draw = draw; draw(); if (document.fonts) document.fonts.load('24px Bravura').then(draw).catch(() => {}); };
      const durB = DUR.map(([d, gch, name]) => { const b = btn(gch, () => { const c = cur(); if (c.i < 0) return; c.its[c.i] = { ...c.its[c.i], d, ...(d === 'w' || d === '16' ? { dot: 0 } : {}) }; commit(c.its, ed.sel); }, 'mus-b', name); b.dataset.d = d; b.setAttribute('translate', 'no'); glyph(b, gch); return b; });
      const dotB = btn('', () => { const c = cur(); if (c.i < 0) return; c.its[c.i] = { ...c.its[c.i], dot: c.its[c.i].dot ? 0 : 1 }; commit(c.its, ed.sel); }, 'mus-b', 'Dotted');
      glyph(dotB, '\uE1D5\uE1E7');
      const restB = btn('', () => { const c = cur(); if (c.i < 0) return; const it = c.its[c.i];
        c.its[c.i] = it.rest ? { ...it, rest: false, hide: 0, p: it.p || lastPitch(c.its, c.i - 1) } : { ...it, rest: true, tie: 0 }; commit(c.its, ed.sel); });
      restB.classList.add('mus-b'); restB.setAttribute('aria-label', tr('Rest')); glyph(restB, '\uE4E5');
      g1.append(...durB, dotB, restB);
      const move = (k) => { const c = cur(); if (c.i < 0 || c.its[c.i].rest) return; const it = c.its[c.i];
        c.its[c.i] = { ...it, p: Array.isArray(it.p) ? it.p.map((q) => stepPitch(q, k, ex.key)) : stepPitch(it.p, k, ex.key) }; commit(c.its, ed.sel); };
      const acc = (a) => { const c = cur(); if (c.i < 0 || c.its[c.i].rest) return; const it = c.its[c.i];
        const f = (q) => { const z = parsePitch(q); return !z ? q : a === 0 && keyAccs(ex.key ?? 0)[z.L] ? LET[z.L] + 'n' + z.o : pitchStr(z.L, a, z.o); };
        c.its[c.i] = { ...it, p: Array.isArray(it.p) ? it.p.map(f) : f(it.p) }; commit(c.its, ed.sel); };
      if (mel) { const accB = [['\uE260', -1, 'Flat'], ['\uE261', 0, 'Natural'], ['\uE262', 1, 'Sharp']].map(([gch, a, name]) => { const b = btn('', () => acc(a), 'mus-b acc', name); b.dataset.acc = a; glyph(b, gch); return b; });
        g2.append(btn('▲', () => move(1), '', 'Higher'), btn('▼', () => move(-1), '', 'Lower'), ...accB); }
      const prevB = btn('‹', () => { const c = cur(); if (ed.sel > 0) { ed.sel--; draw(); sync(); } void c; }, '', 'Previous note');
      const nextB = btn('›', () => { const c = cur(); if (ed.sel < c.ns.length - 1) { ed.sel++; draw(); sync(); } }, '', 'Next note');
      const addB = btn(tr('Add a note'), () => { const c = cur(); const at = c.i < 0 ? c.its.length : c.i + 1; const src = c.i >= 0 ? c.its[c.i] : { d: 'q' };
        const n = { rest: false, d: src.d || 'q', dot: src.dot || 0, tie: 0, stem: 0, lab: null, tu: 0, ...(mel ? { p: src.p && !src.rest ? (Array.isArray(src.p) ? src.p[0] : src.p) : lastPitch(c.its, at - 1) } : {}) };
        c.its.splice(at, 0, n); commit(c.its, notesOf(c.its).indexOf(at)); });
      const delB = btn(tr('Delete'), () => { const c = cur(); if (c.i < 0 || c.ns.length < 2) return; c.its.splice(c.i, 1);
        // (two bar lines left side by side: one goes)
        for (let j = c.its.length - 1; j > 0; j--) if (c.its[j].bar === '|' && c.its[j - 1].bar) c.its.splice(j, 1);
        commit(c.its, Math.max(0, ed.sel - 1)); }, 'ex-del');
      const barB = btn(tr('Add a bar'), () => { const its = cur().its;
        // (before the closing bar line, if there is one)
        let end = its.length; if (end && its[end - 1].bar && its[end - 1].bar !== '|') end--;
        const ins = []; if (end > 0 && !its[end - 1].bar) ins.push({ bar: '|' });
        // (an empty bar: rests that fill it, ready to be made notes)
        const first = end + ins.length;
        let left = barLen(ex.time || '4/4');
        // (a whole bar's rest where a bar is four crotchets long, as music is written)
        if (left === 4) { ins.push({ rest: true, d: 'w', dot: 0, tie: 0, tu: 0, lab: null, stem: 0 }); left = 0; }
        for (const [d, v, dot] of [['h', 3, 1], ['h', 2, 0], ['q', 1.5, 1], ['q', 1, 0], ['8', 0.5, 0], ['16', 0.25, 0]]) while (left >= v - 1e-6) { ins.push({ rest: true, d, dot, tie: 0, tu: 0, lab: null, stem: 0 }); left -= v; }
        its.splice(end, 0, ...ins);
        commit(its, notesOf(its).indexOf(first)); });
      g3.append(prevB, nextB, addB, delB, barB);
      wrap.append(hint, g1); if (mel) wrap.append(g2); wrap.append(g3);
      const sync = () => { const c = cur(); const it = c.i >= 0 ? c.its[c.i] : null;
        for (const b of durB) b.classList.toggle('on', !!it && it.d === b.dataset.d);
        dotB.classList.toggle('on', !!it && !!it.dot); restB.classList.toggle('on', !!it && !!it.rest);
        for (const b of [...durB, dotB, restB]) b.__draw && b.__draw();
        for (const b of [...wrap.querySelectorAll('button')]) if (b !== addB && b !== barB) b.disabled = !it; };
      cv.addEventListener('pointerdown', (e) => {
        if (!geo) return; e.preventDefault();
        const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left - geo.ox) / geo.k, my = (e.clientY - r.top - geo.oy) / geo.k;
        let best = -1, bd = 1e9, bsys = null, i = 0;
        for (const sys of geo.L.systems) for (const c of sys.cols) { if (c.kind !== 'note' && c.kind !== 'rest') continue;
          const inSys = my >= sys.y0 && my <= sys.y1, d = Math.abs(c.x - mx) + (inSys ? 0 : 1000);
          if (d < bd) { bd = d; best = i; bsys = sys; } i++; }
        if (best < 0) return;
        const again = best === ed.sel;
        ed.sel = best;
        // (tapped again, higher or lower: the note goes there)
        if (again && mel && bsys) { const c = cur(); const it = c.its[c.i];
          const step = Math.round(2 * (bsys.base - my)), p = pitchAt(step, ex.clef || 'treble', ex.key);
          if (it) { c.its[c.i] = { ...it, rest: false, hide: 0, p: Array.isArray(it.p) && !it.rest ? it.p : p }; if (!Array.isArray(it.p) || it.rest) { commit(c.its, best); return; } } }
        draw(); sync();
      });
      cv.style.touchAction = 'none'; cv.style.cursor = 'pointer';
      requestAnimationFrame(() => { ed.sel = notesOf(items()).length - 1; draw(); sync(); });
      inp.addEventListener('input', () => { const n = notesOf(items()).length; if (ed.sel >= n) ed.sel = n - 1; sync(); });
      return wrap;
    }
    // The simple way (melodies and rhythms): tap a note to choose it, tap the staff where it goes,
    // choose its length. A bar is always full: a longer note takes from what follows it in its bar, a
    // shorter one leaves a rest, and a length that does not fit cannot be chosen.
    function barEditor() {
      const mel = ex.kind === 'melody', EPS = 1e-6;
      const lenOf = (it) => BEATS[it.d] * (it.dot ? 1.5 : 1);
      const restsFor = (left) => { const out = [];
        for (const [d, v, dot] of [['w', 4, 0], ['h', 3, 1], ['h', 2, 0], ['q', 1.5, 1], ['q', 1, 0], ['8', 0.75, 1], ['8', 0.5, 0], ['16', 0.25, 0]])
          while (left >= v - EPS) { out.push({ rest: true, d, dot, tie: 0, tu: 0, lab: null, stem: 0 }); left -= v; }
        return out; };
      // the notes as bars (the lines kept where they were)
      let bars = [], brk = new Set(), endBar = '|.';
      { let cur = []; for (const it of exItems(ex) || []) { if (it.brk) { brk.add(bars.length + (cur.length ? 1 : 0)); continue; } if (it.bar) { if (cur.length) bars.push(cur); cur = []; endBar = it.bar; continue; } cur.push(it); } if (cur.length) { bars.push(cur); endBar = ''; } }
      if (!bars.length) bars = [restsFor(barLen(ex.time || '4/4'))];
      ed = { sel: 0 };
      // (as in Compose: a note value chosen below, then written on the staff with the pencil or a finger)
      const tool = { d: 'q', dot: 0, rest: false };
      const all = () => bars.flat();
      const at = () => { let n = ed.sel; for (let k = 0; k < bars.length; k++) { if (n < bars[k].length) return { b: k, i: n }; n -= bars[k].length; } return null; };
      const cur = () => { const q = at(); return q ? bars[q.b][q.i] : null; };
      const roomFor = () => { const q = at(); return q ? bars[q.b].slice(q.i).reduce((t, x) => t + lenOf(x), 0) : 0; };
      const lastPitch = () => { const f = all(); for (let n = ed.sel; n >= 0; n--) { const it = f[n]; if (it && it.p && !it.rest) return Array.isArray(it.p) ? it.p[0] : it.p; } return MID_P[ex.clef || 'treble'] || 'B4'; };
      const commit = () => {
        const its = []; bars.forEach((b, k) => { if (k && brk.has(k)) its.push({ brk: 1 }); its.push(...b); if (k < bars.length - 1) its.push({ bar: '|' }); else if (endBar) its.push({ bar: endBar }); });
        const str = exWrite(ex, its); if (mel) ex.s = str; else ex.r = str;
        ed.sel = Math.max(0, Math.min(ed.sel, all().length - 1)); draw(); sync();
      };
      const setLen = (d, dot) => {
        const q = at(); if (!q) return; const bar = bars[q.b], it = bar[q.i];
        const want = BEATS[d] * (dot ? 1.5 : 1), had = lenOf(it);
        if (want > roomFor() + EPS) return;
        it.d = d; it.dot = dot ? 1 : 0;
        if (want < had - EPS) bar.splice(q.i + 1, 0, ...restsFor(had - want));
        else if (want > had + EPS) { let need = want - had; while (need > EPS && bar[q.i + 1]) { const l = lenOf(bar[q.i + 1]); bar.splice(q.i + 1, 1); if (l > need + EPS) { bar.splice(q.i + 1, 0, ...restsFor(l - need)); need = 0; } else need -= l; } }
        commit();
      };
      // (a new time: the notes kept in order, each bar filled with rests where the next note does not fit)
      const retime = (t) => {
        ex.time = t; const L = barLen(t), out = []; let b = [], used = 0;
        for (const it of all()) { if (lenOf(it) > L + EPS) { it.d = L >= 4 ? 'w' : L >= 2 ? 'h' : L >= 1 ? 'q' : '8'; it.dot = 0; }
          const l = lenOf(it); if (used + l > L + EPS) { b.push(...restsFor(L - used)); out.push(b); b = []; used = 0; } b.push(it); used += l; }
        if (b.length) { b.push(...restsFor(L - used)); out.push(b); }
        while (out.length > 1 && out[out.length - 1].every((x) => x.rest)) out.pop();
        bars = out; brk = new Set(); for (let k = 4; k < bars.length; k += 4) brk.add(k); ed.sel = 0; commit();
      };
      const wrap = el('div', 'ex-touch');
      wrap.append(el('p', 'hint ex-how', tr(mel ? 'Choose a note below, then write it on the staff with the pencil or your finger. Slide it up or down to change it.' : 'Choose a note below, then write it on the line with the pencil or your finger.')));
      const g1 = el('div', 'ex-tools ex-g7'), g2 = el('div', 'ex-tools ex-g5'), g3 = el('div', 'ex-tools ex-acts ex-acts4');
      const btn = (label, f, cls = '', aria = '') => { const b = el('button', 'btn small ' + cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', tr(aria)); b.addEventListener('click', f); return b; };
      // (signs of the music font drawn centred in their buttons; a dotted note with room between the two)
      const glyph = (b, parts) => { b.textContent = ''; const c = document.createElement('canvas'), z = Math.min(3, devicePixelRatio || 1), S = 30, W = parts.length > 1 ? 40 : S;
        c.width = W * z; c.height = S * z; c.style.width = W + 'px'; c.style.height = S + 'px'; b.append(c);
        const paint = () => { const g = c.getContext('2d'); g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, W, S); g.font = '24px Bravura'; g.fillStyle = getComputedStyle(b).color || '#111';
          const ms = parts.map((t) => g.measureText(t)), ws = ms.map((m) => (m.actualBoundingBoxRight || 0) + (m.actualBoundingBoxLeft || 0)), gap = 6, tot = ws.reduce((a, x) => a + x, 0) + gap * (parts.length - 1);
          let x = (W - tot) / 2; parts.forEach((t, i) => { const m = ms[i], h = (m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0); g.fillText(t, x + (m.actualBoundingBoxLeft || 0), i ? (S + 6) / 2 + 4 : (S - h) / 2 + (m.actualBoundingBoxAscent || 0)); x += ws[i] + gap; }); };
        b.__draw = paint; paint(); if (document.fonts) document.fonts.load('24px Bravura').then(paint).catch(() => {}); };
      const DUR = [['w', '', 'Whole'], ['h', '', 'Half'], ['q', '', 'Quarter'], ['8', '', 'Eighth'], ['16', '', 'Sixteenth']];
      const durB = DUR.map(([d, gch, name]) => { const b = btn('', () => { tool.d = d; if (d === 'w' || d === '16') tool.dot = 0; sync(); }, 'mus-b', name); b.dataset.d = d; b.setAttribute('translate', 'no'); glyph(b, [gch]); return b; });
      const dotB = btn('', () => { tool.dot = tool.dot ? 0 : 1; sync(); }, 'mus-b', 'Dotted'); glyph(dotB, ['', '']);
      const restB = btn('', () => { tool.rest = !tool.rest; sync(); }, 'mus-b', 'Rest'); glyph(restB, ['']);
      g1.append(...durB, dotB, restB);
      const move = (k) => { const it = cur(); if (!it || it.rest) return; it.p = Array.isArray(it.p) ? it.p.map((q) => stepPitch(q, k, ex.key)) : stepPitch(it.p, k, ex.key); commit(); };
      const acc = (a) => { const it = cur(); if (!it || it.rest) return; const f = (q) => { const z = parsePitch(q); return !z ? q : a === 0 && keyAccs(ex.key ?? 0)[z.L] ? LET[z.L] + 'n' + z.o : pitchStr(z.L, a, z.o); }; it.p = Array.isArray(it.p) ? it.p.map(f) : f(it.p); commit(); };
      const upB = btn('▲', () => move(1), '', 'Higher'), dnB = btn('▼', () => move(-1), '', 'Lower');
      const accB = [['', -1, 'Flat'], ['', 0, 'Natural'], ['', 1, 'Sharp']].map(([gch, a, name]) => { const b = btn('', () => acc(a), 'mus-b acc', name); glyph(b, [gch]); return b; });
      if (mel) g2.append(upB, dnB, ...accB);
      const prevB = btn('‹', () => { if (ed.sel > 0) { ed.sel--; draw(); sync(); } }, '', 'Previous note');
      const nextB = btn('›', () => { if (ed.sel < all().length - 1) { ed.sel++; draw(); sync(); } }, '', 'Next note');
      const barB = btn(tr('Add a bar'), () => { bars.push(restsFor(barLen(ex.time || '4/4'))); ed.sel = all().length - bars[bars.length - 1].length; commit(); });
      // (a note taken away leaves its rest; a bar of rests alone goes)
      const emptyBar = () => { const q = at(); return q && bars[q.b].every((x) => x.rest) && bars.length > 1; };
      const delB = btn(tr('Delete'), () => { const it = cur(); if (!it) return; const q = at();
        if (!it.rest) { it.rest = true; it.tie = 0; } else if (emptyBar()) { bars.splice(q.b, 1); ed.sel = Math.max(0, all().length ? Math.min(ed.sel, all().length - 1) : 0); }
        commit(); }, 'ex-del');
      g3.append(prevB, nextB, barB, delB);
      wrap.append(g1); if (mel) wrap.append(g2); wrap.append(g3);
      // (the key, the time and the clef: set once, folded away under one line)
      const more = el('details', 'ex-typed ex-more'), sum = el('summary', ''); more.append(sum);
      const timeBox = el('div'), clefBox = el('div'), keySel = el('select');
      if (mel) { { const o = el('option', '', tr('No key signature')); o.value = ''; keySel.append(o); }
        for (let f = -7; f <= 7; f++) { const o = el('option', '', keyName(f) + (f ? ' · ' + Math.abs(f) + ' ' + (f > 0 ? '♯' : '♭') : '')); o.value = f; keySel.append(o); }
        keySel.value = ex.key == null ? '' : String(ex.key); keySel.addEventListener('change', () => { ex.key = keySel.value === '' ? null : +keySel.value; draw(); sync(); });
        more.append(field('Key', keySel)); }
      more.append(field('Time', timeBox)); if (mel) more.append(field('Clef', clefBox));
      wrap.append(more);
      const CLEF_N = { treble: 'Treble clef', bass: 'Bass clef', alto: 'Alto clef', tenor: 'Tenor clef' };
      const sync = () => {
        const it = cur(), room = roomFor();
        // (the note chosen to write, lit; one longer than a bar cannot be chosen)
        const L = barLen(ex.time || '4/4');
        for (const b of durB) { const d = b.dataset.d; b.disabled = BEATS[d] > L + EPS; b.classList.toggle('on', tool.d === d); }
        dotB.disabled = tool.d === 'w' || tool.d === '16' || BEATS[tool.d] * 1.5 > L + EPS; dotB.classList.toggle('on', !!tool.dot);
        restB.classList.toggle('on', tool.rest); void room;
        for (const b of [upB, dnB, ...accB]) b.disabled = !it || !!it.rest;
        prevB.disabled = ed.sel <= 0; nextB.disabled = ed.sel >= all().length - 1;
        delB.textContent = tr(it && it.rest && emptyBar() ? 'Delete the bar' : 'Delete'); delB.disabled = !it || (!!it.rest && !emptyBar());
        for (const b of [...durB, dotB, restB, ...accB]) b.__draw && b.__draw();
        sum.textContent = [mel ? (ex.key == null ? tr('No key signature') : keyName(ex.key).split(' · ')[0]) : '', ex.time, mel ? tr(CLEF_N[ex.clef || 'treble']) : ''].filter(Boolean).join(' · ');
        const times = ['2/4', '3/4', '4/4', '2/2', '3/8', '6/8', '9/8', '12/8']; if (ex.time && !times.includes(ex.time)) times.push(ex.time);
        timeBox.replaceChildren(seg(times.map((v) => [v, v]), ex.time, (v) => retime(v)));
        if (mel) clefBox.replaceChildren(clefSeg());
      };
      // Writing: where the pencil or finger touches, the note chosen goes, at that place of the bar
      // and (in a melody) on that line or space; it takes its time from what follows it in the bar,
      // or leaves a rest. Slid up or down, it follows. Too long for what is left of the bar, it is
      // made as long as fits.
      const hit = (e) => {
        const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left - geo.ox) / geo.k, my = (e.clientY - r.top - geo.oy) / geo.k;
        let best = -1, bd = 1e9, bsys = null, i = 0;
        for (const sys of geo.L.systems) for (const c of sys.cols) { if (c.kind !== 'note' && c.kind !== 'rest') continue;
          const d = Math.abs(c.x - mx) + (my >= sys.y0 - 2 && my <= sys.y1 + 2 ? 0 : 1000); if (d < bd) { bd = d; best = i; bsys = sys; } i++; }
        return { best, bsys, my };
      };
      const pitchFrom = (h) => pitchAt(Math.max(-6, Math.min(14, Math.round(2 * (h.bsys.base - h.my)))), ex.clef || 'treble', ex.key);
      const writeAt = (h) => {
        ed.sel = h.best; const q = at(); if (!q) return;
        const it = bars[q.b][q.i], room = roomFor();
        let d = tool.d, dot = tool.dot;
        if (BEATS[d] * (dot ? 1.5 : 1) > room + EPS) { dot = 0; for (const v of ['w', 'h', 'q', '8', '16']) { if (BEATS[v] <= room + EPS) { d = v; break; } } }
        it.rest = tool.rest; it.hide = 0; it.tie = 0;
        if (!tool.rest && mel && h.bsys) it.p = pitchFrom(h);
        else if (!tool.rest && mel) it.p = it.p || lastPitch();
        setLen(d, dot);
      };
      let drag = null;
      cv.addEventListener('pointerdown', (e) => {
        if (!geo) return; e.preventDefault();
        const h = hit(e); if (h.best < 0) return;
        try { cv.setPointerCapture(e.pointerId); } catch {}
        writeAt(h); drag = { id: e.pointerId, sel: ed.sel, sys: h.bsys };
      });
      cv.addEventListener('pointermove', (e) => {
        if (!drag || drag.id !== e.pointerId || !mel || tool.rest || !geo) return;
        const r = cv.getBoundingClientRect(), my = (e.clientY - r.top - geo.oy) / geo.k;
        const it = cur(); if (!it || it.rest || Array.isArray(it.p) || !drag.sys) return;
        const p = pitchFrom({ bsys: drag.sys, my }); if (p !== it.p) { it.p = p; commit(); }
      });
      const up = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.style.touchAction = 'none'; cv.style.cursor = 'pointer';
      requestAnimationFrame(() => { draw(); sync(); });
      return wrap;
    }
    // (a melody or rhythm with triplets: the editor that knows them)
    const simpleOK = () => !(exItems(ex) || []).some((x) => x.tu);
    if (ex.kind === 'chord') {
      body.append(field('Root', noteRow(() => ex.root, (n) => { ex.root = n; })));
      // (triads, and the sevenths too where the paper has them: a chord symbol or a seventh chord)
      const kinds = Object.keys(QUAL).filter((k) => ex.sym || isSeventh(ex.qual) || !isSeventh(k));
      const q = el('div', 'ex-kinds'), pos = el('div'); refresh = () => {
        q.textContent = ''; pos.textContent = '';
        // (the triads in one row, the sevenths in another)
        const row = (ks) => seg(ks.map((k) => [k, tr(QUAL[k][0].toUpperCase() + QUAL[k].slice(1)), !triadNotes(ex.root, k, 0)]), ks.includes(ex.qual) ? ex.qual : null, (v) => { ex.qual = v; if (!isSeventh(v) && ex.inv > 2) ex.inv = 2; refresh(); draw(); });
        q.append(row(kinds.filter((k) => !isSeventh(k))));
        if (kinds.some(isSeventh)) q.append(row(kinds.filter(isSeventh)));
        pos.append(seg([[0, tr('Root position')], [1, tr('1st inversion')], [2, tr('2nd inversion')], ...(isSeventh(ex.qual) ? [[3, tr('3rd inversion')]] : [])], ex.inv || 0, (v) => { ex.inv = +v; draw(); }));
      };
      refresh();
      body.append(field('Kind', q), field('Position', pos), field('Clef', clefSeg()));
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
      if (simpleOK()) body.append(barEditor()); else body.append(touchEditor(inp), field('Time', ts), typed(field('Rhythm', row), help));
    } else if (ex.kind === 'melody') {
      // the notes as a line of text, the key, the time and the clef (the notes keep their pitches)
      const inp = el('textarea'); inp.className = 'ex-rhythm ex-melody'; inp.rows = 3; inp.value = ex.s; inp.spellcheck = false; inp.autocomplete = 'off'; inp.setAttribute('translate', 'no');
      inp.addEventListener('input', () => { ex.s = inp.value.trim(); try { draw(); } catch { what.textContent = tr('Not a melody yet'); keep.disabled = true; } });
      const sel = el('select');
      { const o = el('option', '', tr('No key signature')); o.value = ''; sel.append(o); }
      for (let f = -7; f <= 7; f++) { const o = el('option', '', keyName(f) + (f ? ' · ' + Math.abs(f) + ' ' + (f > 0 ? '♯' : '♭') : '')); o.value = f; sel.append(o); }
      sel.value = ex.key == null ? '' : String(ex.key); sel.addEventListener('change', () => { ex.key = sel.value === '' ? null : +sel.value; draw(); });
      const times = ['2/4', '3/4', '4/4', '2/2', '3/8', '6/8', '9/8', '12/8', '5/4', '7/8', '3/2'];
      if (ex.time && !times.includes(ex.time)) times.push(ex.time);
      const ts = seg(times.map((v) => [v, v]), ex.time, (v) => { ex.time = v; draw(); });
      const help = el('p', 'hint', tr('Each note: its name and octave, / and its length (D4/q, F#4/h., Bb3/8) · r/q a rest · C4+E4+G4/h a chord · [ ] beamed · 3[ ] a triplet · ~ a tie · | a bar line · |. the end'));
      if (simpleOK()) body.append(barEditor()); else body.append(touchEditor(inp), typed(field('Notes', inp), help), field('Key', sel), field('Time', ts), field('Clef', clefSeg()));
    }
    const row = el('div', 'ask-row'), no = el('button', 'btn', tr('Cancel'));
    row.append(no, keep); box.append(row); back.append(box); document.body.append(back);
    const done = (v) => { back.remove(); resolve(v); };
    no.addEventListener('click', () => done(null)); keep.addEventListener('click', () => done(ex));
    back.addEventListener('click', (e) => { if (e.target === back) done(null); });
    requestAnimationFrame(draw);
  });
}
