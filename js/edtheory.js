// Theory papers by level, laid out the way graded theory exams are (in the manner of the ABRSM and
// Trinity papers, written anew): rhythm, pitch, keys and scales, intervals, chords, terms and signs,
// and a short piece with questions about it. Every chord, interval, note, key signature and rhythm is
// a part of its own that can be tapped and changed (exam.js), and every rhythm adds up to its bars.
import { exMusic } from './exam.js';

const N = (s) => { const r = /^([A-G])(bb|b|##|#)?(-?\d)$/.exec(s); return { L: 'CDEFGAB'.indexOf(r[1]), a: { bb: -2, b: -1, '#': 1, '##': 2 }[r[2]] || 0, o: +r[3] }; };

export function theoryPapers(H) {
  const { tbP, rule, rbox, box, mus, musBottom, ansBox, question, TH, bars, END, BAR } = H;
  const T = () => tbP(false);
  // one part that can be changed, by its top-left corner
  const ex = (x, y, w, e) => mus(x, y, w, exMusic(e), { ex: e });
  // a row of parts, the same width each, with an answer box under each; returns the items and the bottom
  const row = (y, list, w, x0 = 0.07, span = 0.86, box2 = true, bw = 0.09) => {
    const gap = list.length > 1 ? (span - w * list.length) / (list.length - 1) : 0, out = [];
    const its = list.map((e, i) => ex(x0 + i * (w + gap), y, w, e));
    const bot = Math.max(...its.map(musBottom));
    its.forEach((it) => { out.push(it); if (box2) out.push(ansBox(it.x, bot + 0.006, bw, 0.032)); });
    return { items: out, bottom: bot + (box2 ? 0.045 : 0.01) };
  };
  // the top of a paper: a dark band with the level, the time allowed and the marks
  const head = (t, level, title, time, total) => {
    const out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 1, 0.13, TH.ink),
      t('spaced', 0.07, 0.03, 'Music theory · ' + level, { w: 0.6, al: 'left', c: '#e9b48f', fs: 0.0135 }),
      t('heading', 0.07, 0.05, title, { w: 0.62, ff: 'baskerville', b: 0, fs: 0.042, c: '#ffffff' }),
      t('body', 0.07, 0.098, 'Time allowed: ' + time + ' · answer every question', { w: 0.62, i: 1, fs: 0.0145, c: '#c4ccd8' }),
      { t: 'shape', k: 'circle', x: 0.85, y: 0.065, w: 0.13, h: 0.13 / 1.414, f: '#ffffff', a: 1, rot: 0 },
      t('spaced', 0.775, 0.04, 'Total', { w: 0.15, c: TH.acc, fs: 0.0105 }), t('heading', 0.775, 0.065, '/ ' + total, { w: 0.15, al: 'center', ff: 'baskerville', b: 0, fs: 0.022, c: TH.ink })];
    [['Name', 0.07, 0.3], ['Candidate number', 0.4, 0.22], ['Date', 0.65, 0.28]].forEach(([lab, x, w]) => out.push(t('spaced', x, 0.145, lab, { w, al: 'left', c: TH.soft, fs: 0.0095 }), rule(x, 0.185, w - 0.02, TH.line, 0.0012)));
    return out;
  };
  const sub = (t, y, txt) => t('body', 0.125, y, txt, { w: 0.8, i: 1, fs: 0.0148, c: TH.soft });
  const pageTop = (t, level, n) => [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, t('spaced', 0.07, 0.035, 'Music theory · ' + level, { w: 0.5, al: 'left', c: TH.acc, fs: 0.0115 }), t('spaced', 0.5, 0.035, 'Page ' + n, { w: 0.43, al: 'right', c: TH.soft, fs: 0.0115 }), rule(0.07, 0.058, 0.86, TH.rule, 0.0012)];
  // terms and signs: each with a line for its meaning (or, given a meaning, write the term)
  const terms = (t, y, list, cols = 2) => {
    const out = [];
    list.forEach((w, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = 0.125 + c * (0.82 / cols), yy = y + r * 0.048;
      out.push(t('body', x, yy, w, { w: 0.16, i: 1, b: 1, fs: 0.0175, c: TH.ink, ff: 'baskerville' }), rule(x + 0.165, yy + 0.028, 0.82 / cols - 0.19, TH.line, 0.0012));
    });
    return { items: out, bottom: y + Math.ceil(list.length / cols) * 0.048 };
  };
  // written-answer lines after a question
  const lines = (t, y, qs, x = 0.125) => {
    const out = []; qs.forEach((q, i) => { const yy = y + i * 0.045; out.push(t('body', x, yy, q, { w: 0.5, fs: 0.0152, c: TH.ink, ff: 'avenir' }), rule(0.64, yy + 0.026, 0.29, TH.line, 0.0012)); });
    return { items: out, bottom: y + qs.length * 0.045 };
  };
  const blank = (y, clef, labels, key = null) => mus(0.07, y, 0.86, { clef, key, ws: 92, even: 1, notes: bars(labels.map((lab) => [{ r: 'w', hide: 1, lab }])) });
  const R = (time, r, o = {}) => ({ kind: 'rhythm', time, r, ...o });

  // ===================== Grade 1 level =====================
  // A paper is a list of blocks, each drawn at a height and saying where it ends; they are laid down
  // page after page (a block that would run past the foot of a page starts the next one).
  const paper = (level, time, blocks) => {
    const t = T(), pages = [head(t, level, 'Theory paper', time, 75)]; let y = 0.205;
    // (a question's heading stays with what follows it, a melody with its questions: b.keep)
    const lay = (grp, y0) => { const items = []; let yy = y0; for (const b of grp) { const r = b(t, yy); items.push(...r.items); yy = r.bottom + 0.012; } return { items, bottom: yy - 0.012 }; };
    for (let i = 0; i < blocks.length;) {
      const grp = [blocks[i++]]; while (grp[grp.length - 1].keep && i < blocks.length) grp.push(blocks[i++]);
      let r = lay(grp, y);
      if (r.bottom > 0.935) { pages.push(pageTop(t, level, pages.length + 1)); y = 0.08; r = lay(grp, y); }
      pages[pages.length - 1].push(...r.items); y = r.bottom + 0.012;
    }
    const last = pages[pages.length - 1];
    if (y < 0.9) last.push(rule(0.07, 0.9, 0.86, TH.rule, 0.0012), t('body', 0.07, 0.915, 'End of the paper. Read your answers through once more.', { w: 0.86, al: 'center', i: 1, fs: 0.015, c: TH.soft }));
    return pages;
  };
  // the blocks
  const keep = (f) => Object.assign(f, { keep: 1 });
  const Q = (n, title, marks, s) => keep((t, y) => ({ items: [...question(t, y, n, title, marks), ...(s ? [sub(t, y + 0.032, s)] : [])], bottom: y + (s ? 0.058 : 0.035) }));
  const S = (s) => keep((t, y) => ({ items: [sub(t, y, s)], bottom: y + 0.028 }));
  const RH = (e, w = 0.55) => (t, y) => { const it = ex(0.125, y, w, { ws: 40, ...e }); return { items: [it], bottom: musBottom(it) }; };
  const ROW = (list, w, bw, span = 0.8) => (t, y) => row(y, list, w, 0.125, span, true, bw);
  const BLANK = (clef, n = 8) => (t, y) => { const it = blank(y, clef, Array(n).fill('')); return { items: [it], bottom: musBottom(it) }; };
  const MEL = (m, empty = 0) => keep((t, y) => {
    const it = mus(0.125, y, 0.78, { ws: 54, wrap: false, ...m }), out = [it]; let bot = musBottom(it);
    if (empty) { const e = mus(0.125, bot + 0.015, 0.78, { clef: empty.clef, key: empty.key ?? null, time: m.time, ws: 54, even: 1, notes: bars([0, 1, 2, 3].map(() => [{ r: 'w', hide: 1 }])) }); out.push(e); bot = musBottom(e); }
    return { items: out, bottom: bot };
  });
  const TERMS = (list) => (t, y) => terms(t, y, list);
  const LINES = (qs) => (t, y) => lines(t, y, qs);
  const note = (clef, p) => ({ kind: 'note', clef, n: N(p) });
  const iv = (clef, p, num, q, o = {}) => ({ kind: 'interval', clef, low: N(p), num, q, ...o });
  const ch = (clef, p, qual, inv = 0, o = {}) => ({ kind: 'chord', clef, root: N(p), qual, inv, ...o });
  const key = (clef, fifths) => ({ kind: 'key', clef, fifths });
  const nt = (p, d, o = {}) => ({ p, d, ...o });

  // ===================== level 1 (the first graded paper) =====================
  const L1 = () => paper('Level 1', '1½ hours', [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    RH(R('3/4', 'q q q | h q | [8 8] q q | h.', { notime: 1 })), RH(R('2/4', '[8 8] q | q q | h', { notime: 1 })), RH(R('4/4', 'q [8 8] h | w', { notime: 1 })),
    S('(b) Add the missing bar lines.'),
    RH(R('4/4', 'h q q | q. 8 h | w', { nobars: 1 })), RH(R('3/4', 'q q [8 8] | h. | q h', { nobars: 1 })),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['G4', 'E5', 'C4', 'A4', 'F5'].map((p) => note('treble', p)), 0.08, 0.09), ROW(['F3', 'C3', 'A2', 'G3', 'E2'].map((p) => note('bass', p)), 0.08, 0.09),
    S('(b) Write each note named as a semibreve (whole note).'), (t, y) => { const it = blank(y, 'treble', ['D', 'B', 'F', 'A']); return { items: [it], bottom: musBottom(it) + 0.02 }; },
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([key('treble', 1), key('bass', 2), key('treble', -1)], 0.13, 0.16, 0.7),
    S('(b) Write one octave of the scale of G major going up, with its key signature.'), BLANK('bass'),
    Q(4, 'Intervals', '10', 'Give the number of each interval above the key note (2nd, 3rd, 4th …).'),
    ROW([iv('treble', 'C4', 3, 'M'), iv('treble', 'G4', 5, 'P', { mel: 1 }), iv('bass', 'F2', 4, 'P'), iv('treble', 'D4', 6, 'M', { mel: 1 }), iv('bass', 'C3', 7, 'M')], 0.11, 0.09),
    Q(5, 'Tonic triads', '10', 'Name the key of each tonic triad.'),
    ROW([ch('treble', 'G4', 'maj'), ch('bass', 'F2', 'maj'), ch('treble', 'D4', 'maj'), ch('bass', 'C3', 'maj')], 0.09, 0.11),
    Q(6, 'Terms and signs', '10', 'What do these words and signs mean?'), TERMS(['Allegro', 'Andante', 'Lento', 'cresc.', 'dim.', 'staccato', 'legato', 'mf', 'pp', 'rit.']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL({ clef: 'treble', key: 1, time: '3/4', notes: [nt('D4', 'q'), nt('G4', 'q'), nt('A4', 'q'), BAR, nt('B4', 'h'), nt('A4', 'q'), BAR, nt('G4', 'q'), nt('E4', 'q'), nt('F#4', 'q'), BAR, nt('G4', 'h', { dot: 1 }), END] }),
    LINES(['(a) In which key is the melody?', '(b) How many crotchet beats are in each bar?', '(c) Name the highest note.', '(d) In which bar is there a dotted note?'])]);

  // ===================== level 3 =====================
  const L3 = () => paper('Level 3', '1½ hours', [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    RH(R('6/8', '[8 8 8] q. | q 8 q.', { notime: 1 })), RH(R('9/8', 'q. q. q. | [8 8 8] q 8 q.', { notime: 1 })), RH(R('12/8', 'q. [8 8 8] q. q 8 | h. h.', { notime: 1 })),
    S('(b) Add the missing bar lines.'), RH(R('6/8', 'q 8 q 8 | q. [8 8 8] | h.', { nobars: 1 })),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW([note('treble', 'A5'), note('treble', 'C6'), note('treble', 'B3'), note('treble', 'G5'), note('bass', 'C4'), note('bass', 'E4'), note('bass', 'C2')], 0.08, 0.08),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL({ clef: 'treble', key: 0, time: '4/4', notes: [nt('E5', 'q'), nt('D5', 'q'), nt('C5', 'h'), BAR, nt('D5', 'q'), nt('E5', 'q'), nt('F5', 'h'), BAR, nt('E5', 'q'), nt('D5', 'q'), nt('C5', 'q'), nt('B4', 'q'), BAR, nt('C5', 'w'), END] }, { clef: 'bass', key: 0 }),
    Q(3, 'Keys and scales', '10', '(a) Name the minor key of each key signature.'),
    ROW([key('treble', -3), key('bass', 4), key('treble', -4), key('bass', 3)], 0.13, 0.14),
    S('(b) Write one octave of the harmonic minor scale of B, going down, with its key signature.'), BLANK('treble'),
    Q(4, 'Intervals', '10', 'Give the type and number of each interval above the key note (major 3rd, perfect 5th …).'),
    ROW([iv('treble', 'E4', 3, 'M'), iv('treble', 'Ab4', 6, 'M'), iv('bass', 'C3', 3, 'm'), iv('bass', 'B2', 6, 'm', { mel: 1 }), iv('treble', 'C#4', 7, 'M')], 0.11, 0.1),
    Q(5, 'Tonic triads', '10', 'Name the key of each tonic triad (major or minor).'),
    ROW([ch('bass', 'G2', 'min'), ch('treble', 'B4', 'min'), ch('treble', 'F4', 'min'), ch('bass', 'E3', 'maj')], 0.09, 0.12),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'), TERMS(['con moto', 'sostenuto', 'sempre', 'poco a poco', 'tenuto', 'sfz', 'meno mosso', 'più mosso', 'allargando', 'simile']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL({ clef: 'treble', key: 2, time: '6/8', notes: [nt('A4', 'q'), nt('B4', '8'), nt('A4', 'q', { dot: 1 }), BAR, nt('F#4', 'q'), nt('G4', '8'), nt('A4', 'q'), nt('F#4', '8'), BAR, nt('E4', '8', { b: '[' }), nt('F#4', '8', { b: '-' }), nt('G4', '8', { b: ']' }), nt('A4', 'q', { dot: 1 }), BAR, nt('D4', 'h', { dot: 1 }), END] }),
    LINES(['(a) How many dotted crotchet beats are in each bar?', '(b) Name the key of the melody.', '(c) Name the interval between the first two notes.', '(d) In which bar is the lowest note?'])]);

  // ===================== level 5 =====================
  const L5 = () => paper('Level 5', '2 hours', [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    RH(R('5/4', '[8 8] q h q | q. 8 h q', { notime: 1 })), RH(R('7/8', '[8 8] [8 8 8] [8 8] | q. q q', { notime: 1 })), RH(R('3/4', '3[8 8 8] q q | h 3[8 8 8]', { notime: 1 })),
    S('(b) Add the missing bar lines.'), RH(R('5/8', '[8 8] [8 8 8] | q q. | [8 8 8] [8 8]', { nobars: 1 })),
    Q(2, 'Pitch', '10', '(a) Name these notes in the alto and tenor clefs.'),
    ROW([note('alto', 'G4'), note('alto', 'B3'), note('alto', 'E4'), note('tenor', 'D4'), note('tenor', 'A3'), note('tenor', 'F4'), note('tenor', 'C4')], 0.08, 0.08),
    S('(b) This melody is for the flute. Write it for clarinet in B♭, a major 2nd higher, with the new key signature.'),
    MEL({ clef: 'treble', key: -1, time: '3/4', notes: [nt('F4', 'q'), nt('A4', 'q'), nt('C5', 'q'), BAR, nt('Bb4', 'h'), nt('A4', 'q'), BAR, nt('G4', 'q'), nt('C5', 'q'), nt('E4', 'q'), BAR, nt('F4', 'h', { dot: 1 }), END] }, { clef: 'treble' }),
    Q(3, 'Keys and intervals', '10', '(a) Name the major key of each key signature.'),
    ROW([key('treble', 6), key('bass', -6), key('alto', 5)], 0.15, 0.15, 0.7),
    S('(b) Name each interval: its type and number (compound where it is wider than an octave).'),
    ROW([iv('treble', 'E4', 4, 'A'), iv('treble', 'F4', 5, 'd'), iv('bass', 'G#2', 7, 'd'), iv('bass', 'Bb2', 7, 'm', { mel: 1 }), iv('treble', 'D4', 3, 'M', { c: 1, mel: 1 })], 0.11, 0.11),
    Q(4, 'Chords', '10', 'In D major: name each chord I, II, IV or V, and its position (a root, b first inversion, c second inversion).'),
    ROW([ch('treble', 'A4', 'maj', 0, { key: 2 }), ch('treble', 'G4', 'maj', 1, { key: 2 }), ch('bass', 'E3', 'min', 0, { key: 2 }), ch('bass', 'D3', 'maj', 2, { key: 2 })], 0.11, 0.1),
    Q(5, 'Cadences', '10', 'In C major: name each cadence (perfect, imperfect or plagal).'),
    (t, y) => {
      const pairs = [['G4', 'C5'], ['C5', 'G4'], ['F4', 'C5']], out = []; let bot = 0;
      pairs.forEach(([a, b], i) => { const x = 0.125 + i * 0.28, c1 = ex(x, y, 0.09, ch('treble', a, 'maj')), c2 = ex(x + 0.1, y, 0.09, ch('treble', b, 'maj')); out.push(c1, c2); bot = Math.max(bot, musBottom(c1), musBottom(c2)); });
      pairs.forEach((_, i) => out.push(ansBox(0.125 + i * 0.28 + 0.095, bot + 0.006, 0.18, 0.032)));
      return { items: out, bottom: bot + 0.045 };
    },
    Q(6, 'Instruments and terms', '10'),
    LINES(['(a) Which string instrument reads the alto clef?', '(b) Name a woodwind instrument that reads the bass clef.', '(c) Which sounds an octave lower than written: viola, double bass or flute?']),
    TERMS(['morendo', 'giocoso', 'leggiero', 'stringendo', 'tranquillo', 'senza']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL({ clef: 'treble', key: -2, time: '4/4', notes: [nt('Bb4', 'q'), nt('D5', 'q'), nt('F5', 'q'), nt('D5', 'q'), BAR, nt('Eb5', 'h', { dot: 1 }), nt('D5', 'q'), BAR, nt('C5', 'q'), nt('Bb4', '8', { b: '[' }), nt('C5', '8', { b: ']' }), nt('D5', 'q'), nt('C5', 'q'), BAR, nt('Bb4', 'w'), END] }),
    LINES(['(a) Name the key.', '(b) Name the interval between the first two notes.', '(c) Write the notes of the dominant triad of this key.'])]);

  const g1 = { k: 'th-paper1', cat: 'theory', label: 'Theory paper, level 1', make: () => L1()[0], more: () => L1().slice(1) };
  const g3 = { k: 'th-paper3', cat: 'theory', label: 'Theory paper, level 3', make: () => L3()[0], more: () => L3().slice(1) };
  const g5 = { k: 'th-paper5', cat: 'theory', label: 'Theory paper, level 5', make: () => L5()[0], more: () => L5().slice(1) };

  const quiz = { k: 'th-quiz', cat: 'theory', label: 'Quick quiz, every kind of question', make: () => {
    const t = T(), out = [{ t: 'bg', c: TH.paper, pat: '', a: 1 },
      t('spaced', 0.07, 0.045, 'Ten-minute quiz', { w: 0.5, al: 'left', c: TH.acc, fs: 0.0145 }),
      t('heading', 0.07, 0.066, 'Quick theory quiz', { w: 0.6, ff: 'baskerville', b: 0, fs: 0.044, c: TH.ink }),
      t('body', 0.07, 0.118, 'Tap any chord, note, key or rhythm to change it for the next student.', { w: 0.62, i: 1, fs: 0.0155, c: TH.soft }),
      t('note', 0.66, 0.07, 'score: …… / 10', { w: 0.27, al: 'right', fs: 0.026, c: TH.acc }), rule(0.07, 0.15, 0.86, TH.rule, 0.0012)];
    const cells = [
      ['Name the note', { kind: 'note', clef: 'bass', n: N('G2') }],
      ['Name the note', { kind: 'note', clef: 'alto', n: N('C4') }],
      ['Major key?', { kind: 'key', clef: 'treble', fifths: 3 }],
      ['Minor key?', { kind: 'key', clef: 'bass', fifths: -2 }],
      ['Name the interval', { kind: 'interval', clef: 'treble', low: N('A4'), num: 6, q: 'm' }],
      ['Name the interval', { kind: 'interval', clef: 'bass', low: N('D3'), num: 5, q: 'P', mel: 1 }],
      ['Name the chord', { kind: 'chord', clef: 'treble', root: N('E4'), qual: 'min', inv: 0 }],
      ['Name the chord and its position', { kind: 'chord', clef: 'bass', root: N('Bb2'), qual: 'maj', inv: 1 }],
      ['How many beats in a bar?', { kind: 'time', clef: 'treble', time: '6/8' }],
      ['Which time signature?', R('3/4', 'q. 8 q | h.', { notime: 1, ws: 24 })]];
    cells.forEach(([q, e], i) => {
      const c = i % 2, r = Math.floor(i / 2), x = 0.07 + c * 0.44, y = 0.17 + r * 0.155;
      out.push(rbox(x, y, 0.42, 0.14, i % 4 === 0 || i % 4 === 3 ? TH.tint : TH.tint2),
        t('heading', x + 0.02, y + 0.012, (i + 1) + '. ' + q, { w: 0.38, fs: 0.0158, c: TH.ink, ff: 'avenir', b: 1 }));
      const w = e.kind === 'rhythm' ? 0.26 : e.kind === 'key' ? 0.17 : 0.13, it = ex(x + 0.03, y + 0.04, w, e);
      out.push(it, rule(x + 0.3, y + 0.105, 0.1, TH.line, 0.0012));
    });
    return out;
  } };

  // ===================== spot the chord: triads to name, each one changeable =====================
  const spot = { k: 'th-spot', cat: 'theory', label: 'Name the triads, root and inversions', make: () => {
    const t = T(), out = [{ t: 'bg', c: TH.paper, pat: '', a: 1 }, t('spaced', 0.07, 0.045, 'Music theory · Worksheet', { w: 0.5, al: 'left', c: TH.acc, fs: 0.0145 }),
      t('heading', 0.07, 0.066, 'Triads in every position', { w: 0.7, ff: 'baskerville', b: 0, fs: 0.044, c: TH.ink }),
      t('body', 0.07, 0.118, 'Name each triad: root, quality (major, minor, diminished, augmented) and position.', { w: 0.8, i: 1, fs: 0.0155, c: TH.soft }), rule(0.07, 0.15, 0.86, TH.rule, 0.0012)];
    const sets = [
      ['treble', [['C4', 'maj', 0], ['E4', 'min', 1], ['G4', 'maj', 2], ['B3', 'dim', 0]]],
      ['bass', [['F2', 'maj', 1], ['A2', 'min', 0], ['D3', 'min', 2], ['Eb2', 'aug', 0]]],
      ['treble', [['Bb3', 'maj', 1], ['F#4', 'min', 0], ['C#4', 'dim', 0], ['Ab4', 'maj', 2]]],
      ['alto', [['D4', 'maj', 0], ['G3', 'min', 1], ['E4', 'maj', 2], ['F#3', 'dim', 1]]]];
    let y = 0.175;
    sets.forEach(([clef, list]) => {
      const r = row(y, list.map(([p, q, inv]) => ({ kind: 'chord', clef, root: N(p), qual: q, inv })), 0.1, 0.07, 0.86, true, 0.17);
      out.push(...r.items); y = r.bottom + 0.035;
    });
    out.push(rbox(0.07, y, 0.86, 0.1, TH.tint2), t('heading', 0.1, y + 0.018, 'Remember', { w: 0.3, fs: 0.017, c: TH.acc, ff: 'avenir' }),
      t('body', 0.1, y + 0.045, 'Find the root first: stack the notes in thirds. Major: major 3rd and perfect 5th. Minor: minor 3rd and perfect 5th. Diminished: minor 3rd and diminished 5th. Augmented: major 3rd and augmented 5th.', { w: 0.8, fs: 0.0148, c: TH.ink, lh: 1.4 }));
    return out;
  } };

  return [g1, g3, g5, quiz, spot];
}
