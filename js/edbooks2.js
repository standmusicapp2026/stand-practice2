// Books as a word processor's book templates make them, with covers that look like real books: the
// shadow of the spine's fold down the left edge (and a thin light line beside it), paper with a little
// grain, the title set large in a fine typeface with the author in spaced capitals, a publisher's mark,
// and a back cover with its blurb and barcode. Five kinds: a novel, a songbook (songs with their words
// under the notes), a method book (exercises in music), a photo book and a journal. Every part is a
// text box, a shape, a photo place or engraved music, so all of it can be changed.
import { exMusic } from './exam.js';

export function bookCovers(H) {
  const { tbP, box, rule, mus, musBottom } = H;
  const T = () => tbP(false);
  const tx = (t, x, y, w, txt, o = {}) => t('body', x, y, txt, { w, ff: 'cormorant', fs: 0.02, b: 0, i: 0, u: 0, caps: 0, ls: 0, lh: 1.4, al: 'left', c: '#1e1b18', bg: '', list: '', ...o });
  const caps = (t, x, y, w, txt, o = {}) => tx(t, x, y, w, txt, { ff: 'inter', fs: 0.0098, caps: 1, ls: 0.3, b: 1, lh: 1.3, ...o });
  const ph = (x, y, w, h, o = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: '#c9c0b2', ...o });
  const bg = (c, pat = 'grain') => ({ t: 'bg', c, pat, a: 1 });
  // the fold of the spine: a soft shadow from the left edge, a light line where the board bends, a
  // faint shade along the right edge (a cover is never quite flat)
  const spine = (dark = false) => [
    box(0, 0, 0.075, 1, dark ? 'rgba(0,0,0,0.55)' : 'rgba(40,30,20,0.28)', { g: 1, g2: 'rgba(0,0,0,0)', gh: 1, grp: 'spine' }),
    box(0.036, 0, 0.0035, 1, dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.45)', { grp: 'spine' }),
    box(0.975, 0, 0.025, 1, 'rgba(0,0,0,0)', { g: 1, g2: dark ? 'rgba(0,0,0,0.25)' : 'rgba(40,30,20,0.10)', gh: 1, grp: 'spine' }),
  ];
  // a publisher's mark: a small round seal with letters
  const mark = (t, x, y, c, letters = 'YP') => [{ t: 'shape', k: 'circle', x, y, w: 0.05, h: +(0.05 / 1.414).toFixed(5), f: '', lc: c, lw: 0.001, a: 1, rot: 0, grp: 'mark' }, tx(t, x - 0.025, y - 0.012, 0.05, letters, { ff: 'playfair', fs: 0.013, al: 'center', c, lh: 1.2, grp: 'mark' })];
  const barcode = (t, x, y, w, h, digits) => {
    const out = [box(x - 0.012, y - 0.01, w + 0.024, h + 0.04, '#ffffff', { grp: 'bc' })]; let sd = 17, cx = x; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    while (cx < x + w) { const bw = 0.0011 + Math.floor(r() * 3) * 0.001; out.push(box(+cx.toFixed(5), y, bw, h, '#161616', { grp: 'bc' })); cx += bw + 0.0011 + r() * 0.0018; }
    out.push(tx(t, x, y + h + 0.003, w, digits, { ff: 'inter', fs: 0.0072, ls: 0.12, al: 'center', c: '#161616', grp: 'bc', lh: 1.2 }));
    return out;
  };
  const back = (t, c1, ink, soft, quote, blurb, who) => [bg(c1), box(0.925, 0, 0.075, 1, 'rgba(0,0,0,0)', { g: 1, g2: 'rgba(0,0,0,0.22)', gh: 1 }),
    tx(t, 0.12, 0.13, 0.72, quote, { ff: 'playfair', i: 1, fs: 0.03, al: 'center', lh: 1.3, c: ink, fit: 1, mh: 0.16 }),
    rule(0.45, 0.31, 0.1, soft, 0.0012),
    tx(t, 0.14, 0.34, 0.68, blurb, { fs: 0.02, al: 'center', lh: 1.55, c: ink, fit: 1, mh: 0.3 }),
    caps(t, 0.14, 0.7, 0.68, who, { al: 'center', c: soft }),
    ...barcode(t, 0.66, 0.84, 0.2, 0.05, '9 780000 000019')];
  const bodyText = (t, x, y, w, txt, o = {}) => tx(t, x, y, w, txt, { fs: 0.0205, lh: 1.5, al: 'justify', pi: 0.035, ...o });
  const folio = (t, n) => tx(t, 0.4, 0.935, 0.2, String(n), { fs: 0.016, al: 'center', c: '#8a8277', lh: 1.2 });

  // ======================= a novel =======================
  const NV = { cover: '#20303a', ink: '#efe6d6', acc: '#c9a46a', paper: '#fbf8f1', text: '#221e1a' };
  const novel = () => { const t = T(); return [
    [bg(NV.cover), ph(0.12, 0.12, 0.76, 0.42, { f: '#36454e', look: { bw: 1, c: 0.12, b: -0.04 } }), ...spine(true),
      caps(t, 0.12, 0.6, 0.76, 'A novel', { c: NV.acc, al: 'center', ls: 0.5 }),
      tx(t, 0.1, 0.625, 0.8, 'The Last\nRehearsal', { ff: 'playfair', fs: 0.075, lh: 1.02, al: 'center', c: NV.ink, fit: 1, mh: 0.19 }),
      rule(0.46, 0.83, 0.08, NV.acc, 0.0014), caps(t, 0.12, 0.85, 0.76, 'Your Name', { c: NV.ink, al: 'center', ls: 0.4 }), ...mark(t, 0.5, 0.94, NV.acc)],
    [bg(NV.paper, ''), tx(t, 0.14, 0.3, 0.72, 'The Last Rehearsal', { ff: 'playfair', fs: 0.045, al: 'center', lh: 1.1, c: NV.text }), rule(0.47, 0.39, 0.06, NV.acc, 0.0012), caps(t, 0.14, 0.42, 0.72, 'Your Name', { al: 'center', c: NV.text }), caps(t, 0.14, 0.88, 0.72, 'Your Press', { al: 'center', c: '#8a8277', b: 0 })],
    [bg(NV.paper, ''), caps(t, 0.14, 0.2, 0.72, 'Chapter one', { al: 'center', c: NV.acc }), tx(t, 0.14, 0.23, 0.72, 'The empty hall', { ff: 'playfair', i: 1, fs: 0.042, al: 'center', lh: 1.1, c: NV.text }),
      rule(0.47, 0.31, 0.06, NV.acc, 0.0012),
      bodyText(t, 0.14, 0.35, 0.72, 'The hall was empty when she came in, the chairs still in their rows from the night before. She opened the case, tightened the bow and sat where the light from the high windows fell across the floor. Somewhere above her a door closed. She played the first note softly, and the room answered.', { pi: 0 }),
      bodyText(t, 0.14, 0.55, 0.72, 'Write your story here. Every word on these pages can be changed: tap a paragraph to write in it, and the lines flow on as you type.'), folio(t, 1)],
    [bg(NV.paper, ''), caps(t, 0.12, 0.05, 0.74, 'The Last Rehearsal', { c: '#8a8277', b: 0, fs: 0.0088 }),
      bodyText(t, 0.12, 0.09, 0.74, 'They were four, and they had played together for eleven years. They knew each other’s breathing better than their own; a glance across the stands was a whole conversation. Tonight would be the last time, and none of them had said so.'),
      bodyText(t, 0.12, 0.3, 0.74, 'Continue the chapter here.'), folio(t, 2)],
    back(T(), NV.cover, NV.ink, NV.acc, '“A quiet, luminous novel about music, friendship and letting go.”', 'Four musicians, one last concert, and the years that brought them there. Write here, in a few lines, what your book is about and why someone should read it.', 'Your Name · Your Press'),
  ]; };

  // ======================= a songbook =======================
  const SB = { cover: '#c94f3d', cover2: '#f4d9b8', ink: '#fff6ea', paper: '#fdf9f1', text: '#2a2320', acc: '#c94f3d' };
  const song = (t, n, title, by, s, words, key, time) => {
    const m = mus(0.1, 0.25, 0.8, exMusic({ kind: 'melody', clef: 'treble', key, time, ws: 46, wrap: true, s }), { ex: { kind: 'melody', clef: 'treble', key, time, ws: 46, wrap: true, s }, f: SB.text });
    return [bg(SB.paper, ''), caps(t, 0.1, 0.05, 0.8, 'Songs to sing together', { c: '#9a8f84', b: 0, fs: 0.0088 }),
      tx(t, 0.1, 0.1, 0.1, String(n), { ff: 'playfair', fs: 0.05, c: SB.acc, lh: 1 }), tx(t, 0.2, 0.105, 0.7, title, { ff: 'playfair', fs: 0.034, c: SB.text, lh: 1.1 }), tx(t, 0.2, 0.16, 0.7, by, { i: 1, fs: 0.017, c: '#8a7f74' }),
      m, tx(t, 0.14, musBottom(m) + 0.04, 0.72, words, { fs: 0.02, lh: 1.6, c: SB.text }), folio(t, n + 2)];
  };
  const songbook = () => { const t = T(); return [
    [bg(SB.cover), { t: 'shape', k: 'circle', x: 0.5, y: 0.42, w: 0.62, h: +(0.62 / 1.414).toFixed(5), f: SB.cover2, a: 1, rot: 0 }, ph(0.25, 0.245, 0.5, 0.354, { mask: 'circle', f: '#e0b48d', look: { c: 0.06 } }), ...spine(),
      caps(t, 0.1, 0.08, 0.8, 'Songbook', { c: SB.ink, al: 'center', ls: 0.6 }),
      tx(t, 0.08, 0.7, 0.84, 'Sing Along', { ff: 'anton', caps: 1, fs: 0.1, lh: 0.95, al: 'center', c: SB.ink, fit: 1, mh: 0.11 }),
      tx(t, 0.1, 0.82, 0.8, 'Twelve songs for voices and any instrument', { i: 1, fs: 0.022, al: 'center', c: SB.ink }),
      caps(t, 0.1, 0.9, 0.8, 'Collected by Your Name', { c: SB.cover2, al: 'center' })],
    [bg(SB.paper, ''), tx(t, 0.12, 0.14, 0.76, 'Songs', { ff: 'playfair', i: 1, fs: 0.05, c: SB.text }), rule(0.12, 0.215, 0.76, SB.text, 0.0012),
      ...[['1', 'Ode to Joy', '3'], ['2', 'Frère Jacques', '4'], ['3', 'A song of your own', '5']].flatMap(([n, h, p], i) => { const y = 0.25 + i * 0.06; return [tx(t, 0.12, y, 0.08, n, { ff: 'playfair', fs: 0.022, c: SB.acc, lh: 1.2 }), tx(t, 0.2, y, 0.56, h, { fs: 0.024, lh: 1.2, c: SB.text }), tx(t, 0.76, y, 0.12, p, { fs: 0.022, al: 'right', c: '#8a7f74', lh: 1.2 }), rule(0.2, y + 0.042, 0.68, '#e3d8c8', 0.0008)]; })],
    song(t, 1, 'Ode to Joy', 'Ludwig van Beethoven · words: Friedrich Schiller', 'E4/q{Freu-} E4/q{de} F4/q{schö-} G4/q{ner} | G4/q{Göt-} F4/q{ter-} E4/q{fun-} D4/q{ken} | C4/q{Toch-} C4/q{ter} D4/q{aus} E4/q{E-} | E4/q.{ly-} D4/8{si-} D4/h{um} |.', 'Freude, schöner Götterfunken,\nTochter aus Elysium,\nwir betreten feuertrunken,\nHimmlische, dein Heiligtum!', 0, '4/4'),
    song(t, 2, 'Frère Jacques', 'French traditional · a round', 'F4/q{Frè-} G4/q{re} A4/q{Jac-} F4/q{ques} | F4/q{frè-} G4/q{re} A4/q{Jac-} F4/q{ques} | A4/q{dor-} Bb4/q{mez-} C5/h{vous?} | A4/q{dor-} Bb4/q{mez-} C5/h{vous?} |.', 'Frère Jacques, frère Jacques,\ndormez-vous? Dormez-vous?\nSonnez les matines, sonnez les matines,\ndin, dan, don. Din, dan, don.', -1, '4/4'),
    back(T(), SB.cover, SB.ink, SB.cover2, '“Songs to sing at home, in class and around the table.”', 'Twelve songs, each with its melody, its words under the notes and the chords to play along. Write here what is in your songbook and who it is for.', 'Your Name'),
  ]; };

  // ======================= a method book =======================
  const MB = { cover: '#1f4e5f', band: '#e8b04a', ink: '#ffffff', paper: '#fbfaf7', text: '#1c2428', acc: '#1f4e5f' };
  const ex = (x, y, w, s, key, time, clef = 'bass') => mus(x, y, w, exMusic({ kind: 'melody', clef, key, time, ws: 58, s }), { ex: { kind: 'melody', clef, key, time, ws: 58, s }, f: MB.text });
  const method = () => { const t = T(); const e1 = ex(0.12, 0.3, 0.76, 'D3/h D3/h | A2/h A2/h | D3/q D3/q A2/q A2/q | D3/w |.', 2, '4/4'), e2 = ex(0.12, 0.5, 0.76, 'D3/q E3/q F#3/q G3/q | A3/h G3/h | F#3/q E3/q D3/q E3/q | D3/w |.', 2, '4/4'); return [
    [bg(MB.cover), box(0, 0.58, 1, 0.42, MB.band), ...spine(true),
      { t: 'shape', k: 'circle', x: 0.72, y: 0.3, w: 0.5, h: +(0.5 / 1.414).toFixed(5), f: 'rgba(255,255,255,0.08)', a: 1, rot: 0 },
      caps(t, 0.12, 0.1, 0.6, 'Method · book one', { c: MB.band }),
      tx(t, 0.12, 0.2, 0.76, 'The Cello\nStep by Step', { ff: 'playfair', fs: 0.075, lh: 1.02, c: MB.ink, fit: 1, mh: 0.2 }),
      tx(t, 0.12, 0.42, 0.7, 'From the open strings to the first position, with pieces to play together', { i: 1, fs: 0.022, c: '#cfe0e6', fit: 1, mh: 0.08 }),
      ph(0.52, 0.62, 0.36, 0.3, { mask: 'arch', f: '#c99436', look: { bw: 1, c: 0.1 } }), caps(t, 0.12, 0.86, 0.36, 'Your Name', { c: MB.cover })],
    [bg(MB.paper, ''), caps(t, 0.12, 0.06, 0.6, 'Unit 1 · open strings', { c: MB.acc }), tx(t, 0.12, 0.09, 0.76, 'Long bows on D and A', { ff: 'playfair', fs: 0.04, c: MB.text, lh: 1.1 }),
      tx(t, 0.12, 0.16, 0.76, 'Let the bow’s weight sink into the string. Count four in every bar, and keep the sound the same from the frog to the tip.', { fs: 0.018, lh: 1.5, c: MB.text, fit: 1, mh: 0.1 }),
      caps(t, 0.12, 0.27, 0.5, 'Exercise 1', { c: MB.acc, fs: 0.0088 }), e1, caps(t, 0.12, 0.47, 0.5, 'Exercise 2 · the D major scale', { c: MB.acc, fs: 0.0088 }), e2,
      box(0.12, 0.7, 0.76, 0.14, '#eef4f5'), caps(t, 0.15, 0.715, 0.6, 'Practice this week', { c: MB.acc }), tx(t, 0.15, 0.74, 0.7, 'Exercise 1 every day, three times · exercise 2 slowly, then with a drone on D', { fs: 0.017, lh: 1.5, c: MB.text, fit: 1, mh: 0.08 }), folio(t, 7)],
    back(T(), MB.cover, MB.ink, MB.band, '“Clear, warm and full of music from the very first page.”', 'Twenty short units take a young cellist from the open strings to the first position, each with exercises, a piece to play with the teacher and a practice chart. Write here what your method teaches.', 'Your Name'),
  ]; };

  // ======================= a photo book =======================
  const PB = { cover: '#f0ece5', text: '#1d1c1a', soft: '#77716a' };
  const photo = () => { const t = T(); return [
    [bg('#151515', ''), ph(0, 0, 1, 1, { f: '#3a3836', look: { bw: 1, c: 0.15 } }), { t: 'shape', k: 'rect', x: 0.5, y: 0.82, w: 1, h: 0.36, f: 'rgba(15,15,15,0)', g: 1, g2: 'rgba(15,15,15,0.85)', gv: 1, a: 1, rot: 0 }, ...spine(true),
      tx(t, 0.1, 0.78, 0.8, 'A Year of Music', { ff: 'playfair', fs: 0.06, c: '#f4f1ec', lh: 1.05, fit: 1, mh: 0.08 }), caps(t, 0.1, 0.87, 0.8, 'Photographs · 2027', { c: '#d8d0c4', ls: 0.4 })],
    [bg(PB.cover, ''), ph(0.1, 0.1, 0.8, 0.5, { look: { c: 0.06 } }), tx(t, 0.1, 0.63, 0.8, 'Spring', { ff: 'playfair', i: 1, fs: 0.04, c: PB.text }), tx(t, 0.1, 0.69, 0.6, 'The first concert of the season, the hall still cold, the audience in coats.', { fs: 0.018, lh: 1.5, c: PB.soft })],
    [bg(PB.cover, ''), ph(0.1, 0.1, 0.39, 0.3), ph(0.51, 0.1, 0.39, 0.3), ph(0.1, 0.42, 0.8, 0.4), tx(t, 0.1, 0.85, 0.8, 'Summer: the festival, the rehearsals outside, the night concert by the lake.', { i: 1, fs: 0.018, c: PB.soft, al: 'center' })],
    back(T(), '#151515', '#f4f1ec', '#b9b0a3', '“Every picture is a sound remembered.”', 'A year of concerts, lessons and rehearsals, in photographs. Write here what your photo book shows and who took the pictures.', 'Your Name'),
  ]; };

  // ======================= a journal =======================
  const JN = { cover: '#7d8f6e', cover2: '#e9e4d4', ink: '#fbf8f0', paper: '#fbf9f3', text: '#2a2d24', line: '#dcd7c6', acc: '#5f7151' };
  const jpage = (t, day) => [bg(JN.paper, ''), caps(t, 0.12, 0.06, 0.5, 'Journal', { c: JN.acc }), tx(t, 0.12, 0.09, 0.76, day, { ff: 'playfair', i: 1, fs: 0.03, c: JN.text }),
    tx(t, 0.12, 0.14, 0.76, 'What did I play today? What did I hear for the first time?', { i: 1, fs: 0.016, c: '#8b8b7c' }),
    ...Array.from({ length: 20 }, (_, i) => rule(0.12, +(0.21 + i * 0.036).toFixed(4), 0.76, JN.line, 0.0008))];
  const journal = () => { const t = T(); return [
    [bg(JN.cover), ...spine(), box(0.14, 0.12, 0.72, 0.76, '', { lc: JN.cover2, lw: 0.0012 }), box(0.155, 0.13, 0.69, 0.74, '', { lc: JN.cover2, lw: 0.0006 }),
      { t: 'shape', k: 'e:sprig', x: 0.5, y: 0.33, w: 0.16, h: 0.1, f: JN.cover2, a: 1, rot: 0 },
      tx(t, 0.16, 0.42, 0.68, 'Notes from\nthe Practice Room', { ff: 'playfair', i: 1, fs: 0.05, lh: 1.1, al: 'center', c: JN.ink, fit: 1, mh: 0.15 }),
      rule(0.46, 0.6, 0.08, JN.cover2, 0.0012), caps(t, 0.16, 0.63, 0.68, 'A year of practising', { c: JN.cover2, al: 'center' }), caps(t, 0.16, 0.8, 0.68, 'Your Name', { c: JN.ink, al: 'center', ls: 0.4 })],
    jpage(t, 'Monday, 4 October'), jpage(t, 'Tuesday, 5 October'),
    back(T(), JN.cover, JN.ink, JN.cover2, '“Play the note you hear in your head, not the one under your finger.”', 'Lessons, recordings, concerts and the small discoveries of a musician’s year, kept day by day. Write here what your journal holds.', 'Your Name'),
  ]; };

  const mk = (k, label, f) => ({ k, cat: 'books', label, n: f().length - 1, make: () => f()[0], more: () => f().slice(1) });
  return [
    mk('bk2-novel', 'Novel with a real cover, five pages', novel), mk('bk2-songbook', 'Songbook with a real cover, five pages', songbook),
    mk('bk2-method', 'Method book with a real cover, three pages', method), mk('bk2-photo', 'Photo book with a real cover, four pages', photo),
    mk('bk2-journal', 'Journal with a real cover, four pages', journal),
  ];
}
