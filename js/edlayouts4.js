// A studio set of pages, in the editorial manner of the others, for the things a musician does every
// week: a month of practice in rings to fill, the circle of fifths, notes from a lesson, a countdown to an
// exam, an audition on one page, the day of a concert, a stage plan, a composer of the month, programme
// notes as a double page; posters in the manner of a fine website (a word split between a frosted panel
// and a photo, strips of photos with a spaced title, a giant serif over a misty landscape, a word up the
// side of a portrait), a dark biography with numerals full of photos, an instrument's own card, a dark
// portfolio cover; and sets of pages: an orchestra camp, a masterclass, a competition dossier.
// Made from the same parts as every layout (text boxes, shapes, photo places), so everything can be
// tapped and changed, and the colours and type of the gallery move them all.
import { kit } from './edlayouts.js';

// the families of colours
const FO = { deep: '#24372c', moss: '#5f7a5a', paper: '#f1efe7', ink: '#1c241f', soft: '#6e776f', line: '#d6d6cc' };
const NI = { blk: '#141414', gold: '#d4a73a', paper: '#ece7dc', grey: '#8a8578', line: '#3a3833' };
const BL = { paper: '#eef1f5', navy: '#1d2b4f', ink: '#1b2233', soft: '#5d6679', line: '#c6ccd8' };
const RO = { paper: '#f4ece4', red: '#c2412d', ink: '#2a1d18', soft: '#8a766c', line: '#e0d3c7' };
const OXB = { ox: '#5c1f1f', ox2: '#7a2d2b', cream: '#f3e9dc', cream2: '#cdb9a6' };
const CA = { navy: '#1b2c4a', navy2: '#24395e', mus: '#e2ae3c', mus2: '#b98a2a', paper: '#f5f1e6', ink: '#16213a' };
const SL = { s1: '#1e2631', s2: '#2d3847', s3: '#3d4a5c', lt: '#dfe4ea', mid: '#8d99a8' };
const MS = { paper: '#ebeeec', ink: '#2b302d', soft: '#6d746f', moss: '#4f5d48' };

export function studioPages(H) {
  const { tbP, tbD, box, rule, vrule } = H;
  const { ph, tx, cap, dis, ser, vt, shade } = kit(H);
  const T = () => tbP(false), TL = () => tbP(true);
  const DIM = { story: [1000, 1778], post: [1000, 1250] };
  const TS = (shape) => tbD(...DIM[shape]);
  const circ = (cx, cy, d, A = 1.414, o = {}) => ({ t: 'shape', k: 'circle', x: cx, y: cy, w: d, h: +(d / A).toFixed(5), f: '', a: 1, rot: 0, ...o });
  const ring = (cx, cy, d, c, lw = 0.0014, A = 1.414) => circ(cx, cy, d, A, { lc: c, lw });
  const dot = (cx, cy, d, c, A = 1.414) => circ(cx, cy, d, A, { f: c });
  const rrect = (x, y, w, h, f, o = {}) => ({ t: 'shape', k: 'round', x: x + w / 2, y: y + h / 2, w, h, f, a: 1, rot: 0, ...o });
  const lines = (x, y, w, n, gap, c) => Array.from({ length: n }, (_, i) => rule(x, +(y + i * gap).toFixed(4), w, c, 0.0008));
  const grain = (c) => ({ t: 'bg', c, pat: 'grain', a: 1 });
  const plain = (c) => ({ t: 'bg', c, pat: '', a: 1 });
  // a word with the photo inside its letters
  const inWord = (x, y, w, h, word, o = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'word', word, wf: 'playfair', subj: 0, f: '#9a958c', ...o });
  // a centred word at (cx, y)
  const mid = (t, cx, y, w, s, o = {}) => tx(t, +(cx - w / 2).toFixed(4), y, w, s, { al: 'center', ...o });

  // ======================= practice and teaching =======================
  const monthRings = () => {
    const t = T(), out = [grain(FO.paper),
      ser(t, 0.08, 0.05, 0.6, 'March', { fs: 0.075, c: FO.deep, mh: 0.08 }),
      cap(t, 0.08, 0.115, 0.6, 'Minutes of practice', { c: FO.moss }),
      cap(t, 0.5, 0.06, 0.42, 'A quarter of a ring\nfor each 15 minutes', { al: 'right', c: FO.soft, b: 0, lh: 1.6 })];
    const d = 0.095, gx = 0.118, x0 = 0.08 + d / 2 + 0.006, y0 = 0.2;
    for (let i = 0; i < 31; i++) {
      const cx = +(x0 + (i % 7) * gx).toFixed(4), cy = +(y0 + Math.floor(i / 7) * 0.1).toFixed(4), r = d / 2 / 1.414;
      out.push(ring(cx, cy, d, FO.deep, 0.0016),
        rule(+(cx - d / 2).toFixed(4), cy, d, FO.line, 0.0006),
        { ...rule(+(cx - r).toFixed(4), cy, +(2 * r).toFixed(4), FO.line, 0.0006), rot: Math.PI / 2, w: +(2 * r * 1.414).toFixed(4) },
        mid(t, cx, +(cy + 0.038).toFixed(4), 0.06, String(i + 1), { fs: 0.0085, c: FO.soft }));
    }
    out.push(rule(0.08, 0.74, 0.84, FO.deep, 0.0012),
      dis(t, 0.08, 0.76, 0.4, '21h', { fs: 0.1, c: FO.deep, mh: 0.1 }),
      cap(t, 0.08, 0.87, 0.4, 'This month', { c: FO.moss }),
      tx(t, 0.5, 0.77, 0.42, 'Scales · Bach · Fauré', { ff: 'playfair', i: 1, fs: 0.022, al: 'right', c: FO.deep }),
      tx(t, 0.5, 0.82, 0.42, 'What I want to play by the end of the month, and one thing I am proud of.', { ff: 'cormorant', fs: 0.017, lh: 1.45, al: 'right', c: FO.soft, fit: 1, mh: 0.07 }),
      cap(t, 0.08, 0.94, 0.84, 'Your Name · practice log', { al: 'center', c: FO.soft, b: 0, fs: 0.0085 }));
    return out;
  };

  const fifths = () => {
    const t = T(), out = [grain(NI.blk),
      ser(t, 0.08, 0.05, 0.6, 'Scales', { fs: 0.07, c: NI.paper, mh: 0.08 }),
      cap(t, 0.08, 0.11, 0.84, 'The circle of fifths · this term', { c: NI.grey })];
    const keys = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
    const minors = ['a', 'e', 'b', 'f#', 'c#', 'g#', 'eb', 'bb', 'f', 'c', 'g', 'd'];
    const cx = 0.5, cy = 0.46, R = 0.34, A = 1.414;
    out.push(ring(cx, cy, 2 * R, NI.line, 0.0012), ring(cx, cy, 0.36, NI.line, 0.001));
    keys.forEach((k, i) => {
      const a = (i * Math.PI) / 6, sx = Math.sin(a), sy = -Math.cos(a);
      const px = +(cx + R * sx).toFixed(4), py = +(cy + (R * sy) / A).toFixed(4);
      out.push(ring(px, py, 0.034, NI.gold, 0.0018));
      const lx = +(cx + (R - 0.075) * sx).toFixed(4), ly = +(cy + ((R - 0.075) * sy) / A).toFixed(4);
      out.push(mid(t, lx, +(ly - 0.016).toFixed(4), 0.1, k, { ff: 'playfair', fs: 0.026, c: NI.paper }));
      const mx = +(cx + (R - 0.15) * sx).toFixed(4), my = +(cy + ((R - 0.15) * sy) / A).toFixed(4);
      out.push(mid(t, mx, +(my - 0.01).toFixed(4), 0.08, minors[i], { ff: 'playfair', i: 1, fs: 0.016, c: NI.grey }));
    });
    out.push(dis(t, 0.35, 0.415, 0.3, '8/12', { fs: 0.06, al: 'center', c: NI.gold, mh: 0.06 }),
      cap(t, 0.35, 0.49, 0.3, 'Keys learnt', { al: 'center', c: NI.grey, fs: 0.0085 }),
      tx(t, 0.08, 0.8, 0.84, 'Fill in each key’s ring when its scale and arpeggio are secure: two octaves, slowly, in tune, with a good sound.', { ff: 'cormorant', fs: 0.019, lh: 1.5, al: 'center', c: NI.paper, fit: 1, mh: 0.08 }),
      cap(t, 0.08, 0.93, 0.4, '● Learnt', { c: NI.gold }), cap(t, 0.5, 0.93, 0.42, '○ Next', { al: 'right', c: NI.grey }));
    return out;
  };

  const lessonNotes = () => {
    const t = T(), out = [plain(BL.paper),
      cap(t, 0.08, 0.05, 0.4, 'Lesson 14', { c: BL.soft }), cap(t, 0.5, 0.05, 0.42, 'Date ______', { al: 'right', c: BL.soft, b: 0 }),
      ser(t, 0.08, 0.08, 0.84, 'Lesson notes', { fs: 0.07, c: BL.navy, mh: 0.08 }),
      tx(t, 0.08, 0.16, 0.84, 'Fauré — Élégie, Op. 24', { ff: 'playfair', i: 1, fs: 0.022, c: BL.soft }),
      ...lines(0.08, 0.215, 0.84, 5, 0.011, BL.navy),
      ...lines(0.08, 0.3, 0.84, 5, 0.011, BL.navy),
      cap(t, 0.08, 0.39, 0.84, 'For next week', { c: BL.navy })];
    ['Slow bow, bars 1–8', 'Shifts without a glissando', 'Vibrato only on the long notes'].forEach((s, i) => {
      const y = 0.43 + i * 0.09;
      out.push(dis(t, 0.08, y, 0.06, String(i + 1), { fs: 0.04, c: BL.navy, mh: 0.04 }),
        tx(t, 0.16, y + 0.008, 0.76, s, { fs: 0.017, c: BL.ink }), ...lines(0.16, y + 0.05, 0.76, 1, 0, BL.line), rule(0.08, y + 0.075, 0.84, BL.line, 0.0008));
    });
    out.push(rrect(0.08, 0.72, 0.4, 0.05, BL.navy), tx(t, 0.1, 0.735, 0.36, '♩ = 60 → 72', { fs: 0.016, c: '#ffffff' }),
      rrect(0.52, 0.72, 0.4, 0.05, '', { lc: BL.navy, lw: 0.0015 }), tx(t, 0.54, 0.735, 0.36, '20 min a day', { fs: 0.016, c: BL.navy }),
      cap(t, 0.08, 0.81, 0.84, 'Questions for the next lesson', { c: BL.soft, b: 0 }), ...lines(0.08, 0.86, 0.84, 3, 0.03, BL.line));
    return out;
  };

  const countdown = () => {
    const t = T(), out = [grain(RO.paper),
      dis(t, 0.07, 0.04, 0.6, '21', { fs: 0.34, c: RO.red, mh: 0.26, lh: 0.85 }),
      ser(t, 0.08, 0.31, 0.84, 'days to the exam', { fs: 0.05, c: RO.ink, mh: 0.06 }),
      cap(t, 0.08, 0.375, 0.84, 'Entrance audition · 2 April', { c: RO.soft, b: 0 }),
      rule(0.08, 0.41, 0.84, RO.line, 0.001)];
    [['I', 'Week 1', 'Reading and fingerings', 'Every note certain, slowly; fingerings and bowings written in.'], ['II', 'Week 2', 'The right tempo', 'Up to tempo with the metronome, one movement a day.'], ['III', 'Week 3', 'Play it through, record it', 'The whole programme every day, as if on stage; listen back.']].forEach(([n, w, h, b], i) => {
      const y = 0.43 + i * 0.135;
      out.push(ser(t, 0.08, y, 0.1, n, { fs: 0.032, c: RO.red, mh: 0.05 }),
        cap(t, 0.2, y + 0.004, 0.72, w, { c: RO.soft, b: 0, fs: 0.009 }),
        ser(t, 0.2, y + 0.025, 0.72, h, { fs: 0.026, c: RO.ink, mh: 0.04 }),
        tx(t, 0.2, y + 0.065, 0.72, b, { ff: 'cormorant', fs: 0.018, lh: 1.4, c: RO.soft, fit: 1, mh: 0.05 }),
        rule(0.08, y + 0.12, 0.84, RO.line, 0.0008));
    });
    out.push(rrect(0.08, 0.86, 0.84, 0.012, RO.line), rrect(0.08, 0.86, 0.2, 0.012, RO.red),
      cap(t, 0.08, 0.885, 0.4, 'Day 1', { c: RO.soft, b: 0 }), cap(t, 0.5, 0.885, 0.42, 'The exam', { al: 'right', c: RO.red }));
    return out;
  };

  const composer = () => {
    const t = T();
    return [grain('#e8e3d8'),
      cap(t, 0.08, 0.05, 0.84, 'Composer of the month', { al: 'center', c: '#5a554b', ls: 0.35 }),
      ph(0.27, 0.09, 0.46, 0.3, { mask: 'arch', f: '#8b867d' }),
      ser(t, 0.08, 0.41, 0.84, 'J. S. Bach', { fs: 0.07, al: 'center', c: '#1a1a1a', mh: 0.08 }),
      tx(t, 0.08, 0.49, 0.84, '1685 — 1750 · Eisenach, Leipzig', { ff: 'playfair', i: 1, fs: 0.02, al: 'center', c: '#5a554b' }),
      tx(t, 0.14, 0.53, 0.72, 'Six suites for a cello alone, written around 1720 and almost forgotten for two hundred years, until a young cellist found them in a shop in Barcelona.', { ff: 'cormorant', fs: 0.018, lh: 1.5, al: 'center', c: '#3a3630', fit: 1, mh: 0.08 }),
      dis(t, 0.02, 0.64, 0.96, '1685', { fs: 0.3, al: 'center', c: '#141414', mh: 0.28, lh: 0.85 }),
      cap(t, 0.08, 0.94, 0.84, 'Listen this month: Suite No. 1 in G major, BWV 1007', { al: 'center', c: '#5a554b', b: 0, fs: 0.0085 })];
  };

  // ======================= concerts =======================
  const audition = () => {
    const t = T(), out = [plain(OXB.ox),
      ph(0, 0, 1, 0.47, { f: '#a99a86' }),
      shade(0, 0.32, 1, 0.15, 'rgba(92,31,31,0)', 'rgba(92,31,31,1)'),
      rrect(0.76, 0.39, 0.16, 0.113, OXB.cream), cap(t, 0.76, 0.44, 0.16, 'QR', { al: 'center', c: OXB.ox }),
      ser(t, 0.08, 0.5, 0.66, 'Your Name', { fs: 0.06, c: OXB.cream, mh: 0.07 }),
      cap(t, 0.08, 0.575, 0.84, 'Cello · orchestra audition', { c: OXB.cream2 })];
    [['Haydn, Concerto in D major, 1st movement', '8:40'], ['Bach, Suite No. 3, Prelude', '3:30'], ['Excerpts: Brahms 2, Don Juan, Mozart 35', '6:00'], ['Popper, Étude No. 13', '2:10']].forEach(([a, b], i) => {
      const y = 0.63 + i * 0.065;
      out.push(tx(t, 0.08, y, 0.68, a, { fs: 0.0155, c: OXB.cream }), dis(t, 0.78, y - 0.004, 0.14, b, { fs: 0.026, al: 'right', c: OXB.cream, mh: 0.03 }), rule(0.08, y + 0.042, 0.84, OXB.ox2, 0.001));
    });
    out.push(cap(t, 0.08, 0.92, 0.84, 'Video of the whole programme in the QR · yourname.com', { al: 'center', c: OXB.cream2, b: 0, fs: 0.0085 }));
    return out;
  };

  const concertDay = () => {
    const t = T(), out = [grain('#f1efe6'),
      ser(t, 0.08, 0.05, 0.84, 'Concert day', { fs: 0.07, c: '#232a22', mh: 0.08 }),
      cap(t, 0.08, 0.12, 0.84, 'Saturday · the conservatoire hall', { c: '#6b7066' }),
      vrule(0.11, 0.18, 0.66, '#232a22')];
    [['14:00', 'Arrive, tune, warm up'], ['14:30', 'Stage rehearsal'], ['16:00', 'A break, and something to eat'], ['18:30', 'Dress, warm up again'], ['19:30', 'Concert'], ['21:15', 'Reception']].forEach(([h, s], i) => {
      const y = 0.2 + i * 0.11;
      out.push(i === 4 ? dot(0.11, y + 0.016, 0.03, '#232a22') : circ(0.11, y + 0.016, 0.03, 1.414, { f: '#f1efe6', lc: '#232a22', lw: 0.0018 }),
        dis(t, 0.16, y, 0.2, h, { fs: 0.034, c: '#232a22', mh: 0.04 }),
        tx(t, 0.38, y + 0.008, 0.54, s, { fs: 0.018, c: '#232a22' }), ...lines(0.38, y + 0.06, 0.54, 1, 0, '#d4d2c6'));
    });
    out.push(cap(t, 0.08, 0.9, 0.84, 'Bring: music, pencil, rosin, water, black clothes', { al: 'center', c: '#6b7066', b: 0 }));
    return out;
  };

  const stage = () => {
    const t = T(), out = [grain('#f6f5f0'),
      ser(t, 0.08, 0.05, 0.84, 'Stage plan', { fs: 0.07, c: '#1a1a1a', mh: 0.08 }),
      cap(t, 0.08, 0.12, 0.84, 'String quartet · chairs and stands', { c: '#77736a' }),
      rrect(0.1, 0.3, 0.8, 0.32, '#e4e2da')];
    const seats = [['Vl 1', 0.22, 0.48], ['Vl 2', 0.4, 0.4], ['Va', 0.6, 0.4], ['Vc', 0.78, 0.48]];
    for (const [n, x, y] of seats) out.push(dot(x, y, 0.1, '#1d2433'), mid(t, x, y - 0.012, 0.1, n, { b: 1, fs: 0.017, c: '#ffffff' }), box(x - 0.04, y - 0.09, 0.08, 0.008, '#b0763f'));
    out.push(cap(t, 0.08, 0.66, 0.84, 'Audience', { al: 'center', c: '#9b978d', ls: 0.5 }),
      rule(0.1, 0.72, 0.8, '#d6d3c9', 0.001),
      cap(t, 0.1, 0.75, 0.4, 'Needed', { c: '#1a1a1a' }),
      tx(t, 0.1, 0.78, 0.8, 'Four chairs without arms · two sockets for the stand lights · a cello board for the floor · water for four', { fs: 0.0155, lh: 1.6, c: '#4a4740', fit: 1, mh: 0.1 }),
      cap(t, 0.1, 0.92, 0.8, 'Questions: Your Name · your@email.com', { al: 'center', c: '#9b978d', b: 0 }));
    return out;
  };

  const notesSpread = () => {
    const t = TL();
    return [grain('#f8f6f0'),
      cap(t, 0.05, 0.08, 0.4, 'Programme notes', { c: '#7a746b', fs: 0.0085 }),
      ser(t, 0.05, 0.13, 0.42, 'Transfigured\nNight', { fs: 0.05, lh: 1.02, c: '#1c1a17', mh: 0.25 }),
      tx(t, 0.05, 0.4, 0.07, 'I', { ff: 'playfair', fs: 0.08, c: '#8a2c25', lh: 0.9 }),
      tx(t, 0.12, 0.41, 0.35, 'n 1899 Schoenberg wrote a sextet after a poem by Dehmel: two people walk through a cold wood by moonlight. The music follows the poem without words, from despair to light, in one long movement for strings.', { ff: 'cormorant', fs: 0.0145, lh: 1.5, c: '#3a3630', fit: 1, mh: 0.24 }),
      tx(t, 0.05, 0.6, 0.42, 'Listen for the moment the key turns from D minor to D major: the moon comes out.', { ff: 'cormorant', fs: 0.0145, lh: 1.5, c: '#3a3630', fit: 1, mh: 0.14 }),
      vrule(0.5, 0.06, 0.88, '#e2ddd2', true),
      ph(0.53, 0, 0.47, 0.6, { f: '#6f8577' }),
      ser(t, 0.56, 0.68, 0.4, '“Two people walk through a bare, cold wood…”', { i: 1, fs: 0.026, lh: 1.25, c: '#8a2c25', mh: 0.18 }),
      cap(t, 0.56, 0.9, 0.4, 'Richard Dehmel, 1896', { c: '#7a746b', b: 0, fs: 0.0085 })];
  };

  // posters in the manner of a fine website
  const splitWord = (shape) => {
    const t = shape ? TS(shape) : T(), k = 1, F = shape === 'story' ? 0.115 : 0.15;
    return [plain('#3a3d3b'),
      ph(0, 0, 1, 1, { f: '#66706a', look: { bw: 0, s: -0.25, c: 0.08 } }),
      box(0.06, 0.2 * k, 0.44, 0.44 * k, 'rgba(235,238,240,0.22)', { lc: 'rgba(255,255,255,0.35)', lw: 0.0008 }),
      cap(t, 0.09, 0.22 * k, 0.4, 'Follow · Listen · Tickets', { c: '#f2f3f1', fs: 0.0085 }),
      cap(t, 0.52, 0.22 * k, 0.4, 'Programme · Dates · About', { al: 'right', c: '#f2f3f1', fs: 0.0085 }),
      tx(t, 0.06, 0.29 * k, 0.43, 'CEL', { ff: 'futura', b: 0, caps: 1, fs: F, al: 'right', lh: 0.9, fx: 'gradient', c: '#e4e7e3', fc: '#8c918d' }),
      tx(t, 0.505, 0.36 * k, 0.46, 'LO', { ff: 'futura', b: 1, caps: 1, fs: F, lh: 0.9, c: '#ffffff' }),
      cap(t, 0.09, 0.5 * k, 0.12, '01', { c: '#ffffff', fs: 0.016, b: 0 }),
      cap(t, 0.2, 0.502 * k, 0.28, 'Night of the cello', { c: '#ffffff', fs: 0.011 }),
      tx(t, 0.2, 0.535 * k, 0.28, 'Bach, Kodály and Britten for a cello alone, in a hall of black stone and blue light.', { fs: 0.0095, lh: 1.45, c: '#e8ebe8', fit: 1, mh: 0.06 }),
      cap(t, 0.09, 0.6 * k, 0.4, 'See all the dates ———', { c: '#ffffff', fs: 0.0085 }),
      cap(t, 0.06, 0.92, 0.88, 'Friday 6 March · 8 pm · yourname.com', { al: 'center', c: '#ffffff' })];
  };

  const strips = (shape) => {
    const t = shape ? TS(shape) : T(), k = 1, out = [plain('#2a2d30')];
    const looks = [{ bw: 0, s: -0.4, c: 0.05, b: -0.06 }, { bw: 0, s: -0.5, c: 0, b: 0.05 }, { bw: 0, s: -0.2, w: 0.12 }, { bw: 0, s: -0.5, b: -0.08 }, { bw: 0, s: -0.45, b: 0.06 }, { bw: 0, s: -0.35, c: 0.08 }];
    const fills = ['#5c6366', '#8c9092', '#9a8a7c', '#4f575b', '#a3a6a5', '#6f7579'];
    for (let i = 0; i < 6; i++) out.push(ph(+(i / 6).toFixed(5), 0, +(1 / 6).toFixed(5), 1, { f: fills[i], look: looks[i] }));
    'SONATA'.split('').forEach((ch, i) => out.push(mid(t, +((i + 0.5) / 6).toFixed(4), 0.33 * k, 0.16, ch, { ff: 'playfair', fs: 0.11, c: '#ffffff', mh: 0.12, fit: 1 })));
    out.push(mid(t, 0.5, 0.44 * k, 0.6, 'for cello and piano', { ff: 'futura', caps: 1, ls: 0.12, fs: 0.022, c: '#ffffff' }),
      shade(0, 0.78, 1, 0.22, 'rgba(20,22,24,0)', 'rgba(20,22,24,0.75)'),
      cap(t, 0.06, 0.88, 0.88, 'Your Name · Partner Name', { al: 'center', c: '#ffffff', fs: shape ? 0.013 : 0.011 }),
      cap(t, 0.06, 0.92, 0.88, 'Thursday 14 May · 7.30 pm · The Lake Hall', { al: 'center', c: '#d6d8d9', b: 0, fs: shape ? 0.012 : 0.0095 }));
    return out;
  };

  const peak = () => {
    const t = T(), out = [plain(MS.paper),
      cap(t, 0.06, 0.03, 0.4, 'Programme · Artists · Tickets', { c: MS.ink, fs: 0.0085, b: 0 }),
      cap(t, 0.56, 0.03, 0.38, 'A season of slow music', { al: 'right', c: MS.soft, fs: 0.0085, b: 0 }),
      ph(0, 0.06, 1, 0.66, { f: '#93a08f', look: { bw: 0, s: -0.3, b: 0.06 } }),
      shade(0, 0.06, 1, 0.2, 'rgba(235,238,236,1)', 'rgba(235,238,236,0)'),
      ser(t, 0.03, 0.055, 0.94, 'Adagio', { ff: 'playfair', fs: 0.22, al: 'center', c: '#3a403b', mh: 0.17, lh: 0.9 }),
      cap(t, 0.06, 0.23, 0.6, 'Music for a quiet evening', { c: MS.ink, ls: 0.5, fs: 0.012 }),
      ser(t, 0.06, 0.4, 0.5, 'Slow music\nfor a fast\nworld', { ff: 'playfair', caps: 1, fs: 0.036, lh: 1.05, c: '#1f2420', mh: 0.14 }),
      tx(t, 0.06, 0.55, 0.38, 'Four evenings of music that takes its time: Bach, Pärt, Glass and the cello.', { fs: 0.0125, lh: 1.5, c: '#2d322e', fit: 1, mh: 0.05 }),
      rrect(0.06, 0.615, 0.24, 0.035, '#1f2420'), cap(t, 0.06, 0.624, 0.24, 'Book a seat', { al: 'center', c: '#ffffff', fs: 0.0085 }),
      rrect(0.66, 0.5, 0.28, 0.14, 'rgba(255,255,255,0.18)', { lc: 'rgba(255,255,255,0.6)', lw: 0.0008 }),
      cap(t, 0.68, 0.6, 0.24, 'Listen to the trailer', { c: '#ffffff', fs: 0.0085 }),
      rule(0.06, 0.75, 0.88, '#c9cec9', 0.0008)];
    [['01', 'Bach by candlelight', 'The suites, in the round'], ['02', 'Spiegel im Spiegel', 'Pärt, and quiet pieces'], ['03', 'Glassworks', 'Minimal music for cello']].forEach(([n, a, b], i) => {
      const x = 0.06 + i * 0.3;
      out.push(cap(t, x, 0.77, 0.1, n, { c: MS.soft, b: 0, fs: 0.0085 }), cap(t, x, 0.79, 0.27, a, { c: MS.ink, fs: 0.0095 }), tx(t, x, 0.815, 0.26, b, { ff: 'playfair', i: 1, fs: 0.0125, c: MS.soft }),
        ph(x, 0.85, 0.27, 0.11, { f: ['#7f8b80', '#8f9890', '#6f7a72'][i], rr: 0.012 }));
    });
    return out;
  };

  const vword = () => {
    const t = T();
    return [plain('#fbfbfa'),
      ph(0.42, 0, 0.58, 1, { f: '#8c8178', look: { bw: 0, s: -0.2, c: 0.08 } }),
      rule(0.05, 0.04, 0.1, '#1a1a1a', 0.0008), vrule(0.05, 0.04, 0.1, '#1a1a1a'),
      cap(t, 0.06, 0.2, 0.32, 'Practise — months\nPlay — one evening', { c: '#1a1a1a', fs: 0.0135, lh: 2, ls: 0.06 }),
      tx(t, 0.06, 0.32, 0.27, 'A recital for solo cello:\nsix pieces, each one a\ndifferent kind of quiet.\n\nBach, Suite No. 2 in D minor\nKodály, Sonata, Op. 8\nBritten, Suite No. 1\nCassadó, Suite\nSollima, Lamentatio\nCrumb, Sonata', { fs: 0.0112, lh: 1.55, c: '#2a2a2a', fit: 1, mh: 0.4 }),
      vt(t, 0.45, 0.5, 0.92, 'ENCORE', { ff: 'anton', fs: 0.2, c: '#141414', lh: 0.9, fit: 1, mh: 0.22, ls: 0.02 }),
      cap(t, 0.06, 0.88, 0.3, 'Your Name\nSunday 7 pm', { c: '#1a1a1a', lh: 1.7 }),
      rule(0.05, 0.96, 0.1, '#1a1a1a', 0.0008)];
  };

  // ======================= career =======================
  const numerals = () => {
    const t = T(), TEAL = '#5fb4b0', out = [plain('#1c1c1e'),
      ph(0.06, 0.03, 0.42, 0.24, { f: '#4a4a4c', look: { bw: 1, c: 0.15 } }),
      shade(0.06, 0.2, 0.42, 0.07, 'rgba(28,28,30,0)', 'rgba(28,28,30,1)'),
      tx(t, 0.52, 0.06, 0.42, 'Your', { ff: 'playfair', i: 1, fs: 0.03, al: 'right', c: '#d9d9d9' }),
      tx(t, 0.48, 0.09, 0.46, 'Name', { ff: 'playfair', fs: 0.11, al: 'right', fx: 'gradient', c: '#f4f4f4', fc: '#8e8e90', fit: 1, mh: 0.11 }),
      cap(t, 0.52, 0.21, 0.42, 'Website of the cellist', { al: 'right', c: TEAL, ls: 0.45, fs: 0.009 })];
    [['01', 'About me', 'Biography', 'Born by the sea, a cellist since the age of six. Studies at the conservatoire, plays in a quartet and teaches young players. Loves Bach in the morning and Piazzolla at night.'], ['02', 'Latest work', 'Recordings', 'The six suites, live in one evening · Sonatas with piano · Music for cello and electronics.'], ['03', 'In the press', 'What they say', '“A warm, singing sound and a sense of line that holds a whole hall.” — a local newspaper']].forEach(([n, a, h, b], i) => {
      const y = 0.31 + i * 0.22, left = i !== 1;
      const nx = left ? 0.06 : 0.62, txx = left ? 0.42 : 0.06;
      out.push(box(0.04, y - 0.01, 0.92, 0.2, i === 1 ? '#232325' : 'rgba(0,0,0,0)'),
        inWord(nx, y, 0.32, 0.17, n, { look: { bw: 1, c: 0.2 }, f: '#6b6b6d' }),
        cap(t, txx, y + 0.02, 0.5, a, { c: TEAL, fs: 0.0075 }),
        tx(t, txx, y + 0.04, 0.5, h, { ff: 'playfair', caps: 1, ls: 0.25, fs: 0.02, c: '#f2f2f2' }),
        rule(txx, y + 0.075, 0.06, TEAL, 0.0015),
        tx(t, txx, y + 0.09, 0.5, b, { fs: 0.0112, lh: 1.6, c: '#bdbdbf', fit: 1, mh: 0.09 }));
    });
    out.push(cap(t, 0.06, 0.96, 0.88, 'yourname.com · concerts · lessons', { al: 'center', c: '#6c6c6e', b: 0, fs: 0.0085 }));
    return out;
  };

  const instrument = () => {
    const t = T(), out = [plain(SL.s1),
      shade(0, 0, 1, 0.55, SL.s3, SL.s1),
      cap(t, 0.06, 0.035, 0.4, 'My instrument', { c: SL.lt, fs: 0.0095 }),
      cap(t, 0.5, 0.035, 0.44, 'Maker · Care · Insurance', { al: 'right', c: SL.mid, fs: 0.0085, b: 0 }),
      dis(t, 0.04, 0.17, 0.9, 'Cello', { ff: 'futura', b: 1, caps: 0, fs: 0.2, c: '#ffffff', mh: 0.17, lh: 0.9 }),
      ph(0.5, 0.08, 0.42, 0.45, { f: SL.s3, rr: 0.02 }),
      rule(0.06, 0.34, 0.1, SL.lt, 0.001),
      tx(t, 0.06, 0.36, 0.38, 'Made by Name Surname, Mittenwald, 1923. Spruce top, flamed maple back, a warm dark varnish.', { fs: 0.0125, lh: 1.55, c: SL.lt, fit: 1, mh: 0.1 }),
      rule(0.06, 0.58, 0.88, SL.s3, 0.0008),
      vrule(0.3, 0.6, 0.33, SL.mid)];
    [['Maker', 'Name Surname'], ['Made in', 'Mittenwald, 1923'], ['Body length', '755 mm'], ['Strings', 'A, D · G, C'], ['Bow', 'Name, pernambuco, 80 g'], ['Last check-up', '______'], ['Insured with', '______']].forEach(([a, b], i) => {
      const y = 0.61 + i * 0.045;
      out.push(tx(t, 0.06, y, 0.22, a, { fs: 0.0115, al: 'right', c: SL.mid }), tx(t, 0.33, y, 0.6, b, { fs: 0.0125, c: '#ffffff' }));
    });
    out.push(dot(0.33, 0.955, 0.02, '#6b3a22'), dot(0.36, 0.955, 0.02, '#a8642e'), dot(0.39, 0.955, 0.02, '#d6a35c'), cap(t, 0.06, 0.948, 0.22, 'Varnish', { al: 'right', c: SL.mid, fs: 0.008, b: 0 }));
    return out;
  };

  const darkCover = () => {
    const t = T();
    return [plain('#17181b'),
      shade(0, 0, 1, 0.6, '#2b2d32', '#17181b'),
      cap(t, 0.06, 0.04, 0.2, 'Y\nN', { c: '#e7e7e7', fs: 0.014, lh: 1, ls: 0.1 }),
      cap(t, 0.5, 0.045, 0.44, 'Projects      Contact', { al: 'right', c: '#9a9ca2', fs: 0.0085, b: 0 }),
      cap(t, 0.06, 0.4, 0.88, 'I am', { al: 'center', c: '#7d8086', fs: 0.008, b: 0 }),
      tx(t, 0.04, 0.42, 0.92, 'Your Name', { ff: 'futura', b: 1, caps: 1, fs: 0.1, al: 'center', c: '#e9e9ea', fit: 1, mh: 0.1, ls: 0.02 }),
      cap(t, 0.06, 0.53, 0.88, 'A young cellist\nand teacher', { al: 'center', c: '#8d9096', fs: 0.009, lh: 1.7 }),
      cap(t, 0.06, 0.84, 0.2, 'Instagram\nYouTube\nE-mail', { c: '#8d9096', fs: 0.0085, b: 0, lh: 2 }),
      vt(t, 0.93, 0.85, 0.08, 'Scroll', { c: '#8d9096', fs: 0.0085, caps: 1, ls: 0.3 }),
      vrule(0.93, 0.9, 0.05, '#8d9096'),
      cap(t, 0.06, 0.96, 0.4, '.01', { c: '#5c5f64', b: 0, fs: 0.009 })];
  };

  // ======================= sets of pages =======================
  const camp = () => {
    const t = T();
    const cover = [plain(CA.navy),
      dis(t, 0.07, 0.06, 0.86, 'Orchestra\ncamp', { fs: 0.17, c: CA.mus, mh: 0.42, lh: 0.88 }),
      ser(t, 0.07, 0.5, 0.86, 'Summer 2027 · six days', { i: 1, fs: 0.034, c: '#f5f1e6', mh: 0.05 }),
      cap(t, 0.07, 0.57, 0.86, 'Strings, winds and percussion · ages 9 to 16', { c: '#b8c2d6' })];
    ['#6b6646', '#80733f', '#957f3b', '#a98938', '#c49836', CA.mus].forEach((c, i) => cover.push(rrect(0.07 + i * 0.145, 0.86, 0.13, 0.11, c, { k: 'arch' })));
    const page = (title, sub) => [plain(CA.paper), box(0, 0, 1, 0.012, CA.mus), dis(t, 0.07, 0.05, 0.86, title, { fs: 0.07, c: CA.navy, mh: 0.08 }), cap(t, 0.07, 0.13, 0.86, sub, { c: CA.mus2 }), rule(0.07, 0.16, 0.86, CA.navy, 0.0012)];
    const days = [...page('The days', 'Every day, more or less')];
    [['8:00', 'Breakfast'], ['9:00', 'Sectionals'], ['11:00', 'Full orchestra'], ['12:30', 'Lunch and the lake'], ['14:30', 'Chamber groups'], ['16:30', 'Games, swimming, a walk'], ['18:30', 'Dinner'], ['20:00', 'Evening show or a film'], ['21:30', 'Lights out (really)']].forEach(([h, s], i) => {
      const y = 0.19 + i * 0.082;
      days.push(dis(t, 0.07, y, 0.18, h, { fs: 0.03, c: CA.navy, mh: 0.035 }), tx(t, 0.3, y + 0.006, 0.63, s, { ff: 'playfair', fs: 0.02, c: CA.ink }), rule(0.07, y + 0.06, 0.86, '#ddd6c4', 0.0008));
    });
    const rooms = [...page('Sections', 'Who, with whom, where')];
    [['Violins I', 'The big hall', 'Name Surname'], ['Violins II', 'Room 2', 'Name Surname'], ['Violas', 'Room 3', 'Name Surname'], ['Cellos', 'The library', 'Name Surname'], ['Basses', 'Room 5', 'Name Surname'], ['Winds', 'The barn', 'Name Surname'], ['Percussion', 'The garage', 'Name Surname']].forEach(([a, b, c], i) => {
      const y = 0.19 + i * 0.1;
      rooms.push(ser(t, 0.07, y, 0.4, a, { fs: 0.026, c: CA.navy, mh: 0.04 }), tx(t, 0.5, y + 0.004, 0.43, b, { fs: 0.015, al: 'right', c: CA.ink }), tx(t, 0.5, y + 0.03, 0.43, c, { ff: 'playfair', i: 1, fs: 0.015, al: 'right', c: '#6a6558' }), rule(0.07, y + 0.075, 0.86, '#ddd6c4', 0.0008));
    });
    const pack = [...page('What to bring', 'Tick it off before you leave')];
    ['Your instrument, a spare set of strings, rosin', 'A music stand, a pencil and an eraser', 'All the parts, printed', 'Black clothes for the concert', 'Swimming things and a towel', 'A water bottle and sun cream', 'Indoor shoes', 'Something to read on a quiet evening', 'A torch', 'Good humour'].forEach((s, i) => {
      const y = 0.2 + i * 0.07;
      pack.push(rrect(0.07, y, 0.03, 0.021, '', { lc: CA.navy, lw: 0.0015 }), tx(t, 0.13, y - 0.001, 0.8, s, { fs: 0.017, c: CA.ink }));
    });
    const contacts = [plain(CA.navy), dis(t, 0.07, 0.06, 0.86, 'Contacts', { fs: 0.09, c: CA.mus, mh: 0.1 })];
    [['Camp director', 'Name Surname', '+41 00 000 00 00'], ['The house', 'Address of the camp', '+41 00 000 00 00'], ['In an emergency', 'Name Surname', '+41 00 000 00 00'], ['Concert on the last day', 'Saturday · 4 pm · the village church', 'Families welcome']].forEach(([a, b, c], i) => {
      const y = 0.22 + i * 0.16;
      contacts.push(cap(t, 0.07, y, 0.86, a, { c: CA.mus }), ser(t, 0.07, y + 0.03, 0.86, b, { fs: 0.03, c: '#f5f1e6', mh: 0.045 }), tx(t, 0.07, y + 0.085, 0.86, c, { fs: 0.016, c: '#b8c2d6' }));
    });
    return [cover, days, rooms, pack, contacts];
  };

  const masterclass = () => {
    const t = T(), C1 = '#f4f2ec', INK = '#1c1c1c', SOFT = '#76736b';
    const cover = [plain(C1), ph(0, 0, 1, 0.56, { f: '#8b8881' }),
      cap(t, 0.07, 0.6, 0.86, 'Masterclass', { c: SOFT, ls: 0.4 }),
      ser(t, 0.07, 0.63, 0.86, 'Cello', { fs: 0.085, c: INK, mh: 0.09 }),
      ser(t, 0.07, 0.72, 0.86, 'with Name Surname', { i: 1, fs: 0.05, c: INK, mh: 0.07 }),
      rule(0.07, 0.83, 0.86, INK, 0.001),
      cap(t, 0.07, 0.85, 0.5, '12 – 13 June · the music school', { c: INK }), cap(t, 0.57, 0.85, 0.36, 'Open to listeners', { al: 'right', c: SOFT, b: 0 })];
    const teacher = [plain(C1), ph(0.07, 0.07, 0.4, 0.3, { f: '#8b8881' }),
      cap(t, 0.53, 0.08, 0.4, 'The teacher', { c: SOFT }), ser(t, 0.53, 0.11, 0.4, 'Name Surname', { fs: 0.04, c: INK, mh: 0.1 }),
      tx(t, 0.53, 0.22, 0.4, 'Principal cellist of a symphony orchestra, chamber musician and professor at a conservatoire.', { ff: 'cormorant', fs: 0.018, lh: 1.5, c: INK, fit: 1, mh: 0.14 }),
      rule(0.07, 0.42, 0.86, '#d8d4ca', 0.001),
      cap(t, 0.07, 0.45, 0.86, 'What the masterclass is about', { c: SOFT }),
      tx(t, 0.07, 0.49, 0.86, 'Each student plays for forty minutes in front of the others. We work on sound, on the bow, on how a phrase breathes, and on being calm on stage. Listeners are welcome and may ask questions at the end of each lesson.', { ff: 'cormorant', fs: 0.02, lh: 1.6, c: INK, fit: 1, mh: 0.22 }),
      rule(0.07, 0.72, 0.86, '#d8d4ca', 0.001)];
    [['Where', 'The music school,\nthe concert hall'], ['When', 'Friday and Saturday,\n10:00 – 16:30'], ['Listeners', 'Free entry,\nplease come on time']].forEach(([a, b], i) => {
      const x = 0.07 + i * 0.3;
      teacher.push(cap(t, x, 0.75, 0.26, a, { c: SOFT }), tx(t, x, 0.78, 0.26, b, { ff: 'playfair', fs: 0.017, lh: 1.45, c: INK, fit: 1, mh: 0.08 }));
    });
    teacher.push(ser(t, 0.07, 0.88, 0.86, '“Play the silence too.”', { i: 1, fs: 0.03, c: INK, al: 'center', mh: 0.05 }));
    const times = [plain(C1), ser(t, 0.07, 0.06, 0.86, 'The students', { fs: 0.06, c: INK, mh: 0.07 }), cap(t, 0.07, 0.13, 0.86, 'Forty minutes each', { c: SOFT }), rule(0.07, 0.16, 0.86, INK, 0.001)];
    [['10:00', 'Name Surname', 'Saint-Saëns, Concerto No. 1'], ['10:45', 'Name Surname', 'Bach, Suite No. 4, Prelude'], ['11:30', 'Name Surname', 'Fauré, Élégie'], ['14:00', 'Name Surname', 'Elgar, Concerto, 1st movement'], ['14:45', 'Name Surname', 'Schumann, Fantasiestücke'], ['15:30', 'Name Surname', 'Popper, Hungarian Rhapsody']].forEach(([h, n, p], i) => {
      const y = 0.19 + i * 0.12;
      times.push(dis(t, 0.07, y, 0.18, h, { fs: 0.03, c: INK, mh: 0.035 }), ser(t, 0.3, y, 0.63, n, { fs: 0.024, c: INK, mh: 0.04 }), tx(t, 0.3, y + 0.04, 0.63, p, { ff: 'playfair', i: 1, fs: 0.016, c: SOFT }), rule(0.07, y + 0.09, 0.86, '#d8d4ca', 0.0008));
    });
    const notes = [plain(C1), ser(t, 0.07, 0.06, 0.86, 'Notes', { fs: 0.06, c: INK, mh: 0.07 }), cap(t, 0.07, 0.13, 0.86, 'What I want to remember', { c: SOFT }), ...lines(0.07, 0.19, 0.86, 22, 0.035, '#d8d4ca')];
    return [cover, teacher, times, notes];
  };

  const dossier = () => {
    const t = T(), INK = '#16181d', BLU = '#2a43b8', SOFT = '#6a6f7a';
    const head = (h, s) => [plain('#ffffff'), box(0.07, 0.05, 0.08, 0.006, BLU), ser(t, 0.07, 0.07, 0.86, h, { fs: 0.055, c: INK, mh: 0.07 }), cap(t, 0.07, 0.14, 0.86, s, { c: SOFT, b: 0 })];
    const cover = [...head('Application', 'International competition · category B')];
    [['Letter', '01'], ['Curriculum vitae', '02'], ['Repertoire and timings', '03'], ['Recordings (QR)', '04']].forEach(([a, n], i) => {
      const y = 0.22 + i * 0.07;
      cover.push(tx(t, 0.07, y, 0.7, a, { fs: 0.017, c: INK }), dis(t, 0.8, y - 0.004, 0.13, n, { fs: 0.024, al: 'right', c: BLU, mh: 0.03 }), rule(0.07, y + 0.045, 0.86, '#e3e5ea', 0.0009));
    });
    cover.push(ser(t, 0.07, 0.66, 0.86, 'Your Name', { fs: 0.05, c: INK, mh: 0.06 }), cap(t, 0.07, 0.73, 0.86, 'Cello · born 2008 · Lucerne', { c: SOFT, b: 0 }), cap(t, 0.07, 0.94, 0.86, 'your@email.com · +41 00 000 00 00', { c: SOFT, b: 0, fs: 0.0085 }));
    const cv = [...head('Curriculum vitae', 'Studies, prizes, concerts')];
    [['Studies', 'Conservatoire, class of Name Surname, since 2022\nMusic school, 2014 – 2022'], ['Prizes', 'First prize, national youth competition, 2025\nSpecial prize for the best Bach, 2024'], ['Concerts', 'Soloist with the youth orchestra, 2025\nQuartet residency, summer festival, 2024'], ['Masterclasses', 'Name Surname · Name Surname · Name Surname']].forEach(([a, b], i) => {
      const y = 0.21 + i * 0.17;
      cv.push(cap(t, 0.07, y, 0.25, a, { c: BLU }), tx(t, 0.33, y - 0.003, 0.6, b, { fs: 0.015, lh: 1.7, c: INK, fit: 1, mh: 0.12 }), rule(0.07, y + 0.14, 0.86, '#e3e5ea', 0.0009));
    });
    const rep = [...head('Repertoire', 'For each round, with timings')];
    [['Round 1', 'Bach, Suite No. 3, Prelude and Sarabande', '7:30'], ['Round 1', 'Popper, Étude No. 13', '2:10'], ['Round 2', 'Schumann, Concerto, 1st movement', '11:00'], ['Round 2', 'A piece of your choice', '6:00'], ['Final', 'Dvořák, Concerto, complete', '40:00']].forEach(([r, p, d], i) => {
      const y = 0.21 + i * 0.1;
      rep.push(cap(t, 0.07, y + 0.004, 0.18, r, { c: SOFT, b: 0 }), tx(t, 0.27, y, 0.52, p, { fs: 0.016, c: INK, fit: 1, mh: 0.05 }), dis(t, 0.8, y - 0.004, 0.13, d, { fs: 0.024, al: 'right', c: BLU, mh: 0.03 }), rule(0.07, y + 0.07, 0.86, '#e3e5ea', 0.0009));
    });
    rep.push(rrect(0.07, 0.75, 0.16, 0.113, '', { lc: BLU, lw: 0.0015 }), cap(t, 0.07, 0.8, 0.16, 'QR', { al: 'center', c: BLU }), tx(t, 0.27, 0.77, 0.66, 'The whole programme recorded in one take, unedited, in March.', { ff: 'playfair', i: 1, fs: 0.017, lh: 1.4, c: SOFT, fit: 1, mh: 0.06 }));
    return [cover, cv, rep];
  };

  const G = (grp, L) => ({ ...L, grp });
  const set = (grp, k, cat, label, f) => G(grp, { k, cat, label, n: f().length - 1, make: () => f()[0], more: () => f().slice(1) });
  return [
    G('Posters', { k: 'ed5-split', cat: 'concert', label: 'A word split by a frosted panel', make: () => splitWord() }),
    G('Posters', { k: 'ed5-strips', cat: 'concert', label: 'Six photo strips, a spaced title', make: () => strips() }),
    G('Posters', { k: 'ed5-peak', cat: 'concert', label: 'Giant serif over a misty landscape', make: peak }),
    G('Posters', { k: 'ed5-vword', cat: 'concert', label: 'A word up the side of a portrait', make: vword }),
    G('Programmes', { k: 'ed5-notes', cat: 'concert', label: 'Programme notes, a double page', land: true, make: notesSpread }),
    G('Rehearsals', { k: 'ed5-day', cat: 'concert', label: 'Concert day, hour by hour', make: concertDay }),
    G('Rehearsals', { k: 'ed5-stage', cat: 'concert', label: 'Stage plan for the hall', make: stage }),
    G('Auditions', { k: 'ed5-audition', cat: 'career', label: 'Audition on one page, with a QR', make: audition }),
    set('Auditions', 'ed5-dossier', 'career', 'Competition dossier, three pages', dossier),
    G('Biography', { k: 'ed5-numerals', cat: 'career', label: 'Dark biography, numerals full of photos', make: numerals }),
    G('Portfolios', { k: 'ed5-darkcover', cat: 'career', label: 'Portfolio cover, dark and quiet', make: darkCover }),
    G('Portfolios', { k: 'ed5-instrument', cat: 'career', label: 'My instrument’s own card', make: instrument }),
    G('Logs', { k: 'ed5-rings', cat: 'practice', label: 'A month of practice in rings', make: monthRings }),
    G('Technique', { k: 'ed5-fifths', cat: 'practice', label: 'Circle of fifths to fill in', make: fifths }),
    G('Goals', { k: 'ed5-countdown', cat: 'practice', label: 'Countdown to the exam', make: countdown }),
    G('Lesson notes', { k: 'ed5-lesson', cat: 'teach', label: 'Lesson notes to take home', make: lessonNotes }),
    G('Studio', { k: 'ed5-composer', cat: 'teach', label: 'Composer of the month', make: composer }),
    set('Studio', 'ed5-camp', 'teach', 'Orchestra camp, five pages', camp),
    set('Studio', 'ed5-masterclass', 'teach', 'Masterclass, four pages', masterclass),
    { k: 'ed5-story-split', cat: 'social', shape: 'story', label: 'A word split by a frosted panel', make: () => splitWord('story') },
    { k: 'ed5-post-strips', cat: 'social', shape: 'post', label: 'Six photo strips, a spaced title', make: () => strips('post') },
  ];
}
