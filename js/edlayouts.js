// Editorial layouts: posters, posts and covers in the manner of a magazine (monochrome photos on
// greige paper, giant condensed or Didone letters, thin rules, small spaced captions), and rhythm
// cards set by level in black and white. Made from the same parts as every layout (text boxes, shapes,
// photo places), so everything on them can be tapped and changed.
//
// The rules that keep them from coming apart when they are changed:
// - every title is a text box that fits its place (fit: the type gets smaller as more is typed, and no
//   word is ever cut in two; mh: the most height the box may take);
// - every photo place has the look the design wants (look: black and white, soft and out of focus),
//   given to whatever photo is put in it;
// - frames that share one photo are linked (link), so a sharp strip lines up with the soft copy
//   around it and three columns show one picture;
// - small things that belong together (a barcode, colour swatches, a sunburst) are grouped.

// paper, ink and the few colours of the set (the colour chips of the gallery move them all together)
export const ED = {
  paper: '#ebe7e0', paper2: '#f2efe9', grey: '#e6e4e0', ink: '#161616', soft: '#5e5a55', mute: '#8b867f', line: '#cfc8bd',
  red: '#8e1c1c', sage: '#d3d9c6', sage2: '#8a9a7b', olive: '#3d4639', night: '#131313',
  ph: '#bab4aa', phD: '#3d3a37',
};
const MONO = { bw: 1, c: 0.14 }, DEEP = { bw: 1, c: 0.2, b: -0.06 }, SOFT = { bw: 1, c: -0.08, b: 0.03, bl: 0.035 };

export function editorialLayouts(H) {
  const { tbP, box, rule, vrule, musAt, END, BAR } = H;
  // a photo place by its top-left corner, in black and white
  const ph = (x, y, w, h, extra = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: ED.ph, look: MONO, ...extra });
  // words: text, small spaced capitals, a condensed poster face, a Didone serif
  const tx = (T, x, y, w, txt, o = {}) => T('body', x, y, txt, { w, ff: 'inter', fs: 0.0135, b: 0, i: 0, caps: 0, ls: 0, lh: 1.32, al: 'left', c: ED.ink, bg: '', list: '', ...o });
  const cap = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { fs: 0.0102, caps: 1, ls: 0.22, b: 1, lh: 1.5, ...o });
  const dis = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { ff: 'anton', fs: 0.12, caps: 1, lh: 0.9, fit: 1, ...o });
  const ser = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { ff: 'playfair', fs: 0.05, lh: 1.05, fit: 1, ...o });
  // words turned to read upwards, centred on (cx, cy), len of the page's height long
  const vt = (T, cx, cy, len, txt, o = {}, land = false) => {
    const it = tx(T, 0, 0, +(len * (land ? 0.7072 : 1.414)).toFixed(4), txt, { al: 'center', ...o });
    return { ...it, rot: -Math.PI / 2, x: +(cx - it.w / 2).toFixed(5), y: +(cy - it.h / 2).toFixed(5) };
  };
  // a shade over a photo, from one colour to another, straight down
  const shade = (x, y, w, h, c1, c2) => box(x, y, w, h, c1, { g: 1, g2: c2, gv: 1 });
  // a barcode (one group, to move as one) and its numbers
  const barcode = (T, x, y, w, h, col, id, digits = '4 006381 333931') => {
    const out = []; let sd = 7 + Math.round(x * 1000), cx = x;
    const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    while (cx < x + w) { const bw = 0.0011 + Math.floor(r() * 3) * 0.001; out.push(box(+cx.toFixed(5), y, bw, h, col, { grp: id })); cx += bw + 0.0011 + r() * 0.0018; }
    out.push(tx(T, x, y + h + 0.003, w, digits, { fs: 0.0072, ls: 0.12, al: 'center', c: col, grp: id }));
    return out;
  };
  const swatches = (x, y, cols, id) => cols.map((c, i) => box(x + i * 0.034, y, 0.03, 0.021, c, { grp: id }));
  const LIGHT = '#f2efe9', LIGHT2 = '#cfc9c0';

  return [
    // ---------------- concerts ----------------
    { k: 'ed-recital', cat: 'concert', label: 'Recital, name up the side', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#121212', pat: '', a: 1 },
        ph(0, 0, 0.79, 1, { f: ED.phD, look: DEEP, hy: 0.3 }),
        shade(0, 0.42, 0.79, 0.58, 'rgba(18,18,18,0)', 'rgba(18,18,18,0.94)'),
        vrule(0.79, 0, 1, LIGHT),
        vt(T, 0.895, 0.6, 0.74, 'Ana Ferreira', { fs: 0.092, caps: 1, c: LIGHT, lh: 1.05, fit: 1, mh: 0.095 }),
        vt(T, 0.86, 0.12, 0.17, 'Cello recital', { fs: 0.0095, caps: 1, ls: 0.3, b: 1, c: LIGHT }),
        cap(T, 0.06, 0.04, 0.5, 'Concert series · Nº 04', { c: LIGHT }),
        ser(T, 0.06, 0.53, 0.5, '14.\n06', { fs: 0.105, lh: 0.94, c: '#f6f3ee', mh: 0.2 }),
        tx(T, 0.06, 0.755, 0.16, 'Bach\nSchumann\nFauré\nBrahms', { fs: 0.0128, caps: 1, b: 1, lh: 1.35, c: LIGHT }),
        tx(T, 0.23, 0.755, 0.26, 'Suite No. 3\nFantasiestücke\nÉlégie\nSonata in E minor', { fs: 0.0128, lh: 1.35, c: LIGHT2 }),
        tx(T, 0.06, 0.865, 0.16, '19:30', { fs: 0.017, b: 1, c: LIGHT }), tx(T, 0.23, 0.867, 0.26, 'Doors 19:00', { fs: 0.0128, c: LIGHT2 }),
        cap(T, 0.06, 0.915, 0.4, 'Concert Hall\nMain Street 1, Lucerne', { c: LIGHT, lh: 1.6 }),
        cap(T, 0.47, 0.915, 0.28, 'Tickets\non the website', { c: LIGHT2, lh: 1.6, al: 'right' })];
    } },
    { k: 'ed-concerto', cat: 'concert', label: 'Concerto poster', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#e7dfd1', pat: '', a: 1 },
        box(0.53, 0.115, 0.42, 0.55, ED.red),
        ph(0.47, 0.155, 0.42, 0.59),
        cap(T, 0.05, 0.04, 0.4, 'An evening of\ntimeless music', { c: ED.red, lh: 1.45 }),
        tx(T, 0.5, 0.035, 0.45, 'Lucerne\nChamber\nOrchestra', { ff: 'cormorant', b: 1, caps: 1, fs: 0.02, lh: 1.05, ls: 0.06, al: 'right' }),
        ser(T, 0.04, 0.2, 0.58, 'Con\ncer\nto', { b: 1, caps: 1, fs: 0.205, lh: 0.84, mh: 0.5 }),
        rule(0.05, 0.79, 0.9, ED.ink, 0.0012),
        ser(T, 0.05, 0.805, 0.5, 'Edward Elgar', { fs: 0.03, mh: 0.03 }),
        tx(T, 0.05, 0.842, 0.5, 'Cello Concerto in E minor, Op. 85', { ff: 'cormorant', i: 1, fs: 0.021 }),
        cap(T, 0.05, 0.885, 0.45, 'Soloist · Your Name\nConductor · Name Surname', { lh: 1.7, c: ED.soft }),
        ser(T, 0.5, 0.8, 0.45, '21.03', { fs: 0.078, al: 'right', c: ED.red, mh: 0.07 }),
        cap(T, 0.5, 0.885, 0.45, 'Saturday · 8.00 pm\nGrand Hall', { al: 'right', lh: 1.7 }),
        cap(T, 0.05, 0.955, 0.9, 'For classical music · Season 2026/27', { fs: 0.0085, c: ED.soft, al: 'center', b: 0 })];
    } },
    { k: 'ed-band', cat: 'concert', label: 'Band concert, three photos', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#efe8da', pat: '', a: 1 },
        tx(T, 0.35, 0.035, 0.6, 'the music of', { fs: 0.034, al: 'right' }),
        dis(T, 0.05, 0.07, 0.9, 'Cinema', { fs: 0.175, al: 'right', mh: 0.15 }),
        tx(T, 0.06, 0.305, 0.27, 'Lucerne Youth\nSymphonic Band', { ff: 'anton', fs: 0.031, lh: 1.08, fit: 1, mh: 0.06 }),
        tx(T, 0.06, 0.36, 0.27, 'Name Surname, conductor', { fs: 0.0135 }),
        ph(0.06, 0.4, 0.26, 0.5), ph(0.34, 0.3, 0.3, 0.6), ph(0.66, 0.3, 0.29, 0.46),
        dis(T, 0.66, 0.772, 0.29, '09.27', { fs: 0.07, al: 'right', lh: 1, mh: 0.06 }),
        tx(T, 0.06, 0.915, 0.89, 'The music school presents the symphonic band', { ff: 'anton', fs: 0.0158, caps: 1, al: 'center', ls: 0.02, fit: 1 }),
        tx(T, 0.06, 0.94, 0.89, 'Film music from six decades · conductor Name Surname', { ff: 'anton', fs: 0.0158, caps: 1, al: 'center', ls: 0.02, c: ED.soft, fit: 1 }),
        tx(T, 0.06, 0.965, 0.89, 'Concert Hall · 7.00 pm · free admission', { ff: 'anton', fs: 0.0158, caps: 1, al: 'center', ls: 0.02, fit: 1 })];
    } },
    { k: 'ed-noir', cat: 'concert', label: 'Noir, letters down the side', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: ED.night, pat: '', a: 1 },
        ph(0.07, 0.08, 0.56, 0.84, { f: ED.phD, look: DEEP }),
        rule(0.11, 0.125, 0.06, ED.red, 0.0025),
        tx(T, 0.11, 0.14, 0.26, 'Six suites.\nOne cello.\nNo pause.', { ff: 'playfair', fs: 0.0155, lh: 1.3, c: LIGHT }),
        dis(T, 0.55, 0.06, 0.42, 'B\nA\nC\nH', { fs: 0.3, lh: 0.8, c: '#ebe7e0', mh: 0.72 }),
        cap(T, 0.67, 0.79, 0.3, 'Sunday 3 May · 11–19h', { c: '#ebe7e0' }),
        tx(T, 0.67, 0.815, 0.3, 'Prélude.\nAllemande.\nCourante.\nSarabande.\nGigue.', { ff: 'playfair', fs: 0.0145, lh: 1.3, c: LIGHT2 }),
        cap(T, 0.07, 0.945, 0.6, 'Nº 01 / Bach marathon · 2027 series', { c: '#a8a39b', fs: 0.0085 })];
    } },
    { k: 'ed-progcover', cat: 'concert', label: 'Programme cover, photo in a letter', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#efebe4', pat: '', a: 1 },
        ser(T, 0.07, 0.035, 0.5, 'Recital', { fs: 0.062, caps: 1, ls: 0.08, mh: 0.06 }),
        cap(T, 0.55, 0.055, 0.38, 'Spring / Summer 2027', { al: 'right' }),
        rule(0.07, 0.105, 0.86, ED.ink, 0.0012),
        { t: 'img', id: null, x: 0.5, y: 0.45, w: 0.8, h: 0.6, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'word', word: 'B', wf: 'playfair', f: ED.ph, look: MONO },
        cap(T, 0.07, 0.455, 0.86, 'An evening of solo cello', { al: 'center', c: ED.red, ls: 0.45, fs: 0.0135 }),
        ser(T, 0.07, 0.785, 0.86, 'Bach · Britten · Kodály', { i: 1, fs: 0.03, al: 'center', mh: 0.045 }),
        tx(T, 0.07, 0.84, 0.86, 'Your Name', { ff: 'playfair', caps: 1, ls: 0.45, fs: 0.017, al: 'center', fit: 1 }),
        rule(0.07, 0.925, 0.86, ED.ink, 0.0012),
        cap(T, 0.07, 0.937, 0.43, 'Programme'), cap(T, 0.5, 0.937, 0.43, 'Nº 01 · 2027', { al: 'right' })];
    } },
    { k: 'ed-quartet', cat: 'concert', label: 'Chamber concert, one photo in strips', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#a9a7a3', pat: '', a: 1 },
        tx(T, 0.1, 0.075, 0.8, 'The beauty of', { ff: 'playfair', fs: 0.016, caps: 1, ls: 0.2, al: 'center', c: '#f4f3f0' }),
        ph(0.17, 0.2, 0.2, 0.45, { link: 'q', f: '#8d8a86' }), ph(0.4, 0.145, 0.2, 0.555, { link: 'q', f: '#8d8a86' }), ph(0.63, 0.2, 0.2, 0.45, { link: 'q', f: '#8d8a86' }),
        ser(T, 0.06, 0.665, 0.88, 'String quartet', { fs: 0.064, caps: 1, al: 'center', c: '#f7f6f3', mh: 0.08 }),
        tx(T, 0.1, 0.765, 0.8, 'Haydn · Bartók · Ravel', { ff: 'cormorant', fs: 0.03, caps: 1, ls: 0.06, al: 'center', c: '#1c1c1c', fit: 1 }),
        cap(T, 0.1, 0.875, 0.8, 'Friday 20 November · 7.30 pm\nThe Old Church', { al: 'center', lh: 1.8, c: '#2a2a2a' })];
    } },
    { k: 'ed-spaced', cat: 'concert', label: 'Spaced title over a photo', make: () => {
      const T = tbP(false), rays = [];
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 8; rays.push({ t: 'shape', k: 'line', x: 0.5, y: 0.82, w: i % 2 ? 0.07 : 0.11, h: 0.01, lc: LIGHT, lw: 0.0011, a: 1, rot: a, grp: 'ray' }); }
      return [{ t: 'bg', c: '#1e2a26', pat: '', a: 1 },
        ph(0, 0, 1, 1, { f: '#34423c', look: DEEP, hy: 0.25 }),
        cap(T, 0.08, 0.04, 0.84, 'Lucerne music students present', { al: 'center', c: LIGHT, ls: 0.4 }),
        tx(T, 0.02, 0.46, 0.96, 'Recital', { b: 1, caps: 1, fs: 0.058, ls: 1.25, al: 'center', c: '#f3f5f3', fit: 1 }),
        ...rays, { t: 'shape', k: 'circle', x: 0.5, y: 0.82, w: 0.012, h: 0.012 / 1.414, f: LIGHT, a: 1, rot: 0, grp: 'ray' },
        cap(T, 0.08, 0.95, 0.84, 'yourname.com', { al: 'center', c: LIGHT, ls: 0.4 })];
    } },
    { k: 'ed-tour', cat: 'concert', label: 'Tour dates', make: () => {
      const T = tbP(false), out = [{ t: 'bg', c: '#ece7dc', pat: '', a: 1 },
        tx(T, 0.07, 0.055, 0.72, 'Spring\nTour', { b: 1, fs: 0.125, lh: 0.92, fit: 1, mh: 0.25 }),
        tx(T, 0.07, 0.29, 0.6, 'Cello & piano duo  /  2027', { fs: 0.0135 }),
        ...swatches(0.79, 0.07, [ED.ink, '#c98f73', '#5f8380'], 'sw'),
        box(0.07, 0.42, 0.34, 0.24, '#5f8380'),
        ph(0.3, 0.34, 0.63, 0.4)];
      [['12.04', 'Lucerne', 'Concert Hall'], ['19.04', 'Zürich', 'Small Hall'], ['26.04', 'Basel', 'Old Church'], ['03.05', 'Bern', 'Music School'], ['10.05', 'Porto', 'Castle Garden']].forEach(([d, c, v], i) => {
        const y = 0.775 + i * 0.03;
        out.push(tx(T, 0.07, y, 0.12, d, { b: 1, fs: 0.0135 }), tx(T, 0.2, y, 0.3, c, { fs: 0.0135 }), tx(T, 0.5, y, 0.43, v, { fs: 0.0135, al: 'right', c: ED.soft }), rule(0.07, y + 0.025, 0.86, ED.line, 0.0008));
      });
      out.push(cap(T, 0.07, 0.94, 0.5, 'Tickets at the door · yourname.com', { b: 0 }), tx(T, 0.75, 0.925, 0.18, '/27', { b: 1, fs: 0.032, al: 'right' }));
      return out;
    } },
    { k: 'ed-masterclass', cat: 'concert', label: 'Masterclass, letters on the edge', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#e9e6e0', pat: '', a: 1 },
        ph(0.5, 0, 0.5, 1),
        cap(T, 0.06, 0.045, 0.3, 'Masterclass\nseries 01', { fs: 0.0092, lh: 1.6 }),
        rule(0.06, 0.1, 0.05, ED.ink, 0.0012),
        ser(T, 0.06, 0.125, 0.32, 'Masterclass', { i: 1, fs: 0.044, mh: 0.05 }),
        tx(T, 0.06, 0.18, 0.32, 'with Your Name', { ff: 'cormorant', i: 1, fs: 0.022 }),
        ser(T, 0.36, 0.16, 0.28, 'C\nE\nL\nL\nO', { fs: 0.15, lh: 0.84, al: 'center', mh: 0.6 }),
        tx(T, 0.06, 0.32, 0.27, 'Grace\nis not loud.\nIt is felt.', { ff: 'playfair', caps: 1, fs: 0.0175, lh: 1.3 }),
        tx(T, 0.06, 0.43, 0.27, '+', { fs: 0.02 }),
        cap(T, 0.06, 0.46, 0.27, 'A day of\nsound, bow\nand phrasing', { fs: 0.0092, lh: 1.7, c: ED.soft }),
        tx(T, 0.06, 0.6, 0.25, 'Open to cellists of every level. Six active places, any number of listeners. Bring one piece you love and one passage that troubles you.', { ff: 'playfair', fs: 0.0135, lh: 1.55, fit: 1, mh: 0.17 }),
        tx(T, 0.06, 0.8, 0.27, '+', { fs: 0.02 }),
        cap(T, 0.06, 0.915, 0.4, 'Saturday 8 March · 10–17h\nStudio 3, Music School', { fs: 0.0092, lh: 1.7 })];
    } },
    // ---------------- for sharing ----------------
    { k: 'ed-strip', cat: 'social', label: 'Sharp strip on a soft photo', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#3a3a3a', pat: '', a: 1 },
        ph(0, 0, 1, 1, { link: 's', f: '#555350', look: SOFT, hy: 0.14 }),
        ph(0.57, 0.24, 0.16, 0.44, { link: 's', f: '#6e6a65', ol: '#f2f2f2', olw: 0.0014 }),
        { t: 'shape', k: 'line', x: 0.69, y: 0.6, w: 0.026, h: 0.01, lc: '#f2f2f2', lw: 0.0011, a: 1, rot: 0, grp: 'x' },
        { t: 'shape', k: 'line', x: 0.69, y: 0.6, w: 0.026, h: 0.01, lc: '#f2f2f2', lw: 0.0011, a: 1, rot: Math.PI / 2, grp: 'x' },
        cap(T, 0.6, 0.045, 0.34, 'Recital series · 2027', { al: 'right', c: '#ececec' }),
        tx(T, 0.07, 0.56, 0.2, 'listen to\nthe silence', { fs: 0.021, lh: 1.02, c: '#f0f0f0' }),
        tx(T, 0.3, 0.56, 0.24, 'play the\nspace between', { fs: 0.021, lh: 1.02, c: '#f0f0f0' }),
        tx(T, 0.07, 0.69, 0.3, 'Prelude', { fs: 0.021, c: '#f0f0f0' }),
        tx(T, 0.07, 0.9, 0.5, 'Your Name — solo cello', { fs: 0.016, c: '#f0f0f0' }),
        cap(T, 0.55, 0.905, 0.38, '12.05.27  ·  19.30', { al: 'right', c: '#ececec' })];
    } },
    { k: 'ed-bigword', cat: 'social', label: 'Big word over a photo', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#bebbb6', pat: '', a: 1 },
        ph(0.27, 0, 0.73, 1, { f: '#a8a49e', hy: 0.12 }),
        vt(T, 0.745, 0.5, 0.97, 'Suites', { ff: 'anton', fs: 0.4, caps: 1, c: '#f4f3f0', lh: 0.86, fit: 1, mh: 0.3 }),
        tx(T, 0.04, 0.42, 0.21, 'Not merely notes,\nbut what lives\nbetween them.', { ff: 'anton', fs: 0.0145, al: 'right', lh: 1.3 }),
        tx(T, 0.04, 0.5, 0.21, 'Six suites,\none cello,\none evening.', { ff: 'anton', fs: 0.0145, al: 'right', lh: 1.3 }),
        tx(T, 0.04, 0.58, 0.21, 'Crafted with\npatience by\nYour Name.', { ff: 'anton', fs: 0.0145, al: 'right', lh: 1.3 }),
        cap(T, 0.04, 0.04, 0.21, 'J. S. Bach', {}),
        vt(T, 0.07, 0.83, 0.26, 'Bach · cello suites', { fs: 0.0115, caps: 1, ls: 0.25, b: 0 })];
    } },
    { k: 'ed-quote', cat: 'social', label: 'Quote card', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#e5dfd6', pat: '', a: 1 },
        ph(0.56, 0, 0.44, 1),
        cap(T, 0.07, 0.05, 0.42, 'Notes from the studio'),
        tx(T, 0.07, 0.24, 0.12, '“', { ff: 'playfair', fs: 0.11, lh: 0.8, c: ED.red }),
        tx(T, 0.07, 0.32, 0.44, 'Music is what feelings sound like.', { ff: 'cormorant', fs: 0.054, lh: 1.08, fit: 1, mh: 0.3 }),
        rule(0.07, 0.66, 0.06, ED.ink, 0.0012),
        tx(T, 0.07, 0.675, 0.44, 'a note for every student', { ff: 'cormorant', i: 1, fs: 0.022, c: ED.soft }),
        rule(0.07, 0.925, 0.25, ED.ink, 0.0009), tx(T, 0.33, 0.913, 0.05, '→', { fs: 0.018 }),
        cap(T, 0.07, 0.94, 0.42, '@yourstudio', { b: 0 })];
    } },
    { k: 'ed-redquote', cat: 'social', label: 'Quote poster, deep red', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#7a1b1b', pat: '', a: 1 },
        ph(0, 0, 0.55, 1, { f: '#4b2b29', look: DEEP, hy: 0.62 }),
        dis(T, 0.41, 0.05, 0.55, 'Music\ngives\na soul\nto the\nuniverse', { fs: 0.118, lh: 0.88, c: '#efe4d8', mh: 0.66 }),
        tx(T, 0.41, 0.73, 0.55, 'after Plato', { ff: 'playfair', i: 1, fs: 0.035, c: '#efe4d8' }),
        tx(T, 0.06, 0.86, 0.88, '… and wings to the mind, flight to the imagination, and life to everything.', { ff: 'playfair', fs: 0.0175, lh: 1.4, al: 'center', c: '#efe4d8', fit: 1, mh: 0.06 }),
        cap(T, 0.06, 0.94, 0.88, '@yourstudio', { al: 'center', c: '#d9c3b5', b: 0 })];
    } },
    { k: 'ed-video', cat: 'social', label: 'New video', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#1a1a1a', pat: '', a: 1 },
        ph(0, 0, 1, 1, { f: '#4a4744', look: DEEP, hy: 0.25 }),
        shade(0, 0, 1, 0.18, 'rgba(20,20,20,0.55)', 'rgba(20,20,20,0)'),
        shade(0, 0.48, 1, 0.52, 'rgba(20,20,20,0)', 'rgba(20,20,20,0.92)'),
        cap(T, 0.06, 0.04, 0.45, 'Studio sessions', { c: '#eeeeee' }), cap(T, 0.55, 0.04, 0.39, 'Nº 07 · 2027', { al: 'right', c: '#eeeeee' }),
        { t: 'shape', k: 'circle', x: 0.5, y: 0.43, w: 0.13, h: 0.13 / 1.414, f: 'rgba(20,20,20,0.25)', lc: '#f4f2ee', lw: 0.0016, a: 1, rot: 0, grp: 'play' },
        { t: 'shape', k: 'triangle', x: 0.507, y: 0.43, w: 0.036, h: 0.031, f: '#f4f2ee', a: 1, rot: Math.PI / 2, grp: 'play' },
        cap(T, 0.06, 0.685, 0.5, 'New video', { c: '#d9d4cc' }),
        tx(T, 0.055, 0.71, 0.89, 'Élégie', { b: 1, caps: 1, fs: 0.115, lh: 0.95, c: '#f6f4f0', fit: 1, mh: 0.16 }),
        tx(T, 0.06, 0.835, 0.62, 'Gabriel Fauré, Op. 24. Recorded live in the hall, in one take.', { fs: 0.0165, lh: 1.45, c: '#d9d4cc', fit: 1, mh: 0.06 }),
        rule(0.06, 0.925, 0.88, '#f4f2ee', 0.0009),
        cap(T, 0.06, 0.94, 0.4, 'Link in bio', { c: '#eeeeee' }), cap(T, 0.54, 0.94, 0.4, 'Watch now →', { al: 'right', c: '#eeeeee' })];
    } },
    { k: 'ed-post', cat: 'social', label: 'Studio post, olive', make: () => {
      const T = tbP(false), out = [{ t: 'bg', c: ED.olive, pat: '', a: 1 },
        vt(T, 0.12, 0.5, 0.98, 'Practice', { ff: 'playfair', fs: 0.21, c: '#55604f', lh: 0.95, fit: 1, mh: 0.17 }),
        ph(0.3, 0.07, 0.63, 0.4, { f: '#66705e', rr: 0.08 }),
        ser(T, 0.3, 0.5, 0.63, 'Practise\nslowly.', { fs: 0.07, lh: 0.98, c: '#eef0e8', mh: 0.13 }),
        cap(T, 0.3, 0.65, 0.63, 'Three things I tell every student', { c: '#c4ccb8' })];
      ['Half the tempo, twice the attention.', 'Stop before the mistake, not after it.', 'Listen to the end of every note.'].forEach((t, i) => {
        const y = 0.685 + i * 0.077;
        out.push({ t: 'shape', k: 'round', x: 0.615, y: y + 0.0325, w: 0.63, h: 0.065, f: 'rgba(238,240,232,0.09)', lc: 'rgba(238,240,232,0.25)', lw: 0.0009, a: 1, rot: 0 },
          tx(T, 0.33, y + 0.017, 0.07, '0' + (i + 1), { ff: 'playfair', fs: 0.022, c: '#eef0e8' }),
          tx(T, 0.41, y + 0.021, 0.5, t, { fs: 0.0145, c: '#eef0e8', fit: 1, mh: 0.03 }));
      });
      out.push(cap(T, 0.3, 0.935, 0.4, '@yourstudio', { c: '#c4ccb8', b: 0 }), cap(T, 0.6, 0.935, 0.33, 'Save for later', { al: 'right', c: '#c4ccb8', b: 0 }));
      return out;
    } },
    { k: 'ed-feed', cat: 'social', label: 'Feed planner, nine posts', make: () => {
      const T = tbP(false), out = [{ t: 'bg', c: '#efebe4', pat: '', a: 1 },
        cap(T, 0.06, 0.04, 0.5, 'Feed planner'), ser(T, 0.06, 0.06, 0.6, 'March, in nine posts', { fs: 0.04, mh: 0.05 }), cap(T, 0.6, 0.075, 0.34, '@yourstudio', { al: 'right', b: 0 })];
      const s = 0.28, sh = s / 1.414, X = [0.06, 0.36, 0.66], Y = [0.14, 0.14 + sh + 0.014, 0.14 + (sh + 0.014) * 2];
      const tiles = ['p', ['q', ED.sage, ED.olive, 'Practise\nslowly.'], 'p', ['t', ED.ink, LIGHT, 'New\nvideo'], 'p', ['q', '#e0d6c8', ED.ink, 'Masterclass\n8 March'], 'p', ['t', ED.red, LIGHT, 'Tickets\nnow'], 'p'];
      tiles.forEach((tl, i) => {
        const x = X[i % 3], y = Y[Math.floor(i / 3)];
        if (tl === 'p') { out.push(ph(x, y, s, sh)); return; }
        const [kind, bg, ink, words] = tl;
        out.push(box(x, y, s, sh, bg), kind === 'q' ? tx(T, x + 0.025, y + 0.03, s - 0.05, words, { ff: 'playfair', fs: 0.028, lh: 1.05, c: ink, fit: 1, mh: sh - 0.06 })
          : tx(T, x + 0.025, y + 0.03, s - 0.05, words, { ff: 'anton', caps: 1, fs: 0.04, lh: 0.95, c: ink, fit: 1, mh: sh - 0.06 }));
      });
      const y0 = Y[2] + sh + 0.035;
      out.push(cap(T, 0.06, y0, 0.4, 'Captions and dates'));
      for (let i = 0; i < 5; i++) out.push(rule(0.06, y0 + 0.05 + i * 0.036, 0.88, ED.line, 0.0009));
      return out;
    } },
    // ---------------- career ----------------
    { k: 'ed-press', cat: 'career', label: 'Press page, big word', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#e6e5e2', pat: '', a: 1 },
        ph(0.4, 0.07, 0.54, 0.89, { f: '#4a4744', look: DEEP }),
        dis(T, 0.05, 0.07, 0.6, 'Cel\nlist', { fs: 0.29, lh: 0.84, mh: 0.38 }),
        cap(T, 0.6, 0.033, 0.34, '27 Dec 2026', { al: 'right' }),
        ser(T, 0.06, 0.475, 0.31, 'Your Name', { fs: 0.032, mh: 0.04 }),
        tx(T, 0.06, 0.52, 0.3, 'Cellist and teacher based in Lucerne. Soloist, chamber musician and member of a string quartet.', { fs: 0.0128, lh: 1.5, c: ED.soft, fit: 1, mh: 0.09 }),
        ph(0.06, 0.64, 0.27, 0.28, { f: '#8b867f' }),
        cap(T, 0.06, 0.94, 0.33, 'Press kit · photos on request', { fs: 0.0085, b: 0 })];
    } },
    { k: 'ed-album', cat: 'career', label: 'Album cover and tracks', make: () => {
      const T = tbP(false), sq = 0.88 / 1.414, out = [{ t: 'bg', c: '#f1eee8', pat: '', a: 1 },
        ph(0.06, 0.05, 0.88, sq, { f: '#55514c', look: DEEP }),
        shade(0.06, 0.05 + sq * 0.55, 0.88, sq * 0.45, 'rgba(20,20,20,0)', 'rgba(20,20,20,0.85)'),
        cap(T, 0.1, 0.08, 0.5, 'Your Name', { c: '#f3f1ec', fs: 0.0125, ls: 0.3 }), cap(T, 0.6, 0.08, 0.3, 'Label · 001', { al: 'right', c: '#f3f1ec', b: 0 }),
        ser(T, 0.1, 0.05 + sq - 0.16, 0.8, 'Suites', { i: 1, fs: 0.12, lh: 0.95, c: '#f6f4ef', mh: 0.1 }),
        cap(T, 0.1, 0.05 + sq - 0.045, 0.8, 'J. S. Bach · Cello Suites I – III', { c: '#e5e1da' })];
      const y0 = 0.05 + sq + 0.04;
      [['Suite No. 1 in G major', ['2′31', '4′05', '2′44', '2′58', '3′20', '1′52']], ['Suite No. 2 in D minor', ['3′49', '3′32', '2′10', '4′41', '3′05', '2′43']]].forEach(([title, times], c) => {
        const x = 0.06 + c * 0.46;
        out.push(ser(T, x, y0, 0.42, title, { fs: 0.018, mh: 0.025 }), rule(x, y0 + 0.03, 0.42, ED.ink, 0.0009),
          tx(T, x, y0 + 0.04, 0.05, [1, 2, 3, 4, 5, 6].map((n) => String(n + c * 6).padStart(2, '0')).join('\n'), { fs: 0.0125, lh: 1.6, c: ED.mute }),
          tx(T, x + 0.06, y0 + 0.04, 0.28, 'Prélude\nAllemande\nCourante\nSarabande\nMenuets I & II\nGigue', { fs: 0.0125, lh: 1.6 }),
          tx(T, x + 0.32, y0 + 0.04, 0.1, times.join('\n'), { fs: 0.0125, lh: 1.6, al: 'right', c: ED.soft }));
      });
      out.push(...barcode(T, 0.06, 0.91, 0.13, 0.03, ED.ink, 'bc'), cap(T, 0.22, 0.925, 0.72, '℗ 2027 Your Name · recorded in Lucerne', { b: 0, fs: 0.0085 }));
      return out;
    } },
    { k: 'ed-meet', cat: 'career', label: 'Meet the teacher', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#cdc6bb', pat: '', a: 1 },
        cap(T, 0.06, 0.035, 0.4, 'yourstudio.com\nhello@yourstudio.com', { fs: 0.0085, b: 0, lh: 1.5 }),
        cap(T, 0.54, 0.035, 0.4, 'Your Name\nCello teacher', { fs: 0.0085, b: 0, lh: 1.5, al: 'right' }),
        ser(T, 0.1, 0.105, 0.8, 'Meet your teacher', { fs: 0.058, al: 'center', mh: 0.09 }),
        ph(0.22, 0.2, 0.56, 0.5, { f: '#aaa297' }),
        cap(T, 0.22, 0.715, 0.27, 'Teaching\nsince 2015', { fs: 0.0115, lh: 1.3 }), cap(T, 0.51, 0.715, 0.27, 'Lucerne\n& Zürich', { fs: 0.0115, lh: 1.3, al: 'right' }),
        tx(T, 0.18, 0.785, 0.64, 'I studied in Lucerne and Basel and have taught cellists from six to sixty. Lessons are calm, precise and joyful: we build a beautiful sound first, and everything else grows from it.', { ff: 'cormorant', fs: 0.0195, al: 'center', lh: 1.4, fit: 1, mh: 0.11 }),
        cap(T, 0.06, 0.935, 0.4, 'Lessons · chamber music\nexam preparation', { fs: 0.0085, b: 0, lh: 1.5 }),
        cap(T, 0.54, 0.935, 0.4, 'First lesson free ↗', { fs: 0.0085, al: 'right' })];
    } },
    // ---------------- teaching ----------------
    { k: 'ed-lessons', cat: 'teach', label: 'Lesson offer with prices', make: () => {
      const T = tbP(false), out = [{ t: 'bg', c: '#f1ede7', pat: '', a: 1 },
        ser(T, 0.07, 0.06, 0.48, 'Cello', { fs: 0.11, lh: 0.95, mh: 0.09 }),
        ser(T, 0.07, 0.145, 0.48, 'lessons', { i: 1, fs: 0.11, lh: 0.95, mh: 0.09 }),
        rule(0.07, 0.26, 0.05, ED.red, 0.002),
        cap(T, 0.07, 0.28, 0.45, 'For every age\nbeginner to advanced', { c: ED.soft, lh: 1.7 }),
        ph(0.58, 0.05, 0.35, 0.37, { mask: 'arch' })];
      [['Trial lesson', '30 minutes, to meet and play', '40'], ['Single lesson', '45 minutes', '75'], ['Ten lessons', '45 minutes each, one term', '690'], ['Chamber coaching', '60 minutes, duo to quartet', '110']].forEach(([n, sub, p], i) => {
        const y = 0.475 + i * 0.088;
        out.push(ser(T, 0.07, y, 0.52, n, { fs: 0.027, mh: 0.035 }), tx(T, 0.07, y + 0.035, 0.55, sub, { ff: 'cormorant', i: 1, fs: 0.019, c: ED.soft }),
          ser(T, 0.62, y, 0.31, 'CHF ' + p, { fs: 0.027, al: 'right', mh: 0.035 }), rule(0.07, y + 0.072, 0.86, ED.line, 0.0009));
      });
      out.push(ser(T, 0.07, 0.855, 0.6, 'Book a first lesson', { i: 1, fs: 0.032, mh: 0.04 }),
        cap(T, 0.07, 0.905, 0.6, 'name@studio.ch · +41 00 000 00 00', { c: ED.soft, ls: 0.12, b: 0 }),
        cap(T, 0.6, 0.905, 0.33, 'Lucerne · Zürich', { al: 'right' }));
      return out;
    } },
    { k: 'ed-showcase', cat: 'teach', label: 'Student showcase', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: '#f0efec', pat: '', a: 1 },
        cap(T, 0.06, 0.04, 0.42, 'Cello studio · spring showcase', { fs: 0.0095 }), rule(0.5, 0.047, 0.26, ED.ink, 0.0009), cap(T, 0.78, 0.04, 0.16, '18·06·2027', { al: 'right', fs: 0.0095 }),
        tx(T, 0.06, 0.085, 0.38, 'Our\nspring —\nshowcase', { b: 1, caps: 1, fs: 0.052, lh: 1.0, fit: 1, mh: 0.17 }),
        cap(T, 0.06, 0.27, 0.36, 'Every note. Every bow.\nBeyond the stage.', { fs: 0.0092, lh: 1.8, c: ED.soft }),
        ph(0.46, 0.085, 0.48, 0.27), ph(0.33, 0.375, 0.61, 0.22), ph(0.06, 0.615, 0.44, 0.3),
        tx(T, 0.55, 0.625, 0.39, 'The students.', { b: 1, caps: 1, fs: 0.02 }),
        tx(T, 0.55, 0.66, 0.39, 'Twelve cellists from seven to seventy play the music they worked on all year: Bach, Popper, Saint-Saëns and one surprise.', { fs: 0.0132, lh: 1.5, c: ED.soft, fit: 1, mh: 0.1 }),
        cap(T, 0.55, 0.775, 0.39, 'Saturday 18 June\n5.00 pm · Music School Hall\nFree entry · all welcome', { lh: 1.8, fs: 0.0095 }),
        vt(T, 0.03, 0.42, 0.2, 'Behind the scenes', { fs: 0.0085, caps: 1, ls: 0.3, b: 1 }),
        vt(T, 0.97, 0.78, 0.16, 'Studio Nº 3', { fs: 0.0085, caps: 1, ls: 0.3, b: 1 }),
        ...barcode(T, 0.55, 0.88, 0.15, 0.028, ED.ink, 'bc')];
    } },
    { k: 'ed-cert', cat: 'teach', label: 'Certificate, editorial', land: true, make: () => {
      const T = tbP(true), L = 1.414;
      return [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        box(0.03, 0.042, 0.94, 0.916, '', { lc: ED.ink, lw: 0.0009 }), box(0.042, 0.059, 0.916, 0.882, '', { lc: ED.ink, lw: 0.0005 }),
        cap(T, 0.1, 0.13, 0.8, 'Cello studio · certificate of achievement', { al: 'center', ls: 0.45, fs: 0.0085 }),
        ser(T, 0.1, 0.175, 0.8, 'Certificate', { i: 1, fs: 0.066, al: 'center', mh: 0.13 }),
        tx(T, 0.1, 0.335, 0.8, 'is presented to', { ff: 'cormorant', i: 1, fs: 0.02, al: 'center', c: ED.soft }),
        ser(T, 0.15, 0.385, 0.7, 'Student Name', { fs: 0.048, al: 'center', mh: 0.1 }),
        rule(0.33, 0.5, 0.34, ED.ink, 0.0007),
        tx(T, 0.22, 0.53, 0.56, 'for completing Grade 5 cello with distinction, for a beautiful sound and a year of patient, joyful work.', { ff: 'cormorant', fs: 0.0175, al: 'center', lh: 1.45, fit: 1, mh: 0.12 }),
        rule(0.12, 0.81, 0.22, ED.ink, 0.0007), cap(T, 0.12, 0.825, 0.22, 'Teacher', { al: 'center', b: 0 }),
        rule(0.66, 0.81, 0.22, ED.ink, 0.0007), cap(T, 0.66, 0.825, 0.22, 'Date', { al: 'center', b: 0 }),
        { t: 'shape', k: 'circle', x: 0.5, y: 0.79, w: 0.085, h: 0.085 * L, f: '', lc: ED.red, lw: 0.0009, a: 1, rot: 0, grp: 'seal' },
        { t: 'shape', k: 'circle', x: 0.5, y: 0.79, w: 0.075, h: 0.075 * L, f: '', lc: ED.red, lw: 0.0005, a: 1, rot: 0, grp: 'seal' },
        { ...tx(T, 0.46, 0.775, 0.08, 'Nº 042', { ff: 'playfair', fs: 0.012, al: 'center', c: ED.red }), grp: 'seal' },
        cap(T, 0.07, 0.9, 0.3, 'Lucerne · 2027', { fs: 0.0072, b: 0 }), cap(T, 0.63, 0.9, 0.3, 'With distinction', { fs: 0.0072, b: 0, al: 'right' })];
    } },
    // ---------------- practice ----------------
    { k: 'ed-journal', cat: 'practice', label: 'Practice journal cover', make: () => {
      const T = tbP(false);
      return [{ t: 'bg', c: ED.sage, pat: '', a: 1 },
        dis(T, 0.08, 0.06, 0.84, 'Prac\ntice\nnotes', { fs: 0.25, lh: 0.84, al: 'center', c: ED.sage2, mh: 0.5 }),
        ph(0.37, 0.49, 0.26, 0.36, { mask: 'arch', f: '#a6b099' }),
        ser(T, 0.1, 0.865, 0.8, 'Your Name', { i: 1, fs: 0.032, al: 'center', c: '#3c4636', mh: 0.04 }),
        cap(T, 0.1, 0.915, 0.8, '2026 — 2027 · notes · goals · progress', { al: 'center', c: '#5d6b52', b: 0 })];
    } },
  ];
}

// ---------- rhythm cards by level: black and white, numbered, engraved, ready to print ----------
// A rhythm written as words: w h q 8 16 (a dot after for dotted), r before for a rest (rq, r8),
// [ ] round notes under one beam, 3[ ] a triplet, ~ after a note ties it to the next, | a bar line.
export function rhythm(str) {
  const out = []; let inB = false, beam = [];
  const flush = () => { if (beam.length === 1) { delete beam[0].b; delete beam[0].tu; } else if (beam.length) { beam[0].b = '['; for (let i = 1; i < beam.length - 1; i++) beam[i].b = '-'; beam[beam.length - 1].b = ']'; } beam = []; };
  for (let tok of str.trim().split(/\s+/)) {
    if (tok === '|') { out.push({ bar: '|' }); continue; }
    let tu = 0, open = false, close = false;
    if (/^3\[/.test(tok)) { tu = 3; tok = tok.slice(2); open = true; } else if (tok.startsWith('[')) { tok = tok.slice(1); open = true; }
    if (tok.endsWith(']')) { tok = tok.slice(0, -1); close = true; }
    if (open) { inB = true; beam = []; }
    const tie = tok.endsWith('~'); if (tie) tok = tok.slice(0, -1);
    const dot = tok.endsWith('.'); if (dot) tok = tok.slice(0, -1);
    const n = tok.startsWith('r') ? { r: tok.slice(1) } : { p: 'B4', d: tok };
    if (dot) n.dot = 1; if (tie) n.tie = 1; if (tu) n.tu = tu;
    out.push(n);
    if (inB && !n.r) beam.push(n);
    if (close) { flush(); inB = false; }
  }
  out.push({ bar: '|.' });
  return out;
}
export const RHYTHM_SETS = [
  { k: 'quarters', n: 1, label: 'Rhythm cards 1: quarters and halves', title: 'Quarters & halves', time: '4/4',
    cards: ['q q q q | h h', 'h q q | w', 'q q h | q q h', 'h. q | w', 'q h q | h h', 'w | q q q q', 'q q q q | h. q', 'h h | q h q', 'q h. | q q h', 'h q q | h.  q', 'q q h | w', 'h. q | q q h'] },
  { k: 'eighths', n: 2, label: 'Rhythm cards 2: eighth notes', title: 'Eighth notes', time: '4/4',
    cards: ['[8 8] q q q | h h', 'q [8 8] q [8 8] | w', '[8 8] [8 8] q q | h h', 'q q [8 8] [8 8] | q q h', '[8 8 8 8] q q | [8 8 8 8] h', 'q [8 8] h | [8 8] q h', 'h [8 8] q | q q h', '[8 8] q [8 8] q | h. q', '[8 8 8 8] [8 8 8 8] | w', 'q q [8 8] q | [8 8] [8 8] h', '[8 8] h q | q [8 8] h', 'h [8 8 8 8] | q [8 8] h'] },
  { k: 'dotted', n: 3, label: 'Rhythm cards 3: dotted notes', title: 'Dotted notes', time: '4/4',
    cards: ['q. 8 q q | h h', 'h. q | q. 8 h', 'q. 8 h | q. 8 h', 'q q. 8 q | w', 'h q. 8 | h h', 'q. 8 q. 8 | h. q', 'q. 8 [8 8] q | h h', 'h. q | h. q', 'q q q. 8 | w', 'q. 8 q q | q. 8 h', '[8 8] q. 8 q | h h', 'q. 8 h | q h q'] },
  { k: 'rests', n: 4, label: 'Rhythm cards 4: rests', title: 'Rests', time: '4/4',
    cards: ['q rq q rq | h rh', 'rq q q q | h h', 'q q rh | w', 'h rq q | rq q h', 'q rq h | q q rh', 'rh q q | h. rq', '[8 8] rq q rq | h h', 'q r8 8 q q | h rh', 'rq [8 8] q q | w', 'q q rq q | rw', 'h. rq | q rq rh', 'r8 8 q q q | h h'] },
  { k: 'syncopation', n: 5, label: 'Rhythm cards 5: syncopation', title: 'Syncopation', time: '4/4',
    cards: ['8 q 8 q q | h h', 'q 8 q 8 q | w', '8 q 8 h | 8 q 8 h', 'q [8 8~] [8 8] q | h h', '[8 8~] q [8 8] q | w', 'h 8 q 8 | w', '8 q q q 8 | h h', 'q 8 q 8 q | 8 q 8 h', '[8 8~] [8 8~] [8 8] q | h h', 'r8 q 8 q q | h h', '8 q. q q | w', 'q 8 q. q | h h'] },
  { k: 'triplets', n: 6, label: 'Rhythm cards 6: triplets', title: 'Triplets', time: '4/4',
    cards: ['3[8 8 8] q q q | h h', 'q 3[8 8 8] q q | w', '3[8 8 8] 3[8 8 8] h | w', 'q q 3[8 8 8] q | h h', '3[8 8 8] q 3[8 8 8] q | h h', 'h 3[8 8 8] q | w', '[8 8] 3[8 8 8] q q | h h', '3[8 8 8] 3[8 8 8] 3[8 8 8] q | w', 'q 3[8 8 8] h | q 3[8 8 8] h', '3[8 8 8] [8 8] h | h h', 'q q q 3[8 8 8] | w', '3[8 8 8] h q | 3[8 8 8] h q'] },
  { k: 'sixteenths', n: 7, label: 'Rhythm cards 7: sixteenth notes', title: 'Sixteenth notes', time: '4/4',
    cards: ['[16 16 16 16] q q q | h h', 'q [16 16 16 16] q q | w', '[16 16 16 16] [16 16 16 16] h | w', '[8 16 16] q q q | h h', '[16 16 8] q q q | h h', 'q [8 16 16] q [16 16 8] | w', '[8. 16] q q q | h h', 'q [8. 16] q [8. 16] | w', '[16 16 16 16] [8 8] h | w', '[8 16 16] [16 16 8] h | w', '[8. 16] [8. 16] h | w', 'q [16 16 16 16] [8 16 16] q | w'] },
  { k: 'sixeight', n: 8, label: 'Rhythm cards 8: six-eight time', title: 'Six-eight time', time: '6/8',
    cards: ['[8 8 8] [8 8 8] | q. q.', 'q. q. | h.', 'q 8 q 8 | h.', '[8 8 8] q. | q 8 q.', 'q. [8 8 8] | h.', 'q 8 [8 8 8] | q. q.', 'h. | [8 8 8] [8 8 8]', 'q. q 8 | [8 8 8] q.', 'q 8 q. | q 8 q 8', '[8 8 8] q 8 | h.', 'q. rq. | [8 8 8] q.', '[8. 16 8] q. | q 8 q.'] },
];
export function rhythmLayouts(H) {
  const { tbP, box, rule, musAt } = H;
  const ink = '#141414', soft = '#6b6863', line = '#1a1a1a';
  const tx = (T, x, y, w, txt, o = {}) => T('body', x, y, txt, { w, ff: 'inter', fs: 0.0135, b: 0, i: 0, caps: 0, ls: 0, lh: 1.3, al: 'left', c: ink, bg: '', list: '', ...o });
  const sets = RHYTHM_SETS.map((S) => ({ k: 'r-' + S.k, cat: 'games', label: S.label, make: () => {
    const T = tbP(false), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 },
      tx(T, 0.07, 0.04, 0.5, 'Rhythm cards · set ' + S.n + ' of 8', { fs: 0.0102, caps: 1, ls: 0.25, b: 1 }),
      tx(T, 0.07, 0.058, 0.6, S.title, { ff: 'playfair', fs: 0.048, fit: 1, mh: 0.06 }),
      tx(T, 0.55, 0.04, 0.38, String(S.n).padStart(2, '0'), { ff: 'anton', fs: 0.085, al: 'right', lh: 0.95 }),
      rule(0.07, 0.115, 0.86, ink, 0.0012)];
    const cw = 0.42, ch = 0.118, gx = 0.02, gy = 0.0135, y0 = 0.13;
    S.cards.forEach((c, i) => {
      const x = 0.07 + (i % 2) * (cw + gx), y = y0 + Math.floor(i / 2) * (ch + gy);
      out.push(box(x, y, cw, ch, '#ffffff', { lc: line, lw: 0.0009 }),
        tx(T, x + 0.014, y + 0.01, 0.1, String(S.n) + '.' + String(i + 1).padStart(2, '0'), { fs: 0.0098, b: 1, ls: 0.05 }),
        musAt(x + cw / 2, y + ch / 2 + 0.006, cw - 0.035, { staff: 1, time: S.time, ws: 30, wrap: false, notes: rhythm(c) }, { f: ink }));
    });
    out.push(tx(T, 0.07, 0.93, 0.62, 'Count aloud, clap, then play on one note. Then two cards in a row, then any four.', { fs: 0.0118, c: soft }),
      tx(T, 0.7, 0.93, 0.23, 'Cut along the lines', { fs: 0.0098, caps: 1, ls: 0.2, al: 'right', c: soft }));
    return out;
  } }));
  // the big ones: four to a page, to hold up in a group lesson
  sets.push({ k: 'r-large', cat: 'games', label: 'Rhythm flash cards, large', make: () => {
    const T = tbP(false), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
    const cards = [['A', 'q q [8 8] q | h h', '4/4'], ['B', 'q. 8 q q | 3[8 8 8] q h', '4/4'], ['C', '8 q 8 q q | [16 16 16 16] q h', '4/4'], ['D', 'q 8 [8 8 8] | q. q.', '6/8']];
    cards.forEach(([l, c, time], i) => {
      const y = 0.03 + i * 0.237, h = 0.222;
      out.push(box(0.06, y, 0.88, h, '#ffffff', { lc: line, lw: 0.001 }),
        tx(T, 0.085, y + 0.018, 0.2, l, { ff: 'anton', fs: 0.04, lh: 1 }),
        tx(T, 0.6, y + 0.02, 0.32, time === '6/8' ? 'six-eight' : 'four-four', { fs: 0.011, caps: 1, ls: 0.25, al: 'right', c: soft }),
        musAt(0.5, y + h / 2 + 0.01, 0.78, { staff: 1, time, ws: 30, wrap: false, notes: rhythm(c) }, { f: ink }));
    });
    return out;
  } });
  return sets;
}
