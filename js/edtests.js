// Theory tests by topic — intervals, keys and the circle of fifths, rhythm and metre, chords and
// cadences, mistakes to find, terms and signs, a score to read — each in a look of its own (a studio
// card, a formal exam paper, a bright page for younger pupils, a minimal black and white one) and
// with kinds of question the graded papers do not have: matching, true or false, a circle of fifths to
// fill in, music with mistakes in it. Every note, interval, chord, key, rhythm and melody can be tapped
// and changed (exam.js); every answer that can be read from the music is worked out from it
// (edgrades.js), so it always agrees with the question; the others were checked one by one.
import { gradeKit, note, iv, ch, ks, R, M, scaleEx, TERMS, highest, lowest, sameRhythm, barsSay, N, ivFull } from './edgrades.js';
import { above, melWrong } from './exam.js';

const ACC_S = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' }, ACC_T = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const ps = (n) => 'CDEFGAB'[n.L] + ACC_S[n.a] + n.o, nn = (n) => 'CDEFGAB'[n.L] + ACC_T[n.a];
const QN = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished' }, QS = { P: 'perf.', M: 'maj.', m: 'min.', A: 'aug.', d: 'dim.' };
const ORD = (k) => k + (k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th');

export function topicTests(H0) {
  const { tbP, rule, rbox, box } = H0;
  const T = () => tbP(false);

  // ---------- the looks ----------
  const LOOKS = {
    // a soft card at the top, a rounded number for each question
    studio: { TH: { paper: '#ffffff', ink: '#1f2d3d', soft: '#66707d', acc: '#2f7d6d', tint: '#eaf4f1', tint2: '#f2f6f9', line: '#c9d3dc', rule: '#e1e7ec' }, title: 'playfair', text: 'inter' },
    // a formal paper: the title in the middle, double rules, a box of marks
    exam: { TH: { paper: '#ffffff', ink: '#161616', soft: '#5b5b5b', acc: '#161616', tint: '#f3f3f3', tint2: '#f7f7f7', line: '#9e9e9e', rule: '#bdbdbd' }, title: 'times', text: 'times' },
    // bright, for younger pupils
    bright: { TH: { paper: '#fffdf8', ink: '#27304a', soft: '#6f7488', acc: '#e0663f', tint: '#fff1e6', tint2: '#eef6ff', line: '#d3d8e4', rule: '#ece6dc' }, title: 'inter', text: 'inter' },
    // black and white, the number of each question large
    mono: { TH: { paper: '#ffffff', ink: '#111111', soft: '#777777', acc: '#111111', tint: '#f2f2f2', tint2: '#f6f6f6', line: '#bbbbbb', rule: '#dddddd' }, title: 'inter', text: 'inter' },
  };
  const lookKit = (name) => {
    const LK = LOOKS[name], TH = LK.TH, F = LK.text;
    const field = (t, x, y, w, lab) => [t('spaced', x, y, lab, { w, al: 'left', c: TH.soft, fs: 0.0095 }), rule(x, y + 0.04, w - 0.02, TH.line, 0.0012)];
    const head = {
      studio: (t, P) => [{ t: 'bg', c: TH.paper, pat: '', a: 1 }, rbox(0.05, 0.035, 0.9, 0.13, TH.tint),
        box(0.05, 0.035, 0.012, 0.13, TH.acc),
        t('spaced', 0.09, 0.055, P.kicker, { w: 0.6, al: 'left', c: TH.acc, fs: 0.012 }),
        t('heading', 0.09, 0.075, P.title, { w: 0.6, ff: 'playfair', b: 0, fs: 0.04, c: TH.ink }),
        t('body', 0.09, 0.125, P.sub || '', { w: 0.6, i: 1, fs: 0.0142, c: TH.soft, ff: 'inter' }),
        rbox(0.73, 0.07, 0.18, 0.06, '#ffffff', { lc: TH.line, lw: 0.0012 }),
        t('spaced', 0.73, 0.078, 'Score', { w: 0.18, al: 'center', c: TH.soft, fs: 0.0095 }),
        t('heading', 0.73, 0.095, '…… / ' + P.total, { w: 0.18, al: 'center', ff: 'inter', b: 1, fs: 0.02, c: TH.ink }),
        ...field(t, 0.07, 0.18, 0.5, 'Name'), ...field(t, 0.62, 0.18, 0.31, 'Date')],
      exam: (t, P) => {
        const out = [{ t: 'bg', c: TH.paper, pat: '', a: 1 },
          t('spaced', 0.07, 0.04, P.kicker, { w: 0.86, al: 'center', c: TH.soft, fs: 0.0115 }),
          t('heading', 0.07, 0.06, P.title, { w: 0.86, al: 'center', ff: 'times', b: 1, fs: 0.036, c: TH.ink }),
          t('body', 0.07, 0.105, P.sub || '', { w: 0.86, al: 'center', i: 1, fs: 0.0148, c: TH.soft, ff: 'times' }),
          rule(0.07, 0.132, 0.86, TH.ink, 0.0016), rule(0.07, 0.136, 0.86, TH.ink, 0.0006),
          ...field(t, 0.07, 0.145, 0.3, 'Candidate'), ...field(t, 0.39, 0.145, 0.15, 'Date')];
        // the box of marks: a column for each question, and the total
        const n = P.qs || 5, cw = 0.37 / (n + 1), x0 = 0.56;
        for (let i = 0; i <= n; i++) {
          const x = x0 + i * cw;
          out.push(box(x, 0.145, cw, 0.024, i === n ? TH.tint : '#ffffff', { lc: TH.ink, lw: 0.0009 }), box(x, 0.169, cw, 0.03, '#ffffff', { lc: TH.ink, lw: 0.0009 }),
            t('body', x, 0.1495, i === n ? 'Total' : String(i + 1), { w: cw, al: 'center', fs: 0.0118, b: 1, c: TH.ink, ff: 'times' }));
        }
        out.push(t('body', x0, 0.177 + 0.025, 'For the teacher', { w: 0.37, al: 'center', fs: 0.0105, i: 1, c: TH.soft, ff: 'times' }));
        return out;
      },
      bright: (t, P) => [{ t: 'bg', c: TH.paper, pat: '', a: 1 }, box(0, 0, 1, 0.155, TH.tint),
        { t: 'shape', k: 'circle', x: 0.9, y: 0.03, w: 0.22, h: 0.22 / 1.414, f: '#ffd9c2', a: 1, rot: 0 }, { t: 'shape', k: 'circle', x: 0.78, y: 0.13, w: 0.09, h: 0.09 / 1.414, f: '#cfe5ff', a: 1, rot: 0 },
        { t: 'shape', k: 'circle', x: 0.97, y: 0.14, w: 0.06, h: 0.06 / 1.414, f: '#ffe9a8', a: 1, rot: 0 },
        t('spaced', 0.07, 0.035, P.kicker, { w: 0.6, al: 'left', c: TH.acc, fs: 0.0125 }),
        t('heading', 0.07, 0.055, P.title, { w: 0.66, ff: 'inter', b: 1, fs: 0.042, c: TH.ink }),
        t('body', 0.07, 0.11, P.sub || '', { w: 0.62, fs: 0.0148, c: TH.soft, ff: 'inter' }),
        rbox(0.07, 0.162, 0.5, 0.036, '#ffffff', { lc: TH.line, lw: 0.0012 }), t('body', 0.09, 0.1705, 'My name:', { w: 0.2, fs: 0.0145, b: 1, c: TH.soft, ff: 'inter' }),
        rbox(0.6, 0.162, 0.33, 0.036, TH.acc), t('body', 0.6, 0.169, 'Stars: …… / ' + P.total, { w: 0.33, al: 'center', fs: 0.017, b: 1, c: '#ffffff', ff: 'inter' })],
      mono: (t, P) => [{ t: 'bg', c: TH.paper, pat: '', a: 1 },
        t('heading', 0.07, 0.035, P.title, { w: 0.62, ff: 'inter', b: 1, fs: 0.052, lh: 1, ls: -0.02, c: TH.ink }),
        t('body', 0.07, 0.11, P.kicker + (P.sub ? ' — ' + P.sub : ''), { w: 0.6, fs: 0.0142, c: TH.soft, ff: 'inter' }),
        t('heading', 0.7, 0.04, '/' + P.total, { w: 0.23, al: 'right', ff: 'inter', fs: 0.05, b: 0, c: '#d6d6d6' }),
        rule(0.07, 0.15, 0.86, TH.ink, 0.002), ...field(t, 0.07, 0.165, 0.5, 'Name'), ...field(t, 0.62, 0.165, 0.31, 'Date')],
    }[name];
    const pageTop = (t, P, n, ans) => [{ t: 'bg', c: TH.paper, pat: '', a: 1 },
      t('spaced', 0.07, 0.035, P.title + (ans ? ' · answers' : ''), { w: 0.6, al: 'left', c: TH.acc, fs: 0.0112 }), t('spaced', 0.6, 0.035, 'Page ' + n, { w: 0.33, al: 'right', c: TH.soft, fs: 0.0112 }), rule(0.07, 0.058, 0.86, TH.rule, 0.0012)];
    const ansHead = (t, P) => [{ t: 'bg', c: TH.paper, pat: '', a: 1 }, box(0.07, 0.045, 0.86, 0.0025, TH.acc),
      t('spaced', 0.07, 0.06, P.title + ' · for the teacher', { w: 0.86, al: 'left', c: TH.acc, fs: 0.0118 }),
      t('heading', 0.07, 0.078, 'Answers', { w: 0.6, ff: LK.title, b: name === 'exam' || name === 'bright' || name === 'mono' ? 1 : 0, fs: 0.036, c: TH.ink }),
      t('body', 0.07, 0.125, 'If you change a question on the paper, change its answer here too.', { w: 0.86, i: 1, fs: 0.0142, c: TH.soft })];
    // the heading of a question, in the look
    const question = (t, y, n, txt, marks = '') => {
      if (name === 'exam') return [t('heading', 0.07, y, n + '.', { w: 0.05, fs: 0.019, c: TH.ink, ff: 'times', b: 1 }), t('heading', 0.115, y, txt, { w: 0.68, fs: 0.019, c: TH.ink, ff: 'times', b: 1 }), ...(marks ? [t('body', 0.8, y, '[' + marks + ']', { w: 0.13, al: 'right', fs: 0.0165, c: TH.ink, ff: 'times' })] : [])];
      if (name === 'mono') return [t('heading', 0.055, y - 0.012, String(n).padStart(2, '0'), { w: 0.07, fs: 0.034, c: '#d0d0d0', ff: 'inter', b: 1 }), t('heading', 0.125, y + 0.002, txt, { w: 0.68, fs: 0.018, c: TH.ink, ff: 'inter', b: 1 }), ...(marks ? [t('body', 0.8, y + 0.002, marks + ' marks', { w: 0.13, al: 'right', fs: 0.0135, c: TH.soft, ff: 'inter' })] : [])];
      if (name === 'bright') return [rbox(0.065, y - 0.004, 0.052, 0.03, TH.acc), t('heading', 0.065, y + 0.0015, 'Q' + n, { w: 0.052, al: 'center', fs: 0.0145, c: '#ffffff', ff: 'inter', b: 1 }), t('heading', 0.13, y + 0.001, txt, { w: 0.66, fs: 0.0185, c: TH.ink, ff: 'inter', b: 1 }), ...(marks ? [t('body', 0.8, y + 0.002, '☆ ' + marks, { w: 0.13, al: 'right', fs: 0.016, c: TH.acc, ff: 'inter', b: 1 })] : [])];
      return [rbox(0.068, y - 0.002, 0.038, 0.027, TH.tint), t('heading', 0.068, y + 0.0025, String(n), { w: 0.038, al: 'center', fs: 0.016, c: TH.acc, ff: 'inter', b: 1 }), t('heading', 0.125, y + 0.002, txt, { w: 0.68, fs: 0.018, c: TH.ink, ff: 'inter', b: 1 }), ...(marks ? [t('body', 0.8, y + 0.002, '/ ' + marks, { w: 0.13, al: 'right', fs: 0.018, c: TH.acc, ff: 'inter', b: 1 })] : [])];
    };
    const ansBox = (cx, y, w = 0.075, h = 0.036, extra = {}) => rbox(cx - w / 2, y, w, h, '#ffffff', { lc: TH.line, lw: 0.0012, ...extra });
    const K = gradeKit({ ...H0, TH, question, ansBox, head, pageTop, ansHead });
    return { ...K, TH, F, LK };
  };

  // ---------- kinds of question of their own ----------
  const more = (K) => {
    const { TH, F, withAns } = K;
    const txt = (t, x, y, s, o = {}) => t('body', x, y, s, { w: 0.6, fs: 0.0148, c: TH.ink, ff: F, lh: 1.35, ...o });
    // match each thing on the left with one on the right (order: the right column's order)
    const MATCH = (left, right, order, p = '') => withAns((t, y) => {
      const out = []; let yl = y, yr = y; const L = 'abcdefghij';
      left.forEach((s, i) => { const it = txt(t, 0.125, yl, (i + 1) + '.  ' + s, { w: 0.3 }); out.push(it, rule(0.43, yl + it.h - 0.006, 0.05, TH.line, 0.0012)); yl += Math.max(0.036, it.h + 0.01); });
      order.forEach((k, j) => { const it = txt(t, 0.55, yr, L[j] + '.  ' + right[k], { w: 0.38 }); out.push(it); yr += Math.max(0.036, it.h + 0.01); });
      return { items: out, bottom: Math.max(yl, yr) - 0.006 };
    }, (p ? p + ' ' : '') + left.map((s, i) => (i + 1) + ' – ' + 'abcdefghij'[order.indexOf(i)]).join(' · '));
    // true or false: a box for each
    const TF = (list, p = '') => withAns((t, y) => {
      const out = []; let yy = y;
      list.forEach(([s], i) => {
        const it = txt(t, 0.125, yy, '(' + 'abcdefghij'[i] + ')  ' + s, { w: 0.58 }); out.push(it);
        for (const [k, lab] of [[0, 'True'], [1, 'False']]) { const x = 0.73 + k * 0.105; out.push(rbox(x, yy + 0.002, 0.022, 0.0158, '#ffffff', { lc: TH.line, lw: 0.0012 }), txt(t, x + 0.028, yy - 0.001, lab, { w: 0.07, fs: 0.0135, c: TH.soft })); }
        yy += Math.max(0.034, it.h + 0.012);
      });
      return { items: out, bottom: yy - 0.008 };
    }, (p ? p + ' ' : '') + list.map(([, v], i) => '(' + 'abcdefghij'[i] + ') ' + (v ? 'true' : 'false')).join(' · '));
    // the circle of fifths: the majors outside, the minors inside, some left for the pupil
    const MAJ5 = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯/G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], MIN5 = ['a', 'e', 'b', 'f♯', 'c♯', 'g♯', 'e♭/d♯', 'b♭', 'f', 'c', 'g', 'd'];
    const CIRCLE5 = (blankMaj, blankMin, p = '') => withAns((t, y) => {
      const cx = 0.5, R = 0.2, cy = y + R * 0.707 + 0.035, out = [];
      out.push({ t: 'shape', k: 'circle', x: cx, y: cy, w: 2 * R, h: (2 * R) / 1.414, f: TH.tint2, lc: TH.line, lw: 0.0012, a: 1, rot: 0 },
        { t: 'shape', k: 'circle', x: cx, y: cy, w: 1.1 * R, h: (1.1 * R) / 1.414, f: '#ffffff', lc: TH.line, lw: 0.0012, a: 1, rot: 0 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const at = (r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.707];
        const [x1, y1] = at(R * 0.8), [x2, y2] = at(R * 0.39);
        // (a short line to write on, where a key is left out)
        if (blankMaj.includes(i)) out.push(rule(x1 - 0.03, y1 + 0.008, 0.06, TH.ink, 0.0011));
        else out.push(t('heading', x1 - 0.05, y1 - 0.011, MAJ5[i], { w: 0.1, al: 'center', fs: 0.016, b: 1, c: TH.ink, ff: F }));
        if (blankMin.includes(i)) out.push(rule(x2 - 0.022, y2 + 0.007, 0.044, TH.soft, 0.001));
        else out.push(t('body', x2 - 0.04, y2 - 0.009, MIN5[i], { w: 0.08, al: 'center', fs: 0.0132, i: 1, c: TH.soft, ff: F }));
      }
      out.push(t('body', 0.125, cy + R * 0.707 + 0.012, 'Outside: major keys · inside: their relative minors (small letters)', { w: 0.75, al: 'center', i: 1, fs: 0.0125, c: TH.soft, ff: F }));
      return { items: out, bottom: cy + R * 0.707 + 0.04 };
    }, (p ? p + ' ' : '') + [...blankMaj.map((i) => MAJ5[i] + ' major'), ...blankMin.map((i) => MIN5[i].replace(/^./, (c) => c.toUpperCase()) + ' minor')].join(' · '));
    return { MATCH, TF, CIRCLE5 };
  };
  const mk = (k, label, look, build) => ({ k, cat: 'theory', grp: 'Tests by topic', label, make: () => build(lookKit(look))[0], more: () => build(lookKit(look)).slice(1) });
  const P = (title, sub, total, qs, kicker = 'Music theory · test') => ({ kicker, title, sub, total, qs, foot: title });

  // ======================= 1. Intervals =======================
  const write3 = [['D4', 3, 'M'], ['A3', 6, 'm'], ['F4', 5, 'P'], ['E4', 7, 'm'], ['C4', 4, 'A']];
  const intervals = (K) => {
    const { paper, Q, S, ROW, LINE, LINES, M: _M, ans } = K, X = more(K);
    return paper(P('Intervals', 'Name them, write them, turn them upside down', 50, 6), [
      Q(1, 'Name the intervals', '12', 'Give the quality and the number of each (for example: minor 6th).'),
      ROW([iv('treble', 'C4', 6, 'M'), iv('treble', 'E4', 3, 'm'), iv('treble', 'F4', 4, 'A'), iv('treble', 'D4', 5, 'P'), iv('treble', 'G4', 7, 'm'), iv('treble', 'B3', 5, 'd')], { w: 0.09, bw: 0.115, how: 'iv', p: '' }),
      Q(2, 'In the bass clef', '10', 'The same, in the bass clef.'),
      ROW([iv('bass', 'G2', 3, 'M'), iv('bass', 'A2', 6, 'm'), iv('bass', 'C3', 8, 'P'), iv('bass', 'E2', 7, 'M'), iv('bass', 'F2', 2, 'M')], { w: 0.1, bw: 0.12, how: 'iv', p: '' }),
      Q(3, 'Write the upper note', '10', 'Write a note above each note to make the interval named under it.'),
      LINE(M('treble', null, null, write3.map(([p, n, q]) => p + '/w{' + QS[q] + '_' + ORD(n) + '}').join(' | ') + ' |.', { ws: 70 }), 0.8,
        () => [write3.map(([p, n, q]) => QN[q] + ' ' + ORD(n) + ' above ' + nn(N(p)) + ': ' + nn(above(N(p), n, q))).join(' · '),
          ans(M('treble', null, null, write3.map(([p, n, q]) => p + '+' + ps(above(N(p), n, q)) + '/w').join(' | ') + ' |.', { ws: 70 }), 0.8)]),
      Q(4, 'Semitones', '6', 'Match each interval with the number of semitones in it.'),
      X.MATCH(['minor 3rd', 'perfect 5th', 'major 6th', 'augmented 4th', 'minor 7th', 'major 2nd'], ['3 semitones', '7 semitones', '9 semitones', '6 semitones', '10 semitones', '2 semitones'], [2, 5, 1, 4, 0, 3]),
      Q(5, 'True or false', '6', 'Tick one box for each.'),
      X.TF([['A major 3rd turned upside down becomes a minor 6th.', true], ['A perfect 4th inverts to a perfect 5th.', true], ['C up to G♯ is a minor 6th.', false], ['An augmented 4th and a diminished 5th both span six semitones.', true], ['A major 10th is a compound major 3rd.', true], ['E up to F is a major 2nd.', false]]),
      Q(6, 'Think it through', '6'),
      LINES([['(a) What does a minor 7th become when it is inverted?', 'a major 2nd'], ['(b) How many semitones are there in a perfect 5th?', '7'], ['(c) Name the interval from B up to F.', 'a diminished 5th']]),
    ]);
  };

  // ======================= 2. Keys and the circle of fifths =======================
  const keys = (K) => {
    const { paper, Q, S, ROW, LINES, BLANK, ans } = K, X = more(K);
    return paper(P('Keys and the Circle of Fifths', 'Key signatures, relative keys and a scale', 50, 6), [
      Q(1, 'The circle of fifths', '10', 'Write the missing keys on the lines: major keys outside, minor keys inside.'),
      X.CIRCLE5([2, 4, 8, 10, 11], [1, 3, 5, 9, 11]),
      Q(2, 'Major keys', '8', 'Name the major key of each key signature.'),
      ROW([ks('treble', 4), ks('bass', -3), ks('treble', 2), ks('bass', -5)], { w: 0.13, bw: 0.16, span: 0.75, how: 'maj', p: '(a)' }),
      S('Name the minor key of each key signature.'),
      ROW([ks('treble', 1), ks('bass', -4), ks('treble', 3), ks('bass', -2)], { w: 0.13, bw: 0.16, span: 0.75, how: 'min', p: '(b)' }),
      Q(3, 'Related keys', '10'),
      LINES([['(a) The relative minor of A♭ major', 'F minor'], ['(b) The relative major of C♯ minor', 'E major'], ['(c) The major key with five flats', 'D♭ major'], ['(d) The dominant key of B♭ major', 'F major'], ['(e) The subdominant key of D major', 'G major']], { qw: 0.42 }),
      Q(4, 'True or false', '10'),
      X.TF([['G major and E minor share the same key signature.', true], ['The order of sharps begins F♯, C♯, G♯.', true], ['D minor has two flats.', false], ['The tonic minor of C major is A minor.', false], ['Going clockwise round the circle adds a sharp, or takes away a flat.', true]]),
      Q(5, 'A scale', '12', 'Write E♭ major going up one octave in the treble clef, with its key signature, in semibreves (whole notes).'),
      BLANK('treble', Array(8).fill(''), { ans: ['5', ans(scaleEx({ L: 2, a: -1, o: 4, dir: 'up', clef: 'treble' }), 0.72)] }),
    ]);
  };

  // ======================= 3. Rhythm and metre =======================
  const rhythm = (K) => {
    const { paper, Q, S, TIMES, BARLINES, MC, LINES } = K, X = more(K);
    return paper(P('Rhythm Detectives', 'Beats, bars and time signatures', 40, 5, 'Music theory · rhythm'), [
      Q(1, 'Which time signature?', '8', 'Add the time signature at the start of each rhythm.'),
      TIMES([R('3/4', 'q q q | h q | q. 8 q | h.'), R('6/8', '[8 8 8] [8 8 8] | q. q. | q 8 [8 8 8] | q. q.'), R('2/2', 'h h | q q h | w | h. q'), R('5/4', 'q q q h | h. h | q q q q q')], '(a)'),
      Q(2, 'Bar lines', '6', 'Add the missing bar lines.'),
      BARLINES([R('3/8', '8 8 8 | q 8 | [16 16] 8 8 | q.'), R('4/4', 'q q h | q. 8 q q | w')], '(b)'),
      Q(3, 'How long is it?', '6', 'Match each note with how many crotchet (quarter-note) beats it lasts.'),
      X.MATCH(['semibreve (whole note)', 'dotted minim', 'minim (half note)', 'dotted crotchet', 'crotchet (quarter note)', 'quaver (eighth note)'], ['4 beats', '3 beats', '2 beats', '1½ beats', '1 beat', '½ a beat'], [3, 0, 5, 1, 4, 2]),
      Q(4, 'Choose one', '6', 'Tick the right box.'),
      MC('Which time signature is compound duple?', ['2/4', '6/8', '3/4', '9/8'], 1, '(a)'),
      MC('How many semiquavers (16th notes) last as long as a dotted crotchet?', ['3', '4', '6', '8'], 2, '(b)'),
      MC('Which time signature is simple triple?', ['3/4', '6/8', '9/8', '2/2'], 0, '(c)'),
      Q(5, 'Finish the sentence', '6'),
      LINES([['(a) Three quavers in a triplet last as long as one …', 'crotchet (quarter note)'], ['(b) In 9/8 there are this many dotted-crotchet beats in a bar:', 'three'], ['(c) 12/8 is compound …', 'quadruple']], { qw: 0.5 }),
    ]);
  };

  // ======================= 4. Chords and cadences =======================
  const chords = (K) => {
    const { paper, Q, S, ROW, CAD } = K, X = more(K);
    return paper(P('Chords and Cadences', 'Triads, their positions, and the ends of phrases', 50, 5, 'Harmony'), [
      Q(1, 'Name the chords', '12', 'Root, quality and position (for example: D minor, first inversion).'),
      ROW([ch('treble', 'C4', 'maj', 0), ch('treble', 'A3', 'min', 1), ch('treble', 'F4', 'maj', 2), ch('bass', 'G2', 'maj', 0), ch('bass', 'D3', 'min', 1), ch('treble', 'B3', 'dim', 0)], { w: 0.09, bw: 0.12, how: 'chord', p: '' }),
      Q(2, 'Roman numerals', '8', 'Each chord is in C major. Write its Roman numeral, with a, b or c for its position.'),
      ROW([ch('treble', 'G4', 'maj', 0, { key: 0 }), ch('treble', 'F4', 'maj', 1, { key: 0 }), ch('bass', 'D3', 'min', 0, { key: 0 }), ch('bass', 'C3', 'maj', 2, { key: 0 })], { w: 0.1, bw: 0.12, span: 0.7, how: 'rn', p: '' }),
      Q(3, 'Cadences', '12', 'Name each cadence in G major: perfect, imperfect, plagal or interrupted.'),
      CAD([[['A4+D5+F#5', 'D3'], ['G4+B4+D5', 'G2'], 'perfect'], [['G4+C5+E5', 'C3'], ['G4+B4+D5', 'G2'], 'plagal'], [['A4+D5+F#5', 'D3'], ['G4+B4+E5', 'E3'], 'interrupted'], [['G4+B4+D5', 'G2'], ['A4+D5+F#5', 'D3'], 'imperfect']], 1, ''),
      Q(4, 'What each cadence is', '8', 'Match each cadence with what it is.'),
      X.MATCH(['Perfect', 'Plagal', 'Imperfect', 'Interrupted'], ['V–I: the phrase sounds finished', 'IV–I, the “Amen”', 'ends on V: the phrase sounds unfinished', 'V–VI: the ear expects I and is surprised'], [1, 3, 0, 2]),
      Q(5, 'True or false', '10'),
      X.TF([['A first-inversion chord has its third in the bass.', true], ['A diminished triad is made of two minor 3rds.', true], ['In a minor key, chord V is usually major, because of the raised leading note.', true], ['Chord IV in F major is B♭ major.', true], ['A second-inversion chord has its root in the bass.', false]]),
    ]);
  };

  // ======================= 5. Find the mistakes =======================
  const m1 = M('treble', 0, '3/4', 'C5/q E5/q G5/q | A5/h G5/q F5/q | E5/h. | D5/q C5/h |.', { ws: 52, mistakes: 1 });
  const m2 = M('treble', 1, '6/8', 'G4/q B4/8 D5/q B4/8 | C5/q. A4/q. | B4/q A4/8 G4/q | G4/q. G4/q. |.', { ws: 52, mistakes: 1 });
  const m3 = M('bass', -1, '4/4', 'F3/q A3/q C4/h | Bb3/q A3/q G3/q F3/q E3/q | F3/h. |.', { ws: 52, mistakes: 1 });
  const wrongSay = (e) => { const w = melWrong(e) || []; return w.length ? barsSay(w) + (w.length > 1 ? ' do' : ' does') + ' not add up' : 'every bar adds up'; };
  const mistakes = (K) => {
    const { paper, Q, S, LINE, MEL, TEXT, WRITE } = K, X = more(K);
    return paper(P('Find the Mistakes', 'Each piece of music below has something wrong with it', 40, 4, 'Music theory · detective work'), [
      Q(1, 'Bars that do not add up', '12', 'In each melody, circle every bar that has too many or too few beats.'),
      LINE(m1, 0.7, () => '(a) ' + wrongSay(m1)),
      LINE(m2, 0.7, () => '(b) ' + wrongSay(m2)),
      LINE(m3, 0.7, () => '(c) ' + wrongSay(m3)),
      Q(2, 'A scale with two wrong notes', '8', 'This should be D major going up, without a key signature. Circle the two wrong notes and write the right ones under them.'),
      LINE(M('treble', null, null, 'D4/w E4/w F4/w G4/w A4/w B4/w C5/w D5/w |.', { ws: 64 }), 0.8, 'F should be F♯ (3rd note) and C should be C♯ (7th note).'),
      Q(3, 'A minor scale', '8', 'This should be A harmonic minor going up. One note needs an accidental: which, and why?'),
      LINE(M('treble', null, null, 'A4/w B4/w C5/w D5/w E5/w F5/w G5/w A5/w |.', { ws: 64 }), 0.8, 'G needs a sharp (G♯): the harmonic minor raises the 7th note.'),
      WRITE(2),
      Q(4, 'Right or wrong?', '12', 'Each chord is named. Tick True if the name is right.'),
      X.TF([['E–G–B is the chord of E minor.', true], ['F–A–C♯ is the chord of F major.', false], ['B–D–F is the chord of B diminished.', true], ['D–F♯–A♯ is the chord of D major.', false], ['A–C♯–E is the chord of A major.', true], ['G–B♭–D is the chord of G major.', false]]),
    ]);
  };

  // ======================= 6. Terms and signs =======================
  const tw = ['Andante', 'cresc.', 'legato', 'rit.', 'dolce', 'sempre'];
  const terms = (K) => {
    const { paper, Q, S, MC, TERMSB } = K, X = more(K);
    return paper(P('Words and Signs', 'The Italian (and a little French and German) of music', 40, 4, 'Music theory · terms'), [
      Q(1, 'Match them', '12', 'Match each word with what it means.'),
      X.MATCH(tw, tw.map((w) => TERMS[w]), [4, 1, 5, 0, 3, 2]),
      Q(2, 'What do they mean?', '10', 'Write the meaning of each.'),
      TERMSB(['Allegretto', 'accel.', 'cantabile', 'meno mosso', 'pizz.', 'a tempo']),
      Q(3, 'Choose one', '9'),
      MC('Which is the softest?', ['mp', 'p', 'pp', 'mf'], 2, '(a)'),
      MC('Which means “gradually faster”?', ['rall.', 'accel.', 'dim.', 'a tempo'], 1, '(b)'),
      MC('Which means “with the bow”, after pizzicato?', ['pizz.', 'arco', 'col legno', 'sul ponticello'], 1, '(c)'),
      Q(4, 'True or false', '9'),
      X.TF([['Allegro is quicker than Andante.', true], ['Staccato means smoothly.', false], ['Più mosso means slower.', false], ['After D.C. al Fine, the piece ends at the word Fine.', true], ['Lento and Adagio both mean slow.', true]]),
    ]);
  };

  // ======================= 7. Read the score =======================
  const melS = 'F4/q A4/q C5/q | F5/h E5/q | D5/q C5/q Bb4/q | A4/h. | / A4/q C5/q F5/q | G5/h F5/q | E5/q G5/q E5/q | F5/h. |.';
  const read = (K) => {
    const { paper, Q, S, MEL, LINES, WRITE } = K;
    const e = M('treble', -1, '3/4', melS, { ws: 60, title: 'Andante cantabile' }), hi = highest(melS), lo = lowest(melS), same = sameRhythm(melS, 1);
    return paper(P('Read the Score', 'Look closely at the melody, then answer the questions', 40, 3, 'Music theory · analysis'), [
      Q(1, 'The melody', '24', 'Read the melody, then answer the questions about it.'),
      MEL(e),
      LINES([['(a) In which key is the melody?', 'F major'], ['(b) Name the highest note, and give its bar.', () => hi.name + ', ' + barsSay(hi.bars)],
        ['(c) Name the lowest note, and give its bar.', () => lo.name + ', ' + barsSay(lo.bars)], ['(d) Which bars have the same rhythm as bar 1?', () => (same.length ? barsSay(same) : 'none')],
        ['(e) Name the interval between the first two notes.', () => ivFull({ num: 3, q: 'M' })], ['(f) What does Andante cantabile mean?', 'at a walking pace, in a singing style']], { qw: 0.48 }),
      Q(2, 'How it is built', '8'),
      LINES([['(a) How many bars long is each phrase?', '4'], ['(b) On which note do both phrases end?', 'the first on A, the second on F (the key note)'], ['(c) Which phrase sounds finished? Why?', 'the second: it ends on the key note, F']], { qw: 0.48 }),
      Q(3, 'Your turn', '8', 'Write a new last bar for the melody, ending on the key note, in the same rhythm as bar 4.'),
      WRITE(2),
    ]);
  };

  return [
    mk('tt-intervals', 'Test · intervals (studio look)', 'studio', intervals),
    mk('tt-keys', 'Test · keys and the circle of fifths (exam paper)', 'exam', keys),
    mk('tt-rhythm', 'Test · rhythm detectives (for younger pupils)', 'bright', rhythm),
    mk('tt-chords', 'Test · chords and cadences (minimal)', 'mono', chords),
    mk('tt-mistakes', 'Test · find the mistakes', 'studio', mistakes),
    mk('tt-terms', 'Test · words and signs', 'bright', terms),
    mk('tt-read', 'Test · read the score', 'exam', read),
  ];
}
