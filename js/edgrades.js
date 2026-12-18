// Graded theory papers, Grades 1 to 8, and worksheets on one subject each, laid out the way graded
// theory exams are set (the papers of the British, Canadian and Australian boards were studied for
// what each grade asks; every question here is written anew): a paper of seven questions with their
// marks at Grades 1–5 (75 marks), harmony, composition and analysis at Grades 6–8 (100 marks), and
// the answers on pages of their own at the end, for the teacher.
// Every chord, interval, note, key signature, rhythm and melody is a part of its own that can be
// tapped and changed (exam.js); the answers that can be worked out from the music (the name of an
// interval, the key of a triad, the highest note of a melody…) are worked out from it, so they are
// spelled as a musician spells them and always agree with the question.
import { exMusic, above, triadNotes, melNotes, melRhythm, melWrong, barSums, chordSymbol } from './exam.js';
import { scaleNotes, scaleKey, majorFifths, midiOf, parsePitch } from './engrave.js';

// ---------- names, the way they are written in an answer ----------
const LET = 'CDEFGAB', ACC_T = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }, ACC_S = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' };
export const N = (s) => { const p = parsePitch(s); return { L: p.L, a: p.a, o: p.o }; };
const ps = (n) => LET[n.L] + ACC_S[n.a] + n.o;
export const nn = (n) => LET[n.L] + ACC_T[n.a];
const MAJ = { '-7': 'C♭', '-6': 'G♭', '-5': 'D♭', '-4': 'A♭', '-3': 'E♭', '-2': 'B♭', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F♯', 7: 'C♯' };
const MIN = { '-7': 'A♭', '-6': 'E♭', '-5': 'B♭', '-4': 'F', '-3': 'C', '-2': 'G', '-1': 'D', 0: 'A', 1: 'E', 2: 'B', 3: 'F♯', 4: 'C♯', 5: 'G♯', 6: 'D♯', 7: 'A♯' };
export const majKey = (f) => MAJ[f] + ' major', minKey = (f) => MIN[f] + ' minor';
// the letter of the key note of the major key with f sharps (+) or flats (−)
const TON = [0, 4, 1, 5, 2, 6, 3], tonicL = (f, minor = false) => (TON[((f % 7) + 7) % 7] + (minor ? 5 : 0)) % 7;
export const ord = (k) => (k === 1 ? 'unison' : k === 8 ? 'octave' : k === 15 ? 'double octave' : k + (k === 2 ? 'nd' : k === 3 ? 'rd' : 'th'));
const QN = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished' };
export const ivNum = (e) => ord(e.num + 7 * (e.c || 0));
export const ivFull = (e) => { const k = e.num + 7 * (e.c || 0); return k === 15 ? 'double octave' : QN[e.q] + ' ' + ord(k) + (e.c ? ' (compound ' + QN[e.q] + ' ' + ord(e.num) + ')' : ''); };
const QUALN = { maj: 'major', min: 'minor', dim: 'diminished', aug: 'augmented', dom7: 'dominant 7th', maj7: 'major 7th', min7: 'minor 7th', hdim7: 'half-diminished 7th', dim7: 'diminished 7th' };
const POS = ['root position', 'first inversion', 'second inversion', 'third inversion'];
export const chordName = (e) => nn(e.root) + ' ' + QUALN[e.qual] + ', ' + POS[e.inv || 0];
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const rn = (e, minor = false) => ROM[(e.root.L - tonicL(e.key || 0, minor) + 7) % 7] + (/7$/.test(e.qual) ? '7' : '') + 'abcd'[e.inv || 0];
// what is asked of each part, and its answer
export function answerOf(e, how) {
  switch (how) {
    case 'name': return nn(e.n);
    case 'maj': return majKey(e.fifths);
    case 'min': return minKey(e.fifths);
    case 'num': return ivNum(e);
    case 'iv': return ivFull(e);
    case 'tonic': return nn(e.root) + ' ' + QUALN[e.qual];
    case 'rn': return rn(e, false);
    case 'rnm': return rn(e, true);
    case 'chord': return chordName(e);
    case 'sym': return chordSymbol(e);
    case 'time': return e.time;
    default: return '';
  }
}

// ---------- reading a melody, for the answers worked out from it ----------
// its notes, each with its bar (from 1) and its pitch
export function melPitches(s) {
  const out = []; let bar = 1;
  for (const n of melNotes(s) || []) { if (n.bar) { bar++; continue; } if (!n.p) continue; for (const p of [].concat(n.p)) { const q = N(p); out.push({ ...q, bar, m: midiOf(q.L, q.a, q.o) }); } }
  return out;
}
const barsWith = (ns, m) => [...new Set(ns.filter((x) => x.m === m).map((x) => x.bar))];
export const highest = (s) => { const ns = melPitches(s), m = Math.max(...ns.map((x) => x.m)), n = ns.find((x) => x.m === m); return { name: nn(n), bars: barsWith(ns, m) }; };
export const lowest = (s) => { const ns = melPitches(s), m = Math.min(...ns.map((x) => x.m)), n = ns.find((x) => x.m === m); return { name: nn(n), bars: barsWith(ns, m) }; };
export const countOf = (s, name) => melPitches(s).filter((x) => nn(x) === name).length;
// the rhythm of each bar, in the rhythms' words
export const barRhythms = (s) => (melRhythm(s) || '').split('|').map((x) => x.trim());
export const sameRhythm = (s, k) => { const b = barRhythms(s); return b.map((r, i) => (i + 1 !== k && r === b[k - 1] ? i + 1 : 0)).filter(Boolean); };
// every note's stem down (a bass below another part on its staff)
export const stemsDown = (s) => String(s).replace(/([A-G][#b]*\d(?:\+[A-G][#b]*\d)*\/(?:16|w|h|q|8)\.?)/g, '$1_');
const list = (a) => (a.length < 2 ? String(a[0] ?? '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export const barsSay = (a) => (a.length === 1 ? 'bar ' + a[0] : 'bars ' + list(a));

// ---------- transposing ----------
// a pitch moved by an interval (num, q) up (dir 1) or down (−1), spelled by letter
function moveP(p, num, q, dir) {
  const n = N(p), C = { L: 0, a: 0, o: 4 }, t = above(C, num, q), semis = midiOf(t.L, t.a, t.o) - 60, steps = num - 1;
  const d = n.L + n.o * 7 + dir * steps, L = ((d % 7) + 7) % 7, o = Math.floor(d / 7), a = midiOf(n.L, n.a, n.o) + dir * semis - midiOf(L, 0, o);
  return ps({ L, a, o });
}
export function transpose(s, num, q, dir = 1) {
  return String(s).trim().split(/\s+/).map((tok) => tok.replace(/^(3?\[)?([A-G][^/{}\[\]]*?)(\/)/, (all, pre, pit) => (pre || '') + pit.split('+').map((x) => moveP(x, num, q, dir)).join('+') + '/')).join(' ');
}
// the key signature after moving by that interval
export const keyMove = (f, num, q, dir = 1) => { const t = above({ L: 0, a: 0, o: 4 }, num, q); return f + dir * majorFifths(t.L, t.a); };
export const octave = (s, dir = 1) => transpose(s, 8, 'P', dir);

// ---------- terms ----------
export const TERMS = {
  Allegro: 'quick, lively', Allegretto: 'fairly quick', Andante: 'at a walking pace', Andantino: 'a little faster than andante', Moderato: 'at a moderate speed', Lento: 'slow', Adagio: 'slow', Largo: 'slow and broad', Larghetto: 'rather slow', Grave: 'very slow, solemn', Vivace: 'lively, quick', Presto: 'very quick', Prestissimo: 'as fast as possible',
  'cresc.': 'gradually louder', 'dim.': 'gradually softer', 'decresc.': 'gradually softer', 'rit.': 'gradually slower', 'rall.': 'gradually slower', 'accel.': 'gradually faster', 'a tempo': 'back to the speed before', 'D.C. al Fine': 'repeat from the beginning up to Fine', 'D.S.': 'repeat from the sign',
  staccato: 'short, detached', legato: 'smoothly', tenuto: 'held, given its full length', mf: 'moderately loud', mp: 'moderately soft', pp: 'very soft', ff: 'very loud', p: 'soft', f: 'loud', sfz: 'with a sudden accent', fp: 'loud, then at once soft',
  cantabile: 'in a singing style', dolce: 'sweetly', espressivo: 'with expression', grazioso: 'gracefully', 'con moto': 'with movement', sostenuto: 'sustained', sempre: 'always', 'poco a poco': 'little by little', poco: 'a little', molto: 'very, much', assai: 'very', mezzo: 'half, moderately', fine: 'the end', ritenuto: 'held back at once',
  'meno mosso': 'slower', 'più mosso': 'quicker', allargando: 'broadening, getting slower', simile: 'in the same way', morendo: 'dying away', giocoso: 'playful, merry', leggiero: 'lightly', stringendo: 'pressing on, getting quicker', tranquillo: 'calm', senza: 'without', con: 'with',
  animato: 'animated, lively', deciso: 'with determination', marcato: 'marked, each note stressed', perdendosi: 'dying away', pesante: 'heavy', risoluto: 'bold, with resolve', 'con brio': 'with vigour', maestoso: 'majestic', mesto: 'sad', semplice: 'simple, plain', 'sotto voce': 'in an undertone, very quietly', vivo: 'lively', 'alla marcia': 'in the style of a march', subito: 'suddenly',
  'ad libitum': 'freely, as the player wishes', attacca: 'go straight on to the next movement', rubato: 'with some freedom of time', smorzando: 'dying away', calando: 'getting softer and slower', 'con forza': 'with force', agitato: 'agitated', scherzando: 'playfully', 'ma non troppo': 'but not too much', 'l’istesso tempo': 'at the same speed',
  lent: 'slow', vif: 'lively', doux: 'sweet, soft', très: 'very', cédez: 'hold back, slower', retenu: 'held back', modéré: 'at a moderate speed', sans: 'without',
  langsam: 'slow', lebhaft: 'lively', ruhig: 'calm', mässig: 'at a moderate speed', sehr: 'very', zart: 'tender, delicate', etwas: 'somewhat', 'mit Ausdruck': 'with expression',
  'sul ponticello': 'bow near the bridge', 'col legno': 'with the wood of the bow', 'pizz.': 'plucked', arco: 'with the bow', 'con sordino': 'with a mute', divisi: 'divided between the players', 'una corda': 'with the soft pedal', 'tre corde': 'release the soft pedal', tutti: 'everyone plays',
};

// ---------- the kit: the parts of a paper, laid down page after page ----------
export function gradeKit(H) {
  const { tbP, rule, rbox, box, mus, musBottom, ansBox, question, TH } = H;
  const T = () => tbP(false);
  const ex = (x, y, w, e) => mus(x, y, w, exMusic(e), { ex: e });
  const sub = (t, y, txt) => t('body', 0.125, y, txt, { w: 0.8, i: 1, fs: 0.0148, c: TH.soft });
  // (a paper can come in a look of its own: its head, page tops and answers' head given with H)
  const head = H.head ? (t, P) => H.head(t, P) : (t, P) => {
    const out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 1, 0.13, TH.ink),
      t('spaced', 0.07, 0.03, P.kicker, { w: 0.6, al: 'left', c: '#e9b48f', fs: 0.0135 }),
      t('heading', 0.07, 0.05, P.title, { w: 0.62, ff: 'baskerville', b: 0, fs: 0.042, c: '#ffffff' }),
      t('body', 0.07, 0.098, P.time ? 'Time allowed: ' + P.time + ' · answer every question' : P.sub || '', { w: 0.62, i: 1, fs: 0.0145, c: '#c4ccd8' })];
    if (P.total) out.push({ t: 'shape', k: 'circle', x: 0.85, y: 0.065, w: 0.13, h: 0.13 / 1.414, f: '#ffffff', a: 1, rot: 0 },
      t('spaced', 0.775, 0.04, 'Total', { w: 0.15, c: TH.acc, fs: 0.0105 }), t('heading', 0.775, 0.065, '/ ' + P.total, { w: 0.15, al: 'center', ff: 'baskerville', b: 0, fs: 0.022, c: TH.ink }));
    const fields = P.total ? [['Name', 0.07, 0.3], ['Candidate number', 0.4, 0.22], ['Date', 0.65, 0.28]] : [['Name', 0.07, 0.5], ['Date', 0.62, 0.31]];
    fields.forEach(([lab, x, w]) => out.push(t('spaced', x, 0.145, lab, { w, al: 'left', c: TH.soft, fs: 0.0095 }), rule(x, 0.185, w - 0.02, TH.line, 0.0012)));
    return out;
  };
  const pageTop = H.pageTop ? (t, P, n, ans = false) => H.pageTop(t, P, n, ans) : (t, P, n, ans = false) => [{ t: 'bg', c: '#ffffff', pat: '', a: 1 },
    t('spaced', 0.07, 0.035, P.foot + (ans ? ' · answers' : ''), { w: 0.6, al: 'left', c: TH.acc, fs: 0.0115 }), t('spaced', 0.6, 0.035, 'Page ' + n, { w: 0.33, al: 'right', c: TH.soft, fs: 0.0115 }), rule(0.07, 0.058, 0.86, TH.rule, 0.0012)];
  // the first page of the answers: a band in the accent colour
  const ansHead = H.ansHead ? (t, P) => H.ansHead(t, P) : (t, P) => [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 1, 0.1, TH.acc),
    t('spaced', 0.07, 0.025, P.foot + ' · for the teacher', { w: 0.7, al: 'left', c: '#fbe7da', fs: 0.0125 }),
    t('heading', 0.07, 0.045, 'Answers', { w: 0.6, ff: 'baskerville', b: 0, fs: 0.038, c: '#ffffff' }),
    t('body', 0.07, 0.12, 'Where a question has more than one good answer, one is given. If you change a question on the paper, change its answer here too.', { w: 0.86, i: 1, fs: 0.0142, c: TH.soft })];

  // A paper is a list of blocks, each drawn at a height and saying where it ends; they are laid down
  // page after page (a block that would run past the foot of a page starts the next one; a question's
  // heading stays with what follows it: b.keep). A block can carry its answers (b.ans), which are laid
  // down the same way on the answer pages.
  const flow = (t, first, top, P, blocks, ans = false) => {
    const pages = [first]; let y = top;
    const lay = (grp, y0) => { const items = []; let yy = y0; for (const b of grp) { const r = b(t, yy); items.push(...r.items); yy = r.bottom + 0.012; } return { items, bottom: yy - 0.012 }; };
    for (let i = 0; i < blocks.length;) {
      const grp = [blocks[i++]]; while (grp[grp.length - 1].keep && i < blocks.length) grp.push(blocks[i++]);
      let r = lay(grp, y);
      if (r.bottom > 0.935) { pages.push(pageTop(t, P, pages.length + 1 + (P.ansFrom || 0) * (ans ? 1 : 0), ans)); y = 0.08; r = lay(grp, y); }
      pages[pages.length - 1].push(...r.items); y = r.bottom + 0.012;
    }
    return { pages, y };
  };
  const paper = (P, blocks) => {
    const t = T(), { pages, y } = flow(t, head(t, P), 0.205, P, blocks);
    const last = pages[pages.length - 1];
    if (y < 0.9) last.push(rule(0.07, 0.9, 0.86, TH.rule, 0.0012), t('body', 0.07, 0.915, P.total ? 'End of the paper. Read your answers through once more.' : 'Check every answer once more.', { w: 0.86, al: 'center', i: 1, fs: 0.015, c: TH.soft }));
    // the answers, question by question
    const ab = []; let cur = null;
    for (const b of blocks) {
      if (b.q) { cur = { q: b.q, list: [] }; ab.push(cur); }
      if (b.ans && cur) cur.list.push(...[].concat(typeof b.ans === 'function' ? b.ans() : b.ans));
    }
    const ablocks = [];
    for (const g of ab) {
      if (!g.list.length) continue;
      ablocks.push(Object.assign((tt, yy) => { const it = tt('heading', 0.07, yy, g.q, { w: 0.86, fs: 0.0175, c: TH.ink, ff: 'avenir', b: 1 }); return { items: [it], bottom: yy + it.h }; }, { keep: 1 }));
      g.list.forEach((a, i) => {
        const more = i < g.list.length - 1;
        if (typeof a === 'function') ablocks.push(a);
        else if (typeof a === 'string') ablocks.push(Object.assign((tt, yy) => { const it = tt('body', 0.1, yy, a, { w: 0.83, fs: 0.0148, c: TH.ink, ff: 'avenir', lh: 1.4 }); return { items: [it], bottom: yy + it.h - 0.006 }; }, { keep: more && typeof g.list[i + 1] !== 'string' ? 1 : 0 }));
        else ablocks.push((tt, yy) => { const it = ex(a.x ?? 0.1, yy + 0.004, a.w || 0.55, a.ex); return { items: [it], bottom: musBottom(it) }; });
      });
    }
    if (!ablocks.length) return pages;
    const A = flow(t, ansHead(t, P), 0.16, { ...P, ansFrom: pages.length }, ablocks, true);
    return [...pages, ...A.pages];
  };

  // ---------- the blocks ----------
  const keep = (f) => Object.assign(f, { keep: 1 });
  // a question: its number, words and marks (q: the heading of its answers)
  const Q = (n, title, marks, s) => Object.assign(keep((t, y) => ({ items: [...question(t, y, n, title, marks), ...(s ? [sub(t, y + 0.032, s)] : [])], bottom: y + (s ? 0.058 : 0.035) })), { q: n + '  ' + title });
  const S = (s) => keep((t, y) => { const it = sub(t, y, s); return { items: [it], bottom: y + Math.max(0.028, it.h + 0.006) }; });
  const withAns = (f, ans) => (ans != null ? Object.assign(f, { ans }) : f);
  // one line of music (a rhythm or a melody), with its answer
  const LINE = (e, w = 0.55, ans = null, x = 0.125) => withAns((t, y) => { const it = ex(x, y, w, e); return { items: [it], bottom: musBottom(it) }; }, ans);
  // parts in a row, the same width each, an answer box under each; the answers worked out (how)
  const ROW = (items, o = {}) => {
    const { w = 0.09, bw = 0.09, span = 0.8, how = '', p = '', x0 = 0.125, boxes = true } = o;
    return withAns((t, y) => {
      const gap = items.length > 1 ? (span - w * items.length) / (items.length - 1) : 0, out = [];
      const its = items.map((e, i) => ex(x0 + i * (w + gap), y, w, e)), bot = Math.max(...its.map(musBottom));
      its.forEach((it) => { out.push(it); if (boxes) out.push(ansBox(it.x, bot + 0.006, bw, 0.032)); });
      return { items: out, bottom: bot + (boxes ? 0.045 : 0.01) };
    }, how ? (p ? p + ' ' : '') + items.map((e) => answerOf(e, how)).join(' · ') : null);
  };
  // an empty staff to write on, with words under each bar (labels)
  const BLANK = (clef, labels, o = {}) => withAns((t, y) => {
    const it = mus(o.x ?? 0.125, y, o.w ?? 0.8, { clef, key: o.key ?? null, time: o.time || null, ws: o.ws || 92, even: 1, notes: labels.flatMap((lab, i) => [{ r: 'w', hide: 1, lab }, { bar: i === labels.length - 1 ? '|.' : '|' }]) });
    return { items: [it], bottom: musBottom(it) + (o.gap || 0) };
  }, o.ans);
  const TERMSB = (words, p = '') => withAns((t, y) => {
    const out = [], cols = 2;
    words.forEach((w, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = 0.125 + c * 0.41, yy = y + r * 0.046;
      out.push(t('body', x, yy, w, { w: 0.18, i: 1, b: 1, fs: 0.0165, c: TH.ink, ff: 'baskerville' }), rule(x + 0.185, yy + 0.027, 0.2, TH.line, 0.0012));
    });
    return { items: out, bottom: y + Math.ceil(words.length / cols) * 0.046 };
  }, (p ? p + ' ' : '') + words.map((w) => w + ': ' + (TERMS[w] || '…')).join(' · '));
  // questions with a line for each answer (qs: [question, answer] or [question, () => answer])
  const LINES = (qs, o = {}) => withAns((t, y) => {
    const out = []; let yy = y;
    qs.forEach(([q]) => { const it = t('body', 0.125, yy, q, { w: o.qw || 0.52, fs: 0.0148, c: TH.ink, ff: 'avenir', lh: 1.3 }); out.push(it, rule(o.qw ? 0.14 + o.qw : 0.66, yy + it.h - 0.004, o.qw ? 0.79 - o.qw : 0.27, TH.line, 0.0012)); yy += Math.max(0.042, it.h + 0.016); });
    return { items: out, bottom: yy - 0.008 };
  }, () => qs.map(([q, a]) => { const m = /^\(([a-z]+)\)/.exec(q); return (m ? '(' + m[1] + ') ' : '') + (typeof a === 'function' ? a() : a); }).join('\n'));
  // multiple choice: a box to tick by each answer
  const MC = (q, opts, right, p = '') => withAns((t, y) => {
    const qi = t('body', 0.125, y, (p ? p + ' ' : '') + q, { w: 0.8, fs: 0.0148, c: TH.ink, ff: 'avenir' }), out = [qi], yy = y + qi.h + 0.01;
    const cw = 0.8 / opts.length;
    opts.forEach((o, i) => { const x = 0.125 + i * cw; out.push(rbox(x, yy, 0.026, 0.0184, '#ffffff', { lc: TH.line, lw: 0.0012 }), t('body', x + 0.035, yy - 0.002, o, { w: cw - 0.045, fs: 0.0152, c: TH.ink, ff: 'avenir' })); });
    return { items: out, bottom: yy + 0.026 };
  }, (p ? p + ' ' : '') + opts[right]);
  const TEXT = (s, o = {}) => withAns((t, y) => { const it = t('body', 0.125, y, s, { w: 0.8, fs: 0.0148, c: TH.ink, ff: 'avenir', lh: 1.4, ...o }); return { items: [it], bottom: y + it.h }; }, o.ans);
  // a few lines to write on
  const WRITE = (n = 3) => (t, y) => ({ items: Array.from({ length: n }, (_, i) => rule(0.125, y + 0.035 + i * 0.038, 0.8, TH.line, 0.0012)), bottom: y + 0.035 + (n - 1) * 0.038 + 0.01 });
  // staves one under another, the names of the parts at their left, joined by a line (a score); a
  // piece of several lines ("/" in each part) is laid out line by line, every part of a line together
  const SCORE = (parts, o = {}) => withAns((t, y) => {
    const out = [], x = o.x ?? 0.17, w = o.w ?? 0.76, rows = parts.map((pt) => String(pt.s).split(/\s\/\s/));
    let yy = y;
    rows[0].forEach((_, li) => {
      let top = null, bot = null;
      parts.forEach((pt, pi) => {
        const s1 = (rows[pi][li] || '').trim();
        const it = ex(x, yy, w, { kind: 'melody', clef: pt.clef, key: o.key ?? null, time: o.time, ws: o.ws || 60, even: 1, s: s1, ...(li ? { notime: 1 } : {}), ...(pt.title && !li ? { title: pt.title } : {}) });
        const sh = it.h, st = it.y - sh / 2;
        if (!li && pt.name) out.push(t('body', 0.06, st + sh * (pt.title ? 0.5 : 0.36), pt.name, { w: x - 0.07, fs: 0.0118, c: TH.soft, ff: 'avenir', al: 'right', i: 1 }));
        out.push(it);
        if (top == null) top = st + sh * (pt.title && !li ? 0.45 : 0.3); bot = st + sh * 0.62; yy = musBottom(it) - sh * 0.12;
      });
      if (parts.length > 1) out.push({ t: 'shape', k: 'line', x: x + 0.001, y: (top + bot) / 2, w: (bot - top) * 1.414, h: 0.01, lc: TH.ink, lw: 0.0016, a: 1, rot: Math.PI / 2 });
      yy += 0.018;
    });
    return { items: out, bottom: yy - 0.006 };
  }, o.ans);
  // a short piece with its questions kept beside it
  const MEL = (e, o = {}) => keep(withAns((t, y) => { const it = ex(o.x ?? 0.125, y, o.w ?? 0.8, e); return { items: [it], bottom: musBottom(it) }; }, o.ans));
  const ans = (e, w = 0.55, x = 0.1) => ({ ex: e, w, x });
  // several rhythms one under another, the candidate adding the time signature (their answers: the times)
  const TIMES = (list, p) => withAns((t, y) => { let yy = y; const items = []; list.forEach((e) => { const it = ex(0.125, yy, 0.55, { ...e, notime: 1 }); items.push(it); yy = musBottom(it) + 0.004; }); return { items, bottom: yy - 0.004 }; }, p + ' ' + list.map((e) => e.time).join(' · '));
  // rhythms without their bar lines (the answers: the rhythms with them)
  const BARLINES = (list, p) => withAns((t, y) => { let yy = y; const items = []; list.forEach((e) => { const it = ex(0.125, yy, 0.55, { ...e, nobars: 1 }); items.push(it); yy = musBottom(it) + 0.004; }); return { items, bottom: yy - 0.004 }; }, [p + ' The bar lines:', ...list.map((e) => ans({ ...e, nobars: 0 }))]);
  // cadences shown as a chord above and its bass below (two staves)
  const CAD = (pairs, key, p) => withAns((t, y) => {
    const out = []; let bot = 0; const cw = 0.8 / pairs.length;
    pairs.forEach(([a, b], i) => {
      const x = 0.125 + i * cw, up = ex(x, y, cw - 0.04, { kind: 'melody', clef: 'treble', key, time: null, ws: 18, s: a[0] + '/h ' + b[0] + '/h |.' });
      const lo = ex(x, musBottom(up) - up.h * 0.12, cw - 0.04, { kind: 'melody', clef: 'bass', key, time: null, ws: 18, s: a[1] + '/h ' + b[1] + '/h |.' });
      out.push(up, lo); bot = Math.max(bot, musBottom(lo));
    });
    pairs.forEach((_, i) => out.push(ansBox(0.125 + i * cw + (cw - 0.04) / 2, bot + 0.006, 0.17, 0.032)));
    return { items: out, bottom: bot + 0.045 };
  }, (p ? p + ' ' : '') + pairs.map((x) => x[2]).join(' · '));
  return { T, ex, paper, Q, S, LINE, ROW, BLANK, TERMSB, LINES, MC, TEXT, WRITE, SCORE, MEL, keep, withAns, ans, TIMES, BARLINES, CAD };
}

// ---------- the parts of a question, to write them shortly ----------
export const note = (clef, p) => ({ kind: 'note', clef, n: N(p) });
export const iv = (clef, p, num, q, o = {}) => ({ kind: 'interval', clef, low: N(p), num, q, ...o });
export const ch = (clef, p, qual, inv = 0, o = {}) => ({ kind: 'chord', clef, root: N(p), qual, inv, ...o });
export const ks = (clef, fifths) => ({ kind: 'key', clef, fifths });
export const R = (time, r, o = {}) => ({ kind: 'rhythm', time, r, ws: 40, ...o });
export const M = (clef, key, time, s, o = {}) => ({ kind: 'melody', clef, key, time, s, ...o });
// a scale, as a melody (so it can be changed like one): one octave up or down, in semibreves
export function scaleEx({ L, a = 0, o, type = 'major', dir = 'up', clef, sig = true }) {
  const { up, down } = scaleNotes({ L, a, o, type, octaves: 1, dir });
  const s = [...up, ...down].map((n) => ps(n) + '/w').join(' ') + ' |.';
  return { kind: 'melody', clef, key: sig ? scaleKey(L, a, type) : null, time: null, ws: 64 + (sig ? Math.abs(scaleKey(L, a, type) || 0) : 0), s };
}
// an empty bar of each time, for the bars a candidate writes (hidden rests that fill it)
export const EMPTY = { '2/4': 'x/h', '3/4': 'x/h.', '4/4': 'x/w', '2/2': 'x/w', '3/2': 'x/w.', '6/8': 'x/h.', '9/8': 'x/h. x/q.', '12/8': 'x/w.', '3/8': 'x/q.', '5/4': 'x/w x/q', '6/4': 'x/w.' };
export const emptyBars = (time, n) => Array.from({ length: n }, () => EMPTY[time]).join(' | ');
