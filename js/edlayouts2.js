// More editorial layouts, in the manner of a fine magazine: a person in front of a giant letter,
// film-poster spotlights, big numbered sections with shaded numerals, words set up the side or widely
// spaced, a sharp strip over a soft copy of the same photo, stripes with a figure through them, grainy
// paper; muted families (navy, teal, beige and sky; midnight indigo and vanilla; black and bone;
// oxblood; sage). Some are sets of pages that come together: a recital programme, a press kit, a
// student CV, a chapter of a method book, a presentation.
// Made from the same parts as every layout (text boxes, shapes, photo places), so everything can be
// tapped and changed, and the colours and type of the gallery move them all.
import { kit } from './edlayouts.js';

// the families of colours
const NV = { navy: '#1f2c3b', teal: '#2e6b68', beige: '#ebe2d3', sky: '#bfd4df', ink: '#1a1f26', soft: '#5b6570', line: '#cdd3d6' };
const MI = { ind: '#1c1f3a', ind2: '#2a2e52', van: '#f2e8d0', van2: '#d9cba8', gold: '#c7a24a' };
const BN = { blk: '#141414', bone: '#e9e3d7', bone2: '#bdb5a6', grey: '#7d776d' };
const OX = { ox: '#5b1a20', ox2: '#7c2a30', cream: '#f1e8dc', cream2: '#e2d5c3', ink: '#2a1a1a', soft: '#7a6660' };
const SG = { sage: '#c8d1bd', sage2: '#e3e8dc', deep: '#38463a', mid: '#6f8068' };
const COL = { look: undefined };           // a photo place that keeps the photo's own colours
const WARM = { look: { b: 0.02, c: 0.08, s: -0.12, w: 0.18 } };

export function editorialPlus(H) {
  const { tbP, tbD, box, rule, vrule, musAt } = H;
  const { ph, tx, cap, dis, ser, vt, shade, barcode } = kit(H);
  const T = () => tbP(false), TL = () => tbP(true);
  const DIM = { story: [1000, 1778], post: [1000, 1250], sq: [1000, 1000] };
  const TS = (shape) => tbD(...DIM[shape]);
  const AR = { story: 1.778, post: 1.25, sq: 1 };
  // a circle (d: its width; A: the page's height for each unit of its width)
  const circ = (cx, cy, d, A = 1.414, o = {}) => ({ t: 'shape', k: 'circle', x: cx, y: cy, w: d, h: +(d / A).toFixed(5), f: '', a: 1, rot: 0, ...o });
  // a beam of light from a spotlight above: brightest at its top, gone at its foot
  // (from its apex (ax, ay) to the middle of its foot (bx, by), wide at the foot; A: the page's height
  // for each unit of its width)
  const beam = (ax, ay, bx, by, w, A = 1.414, rgb = '255,238,206', al = 0.3) => {
    const dx = bx - ax, dy = (by - ay) * A, len = Math.hypot(dx, dy);
    return { t: 'shape', k: 'triangle', x: +((ax + bx) / 2).toFixed(5), y: +((ay + by) / 2).toFixed(5), w, h: +(len / A).toFixed(5), f: `rgba(${rgb},${al})`, g: 1, g2: `rgba(${rgb},0)`, gv: 1, a: 1, rot: +(-Math.atan2(dx, dy)).toFixed(4) };
  };
  // a big numeral, shaded from one colour into another
  const num = (t, x, y, w, n, c1, c2, o = {}) => tx(t, x, y, w, n, { ff: 'playfair', fs: 0.085, lh: 0.9, fx: 'gradient', c: c1, fc: c2, fit: 1, ...o });
  // a giant letter with the photo in it; the person is cut out and stands in front of it (subj)
  const letter = (x, y, w, h, ch, o = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'word', word: ch, wf: 'playfair', subj: 1, f: '#b9b2a6', ...o });
  // the same photo in stripes
  const stripes = (x, y, w, h, o = {}) => ph(x, y, w, h, { mask: 'bars', ...o });
  const lines = (x, y, w, n, gap, c) => Array.from({ length: n }, (_, i) => rule(x, +(y + i * gap).toFixed(4), w, c, 0.0008));
  const grain = (c) => ({ t: 'bg', c, pat: 'grain', a: 1 });

  // ======================= concerts =======================
  const concerts = [
    { k: 'ed2-letter', cat: 'concert', label: 'Giant letter, the player in front', make: () => {
      const t = T();
      return [grain(OX.cream),
        cap(t, 0.07, 0.045, 0.5, 'Chamber series · Nº 07', { c: OX.ox }), cap(t, 0.5, 0.045, 0.43, 'Spring 2027', { al: 'right', c: OX.ox }),
        letter(0.06, 0.08, 0.88, 0.62, 'M', { f: '#c9b8a6', look: WARM.look }),
        rule(0.07, 0.725, 0.86, OX.ox, 0.0012),
        ser(t, 0.07, 0.74, 0.6, 'Mendelssohn', { fs: 0.064, c: OX.ink, mh: 0.07 }),
        tx(t, 0.07, 0.815, 0.6, 'Octet in E-flat major, Op. 20', { ff: 'cormorant', i: 1, fs: 0.024, c: OX.soft }),
        tx(t, 0.07, 0.86, 0.5, 'Eight young players, one of the happiest pieces ever written by a sixteen-year-old.', { ff: 'cormorant', fs: 0.017, lh: 1.4, c: OX.ink, fit: 1, mh: 0.06 }),
        ser(t, 0.62, 0.795, 0.31, '24.04', { fs: 0.062, al: 'right', c: OX.ox, mh: 0.06 }),
        cap(t, 0.62, 0.865, 0.31, 'Saturday · 7.30 pm\nThe Old Church', { al: 'right', lh: 1.7, c: OX.ink }),
        cap(t, 0.07, 0.95, 0.86, 'Tickets at the door · yourname.com', { al: 'center', fs: 0.0088, b: 0, c: OX.soft })];
    } },
    { k: 'ed2-spotlight', cat: 'concert', label: 'Film poster, spotlights', make: () => {
      const t = T();
      return [grain(MI.ind),
        beam(0.02, -0.04, 0.42, 0.62, 0.5), beam(0.98, -0.04, 0.58, 0.62, 0.5), beam(0.5, -0.06, 0.5, 0.6, 0.34, 1.414, '255,244,220', 0.22),
        ph(0.27, 0.27, 0.46, 0.42, { mask: 'arch', f: '#3a3f63', look: { bw: 1, c: 0.18, b: -0.04 } }),
        cap(t, 0.08, 0.04, 0.84, 'The youth orchestra presents', { al: 'center', c: MI.van2, ls: 0.45 }),
        tx(t, 0.05, 0.075, 0.9, 'Nocturne', { ff: 'playfair', fs: 0.13, al: 'center', c: MI.van, fit: 1, mh: 0.12 }),
        tx(t, 0.08, 0.715, 0.84, 'Music from the films, live', { ff: 'cormorant', i: 1, fs: 0.03, al: 'center', c: MI.van2 }),
        dis(t, 0.08, 0.77, 0.84, 'One night only', { fs: 0.05, al: 'center', c: MI.gold, mh: 0.05, ls: 0.06 }),
        tx(t, 0.1, 0.85, 0.8, 'Conducted by Name Surname · solo cello Your Name · with the strings, winds and percussion of the youth orchestra · lights Name Surname · sound Name Surname · a music school production', { ff: 'anton', fs: 0.0118, caps: 1, ls: 0.04, lh: 1.25, al: 'center', c: MI.van2, fit: 1, mh: 0.05 }),
        rule(0.3, 0.915, 0.4, MI.van2, 0.0008),
        cap(t, 0.08, 0.93, 0.84, 'Friday 12 March · 8.00 pm · Grand Hall', { al: 'center', c: MI.van })];
    } },
    { k: 'ed2-three', cat: 'concert', label: 'Season in three numbers', make: () => {
      const t = T(), out = [grain(NV.beige),
        cap(t, 0.07, 0.045, 0.5, 'Concert season 2027', { c: NV.teal }), cap(t, 0.5, 0.045, 0.43, 'Lucerne', { al: 'right', c: NV.teal }),
        ser(t, 0.07, 0.075, 0.86, 'Three\nevenings', { fs: 0.115, lh: 0.95, c: NV.navy, mh: 0.24 }),
        ph(0.58, 0.085, 0.35, 0.22, { f: '#9fb6c2', look: { bw: 0, s: -0.3, c: 0.05 } })];
      [['01', 'Bach by candlelight', 'The six suites in one evening, in the round.', '14 Jan'], ['02', 'Sonatas for cello and piano', 'Beethoven, Op. 69 · Debussy · Shostakovich, Op. 40', '18 Mar'], ['03', 'The quartet', 'Ravel, Quartet in F major · Schubert, Death and the Maiden', '20 May']].forEach(([n, a, b, d], i) => {
        const y = 0.36 + i * 0.19;
        out.push(num(t, 0.07, y, 0.22, n, NV.teal, NV.sky, { fs: 0.12, mh: 0.12 }),
          ser(t, 0.31, y + 0.012, 0.45, a, { fs: 0.032, c: NV.navy, mh: 0.05 }),
          tx(t, 0.31, y + 0.07, 0.45, b, { fs: 0.0135, lh: 1.45, c: NV.soft, fit: 1, mh: 0.05 }),
          tx(t, 0.78, y + 0.015, 0.15, d, { ff: 'anton', caps: 1, fs: 0.024, al: 'right', c: NV.navy }),
          rule(0.07, y + 0.165, 0.86, NV.line, 0.0009));
      });
      out.push(cap(t, 0.07, 0.94, 0.86, 'Subscriptions for all three · yourname.com', { al: 'center', c: NV.navy, b: 0 }));
      return out;
    } },
    { k: 'ed2-window', cat: 'concert', label: 'Sharp window on a soft photo', make: () => {
      const t = T();
      return [{ t: 'bg', c: '#2b2b2b', pat: '', a: 1 },
        ph(0, 0, 1, 1, { link: 'w', f: '#4d4a46', look: { bw: 1, c: -0.08, b: 0.02, bl: 0.035 } }),
        shade(0, 0.62, 1, 0.38, 'rgba(20,20,20,0)', 'rgba(20,20,20,0.7)'),
        ph(0.36, 0.17, 0.28, 0.5, { link: 'w', f: '#66625d', look: { bw: 1, c: 0.14 }, ol: '#f1efea', olw: 0.0016 }),
        tx(t, 0.04, 0.06, 0.92, 'Solo', { b: 1, caps: 1, fs: 0.05, ls: 1.3, al: 'center', c: '#f4f2ee', fit: 1 }),
        vt(t, 0.12, 0.42, 0.4, 'Six suites · one cello', { fs: 0.011, caps: 1, ls: 0.4, b: 1, c: '#f1efea' }),
        vt(t, 0.88, 0.42, 0.4, 'Johann Sebastian Bach', { fs: 0.011, caps: 1, ls: 0.4, b: 1, c: '#f1efea' }),
        ser(t, 0.08, 0.74, 0.84, 'Your Name', { i: 1, fs: 0.06, al: 'center', c: '#f6f4f0', mh: 0.07 }),
        cap(t, 0.08, 0.83, 0.84, 'Sunday 3 May · 5.00 pm · St Peter’s Chapel', { al: 'center', c: '#e5e1da' }),
        cap(t, 0.08, 0.94, 0.84, 'Free entry · a collection for the music school', { al: 'center', c: '#bdb8b0', b: 0, fs: 0.0085 })];
    } },
    { k: 'ed2-stripes', cat: 'concert', label: 'Stripes, a figure through them', make: () => {
      const t = T();
      return [grain(SG.sage2),
        box(0, 0, 1, 0.075, SG.deep),
        cap(t, 0.07, 0.027, 0.5, 'String quartet', { c: SG.sage2 }), cap(t, 0.5, 0.027, 0.43, '2026 / 27', { al: 'right', c: SG.sage2 }),
        stripes(0.07, 0.11, 0.86, 0.5, { f: SG.mid, look: { bw: 1, c: 0.12 } }),
        dis(t, 0.06, 0.6, 0.88, 'Quartet', { fs: 0.2, c: SG.deep, al: 'center', mh: 0.17 }),
        tx(t, 0.07, 0.79, 0.4, 'Haydn · Op. 76 No. 4\n“Sunrise”\nShostakovich · No. 8\nin C minor, Op. 110', { ff: 'playfair', fs: 0.017, lh: 1.45, c: SG.deep }),
        tx(t, 0.53, 0.79, 0.4, 'Four players, two centuries, one long conversation. Come early: the first notes of the Haydn rise like the morning.', { ff: 'cormorant', fs: 0.018, lh: 1.45, c: SG.deep, fit: 1, mh: 0.09, al: 'right' }),
        rule(0.07, 0.915, 0.86, SG.deep, 0.001),
        cap(t, 0.07, 0.93, 0.5, 'Thursday 9 October · 7.30 pm', { c: SG.deep }), cap(t, 0.5, 0.93, 0.43, 'Music School Hall', { al: 'right', c: SG.deep })];
    } },
    { k: 'ed2-sonata', cat: 'concert', label: 'Sonata, title up the side', make: () => {
      const t = T();
      return [grain(OX.ox),
        vt(t, 0.17, 0.5, 0.96, 'Sonata', { ff: 'playfair', fs: 0.2, c: OX.cream, lh: 1, fit: 1, mh: 0.24 }),
        ph(0.36, 0.06, 0.57, 0.52, { f: '#8a5a58', look: { bw: 1, c: 0.12, w: 0.1 } }),
        cap(t, 0.36, 0.605, 0.57, 'Cello & piano · recital', { c: OX.cream2, ls: 0.35 }),
        ...[['Ludwig van Beethoven', 'Sonata No. 3 in A major, Op. 69'], ['Claude Debussy', 'Sonata in D minor'], ['Dmitri Shostakovich', 'Sonata in D minor, Op. 40']].flatMap(([a, b], i) => {
          const y = 0.65 + i * 0.075;
          return [tx(t, 0.36, y, 0.57, a, { ff: 'playfair', fs: 0.021, c: OX.cream }), tx(t, 0.36, y + 0.03, 0.57, b, { ff: 'cormorant', i: 1, fs: 0.018, c: OX.cream2 })];
        }),
        rule(0.36, 0.885, 0.57, OX.cream2, 0.0009),
        ser(t, 0.36, 0.9, 0.3, '07.11', { fs: 0.045, c: OX.cream, mh: 0.05 }),
        cap(t, 0.6, 0.905, 0.33, 'Your Name, cello\nPartner Name, piano', { al: 'right', lh: 1.7, c: OX.cream })];
    } },
    { k: 'ed2-encore', cat: 'concert', label: 'Black and bone, grain', make: () => {
      const t = T();
      return [grain(BN.blk),
        dis(t, 0.04, 0.035, 0.92, 'Encore', { fs: 0.27, c: BN.bone, al: 'center', mh: 0.23, lh: 0.86 }),
        ph(0.07, 0.29, 0.86, 0.46, { f: '#3d3a36', look: { bw: 1, c: 0.22, b: -0.05 } }),
        cap(t, 0.07, 0.77, 0.4, 'A late-night concert', { c: BN.bone }), cap(t, 0.5, 0.77, 0.43, 'Bar & foyer open from 21.30', { al: 'right', c: BN.bone2, b: 0 }),
        rule(0.07, 0.8, 0.86, BN.grey, 0.0008),
        tx(t, 0.07, 0.815, 0.6, 'Short pieces, long friendships: the encores we love most, from Popper to Piazzolla, played close enough to touch.', { ff: 'playfair', fs: 0.019, lh: 1.42, c: BN.bone, fit: 1, mh: 0.09 }),
        dis(t, 0.68, 0.81, 0.25, '22:00', { fs: 0.055, al: 'right', c: BN.bone, mh: 0.05 }),
        cap(t, 0.68, 0.87, 0.25, 'Fri 15.01', { al: 'right', c: BN.bone2 }),
        cap(t, 0.07, 0.945, 0.86, 'Your Name & friends · the studio stage', { al: 'center', c: BN.grey, b: 0, fs: 0.0088 })];
    } },
    { k: 'ed2-festival', cat: 'concert', label: 'Festival, the days in big numbers', make: () => {
      const t = T(), out = [grain(MI.ind),
        cap(t, 0.07, 0.045, 0.86, 'Summer cello festival · fifth edition', { c: MI.van2, al: 'center', ls: 0.4 }),
        ser(t, 0.05, 0.075, 0.9, 'Festival', { i: 1, fs: 0.15, c: MI.van, al: 'center', mh: 0.14 }),
        rule(0.4, 0.235, 0.2, MI.gold, 0.0015)];
      [['04', 'Fri', 'Opening night', 'Dvořák · Cello Concerto in B minor, Op. 104'], ['05', 'Sat', 'Bach at noon', 'Suites No. 1, 5 and 6 · solo cello'], ['06', 'Sun', 'Young soloists', 'The masterclass students in concert'], ['07', 'Mon', 'Cello ensemble', 'Twelve cellos: Villa-Lobos to the Beatles']].forEach(([d, wd, a, b], i) => {
        const y = 0.28 + i * 0.13;
        out.push(num(t, 0.07, y, 0.2, d, MI.van, MI.gold, { fs: 0.1, mh: 0.1 }), cap(t, 0.27, y + 0.012, 0.1, wd, { c: MI.gold }),
          ser(t, 0.27, y + 0.035, 0.66, a, { fs: 0.032, c: MI.van, mh: 0.045 }), tx(t, 0.27, y + 0.08, 0.66, b, { fs: 0.0135, c: MI.van2, fit: 1 }),
          rule(0.07, y + 0.118, 0.86, MI.ind2, 0.001));
      });
      out.push(ph(0.07, 0.81, 0.4, 0.13, { f: MI.ind2 }), tx(t, 0.5, 0.815, 0.43, 'June 2027 · Lakeside Hall', { ff: 'playfair', fs: 0.022, al: 'right', c: MI.van }),
        cap(t, 0.5, 0.86, 0.43, 'Festival pass for all four days\nyourfestival.com', { al: 'right', lh: 1.7, c: MI.van2 }));
      return out;
    } },
    { k: 'ed2-candle', cat: 'concert', label: 'Candlelight, centred and quiet', make: () => {
      const t = T();
      return [grain('#1d1816'),
        circ(0.5, 0.36, 0.52, 1.414, { f: 'rgba(236,196,128,0.16)', g: 1, g2: 'rgba(236,196,128,0)', gv: 1 }),
        ph(0.35, 0.19, 0.3, 0.212, { mask: 'circle', f: '#4a3f36', look: { w: 0.35, c: 0.1, s: -0.2 } }),
        cap(t, 0.1, 0.075, 0.8, 'By candlelight', { al: 'center', c: '#d9b98a', ls: 0.5 }),
        ser(t, 0.08, 0.5, 0.84, 'Bach\n& silence', { i: 1, fs: 0.085, lh: 1.02, al: 'center', c: '#f0e4d0', mh: 0.18 }),
        tx(t, 0.15, 0.7, 0.7, 'Suite No. 1 in G major, BWV 1007\nSuite No. 5 in C minor, BWV 1011', { ff: 'cormorant', fs: 0.021, lh: 1.6, al: 'center', c: '#d6c7b0' }),
        { t: 'shape', k: 'e:divline', x: 0.5, y: 0.795, w: 0.2, h: +(0.2 / (100 / 12) / 1.414).toFixed(5), f: '#c49a5a', a: 1, rot: 0 },
        cap(t, 0.1, 0.83, 0.8, 'Your Name · cello', { al: 'center', c: '#f0e4d0' }),
        cap(t, 0.1, 0.9, 0.8, 'Saturday 19 December · 9.00 pm\nThe Abbey Church', { al: 'center', c: '#bfae95', lh: 1.8, b: 0 })];
    } },
    { k: 'ed2-prog4', cat: 'concert', label: 'Recital programme, four pages', n: 3, make: () => {
      const t = T();
      return [grain(OX.cream),
        cap(t, 0.08, 0.05, 0.84, 'Recital · cello and piano', { al: 'center', c: OX.ox, ls: 0.45 }),
        ph(0.2, 0.1, 0.6, 0.47, { mask: 'arch', f: '#b9a493', look: WARM.look }),
        ser(t, 0.06, 0.6, 0.88, 'Programme', { i: 1, fs: 0.11, al: 'center', c: OX.ink, mh: 0.11 }),
        rule(0.44, 0.735, 0.12, OX.ox, 0.0015),
        tx(t, 0.08, 0.76, 0.84, 'Your Name, cello · Partner Name, piano', { ff: 'playfair', fs: 0.021, al: 'center', c: OX.ink }),
        cap(t, 0.08, 0.81, 0.84, 'Beethoven · Debussy · Schumann · Shostakovich', { al: 'center', c: OX.soft, b: 0 }),
        cap(t, 0.08, 0.92, 0.84, 'Saturday 7 November 2027 · 7.30 pm\nThe Concert Hall', { al: 'center', lh: 1.8, c: OX.ox })];
    }, more: () => {
      const t = T();
      const page2 = [grain(OX.cream), cap(t, 0.08, 0.05, 0.4, 'Tonight', { c: OX.ox }), cap(t, 0.5, 0.05, 0.42, 'Programme', { al: 'right', c: OX.soft, b: 0 }), rule(0.08, 0.08, 0.84, OX.ox, 0.0012)];
      let y = 0.12;
      for (const p of [['Ludwig van Beethoven', '1770–1827', 'Sonata No. 3 in A major, Op. 69', 'Allegro ma non tanto · Scherzo: Allegro molto · Adagio cantabile – Allegro vivace', '27′'],
        ['Claude Debussy', '1862–1918', 'Sonata in D minor', 'Prologue · Sérénade · Finale', '11′'], 'Interval',
        ['Robert Schumann', '1810–1856', 'Adagio and Allegro, Op. 70', 'Langsam, mit innigem Ausdruck · Rasch und feurig', '9′'],
        ['Dmitri Shostakovich', '1906–1975', 'Sonata in D minor, Op. 40', 'Allegro non troppo · Allegro · Largo · Allegro', '26′']]) {
        if (typeof p === 'string') { page2.push(cap(t, 0.08, y + 0.01, 0.84, p, { al: 'center', c: OX.ox, ls: 0.5 })); y += 0.08; continue; }
        page2.push(ser(t, 0.08, y, 0.6, p[0], { fs: 0.03, c: OX.ink, mh: 0.04 }), tx(t, 0.68, y + 0.008, 0.24, p[1], { fs: 0.0135, al: 'right', c: OX.soft }),
          tx(t, 0.08, y + 0.045, 0.7, p[2], { ff: 'cormorant', i: 1, fs: 0.023, c: OX.ink }), tx(t, 0.8, y + 0.047, 0.12, p[4], { ff: 'playfair', fs: 0.019, al: 'right', c: OX.ox }),
          tx(t, 0.08, y + 0.085, 0.8, p[3], { fs: 0.0142, lh: 1.45, c: OX.soft, fit: 1, mh: 0.04 }));
        y += 0.17;
      }
      page2.push(rule(0.08, 0.9, 0.84, OX.ox, 0.0012), cap(t, 0.08, 0.915, 0.84, 'Please switch off your phone · no photos during the music', { al: 'center', b: 0, c: OX.soft, fs: 0.0088 }));
      const page3 = [grain(OX.cream), cap(t, 0.08, 0.05, 0.4, 'About the music', { c: OX.ox }), rule(0.08, 0.08, 0.84, OX.ox, 0.0012),
        num(t, 0.08, 0.1, 0.5, '“', OX.ox, OX.ox2, { fs: 0.2, mh: 0.12, lh: 1 }),
        ser(t, 0.08, 0.2, 0.84, 'A conversation between equals', { i: 1, fs: 0.042, c: OX.ink, mh: 0.06 })];
      [['Beethoven · Op. 69', 'Written in 1807–08, the sonata begins with the cello alone, a calm and noble melody, as if Beethoven wanted to show that the cello could lead. The scherzo dances off the beat; a short Adagio opens into a joyful finale.'],
        ['Debussy · Sonata', 'One of the last pieces Debussy finished, in 1915. Plucked strings, sudden silences and a guitar-like serenade: in eleven minutes it travels further than many symphonies.'],
        ['Schumann · Op. 70', 'Written in 1849 for horn and piano, and approved by Schumann for cello: a song without words, then a burst of energy.'],
        ['Shostakovich · Op. 40', 'From 1934, before the composer’s first great troubles: a long, lyrical first movement, a driving scherzo, a deep Largo and a cheeky finale.']].forEach(([h, b], i) => {
        const x = i % 2 ? 0.53 : 0.08, yy = 0.3 + Math.floor(i / 2) * 0.31;
        page3.push(cap(t, x, yy, 0.39, h, { c: OX.ox }), tx(t, x, yy + 0.03, 0.39, b, { ff: 'cormorant', fs: 0.022, lh: 1.5, c: OX.ink, fit: 1, mh: 0.24 }));
      });
      const page4 = [grain(OX.ox), cap(t, 0.08, 0.05, 0.84, 'The performers', { al: 'center', c: OX.cream2, ls: 0.45 }),
        ph(0.12, 0.13, 0.3, 0.212, { mask: 'circle', f: '#8a5a58', look: { bw: 1, c: 0.1 } }), ph(0.58, 0.13, 0.3, 0.212, { mask: 'circle', f: '#8a5a58', look: { bw: 1, c: 0.1 } }),
        ser(t, 0.06, 0.42, 0.42, 'Your Name', { fs: 0.03, al: 'center', c: OX.cream, mh: 0.04 }), ser(t, 0.52, 0.42, 0.42, 'Partner Name', { fs: 0.03, al: 'center', c: OX.cream, mh: 0.04 }),
        cap(t, 0.06, 0.465, 0.42, 'cello', { al: 'center', c: OX.cream2, b: 0 }), cap(t, 0.52, 0.465, 0.42, 'piano', { al: 'center', c: OX.cream2, b: 0 }),
        tx(t, 0.08, 0.5, 0.38, 'A few lines about where you studied, with whom, the stages you have played on and what you love to play.', { ff: 'cormorant', fs: 0.0175, lh: 1.5, al: 'center', c: OX.cream, fit: 1, mh: 0.14 }),
        tx(t, 0.54, 0.5, 0.38, 'A few lines about your partner: their studies, their concerts and the music closest to their heart.', { ff: 'cormorant', fs: 0.0175, lh: 1.5, al: 'center', c: OX.cream, fit: 1, mh: 0.14 }),
        rule(0.3, 0.7, 0.4, OX.cream2, 0.0009),
        ser(t, 0.08, 0.74, 0.84, 'Thank you', { i: 1, fs: 0.07, al: 'center', c: OX.cream, mh: 0.08 }),
        tx(t, 0.15, 0.83, 0.7, 'for listening, and to the people who made tonight possible.', { ff: 'cormorant', fs: 0.019, al: 'center', c: OX.cream2 }),
        cap(t, 0.08, 0.93, 0.84, 'Next concert · Friday 4 December · yourname.com', { al: 'center', c: OX.cream2, b: 0 })];
      return [page2, page3, page4];
    } },
  ];

  // ======================= career =======================
  const career = [
    { k: 'ed2-presskit', cat: 'career', label: 'Press kit, four pages', n: 3, make: () => {
      const t = T();
      return [grain(BN.bone),
        dis(t, 0.05, 0.03, 0.9, 'Press kit', { fs: 0.05, c: BN.blk, ls: 0.15, mh: 0.05 }), cap(t, 0.6, 0.045, 0.35, '2027', { al: 'right', c: BN.grey }),
        letter(0.04, 0.09, 0.92, 0.6, 'Y', { wf: 'anton', f: '#9e978c', look: { bw: 1, c: 0.15 } }),
        ser(t, 0.06, 0.71, 0.88, 'Your Name', { fs: 0.08, c: BN.blk, mh: 0.09 }),
        cap(t, 0.06, 0.805, 0.6, 'Cellist · soloist · chamber musician', { c: BN.grey, ls: 0.3 }),
        rule(0.06, 0.85, 0.88, BN.blk, 0.0012),
        tx(t, 0.06, 0.865, 0.27, 'Inside\n01  Biography\n02  Repertoire\n03  Press & contact', { fs: 0.0128, lh: 1.6, c: BN.blk }),
        tx(t, 0.4, 0.865, 0.54, 'Photos in high resolution, recordings and a technical rider are available on request.', { ff: 'playfair', fs: 0.0165, lh: 1.45, c: BN.blk, fit: 1, mh: 0.07 })];
    }, more: () => {
      const t = T();
      const bio = [grain(BN.bone), cap(t, 0.06, 0.045, 0.4, '01 · Biography', { c: BN.grey }), rule(0.06, 0.075, 0.88, BN.blk, 0.0012),
        ph(0.06, 0.1, 0.4, 0.52, { f: '#9e978c', look: { bw: 1, c: 0.14 } }),
        ser(t, 0.51, 0.1, 0.43, 'A sound that\nsings', { i: 1, fs: 0.05, lh: 1.05, c: BN.blk, mh: 0.12 }),
        tx(t, 0.51, 0.23, 0.43, 'Your Name is a cellist based in Lucerne. Write here where you studied and with whom, the competitions and prizes, the orchestras and festivals you have played with, and the music you are known for.', { ff: 'playfair', fs: 0.0165, lh: 1.55, c: BN.blk, fit: 1, mh: 0.2 }),
        tx(t, 0.51, 0.45, 0.43, 'Add a second paragraph about chamber music, teaching, recordings or a project close to your heart.', { ff: 'playfair', fs: 0.0165, lh: 1.55, c: '#4a4640', fit: 1, mh: 0.14 }),
        dis(t, 0.06, 0.66, 0.88, '“', { fs: 0.14, c: BN.bone2, mh: 0.08 }),
        ser(t, 0.06, 0.73, 0.88, 'Write the words of a review here: one sentence that says how you play.', { i: 1, fs: 0.034, lh: 1.25, c: BN.blk, mh: 0.12 }),
        cap(t, 0.06, 0.87, 0.88, '— Name of the critic, name of the newspaper', { c: BN.grey, b: 0 })];
      const rep = [grain(BN.bone), cap(t, 0.06, 0.045, 0.4, '02 · Repertoire', { c: BN.grey }), rule(0.06, 0.075, 0.88, BN.blk, 0.0012),
        dis(t, 0.06, 0.095, 0.88, 'Concertos', { fs: 0.06, c: BN.blk, mh: 0.06 }),
        tx(t, 0.06, 0.17, 0.42, 'Haydn · Concerto No. 1 in C major\nHaydn · Concerto No. 2 in D major\nBoccherini · Concerto in B-flat major\nSchumann · Concerto in A minor, Op. 129', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        tx(t, 0.52, 0.17, 0.42, 'Saint-Saëns · Concerto No. 1, Op. 33\nTchaikovsky · Rococo Variations, Op. 33\nDvořák · Concerto in B minor, Op. 104\nElgar · Concerto in E minor, Op. 85', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        dis(t, 0.06, 0.34, 0.88, 'Recital', { fs: 0.06, c: BN.blk, mh: 0.06 }),
        tx(t, 0.06, 0.415, 0.42, 'Bach · the six Suites, BWV 1007–1012\nBeethoven · the five Sonatas\nBrahms · Sonatas, Op. 38 and Op. 99\nSchumann · Fantasiestücke, Op. 73', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        tx(t, 0.52, 0.415, 0.42, 'Debussy · Sonata in D minor\nRachmaninoff · Sonata in G minor, Op. 19\nKodály · Sonata for solo cello, Op. 8\nBritten · Suite No. 1, Op. 72', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        dis(t, 0.06, 0.585, 0.88, 'Chamber', { fs: 0.06, c: BN.blk, mh: 0.06 }),
        tx(t, 0.06, 0.66, 0.42, 'Schubert · Quintet in C major, D. 956\nMendelssohn · Octet, Op. 20\nRavel · Quartet in F major', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        tx(t, 0.52, 0.66, 0.42, 'Shostakovich · Quartet No. 8, Op. 110\nDvořák · Piano Trio No. 4 “Dumky”\nBrahms · Piano Trio No. 1, Op. 8', { fs: 0.0135, lh: 1.7, c: BN.blk }),
        ph(0.06, 0.79, 0.88, 0.15, { f: '#9e978c', look: { bw: 1, c: 0.14 } })];
      const press = [grain(BN.blk), cap(t, 0.06, 0.045, 0.4, '03 · Press & contact', { c: BN.bone2 }), rule(0.06, 0.075, 0.88, BN.bone2, 0.0012)];
      [0, 1, 2].forEach((i) => {
        const y = 0.1 + i * 0.17;
        press.push(ser(t, 0.06, y, 0.88, '“A line from a review, set large: what the critic heard.”', { i: 1, fs: 0.03, lh: 1.25, c: BN.bone, mh: 0.09 }), cap(t, 0.06, y + 0.105, 0.88, '— Name, publication, year', { c: BN.grey, b: 0 }));
      });
      press.push(rule(0.06, 0.62, 0.88, BN.grey, 0.0008),
        cap(t, 0.06, 0.645, 0.4, 'Management', { c: BN.bone2 }), tx(t, 0.06, 0.67, 0.4, 'Agent Name\nagency@email.com\n+41 00 000 00 00', { fs: 0.0145, lh: 1.6, c: BN.bone }),
        cap(t, 0.54, 0.645, 0.4, 'Direct', { c: BN.bone2 }), tx(t, 0.54, 0.67, 0.4, 'hello@yourname.com\nyourname.com\n@yourname', { fs: 0.0145, lh: 1.6, c: BN.bone }),
        dis(t, 0.06, 0.8, 0.88, 'Your Name', { fs: 0.11, c: BN.bone, al: 'center', mh: 0.12 }));
      return [bio, rep, press];
    } },
    { k: 'ed2-studentcv', cat: 'career', label: 'Student CV, two pages', n: 1, make: () => {
      const t = T();
      const head = (y, s) => [cap(t, 0.42, y, 0.51, s, { c: NV.teal }), rule(0.42, y + 0.025, 0.51, NV.line, 0.0009)];
      return [{ t: 'bg', c: '#f7f5f0', pat: '', a: 1 },
        box(0, 0, 0.36, 1, NV.beige),
        ph(0.07, 0.07, 0.22, 0.156, { mask: 'circle', f: '#b8c2c6', ...COL }),
        ser(t, 0.42, 0.065, 0.52, 'Student\nName', { fs: 0.07, lh: 1, c: NV.navy, mh: 0.16 }),
        cap(t, 0.42, 0.23, 0.52, 'Cello · Bachelor of Arts in Music, year 2', { c: NV.teal }),
        cap(t, 0.07, 0.3, 0.25, 'Contact', { c: NV.teal }), tx(t, 0.07, 0.325, 0.25, 'name@email.com\n+41 00 000 00 00\nLucerne, Switzerland', { fs: 0.0125, lh: 1.6, c: NV.ink }),
        cap(t, 0.07, 0.42, 0.25, 'Teachers', { c: NV.teal }), tx(t, 0.07, 0.445, 0.25, 'Teacher Name, 2024–\nTeacher Name, 2019–24', { fs: 0.0125, lh: 1.6, c: NV.ink }),
        cap(t, 0.07, 0.52, 0.25, 'Languages', { c: NV.teal }), tx(t, 0.07, 0.545, 0.25, 'Portuguese · English\nGerman · French', { fs: 0.0125, lh: 1.6, c: NV.ink }),
        cap(t, 0.07, 0.62, 0.25, 'Instrument', { c: NV.teal }), tx(t, 0.07, 0.645, 0.25, 'Cello by a maker, year\nBow by a maker', { fs: 0.0125, lh: 1.6, c: NV.ink }),
        ...head(0.3, 'Profile'), tx(t, 0.42, 0.34, 0.51, 'A cellist who loves chamber music and teaching. Two or three sentences: what you play, what you are working towards, what makes you you.', { ff: 'playfair', fs: 0.0158, lh: 1.5, c: NV.ink, fit: 1, mh: 0.08 }),
        ...head(0.44, 'Education'), tx(t, 0.42, 0.48, 0.12, '2024–\n\n2019–24', { fs: 0.0125, lh: 1.55, c: NV.soft }), tx(t, 0.55, 0.48, 0.38, 'University of the Arts, Bachelor in Music\nClass of Teacher Name\nConservatory, pre-college programme\nDiploma with distinction', { fs: 0.0125, lh: 1.55, c: NV.ink }),
        ...head(0.6, 'Prizes and competitions'), tx(t, 0.42, 0.64, 0.12, '2026\n2025\n2023', { fs: 0.0125, lh: 1.7, c: NV.soft }), tx(t, 0.55, 0.64, 0.38, 'Youth competition, first prize\nChamber music award, finalist\nRegional competition, second prize', { fs: 0.0125, lh: 1.7, c: NV.ink }),
        ...head(0.74, 'Orchestras'), tx(t, 0.42, 0.78, 0.51, 'Youth Symphony Orchestra, principal cello · Festival orchestra, summer 2026 · University orchestra', { fs: 0.0125, lh: 1.6, c: NV.ink, fit: 1, mh: 0.06 }),
        num(t, 0.07, 0.86, 0.25, '01', NV.teal, NV.sky, { fs: 0.07, mh: 0.07 })];
    }, more: () => {
      const t = T(), out = [{ t: 'bg', c: '#f7f5f0', pat: '', a: 1 }, box(0, 0, 0.36, 1, NV.beige),
        ser(t, 0.07, 0.065, 0.25, 'Repertoire', { i: 1, fs: 0.034, c: NV.navy, mh: 0.05 }),
        tx(t, 0.07, 0.12, 0.25, 'What you have performed in public. Keep it to what you could play next month.', { fs: 0.0125, lh: 1.55, c: NV.soft, fit: 1, mh: 0.08 }),
        num(t, 0.07, 0.86, 0.25, '02', NV.teal, NV.sky, { fs: 0.07, mh: 0.07 })];
      [['Concertos', 'Haydn · Concerto in C major, Hob. VIIb:1\nSaint-Saëns · Concerto No. 1 in A minor, Op. 33\nDvořák · Concerto in B minor, Op. 104 (first movement)'],
        ['Sonatas', 'Beethoven · Sonata No. 3 in A major, Op. 69\nBrahms · Sonata No. 1 in E minor, Op. 38\nDebussy · Sonata in D minor'],
        ['Solo', 'Bach · Suite No. 3 in C major, BWV 1009\nBritten · Suite No. 1, Op. 72 (selection)'],
        ['Pieces', 'Fauré · Élégie, Op. 24\nPopper · Hungarian Rhapsody, Op. 68\nSchumann · Fantasiestücke, Op. 73'],
        ['Masterclasses', 'Name of a cellist, festival, 2026\nName of a cellist, academy, 2025']].forEach(([h, b], i) => {
        const y = 0.065 + i * 0.17;
        out.push(cap(t, 0.42, y, 0.3, h, { c: NV.teal }), rule(0.42, y + 0.025, 0.51, NV.line, 0.0009), tx(t, 0.42, y + 0.04, 0.51, b, { fs: 0.0148, lh: 1.65, c: NV.ink, fit: 1, mh: 0.12 }));
      });
      return [out];
    } },
    { k: 'ed2-initial', cat: 'career', label: 'CV with a giant initial', make: () => {
      const t = T();
      return [grain(SG.sage2),
        letter(0.03, 0.03, 0.5, 0.4, 'A', { f: SG.mid, look: { bw: 1, c: 0.1 } }),
        ser(t, 0.56, 0.08, 0.38, 'Ana\nFerreira', { fs: 0.062, lh: 1, c: SG.deep, mh: 0.15 }),
        cap(t, 0.56, 0.24, 0.38, 'Cellist & teacher', { c: SG.mid }),
        tx(t, 0.56, 0.28, 0.38, 'ana@email.com · +41 00 000 00 00 · Lucerne', { fs: 0.0118, c: SG.deep, fit: 1 }),
        rule(0.06, 0.45, 0.88, SG.deep, 0.0012),
        ...[['Experience', 'Cello teacher, music school, 2022–\nString quartet, member since 2024\nYouth orchestra, coach of the cellos'], ['Education', 'Master in Performance, 2025–\nBachelor in Music, 2021–24'], ['Skills', 'Solo and chamber repertoire · teaching children and adults · arranging for string ensembles']].flatMap(([h, b], i) => {
          const y = 0.48 + i * 0.15;
          return [dis(t, 0.06, y, 0.3, h, { fs: 0.03, c: SG.deep, mh: 0.04 }), tx(t, 0.38, y + 0.004, 0.56, b, { ff: 'playfair', fs: 0.0158, lh: 1.6, c: SG.deep, fit: 1, mh: 0.11 }), rule(0.06, y + 0.13, 0.88, SG.mid, 0.0007)];
        }),
        cap(t, 0.06, 0.94, 0.88, 'References on request', { al: 'center', c: SG.mid, b: 0 })];
    } },
    { k: 'ed2-epk', cat: 'career', label: 'One-page profile, navy and sky', make: () => {
      const t = T();
      return [{ t: 'bg', c: NV.sky, pat: '', a: 1 },
        box(0, 0.5, 1, 0.5, NV.navy),
        ph(0.5, 0.06, 0.44, 0.62, { f: '#6f8796', look: { bw: 1, c: 0.12 } }),
        cap(t, 0.06, 0.06, 0.4, 'Artist profile', { c: NV.navy }),
        dis(t, 0.06, 0.09, 0.42, 'Your\nName', { fs: 0.13, lh: 0.9, c: NV.navy, mh: 0.25 }),
        tx(t, 0.06, 0.36, 0.4, 'Cellist, Lucerne. Solo, chamber music, new music. One sentence that someone could read aloud before you play.', { ff: 'playfair', fs: 0.0168, lh: 1.5, c: NV.ink, fit: 1, mh: 0.1 }),
        ...[['120', 'concerts'], ['14', 'countries'], ['3', 'recordings']].flatMap(([n, w], i) => [num(t, 0.06 + i * 0.3, 0.72, 0.26, n, NV.sky, '#ffffff', { fs: 0.075, mh: 0.07 }), cap(t, 0.06 + i * 0.3, 0.8, 0.26, w, { c: NV.sky })]),
        rule(0.06, 0.85, 0.88, NV.teal, 0.001),
        tx(t, 0.06, 0.87, 0.5, 'hello@yourname.com\nyourname.com · @yourname', { fs: 0.0138, lh: 1.6, c: '#eef3f6' }),
        cap(t, 0.56, 0.875, 0.38, 'Available for\nconcerts and teaching', { al: 'right', c: NV.sky, lh: 1.7 })];
    } },
    { k: 'ed2-cards', cat: 'career', label: 'Business cards, eight to a page', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }], cw = 0.42, chh = 0.2;
      for (let i = 0; i < 8; i++) {
        const x = 0.06 + (i % 2) * 0.46, y = 0.06 + Math.floor(i / 2) * 0.225, front = i % 2 === 0;
        out.push(box(x, y, cw, chh, front ? OX.ox : OX.cream, { lc: '#d8d2c8', lw: 0.0005 }));
        if (front) out.push(ser(t, x + 0.03, y + 0.06, cw - 0.06, 'Your Name', { fs: 0.034, c: OX.cream, al: 'center', mh: 0.05 }), cap(t, x + 0.03, y + 0.12, cw - 0.06, 'Cellist · teacher', { al: 'center', c: OX.cream2, ls: 0.35 }));
        else out.push(cap(t, x + 0.03, y + 0.035, cw - 0.06, 'Lessons · concerts', { c: OX.ox }), tx(t, x + 0.03, y + 0.075, cw - 0.06, 'hello@yourname.com\n+41 00 000 00 00\nyourname.com', { fs: 0.0125, lh: 1.6, c: OX.ink }), dis(t, x + cw - 0.11, y + 0.12, 0.08, 'Y', { fs: 0.05, c: OX.ox, al: 'right', mh: 0.06 }));
      }
      out.push(cap(t, 0.06, 0.965, 0.88, 'Front and back side by side: print on card and cut along the edges', { al: 'center', b: 0, c: '#9a948c', fs: 0.008 }));
      return out;
    } },
    { k: 'ed2-pitch', cat: 'career', label: 'Ensemble presentation, seven pages', land: true, n: 6, make: () => {
      const t = TL();
      return [grain(MI.ind),
        ph(0.55, 0, 0.45, 1, { f: MI.ind2, look: { bw: 1, c: 0.15 } }),
        cap(t, 0.06, 0.08, 0.4, 'Presentation · 2027', { c: MI.gold, fs: 0.0095 }),
        ser(t, 0.06, 0.3, 0.46, 'The Lake\nQuartet', { fs: 0.07, lh: 1, c: MI.van, mh: 0.32 }),
        tx(t, 0.06, 0.66, 0.42, 'Concerts, education projects and residencies for the 2027/28 season', { ff: 'cormorant', i: 1, fs: 0.022, lh: 1.4, c: MI.van2, fit: 1, mh: 0.12 }),
        rule(0.06, 0.86, 0.1, MI.gold, 0.002), cap(t, 0.06, 0.885, 0.4, 'quartet@email.com', { c: MI.van2, b: 0 })];
    }, more: () => {
      const t = TL(), A = 0.707;
      const head = (n, h) => [num(t, 0.06, 0.06, 0.14, n, MI.gold, MI.van, { fs: 0.07, mh: 0.14 }), ser(t, 0.21, 0.09, 0.6, h, { fs: 0.04, c: MI.van, mh: 0.09 }), rule(0.06, 0.22, 0.88, MI.ind2, 0.0012)];
      const bgp = () => grain(MI.ind);
      const contents = [bgp(), cap(t, 0.06, 0.09, 0.3, 'Contents', { c: MI.gold }), ser(t, 0.06, 0.15, 0.36, 'What is\ninside', { fs: 0.05, lh: 1.05, c: MI.van, mh: 0.3 })];
      ['About us', 'The players', 'Our season', 'Fees', 'Thank you'].forEach((s, i) => {
        const y = 0.12 + i * 0.15;
        contents.push(num(t, 0.48, y, 0.12, '0' + (i + 2), MI.gold, MI.van, { fs: 0.042, mh: 0.1 }), ser(t, 0.6, y + 0.02, 0.34, s, { fs: 0.026, c: MI.van, mh: 0.06 }), rule(0.48, y + 0.12, 0.46, MI.ind2, 0.001));
      });
      const about = [bgp(), ...head('02', 'About us'), ph(0.06, 0.27, 0.4, 0.62, { f: MI.ind2, look: { bw: 1, c: 0.12 } }),
        ser(t, 0.52, 0.27, 0.42, 'Four friends who met in the practice rooms and never stopped playing together.', { i: 1, fs: 0.026, lh: 1.25, c: MI.van, mh: 0.25 }),
        tx(t, 0.52, 0.52, 0.42, 'Founded in 2024, the quartet plays the classical repertoire beside new music, and brings concerts to schools, hospitals and village halls. Write here what makes your ensemble yours.', { fs: 0.0135, lh: 1.6, c: MI.van2, fit: 1, mh: 0.28 }),
        cap(t, 0.52, 0.85, 0.42, 'Prizes · residencies · recordings', { c: MI.gold })];
      const team = [bgp(), ...head('03', 'The players')];
      [['Name Surname', 'violin'], ['Name Surname', 'violin'], ['Name Surname', 'viola'], ['Your Name', 'cello']].forEach(([n, i2], i) => {
        const x = 0.06 + i * 0.225;
        team.push(ph(x, 0.27, 0.2, 0.42, { f: MI.ind2, look: { bw: 1, c: 0.12 } }), ser(t, x, 0.72, 0.2, n, { fs: 0.018, c: MI.van, mh: 0.04 }), cap(t, x, 0.77, 0.2, i2, { c: MI.gold }), tx(t, x, 0.8, 0.2, 'Studied in … · plays a … · loves …', { fs: 0.0115, lh: 1.5, c: MI.van2, fit: 1, mh: 0.1 }));
      });
      const tl = [bgp(), ...head('04', 'Our season'), rule(0.06, 0.55, 0.88, MI.gold, 0.0015)];
      [['Sep', 'Opening concert', 'Haydn, Bartók, Ravel'], ['Nov', 'School tour', 'Ten schools in ten days'], ['Jan', 'Residency', 'A week of open rehearsals'], ['Mar', 'New work', 'A première by a young composer'], ['Jun', 'Festival', 'Two evenings by the lake']].forEach(([m, a, b], i) => {
        const x = 0.06 + i * 0.175, up = i % 2 === 0;
        tl.push(circ(x + 0.01, 0.55, 0.016, A, { f: MI.gold }), dis(t, x, up ? 0.3 : 0.6, 0.17, m, { fs: 0.03, c: MI.van, mh: 0.07 }), ser(t, x, up ? 0.38 : 0.68, 0.16, a, { fs: 0.019, c: MI.van, mh: 0.05 }), tx(t, x, up ? 0.43 : 0.73, 0.16, b, { fs: 0.0125, lh: 1.5, c: MI.van2, fit: 1, mh: 0.08 }));
      });
      const fees = [bgp(), ...head('05', 'Fees')];
      [['Concert', '2 800', 'A full programme, two halves, travel included in the region'], ['School visit', '900', 'Two workshops of 45 minutes for up to 60 children'], ['Residency', '6 500', 'Five days: rehearsals, workshops and a closing concert']].forEach(([n, p, d], i) => {
        const x = 0.06 + i * 0.3, hi = i === 1;
        fees.push(box(x, 0.27, 0.27, 0.6, hi ? MI.van : MI.ind2), cap(t, x + 0.025, 0.31, 0.22, n, { c: hi ? MI.ind : MI.gold }),
          dis(t, x + 0.025, 0.36, 0.22, p, { fs: 0.05, c: hi ? MI.ind : MI.van, mh: 0.12 }), cap(t, x + 0.025, 0.5, 0.22, 'CHF', { c: hi ? MI.ind : MI.van2, b: 0 }),
          tx(t, x + 0.025, 0.56, 0.22, d, { fs: 0.0135, lh: 1.55, c: hi ? MI.ind : MI.van2, fit: 1, mh: 0.2 }));
      });
      const thanks = [bgp(), ph(0, 0, 0.45, 1, { f: MI.ind2, look: { bw: 1, c: 0.15 } }),
        ser(t, 0.52, 0.28, 0.42, 'Thank you', { i: 1, fs: 0.065, c: MI.van, mh: 0.15 }), rule(0.52, 0.47, 0.08, MI.gold, 0.002),
        tx(t, 0.52, 0.52, 0.42, 'quartet@email.com\n+41 00 000 00 00\nthelakequartet.com', { fs: 0.018, lh: 1.7, c: MI.van2 })];
      return [contents, about, team, tl, fees, thanks];
    } },
  ];

  // ======================= teaching =======================
  const teaching = [
    { k: 'ed2-brochure', cat: 'teach', label: 'Studio brochure, three pages', n: 2, make: () => {
      const t = T();
      return [grain(SG.sage),
        dis(t, 0.06, 0.05, 0.88, 'Cello\nstudio', { fs: 0.2, lh: 0.94, c: SG.deep, mh: 0.38 }),
        ph(0.4, 0.4, 0.54, 0.45, { mask: 'arch', f: SG.mid, ...COL }),
        tx(t, 0.06, 0.45, 0.3, 'Lessons for children and adults, beginners to advanced, in Lucerne and online.', { ff: 'playfair', fs: 0.018, lh: 1.5, c: SG.deep, fit: 1, mh: 0.15 }),
        cap(t, 0.06, 0.92, 0.5, 'Your Name · yourstudio.com', { c: SG.deep })];
    }, more: () => {
      const t = T();
      const p2 = [grain(SG.sage2), cap(t, 0.07, 0.05, 0.5, 'How we work', { c: SG.mid }), ser(t, 0.07, 0.08, 0.86, 'Three things\nevery lesson', { fs: 0.06, lh: 1.05, c: SG.deep, mh: 0.15 })];
      [['01', 'A beautiful sound', 'We start every lesson with the bow: long, slow notes until the cello rings.'], ['02', 'Music you love', 'Each student chooses one piece a term. Scales and studies serve that piece.'], ['03', 'Playing together', 'Duets in the lesson, a cello ensemble once a month, two concerts a year.']].forEach(([n, h, b], i) => {
        const y = 0.28 + i * 0.2;
        p2.push(num(t, 0.07, y, 0.22, n, SG.deep, SG.mid, { fs: 0.11, mh: 0.12 }), ser(t, 0.32, y + 0.01, 0.6, h, { fs: 0.03, c: SG.deep, mh: 0.045 }), tx(t, 0.32, y + 0.06, 0.6, b, { ff: 'cormorant', fs: 0.02, lh: 1.45, c: SG.deep, fit: 1, mh: 0.1 }), rule(0.07, y + 0.17, 0.86, SG.mid, 0.0008));
      });
      p2.push(ph(0.07, 0.88, 0.86, 0.08, { f: SG.mid, ...COL }));
      const p3 = [grain(SG.deep), cap(t, 0.07, 0.05, 0.5, 'Lessons and prices', { c: SG.sage }), ser(t, 0.07, 0.08, 0.86, 'Choose your lessons', { i: 1, fs: 0.05, c: SG.sage2, mh: 0.07 })];
      [['Trial lesson', '30 minutes', '40'], ['Weekly, 30 minutes', 'for children up to 10', '55'], ['Weekly, 45 minutes', 'the most chosen', '75'], ['Weekly, 60 minutes', 'advanced and adults', '95'], ['Chamber coaching', 'duo to quartet, per hour', '110']].forEach(([a, b, p], i) => {
        const y = 0.2 + i * 0.09;
        p3.push(ser(t, 0.07, y, 0.6, a, { fs: 0.026, c: SG.sage2, mh: 0.035 }), tx(t, 0.07, y + 0.035, 0.6, b, { ff: 'cormorant', i: 1, fs: 0.018, c: SG.sage }), ser(t, 0.65, y, 0.28, 'CHF ' + p, { fs: 0.026, c: SG.sage2, al: 'right', mh: 0.035 }), rule(0.07, y + 0.075, 0.86, SG.mid, 0.0008));
      });
      p3.push(cap(t, 0.07, 0.69, 0.4, 'Timetable', { c: SG.sage }), tx(t, 0.07, 0.72, 0.4, 'Monday to Thursday, 14.00–20.00\nSaturday, 9.00–13.00', { fs: 0.0145, lh: 1.6, c: SG.sage2 }),
        cap(t, 0.53, 0.69, 0.4, 'Contact', { c: SG.sage }), tx(t, 0.53, 0.72, 0.4, 'hello@yourstudio.com\n+41 00 000 00 00', { fs: 0.0145, lh: 1.6, c: SG.sage2 }),
        dis(t, 0.07, 0.84, 0.86, 'See you soon', { fs: 0.06, c: SG.sage, al: 'center', mh: 0.07 }));
      return [p2, p3];
    } },
    { k: 'ed2-welcome', cat: 'teach', label: 'Welcome pack for a new student, three pages', n: 2, make: () => {
      const t = T();
      return [grain(NV.beige),
        cap(t, 0.07, 0.05, 0.86, 'Welcome to the studio', { c: NV.teal, al: 'center', ls: 0.45 }),
        ser(t, 0.07, 0.09, 0.86, 'Dear Student Name,', { i: 1, fs: 0.045, c: NV.navy, mh: 0.06 }),
        tx(t, 0.07, 0.17, 0.86, 'I am so glad you are joining us. These pages tell you what to bring, how practice works at home and how we keep in touch. Keep them in your music bag, and bring your questions to the first lesson.\n\nLessons are on the same day and time each week. If you are ill, please tell me by the morning; we will find another time together.\n\nMost of all: enjoy it. The cello is a friend for life.', { ff: 'playfair', fs: 0.019, lh: 1.6, c: NV.ink, fit: 1, mh: 0.4 }),
        ser(t, 0.07, 0.6, 0.5, 'Your teacher', { i: 1, fs: 0.025, c: NV.navy }),
        ph(0.55, 0.62, 0.38, 0.3, { f: '#a7b8c1', ...COL }),
        cap(t, 0.07, 0.92, 0.4, 'Your Name · your number', { c: NV.teal, b: 0 })];
    }, more: () => {
      const t = T();
      const bring = [{ t: 'bg', c: '#f1ebe0', pat: '', a: 1 }, num(t, 0.07, 0.05, 0.2, '01', NV.teal, NV.sky, { fs: 0.11, mh: 0.11 }), ser(t, 0.3, 0.07, 0.63, 'What to bring', { fs: 0.05, c: NV.navy, mh: 0.06 })];
      ['Your cello, with the bow loosened in the case', 'Rosin and a soft cloth', 'A rock stop or endpin strap', 'A pencil (never a pen) for the music', 'This notebook and your music folder', 'Water, and a snack for long days'].forEach((s, i) => {
        const y = 0.22 + i * 0.075;
        bring.push(box(0.07, y + 0.003, 0.026, 0.0184, '', { lc: NV.navy, lw: 0.0012 }), tx(t, 0.12, y, 0.8, s, { ff: 'playfair', fs: 0.019, c: NV.ink }), rule(0.12, y + 0.05, 0.81, NV.line, 0.0008));
      });
      bring.push(box(0.07, 0.72, 0.86, 0.2, NV.navy), cap(t, 0.1, 0.745, 0.8, 'Good to know', { c: NV.sky }), tx(t, 0.1, 0.775, 0.8, 'Rent a cello for the first year: sizes change fast. Ask me before buying strings or a bow.', { ff: 'playfair', fs: 0.018, lh: 1.5, c: '#eef3f6', fit: 1, mh: 0.12 }));
      const agree = [{ t: 'bg', c: '#f1ebe0', pat: '', a: 1 }, num(t, 0.07, 0.05, 0.2, '02', NV.teal, NV.sky, { fs: 0.11, mh: 0.11 }), ser(t, 0.3, 0.07, 0.63, 'Our practice promise', { fs: 0.05, c: NV.navy, mh: 0.06 }),
        tx(t, 0.07, 0.2, 0.86, 'Little and often is better than a lot once a week. Together we agree:', { ff: 'cormorant', i: 1, fs: 0.021, c: NV.soft })];
      [['Days a week', '5'], ['Minutes a day', '20'], ['Best time of day', 'after school'], ['Who helps at home', 'Mum or Dad']].forEach(([a, b], i) => {
        const y = 0.27 + i * 0.09;
        agree.push(cap(t, 0.07, y + 0.01, 0.4, a, { c: NV.teal }), ser(t, 0.5, y, 0.43, b, { i: 1, fs: 0.03, c: NV.navy, al: 'right', mh: 0.04 }), rule(0.07, y + 0.06, 0.86, NV.line, 0.0009));
      });
      agree.push(rule(0.07, 0.82, 0.36, NV.navy, 0.0009), cap(t, 0.07, 0.83, 0.36, 'Student', { b: 0, c: NV.soft }), rule(0.57, 0.82, 0.36, NV.navy, 0.0009), cap(t, 0.57, 0.83, 0.36, 'Teacher', { b: 0, c: NV.soft, al: 'right' }));
      return [bring, agree];
    } },
    { k: 'ed2-term', cat: 'teach', label: 'Term at a glance', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f6f3ed', pat: '', a: 1 }, cap(t, 0.07, 0.045, 0.5, 'Cello studio', { c: OX.ox }), cap(t, 0.5, 0.045, 0.43, 'Autumn term', { al: 'right', c: OX.ox }),
        ser(t, 0.07, 0.075, 0.86, 'The term\nat a glance', { fs: 0.072, lh: 1.02, c: OX.ink, mh: 0.18 })];
      [['Sep', 'Lessons begin · new pieces chosen'], ['Oct', 'Autumn holidays · two weeks, no lessons'], ['Nov', 'Studio concert · Saturday 21st, 4 pm'], ['Dec', 'Exams · Christmas play-along · last lesson on the 18th']].forEach(([m, b], i) => {
        const y = 0.3 + i * 0.15;
        out.push(dis(t, 0.07, y, 0.3, m, { fs: 0.085, c: i % 2 ? OX.ox2 : OX.ox, mh: 0.1, lh: 0.95 }), tx(t, 0.38, y + 0.025, 0.55, b, { ff: 'playfair', fs: 0.021, lh: 1.4, c: OX.ink, fit: 1, mh: 0.08 }), rule(0.07, y + 0.13, 0.86, OX.cream2, 0.001));
      });
      out.push(box(0.07, 0.9, 0.86, 0.05, OX.ox), cap(t, 0.1, 0.913, 0.8, 'Questions? Write to me any time · hello@yourstudio.com', { al: 'center', c: OX.cream }));
      return out;
    } },
    { k: 'ed2-steps', cat: 'teach', label: 'A lesson in three steps', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f6f0e1', pat: '', a: 1 }, cap(t, 0.07, 0.045, 0.86, 'Lesson plan', { c: MI.ind2, al: 'center', ls: 0.45 }),
        ser(t, 0.07, 0.075, 0.86, 'Today’s lesson', { i: 1, fs: 0.06, c: MI.ind, al: 'center', mh: 0.07 }),
        tx(t, 0.07, 0.15, 0.86, 'Student · date · piece', { ff: 'cormorant', fs: 0.02, al: 'center', c: '#6b6a7f' })];
      [['01', 'Warm up', 'Open strings, long bows, a scale in two octaves'], ['02', 'The piece', 'Bars 1–16 slowly, then the shift in bar 9 alone'], ['03', 'Play it through', 'Once for fun, once for the recording']].forEach(([n, h, b], i) => {
        const y = 0.22 + i * 0.22;
        out.push(num(t, 0.07, y, 0.3, n, MI.ind, MI.gold, { fs: 0.15, mh: 0.15 }), ser(t, 0.38, y + 0.025, 0.55, h, { fs: 0.034, c: MI.ind, mh: 0.05 }), tx(t, 0.38, y + 0.08, 0.55, b, { fs: 0.014, lh: 1.5, c: '#4d4c63', fit: 1, mh: 0.05 }), ...lines(0.38, y + 0.145, 0.55, 2, 0.03, MI.van2));
      });
      out.push(box(0.07, 0.88, 0.86, 0.07, MI.ind), cap(t, 0.1, 0.9, 0.8, 'At home this week: 15 minutes a day, step 02 first', { al: 'center', c: MI.van }));
      return out;
    } },
    { k: 'ed2-newsletter', cat: 'teach', label: 'Studio newsletter for parents', make: () => {
      const t = T();
      return [grain('#f6f4ef'),
        dis(t, 0.06, 0.035, 0.88, 'The Studio', { fs: 0.11, c: NV.navy, al: 'center', mh: 0.1 }),
        rule(0.06, 0.14, 0.88, NV.navy, 0.0015), cap(t, 0.06, 0.148, 0.3, 'Nº 12', { c: NV.navy }), cap(t, 0.35, 0.148, 0.3, 'News for parents', { al: 'center', c: NV.navy }), cap(t, 0.64, 0.148, 0.3, 'November', { al: 'right', c: NV.navy }), rule(0.06, 0.172, 0.88, NV.navy, 0.0008),
        ph(0.06, 0.19, 0.55, 0.36, { f: '#a7b8c1', ...COL }),
        ser(t, 0.65, 0.19, 0.29, 'Our first cello ensemble', { fs: 0.032, lh: 1.1, c: NV.navy, mh: 0.12 }),
        tx(t, 0.65, 0.32, 0.29, 'Eleven cellists, aged seven to sixteen, played together for the first time. Write here what happened and who did what.', { ff: 'playfair', fs: 0.0145, lh: 1.55, c: NV.ink, fit: 1, mh: 0.23 }),
        rule(0.06, 0.575, 0.88, NV.line, 0.001),
        cap(t, 0.06, 0.595, 0.27, 'Dates', { c: NV.teal }), tx(t, 0.06, 0.625, 0.27, '21 Nov · studio concert\n4 Dec · exams\n18 Dec · last lesson', { fs: 0.0135, lh: 1.7, c: NV.ink }),
        vrule(0.355, 0.6, 0.28, NV.line),
        cap(t, 0.38, 0.595, 0.26, 'Practice tip', { c: NV.teal }), tx(t, 0.38, 0.625, 0.26, 'Five minutes before dinner counts. Short and often beats long and rare.', { ff: 'cormorant', i: 1, fs: 0.019, lh: 1.4, c: NV.ink, fit: 1, mh: 0.2 }),
        vrule(0.665, 0.6, 0.28, NV.line),
        cap(t, 0.69, 0.595, 0.25, 'Star of the month', { c: NV.teal }), ph(0.69, 0.625, 0.25, 0.17, { mask: 'circle', f: '#a7b8c1', ...COL }), ser(t, 0.69, 0.8, 0.25, 'Student Name', { fs: 0.02, al: 'center', c: NV.navy }),
        box(0.06, 0.9, 0.88, 0.055, NV.navy), cap(t, 0.08, 0.917, 0.84, 'hello@yourstudio.com · yourstudio.com', { al: 'center', c: NV.sky })];
    } },
  ];

  // ======================= practice =======================
  const practice = [
    { k: 'ed2-week', cat: 'practice', label: 'Practice week, big day numbers', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f7f5f0', pat: '', a: 1 }, cap(t, 0.07, 0.04, 0.5, 'Practice week', { c: NV.teal }), cap(t, 0.5, 0.04, 0.43, 'Week of ……', { al: 'right', c: NV.teal, b: 0 }),
        ser(t, 0.07, 0.065, 0.86, 'This week I will', { i: 1, fs: 0.042, c: NV.navy, mh: 0.05 }), ...lines(0.07, 0.15, 0.86, 2, 0.032, NV.line)];
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => {
        const y = 0.22 + i * 0.1;
        out.push(num(t, 0.07, y, 0.14, String(i + 1).padStart(2, '0'), NV.navy, NV.sky, { fs: 0.06, mh: 0.06 }), cap(t, 0.07, y + 0.06, 0.12, d, { c: NV.teal }),
          ...lines(0.22, y + 0.03, 0.56, 2, 0.032, NV.line), box(0.81, y + 0.012, 0.12, 0.05, '', { lc: NV.line, lw: 0.0009 }), cap(t, 0.81, y + 0.066, 0.12, 'minutes', { al: 'center', b: 0, c: NV.soft, fs: 0.0078 }));
      });
      return out;
    } },
    { k: 'ed2-year', cat: 'practice', label: 'Goals for the year, four seasons', make: () => {
      const t = T(), out = [grain(SG.sage2), dis(t, 0.06, 0.04, 0.88, '2027', { fs: 0.2, c: SG.deep, al: 'center', mh: 0.17, lh: 0.9 }),
        cap(t, 0.06, 0.205, 0.88, 'My year with the cello', { al: 'center', c: SG.mid, ls: 0.45 })];
      [['01', 'Winter', 'A new étude book'], ['02', 'Spring', 'Play in the studio concert'], ['03', 'Summer', 'Orchestra camp'], ['04', 'Autumn', 'Grade 5 exam']].forEach(([n, s, g], i) => {
        const x = i % 2 ? 0.52 : 0.06, y = 0.26 + Math.floor(i / 2) * 0.35;
        out.push(box(x, y, 0.42, 0.32, i === 0 || i === 3 ? SG.sage : '#eef1ea'), num(t, x + 0.03, y + 0.02, 0.2, n, SG.deep, SG.mid, { fs: 0.075, mh: 0.08 }), cap(t, x + 0.24, y + 0.035, 0.15, s, { c: SG.deep, al: 'right' }),
          ser(t, x + 0.03, y + 0.11, 0.36, g, { i: 1, fs: 0.025, c: SG.deep, mh: 0.07 }), ...lines(x + 0.03, y + 0.2, 0.36, 3, 0.035, SG.mid));
      });
      return out;
    } },
    { k: 'ed2-audition', cat: 'practice', label: 'Audition preparation, two pages', n: 1, make: () => {
      const t = T(), out = [grain(BN.blk), cap(t, 0.07, 0.045, 0.5, 'Audition', { c: BN.bone2 }), cap(t, 0.5, 0.045, 0.43, 'Orchestra · conservatoire · competition', { al: 'right', c: BN.grey, b: 0 }),
        dis(t, 0.06, 0.07, 0.88, '30 days', { fs: 0.2, c: BN.bone, mh: 0.17 }),
        tx(t, 0.07, 0.26, 0.86, 'One square a day. A cross when you practised the list, a circle when you played it for someone.', { ff: 'playfair', fs: 0.017, lh: 1.5, c: BN.bone2, fit: 1, mh: 0.06 })];
      for (let i = 0; i < 30; i++) {
        const x = 0.07 + (i % 6) * 0.145, y = 0.34 + Math.floor(i / 6) * 0.105;
        out.push(box(x, y, 0.12, 0.085, '', { lc: BN.grey, lw: 0.0009 }), tx(t, x + 0.008, y + 0.004, 0.06, String(30 - i), { ff: 'anton', fs: 0.016, c: i === 29 ? '#d9534f' : BN.bone }));
      }
      out.push(cap(t, 0.07, 0.885, 0.86, 'The day · …………  · the place · …………', { al: 'center', c: BN.bone2, b: 0 }));
      return out;
    }, more: () => {
      const t = T(), out = [{ t: 'bg', c: '#eeeae2', pat: '', a: 1 }, dis(t, 0.06, 0.045, 0.88, 'The list', { fs: 0.085, c: BN.blk, mh: 0.08 }), cap(t, 0.06, 0.14, 0.88, 'Each piece and excerpt, how it goes, what is left', { c: BN.grey })];
      for (let i = 0; i < 6; i++) {
        const y = 0.19 + i * 0.12;
        out.push(num(t, 0.06, y, 0.1, String(i + 1).padStart(2, '0'), BN.blk, BN.grey, { fs: 0.045, mh: 0.05 }), rule(0.18, y + 0.035, 0.5, BN.bone2, 0.0009), cap(t, 0.18, y + 0.045, 0.5, 'Piece or excerpt', { b: 0, c: BN.grey, fs: 0.0078 }),
          ...[0, 1, 2, 3, 4].map((k) => circ(0.73 + k * 0.045, y + 0.025, 0.03, 1.414, { lc: BN.blk, lw: 0.0009 })), rule(0.06, y + 0.1, 0.88, BN.bone2, 0.0008));
      }
      out.push(cap(t, 0.71, 0.165, 0.23, 'Ready? fill a circle', { c: BN.grey, b: 0, fs: 0.0078, al: 'center' }), box(0.06, 0.9, 0.88, 0.055, BN.blk), cap(t, 0.08, 0.918, 0.84, 'On the day: sleep, eat, warm up slowly, breathe', { al: 'center', c: BN.bone }));
      return [out];
    } },
    { k: 'ed2-notebookcover', cat: 'practice', label: 'Practice notebook cover, stripes', make: () => {
      const t = T();
      return [grain(NV.navy),
        ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(0.06 + i * 0.13, 0.06, 0.09, 0.56, i % 2 ? NV.teal : NV.sky)),
        dis(t, 0.06, 0.66, 0.88, 'Practice', { fs: 0.17, c: NV.beige, mh: 0.15 }),
        ser(t, 0.06, 0.82, 0.6, 'notes, goals and little victories', { i: 1, fs: 0.024, c: NV.sky }),
        cap(t, 0.06, 0.92, 0.5, 'Your Name', { c: NV.beige }), cap(t, 0.5, 0.92, 0.44, '2026 — 2027', { al: 'right', c: NV.sky })];
    } },
    { k: 'ed2-repertoire', cat: 'practice', label: 'Repertoire, piece by piece', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f6f3ed', pat: '', a: 1 }, ser(t, 0.07, 0.05, 0.6, 'Repertoire', { fs: 0.07, c: OX.ink, mh: 0.08 }), cap(t, 0.65, 0.075, 0.28, 'Learning · ready · performed', { al: 'right', c: OX.ox, b: 0, fs: 0.0085 }), rule(0.07, 0.14, 0.86, OX.ink, 0.0015)];
      ['Composer', 'Piece', 'Started', 'Status'].forEach((h, i) => out.push(cap(t, [0.07, 0.3, 0.68, 0.8][i], 0.155, [0.22, 0.36, 0.12, 0.13][i], h, { c: OX.ox, al: i === 3 ? 'right' : 'left' })));
      for (let i = 0; i < 14; i++) { const y = 0.21 + i * 0.05; out.push(rule(0.07, y + 0.035, 0.86, OX.cream2, 0.0008), ...[0, 1, 2].map((k) => circ(0.86 + k * 0.025, y + 0.02, 0.015, 1.414, { lc: OX.ox, lw: 0.0008 }))); }
      out.push(tx(t, 0.07, 0.212, 0.22, 'Fauré', { ff: 'playfair', fs: 0.017, c: OX.ink }), tx(t, 0.3, 0.212, 0.36, 'Élégie, Op. 24', { ff: 'cormorant', i: 1, fs: 0.019, c: OX.ink }), tx(t, 0.68, 0.214, 0.12, 'Sep', { fs: 0.013, c: OX.soft }));
      return out;
    } },
  ];

  // ======================= books =======================
  const books = [
    { k: 'ed2-chapter', cat: 'books', label: 'Method book chapter, four pages', n: 3, make: () => {
      const t = T();
      return [grain(NV.beige),
        num(t, 0.06, 0.05, 0.6, '03', NV.teal, NV.sky, { fs: 0.36, lh: 0.85, mh: 0.3 }),
        cap(t, 0.06, 0.37, 0.4, 'Chapter three', { c: NV.teal }),
        ser(t, 0.06, 0.4, 0.88, 'The fourth\nposition', { fs: 0.09, lh: 1, c: NV.navy, mh: 0.22 }),
        tx(t, 0.06, 0.63, 0.5, 'In this chapter: finding fourth position with the thumb, the first shifts from first position, and three short pieces that use them.', { ff: 'playfair', fs: 0.018, lh: 1.55, c: NV.ink, fit: 1, mh: 0.15 }),
        ph(0.6, 0.6, 0.34, 0.34, { mask: 'arch', f: '#a7b8c1', ...COL }),
        rule(0.06, 0.9, 0.48, NV.navy, 0.001), cap(t, 0.06, 0.915, 0.48, 'Cello method · book two', { c: NV.soft, b: 0 })];
    }, more: () => {
      const t = T();
      // engraved exercises (bass clef, 4/4): each bar adds up to four beats
      const ex1 = { clef: 'bass', key: 0, time: '4/4', ws: 46, notes: [{ p: 'A3', d: 'h', lab: '0' }, { p: 'E4', d: 'h', lab: '1' }, { bar: '|' }, { p: 'F4', d: 'h', lab: '2' }, { p: 'E4', d: 'h', lab: '1' }, { bar: '|' }, { p: 'G4', d: 'q', lab: '4' }, { p: 'F4', d: 'q', lab: '2' }, { p: 'E4', d: 'q', lab: '1' }, { p: 'F4', d: 'q', lab: '2' }, { bar: '|' }, { p: 'E4', d: 'w', lab: '1' }, { bar: '|.' }] };
      const ex2 = { clef: 'bass', key: 1, time: '3/4', ws: 46, notes: [{ p: 'G3', d: 'q' }, { p: 'A3', d: 'q' }, { p: 'B3', d: 'q' }, { bar: '|' }, { p: 'D4', d: 'h', dot: 1 }, { bar: '|' }, { p: 'C4', d: 'q' }, { p: 'B3', d: 'q' }, { p: 'A3', d: 'q' }, { bar: '|' }, { p: 'G3', d: 'h', dot: 1 }, { bar: '|.' }] };
      const lesson = [grain('#f7f4ee'), cap(t, 0.07, 0.04, 0.5, '3.1 · Finding the position', { c: NV.teal }), cap(t, 0.5, 0.04, 0.43, 'Chapter three', { al: 'right', c: NV.soft, b: 0 }), rule(0.07, 0.065, 0.86, NV.line, 0.0009),
        ser(t, 0.07, 0.09, 0.86, 'Your thumb finds the neck’s heel', { fs: 0.036, c: NV.navy, mh: 0.06 }),
        tx(t, 0.07, 0.16, 0.5, 'Slide the whole hand up the string until the thumb rests where the neck meets the body. The first finger now plays the note a fifth above the open string: on the A string, E.', { ff: 'playfair', fs: 0.0158, lh: 1.6, c: NV.ink, fit: 1, mh: 0.2 }),
        ph(0.62, 0.16, 0.31, 0.22, { f: '#a7b8c1', ...COL }), cap(t, 0.62, 0.39, 0.31, 'The hand in fourth position', { b: 0, c: NV.soft, fs: 0.0085 }),
        cap(t, 0.07, 0.425, 0.86, 'Exercise 1 · from the open A to fourth position, slowly', { c: NV.teal }),
        musAt(0.5, 0.515, 0.86, ex1, { f: NV.ink }),
        cap(t, 0.07, 0.6, 0.86, 'Exercise 2 · a little waltz in G major', { c: NV.teal }),
        musAt(0.5, 0.68, 0.86, ex2, { f: NV.ink }),
        box(0.07, 0.76, 0.86, 0.15, NV.navy), cap(t, 0.1, 0.78, 0.8, 'Remember', { c: NV.sky }),
        tx(t, 0.1, 0.81, 0.8, 'Shift on the finger you leave with, lightly, and let the arm carry the hand. Listen for the note before you arrive.', { ff: 'playfair', fs: 0.0165, lh: 1.5, c: '#eef3f6', fit: 1, mh: 0.09 })];
      const tech = [grain('#f7f4ee'), cap(t, 0.07, 0.04, 0.5, '3.2 · Shifting', { c: NV.teal }), rule(0.07, 0.065, 0.86, NV.line, 0.0009),
        ser(t, 0.07, 0.09, 0.86, 'Three ways to shift', { fs: 0.036, c: NV.navy, mh: 0.06 })];
      [['01', 'On the same finger', 'Leave and arrive with the same finger: the easiest and the most singing.'], ['02', 'To a higher finger', 'Slide on the old finger, then put the new one down.'], ['03', 'To a lower finger', 'Slide on the new finger, quietly, almost unheard.']].forEach(([n, h, b], i) => {
        const y = 0.18 + i * 0.22;
        tech.push(num(t, 0.07, y, 0.22, n, NV.teal, NV.sky, { fs: 0.11, mh: 0.11 }), ser(t, 0.31, y + 0.01, 0.62, h, { fs: 0.026, c: NV.navy, mh: 0.04 }), tx(t, 0.31, y + 0.055, 0.62, b, { ff: 'playfair', fs: 0.0158, lh: 1.55, c: NV.ink, fit: 1, mh: 0.08 }), ...lines(0.31, y + 0.14, 0.62, 2, 0.028, NV.line));
      });
      tech.push(cap(t, 0.07, 0.86, 0.86, 'Write your own fingering above each shift in the pieces on the next pages.', { al: 'center', c: NV.soft, b: 0 }));
      const quiz = [grain(NV.navy), cap(t, 0.07, 0.05, 0.86, 'End of chapter three', { c: NV.sky, al: 'center', ls: 0.45 }), ser(t, 0.07, 0.085, 0.86, 'What have you learned?', { i: 1, fs: 0.05, c: NV.beige, al: 'center', mh: 0.07 })];
      ['Where does your thumb rest in fourth position?', 'Which note does the first finger play on the D string in fourth position?', 'Name the three ways to shift.', 'Which piece in this chapter did you like best, and why?'].forEach((q, i) => {
        const y = 0.2 + i * 0.17;
        quiz.push(num(t, 0.07, y, 0.1, String(i + 1), NV.sky, '#ffffff', { fs: 0.05, mh: 0.05 }), tx(t, 0.17, y + 0.005, 0.76, q, { ff: 'playfair', fs: 0.019, lh: 1.4, c: NV.beige, fit: 1, mh: 0.06 }), ...lines(0.17, y + 0.085, 0.76, 2, 0.035, NV.teal));
      });
      quiz.push(cap(t, 0.07, 0.9, 0.86, 'Answers: thumb at the heel of the neck · A · same finger, higher finger, lower finger', { al: 'center', c: '#7f9cad', b: 0, fs: 0.0082 }));
      return [lesson, tech, quiz];
    } },
    { k: 'ed2-bookcover', cat: 'books', label: 'Method book cover', make: () => {
      const t = T();
      return [grain(OX.cream),
        box(0, 0, 1, 0.58, OX.ox),
        stripes(0.1, 0.06, 0.8, 0.46, { f: OX.ox2, look: WARM.look }),
        cap(t, 0.07, 0.62, 0.5, 'Book one', { c: OX.ox }), cap(t, 0.5, 0.62, 0.43, 'For the young cellist', { al: 'right', c: OX.ox }),
        ser(t, 0.06, 0.65, 0.88, 'First Steps', { fs: 0.12, c: OX.ink, mh: 0.12 }),
        tx(t, 0.07, 0.79, 0.86, 'on the cello', { ff: 'cormorant', i: 1, fs: 0.04, c: OX.soft }),
        rule(0.07, 0.88, 0.86, OX.ox, 0.0012),
        cap(t, 0.07, 0.9, 0.6, 'Your Name', { c: OX.ink }), cap(t, 0.6, 0.9, 0.33, 'With pieces to play together', { al: 'right', c: OX.soft, b: 0 })];
    } },
    { k: 'ed2-etudes', cat: 'books', label: 'Book of études, photo in a letter', make: () => {
      const t = T();
      return [grain(BN.bone),
        letter(0.04, 0.03, 0.92, 0.62, 'É', { f: '#a8a196', look: { bw: 1, c: 0.15 }, subj: 0 }),
        dis(t, 0.06, 0.67, 0.88, 'Études', { fs: 0.17, c: BN.blk, al: 'center', mh: 0.15 }),
        cap(t, 0.06, 0.83, 0.88, 'Twenty-four studies for the cello · in all the keys', { al: 'center', c: BN.grey, ls: 0.3 }),
        rule(0.4, 0.88, 0.2, BN.blk, 0.0012), cap(t, 0.06, 0.9, 0.88, 'Your Name', { al: 'center', c: BN.blk })];
    } },
    { k: 'ed2-contents', cat: 'books', label: 'Table of contents', make: () => {
      const t = T(), out = [grain('#f6f3ec'), cap(t, 0.07, 0.05, 0.5, 'Contents', { c: OX.ox }), ser(t, 0.07, 0.08, 0.86, 'In this book', { i: 1, fs: 0.06, c: OX.ink, mh: 0.07 }), rule(0.07, 0.17, 0.86, OX.ink, 0.0015)];
      [['01', 'Holding the cello and the bow', '4'], ['02', 'Open strings and long bows', '10'], ['03', 'The first finger patterns', '18'], ['04', 'Fourth position', '28'], ['05', 'Playing in the key of G', '38'], ['06', 'Pieces to play together', '46'], ['07', 'Scales and arpeggios', '58']].forEach(([n, h, p], i) => {
        const y = 0.2 + i * 0.095;
        out.push(num(t, 0.07, y, 0.13, n, OX.ox, OX.ox2, { fs: 0.05, mh: 0.06 }), ser(t, 0.21, y + 0.012, 0.6, h, { fs: 0.023, c: OX.ink, mh: 0.04 }), tx(t, 0.83, y + 0.014, 0.1, p, { ff: 'playfair', fs: 0.02, al: 'right', c: OX.soft }), rule(0.21, y + 0.07, 0.72, OX.cream2, 0.0008));
      });
      return out;
    } },
    { k: 'ed2-songbook', cat: 'books', label: 'Songbook page with music', make: () => {
      const t = T();
      // a folk tune in D major, 4/4, two bars a line; each bar four beats
      const tune1 = { clef: 'bass', key: 2, time: '4/4', ws: 46, notes: [{ p: 'D3', d: 'q' }, { p: 'F#3', d: 'q' }, { p: 'A3', d: 'q' }, { p: 'F#3', d: 'q' }, { bar: '|' }, { p: 'G3', d: 'q' }, { p: 'B3', d: 'q' }, { p: 'A3', d: 'h' }, { bar: '|' }, { p: 'F#3', d: 'q' }, { p: 'E3', d: 'q' }, { p: 'D3', d: 'q' }, { p: 'E3', d: 'q' }, { bar: '|' }, { p: 'F#3', d: 'h', dot: 1 }, { r: 'q' }, { bar: '|' }] };
      const tune2 = { clef: 'bass', key: 2, time: '4/4', ws: 46, notes: [{ p: 'D3', d: 'q' }, { p: 'F#3', d: 'q' }, { p: 'A3', d: 'q' }, { p: 'F#3', d: 'q' }, { bar: '|' }, { p: 'G3', d: 'q' }, { p: 'B3', d: 'q' }, { p: 'A3', d: 'h' }, { bar: '|' }, { p: 'G3', d: 'q' }, { p: 'E3', d: 'q' }, { p: 'F#3', d: 'q' }, { p: 'E3', d: 'q' }, { bar: '|' }, { p: 'D3', d: 'w' }, { bar: '|.' }] };
      return [grain('#f7f3ea'),
        num(t, 0.07, 0.05, 0.2, '12', SG.deep, SG.mid, { fs: 0.1, mh: 0.1 }),
        ser(t, 0.27, 0.065, 0.66, 'Evening by the river', { fs: 0.042, c: SG.deep, mh: 0.06 }),
        tx(t, 0.27, 0.125, 0.66, 'A folk tune in D major · first position · play it gently', { ff: 'cormorant', i: 1, fs: 0.019, c: SG.mid }),
        musAt(0.5, 0.27, 0.86, tune1, { f: SG.deep }),
        musAt(0.5, 0.43, 0.86, tune2, { f: SG.deep }),
        rule(0.07, 0.54, 0.86, SG.mid, 0.0008),
        cap(t, 0.07, 0.56, 0.4, 'Play it', { c: SG.deep }),
        tx(t, 0.07, 0.59, 0.4, 'First with the bow alone on open strings, saying the rhythm. Then with the left hand. Then sing it while you play.', { ff: 'playfair', fs: 0.0158, lh: 1.6, c: SG.deep, fit: 1, mh: 0.2 }),
        ph(0.53, 0.56, 0.4, 0.28, { f: SG.mid, ...COL }),
        cap(t, 0.07, 0.92, 0.86, 'Traditional · arranged by Your Name', { al: 'center', c: SG.mid, b: 0 })];
    } },
    { k: 'ed2-backcover', cat: 'books', label: 'Back cover with the blurb', make: () => {
      const t = T();
      return [grain(OX.ox),
        ser(t, 0.1, 0.12, 0.8, '“A book that makes a beginner sound like a cellist from the first week.”', { i: 1, fs: 0.036, lh: 1.3, c: OX.cream, al: 'center', mh: 0.2 }),
        cap(t, 0.1, 0.34, 0.8, '— a teacher who used it', { al: 'center', c: OX.cream2, b: 0 }),
        rule(0.44, 0.4, 0.12, OX.cream2, 0.0012),
        tx(t, 0.14, 0.44, 0.72, 'Forty short pieces and exercises, each on one page, taking the young cellist from the open strings to the first shifts. Duets with the teacher, songs to sing, and a page of praise at the end of every chapter.', { ff: 'cormorant', fs: 0.021, lh: 1.55, al: 'center', c: OX.cream, fit: 1, mh: 0.22 }),
        ph(0.39, 0.67, 0.22, 0.156, { mask: 'circle', f: OX.ox2, look: WARM.look }),
        cap(t, 0.1, 0.835, 0.8, 'About the author · Your Name teaches the cello in Lucerne', { al: 'center', c: OX.cream2, b: 0, fs: 0.0088 }),
        box(0.72, 0.88, 0.2, 0.08, '#ffffff'), ...barcode(t, 0.735, 0.888, 0.17, 0.045, '#161616', 'bc', '9 780000 000002')];
    } },
  ];

  // ======================= games and cards =======================
  const cards = [
    { k: 'ed2-postcards', cat: 'games', label: 'Postcards, four to a page', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
      const fams = [[OX.ox, OX.cream, 'Thank you'], [NV.navy, NV.sky, 'Bravo'], [SG.deep, SG.sage2, 'Encore'], [MI.ind, MI.van, 'With love']];
      fams.forEach(([bgc, fg, w], i) => {
        const x = 0.05 + (i % 2) * 0.46, y = 0.05 + Math.floor(i / 2) * 0.46;
        out.push(box(x, y, 0.44, 0.44, bgc), ph(x + 0.03, y + 0.025, 0.38, 0.24, { f: fg, look: { bw: 1, c: 0.1 } }),
          ser(t, x + 0.03, y + 0.29, 0.38, w, { i: 1, fs: 0.05, c: fg, al: 'center', mh: 0.07 }), cap(t, x + 0.03, y + 0.395, 0.38, 'from Your Name', { al: 'center', c: fg, b: 0 }));
      });
      out.push(cap(t, 0.05, 0.965, 0.9, 'Cut along the edges · write on the back', { al: 'center', b: 0, c: '#9a948c', fs: 0.008 }));
      return out;
    } },
    { k: 'ed2-bookmarks', cat: 'games', label: 'Bookmarks with practice words', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
      [[NV.navy, NV.sky, 'Slow is fast'], [OX.ox, OX.cream, 'Listen first'], [SG.deep, SG.sage, 'Breathe with the bow'], [BN.blk, BN.bone, 'Play it again, gladly']].forEach(([bgc, fg, w], i) => {
        const x = 0.06 + i * 0.225;
        out.push(box(x, 0.06, 0.19, 0.88, bgc), circ(x + 0.095, 0.11, 0.03, 1.414, { lc: fg, lw: 0.0012 }),
          vt(t, x + 0.095, 0.48, 0.6, w, { ff: 'playfair', i: 1, fs: 0.05, c: fg, fit: 1, mh: 0.075 }),
          cap(t, x + 0.01, 0.88, 0.17, 'Practice', { al: 'center', c: fg, ls: 0.4 }));
      });
      return out;
    } },
    { k: 'ed2-greeting', cat: 'games', label: 'Greeting card to fold', make: () => {
      const t = T();
      return [{ t: 'bg', c: '#ffffff', pat: '', a: 1 },
        box(0, 0.5, 1, 0.5, MI.ind),
        { ...tx(t, 0.1, 0.2, 0.8, 'With the warmest wishes, and music for the year ahead.', { ff: 'cormorant', i: 1, fs: 0.026, lh: 1.5, al: 'center', c: '#4d4c63', fit: 1, mh: 0.12 }), rot: Math.PI },
        { ...tx(t, 0.1, 0.36, 0.8, 'Your Name', { ff: 'playfair', fs: 0.022, al: 'center', c: MI.ind }), rot: Math.PI },
        rule(0.44, 0.735, 0.12, MI.gold, 0.0015),
        ser(t, 0.08, 0.76, 0.84, 'Happy birthday', { i: 1, fs: 0.07, c: MI.van, al: 'center', mh: 0.08 }),
        cap(t, 0.08, 0.86, 0.84, 'and many more allegros', { al: 'center', c: MI.gold }),
        rule(0.02, 0.5, 0.96, '#d9d6cf', 0.0005), cap(t, 0.02, 0.505, 0.3, 'fold', { b: 0, c: '#b0aca4', fs: 0.007 })];
    } },
  ];

  // ======================= for sharing =======================
  const social = [
    { k: 'ed2-post-letter', cat: 'social', shape: 'post', label: 'Giant letter, the player in front', make: () => {
      const t = TS('post');
      return [grain(NV.sky),
        letter(0.04, 0.04, 0.92, 0.72, 'J', { f: '#8fa9b8', look: { bw: 1, c: 0.12 } }),
        dis(t, 0.06, 0.76, 0.88, 'Jazz for cello', { fs: 0.09, c: NV.navy, al: 'center', mh: 0.1 }),
        cap(t, 0.06, 0.885, 0.88, 'Thursday · 9 pm · the club downstairs', { al: 'center', c: NV.navy, fs: 0.014 })];
    } },
    { k: 'ed2-story-spot', cat: 'social', shape: 'story', label: 'Spotlight story', make: () => {
      const t = TS('story');
      return [grain(MI.ind),
        beam(0.02, -0.03, 0.42, 0.55, 0.55, 1.778), beam(0.98, -0.03, 0.58, 0.55, 0.55, 1.778),
        ph(0.2, 0.2, 0.6, 0.45, { mask: 'arch', f: MI.ind2, look: { bw: 1, c: 0.15 } }),
        cap(t, 0.08, 0.07, 0.84, 'Tonight', { al: 'center', c: MI.gold, fs: 0.016, ls: 0.6 }),
        ser(t, 0.06, 0.68, 0.88, 'Live on stage', { i: 1, fs: 0.09, c: MI.van, al: 'center', mh: 0.08 }),
        cap(t, 0.08, 0.78, 0.84, 'Your Name · solo cello', { al: 'center', c: MI.van2, fs: 0.016 }),
        cap(t, 0.08, 0.9, 0.84, '8 pm · link in bio', { al: 'center', c: MI.van, fs: 0.016 })];
    } },
    { k: 'ed2-sq-tips', cat: 'social', shape: 'sq', label: 'Three tips, numbered', make: () => {
      const t = TS('sq'), out = [grain(SG.sage2), cap(t, 0.08, 0.07, 0.6, 'Practice tips', { c: SG.mid, fs: 0.016 }), ser(t, 0.08, 0.1, 0.84, 'Before you play', { i: 1, fs: 0.07, c: SG.deep, mh: 0.1 })];
      [['01', 'Tune slowly, listening to each string ring.'], ['02', 'One long bow on each string, as quiet as you can.'], ['03', 'Choose one bar to make beautiful today.']].forEach(([n, s], i) => {
        const y = 0.3 + i * 0.2;
        out.push(num(t, 0.08, y, 0.2, n, SG.deep, SG.mid, { fs: 0.11, mh: 0.12 }), tx(t, 0.3, y + 0.025, 0.62, s, { ff: 'playfair', fs: 0.03, lh: 1.3, c: SG.deep, fit: 1, mh: 0.12 }));
      });
      out.push(cap(t, 0.08, 0.91, 0.84, '@yourstudio', { al: 'right', c: SG.mid, fs: 0.014 }));
      return out;
    } },
    { k: 'ed2-carousel', cat: 'social', shape: 'post', label: 'Carousel, three slides', n: 2, make: () => {
      const t = TS('post');
      return [grain(OX.ox), ph(0.08, 0.08, 0.84, 0.5, { f: OX.ox2, look: WARM.look }),
        num(t, 0.08, 0.6, 0.4, '1/3', OX.cream, OX.cream2, { fs: 0.06, mh: 0.06 }),
        ser(t, 0.08, 0.67, 0.84, 'How I learn a new piece', { fs: 0.07, lh: 1.05, c: OX.cream, mh: 0.17 }),
        cap(t, 0.08, 0.9, 0.84, 'Swipe →', { al: 'right', c: OX.cream2, fs: 0.014 })];
    }, more: () => {
      const t = TS('post');
      const slide = (n, h, b) => [grain(OX.cream), num(t, 0.08, 0.08, 0.5, n, OX.ox, OX.ox2, { fs: 0.2, mh: 0.2 }), ser(t, 0.08, 0.34, 0.84, h, { fs: 0.065, lh: 1.1, c: OX.ink, mh: 0.17 }), tx(t, 0.08, 0.55, 0.84, b, { ff: 'cormorant', fs: 0.034, lh: 1.45, c: OX.soft, fit: 1, mh: 0.28 }), cap(t, 0.08, 0.9, 0.84, '@yourname', { c: OX.ox, fs: 0.014 })];
      return [slide('2/3', 'Listen before\nyou play', 'Three recordings, score in hand. Mark where the music breathes.'), slide('3/3', 'The hardest bar\nfirst', 'Find it, play it slowly every day, and the rest will meet it.')];
    } },
    { k: 'ed2-story-count', cat: 'social', shape: 'story', label: 'Countdown story, days to go', make: () => {
      const t = TS('story');
      return [{ t: 'bg', c: BN.blk, pat: '', a: 1 }, ph(0, 0, 1, 0.55, { f: '#3d3a36', look: { bw: 1, c: 0.2 } }), shade(0, 0.35, 1, 0.2, 'rgba(20,20,20,0)', 'rgba(20,20,20,1)'),
        dis(t, 0.04, 0.5, 0.92, '7', { fs: 0.5, c: BN.bone, al: 'center', mh: 0.3, lh: 0.85 }),
        cap(t, 0.08, 0.8, 0.84, 'days to the recital', { al: 'center', c: BN.bone2, fs: 0.018, ls: 0.5 }),
        cap(t, 0.08, 0.9, 0.84, 'Saturday · 7.30 pm', { al: 'center', c: BN.bone, fs: 0.016 })];
    } },
  ];

  return [...concerts, ...career, ...teaching, ...practice, ...books, ...cards, ...social];
}
