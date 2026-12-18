// Pages for a musician's working life, by what they are for: concerts (a set list, a concert diary),
// career (a one-page résumé, an audition tracker, portfolios of several pages), practice (a plan for one
// session, a technique tracker, a goal sheet, a month's log, a planner of four pages) and teaching
// (lesson notes, a progress tracker, a student's file). Each is in the editorial manner of the others:
// a quiet paper, one accent, small spaced capitals, thin rules, numbers set large. Every word is a
// text box, every photo a photo place, every line a shape, so all of it can be tapped and changed.
import { kit } from './edlayouts.js';

const IV = { paper: '#f4f1ea', ink: '#1d1b18', soft: '#6f6a62', line: '#d6cfc2', acc: '#8e3b2e', acc2: '#e9dccb', dark: '#1f2326' };
const SL = { paper: '#eef1f2', ink: '#18222b', soft: '#5d6a74', line: '#c9d2d8', acc: '#2e5e7a', acc2: '#d7e4ec' };
const OL = { paper: '#f2f1ea', ink: '#22251d', soft: '#676a5c', line: '#d3d2c4', acc: '#4f6b3a', acc2: '#e1e6d3' };

export function workSets(H) {
  const { tbP, tbD, box, rule, vrule } = H;
  const { ph, tx, cap, ser } = kit(H);
  const T = () => tbP(false);
  const bg = (c, pat = '') => ({ t: 'bg', c, pat, a: 1 });
  // a row of lines to write on, n of them, gap apart
  const lines = (x, y, w, n, gap, c) => Array.from({ length: n }, (_, i) => rule(x, +(y + i * gap).toFixed(4), w, c, 0.0008));
  // a table: its heads in small capitals, then rows with a rule under each (cols: [x, w, head])
  const table = (t, y, cols, rows, gap, P, o = {}) => {
    const out = cols.map(([x, w, h]) => cap(t, x, y, w, h, { c: P.acc, fs: 0.0088 }));
    out.push(rule(cols[0][0], y + 0.022, cols[cols.length - 1][0] + cols[cols.length - 1][1] - cols[0][0], P.ink, 0.0011));
    for (let r = 0; r < rows; r++) {
      const yy = +(y + 0.026 + (r + 1) * gap).toFixed(4);
      out.push(rule(cols[0][0], yy, cols[cols.length - 1][0] + cols[cols.length - 1][1] - cols[0][0], P.line, 0.0008));
      if (o.fill && o.fill[r]) o.fill[r].forEach((txt, k) => { if (txt) out.push(tx(t, cols[k][0], +(yy - gap + 0.008).toFixed(4), cols[k][1] - 0.01, txt, { fs: 0.0122, c: P.ink, lh: 1.2, ...(o.ff ? { ff: o.ff } : {}) })); });
    }
    return out;
  };
  // the head of a page: a kicker in capitals, a title in the serif, a rule
  const head = (t, P, kicker, title, o = {}) => [cap(t, 0.08, 0.055, 0.6, kicker, { c: P.acc }),
    ser(t, 0.08, 0.075, 0.84, title, { fs: o.fs || 0.05, c: P.ink, mh: 0.07 }), rule(0.08, o.ry || 0.145, 0.84, P.ink, 0.0012)];
  const foot = (t, P, txt) => cap(t, 0.08, 0.955, 0.84, txt, { c: P.soft, fs: 0.008, b: 0, al: 'center' });
  // a box with a label in capitals over it, to write in
  const field = (t, x, y, w, h, label, P, o = {}) => [cap(t, x, y, w, label, { c: P.acc, fs: 0.0085 }), box(x, y + 0.02, w, h, o.f || '', { lc: P.line, lw: 0.0009 })];
  const dots = (x, y, n, gap, d, P, filled = 0) => Array.from({ length: n }, (_, i) => ({ t: 'shape', k: 'circle', x: +(x + i * gap).toFixed(4), y, w: d, h: +(d / 1.414).toFixed(5), f: i < filled ? P.acc : '', lc: P.acc, lw: 0.0009, a: 1, rot: 0 }));
  const check = (x, y, s, P) => box(x, y, s, +(s / 1.414).toFixed(5), '', { lc: P.ink, lw: 0.0009 });

  // ======================= concerts =======================
  const setlist = () => { const t = T(), P = IV;
    const songs = [['Libertango', 'A minor', '120 bpm'], ['Après un rêve', 'C minor', '60 bpm'], ['The Swan', 'G major', '66 bpm'], ['Hungarian Dance No. 5', 'G minor', '132 bpm'], ['Song without Words', 'D major', '72 bpm'], ['Encore: Por una cabeza', 'A minor', '100 bpm']];
    const out = [bg(P.paper, 'grain'), cap(t, 0.08, 0.06, 0.5, 'Set list', { c: P.acc }), cap(t, 0.5, 0.06, 0.42, 'Saturday · The Old Church', { al: 'right', c: P.soft }),
      ser(t, 0.08, 0.085, 0.84, 'Tonight', { fs: 0.11, c: P.ink, mh: 0.1 }), rule(0.08, 0.2, 0.84, P.ink, 0.0016)];
    songs.forEach(([n, k, m], i) => { const y = 0.225 + i * 0.105;
      out.push(ser(t, 0.08, y, 0.12, String(i + 1).padStart(2, '0'), { fs: 0.05, c: P.acc, mh: 0.05 }), tx(t, 0.22, y + 0.008, 0.5, n, { ff: 'playfair', fs: 0.028, c: P.ink, lh: 1.1 }),
        cap(t, 0.22, y + 0.052, 0.3, k, { c: P.soft, fs: 0.0088, b: 0 }), cap(t, 0.52, y + 0.052, 0.2, m, { c: P.soft, fs: 0.0088, b: 0 }), tx(t, 0.74, y + 0.012, 0.18, '4 min', { fs: 0.013, al: 'right', c: P.soft }),
        rule(0.08, y + 0.09, 0.84, P.line, 0.0008)); });
    out.push(cap(t, 0.08, 0.875, 0.4, 'Between the pieces', { c: P.acc }), tx(t, 0.08, 0.895, 0.84, 'Tune after the second piece. Say a word about the Fauré. Bows together after the encore.', { ff: 'cormorant', i: 1, fs: 0.019, c: P.ink, lh: 1.35 }));
    return out; };
  const diaryCover = () => { const t = T(), P = IV;
    return [bg(P.dark, 'grain'), ph(0.08, 0.08, 0.84, 0.5, { f: '#4a4744', look: { bw: 1, c: 0.12 } }),
      cap(t, 0.08, 0.63, 0.84, 'Concert diary', { c: '#d9cbb6' }), ser(t, 0.08, 0.66, 0.84, 'Every concert,\nwritten down', { fs: 0.07, c: '#f4efe6', lh: 1.02, mh: 0.17 }),
      rule(0.08, 0.86, 0.2, '#d9cbb6', 0.0014), tx(t, 0.08, 0.875, 0.6, 'Your Name · 2027', { ff: 'cormorant', i: 1, fs: 0.022, c: '#d9cbb6' })]; };
  const diaryEntry = (n) => { const t = T(), P = IV;
    return [bg(P.paper), cap(t, 0.08, 0.055, 0.4, 'Concert diary', { c: P.acc }), cap(t, 0.52, 0.055, 0.4, 'Nº ' + n, { al: 'right', c: P.soft }),
      ser(t, 0.08, 0.075, 0.84, 'Date and place', { fs: 0.042, c: P.ink, mh: 0.06 }), rule(0.08, 0.135, 0.84, P.ink, 0.0012),
      ...field(t, 0.08, 0.155, 0.4, 0.045, 'Venue', P), ...field(t, 0.52, 0.155, 0.4, 0.045, 'With', P),
      cap(t, 0.08, 0.235, 0.4, 'Programme', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.285, 0.4, 5, 0.034, P.line),
      ph(0.52, 0.235, 0.4, 0.2, { f: '#c9c0b2', look: { c: 0.08 } }),
      cap(t, 0.08, 0.47, 0.84, 'How it went', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.52, 0.84, 7, 0.034, P.line),
      cap(t, 0.08, 0.77, 0.4, 'What I will keep', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.815, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.77, 0.4, 'Next time', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.815, 0.4, 3, 0.034, P.line),
      cap(t, 0.08, 0.93, 0.4, 'How I felt', { c: P.soft, fs: 0.0085, b: 0 }), ...dots(0.4, 0.938, 5, 0.04, 0.022, P)]; };

  // ======================= career =======================
  const resume = () => { const t = T(), P = SL;
    const sec = (x, y, w, title) => [cap(t, x, y, w, title, { c: P.acc }), rule(x, y + 0.022, w, P.ink, 0.001)];
    const item = (x, y, w, when, what, where) => [tx(t, x, y, 0.1, when, { fs: 0.0115, c: P.soft, b: 1, lh: 1.3 }), tx(t, x + 0.11, y, w - 0.11, what, { fs: 0.0128, c: P.ink, b: 1, lh: 1.3 }), tx(t, x + 0.11, y + 0.02, w - 0.11, where, { fs: 0.0118, c: P.soft, lh: 1.35 })];
    return [bg(P.paper), box(0, 0, 0.32, 1, P.ink), ph(0.06, 0.06, 0.2, 0.141, { mask: 'circle', f: '#5b6b78', look: { bw: 1, c: 0.1 } }),
      tx(t, 0.06, 0.23, 0.22, 'Name Surname', { ff: 'playfair', fs: 0.03, c: '#ffffff', lh: 1.1, fit: 1, mh: 0.08 }), cap(t, 0.06, 0.31, 0.22, 'Cellist · teacher', { c: P.acc2 }),
      cap(t, 0.06, 0.37, 0.22, 'Contact', { c: P.acc2, fs: 0.0085 }), tx(t, 0.06, 0.39, 0.22, 'name@email.com\n+00 000 000 000\nyourname.com\nCity, Country', { fs: 0.0115, c: '#e8eef2', lh: 1.6 }),
      cap(t, 0.06, 0.5, 0.22, 'Languages', { c: P.acc2, fs: 0.0085 }), tx(t, 0.06, 0.52, 0.22, 'English · Portuguese\nGerman · French', { fs: 0.0115, c: '#e8eef2', lh: 1.6 }),
      cap(t, 0.06, 0.6, 0.22, 'Skills', { c: P.acc2, fs: 0.0085 }), tx(t, 0.06, 0.62, 0.22, 'Chamber music\nOrchestra\nBaroque cello\nTeaching children\nSight-reading', { fs: 0.0115, c: '#e8eef2', lh: 1.6 }),
      cap(t, 0.06, 0.76, 0.22, 'Teachers', { c: P.acc2, fs: 0.0085 }), tx(t, 0.06, 0.78, 0.22, 'Teacher Name\nTeacher Name', { fs: 0.0115, c: '#e8eef2', lh: 1.6 }),
      cap(t, 0.38, 0.06, 0.55, 'Résumé', { c: P.acc }), tx(t, 0.38, 0.08, 0.55, 'A cellist who plays chamber music, orchestra and solo, and teaches.', { ff: 'cormorant', i: 1, fs: 0.022, c: P.ink, lh: 1.3, fit: 1, mh: 0.06 }),
      ...sec(0.38, 0.17, 0.55, 'Education'), ...item(0.38, 0.205, 0.55, '2024–2026', 'Master of Arts in Music Performance', 'University of Music · Main teacher: Teacher Name'), ...item(0.38, 0.26, 0.55, '2020–2024', 'Bachelor of Music', 'Conservatory · Main teacher: Teacher Name'),
      ...sec(0.38, 0.33, 0.55, 'Performances'), ...item(0.38, 0.365, 0.55, '2026', 'Recital: Bach, Brahms, Britten', 'Concert Hall'), ...item(0.38, 0.42, 0.55, '2025', 'Principal cello, symphony orchestra', 'Season of twelve concerts'), ...item(0.38, 0.475, 0.55, '2024', 'String quartet, festival', 'Summer festival'),
      ...sec(0.38, 0.545, 0.55, 'Competitions and prizes'), ...item(0.38, 0.58, 0.55, '2025', 'First prize', 'Chamber music competition'), ...item(0.38, 0.635, 0.55, '2023', 'Scholarship', 'Music foundation'),
      ...sec(0.38, 0.705, 0.55, 'Teaching'), ...item(0.38, 0.74, 0.55, 'Since 2022', 'Cello teacher', 'Music school · pupils from six to adults'),
      ...sec(0.38, 0.81, 0.55, 'Masterclasses'), tx(t, 0.38, 0.845, 0.55, 'Teacher Name · Teacher Name · Teacher Name', { fs: 0.0122, c: P.ink, lh: 1.4 })]; };
  const auditions = () => { const t = T(), P = SL;
    const cols = [[0.06, 0.2, 'Orchestra or school'], [0.27, 0.1, 'Deadline'], [0.38, 0.1, 'Audition'], [0.49, 0.25, 'Repertoire'], [0.75, 0.09, 'Sent'], [0.85, 0.09, 'Result']];
    const fill = [['Symphony orchestra', '01.03', '15.04', 'Haydn D, 1st mvt · excerpts', '✓', ''], ['Academy', '20.03', '02.05', 'Bach suite · Schumann concerto', '', ''], ['Chamber orchestra', '', '', '', '', '']];
    return [bg(P.paper), cap(t, 0.06, 0.05, 0.5, 'Auditions', { c: P.acc }), cap(t, 0.5, 0.05, 0.44, 'Season 2027', { al: 'right', c: P.soft }),
      ser(t, 0.06, 0.07, 0.88, 'Audition tracker', { fs: 0.052, c: P.ink, mh: 0.07 }), tx(t, 0.06, 0.135, 0.7, 'Every application in one place: what to send, what to play, and when.', { fs: 0.0128, c: P.soft }),
      ...table(t, 0.18, cols, 14, 0.042, P, { fill }),
      cap(t, 0.06, 0.83, 0.4, 'Excerpts to prepare', { c: P.acc }), ...lines(0.06, 0.875, 0.42, 3, 0.03, P.line),
      cap(t, 0.52, 0.83, 0.42, 'Things to send', { c: P.acc }), ...[0, 1, 2].flatMap((i) => [check(0.52, 0.858 + i * 0.03, 0.018, P), tx(t, 0.55, 0.855 + i * 0.03, 0.39, ['CV and photo', 'Video recording', 'Letter of reference'][i], { fs: 0.0122, c: P.ink })])]; };
  // a portfolio: cover, biography, repertoire, photos, what was said, contact (six pages)
  const PF = { paper: '#f3efe8', ink: '#1a1715', soft: '#6e665e', line: '#d8cfc3', acc: '#9a3b2a', acc2: '#e8d9c7' };
  const portfolio = () => { const P = PF, t = T();
    const pages = [];
    pages.push([bg(P.ink, 'grain'), ph(0, 0, 1, 0.72, { f: '#3a3633', look: { bw: 1, c: 0.15, b: -0.04 } }), { t: 'shape', k: 'rect', x: 0.5, y: 0.6, w: 1, h: 0.24, f: 'rgba(26,23,21,0)', g: 1, g2: 'rgba(26,23,21,1)', gv: 1, a: 1, rot: 0 },
      cap(t, 0.08, 0.06, 0.5, 'Portfolio · 2027', { c: '#e8d9c7' }), ser(t, 0.08, 0.72, 0.84, 'Your Name', { fs: 0.1, c: '#f6f1ea', mh: 0.11 }),
      cap(t, 0.08, 0.84, 0.84, 'Cello · chamber music · teaching', { c: '#e8d9c7', ls: 0.3 }), rule(0.08, 0.88, 0.84, '#e8d9c7', 0.0012), cap(t, 0.08, 0.9, 0.84, 'yourname.com', { c: '#b8ab9b', b: 0 })]);
    pages.push([bg(P.paper), cap(t, 0.08, 0.06, 0.4, 'Biography', { c: P.acc }), cap(t, 0.52, 0.06, 0.4, '01', { al: 'right', c: P.soft }),
      ph(0.08, 0.1, 0.38, 0.33, { f: '#b9ada0', look: { bw: 1, c: 0.12 } }),
      ser(t, 0.52, 0.1, 0.4, 'A voice of\nits own', { fs: 0.052, c: P.ink, lh: 1.02, mh: 0.13 }),
      tx(t, 0.52, 0.25, 0.4, 'Write here, in a few lines, who you are as a musician: where you studied and with whom, what you love to play and what makes your playing yours.', { ff: 'cormorant', fs: 0.019, c: P.ink, lh: 1.45, fit: 1, mh: 0.18 }),
      rule(0.08, 0.47, 0.84, P.line, 0.0008),
      tx(t, 0.08, 0.5, 0.4, 'Born in City, Your Name began to play at the age of seven. After studies at the conservatory and at the university with Teacher Name, she won first prize at a chamber music competition.', { ff: 'cormorant', fs: 0.0175, c: P.ink, lh: 1.5, al: 'justify', fit: 1, mh: 0.4 }),
      tx(t, 0.52, 0.5, 0.4, 'She plays as a soloist, in her string quartet and as principal cellist, and teaches at a music school. Her first album came out in 2026.', { ff: 'cormorant', fs: 0.0175, c: P.ink, lh: 1.5, al: 'justify', fit: 1, mh: 0.4 }),
      foot(t, P, 'Your Name · Portfolio')]);
    const rep = [['Bach', 'Suites for solo cello Nos. 1–3'], ['Haydn', 'Concerto in C major'], ['Schumann', 'Concerto in A minor'], ['Brahms', 'Sonata in E minor, Op. 38'], ['Fauré', 'Élégie · Après un rêve'], ['Britten', 'Suite No. 1, Op. 72'], ['Shostakovich', 'Sonata in D minor, Op. 40'], ['Kodály', 'Sonata for solo cello, Op. 8']];
    pages.push([bg(P.paper), cap(t, 0.08, 0.06, 0.4, 'Repertoire', { c: P.acc }), cap(t, 0.52, 0.06, 0.4, '02', { al: 'right', c: P.soft }),
      ser(t, 0.08, 0.09, 0.84, 'Ready to play', { fs: 0.06, c: P.ink, mh: 0.07 }), rule(0.08, 0.165, 0.84, P.ink, 0.0012),
      ...rep.flatMap(([c, w], i) => { const y = 0.19 + i * 0.07; return [cap(t, 0.08, y + 0.006, 0.25, c, { c: P.acc, fs: 0.0098 }), tx(t, 0.34, y, 0.58, w, { ff: 'playfair', fs: 0.022, c: P.ink, lh: 1.2 }), rule(0.08, y + 0.05, 0.84, P.line, 0.0008)]; }),
      cap(t, 0.08, 0.77, 0.4, 'Chamber music', { c: P.acc }), tx(t, 0.08, 0.79, 0.4, 'Quartets by Haydn, Beethoven, Schubert and Ravel; piano trios by Mendelssohn and Brahms.', { fs: 0.0128, c: P.ink, lh: 1.45, fit: 1, mh: 0.1 }),
      cap(t, 0.52, 0.77, 0.4, 'Orchestra', { c: P.acc }), tx(t, 0.52, 0.79, 0.4, 'Symphonies from Mozart to Mahler; opera and ballet; excerpts on request.', { fs: 0.0128, c: P.ink, lh: 1.45, fit: 1, mh: 0.1 }),
      foot(t, P, 'Your Name · Portfolio')]);
    pages.push([bg(P.paper), cap(t, 0.08, 0.06, 0.4, 'Photos', { c: P.acc }), cap(t, 0.52, 0.06, 0.4, '03', { al: 'right', c: P.soft }),
      ph(0.08, 0.1, 0.84, 0.42, { f: '#b5aa9c', look: { bw: 1, c: 0.12 } }), ph(0.08, 0.54, 0.41, 0.3, { f: '#a99d8f', look: { bw: 1, c: 0.12 } }), ph(0.51, 0.54, 0.41, 0.3, { f: '#c2b7aa', look: { bw: 1, c: 0.12 } }),
      tx(t, 0.08, 0.86, 0.84, 'Photos: Photographer Name. For print, in high resolution, on request.', { ff: 'cormorant', i: 1, fs: 0.017, c: P.soft }),
      foot(t, P, 'Your Name · Portfolio')]);
    const q = [['“A sound of rare warmth and a quiet, singing line.”', 'Newspaper Name'], ['“She plays Bach as if she were thinking aloud.”', 'Music Magazine'], ['“A chamber musician who listens.”', 'Festival Director']];
    pages.push([bg(P.ink), cap(t, 0.08, 0.06, 0.4, 'Press', { c: '#e8d9c7' }), cap(t, 0.52, 0.06, 0.4, '04', { al: 'right', c: '#b8ab9b' }),
      ...q.flatMap(([s, w], i) => { const y = 0.16 + i * 0.25; return [ser(t, 0.12, y, 0.76, s, { i: 1, fs: 0.042, c: '#f6f1ea', al: 'center', lh: 1.15, mh: 0.14 }), cap(t, 0.12, y + 0.16, 0.76, '— ' + w, { c: '#e8d9c7', al: 'center' })]; }),
      cap(t, 0.08, 0.955, 0.84, 'Your Name · Portfolio', { c: '#8f8579', fs: 0.008, b: 0, al: 'center' })]);
    pages.push([bg(P.paper), cap(t, 0.08, 0.06, 0.4, 'Contact', { c: P.acc }), cap(t, 0.52, 0.06, 0.4, '05', { al: 'right', c: P.soft }),
      ph(0.3, 0.13, 0.4, 0.283, { mask: 'circle', f: '#b9ada0', look: { bw: 1, c: 0.12 } }),
      ser(t, 0.08, 0.44, 0.84, 'Let’s make music', { fs: 0.056, c: P.ink, al: 'center', mh: 0.07 }),
      rule(0.44, 0.52, 0.12, P.acc, 0.0015),
      tx(t, 0.08, 0.55, 0.84, 'name@email.com\n+00 000 000 000\nyourname.com', { ff: 'playfair', fs: 0.024, c: P.ink, al: 'center', lh: 1.6 }),
      cap(t, 0.08, 0.7, 0.84, 'Management', { c: P.acc, al: 'center' }), tx(t, 0.08, 0.72, 0.84, 'Agency Name · agent@email.com', { fs: 0.014, c: P.ink, al: 'center' }),
      cap(t, 0.08, 0.8, 0.84, 'Instagram · YouTube · Spotify', { c: P.soft, al: 'center', b: 0 }), foot(t, P, 'Your Name · Portfolio')]);
    return pages; };
  // the same, as slides (16:9), to show on a screen or send as a PDF
  const DS = [1778, 1000], TS = () => tbD(...DS), A = 1000 / 1778;
  const pfSlides = () => { const P = { paper: '#f1f3f1', ink: '#16201d', soft: '#5f6b66', line: '#cdd5d1', acc: '#2f6b5c', acc2: '#d6e5df' }, t = TS();
    const phs = (x, y, w, h, o = {}) => ph(x, y, w, h, { f: '#9fb0aa', look: { bw: 1, c: 0.12 }, ...o });
    const c = (x, y, w, s, o = {}) => cap(t, x, y, w, s, { fs: 0.0062, ...o });
    const pages = [];
    pages.push([bg(P.ink, 'grain'), phs(0.5, 0, 0.5, 1, { f: '#3d4a46' }), c(0.06, 0.1, 0.4, 'Portfolio · 2027', { c: P.acc2 }), ser(t, 0.06, 0.3, 0.4, 'Your Name', { fs: 0.06, c: '#f2f5f3', mh: 0.3 }), c(0.06, 0.62, 0.4, 'Cello · chamber music · teaching', { c: P.acc2 }), rule(0.06, 0.7, 0.4, P.acc2, 0.0008)]);
    pages.push([bg(P.paper), c(0.06, 0.09, 0.4, 'Biography', { c: P.acc }), phs(0.06, 0.18, 0.36, 0.7), ser(t, 0.48, 0.18, 0.46, 'A voice of its own', { fs: 0.034, c: P.ink, mh: 0.2 }),
      tx(t, 0.48, 0.36, 0.46, 'Write here, in a few lines, who you are as a musician: where you studied and with whom, what you love to play and what makes your playing yours.', { ff: 'cormorant', fs: 0.0125, c: P.ink, lh: 1.5, fit: 1, mh: 0.4 })]);
    pages.push([bg(P.paper), c(0.06, 0.09, 0.4, 'Repertoire', { c: P.acc }), ser(t, 0.06, 0.15, 0.88, 'Ready to play', { fs: 0.034, c: P.ink, mh: 0.12 }), rule(0.06, 0.3, 0.88, P.ink, 0.0008),
      ...[['Bach', 'Suites for solo cello Nos. 1–3'], ['Haydn', 'Concerto in C major'], ['Brahms', 'Sonata in E minor, Op. 38'], ['Britten', 'Suite No. 1, Op. 72']].flatMap(([cc, w], i) => { const x = i % 2 ? 0.52 : 0.06, y = 0.36 + Math.floor(i / 2) * 0.24; return [c(x, y, 0.4, cc, { c: P.acc }), tx(t, x, y + 0.05, 0.42, w, { ff: 'playfair', fs: 0.0165, c: P.ink, lh: 1.2 })]; })]);
    pages.push([bg(P.paper), c(0.06, 0.09, 0.4, 'Photos', { c: P.acc }), phs(0.06, 0.18, 0.43, 0.72), phs(0.51, 0.18, 0.43, 0.35), phs(0.51, 0.55, 0.43, 0.35)]);
    pages.push([bg(P.ink), c(0.06, 0.09, 0.4, 'Press', { c: P.acc2 }), ser(t, 0.1, 0.3, 0.8, '“A sound of rare warmth and a quiet, singing line.”', { i: 1, fs: 0.032, c: '#f2f5f3', al: 'center', mh: 0.3 }), c(0.1, 0.7, 0.8, '— Newspaper Name', { c: P.acc2, al: 'center' })]);
    pages.push([bg(P.paper), c(0.06, 0.09, 0.4, 'Contact', { c: P.acc }), ser(t, 0.06, 0.3, 0.5, 'Let’s make music', { fs: 0.04, c: P.ink, mh: 0.2 }), tx(t, 0.06, 0.55, 0.5, 'name@email.com\n+00 000 000 000\nyourname.com', { ff: 'playfair', fs: 0.016, c: P.ink, lh: 1.6 }), phs(0.62, 0.18, 0.32, 0.32 / A, { mask: 'circle', w: 0.32, h: 0.32 / A })]);
    return pages; };

  // ======================= practice =======================
  const plan = () => { const t = T(), P = OL;
    const blocks = [['Warm-up', '10', 'Long bows, open strings, slow scales'], ['Technique', '15', 'Shifting in thirds, bow distribution'], ['Étude', '15', 'Bars 1–16, slowly, then in rhythms'], ['Piece', '20', 'The hard passage first, then the whole movement'], ['Play it through', '5', 'Record it. Listen back once']];
    const out = [bg(P.paper), ...head(t, P, 'Practice plan · one session', 'Today’s practice'),
      ...field(t, 0.08, 0.165, 0.26, 0.04, 'Date', P), ...field(t, 0.37, 0.165, 0.26, 0.04, 'Time', P), ...field(t, 0.66, 0.165, 0.26, 0.04, 'Focus', P),
      cap(t, 0.08, 0.255, 0.2, 'Block', { c: P.acc, fs: 0.0085 }), cap(t, 0.3, 0.255, 0.12, 'Minutes', { c: P.acc, fs: 0.0085 }), cap(t, 0.44, 0.255, 0.4, 'What exactly', { c: P.acc, fs: 0.0085 }), cap(t, 0.84, 0.255, 0.08, 'Done', { c: P.acc, fs: 0.0085, al: 'right' })];
    blocks.forEach(([b, m, w], i) => { const y = 0.285 + i * 0.09;
      out.push(box(0.08, y, 0.84, 0.075, i % 2 ? '' : P.acc2), ser(t, 0.1, y + 0.016, 0.2, b, { fs: 0.022, c: P.ink, mh: 0.04 }), ser(t, 0.3, y + 0.012, 0.12, m, { fs: 0.034, c: P.acc, mh: 0.05 }),
        tx(t, 0.44, y + 0.02, 0.38, w, { fs: 0.0125, c: P.ink, lh: 1.35 }), check(0.885, y + 0.025, 0.024, P)); });
    out.push(cap(t, 0.08, 0.75, 0.4, 'Tempo today', { c: P.acc, fs: 0.0085 }), rule(0.08, 0.805, 0.1, P.ink, 0.0009), tx(t, 0.185, 0.785, 0.06, 'bpm', { fs: 0.013, c: P.soft }), tx(t, 0.245, 0.783, 0.04, '→', { fs: 0.018, c: P.acc, al: 'center' }), rule(0.29, 0.805, 0.1, P.ink, 0.0009), tx(t, 0.395, 0.785, 0.06, 'bpm', { fs: 0.013, c: P.soft }),
      cap(t, 0.52, 0.75, 0.4, 'One thing that got better', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.8, 0.4, 2, 0.034, P.line),
      cap(t, 0.08, 0.86, 0.84, 'For tomorrow', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.905, 0.84, 1, 0.034, P.line));
    return out; };
  const technique = () => { const t = T(), P = OL;
    const skills = ['Scales and arpeggios', 'Shifting', 'Vibrato', 'Bow distribution', 'Spiccato', 'Double stops', 'Intonation', 'Thumb position'];
    const out = [bg(P.paper), ...head(t, P, 'Technique tracker', 'Skills, week by week'), tx(t, 0.08, 0.155, 0.84, 'Fill a dot for each week a skill was practised, and write the tempo it is clean at.', { fs: 0.0125, c: P.soft }),
      cap(t, 0.08, 0.2, 0.3, 'Skill', { c: P.acc, fs: 0.0085 })];
    for (let w = 0; w < 8; w++) out.push(cap(t, 0.4 + w * 0.055, 0.2, 0.05, 'W' + (w + 1), { c: P.acc, fs: 0.0085, al: 'center' }));
    out.push(cap(t, 0.84, 0.2, 0.08, 'Tempo', { c: P.acc, fs: 0.0085, al: 'right' }), rule(0.08, 0.222, 0.84, P.ink, 0.0011));
    skills.forEach((s, i) => { const y = 0.24 + i * 0.075;
      out.push(tx(t, 0.08, y + 0.01, 0.3, s, { ff: 'playfair', fs: 0.018, c: P.ink, lh: 1.2 }), ...dots(0.4 + 0.0275, y + 0.03, 8, 0.055, 0.026, P, i === 0 ? 3 : i === 1 ? 2 : 0), rule(0.86, y + 0.045, 0.06, P.line, 0.0008), rule(0.08, y + 0.065, 0.84, P.line, 0.0008)); });
    out.push(cap(t, 0.08, 0.86, 0.84, 'Notes from the lessons', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.9, 0.84, 2, 0.034, P.line));
    return out; };
  const goal = () => { const t = T(), P = OL;
    return [bg(P.paper), cap(t, 0.08, 0.055, 0.6, 'Goal sheet', { c: P.acc }), ser(t, 0.08, 0.08, 0.84, 'One goal', { fs: 0.09, c: P.ink, mh: 0.09 }),
      box(0.08, 0.19, 0.84, 0.1, P.acc2), cap(t, 0.11, 0.205, 0.78, 'My goal', { c: P.acc, fs: 0.0085 }), tx(t, 0.11, 0.225, 0.78, 'Play the first movement from memory, at 92 bpm, at the spring concert.', { ff: 'playfair', i: 1, fs: 0.022, c: P.ink, lh: 1.25, fit: 1, mh: 0.06 }),
      ...field(t, 0.08, 0.32, 0.4, 0.04, 'By when', P), ...field(t, 0.52, 0.32, 0.4, 0.04, 'Why it matters to me', P),
      cap(t, 0.08, 0.41, 0.84, 'The steps', { c: P.acc, fs: 0.0085 }),
      ...[0, 1, 2, 3, 4].flatMap((i) => { const y = 0.44 + i * 0.065; return [ser(t, 0.08, y, 0.06, String(i + 1), { fs: 0.03, c: P.acc, mh: 0.04 }), rule(0.15, y + 0.04, 0.6, P.line, 0.0008), cap(t, 0.77, y + 0.016, 0.1, 'Date', { c: P.soft, fs: 0.0075, b: 0 }), check(0.885, y + 0.012, 0.024, P)]; }),
      cap(t, 0.08, 0.78, 0.4, 'How I will know', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.825, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.78, 0.4, 'What might get in the way', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.825, 0.4, 3, 0.034, P.line)]; };
  const month = () => { const t = T(), P = OL;
    const out = [bg(P.paper), ...head(t, P, 'Practice log · minutes each day', 'Month', { fs: 0.06 })];
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], cw = 0.84 / 7;
    days.forEach((d, i) => out.push(cap(t, 0.08 + i * cw, 0.165, cw, d, { c: P.acc, fs: 0.0085, al: 'center' })));
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const x = 0.08 + c * cw, y = 0.19 + r * 0.095, n = r * 7 + c - 1;
      out.push(box(x + 0.004, y, cw - 0.008, 0.085, c > 4 ? P.acc2 : '', { lc: P.line, lw: 0.0008 }));
      if (n >= 0 && n < 31) out.push(tx(t, x + 0.01, y + 0.006, 0.05, String(n + 1), { fs: 0.011, c: P.soft, b: 1 })); }
    out.push(cap(t, 0.08, 0.68, 0.4, 'Total this month', { c: P.acc, fs: 0.0085 }), rule(0.08, 0.745, 0.16, P.ink, 0.0011), ser(t, 0.25, 0.705, 0.1, 'h', { fs: 0.036, c: P.ink, mh: 0.05 }),
      cap(t, 0.52, 0.68, 0.4, 'Pieces', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.725, 0.4, 3, 0.034, P.line),
      cap(t, 0.08, 0.84, 0.84, 'Looking back', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.885, 0.84, 2, 0.034, P.line));
    return out; };
  const week = () => { const t = T(), P = OL;
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const out = [bg(P.paper), ...head(t, P, 'Practice plan · the week', 'This week', { fs: 0.06 }), ...field(t, 0.08, 0.165, 0.84, 0.05, 'The aim of the week', P)];
    days.forEach((d, i) => { const y = 0.27 + i * 0.095;
      out.push(ser(t, 0.08, y, 0.2, d, { fs: 0.02, c: P.ink, mh: 0.03 }), cap(t, 0.08, y + 0.035, 0.2, 'Minutes', { c: P.soft, fs: 0.0075, b: 0 }), ...lines(0.3, y + 0.03, 0.62, 2, 0.032, P.line), rule(0.08, y + 0.085, 0.84, P.ink, 0.0005)); });
    return out; };

  // ======================= teaching =======================
  const lessonNotes = () => { const t = T(), P = SL;
    return [bg(P.paper), ...head(t, P, 'Lesson notes', 'Lesson', { fs: 0.06 }),
      ...field(t, 0.08, 0.165, 0.4, 0.04, 'Student', P), ...field(t, 0.52, 0.165, 0.2, 0.04, 'Date', P), ...field(t, 0.75, 0.165, 0.17, 0.04, 'Lesson nº', P),
      cap(t, 0.08, 0.255, 0.4, 'We worked on', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.3, 0.4, 6, 0.034, P.line),
      cap(t, 0.52, 0.255, 0.4, 'Going well', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.3, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.42, 0.4, 'To work on', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.465, 0.4, 3, 0.034, P.line),
      box(0.08, 0.53, 0.84, 0.22, P.acc2), cap(t, 0.11, 0.548, 0.6, 'Practice for next week', { c: P.acc }),
      ...[0, 1, 2, 3].flatMap((i) => [check(0.11, 0.59 + i * 0.038, 0.02, P), rule(0.15, 0.605 + i * 0.038, 0.74, P.line, 0.0008)]),
      cap(t, 0.08, 0.78, 0.4, 'Pieces and pages', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.825, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.78, 0.4, 'For the parents', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.825, 0.4, 3, 0.034, P.line),
      foot(t, P, 'Next lesson ______________________')]; };
  const progress = () => { const t = T(), P = SL;
    const skills = ['Posture and bow hold', 'Tone', 'Intonation', 'Rhythm and pulse', 'Reading', 'Scales', 'Pieces', 'Playing with others', 'Practice at home'];
    const out = [bg(P.paper), ...head(t, P, 'Student progress', 'The year at a glance'),
      ...field(t, 0.08, 0.165, 0.5, 0.04, 'Student', P), ...field(t, 0.62, 0.165, 0.3, 0.04, 'Year', P),
      cap(t, 0.08, 0.255, 0.3, 'Skill', { c: P.acc, fs: 0.0085 })];
    ['Autumn', 'Winter', 'Spring', 'Summer'].forEach((s, i) => out.push(cap(t, 0.46 + i * 0.12, 0.255, 0.12, s, { c: P.acc, fs: 0.0085, al: 'center' })));
    out.push(rule(0.08, 0.277, 0.84, P.ink, 0.0011));
    skills.forEach((s, i) => { const y = 0.29 + i * 0.058;
      out.push(tx(t, 0.08, y + 0.008, 0.36, s, { ff: 'playfair', fs: 0.0165, c: P.ink, lh: 1.2 }));
      for (let k = 0; k < 4; k++) out.push(...dots(0.48 + k * 0.12, y + 0.025, 3, 0.03, 0.018, P, i < 3 && k === 0 ? 2 : 0));
      out.push(rule(0.08, y + 0.05, 0.84, P.line, 0.0008)); });
    out.push(cap(t, 0.08, 0.83, 0.84, 'One dot: started · two: on the way · three: secure', { c: P.soft, b: 0, fs: 0.0085 }),
      cap(t, 0.08, 0.87, 0.84, 'A word for the student', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.915, 0.84, 1, 0.034, P.line));
    return out; };
  const studentProfile = () => { const t = T(), P = SL;
    return [bg(P.paper), cap(t, 0.08, 0.06, 0.5, 'Student file', { c: P.acc }), ph(0.08, 0.1, 0.26, 0.184, { mask: 'circle', f: '#a9b8c2', look: { c: 0.06 } }),
      ser(t, 0.39, 0.12, 0.53, 'Student Name', { fs: 0.056, c: P.ink, mh: 0.07 }), cap(t, 0.39, 0.2, 0.53, 'Cello · since 2025', { c: P.soft }),
      rule(0.08, 0.31, 0.84, P.ink, 0.0012),
      ...field(t, 0.08, 0.33, 0.4, 0.04, 'Age', P), ...field(t, 0.52, 0.33, 0.4, 0.04, 'Instrument size', P),
      ...field(t, 0.08, 0.41, 0.4, 0.04, 'Parent or guardian', P), ...field(t, 0.52, 0.41, 0.4, 0.04, 'Phone', P),
      ...field(t, 0.08, 0.49, 0.84, 0.04, 'Lesson day and time', P),
      cap(t, 0.08, 0.58, 0.4, 'Likes to play', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.625, 0.4, 3, 0.034, P.line),
      cap(t, 0.52, 0.58, 0.4, 'Goals for the year', { c: P.acc, fs: 0.0085 }), ...lines(0.52, 0.625, 0.4, 3, 0.034, P.line),
      cap(t, 0.08, 0.75, 0.84, 'Exams, concerts and festivals', { c: P.acc, fs: 0.0085 }), ...lines(0.08, 0.795, 0.84, 4, 0.034, P.line)]; };

  const G = (grp, L) => ({ ...L, grp });
  return [
    G('Set lists', { k: 'ed3-setlist', cat: 'concert', label: 'Set list, numbered', make: setlist }),
    G('Concert diary', { k: 'ed3-diary', cat: 'concert', label: 'Concert diary, five pages', n: 4, make: diaryCover, more: () => [1, 2, 3, 4].map(diaryEntry) }),
    G('Concert diary', { k: 'ed3-diaryentry', cat: 'concert', label: 'Concert diary page', make: () => diaryEntry(1) }),
    G('CV and résumé', { k: 'ed3-resume', cat: 'career', label: 'Résumé, dark side column', make: resume }),
    G('Auditions', { k: 'ed3-auditions', cat: 'career', label: 'Audition tracker', make: auditions }),
    G('Portfolios', { k: 'ed3-portfolio', cat: 'career', label: 'Musician portfolio, six pages', n: 5, make: () => portfolio()[0], more: () => portfolio().slice(1) }),
    G('Portfolios', { k: 'ed3-pfslides', cat: 'career', shape: 'slide', label: 'Portfolio as slides, six pages', n: 5, make: () => pfSlides()[0], more: () => pfSlides().slice(1) }),
    G('Practice plans', { k: 'ed3-plan', cat: 'practice', label: 'Practice plan for one session', make: plan }),
    G('Practice plans', { k: 'ed3-week', cat: 'practice', label: 'Practice plan for the week', make: week }),
    G('Technique', { k: 'ed3-technique', cat: 'practice', label: 'Technique tracker, eight weeks', make: technique }),
    G('Goals', { k: 'ed3-goal', cat: 'practice', label: 'Goal sheet, step by step', make: goal }),
    G('Logs', { k: 'ed3-month', cat: 'practice', label: 'Practice log, a month', make: month }),
    G('Planners', { k: 'ed3-planner', cat: 'practice', label: 'Practice planner, five pages', n: 4, make: goal, more: () => [week(), plan(), technique(), month()] }),
    G('Lesson notes', { k: 'ed3-lesson', cat: 'teach', label: 'Lesson notes for the teacher', make: lessonNotes }),
    G('Student progress', { k: 'ed3-progress', cat: 'teach', label: 'Student progress, the year', make: progress }),
    G('Student progress', { k: 'ed3-student', cat: 'teach', label: 'Student file, three pages', n: 2, make: studentProfile, more: () => [lessonNotes(), progress()] }),
  ];
}

// The pages of concerts, career, practice and teaching in groups by what they are for (the newest carry
// their group; the older ones are placed by their key)
const GROUPS = {
  concert: [['Posters', null], ['Programmes', /prog|notes|performers|running/], ['Set lists', /setlist|gig/], ['Concert diary', /diary/], ['Tickets and cards', /ticket|thanks|invite|seating/], ['Rehearsals', /rehears|quartet$|e-quartet/]],
  career: [['CV and résumé', /cv|initial|resume|letter/], ['Biography', /bio|epk|meet/], ['Repertoire', /repertoire/], ['Auditions', /audition/], ['Portfolios', /portfolio|pfslides|presskit|press|pitch|album/], ['Cards and certificates', /cards|cert/]],
  practice: [['Practice plans', /session|plan|week|ed2-week/], ['Logs', /log|journal|month/], ['Goals', /goal|year|vision|wish|countdown|audition/], ['Technique', /scales|ladder|technique/], ['Pieces', /piece|repertoire|analysis/], ['Lessons', /lesson|masterclass|elegant/], ['Planners', /planner|notebookcover/]],
  books: [['Books with a cover', /^bk2-/], ['Whole books', /^bk-/], ['Book pages', /ed2-|bk3-/]],
  papers: [['Essays and papers', /pp-(apa|mla|chicago|harvard)|pp3-/], ['Theses', /pp-thesis|pp-cover|^thx-/]],
  games: [['Games', /^g-(bingo|path|dice|memory|character)|gm3-/], ['Flash cards', /g-flash|g-rhythm|^r-/], ['Cards to print', /ed2-|cd3-/]],
  social: [['Stories', null], ['Posts', null], ['Square posts', null], ['Boards and covers', null]],
  teach: [['Lesson notes', /lessonplan|assign|ed3-lesson|steps/], ['Student progress', /report|progress|stars|star$|^student$|ed3-student|jar|feelings/], ['For parents', /parents|newsletter|welcome|term/], ['Studio', /brochure|lessons|showcase|meet|cert|camp|parts|students/]],
};
export const GROUP_ORDER = Object.fromEntries(Object.entries(GROUPS).map(([c, g]) => [c, g.map(([n]) => n)]));
export function groupOf(L) {
  const G0 = GROUPS[L.cat]; if (!G0) return L.grp || '';
  if (L.grp) return L.grp;
  // (pages for sharing go by their shape)
  if (L.cat === 'social') return L.shape === 'story' ? 'Stories' : L.shape === 'post' ? 'Posts' : L.shape === 'sq' ? 'Square posts' : 'Boards and covers';
  for (const [n, re] of G0) if (re && re.test(L.k)) return n;
  return G0[0][0];
}
