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

// the parts every editorial layout is made of
export function kit(H) {
  const { box } = H;
  // a photo place by its top-left corner, in black and white
  const ph = (x, y, w, h, extra = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: ED.ph, look: MONO, ...extra });
  // words: text, small spaced capitals, a condensed poster face, a Didone serif
  const tx = (T, x, y, w, txt, o = {}) => T('body', x, y, txt, { w, ff: 'inter', fs: 0.0135, b: 0, i: 0, caps: 0, ls: 0, lh: 1.32, al: 'left', c: ED.ink, bg: '', list: '', ...o });
  const cap = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { fs: 0.0102, caps: 1, ls: 0.22, b: 1, lh: 1.5, ...o });
  const dis = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { ff: 'anton', fs: 0.12, caps: 1, lh: 0.9, fit: 1, ...o });
  const ser = (T, x, y, w, txt, o = {}) => tx(T, x, y, w, txt, { ff: 'playfair', fs: 0.05, lh: 1.05, fit: 1, ...o });
  // words turned to read upwards, centred on (cx, cy), len of the page's height long
  // (A: the page's height for each unit of its width, 1.414 for A4)
  const vt = (T, cx, cy, len, txt, o = {}, A = 1.414) => {
    const it = tx(T, 0, 0, +(len * A).toFixed(4), txt, { al: 'center', ...o });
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
  return { ph, tx, cap, dis, ser, vt, shade, barcode, swatches };
}
const LIGHT = '#f2efe9', LIGHT2 = '#cfc9c0';


export function editorialLayouts(H) {
  const { tbP, box, rule, vrule } = H;
  const { ph, tx, cap, dis, ser, vt, shade, barcode, swatches } = kit(H);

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
        cap(T, 0.07, 0.765, 0.86, 'An evening of solo cello', { al: 'center', c: ED.red, ls: 0.45, fs: 0.0125 }),
        ser(T, 0.07, 0.79, 0.86, 'Bach · Britten · Kodály', { i: 1, fs: 0.03, al: 'center', mh: 0.045 }),
        tx(T, 0.07, 0.85, 0.86, 'Your Name', { ff: 'playfair', caps: 1, ls: 0.45, fs: 0.017, al: 'center', fit: 1 }),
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
        ser(T, 0.33, 0.16, 0.155, 'C\nE\nL\nL\nO', { fs: 0.15, lh: 0.84, al: 'right', mh: 0.6 }),
        tx(T, 0.06, 0.32, 0.27, 'Grace\nis not loud.\nIt is felt.', { ff: 'playfair', caps: 1, fs: 0.0175, lh: 1.3 }),
        tx(T, 0.06, 0.43, 0.27, '+', { fs: 0.02 }),
        cap(T, 0.06, 0.46, 0.27, 'A day of\nsound, bow\nand phrasing', { fs: 0.0092, lh: 1.7, c: ED.soft }),
        tx(T, 0.06, 0.6, 0.25, 'Open to cellists of every level. Six active places, any number of listeners. Bring one piece you love and one passage that troubles you.', { ff: 'playfair', fs: 0.0135, lh: 1.55, fit: 1, mh: 0.17 }),
        tx(T, 0.06, 0.8, 0.27, '+', { fs: 0.02 }),
        cap(T, 0.06, 0.915, 0.4, 'Saturday 8 March · 10–17h\nStudio 3, Music School', { fs: 0.0092, lh: 1.7 })];
    } },
    // ---------------- for sharing (the posts and stories are in socialLayouts) ----------------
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

// ---------- posts and stories: pages in Instagram's own shapes ----------
// A story (9:16), a portrait post (4:5) and a square post (1:1), each made as a picture of exactly the
// size Instagram wants when exported. The same parts and rules as the editorial layouts; positions are
// parts of the page's width (x) and height (y), so the words are sized for each shape here.
export function socialLayouts(H) {
  const { tbD, box, rule } = H;
  const { ph, tx, cap, dis, ser, vt, shade } = kit(H);
  const DIM = { story: [1000, 1778], post: [1000, 1250], sq: [1000, 1000] };
  const T = (shape) => tbD(...DIM[shape]);
  const circle = (cx, cy, d, A, o = {}) => ({ t: 'shape', k: 'circle', x: cx, y: cy, w: d, h: +(d / A).toFixed(5), f: '', a: 1, rot: 0, ...o });
  const line = (cx, cy, w, col, rot, grp) => ({ t: 'shape', k: 'line', x: cx, y: cy, w, h: 0.01, lc: col, lw: 0.0012, a: 1, rot, grp });
  return [
    // ---------------- stories, 9:16 ----------------
    { k: 'ed-strip', cat: 'social', shape: 'story', label: 'Sharp strip on a soft photo', make: () => {
      const t = T('story');
      return [{ t: 'bg', c: '#3a3a3a', pat: '', a: 1 },
        ph(0, 0, 1, 1, { link: 's', f: '#555350', look: SOFT, hy: 0.1 }),
        ph(0.58, 0.2, 0.18, 0.38, { link: 's', f: '#6e6a65', ol: '#f2f2f2', olw: 0.0016 }),
        line(0.71, 0.5, 0.03, '#f2f2f2', 0, 'x'), line(0.71, 0.5, 0.03, '#f2f2f2', Math.PI / 2, 'x'),
        cap(t, 0.5, 0.05, 0.43, 'Recital series · 2027', { al: 'right', c: '#ececec', fs: 0.013 }),
        tx(t, 0.07, 0.5, 0.22, 'listen to\nthe silence', { fs: 0.027, lh: 1.02, c: '#f0f0f0' }),
        tx(t, 0.3, 0.5, 0.26, 'play the\nspace between', { fs: 0.027, lh: 1.02, c: '#f0f0f0' }),
        tx(t, 0.07, 0.6, 0.3, 'Prelude', { fs: 0.027, c: '#f0f0f0' }),
        tx(t, 0.07, 0.88, 0.5, 'Your Name — solo cello', { fs: 0.022, c: '#f0f0f0' }),
        cap(t, 0.5, 0.884, 0.43, '12.05.27 · 19.30', { al: 'right', c: '#ececec', fs: 0.013 })];
    } },
    { k: 'ed-video', cat: 'social', shape: 'story', label: 'New video', make: () => {
      const t = T('story');
      return [{ t: 'bg', c: '#1a1a1a', pat: '', a: 1 },
        ph(0, 0, 1, 1, { f: '#4a4744', look: DEEP, hy: 0.22 }),
        shade(0, 0, 1, 0.14, 'rgba(20,20,20,0.55)', 'rgba(20,20,20,0)'),
        shade(0, 0.5, 1, 0.5, 'rgba(20,20,20,0)', 'rgba(20,20,20,0.94)'),
        cap(t, 0.06, 0.035, 0.45, 'Studio sessions', { c: '#eeeeee', fs: 0.013 }), cap(t, 0.5, 0.035, 0.44, 'Nº 07 · 2027', { al: 'right', c: '#eeeeee', fs: 0.013 }),
        circle(0.5, 0.42, 0.17, 1.778, { f: 'rgba(20,20,20,0.25)', lc: '#f4f2ee', lw: 0.0018, grp: 'play' }),
        { t: 'shape', k: 'triangle', x: 0.508, y: 0.42, w: 0.05, h: 0.026, f: '#f4f2ee', a: 1, rot: Math.PI / 2, grp: 'play' },
        cap(t, 0.06, 0.7, 0.5, 'New video', { c: '#d9d4cc', fs: 0.013 }),
        tx(t, 0.055, 0.72, 0.89, 'Élégie', { b: 1, caps: 1, fs: 0.15, lh: 0.95, c: '#f6f4f0', fit: 1, mh: 0.1 }),
        tx(t, 0.06, 0.82, 0.72, 'Gabriel Fauré, Op. 24. Recorded live in the hall, in one take.', { fs: 0.022, lh: 1.45, c: '#d9d4cc', fit: 1, mh: 0.05 }),
        rule(0.06, 0.915, 0.88, '#f4f2ee', 0.0012),
        cap(t, 0.06, 0.93, 0.44, 'Link in bio', { c: '#eeeeee', fs: 0.013 }), cap(t, 0.5, 0.93, 0.44, 'Watch now →', { al: 'right', c: '#eeeeee', fs: 0.013 })];
    } },
    { k: 'st-tonight', cat: 'social', shape: 'story', label: 'Concert tonight', make: () => {
      const t = T('story');
      return [{ t: 'bg', c: '#141414', pat: '', a: 1 },
        ph(0, 0, 1, 0.6, { f: '#47443f', look: DEEP, hy: 0.42 }),
        shade(0, 0.42, 1, 0.19, 'rgba(20,20,20,0)', 'rgba(20,20,20,1)'),
        cap(t, 0.07, 0.04, 0.6, 'Live · Lucerne', { c: LIGHT, fs: 0.013 }),
        dis(t, 0.05, 0.53, 0.9, 'Tonight', { fs: 0.26, c: '#f2efe9', mh: 0.14 }),
        ser(t, 0.07, 0.69, 0.86, 'Cello & piano', { i: 1, fs: 0.06, c: '#f2efe9', mh: 0.05 }),
        tx(t, 0.07, 0.745, 0.86, 'Bach · Schumann · Fauré · Brahms', { fs: 0.024, c: LIGHT2, fit: 1 }),
        rule(0.07, 0.79, 0.86, LIGHT, 0.0012),
        ser(t, 0.07, 0.805, 0.42, '19:30', { fs: 0.09, c: '#f2efe9', mh: 0.06 }),
        cap(t, 0.5, 0.815, 0.43, 'Concert Hall\nMain Street 1', { al: 'right', lh: 1.6, fs: 0.014, c: LIGHT }),
        box(0.07, 0.91, 0.86, 0.045, '', { lc: LIGHT, lw: 0.0012 }),
        cap(t, 0.07, 0.924, 0.86, 'Tickets at the door · link in bio', { al: 'center', c: LIGHT, fs: 0.013 })];
    } },
    { k: 'st-programme', cat: 'social', shape: 'story', label: 'Tonight’s programme', make: () => {
      const t = T('story'), out = [{ t: 'bg', c: '#efebe4', pat: '', a: 1 },
        cap(t, 0.08, 0.05, 0.84, 'Tonight’s programme', { al: 'center', fs: 0.013, ls: 0.4 }),
        ser(t, 0.08, 0.072, 0.84, 'Cello & piano', { fs: 0.075, al: 'center', i: 1, mh: 0.06 }),
        rule(0.44, 0.14, 0.12, ED.red, 0.002)];
      [[0.175, 'J. S. Bach', 'Suite No. 3', 'in C major, BWV 1009'], [0.31, 'Robert Schumann', 'Fantasiestücke', 'Op. 73'], [0.485, 'Gabriel Fauré', 'Élégie', 'Op. 24'], [0.62, 'Johannes Brahms', 'Sonata No. 1', 'in E minor, Op. 38']].forEach(([y, who, what, more]) => {
        out.push(cap(t, 0.08, y, 0.84, who, { al: 'center', fs: 0.0135, ls: 0.3 }), ser(t, 0.08, y + 0.022, 0.84, what, { fs: 0.05, al: 'center', mh: 0.04 }),
          tx(t, 0.08, y + 0.07, 0.84, more, { ff: 'cormorant', i: 1, fs: 0.03, al: 'center', c: ED.soft }));
      });
      out.push(cap(t, 0.08, 0.448, 0.84, 'Interval', { al: 'center', fs: 0.012, c: ED.red, ls: 0.5 }),
        ph(0.08, 0.76, 0.84, 0.16),
        cap(t, 0.08, 0.94, 0.84, 'Your Name, cello · Partner Name, piano', { al: 'center', fs: 0.012, b: 0 }));
      return out;
    } },
    { k: 'st-spots', cat: 'social', shape: 'story', label: 'New students welcome', make: () => {
      const t = T('story'), out = [{ t: 'bg', c: '#ebe6de', pat: '', a: 1 },
        cap(t, 0.08, 0.05, 0.6, 'Cello studio · 2027/28', { fs: 0.013 }),
        ser(t, 0.08, 0.08, 0.84, 'New\nstudents\nwelcome', { fs: 0.12, lh: 0.95, mh: 0.2 }),
        ph(0.3, 0.33, 0.62, 0.36, { mask: 'arch' })];
      [['Children from six', 'Saturdays'], ['Teenagers & adults', 'Weekdays'], ['Chamber music', 'Monthly']].forEach(([a, b], i) => {
        const y = 0.73 + i * 0.05;
        out.push(ser(t, 0.08, y, 0.56, a, { fs: 0.03, mh: 0.035 }), cap(t, 0.6, y + 0.008, 0.32, b, { al: 'right', fs: 0.012 }), rule(0.08, y + 0.04, 0.84, ED.line, 0.0012));
      });
      out.push(ser(t, 0.08, 0.89, 0.84, 'Message me for a trial lesson', { i: 1, fs: 0.034, mh: 0.04 }), cap(t, 0.08, 0.94, 0.84, '@yourstudio', { fs: 0.013, b: 0 }));
      return out;
    } },
    // ---------------- portrait posts, 4:5 ----------------
    { k: 'ed-quote', cat: 'social', shape: 'post', label: 'Quote card', make: () => {
      const t = T('post');
      return [{ t: 'bg', c: '#e5dfd6', pat: '', a: 1 },
        ph(0.56, 0, 0.44, 1),
        cap(t, 0.07, 0.05, 0.42, 'Notes from the studio', { fs: 0.012 }),
        tx(t, 0.07, 0.25, 0.12, '“', { ff: 'playfair', fs: 0.12, lh: 0.8, c: ED.red }),
        tx(t, 0.07, 0.34, 0.44, 'Music is what feelings sound like.', { ff: 'cormorant', fs: 0.06, lh: 1.08, fit: 1, mh: 0.32 }),
        rule(0.07, 0.7, 0.06, ED.ink, 0.0012),
        tx(t, 0.07, 0.715, 0.44, 'a note for every student', { ff: 'cormorant', i: 1, fs: 0.026, c: ED.soft }),
        cap(t, 0.07, 0.93, 0.42, '@yourstudio', { b: 0, fs: 0.012 })];
    } },
    { k: 'ed-bigword', cat: 'social', shape: 'post', label: 'Big word over a photo', make: () => {
      const t = T('post');
      return [{ t: 'bg', c: '#bebbb6', pat: '', a: 1 },
        ph(0.27, 0, 0.73, 1, { f: '#a8a49e', hx: 0.22, hy: 0.5 }),
        vt(t, 0.745, 0.5, 0.97, 'Suites', { ff: 'anton', fs: 0.4, caps: 1, c: '#f4f3f0', lh: 0.86, fit: 1, mh: 0.3 }, 1.25),
        tx(t, 0.04, 0.38, 0.21, 'Not merely notes,\nbut what lives\nbetween them.', { ff: 'anton', fs: 0.017, al: 'right', lh: 1.3 }),
        tx(t, 0.04, 0.47, 0.21, 'Six suites,\none cello,\none evening.', { ff: 'anton', fs: 0.017, al: 'right', lh: 1.3 }),
        tx(t, 0.04, 0.56, 0.21, 'Crafted with\npatience by\nYour Name.', { ff: 'anton', fs: 0.017, al: 'right', lh: 1.3 }),
        cap(t, 0.04, 0.045, 0.21, 'J. S. Bach', { fs: 0.012 }),
        vt(t, 0.07, 0.83, 0.26, 'Bach · cello suites', { fs: 0.013, caps: 1, ls: 0.25, b: 0 }, 1.25)];
    } },
    { k: 'ed-post', cat: 'social', shape: 'post', label: 'Studio post, olive', make: () => {
      const t = T('post'), out = [{ t: 'bg', c: ED.olive, pat: '', a: 1 },
        vt(t, 0.12, 0.5, 0.98, 'Practice', { ff: 'playfair', fs: 0.21, c: '#55604f', lh: 0.95, fit: 1, mh: 0.2 }, 1.25),
        ph(0.3, 0.06, 0.63, 0.4, { f: '#66705e', rr: 0.08 }),
        ser(t, 0.3, 0.49, 0.63, 'Practise\nslowly.', { fs: 0.075, lh: 0.98, c: '#eef0e8', mh: 0.15 }),
        cap(t, 0.3, 0.665, 0.63, 'Three things I tell every student', { c: '#c4ccb8', fs: 0.012 })];
      ['Half the tempo, twice the attention.', 'Stop before the mistake, not after it.', 'Listen to the end of every note.'].forEach((s, i) => {
        const y = 0.7 + i * 0.078;
        out.push({ t: 'shape', k: 'round', x: 0.615, y: y + 0.0325, w: 0.63, h: 0.065, f: 'rgba(238,240,232,0.09)', lc: 'rgba(238,240,232,0.25)', lw: 0.0009, a: 1, rot: 0 },
          tx(t, 0.33, y + 0.017, 0.07, '0' + (i + 1), { ff: 'playfair', fs: 0.024, c: '#eef0e8' }),
          tx(t, 0.41, y + 0.021, 0.5, s, { fs: 0.017, c: '#eef0e8', fit: 1, mh: 0.03 }));
      });
      out.push(cap(t, 0.3, 0.95, 0.4, '@yourstudio', { c: '#c4ccb8', b: 0, fs: 0.012 }), cap(t, 0.6, 0.95, 0.33, 'Save for later', { al: 'right', c: '#c4ccb8', b: 0, fs: 0.012 }));
      return out;
    } },
    { k: 'po-tip', cat: 'social', shape: 'post', label: 'Practice tip, one of a series', make: () => {
      const t = T('post');
      return [{ t: 'bg', c: '#f1ede7', pat: '', a: 1 },
        cap(t, 0.07, 0.05, 0.5, 'Practice tip', { fs: 0.012 }), cap(t, 0.6, 0.05, 0.33, '3 / 5', { al: 'right', fs: 0.012 }),
        dis(t, 0.05, 0.08, 0.6, '03', { fs: 0.42, c: ED.sage2, lh: 0.9, mh: 0.33 }),
        ser(t, 0.07, 0.47, 0.86, 'Practise the shift,\nnot the note.', { fs: 0.07, lh: 1.05, mh: 0.2 }),
        tx(t, 0.07, 0.67, 0.72, 'Slide slowly between the two notes and listen to the path, not only the arrival. Then play it in rhythm, then up to tempo.', { ff: 'cormorant', fs: 0.03, lh: 1.4, c: ED.soft, fit: 1, mh: 0.17 }),
        rule(0.07, 0.9, 0.86, ED.ink, 0.0012),
        cap(t, 0.07, 0.92, 0.45, '@yourstudio', { fs: 0.012, b: 0 }), cap(t, 0.5, 0.92, 0.43, 'Swipe for the next →', { al: 'right', fs: 0.012 })];
    } },
    { k: 'po-learning', cat: 'social', shape: 'post', label: 'Now learning', make: () => {
      const t = T('post');
      return [{ t: 'bg', c: '#efebe4', pat: '', a: 1 },
        ph(0, 0, 1, 0.58, { hy: 0.5 }),
        cap(t, 0.07, 0.62, 0.5, 'Now learning', { c: ED.red, fs: 0.013 }),
        ser(t, 0.07, 0.645, 0.86, 'Élégie, Op. 24', { i: 1, fs: 0.075, mh: 0.07 }),
        tx(t, 0.07, 0.725, 0.86, 'Gabriel Fauré', { ff: 'cormorant', fs: 0.034 }),
        rule(0.07, 0.83, 0.86, ED.line, 0.003), rule(0.07, 0.83, 0.52, ED.ink, 0.003),
        cap(t, 0.07, 0.848, 0.45, 'Week 3 of 5', { fs: 0.012 }), cap(t, 0.5, 0.848, 0.43, '60 %', { al: 'right', fs: 0.012 }),
        cap(t, 0.07, 0.935, 0.86, '@yourstudio · practice diary', { fs: 0.012, b: 0 })];
    } },
    // ---------------- square posts, 1:1 ----------------
    { k: 'ed-redquote', cat: 'social', shape: 'sq', label: 'Quote poster, deep red', make: () => {
      const t = T('sq');
      return [{ t: 'bg', c: '#7a1b1b', pat: '', a: 1 },
        ph(0, 0, 0.5, 1, { f: '#4b2b29', look: DEEP, hy: 0.72 }),
        dis(t, 0.38, 0.06, 0.58, 'Music\ngives\na soul\nto the\nuniverse', { fs: 0.12, lh: 0.88, c: '#efe4d8', mh: 0.7 }),
        tx(t, 0.38, 0.8, 0.58, 'after Plato', { ff: 'playfair', i: 1, fs: 0.04, c: '#efe4d8' }),
        cap(t, 0.38, 0.9, 0.58, '@yourstudio', { c: '#d9c3b5', b: 0, fs: 0.013 })];
    } },
    { k: 'sq-concert', cat: 'social', shape: 'sq', label: 'Concert announcement', make: () => {
      const t = T('sq');
      return [{ t: 'bg', c: '#e7dfd1', pat: '', a: 1 },
        box(0.52, 0.08, 0.41, 0.6, ED.red), ph(0.47, 0.12, 0.41, 0.6),
        cap(t, 0.06, 0.06, 0.4, 'Live in concert', { c: ED.red, fs: 0.013 }),
        ser(t, 0.05, 0.12, 0.42, '14.\n06', { fs: 0.17, lh: 0.9, mh: 0.33 }),
        dis(t, 0.06, 0.765, 0.88, 'Cello & piano', { fs: 0.1, mh: 0.1 }),
        cap(t, 0.06, 0.9, 0.55, 'Saturday · 7.30 pm · Concert Hall', { fs: 0.013 }),
        cap(t, 0.62, 0.9, 0.32, 'Free entry', { al: 'right', fs: 0.013, c: ED.red })];
    } },
    { k: 'sq-quote', cat: 'social', shape: 'sq', label: 'Quote, type only', make: () => {
      const t = T('sq');
      return [{ t: 'bg', c: '#f1ede7', pat: '', a: 1 },
        tx(t, 0.1, 0.1, 0.8, '“', { ff: 'playfair', fs: 0.16, al: 'center', c: ED.red, lh: 0.8 }),
        tx(t, 0.1, 0.3, 0.8, 'Practise as if the hall were listening, and play as if no one were.', { ff: 'cormorant', fs: 0.056, lh: 1.15, al: 'center', fit: 1, mh: 0.38 }),
        rule(0.46, 0.75, 0.08, ED.ink, 0.0012),
        cap(t, 0.1, 0.78, 0.8, 'Your Name · cello studio', { al: 'center', fs: 0.013 })];
    } },
    { k: 'sq-thanks', cat: 'social', shape: 'sq', label: 'Thank you, one photo in strips', make: () => {
      const t = T('sq');
      return [{ t: 'bg', c: '#121212', pat: '', a: 1 },
        ser(t, 0.06, 0.06, 0.88, 'Thank you', { i: 1, fs: 0.11, c: '#f2efe9', mh: 0.13 }),
        cap(t, 0.06, 0.2, 0.88, 'For a full hall · 14.06.2027', { c: LIGHT2, fs: 0.013 }),
        ph(0.06, 0.3, 0.27, 0.6, { link: 't', f: ED.phD }), ph(0.365, 0.3, 0.27, 0.6, { link: 't', f: ED.phD }), ph(0.67, 0.3, 0.27, 0.6, { link: 't', f: ED.phD }),
        cap(t, 0.06, 0.935, 0.88, 'Your Name & friends', { c: LIGHT, fs: 0.013 })];
    } },
    { k: 'sq-spaced', cat: 'social', shape: 'sq', label: 'Spaced word over a photo', make: () => {
      const t = T('sq');
      return [{ t: 'bg', c: '#1e2a26', pat: '', a: 1 },
        ph(0, 0, 1, 1, { f: '#34423c', look: DEEP, hy: 0.25 }),
        cap(t, 0.08, 0.05, 0.84, 'Studio diary · Nº 12', { al: 'center', c: LIGHT, ls: 0.4, fs: 0.013 }),
        tx(t, 0.02, 0.46, 0.96, 'Practice', { b: 1, caps: 1, fs: 0.06, ls: 1.1, al: 'center', c: '#f3f5f3', fit: 1 }),
        cap(t, 0.08, 0.92, 0.84, '@yourstudio', { al: 'center', c: LIGHT, ls: 0.4, fs: 0.013 })];
    } },
  ];
}

// ---------- more editorial pages (A4), and grown-up versions of pages that looked like a child's ----------
// (a layout here with the key of an older one takes its place: favourites and recents still find it)
export function editorialMore(H) {
  const { tbP, box, rule, vrule } = H;
  const { ph, tx, cap, dis, ser, barcode } = kit(H);
  const T = () => tbP(false);
  const sq = (x, y, s, col = ED.ink, o = {}) => box(x, y, s, s / 1.414, '', { lc: col, lw: 0.0009, ...o });
  return [
    // ---------------- concerts ----------------
    { k: 'ed-season', cat: 'concert', label: 'Concert season', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ebe7e0', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Concert season'), cap(t, 0.55, 0.04, 0.38, 'Lucerne', { al: 'right' }),
        dis(t, 0.06, 0.065, 0.88, 'Season\n26 / 27', { fs: 0.17, lh: 0.86, mh: 0.31 }),
        ph(0.52, 0.4, 0.42, 0.3),
        tx(t, 0.52, 0.72, 0.42, 'Five evenings of cello: a concerto, the Bach suites by candlelight, a recital with piano, a masterclass open to all and a finale with the quartet.', { ff: 'cormorant', fs: 0.019, lh: 1.45, c: ED.soft, fit: 1, mh: 0.12 }),
        cap(t, 0.52, 0.85, 0.42, 'Subscriptions · yourname.com', { c: ED.red })];
      [['18.10', 'Opening night', 'Elgar · Dvořák'], ['22.11', 'Bach by candlelight', 'The six suites'], ['14.01', 'Cello & piano', 'Brahms · Fauré'], ['08.03', 'Masterclass', 'Open to listeners'], ['21.05', 'Season finale', 'Haydn · Ravel']].forEach(([d, ttl, sub], i) => {
        const y = 0.4 + i * 0.1;
        out.push(dis(t, 0.07, y, 0.1, '0' + (i + 1), { fs: 0.034, c: ED.red, lh: 1 }), cap(t, 0.17, y + 0.004, 0.25, d),
          ser(t, 0.17, y + 0.024, 0.3, ttl, { fs: 0.024, mh: 0.032 }), tx(t, 0.17, y + 0.058, 0.3, sub, { fs: 0.0125, c: ED.soft }), rule(0.07, y + 0.088, 0.4, ED.line, 0.0009));
      });
      out.push(rule(0.07, 0.93, 0.86, ED.ink, 0.0012), cap(t, 0.07, 0.945, 0.5, 'All concerts at 7.30 pm · Concert Hall', { b: 0 }));
      return out;
    } },
    { k: 'ed-tickets', cat: 'concert', label: 'Tickets, four to a page', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
      for (let i = 0; i < 4; i++) {
        const y = 0.045 + i * 0.235, h = 0.205, g = 'tk' + i;
        out.push(box(0.07, y, 0.86, h, '#f4f1eb', { lc: ED.ink, lw: 0.0009, grp: g }), { ...vrule(0.71, y + 0.012, h - 0.024, ED.ink), grp: g },
          { ...cap(t, 0.1, y + 0.025, 0.55, 'Cello recital · concert series'), grp: g },
          { ...ser(t, 0.1, y + 0.05, 0.58, 'Ana Ferreira', { fs: 0.046, mh: 0.06 }), grp: g },
          { ...tx(t, 0.1, y + 0.118, 0.58, 'Saturday 14 June · 7.30 pm · Concert Hall', { fs: 0.0135 }), grp: g },
          { ...cap(t, 0.1, y + 0.165, 0.4, 'Row F · Seat 12', { c: ED.red }), grp: g },
          { ...cap(t, 0.73, y + 0.025, 0.18, 'Admit one', { al: 'center' }), grp: g },
          { ...dis(t, 0.73, y + 0.055, 0.18, 'CHF 25', { fs: 0.034, al: 'center', lh: 1, mh: 0.04 }), grp: g },
          { ...cap(t, 0.73, y + 0.105, 0.18, 'Nº 000' + (i + 1), { al: 'center', b: 0 }), grp: g },
          ...barcode(t, 0.76, y + 0.14, 0.12, 0.028, ED.ink, g));
      }
      return out;
    } },
    { k: 'ed-progin', cat: 'concert', label: 'Programme inside, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Programme'), cap(t, 0.55, 0.04, 0.38, 'Saturday 14 June', { al: 'right' }), rule(0.07, 0.062, 0.86, ED.ink, 0.0012),
        ser(t, 0.07, 0.08, 0.5, 'Tonight', { i: 1, fs: 0.08, mh: 0.08 }),
        cap(t, 0.62, 0.11, 0.31, 'About the music', { c: ED.red })];
      const W = [['Johann Sebastian Bach', 'Suite No. 3 in C major', 'Prélude · Allemande · Courante · Sarabande · Bourrées · Gigue', '22′'], ['Robert Schumann', 'Fantasiestücke, Op. 73', 'Zart und mit Ausdruck · Lebhaft, leicht · Rasch und mit Feuer', '11′'], null, ['Gabriel Fauré', 'Élégie, Op. 24', 'Molto adagio', '7′'], ['Johannes Brahms', 'Sonata No. 1 in E minor, Op. 38', 'Allegro non troppo · Allegretto quasi Menuetto · Allegro', '26′']];
      let y = 0.2;
      for (const w of W) {
        if (!w) { out.push(cap(t, 0.07, y, 0.5, 'Interval', { c: ED.red, ls: 0.5 }), rule(0.07, y + 0.025, 0.5, ED.line, 0.0009)); y += 0.06; continue; }
        out.push(cap(t, 0.07, y, 0.42, w[0]), cap(t, 0.49, y, 0.08, w[3], { al: 'right', b: 0 }), ser(t, 0.07, y + 0.02, 0.5, w[1], { fs: 0.026, mh: 0.07 }),
          tx(t, 0.07, y + 0.062, 0.5, w[2], { ff: 'cormorant', i: 1, fs: 0.018, c: ED.soft, lh: 1.35 }));
        y += 0.135;
      }
      out.push(tx(t, 0.62, 0.14, 0.31, 'Bach’s suites are dances for a single voice that still sounds like many. Schumann wrote his three fantasy pieces in two days in 1849, each growing out of the one before.\n\nFauré planned the Élégie as the slow movement of a sonata; it became one of the best-loved pieces on its own. Brahms keeps the cello low and dark, and ends with a fugue on a theme from Bach: a nod to the composer who opened the evening.', { ff: 'cormorant', fs: 0.0175, lh: 1.5, fit: 1, mh: 0.5 }),
        vrule(0.595, 0.11, 0.6, ED.line),
        rule(0.07, 0.86, 0.86, ED.ink, 0.0012),
        ser(t, 0.07, 0.875, 0.42, 'Your Name', { fs: 0.024, mh: 0.03 }), cap(t, 0.07, 0.91, 0.42, 'Cello', { b: 0 }),
        ser(t, 0.51, 0.875, 0.42, 'Partner Name', { fs: 0.024, al: 'right', mh: 0.03 }), cap(t, 0.51, 0.91, 0.42, 'Piano', { b: 0, al: 'right' }));
      return out;
    } },
    { k: 'ed-duo', cat: 'concert', label: 'Duo recital, two portraits', make: () => {
      const t = T();
      return [{ t: 'bg', c: '#111111', pat: '', a: 1 },
        ph(0, 0, 0.497, 0.64, { f: ED.phD, look: DEEP }), ph(0.503, 0, 0.497, 0.64, { f: ED.phD, look: DEEP }),
        dis(t, 0.04, 0.565, 0.92, 'Duo', { fs: 0.34, al: 'center', c: '#efebe4', lh: 0.84, mh: 0.24 }),
        cap(t, 0.07, 0.83, 0.4, 'Your Name\ncello', { c: '#efebe4', lh: 1.6 }), cap(t, 0.53, 0.83, 0.4, 'Partner Name\npiano', { c: '#efebe4', lh: 1.6, al: 'right' }),
        rule(0.07, 0.885, 0.86, '#efebe4', 0.0009),
        ser(t, 0.07, 0.9, 0.86, 'Beethoven · Debussy · Shostakovich', { i: 1, fs: 0.026, al: 'center', c: '#efebe4', mh: 0.035 }),
        cap(t, 0.07, 0.945, 0.86, 'Saturday 14 June · 7.30 pm · Concert Hall', { al: 'center', c: '#bdb8b0' })];
    } },
    // ---------------- career ----------------
    { k: 'ed-cv', cat: 'career', label: 'CV, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f1eee8', pat: '', a: 1 },
        dis(t, 0.06, 0.05, 0.6, 'Your\nName', { fs: 0.13, lh: 0.86, mh: 0.24 }),
        cap(t, 0.06, 0.29, 0.56, 'Cellist · teacher · Lucerne'),
        ph(0.68, 0.05, 0.26, 0.27),
        rule(0.06, 0.345, 0.88, ED.ink, 0.0012),
        cap(t, 0.06, 0.37, 0.24, 'Contact', { c: ED.red }),
        tx(t, 0.06, 0.392, 0.26, 'name@mail.com\n+41 00 000 00 00\nyourname.com', { fs: 0.0125, lh: 1.6 }),
        cap(t, 0.06, 0.47, 0.24, 'Languages', { c: ED.red }),
        tx(t, 0.06, 0.492, 0.26, 'Portuguese, native\nGerman, fluent\nEnglish, fluent', { fs: 0.0125, lh: 1.6 }),
        cap(t, 0.06, 0.57, 0.24, 'Teachers', { c: ED.red }),
        tx(t, 0.06, 0.592, 0.26, 'Name Surname\nName Surname', { fs: 0.0125, lh: 1.6 }),
        vrule(0.34, 0.37, 0.56, ED.line)];
      let y = 0.37;
      const CV = [
        ['Education', [['2024–26', 'Master of Arts in Performance', 'University of Music, City'], ['2020–24', 'Bachelor of Arts in Music', 'Conservatoire, City']]],
        ['Performance', [['2025', 'Soloist, Elgar Concerto', 'Youth orchestra, City'], ['since 2024', 'String quartet', 'Concerts in Switzerland and Portugal'], ['2023', 'Principal cello', 'Academy orchestra']]],
        ['Teaching', [['since 2022', 'Cello teacher, music school', 'Pupils from six to adult, chamber groups'], ['every summer', 'Orchestra camp', 'Teacher and conductor']]],
        ['Prizes', [['2024', 'First prize, chamber music competition', 'with the string quartet']]]];
      for (const [sec, rows] of CV) {
        out.push(cap(t, 0.37, y, 0.4, sec, { c: ED.red })); y += 0.028;
        for (const [yr, what, where] of rows) { out.push(tx(t, 0.37, y, 0.13, yr, { fs: 0.0122, b: 1 }), ser(t, 0.5, y - 0.002, 0.44, what, { fs: 0.017, mh: 0.025 }), tx(t, 0.5, y + 0.022, 0.44, where, { fs: 0.0122, c: ED.soft })); y += 0.052; }
        y += 0.012;
      }
      return out;
    } },
    { k: 'ed-repertoire', cat: 'career', label: 'Repertoire, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#efebe4', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Repertoire'), cap(t, 0.55, 0.04, 0.38, 'Updated 2027', { al: 'right' }),
        ser(t, 0.07, 0.06, 0.86, 'Your Name', { fs: 0.07, mh: 0.08 }), cap(t, 0.07, 0.14, 0.5, 'Cello', { b: 0 }), rule(0.07, 0.165, 0.86, ED.ink, 0.0012)];
      const S = [['Concertos', [['Haydn', 'Concerto in C major, Hob. VIIb:1'], ['Elgar', 'Concerto in E minor, Op. 85'], ['Saint-Saëns', 'Concerto No. 1 in A minor, Op. 33'], ['Dvořák', 'Concerto in B minor, Op. 104']]], ['Sonatas', [['Beethoven', 'Sonata No. 3 in A major, Op. 69'], ['Brahms', 'Sonata No. 1 in E minor, Op. 38'], ['Debussy', 'Sonata in D minor'], ['Shostakovich', 'Sonata in D minor, Op. 40']]], ['Solo works', [['Bach', 'Suites Nos. 1–6, BWV 1007–1012'], ['Cassadó', 'Suite for solo cello'], ['Britten', 'Suite No. 1, Op. 72']]], ['Chamber music', [['Schubert', 'Piano Trio No. 1 in B-flat, D. 898'], ['Dvořák', 'Piano Trio No. 4, “Dumky”'], ['Ravel', 'String Quartet in F major'], ['Haydn', 'String Quartets, Op. 76']]]];
      S.forEach(([sec, rows], k) => {
        const x = 0.07 + (k % 2) * 0.45; let y = 0.2 + Math.floor(k / 2) * 0.37;
        out.push(cap(t, x, y, 0.4, sec, { c: ED.red })); y += 0.03;
        for (const [who, what] of rows) { out.push(ser(t, x, y, 0.4, who, { fs: 0.019, mh: 0.025 }), tx(t, x, y + 0.026, 0.4, what, { ff: 'cormorant', i: 1, fs: 0.017, c: ED.soft }), rule(x, y + 0.058, 0.41, ED.line, 0.0008)); y += 0.07; }
      });
      out.push(cap(t, 0.07, 0.945, 0.86, 'Full list and recordings on request · name@mail.com', { b: 0, al: 'center' }));
      return out;
    } },
    { k: 'ed-bio', cat: 'career', label: 'Biography, editorial', make: () => {
      const t = T();
      return [{ t: 'bg', c: '#e9e6e0', pat: '', a: 1 },
        ph(0, 0, 1, 0.48, { hy: 0.5 }),
        ser(t, 0.07, 0.52, 0.6, 'Your Name', { fs: 0.07, mh: 0.08 }),
        cap(t, 0.07, 0.6, 0.5, 'Cellist', { c: ED.red }),
        tx(t, 0.07, 0.64, 0.55, 'Your Name was born in Porto and lives in Lucerne, where they studied with Name Surname. As a soloist and chamber musician they have played across Switzerland and Portugal, and with their string quartet since 2024.\n\nAlongside the stage they teach cellists of every age, and every summer conduct the strings at an orchestra camp for young players.', { ff: 'cormorant', fs: 0.0195, lh: 1.5, fit: 1, mh: 0.28 }),
        vrule(0.67, 0.53, 0.38, ED.line),
        cap(t, 0.7, 0.53, 0.23, 'Selected', { c: ED.red }),
        tx(t, 0.7, 0.555, 0.23, 'Soloist with the youth orchestra, 2025\n\nFirst prize, chamber music competition, 2024\n\nMaster of Arts in Performance, 2026', { ff: 'cormorant', i: 1, fs: 0.0165, lh: 1.4, fit: 1, mh: 0.3 }),
        rule(0.07, 0.93, 0.86, ED.ink, 0.0012), cap(t, 0.07, 0.945, 0.5, 'yourname.com', { b: 0 }), cap(t, 0.5, 0.945, 0.43, 'name@mail.com', { b: 0, al: 'right' })];
    } },
    // ---------------- teaching ----------------
    { k: 'ed-report', cat: 'teach', label: 'Progress report, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Progress report · autumn term'), cap(t, 0.55, 0.04, 0.38, 'Cello studio', { al: 'right' }),
        ser(t, 0.07, 0.06, 0.86, 'Student Name', { fs: 0.065, mh: 0.075 }), cap(t, 0.07, 0.135, 0.5, 'Cello · grade 4', { b: 0 }),
        rule(0.07, 0.165, 0.86, ED.ink, 0.0012), cap(t, 0.55, 0.18, 0.38, 'Beginning  ·  Growing  ·  Secure', { al: 'right', b: 0, ls: 0.1 })];
      ['Sound and bowing', 'Intonation', 'Rhythm and pulse', 'Reading music', 'Shifting and vibrato', 'Musical shape', 'Practice at home'].forEach((s, i) => {
        const y = 0.21 + i * 0.06;
        out.push(ser(t, 0.07, y, 0.5, s, { fs: 0.02, mh: 0.03 }));
        for (let d = 0; d < 5; d++) out.push(sq(0.72 + d * 0.043, y + 0.002, 0.026));
        out.push(rule(0.07, y + 0.045, 0.86, ED.line, 0.0008));
      });
      out.push(cap(t, 0.07, 0.66, 0.5, 'Comments', { c: ED.red }), ...[0, 1, 2, 3, 4].map((i) => rule(0.07, 0.71 + i * 0.038, 0.86, ED.line, 0.0009)),
        rule(0.6, 0.93, 0.33, ED.ink, 0.0009), cap(t, 0.6, 0.94, 0.33, 'Teacher', { b: 0, al: 'right' }));
      return out;
    } },
    { k: 'ed-assign', cat: 'teach', label: 'This week’s practice, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'For my student'), cap(t, 0.55, 0.04, 0.38, 'Week of …', { al: 'right' }),
        ser(t, 0.07, 0.06, 0.86, 'This week’s practice', { fs: 0.06, mh: 0.07 }), rule(0.07, 0.14, 0.86, ED.ink, 0.0012)];
      [['Warm-up', 'Open strings, long bows, four counts each', '5'], ['Scale', 'G major, two octaves, slurred in pairs', '5'], ['Study', 'No. 3, bars 1–12: slowly, then a little faster', '10'], ['Piece', 'The middle section: the shift in bar 21, five times right', '10']].forEach(([h, what, min], i) => {
        const y = 0.17 + i * 0.105;
        out.push(dis(t, 0.07, y, 0.08, '0' + (i + 1), { fs: 0.04, c: ED.sage2, lh: 1 }), cap(t, 0.17, y + 0.004, 0.5, h, { c: ED.red }),
          ser(t, 0.17, y + 0.026, 0.6, what, { fs: 0.021, mh: 0.06 }), tx(t, 0.79, y + 0.02, 0.14, min + ' min', { ff: 'playfair', i: 1, fs: 0.022, al: 'right' }), rule(0.07, y + 0.088, 0.86, ED.line, 0.0009));
      });
      out.push(cap(t, 0.07, 0.62, 0.86, 'Each day you practise, tick a box'));
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => out.push(sq(0.07 + i * 0.125, 0.655, 0.07), cap(t, 0.07 + i * 0.125, 0.71, 0.07, d, { al: 'center', b: 0 })));
      out.push(cap(t, 0.07, 0.77, 0.86, 'A question for the next lesson', { c: ED.red }), ...[0, 1, 2].map((i) => rule(0.07, 0.815 + i * 0.038, 0.86, ED.line, 0.0009)));
      return out;
    } },
    // ---------------- practice ----------------
    { k: 'ed-goals', cat: 'practice', label: 'Goals for the term, editorial', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#ebe7e0', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'This term'), dis(t, 0.06, 0.06, 0.88, 'Three\ngoals', { fs: 0.15, lh: 0.86, mh: 0.28 })];
      ['A piece to play by heart', 'A skill to master', 'A concert or exam to prepare'].forEach((g, i) => {
        const y = 0.36 + i * 0.2;
        out.push(dis(t, 0.07, y, 0.12, '0' + (i + 1), { fs: 0.06, c: ED.sage2, lh: 1 }), ser(t, 0.2, y + 0.005, 0.73, g, { fs: 0.028, mh: 0.04 }));
        ['First step', 'Halfway', 'Done when'].forEach((s, j) => { const yy = y + 0.055 + j * 0.035; out.push(sq(0.2, yy, 0.02), cap(t, 0.235, yy + 0.002, 0.16, s, { b: 0 }), rule(0.4, yy + 0.018, 0.53, ED.line, 0.0009)); });
      });
      return out;
    } },
    { k: 'p-journal', cat: 'practice', label: 'Practice journal', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Practice journal'), cap(t, 0.55, 0.04, 0.38, 'Date …', { al: 'right' }),
        ser(t, 0.07, 0.06, 0.5, 'Today', { i: 1, fs: 0.08, mh: 0.08 }),
        ph(0.6, 0.075, 0.33, 0.2),
        cap(t, 0.07, 0.17, 0.3, 'Minutes', { c: ED.red }), dis(t, 0.07, 0.19, 0.3, '30', { fs: 0.07, lh: 1, mh: 0.06 }),
        rule(0.07, 0.3, 0.86, ED.ink, 0.0012),
        cap(t, 0.07, 0.32, 0.4, 'I worked on', { c: ED.red })];
      ['Warm-up: long bows on open strings', 'Scale: G major, two octaves', 'My piece: the middle part, slowly', ''].forEach((s, i) => { const y = 0.35 + i * 0.04; out.push(sq(0.07, y, 0.02), ser(t, 0.11, y - 0.003, 0.8, s, { fs: 0.018, mh: 0.025 }), rule(0.11, y + 0.024, 0.82, ED.line, 0.0008)); });
      out.push(cap(t, 0.07, 0.53, 0.4, 'It felt', { c: ED.red }));
      ['Hard', '', 'Fine', '', 'Easy'].forEach((s, i) => out.push(sq(0.07 + i * 0.09, 0.56, 0.05), cap(t, 0.06 + i * 0.09, 0.6, 0.07, s, { al: 'center', b: 0 })));
      out.push(cap(t, 0.55, 0.53, 0.38, 'Days in a row', { c: ED.red }));
      for (let i = 0; i < 7; i++) out.push({ t: 'shape', k: 'circle', x: 0.565 + i * 0.053, y: 0.575, w: 0.03, h: 0.03 / 1.414, f: '', lc: ED.ink, lw: 0.0009, a: 1, rot: 0 });
      out.push(cap(t, 0.07, 0.66, 0.6, 'One thing I am proud of', { c: ED.red }), ...[0, 1].map((i) => rule(0.07, 0.705 + i * 0.038, 0.86, ED.line, 0.0009)),
        cap(t, 0.07, 0.8, 0.6, 'Tomorrow I will try', { c: ED.red }), ...[0, 1].map((i) => rule(0.07, 0.845 + i * 0.038, 0.86, ED.line, 0.0009)),
        tx(t, 0.07, 0.93, 0.86, 'Slow is smooth, smooth is fast.', { ff: 'playfair', i: 1, fs: 0.02, al: 'center', c: ED.soft }));
      return out;
    } },
    { k: 'p-vision', cat: 'practice', label: 'Music vision board', make: () => {
      const t = T();
      return [{ t: 'bg', c: '#ebe7e0', pat: '', a: 1 },
        cap(t, 0.06, 0.04, 0.5, 'My year in music'), dis(t, 0.06, 0.055, 0.6, '2027', { fs: 0.17, lh: 0.9, mh: 0.13 }),
        ph(0.06, 0.21, 0.43, 0.33), ph(0.52, 0.06, 0.42, 0.2), box(0.52, 0.28, 0.42, 0.26, ED.ink),
        ser(t, 0.55, 0.3, 0.36, 'Learn my\ndream piece', { fs: 0.04, lh: 1.05, c: LIGHT, mh: 0.12 }), cap(t, 0.55, 0.49, 0.36, 'Élégie · Fauré', { c: LIGHT2 }),
        box(0.06, 0.56, 0.27, 0.2, ED.sage), ser(t, 0.08, 0.58, 0.23, 'A little\nevery day', { fs: 0.03, lh: 1.05, c: ED.olive, mh: 0.1 }),
        ph(0.35, 0.56, 0.3, 0.2),
        box(0.67, 0.56, 0.27, 0.2, ED.red), ser(t, 0.69, 0.58, 0.23, 'Play in a\nreal concert', { fs: 0.03, lh: 1.05, c: LIGHT, mh: 0.1 }),
        ph(0.06, 0.78, 0.43, 0.15), box(0.52, 0.78, 0.42, 0.15, '#e0d6c8'), ser(t, 0.54, 0.8, 0.38, 'Join a summer orchestra', { fs: 0.026, c: ED.ink, mh: 0.1 }),
        tx(t, 0.06, 0.95, 0.88, 'Believe in the slow practice.', { ff: 'playfair', i: 1, fs: 0.018, al: 'center', c: ED.soft })];
    } },
    { k: 'p-wish', cat: 'practice', label: 'Repertoire wish list', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f1eee8', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'Repertoire wish list'),
        ser(t, 0.07, 0.06, 0.86, 'Pieces I dream of playing', { fs: 0.05, mh: 0.06 }), rule(0.07, 0.13, 0.86, ED.ink, 0.0012)];
      [['The Swan', 'Saint-Saëns'], ['Suite No. 1: Prélude', 'J. S. Bach'], ['Élégie', 'Fauré'], ['Hungarian Rhapsody', 'Popper'], ['Concerto in E minor', 'Elgar'], ['Le Grand Tango', 'Piazzolla'], ['Kol Nidrei', 'Bruch'], ['Sonata in G minor', 'Chopin']].forEach(([p, who], i) => {
        const x = 0.07 + (i % 2) * 0.45, y = 0.17 + Math.floor(i / 2) * 0.165;
        out.push(ser(t, x, y, 0.08, String(i + 1).padStart(2, '0'), { fs: 0.03, c: ED.red, lh: 1 }), ser(t, x + 0.08, y, 0.33, p, { fs: 0.024, mh: 0.06 }), cap(t, x + 0.08, y + 0.042, 0.33, who, { b: 0 }),
          cap(t, x + 0.08, y + 0.08, 0.15, 'How hard', { b: 0, fs: 0.0085, c: ED.mute }));
        for (let d = 0; d < 5; d++) out.push({ t: 'shape', k: 'circle', x: x + 0.24 + d * 0.03, y: y + 0.088, w: 0.016, h: 0.016 / 1.414, f: '', lc: ED.ink, lw: 0.0008, a: 1, rot: 0 });
        out.push(rule(x, y + 0.12, 0.41, ED.line, 0.0008));
      });
      out.push(ser(t, 0.07, 0.86, 0.86, 'Next to learn: …', { i: 1, fs: 0.026, mh: 0.04 }), rule(0.07, 0.91, 0.86, ED.ink, 0.0009));
      return out;
    } },
    // ---------------- ensembles ----------------
    { k: 'e-quartet', cat: 'ensemble', label: 'Rehearsal plan', make: () => {
      const t = T(), out = [{ t: 'bg', c: '#f3f0e9', pat: '', a: 1 },
        cap(t, 0.07, 0.04, 0.5, 'String quartet'), cap(t, 0.55, 0.04, 0.38, 'Thursday · 18.00–20.30', { al: 'right' }),
        ser(t, 0.07, 0.06, 0.86, 'Rehearsal plan', { fs: 0.06, mh: 0.07 }), rule(0.07, 0.14, 0.86, ED.ink, 0.0012)];
      ['Violin I', 'Violin II', 'Viola', 'Cello'].forEach((r, i) => { const cx = 0.17 + i * 0.22; out.push(ph(cx - 0.07, 0.165, 0.14, 0.1, { mask: 'circle' }), cap(t, cx - 0.1, 0.275, 0.2, r, { al: 'center', c: ED.red }), tx(t, cx - 0.1, 0.295, 0.2, 'Name', { ff: 'playfair', fs: 0.016, al: 'center' })); });
      [['18.00', 'Tune and a slow chorale', 'Listen for the bass line'], ['18.15', 'Haydn, first movement', 'From the top, no stopping'], ['19.00', 'Break', ''], ['19.10', 'Ravel, second movement', 'The pizzicato section, slowly'], ['20.00', 'Play through, recorded', 'Listen back together'], ['20.20', 'Plan the next time', '']].forEach(([tm, what, note], i) => {
        const y = 0.35 + i * 0.065;
        out.push(dis(t, 0.07, y, 0.12, tm, { fs: 0.024, lh: 1 }), ser(t, 0.2, y - 0.002, 0.45, what, { fs: 0.02, mh: 0.03 }), tx(t, 0.66, y + 0.003, 0.27, note, { ff: 'cormorant', i: 1, fs: 0.017, c: ED.soft, al: 'right' }), rule(0.07, y + 0.045, 0.86, ED.line, 0.0008));
      });
      out.push(box(0.07, 0.75, 0.41, 0.19, '', { lc: ED.ink, lw: 0.0009 }), cap(t, 0.09, 0.765, 0.37, 'Tricky spots', { c: ED.red }), ...[0, 1, 2].map((i) => rule(0.09, 0.82 + i * 0.035, 0.37, ED.line, 0.0008)),
        box(0.52, 0.75, 0.41, 0.19, ED.ink), cap(t, 0.54, 0.765, 0.37, 'Next time', { c: LIGHT2 }), tx(t, 0.54, 0.795, 0.37, 'Bring the Haydn parts\nBook the hall', { ff: 'playfair', fs: 0.017, lh: 1.6, c: LIGHT }));
      return out;
    } },
  ];
}

// The practice and teaching sheets made before the editorial look, washed into it: warm paper, deep ink,
// the pale green and blue boxes turned to greige, the handwriting to an italic serif, the round sans to
// Inter. (The children's pages and games keep their crayons.)
const WASH_COL = { '#eef4f0': '#ece7df', '#f6f7fb': '#e6e1d8', '#e3e8ee': '#ddd6cb', '#b9cbd3': '#c4baac', '#567c8d': '#8e1c1c', '#2f4156': '#1c1a18', '#4a5563': '#4a4540', '#6b7480': '#7a746c', '#9aa3ad': '#9a948c', '#fdf6e3': '#ece6db', '#1f2430': '#161616', '#fff3a0': '#ece6db', '#3a3320': '#1c1a18' };
export const WASH_KEYS = ['seating', 'students', 'assign', 'lessonplan', 'gig', 'ladder', 'week', 'log', 'lesson', 'piece', 'scales', 'session', 'month', 'analysis', 'countdown', 'masterclass'];
export function wash(items, measure) {
  const col = (c) => (typeof c === 'string' && WASH_COL[c.toLowerCase()]) || c;
  return items.map((it) => {
    const o = { ...it };
    for (const k of ['f', 'c', 'lc', 'bg', 'g2']) if (typeof o[k] === 'string') o[k] = col(o[k]);
    if (o.t === 'bg' && /^#fff(fff)?$/i.test(o.c || '')) o.c = '#f6f3ee';
    if (o.t !== 'tb') return o;
    if (o.ff === 'note' || o.ff === 'hand' || o.ff === 'marker') { o.ff = 'cormorant'; o.i = 1; o.fs = +(o.fs * 0.92).toFixed(4); }
    else if (o.ff === 'avenir' || o.ff === 'round' || o.ff === 'sans') o.ff = 'inter';
    else if (o.ff === 'display' || o.ff === 'baskerville' || o.ff === 'bodoni') { o.ff = 'playfair'; o.b = 0; }
    if (o.pad) { o.pad = 0; }
    if (o.fx === 'highlight') o.fx = '';
    return measure(o);
  });
}
