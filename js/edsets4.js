// More sets of pages for a musician's year, each with pages to go on with (L.next): a practice journal
// with a page for each day, a student's lesson book, a programme booklet, a tour diary, a song
// notebook, an analysis essay, a cover letter, a word search… In the same quiet manner as the others:
// one paper, one accent, small spaced capitals, thin rules. Every word is a text box, every photo a
// photo place, every line a shape.
import { kit } from './edlayouts.js';

const ROSE = { paper: '#f7f0ed', ink: '#2a1f1d', soft: '#7a6a66', line: '#e3d4ce', acc: '#a9483f', acc2: '#f1dfd8' };
const NAVY = { paper: '#f4f5f8', ink: '#14213d', soft: '#5b6478', line: '#d6dae3', acc: '#1f3a8f', acc2: '#e2e7f3' };
const SAND = { paper: '#f6f1e7', ink: '#2b2720', soft: '#7b7366', line: '#ded5c4', acc: '#a87a26', acc2: '#efe5cf' };
const NIGHT = { paper: '#17181c', ink: '#f2efe9', soft: '#a7a39b', line: '#3b3c42', acc: '#d9b26a', acc2: '#24262b' };
const MINT = { paper: '#f1f6f3', ink: '#1b2a24', soft: '#5f6f67', line: '#d0ddd6', acc: '#2f7d62', acc2: '#dcebe3' };
const PLUM = { paper: '#f5f2f6', ink: '#241c2b', soft: '#6e6476', line: '#ddd5e1', acc: '#6b3f7f', acc2: '#e9e0ee' };

export function moreSets(H) {
  const { tbP, tbD, box, rule } = H;
  const { ph, tx, cap, ser } = kit(H);
  const T = () => tbP(false);
  const bg = (c, pat = '') => ({ t: 'bg', c, pat, a: 1 });
  const lines = (x, y, w, n, gap, c) => Array.from({ length: n }, (_, i) => rule(x, +(y + i * gap).toFixed(4), w, c, 0.0008));
  const head = (t, P, kicker, title, o = {}) => [cap(t, 0.08, 0.055, 0.6, kicker, { c: P.acc }),
    ser(t, 0.08, 0.075, 0.84, title, { fs: o.fs || 0.05, c: P.ink, mh: 0.07 }), rule(0.08, o.ry || 0.145, 0.84, P.ink, 0.0012)];
  const foot = (t, P, txt) => cap(t, 0.08, 0.955, 0.84, txt, { c: P.soft, fs: 0.008, b: 0, al: 'center' });
  const field = (t, x, y, w, h, label, P, o = {}) => [cap(t, x, y, w, label, { c: P.acc, fs: 0.0085 }), box(x, y + 0.02, w, h, o.f || '', { lc: P.line, lw: 0.0009 })];
  const check = (x, y, s, P) => box(x, y, s, +(s / 1.414).toFixed(5), '', { lc: P.ink, lw: 0.0009 });
  const star = (x, y, s, P) => ({ t: 'shape', k: 'star', x, y, w: s, h: +(s / 1.414).toFixed(5), f: '', lc: P.acc, lw: 0.0009, a: 1, rot: 0 });
  // a table: heads in small capitals, rows with a rule under each (cols: [x, w, head])
  const table = (t, y, cols, rows, gap, P) => {
    const out = cols.map(([x, w, h]) => cap(t, x, y, w, h, { c: P.acc, fs: 0.0085 }));
    const x0 = cols[0][0], x1 = cols[cols.length - 1][0] + cols[cols.length - 1][1];
    out.push(rule(x0, y + 0.022, x1 - x0, P.ink, 0.0011));
    for (let r = 0; r < rows; r++) out.push(rule(x0, +(y + 0.026 + (r + 1) * gap).toFixed(4), x1 - x0, P.line, 0.0008));
    return out;
  };

  // ======================= practice: a journal, a page a day =======================
  const journalCover = () => { const t = T(), P = ROSE;
    return [bg(P.paper, 'grain'), box(0, 0, 1, 0.012, P.acc), cap(t, 0.1, 0.12, 0.8, 'Practice journal', { c: P.acc, al: 'center' }),
      ser(t, 0.1, 0.3, 0.8, 'One page\na day', { fs: 0.1, c: P.ink, lh: 1.0, al: 'center', mh: 0.25 }),
      rule(0.42, 0.57, 0.16, P.acc, 0.0016), tx(t, 0.1, 0.6, 0.8, 'What I played, what I heard, what comes next.', { ff: 'cormorant', i: 1, fs: 0.024, c: P.soft, al: 'center' }),
      ...field(t, 0.25, 0.78, 0.5, 0.045, 'Name', P), ...field(t, 0.25, 0.86, 0.5, 0.045, 'From — to', P)]; };
  const journalDay = () => { const t = T(), P = ROSE;
    return [bg(P.paper), box(0, 0, 1, 0.006, P.acc), cap(t, 0.08, 0.05, 0.4, 'Practice journal', { c: P.acc }),
      cap(t, 0.52, 0.05, 0.4, 'Mon  Tue  Wed  Thu  Fri  Sat  Sun', { c: P.soft, al: 'right', b: 0 }),
      ser(t, 0.08, 0.075, 0.6, 'Today', { fs: 0.05, c: P.ink, mh: 0.06 }), ...field(t, 0.7, 0.08, 0.22, 0.04, 'Minutes', P),
      rule(0.08, 0.15, 0.84, P.ink, 0.0012),
      cap(t, 0.08, 0.175, 0.4, 'Warm-up', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.22, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.175, 0.4, 'Scales and studies', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.22, 0.4, 3, 0.034, P.line),
      cap(t, 0.08, 0.34, 0.84, 'Pieces — the bars I worked on', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.385, 0.84, 6, 0.034, P.line),
      box(0.08, 0.6, 0.84, 0.16, P.acc2), cap(t, 0.11, 0.617, 0.5, 'What I heard', { c: P.acc }), ...lines(0.11, 0.66, 0.78, 3, 0.03, '#ffffff'),
      cap(t, 0.08, 0.79, 0.4, 'Tomorrow', { c: P.acc, fs: 0.0085 }), ...[0, 1, 2].flatMap((i) => [check(0.08, 0.825 + i * 0.036, 0.02, P), rule(0.12, 0.84 + i * 0.036, 0.36, P.line, 0.0008)]),
      cap(t, 0.52, 0.79, 0.4, 'How it felt', { c: P.acc, fs: 0.0085 }), ...[0, 1, 2, 3, 4].map((i) => star(0.55 + i * 0.07, 0.85, 0.045, P)), foot(t, P, 'A little every day')]; };
  const journalWeek = () => { const t = T(), P = ROSE;
    const out = [bg(P.paper), box(0, 0, 1, 0.006, P.acc), ...head(t, P, 'Practice journal · the week', 'Looking back', { fs: 0.055 })];
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => { const x = 0.08 + i * 0.12;
      out.push(cap(t, x, 0.17, 0.1, d, { c: P.acc, al: 'center', fs: 0.0085 }), box(x + 0.01, 0.2, 0.1, 0.07, '', { lc: P.line, lw: 0.0009 })); });
    out.push(cap(t, 0.08, 0.3, 0.84, 'Minutes each day', { c: P.soft, b: 0, fs: 0.008, al: 'center' }),
      cap(t, 0.08, 0.35, 0.4, 'Better this week', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.395, 0.4, 5, 0.034, P.line),
      cap(t, 0.52, 0.35, 0.4, 'Still hard', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.395, 0.4, 5, 0.034, P.line),
      box(0.08, 0.6, 0.84, 0.13, P.acc2), cap(t, 0.11, 0.617, 0.6, 'The aim for next week', { c: P.acc }), ...lines(0.11, 0.66, 0.78, 2, 0.032, '#ffffff'),
      cap(t, 0.08, 0.77, 0.84, 'Notes from the lesson', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.815, 0.84, 4, 0.034, P.line));
    return out; };

  // ======================= practice: repertoire and the year =======================
  const repertoire = () => { const t = T(), P = NAVY;
    return [bg(P.paper), ...head(t, P, 'Repertoire', 'Pieces I play', { fs: 0.055 }),
      ...table(t, 0.17, [[0.08, 0.3, 'Piece'], [0.4, 0.2, 'Composer'], [0.62, 0.12, 'Learnt'], [0.76, 0.16, 'Ready to play']], 18, 0.04, P),
      foot(t, P, 'Ready to play: ○ learning  ◐ nearly  ● in the fingers')]; };
  const repertoireMore = () => { const t = T(), P = NAVY;
    return [bg(P.paper), cap(t, 0.08, 0.055, 0.6, 'Repertoire · continued', { c: P.acc }), rule(0.08, 0.08, 0.84, P.ink, 0.0012),
      ...table(t, 0.1, [[0.08, 0.3, 'Piece'], [0.4, 0.2, 'Composer'], [0.62, 0.12, 'Learnt'], [0.76, 0.16, 'Ready to play']], 20, 0.04, P)]; };
  const yearInMusic = () => { const t = T(), P = SAND;
    const out = [bg(P.paper, 'grain'), ...head(t, P, 'The year in music', 'Twelve months', { fs: 0.055 })];
    const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    M.forEach((m, i) => { const c = i % 3, r = Math.floor(i / 3), x = 0.08 + c * 0.285, y = 0.17 + r * 0.195;
      out.push(cap(t, x, y, 0.26, m, { c: P.acc, fs: 0.0085 }), box(x, y + 0.02, 0.26, 0.16, r % 2 === c % 2 ? P.acc2 : '', { lc: P.line, lw: 0.0009 })); });
    out.push(foot(t, P, 'Concerts, exams, new pieces, a lesson to remember'));
    return out; };

  // ======================= teaching: a student's lesson book =======================
  const bookCover = () => { const t = T(), P = MINT;
    return [bg(P.paper), box(0, 0, 0.1, 1, P.acc), cap(t, 0.18, 0.1, 0.7, 'Lesson book', { c: P.acc }),
      ser(t, 0.18, 0.14, 0.74, 'My music\nlessons', { fs: 0.09, c: P.ink, lh: 1.0, mh: 0.22 }),
      ph(0.18, 0.4, 0.74, 0.34, { f: '#b9cdc2', look: { c: 0.05 } }),
      ...field(t, 0.18, 0.79, 0.74, 0.045, 'Name', P), ...field(t, 0.18, 0.87, 0.35, 0.045, 'Instrument', P), ...field(t, 0.57, 0.87, 0.35, 0.045, 'Teacher', P)]; };
  const bookLesson = () => { const t = T(), P = MINT;
    return [bg(P.paper), box(0, 0, 0.02, 1, P.acc), cap(t, 0.08, 0.05, 0.4, 'Lesson book', { c: P.acc }), cap(t, 0.52, 0.05, 0.4, 'Date ____________', { c: P.soft, al: 'right', b: 0 }),
      ser(t, 0.08, 0.075, 0.84, 'This week', { fs: 0.05, c: P.ink, mh: 0.06 }), rule(0.08, 0.145, 0.84, P.ink, 0.0012),
      cap(t, 0.08, 0.17, 0.84, 'To practise', { c: P.acc, fs: 0.0085 }),
      ...[0, 1, 2, 3, 4].flatMap((i) => [check(0.08, 0.205 + i * 0.045, 0.022, P), rule(0.12, 0.222 + i * 0.045, 0.8, P.line, 0.0008)]),
      cap(t, 0.08, 0.45, 0.84, 'Practice days', { c: P.acc, fs: 0.0085 }),
      ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].flatMap((d, i) => [cap(t, 0.08 + i * 0.12, 0.48, 0.1, d, { c: P.soft, al: 'center', b: 0, fs: 0.008 }), star(0.13 + i * 0.12, 0.535, 0.05, P)]),
      box(0.08, 0.6, 0.84, 0.17, P.acc2), cap(t, 0.11, 0.617, 0.6, 'From the teacher', { c: P.acc }), ...lines(0.11, 0.66, 0.78, 3, 0.03, '#ffffff'),
      cap(t, 0.08, 0.8, 0.84, 'My questions for next time', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.845, 0.84, 3, 0.034, P.line)]; };
  const starChart = () => { const t = T(), P = MINT;
    const out = [bg(P.paper), ...head(t, P, 'Practice chart', 'Stars for every day', { fs: 0.05 })];
    ['Week', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => out.push(cap(t, 0.08 + i * 0.105, 0.17, 0.1, d, { c: P.acc, al: 'center', fs: 0.0085 })));
    for (let r = 0; r < 8; r++) { const y = 0.2 + r * 0.085;
      out.push(tx(t, 0.08, y + 0.025, 0.1, String(r + 1), { ff: 'playfair', fs: 0.03, c: P.acc, al: 'center' }));
      for (let c = 1; c < 8; c++) out.push(box(0.08 + c * 0.105 + 0.008, y, 0.09, 0.075, c > 5 ? P.acc2 : '', { lc: P.line, lw: 0.0009 }));
    }
    out.push(cap(t, 0.08, 0.9, 0.84, 'A star for each day you played', { c: P.soft, b: 0, al: 'center' }));
    return out; };
  const groupClass = () => { const t = T(), P = MINT;
    return [bg(P.paper), ...head(t, P, 'Group class', 'Plan for the class', { fs: 0.05 }),
      ...field(t, 0.08, 0.165, 0.4, 0.04, 'Group', P), ...field(t, 0.52, 0.165, 0.2, 0.04, 'Date', P), ...field(t, 0.75, 0.165, 0.17, 0.04, 'Time', P),
      ...table(t, 0.255, [[0.08, 0.12, 'Minutes'], [0.22, 0.42, 'Activity'], [0.66, 0.26, 'Material']], 9, 0.045, P),
      cap(t, 0.08, 0.76, 0.4, 'Who needs help', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.805, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.76, 0.4, 'Next time', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.805, 0.4, 3, 0.034, P.line)]; };

  // ======================= concerts: a programme booklet, a schedule, a tour diary =======================
  const progCover = () => { const t = T(), P = NIGHT;
    return [bg(P.paper, 'grain'), ph(0, 0, 1, 0.62, { f: '#3a3a3e', look: { bw: 1, c: 0.15 } }), box(0, 0.42, 1, 0.2, '#17181c', { g: 1, g2: 'rgba(23,24,28,0)', gv: 1, rot: Math.PI, a: 1 }),
      cap(t, 0.08, 0.66, 0.84, 'Saturday 14 March · 7.30 pm', { c: P.acc }),
      ser(t, 0.08, 0.69, 0.84, 'An evening\nof chamber music', { fs: 0.064, c: P.ink, lh: 1.02, mh: 0.16 }),
      rule(0.08, 0.87, 0.12, P.acc, 0.0016), tx(t, 0.08, 0.885, 0.84, 'Concert Hall · Free entry', { ff: 'cormorant', i: 1, fs: 0.022, c: P.soft })]; };
  const progPieces = () => { const t = T(), P = NIGHT;
    const items = [['Joseph Haydn', 'String Quartet in D, Op. 76 No. 5', 'Allegretto · Largo · Menuetto · Finale'], ['Claude Debussy', 'String Quartet in G minor', 'Animé · Assez vif · Andantino · Très modéré'], ['Interval', '', ''], ['Felix Mendelssohn', 'Octet in E flat, Op. 20', 'Allegro moderato ma con fuoco · Andante · Scherzo · Presto']];
    const out = [bg(P.paper), cap(t, 0.08, 0.07, 0.84, 'Programme', { c: P.acc, al: 'center' }), rule(0.44, 0.1, 0.12, P.acc, 0.0014)];
    items.forEach(([c, w, m], i) => { const y = 0.16 + i * 0.18;
      if (!w) { out.push(cap(t, 0.08, y + 0.04, 0.84, c, { c: P.soft, al: 'center' })); return; }
      out.push(cap(t, 0.08, y, 0.84, c, { c: P.acc, al: 'center' }), ser(t, 0.08, y + 0.025, 0.84, w, { fs: 0.034, c: P.ink, al: 'center', mh: 0.05 }),
        tx(t, 0.08, y + 0.085, 0.84, m, { ff: 'cormorant', i: 1, fs: 0.018, c: P.soft, al: 'center' })); });
    return out; };
  const progNotes = () => { const t = T(), P = NIGHT;
    return [bg(P.paper), cap(t, 0.08, 0.07, 0.84, 'About the music', { c: P.acc }), rule(0.08, 0.095, 0.84, P.line, 0.001),
      ser(t, 0.08, 0.12, 0.84, 'A few words before we play', { fs: 0.036, c: P.ink, mh: 0.05 }),
      tx(t, 0.08, 0.2, 0.39, 'Write here about the first piece: when it was written, what to listen for, a story about the composer or about learning it.', { ff: 'cormorant', fs: 0.019, c: P.ink, lh: 1.45 }),
      tx(t, 0.53, 0.2, 0.39, 'And here about the second: a theme that comes back, a movement you love, why it is on the programme tonight.', { ff: 'cormorant', fs: 0.019, c: P.ink, lh: 1.45 }),
      ph(0.08, 0.5, 0.84, 0.3, { f: '#3a3a3e', look: { bw: 1, c: 0.12 } }), cap(t, 0.08, 0.815, 0.84, 'Rehearsal, March', { c: P.soft, b: 0, fs: 0.008 })]; };
  const progPlayers = () => { const t = T(), P = NIGHT;
    const out = [bg(P.paper), cap(t, 0.08, 0.07, 0.84, 'Tonight', { c: P.acc, al: 'center' }), ser(t, 0.08, 0.095, 0.84, 'The players', { fs: 0.045, c: P.ink, al: 'center', mh: 0.06 })];
    [0, 1, 2, 3].forEach((i) => { const x = 0.08 + (i % 2) * 0.44, y = 0.2 + Math.floor(i / 2) * 0.36;
      out.push(ph(x, y, 0.4, 0.2, { f: '#3a3a3e', look: { bw: 1, c: 0.12 } }), cap(t, x, y + 0.215, 0.4, ['Violin', 'Violin', 'Viola', 'Cello'][i], { c: P.acc }),
        ser(t, x, y + 0.24, 0.4, 'Player Name', { fs: 0.026, c: P.ink, mh: 0.04 }), tx(t, x, y + 0.28, 0.4, 'A line about where they studied and play.', { ff: 'cormorant', i: 1, fs: 0.016, c: P.soft })); });
    out.push(cap(t, 0.08, 0.93, 0.84, 'Thank you for coming', { c: P.soft, al: 'center', b: 0 }));
    return out; };
  const rehearsals = () => { const t = T(), P = PLUM;
    return [bg(P.paper), ...head(t, P, 'Rehearsals', 'Schedule', { fs: 0.055 }),
      ...field(t, 0.08, 0.165, 0.52, 0.04, 'Concert', P), ...field(t, 0.64, 0.165, 0.28, 0.04, 'Date', P),
      ...table(t, 0.255, [[0.08, 0.14, 'Day'], [0.24, 0.12, 'Time'], [0.38, 0.2, 'Place'], [0.6, 0.32, 'What we play']], 12, 0.045, P),
      foot(t, P, 'Bring a pencil and your part')]; };
  const tourCover = () => { const t = T(), P = SAND;
    return [bg(P.paper, 'grain'), ph(0.08, 0.08, 0.84, 0.55, { f: '#c8bba3', look: { c: 0.08 } }),
      cap(t, 0.08, 0.67, 0.84, 'On the road', { c: P.acc }), ser(t, 0.08, 0.7, 0.84, 'Tour diary', { fs: 0.09, c: P.ink, mh: 0.11 }),
      rule(0.08, 0.83, 0.84, P.ink, 0.0012), cap(t, 0.08, 0.85, 0.6, 'Cities · halls · people', { c: P.soft, b: 0 })]; };
  const tourDay = () => { const t = T(), P = SAND;
    return [bg(P.paper), cap(t, 0.08, 0.055, 0.4, 'Tour diary', { c: P.acc }), cap(t, 0.52, 0.055, 0.4, 'Day ____', { c: P.soft, al: 'right', b: 0 }),
      ser(t, 0.08, 0.075, 0.84, 'City', { fs: 0.05, c: P.ink, mh: 0.06 }), rule(0.08, 0.145, 0.84, P.ink, 0.0012),
      ...field(t, 0.08, 0.165, 0.4, 0.04, 'Hall', P), ...field(t, 0.52, 0.165, 0.4, 0.04, 'Sound check', P),
      ph(0.08, 0.25, 0.4, 0.26, { f: '#c8bba3', look: { c: 0.08 } }),
      cap(t, 0.52, 0.25, 0.4, 'Programme', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.295, 0.4, 6, 0.034, P.line),
      cap(t, 0.08, 0.55, 0.84, 'How it went', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.595, 0.84, 7, 0.034, P.line),
      cap(t, 0.08, 0.85, 0.4, 'Travel tomorrow', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.895, 0.4, 2, 0.034, P.line),
      cap(t, 0.52, 0.85, 0.4, 'People met', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.895, 0.4, 2, 0.034, P.line)]; };

  // ======================= career: a cover letter, a repertoire list =======================
  const letter = () => { const t = T(), P = NAVY;
    return [bg('#ffffff'), box(0, 0, 1, 0.008, P.acc), ser(t, 0.1, 0.07, 0.8, 'Your Name', { fs: 0.05, c: P.ink, mh: 0.06 }),
      cap(t, 0.1, 0.135, 0.8, 'Cellist · Lucerne · name@example.com · +41 00 000 00 00', { c: P.soft, b: 0, fs: 0.0085 }), rule(0.1, 0.165, 0.8, P.line, 0.001),
      tx(t, 0.1, 0.2, 0.4, 'Orchestra name\nAddress\nCity', { fs: 0.0135, c: P.ink, lh: 1.4 }), tx(t, 0.5, 0.2, 0.4, '1 March 2027', { fs: 0.0135, c: P.soft, al: 'right' }),
      tx(t, 0.1, 0.3, 0.8, 'Dear members of the audition committee,', { fs: 0.0145, c: P.ink }),
      tx(t, 0.1, 0.34, 0.8, 'Write here why you would like to play with them, what you bring, and the music you love. Keep it to three short paragraphs: who you are, what you have done, and why this orchestra.', { fs: 0.0145, c: P.ink, lh: 1.6 }),
      ...lines(0.1, 0.5, 0.8, 9, 0.034, P.line),
      tx(t, 0.1, 0.84, 0.8, 'With kind regards,', { fs: 0.0145, c: P.ink }), ser(t, 0.1, 0.87, 0.5, 'Your Name', { ff: 'script', fs: 0.04, c: P.acc, mh: 0.05 })]; };
  const letterMore = () => { const t = T(), P = NAVY;
    return [bg('#ffffff'), box(0, 0, 1, 0.008, P.acc), cap(t, 0.1, 0.05, 0.8, 'Your Name · page 2', { c: P.soft, b: 0, fs: 0.0085 }), ...lines(0.1, 0.1, 0.8, 24, 0.034, P.line)]; };
  const repList = () => { const t = T(), P = NAVY;
    const out = [bg('#ffffff'), box(0, 0, 1, 0.008, P.acc), ser(t, 0.1, 0.07, 0.8, 'Repertoire list', { fs: 0.05, c: P.ink, mh: 0.06 }), cap(t, 0.1, 0.135, 0.8, 'Your Name · Cello', { c: P.soft, b: 0 }), rule(0.1, 0.165, 0.8, P.ink, 0.0012)];
    [['Concertos', 3], ['Sonatas', 4], ['Solo works', 3], ['Orchestral excerpts', 4]].forEach(([h, n], i) => { const y = 0.19 + i * 0.185;
      out.push(cap(t, 0.1, y, 0.8, h, { c: P.acc }), ...lines(0.1, y + 0.045, 0.8, n, 0.034, P.line)); });
    return out; };

  // ======================= books: a song notebook =======================
  const songCover = () => { const t = T(), P = PLUM;
    return [bg(P.ink, 'grain'), cap(t, 0.1, 0.12, 0.8, 'Songbook', { c: '#d9c7e3', al: 'center' }),
      ser(t, 0.1, 0.33, 0.8, 'Songs\nI wrote', { fs: 0.11, c: '#f5f2f6', lh: 1.0, al: 'center', mh: 0.26 }),
      rule(0.42, 0.62, 0.16, '#d9c7e3', 0.0016), tx(t, 0.1, 0.65, 0.8, 'Words, chords and the first ideas', { ff: 'cormorant', i: 1, fs: 0.024, c: '#d9c7e3', al: 'center' }),
      cap(t, 0.1, 0.88, 0.8, 'Your Name', { c: '#d9c7e3', al: 'center' })]; };
  const songPage = () => { const t = T(), P = PLUM;
    const out = [bg(P.paper), cap(t, 0.08, 0.055, 0.4, 'Songbook', { c: P.acc }), cap(t, 0.52, 0.055, 0.4, 'Key ____  Tempo ____', { c: P.soft, al: 'right', b: 0 }),
      ser(t, 0.08, 0.075, 0.84, 'Song title', { fs: 0.05, c: P.ink, mh: 0.06 }), rule(0.08, 0.145, 0.84, P.ink, 0.0012),
      cap(t, 0.08, 0.17, 0.4, 'Chords', { c: P.acc, fs: 0.0085 })];
    for (let i = 0; i < 6; i++) out.push(box(0.08 + i * 0.142, 0.195, 0.12, 0.085, '', { lc: P.line, lw: 0.0009 }));
    ['Verse', 'Chorus', 'Verse', 'Bridge'].forEach((h, i) => { const y = 0.32 + i * 0.15;
      out.push(cap(t, 0.08, y, 0.3, h, { c: P.acc, fs: 0.0085 }), ...lines(0.08, y + 0.04, 0.84, 3, 0.034, P.line)); });
    return out; };

  // ======================= papers: an analysis essay =======================
  const essayTitle = () => { const t = T(), P = { ...NAVY, paper: '#ffffff' };
    return [bg(P.paper), cap(t, 0.1, 0.2, 0.8, 'Music analysis', { c: P.acc, al: 'center' }),
      ser(t, 0.1, 0.26, 0.8, 'Form and harmony in the first movement', { fs: 0.05, c: P.ink, al: 'center', mh: 0.14 }),
      rule(0.42, 0.44, 0.16, P.acc, 0.0014),
      tx(t, 0.1, 0.62, 0.8, 'Your Name\nCourse · Teacher\nUniversity · 2027', { fs: 0.016, c: P.ink, al: 'center', lh: 1.6 })]; };
  const essayBody = () => { const t = T(), P = { ...NAVY, paper: '#ffffff' };
    return [bg(P.paper), cap(t, 0.1, 0.05, 0.8, 'Form and harmony', { c: P.soft, b: 0, fs: 0.0085, al: 'right' }),
      ser(t, 0.1, 0.09, 0.8, '1. Introduction', { fs: 0.028, c: P.ink, mh: 0.04 }),
      tx(t, 0.1, 0.14, 0.8, 'Write the question here, and how you will answer it: the piece, the edition used, and what the analysis will show.', { ff: 'serif', fs: 0.0145, c: P.ink, lh: 1.7 }),
      ser(t, 0.1, 0.27, 0.8, '2. The form', { fs: 0.028, c: P.ink, mh: 0.04 }),
      ph(0.1, 0.32, 0.8, 0.18, { f: '#e8ebf2', look: { c: 0 } }), cap(t, 0.1, 0.51, 0.8, 'Example 1 · bars 1–16', { c: P.soft, b: 0, fs: 0.0085 }),
      ...lines(0.1, 0.56, 0.8, 11, 0.034, P.line)]; };
  const essayRefs = () => { const t = T(), P = { ...NAVY, paper: '#ffffff' };
    return [bg(P.paper), ser(t, 0.1, 0.09, 0.8, 'Bibliography', { fs: 0.028, c: P.ink, mh: 0.04 }),
      tx(t, 0.1, 0.15, 0.8, 'Caplin, William E. Classical Form. Oxford University Press, 1998.\nRosen, Charles. The Classical Style. Norton, 1997.', { ff: 'serif', fs: 0.0145, c: P.ink, lh: 1.8 }),
      ...lines(0.1, 0.28, 0.8, 14, 0.034, P.line)]; };

  // ======================= games: a word search =======================
  const wordSearch = (words, seed) => () => { const t = T(), P = SAND;
    const N = 12, grid = Array.from({ length: N }, () => Array(N).fill(''));
    let sd = seed; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const w0 of words) { const w = w0.toUpperCase();
      for (let tries = 0; tries < 200; tries++) { const dir = [[1, 0], [0, 1], [1, 1]][Math.floor(rnd() * 3)], r = Math.floor(rnd() * N), c = Math.floor(rnd() * N);
        if (r + dir[1] * (w.length - 1) >= N || c + dir[0] * (w.length - 1) >= N) continue;
        if ([...w].some((ch, k) => { const g = grid[r + dir[1] * k][c + dir[0] * k]; return g && g !== ch; })) continue;
        [...w].forEach((ch, k) => { grid[r + dir[1] * k][c + dir[0] * k] = ch; }); break; } }
    const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const out = [bg(P.paper), ...head(t, P, 'Word search', 'Find the words', { fs: 0.05 })];
    const y0 = 0.18, gh = (N * 0.024 * 1.55) / 1.414 + 0.03;
    out.push(box(0.08, y0, 0.84, gh, P.acc2, { lc: P.line, lw: 0.001 }));
    const rows = grid.map((row) => row.map((ch) => ch || AB[Math.floor(rnd() * 26)]).join('   '));
    out.push(tx(t, 0.08, y0 + 0.012, 0.84, rows.join('\n'), { ff: 'mono', fs: 0.024, b: 1, c: P.ink, al: 'center', lh: 1.55 }));
    out.push(cap(t, 0.08, y0 + gh + 0.04, 0.84, 'The words', { c: P.acc, fs: 0.0085 }), tx(t, 0.08, y0 + gh + 0.07, 0.84, words.join('   ·   '), { fs: 0.016, c: P.ink, lh: 1.6 }));
    return out; };
  const wsInstruments = wordSearch(['Cello', 'Violin', 'Viola', 'Oboe', 'Flute', 'Harp', 'Horn', 'Piano', 'Tuba', 'Drum'], 12345);
  const wsTerms = wordSearch(['Allegro', 'Forte', 'Piano', 'Legato', 'Tempo', 'Rest', 'Clef', 'Chord', 'Scale', 'Bar'], 777);

  // ======================= for sharing =======================
  const streakStory = () => { const t = tbD(1000, 1778), P = ROSE;
    return [bg(P.acc2), cap(t, 0.1, 0.1, 0.8, 'Practice streak', { c: P.acc, al: 'center' }),
      ser(t, 0.1, 0.2, 0.8, '30', { fs: 0.32, c: P.acc, al: 'center', mh: 0.3 }), ser(t, 0.1, 0.5, 0.8, 'days in a row', { fs: 0.07, c: P.ink, al: 'center', mh: 0.09 }),
      ph(0.15, 0.63, 0.7, 0.26, { f: '#e2c6bd', look: { c: 0.05 }, mask: 'round' })]; };
  const masterclass = () => { const t = tbD(1000, 1000), P = NIGHT;
    return [bg(P.paper, 'grain'), ph(0, 0, 1, 0.6, { f: '#3a3a3e', look: { bw: 1, c: 0.15 } }),
      cap(t, 0.08, 0.64, 0.84, 'Masterclass · open to all', { c: P.acc }), ser(t, 0.08, 0.68, 0.84, 'Cello masterclass', { fs: 0.08, c: P.ink, mh: 0.1 }),
      tx(t, 0.08, 0.8, 0.84, 'Sunday 22 March · 2 pm · Music School', { fs: 0.026, c: P.soft })]; };

  const G = (grp, L) => ({ ...L, grp });
  return [
    G('Logs', { k: 'ed4-journal', cat: 'practice', label: 'Practice journal, a page a day', n: 4, make: journalCover, more: () => [journalDay(), journalDay(), journalDay(), journalWeek()], next: () => [['A day', journalDay], ['The week', journalWeek]] }),
    G('Logs', { k: 'ed4-day', cat: 'practice', label: 'Practice journal page', make: journalDay, next: () => [['A day', journalDay], ['The week', journalWeek]] }),
    G('Pieces', { k: 'ed4-repertoire', cat: 'practice', label: 'Repertoire tracker', make: repertoire, next: () => [['More pieces', repertoireMore]] }),
    G('Goals', { k: 'ed4-year', cat: 'practice', label: 'The year in music, twelve months', make: yearInMusic, next: () => [['The year again', yearInMusic], ['A month', journalWeek]] }),
    G('Student progress', { k: 'ed4-lessonbook', cat: 'teach', label: 'Lesson book for a student', n: 3, make: bookCover, more: () => [bookLesson(), bookLesson(), starChart()], next: () => [['A lesson', bookLesson], ['Practice chart', starChart]] }),
    G('Student progress', { k: 'ed4-stars', cat: 'teach', label: 'Practice chart with stars', make: starChart, next: () => [['Another chart', starChart]] }),
    G('Lesson notes', { k: 'ed4-group', cat: 'teach', label: 'Group class plan', make: groupClass, next: () => [['Another class', groupClass]] }),
    G('Programmes', { k: 'ed4-booklet', cat: 'concert', label: 'Programme booklet, four pages', n: 3, make: progCover, more: () => [progPieces(), progNotes(), progPlayers()], next: () => [['About the music', progNotes], ['The players', progPlayers], ['Programme', progPieces]] }),
    G('Rehearsals', { k: 'ed4-rehearsals', cat: 'concert', label: 'Rehearsal schedule', make: rehearsals, next: () => [['More rehearsals', rehearsals]] }),
    G('Concert diary', { k: 'ed4-tour', cat: 'concert', label: 'Tour diary, a page a city', n: 3, make: tourCover, more: () => [tourDay(), tourDay(), tourDay()], next: () => [['Another city', tourDay]] }),
    G('CV and résumé', { k: 'ed4-letter', cat: 'career', label: 'Cover letter for an audition', make: letter, next: () => [['Page 2', letterMore]] }),
    G('Repertoire', { k: 'ed4-replist', cat: 'career', label: 'Repertoire list for auditions', make: repList, next: () => [['Page 2', letterMore]] }),
    G('Books with a cover', { k: 'bk3-songs', cat: 'books', label: 'Songbook of your own songs', n: 3, make: songCover, more: () => [songPage(), songPage(), songPage()], next: () => [['A song', songPage]] }),
    G('Essays and papers', { k: 'pp3-analysis', cat: 'papers', label: 'Music analysis essay, three pages', n: 2, make: essayTitle, more: () => [essayBody(), essayRefs()], next: () => [['A page of text', essayBody], ['Bibliography', essayRefs]] }),
    G('Games', { k: 'gm3-words', cat: 'games', label: 'Word search, instruments', make: wsInstruments, next: () => [['Music words', wsTerms], ['Instruments', wsInstruments]] }),
    G('Games', { k: 'gm3-terms', cat: 'games', label: 'Word search, music words', make: wsTerms, next: () => [['Instruments', wsInstruments], ['Music words', wsTerms]] }),
    { k: 'st4-streak', cat: 'social', shape: 'story', label: 'Practice streak', make: streakStory },
    { k: 'sq4-masterclass', cat: 'social', shape: 'sq', label: 'Masterclass announcement', make: masterclass },
  ];
}
