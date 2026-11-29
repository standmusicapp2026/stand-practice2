// Books to write in, the way a book is made: a cover, a title page, the copyright page, the contents,
// chapters that open lower on their page, body pages set justified with a running head and a page
// number, and a back cover. Five kinds: a novel, a method book with its exercises in music, a memoir
// and journal, a photo book, and a songbook whose songs, with their words under the notes, are laid
// one under another so that no staff ever falls on another. Each is a set of pages that comes in at
// once; every word is a text box, every photo a photo place, every tune a melody that can be changed.
import { exMusic } from './exam.js';

const CR = { paper: '#fbf8f1', ink: '#1e1b18', soft: '#6e665c', rule: '#d8d0c2', acc: '#7c2a30' };
const BODY = { ff: 'cormorant', fs: 0.0215, lh: 1.42, al: 'justify', c: CR.ink };

export function bookSets(H) {
  const { tbP, box, rule, mus, musBottom } = H;
  const T = () => tbP(false);
  const tx = (t, x, y, w, txt, o = {}) => t('body', x, y, txt, { w, ff: 'cormorant', fs: 0.02, b: 0, i: 0, u: 0, caps: 0, ls: 0, lh: 1.4, al: 'left', c: CR.ink, bg: '', list: '', ...o });
  const ph = (x, y, w, h, o = {}) => ({ t: 'img', id: null, x: +(x + w / 2).toFixed(5), y: +(y + h / 2).toFixed(5), w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: '#cfc7b8', ...o });
  const bg = (c = CR.paper, pat = '') => ({ t: 'bg', c, pat, a: 1 });
  const ex = (x, y, w, e) => mus(x, y, w, exMusic(e), { ex: e, f: CR.ink });
  // a page of the book: its margins mirror (n odd: a right-hand page, the wider margin at the left)
  const M = (n) => (n % 2 ? { x: 0.14, w: 0.74 } : { x: 0.12, w: 0.74 });
  // the running head (the book's title on left-hand pages, the chapter's on right-hand pages) and the folio
  const head = (t, n, txt) => [tx(t, M(n).x, 0.05, M(n).w, txt, { ff: 'inter', fs: 0.0092, caps: 1, ls: 0.24, al: n % 2 ? 'right' : 'left', c: CR.soft, lh: 1.2 })];
  const folio = (t, n) => tx(t, 0.4, 0.935, 0.2, String(n), { ff: 'cormorant', fs: 0.017, al: 'center', c: CR.soft, lh: 1.2 });
  const flow = (t, x, y, w, parts) => {
    const out = [];
    for (const p of parts) { if (typeof p === 'number') { y += p; continue; } const it = tx(t, x, y, w, p[0], p[1] || {}); out.push(it); y += it.h; }
    return { items: out, y };
  };
  const copyright = (t, title, who, extra = '') => [bg(), ...flow(t, 0.14, 0.66, 0.6, [[title, { i: 1, fs: 0.017 }], 0.01,
    ['Copyright © 2027 ' + who + '. All rights reserved. No part of this book may be copied, stored or sent in any form without the written permission of the author, except for short quotations in reviews.', { fs: 0.0145, lh: 1.45, c: CR.soft }], 0.012,
    [(extra ? extra + '\n' : '') + 'First edition 2027\nISBN 000-0-00-000000-0\nCover design: Your Name · Set in Cormorant Garamond', { fs: 0.0145, lh: 1.55, c: CR.soft }], 0.012,
    ['Your Press · City', { fs: 0.0145, caps: 1, ls: 0.14, c: CR.soft }]]).items];
  const contents = (t, list, title = 'Contents') => {
    const out = [bg(), tx(t, 0.14, 0.16, 0.72, title, { ff: 'cormorant', fs: 0.05, i: 1, lh: 1.1 }), rule(0.14, 0.235, 0.72, CR.ink, 0.0012)];
    list.forEach(([n, h, p], i) => {
      const y = 0.27 + i * 0.058;
      out.push(tx(t, 0.14, y, 0.08, n, { ff: 'cormorant', fs: 0.022, c: CR.acc, lh: 1.2 }), tx(t, 0.22, y, 0.54, h, { ff: 'cormorant', fs: 0.024, lh: 1.2 }), tx(t, 0.76, y, 0.1, p, { ff: 'cormorant', fs: 0.022, al: 'right', c: CR.soft, lh: 1.2 }), rule(0.22, y + 0.042, 0.64, CR.rule, 0.0008));
    });
    return out;
  };
  // a chapter's first page: it starts a third of the way down, with its number, its title, an ornament
  const opening = (t, n, num, title, first, rest) => {
    const m = M(n), out = [bg(), tx(t, m.x, 0.2, m.w, num, { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.3, al: 'center', c: CR.acc, b: 1, lh: 1.3 }),
      tx(t, m.x, 0.235, m.w, title, { ff: 'cormorant', fs: 0.05, i: 1, al: 'center', lh: 1.1 }), rule(0.47, 0.32, 0.06, CR.acc, 0.0015)];
    const r = flow(t, m.x, 0.36, m.w, [[first, BODY], [rest, { ...BODY, pi: 0.035 }]]);
    return [...out, ...r.items, folio(t, n)];
  };
  const bodyPage = (t, n, running, text) => [bg(), ...head(t, n, running), ...flow(t, M(n).x, 0.09, M(n).w, [[text, { ...BODY, pi: 0.035 }]]).items, folio(t, n)];
  const back = (t, c1, c2, quote, blurb, who) => [bg(c1),
    tx(t, 0.14, 0.14, 0.72, quote, { ff: 'cormorant', fs: 0.034, i: 1, al: 'center', lh: 1.3, c: c2 }),
    rule(0.45, 0.32, 0.1, c2, 0.0012),
    tx(t, 0.16, 0.36, 0.68, blurb, { ff: 'cormorant', fs: 0.021, al: 'center', lh: 1.55, c: c2 }),
    tx(t, 0.16, 0.7, 0.68, who, { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.22, al: 'center', c: c2, b: 1 }),
    box(0.68, 0.84, 0.2, 0.09, '#ffffff'), ...barcode(t, 0.695, 0.85, 0.17, 0.05, '9 780000 000002')];
  const barcode = (t, x, y, w, h, digits) => {
    const out = []; let sd = 11, cx = x; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    while (cx < x + w) { const bw = 0.0011 + Math.floor(r() * 3) * 0.001; out.push(box(+cx.toFixed(5), y, bw, h, '#161616', { grp: 'bc' })); cx += bw + 0.0011 + r() * 0.0018; }
    out.push(tx(t, x, y + h + 0.003, w, digits, { ff: 'inter', fs: 0.0072, ls: 0.12, al: 'center', c: '#161616', grp: 'bc', lh: 1.2 }));
    return out;
  };
  const set = (k, label, pages) => ({ k, cat: 'books', label, make: () => pages()[0], more: () => pages().slice(1) });

  // ======================= a novel =======================
  const NOVEL = 'The Summer of the Quartet';
  const novel = () => {
    const t = T();
    const cover = [bg('#1c1f2a'), ph(0, 0, 1, 0.62, { f: '#3a3f55', look: { bw: 1, c: 0.15, b: -0.05 } }), box(0, 0.62, 1, 0.38, '#1c1f2a'),
      tx(t, 0.1, 0.66, 0.8, 'A novel', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.4, al: 'center', c: '#c7a24a', b: 1 }),
      tx(t, 0.08, 0.69, 0.84, NOVEL, { ff: 'cormorant', fs: 0.068, al: 'center', lh: 1.02, c: '#f2e8d0', fit: 1, mh: 0.16 }),
      rule(0.46, 0.86, 0.08, '#c7a24a', 0.0015), tx(t, 0.1, 0.875, 0.8, 'Your Name', { ff: 'cormorant', fs: 0.03, al: 'center', c: '#f2e8d0' })];
    const title = [bg(), tx(t, 0.12, 0.3, 0.76, NOVEL, { ff: 'cormorant', fs: 0.058, al: 'center', lh: 1.08 }), rule(0.46, 0.45, 0.08, CR.acc, 0.0015),
      tx(t, 0.12, 0.48, 0.76, 'Your Name', { ff: 'cormorant', fs: 0.028, al: 'center', i: 1 }), tx(t, 0.12, 0.88, 0.76, 'Your Press', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.3, al: 'center', c: CR.soft })];
    const ded = [bg(), tx(t, 0.2, 0.33, 0.6, 'For my teachers,\nwho heard the music before I could play it', { ff: 'cormorant', fs: 0.024, i: 1, al: 'center', lh: 1.6, c: CR.soft })];
    const toc = contents(t, [['1', 'The house by the lake', '1'], ['2', 'Four music stands', '17'], ['3', 'A wrong note in Schubert', '34'], ['4', 'Rain over the Rigi', '52'], ['5', 'The last rehearsal', '71'], ['6', 'Evening concert', '88']]);
    const ch1 = opening(t, 1, 'Chapter one', 'The house by the lake',
      'The train came out of the tunnel and the lake was suddenly there, wider than Clara had imagined, so still that the mountains stood in it upside down. She held the cello case between her knees as if it might want to look as well.',
      'She had been invited for the summer by a woman she had never met, on the word of a teacher she had known for nine years. Three letters, written by hand, and a key that came in the last of them, heavy and old, tied with a ribbon the colour of rosin.\nAt the station there was nobody. She waited by the timetable, then by the flower boxes, then by the water, where a boat was being loaded with crates of apricots, and where the light came off the lake in pieces, as though someone were scattering coins.');
    const p2 = bodyPage(t, 2, NOVEL, 'The house stood at the end of a path that was more grass than gravel. Its shutters were green, its door was open, and from somewhere inside came the sound of a violin being tuned: the A, then the D against it, slowly, the way you turn a key in a lock you do not trust.\nClara put down her case and listened. The fifths settled. Then the violinist played a scale, three octaves, not fast, every note given its full length, as if each one had to be checked before it could be used. She knew that kind of practising. She had been taught it by the same man, she was almost sure of it now, the same impatience hidden inside patience.\n“You are the cellist,” said a voice behind her. A tall woman with grey hair cut short stood in the doorway of the garden shed, holding a watering can. “I am Margit. You must be tired. The others come tomorrow.”\n“The others?”\n“The viola and the second violin. Didn’t he tell you? We are a quartet this summer, or we will try to be.” She smiled, and Clara saw that she was not the violinist. The scales went on above them, unhurried, into the evening.\nThat night she lay awake in a room under the roof, the window open, the lake making small sounds against the wall below. She thought of the key and the ribbon, of the teacher who had said only, go, you will understand when you are there, and of the scale that had stopped, at last, a little after ten.\nSomewhere below, a door closed. A tap ran and stopped. Then the house was quiet in the way old houses are quiet, which is not silence but a kind of listening, the beams settling, the shutters moving a little on their hooks, the lake turning over in its sleep. She found that she was humming, very softly, the melody the violin had kept returning to, and that she knew how it went on, though she had never heard the end of it.');
    const p3 = bodyPage(t, 3, 'The house by the lake', 'In the morning there was bread on the table, and a note: Rehearsal at ten. Bring the Schubert. Clara had not brought the Schubert. She had brought Bach, two sonatas, a book of études and, at the bottom of the case, under the spare strings, the parts of a quartet she had played once at fifteen and never forgotten.\nShe went down to the water with her coffee. The boat with the apricots had gone. A swan moved along the shore with the air of someone checking that everything was where it had been left. Behind her the violin began again, scales first, then something she did not know, a slow melody that kept returning to the same note as though it had lost something there.\nAt ten they met in the long room with the piano that nobody played. Margit had set out four chairs and four stands, and on three of them lay parts already opened. The violinist came in last: a young man, younger than Clara, with a cut on his finger and a face that did not yet know whether to be friendly.\n“Jonas,” he said. “I am sorry about the scales. I always do them too long.”\n“I liked them,” said Clara, and it was true, and he looked at her as though no one had ever said so.\nThey began with the first movement, because Margit said one should always begin at the beginning, even when it was the hardest place. It fell apart in the fourth bar. It fell apart again in the twelfth, and then, quite suddenly, it did not: for eight bars the four of them were one instrument, breathing in the same places, and Clara heard her own C string under the others like the floor of a room in which everyone was dancing.\nWhen they stopped nobody spoke. Outside, the swan had come back, and was looking in at the window.');
    const ch2 = opening(t, 5, 'Chapter two', 'Four music stands',
      'The viola arrived by boat, in the arms of a woman who laughed at everything and played as if she meant none of it, until the slow movement, when she meant all of it.',
      'Her name was Ilse. The second violin came with her: Tomas, who said very little and tuned for a long time. By the afternoon there were four of them in the long room, and the chairs were moved closer, and then closer again, until their bows almost touched.');
    const bk = back(t, '#1c1f2a', '#f2e8d0', '“A summer, a house by the water, and four strangers learning to breathe together.”',
      'Write here what the book is about, in a few sentences that make a reader want to open it. Say who is in it, where it happens and what is at stake, without telling the ending.', 'Your Name · a novel');
    return [cover, title, copyright(t, NOVEL, 'Your Name', 'This is a work of fiction. Names, characters and places are the work of the author’s imagination.'), ded, toc, ch1, p2, p3, ch2, bk];
  };

  // ======================= a method book =======================
  const METHOD = 'First Steps on the Cello';
  // exercises one under another: each its number and name, a line of words, and its music
  const exercises = (t, n, y0, list) => {
    const m = M(n), out = []; let y = y0;
    list.forEach(([num, name, words, e]) => {
      out.push(tx(t, m.x, y, 0.055, num, { ff: 'inter', fs: 0.013, b: 1, c: CR.acc, lh: 1.3 }), tx(t, m.x + 0.06, y - 0.002, m.w - 0.06, name, { ff: 'cormorant', fs: 0.026, i: 1, lh: 1.2 }));
      const wd = tx(t, m.x + 0.06, y + 0.032, m.w - 0.06, words, { ff: 'cormorant', fs: 0.0175, c: CR.soft, lh: 1.35 }); out.push(wd);
      const it = ex(m.x, y + 0.032 + wd.h + 0.004, m.w, e); out.push(it); y = musBottom(it) + 0.022;
    });
    return { items: out, y };
  };
  const mel = (time, s, o = {}) => ({ kind: 'melody', clef: 'bass', key: o.key ?? 0, ws: 66, time, s, ...o });
  const method = () => {
    const t = T();
    const cover = [bg('#f1e8dc', 'grain'), box(0, 0, 1, 0.58, '#5b1a20'), ph(0.1, 0.06, 0.8, 0.46, { f: '#7c2a30', mask: 'bars', look: { b: 0.02, c: 0.08, s: -0.12, w: 0.18 } }),
      tx(t, 0.07, 0.62, 0.5, 'Book one', { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.22, b: 1, c: '#5b1a20' }), tx(t, 0.5, 0.62, 0.43, 'For the young cellist', { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.22, b: 1, al: 'right', c: '#5b1a20' }),
      tx(t, 0.06, 0.65, 0.88, 'First Steps', { ff: 'playfair', fs: 0.11, lh: 1.02, c: '#2a1a1a', fit: 1, mh: 0.12 }), tx(t, 0.07, 0.79, 0.86, 'on the cello', { ff: 'cormorant', fs: 0.04, i: 1, c: '#7a6660' }),
      rule(0.07, 0.88, 0.86, '#5b1a20', 0.0012), tx(t, 0.07, 0.9, 0.6, 'Your Name', { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.22, b: 1, c: '#2a1a1a' })];
    const title = [bg(), tx(t, 0.12, 0.28, 0.76, METHOD, { ff: 'playfair', fs: 0.05, al: 'center', lh: 1.1 }), tx(t, 0.12, 0.4, 0.76, 'Book one · open strings to the first finger', { ff: 'cormorant', fs: 0.024, i: 1, al: 'center', c: CR.soft }),
      rule(0.46, 0.46, 0.08, CR.acc, 0.0015), tx(t, 0.12, 0.49, 0.76, 'Your Name', { ff: 'cormorant', fs: 0.028, al: 'center' }), tx(t, 0.12, 0.88, 0.76, 'Your Press', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.3, al: 'center', c: CR.soft })];
    const toc = contents(t, [['', 'To the teacher', '1'], ['1', 'Open strings', '2'], ['2', 'The first finger', '6'], ['3', 'The fourth finger', '10'], ['4', 'Pieces to play together', '14'], ['', 'Practice chart', '20'], ['', 'Certificate', '21']]);
    const teacher = [bg(), ...flow(t, 0.14, 0.14, 0.72, [['To the teacher', { ff: 'cormorant', fs: 0.044, i: 1, lh: 1.1 }], 0.02,
      ['This book takes a young cellist from the open strings to the first and fourth fingers in first position, a little at a time. Every exercise is short enough to learn in a lesson and to remember for a week.', BODY], 0.01,
      ['Sing each tune before it is played. Clap the rhythm, then play it on one open string, then as written. Let the bow move first: a beautiful open string is the first piece of music.', { ...BODY, pi: 0.035 }], 0.01,
      ['Every page can be changed: tap a tune to write it in another key, with other notes, or for another student.', { ...BODY, pi: 0.035, i: 1 }]]).items, folio(t, 1)];
    const unit1 = [bg(), ...head(t, 2, METHOD), tx(t, 0.12, 0.09, 0.3, 'Unit 1', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.3, b: 1, c: CR.acc }), tx(t, 0.12, 0.115, 0.74, 'Open strings', { ff: 'cormorant', fs: 0.05, i: 1, lh: 1.1 }),
      ...exercises(t, 2, 0.2, [
        ['1.1', 'Long bows', 'Whole bows on the D and A strings. Count four slowly in each bar.', mel('4/4', 'D3/h D3/h | A3/h A3/h | D3/q D3/q A3/h | D3/w |.')],
        ['1.2', 'Crossing strings', 'From G to D and back: move the elbow, not only the hand.', mel('4/4', 'G2/q D3/q G2/q D3/q | A3/h D3/h | G2/q D3/q A3/q D3/q | G2/w |.')],
        ['1.3', 'Rests', 'Lift the bow for each rest, and land it again softly.', mel('4/4', 'C2/q r/q G2/q r/q | D3/h r/h | A3/q A3/q D3/q r/q | G2/h. r/q |.')],
        ['1.4', 'Morning', 'Our first piece, on open strings only. Play it gently.', mel('3/4', 'D3/h A3/q | D3/h. | G2/q D3/q A3/q | D3/h. | / A3/h D3/q | G2/h D3/q | A3/q D3/q G2/q | D3/h. |.', { ws: 62 })]]).items, folio(t, 2)];
    const unit2 = [bg(), ...head(t, 3, 'Unit 2 · The first finger'), tx(t, 0.14, 0.09, 0.3, 'Unit 2', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.3, b: 1, c: CR.acc }), tx(t, 0.14, 0.115, 0.74, 'The first finger', { ff: 'cormorant', fs: 0.05, i: 1, lh: 1.1 }),
      ...exercises(t, 3, 0.2, [
        ['2.1', 'E on the D string', 'The first finger, rounded, a tone above the open string.', mel('4/4', 'D3/q E3/q D3/q E3/q | D3/h E3/h | D3/q E3/q D3/q E3/q | D3/w |.')],
        ['2.2', 'B on the A string', 'The same shape of the hand on the next string.', mel('4/4', 'A3/q B3/q A3/q B3/q | A3/h B3/h | A3/q B3/q A3/q B3/q | A3/w |.')],
        ['2.3', 'Two strings, one finger', 'D, E, A, B: listen that each B rings with the open D.', mel('4/4', 'D3/q E3/q A3/q B3/q | A3/q E3/q D3/h | D3/q E3/q A3/q B3/q | A3/w |.')],
        ['2.4', 'Little march', 'Short bows near the middle. Keep it steady.', mel('2/4', 'D3/q A3/q | B3/q A3/q | [E3/8 E3/8] [D3/8 D3/8] | E3/q A2/q | / D3/q A3/q | B3/q A3/q | [E3/8 E3/8] E3/q | D3/h |.', { ws: 58 })]]).items, folio(t, 3)];
    // a practice chart: the days of the week across, the weeks down, a box for each
    const chart = [bg(), tx(t, 0.12, 0.08, 0.76, 'Practice chart', { ff: 'cormorant', fs: 0.05, i: 1, lh: 1.1 }), tx(t, 0.12, 0.14, 0.76, 'Colour a box for each day you practise. Ten minutes is a good day.', { ff: 'cormorant', fs: 0.019, c: CR.soft })];
    ['Week', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => chart.push(tx(t, 0.12 + (i ? 0.12 + (i - 1) * 0.094 : 0), 0.2, i ? 0.094 : 0.12, d, { ff: 'inter', fs: 0.011, caps: 1, ls: 0.12, b: 1, c: CR.acc, al: i ? 'center' : 'left' })));
    for (let r = 0; r < 12; r++) {
      const y = 0.235 + r * 0.056;
      chart.push(tx(t, 0.12, y + 0.016, 0.12, String(r + 1), { ff: 'cormorant', fs: 0.022, c: CR.soft }));
      for (let d = 0; d < 7; d++) chart.push(box(0.24 + d * 0.094 + 0.012, y + 0.006, 0.07, 0.044, '#ffffff', { lc: CR.rule, lw: 0.001 }));
    }
    chart.push(folio(t, 20));
    const cert = [bg('#fbf8f1'), box(0.06, 0.05, 0.88, 0.9, 'rgba(0,0,0,0)', { lc: '#7c2a30', lw: 0.002 }), box(0.075, 0.06, 0.85, 0.88, 'rgba(0,0,0,0)', { lc: '#7c2a30', lw: 0.0007 }),
      tx(t, 0.12, 0.2, 0.76, 'Certificate', { ff: 'playfair', fs: 0.06, al: 'center', c: '#5b1a20' }), tx(t, 0.12, 0.3, 0.76, 'This is to say that', { ff: 'cormorant', fs: 0.024, i: 1, al: 'center', c: CR.soft }),
      rule(0.22, 0.4, 0.56, CR.ink, 0.001), tx(t, 0.12, 0.43, 0.76, 'has finished Book one of First Steps on the Cello\nand plays the open strings, the first finger and the fourth\nwith a beautiful sound.', { ff: 'cormorant', fs: 0.024, al: 'center', lh: 1.55 }),
      rule(0.14, 0.75, 0.3, CR.ink, 0.001), rule(0.56, 0.75, 0.3, CR.ink, 0.001), tx(t, 0.14, 0.76, 0.3, 'Teacher', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.2, al: 'center', c: CR.soft }), tx(t, 0.56, 0.76, 0.3, 'Date', { ff: 'inter', fs: 0.011, caps: 1, ls: 0.2, al: 'center', c: CR.soft })];
    const bk = back(t, '#5b1a20', '#f1e8dc', '“A book that makes a beginner sound like a cellist from the first week.”', 'Forty short pieces and exercises, each on one page, taking the young cellist from the open strings to the first shifts. Duets with the teacher, songs to sing, a practice chart and a certificate at the end.', 'Your Name');
    return [cover, title, copyright(t, METHOD, 'Your Name'), toc, teacher, unit1, unit2, chart, cert, bk];
  };

  // ======================= a memoir and journal =======================
  const MEM = 'Notes from the Practice Room';
  const journal = (t, n, date, prompt) => {
    const out = [bg(), ...head(t, n, MEM), tx(t, M(n).x, 0.09, M(n).w, date, { ff: 'cormorant', fs: 0.034, i: 1, lh: 1.2 }), tx(t, M(n).x, 0.135, M(n).w, prompt, { ff: 'cormorant', fs: 0.019, c: CR.soft, i: 1, lh: 1.4 })];
    for (let i = 0; i < 21; i++) out.push(rule(M(n).x, 0.215 + i * 0.033, M(n).w, CR.rule, 0.0008));
    out.push(folio(t, n)); return out;
  };
  const memoir = () => {
    const t = T();
    const cover = [bg('#e3e8dc'), ph(0.14, 0.1, 0.72, 0.5, { mask: 'arch', f: '#6f8068', look: { bw: 1, c: 0.1 } }),
      tx(t, 0.08, 0.64, 0.84, MEM, { ff: 'cormorant', fs: 0.058, i: 1, al: 'center', lh: 1.05, c: '#38463a', fit: 1, mh: 0.14 }),
      tx(t, 0.1, 0.8, 0.8, 'A year in letters, lessons and recordings', { ff: 'cormorant', fs: 0.022, al: 'center', c: '#6f8068' }), tx(t, 0.1, 0.88, 0.8, 'Your Name', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.3, al: 'center', b: 1, c: '#38463a' })];
    const title = [bg(), tx(t, 0.12, 0.3, 0.76, MEM, { ff: 'cormorant', fs: 0.052, i: 1, al: 'center', lh: 1.1 }), rule(0.46, 0.44, 0.08, '#6f8068', 0.0015), tx(t, 0.12, 0.47, 0.76, 'Your Name', { ff: 'cormorant', fs: 0.028, al: 'center' })];
    const toc = contents(t, [['I', 'Autumn: a new teacher', '1'], ['II', 'Winter: the long études', '24'], ['III', 'Spring: the competition', '49'], ['IV', 'Summer: the orchestra camp', '73']]);
    const open1 = [bg(), ph(0, 0, 1, 0.44, { f: '#8f9a86', look: { bw: 0, s: -0.3, c: 0.05 } }),
      tx(t, 0.14, 0.48, 0.72, 'Part I', { ff: 'inter', fs: 0.0105, caps: 1, ls: 0.3, b: 1, c: '#6f8068' }), tx(t, 0.14, 0.505, 0.72, 'Autumn: a new teacher', { ff: 'cormorant', fs: 0.046, i: 1, lh: 1.1 }),
      ...flow(t, 0.14, 0.59, 0.72, [['The first lesson began with silence. He listened to me tune, then asked me to play only the open C, for as long as I liked. I played it for what felt like a minute and was perhaps ten seconds. “Again,” he said, “and this time, listen to the end of it.”', BODY], ['I have kept a notebook since that afternoon. These pages are from it, a little tidied, with the recordings I made and the letters I wrote home.', { ...BODY, pi: 0.035 }]]).items, folio(t, 1)];
    const p2 = [bg(), ...head(t, 2, MEM), ...flow(t, 0.12, 0.09, 0.74, [['There is a way of drawing the bow that makes the string sound before it is touched: you feel it begin under the hair. I learned it in October, in a cold room with a radiator that knocked, playing the same four bars of Bach until the light went.', { ...BODY, pi: 0.035 }]]).items,
      ph(0.12, 0.33, 0.74, 0.36, { f: '#b9b2a6', look: { bw: 1, c: 0.1 } }), tx(t, 0.12, 0.7, 0.74, 'The practice room, with its window onto the courtyard. Write a caption under each photo.', { ff: 'cormorant', fs: 0.016, i: 1, c: CR.soft, lh: 1.35 }),
      ...flow(t, 0.12, 0.75, 0.74, [['I wrote to my mother that week that I was learning nothing and everything. She wrote back that this is what learning is.', { ...BODY, pi: 0.035 }]]).items, folio(t, 2)];
    const quote = [bg('#38463a'), tx(t, 0.14, 0.36, 0.72, '“Play the note you hear in your head, not the one under your finger.”', { ff: 'cormorant', fs: 0.042, i: 1, al: 'center', lh: 1.3, c: '#e3e8dc' }), tx(t, 0.14, 0.58, 0.72, '— from a lesson, 14 November', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.2, al: 'center', c: '#c8d1bd' })];
    const bk = back(t, '#e3e8dc', '#38463a', '“A year of practising, written down as it happened.”', 'Lessons, letters, recordings and the small discoveries of a musician’s year, kept in a notebook and shared here as they were written.', 'Your Name');
    return [cover, title, toc, open1, p2, journal(t, 3, 'Monday, 4 October', 'What did you practise today? What did you hear for the first time?'), journal(t, 4, 'Tuesday, 5 October', 'One thing that went well, one thing for tomorrow.'), quote, journal(t, 5, '', 'A page for anything: a letter, a list of pieces, a memory of a concert.'), bk];
  };

  // ======================= a photo book =======================
  const photo = () => {
    const t = T(), CAP = { ff: 'cormorant', fs: 0.017, i: 1, c: CR.soft, lh: 1.35 };
    const cover = [bg('#141414'), ph(0, 0, 1, 1, { f: '#3d3a36', look: { bw: 1, c: 0.2 } }), box(0, 0.74, 1, 0.26, 'rgba(20,20,20,0.82)'),
      tx(t, 0.08, 0.77, 0.84, 'Summer Concerts', { ff: 'playfair', fs: 0.064, c: '#f2efe9', lh: 1.05, fit: 1, mh: 0.09 }), tx(t, 0.08, 0.87, 0.84, 'Photographs · 2027', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.3, b: 1, c: '#cfc9c0' })];
    const title = [bg(), ph(0.35, 0.22, 0.3, 0.3, { f: '#b9b2a6' }), tx(t, 0.12, 0.56, 0.76, 'Summer Concerts', { ff: 'playfair', fs: 0.048, al: 'center' }), tx(t, 0.12, 0.62, 0.76, 'A year of playing, in pictures', { ff: 'cormorant', fs: 0.024, i: 1, al: 'center', c: CR.soft })];
    const full = [bg('#141414'), ph(0, 0, 1, 0.9, { f: '#4a4640', look: { bw: 1 } }), tx(t, 0.08, 0.92, 0.84, 'The first rehearsal in the old church, June. Write your caption here.', { ...CAP, c: '#cfc9c0' })];
    const two = [bg(), ph(0.1, 0.07, 0.8, 0.38, { f: '#b9b2a6' }), tx(t, 0.1, 0.46, 0.8, 'Tuning before the concert.', CAP), ph(0.1, 0.52, 0.8, 0.38, { f: '#a8a196' }), tx(t, 0.1, 0.91, 0.8, 'The audience arriving in the courtyard.', CAP)];
    const grid = [bg()];
    [[0.08, 0.07], [0.51, 0.07], [0.08, 0.5], [0.51, 0.5]].forEach(([x, y], i) => grid.push(ph(x, y, 0.41, 0.37, { f: ['#b9b2a6', '#a8a196', '#c4bdb1', '#9f988d'][i] }), tx(t, x, y + 0.375, 0.41, ['Bows ready', 'The quartet', 'Interval', 'After the encore'][i], CAP)));
    const story = [bg(), ph(0, 0, 0.55, 1, { f: '#a8a196', look: { bw: 1 } }), tx(t, 0.6, 0.12, 0.33, 'July', { ff: 'playfair', fs: 0.05, lh: 1.1 }), rule(0.6, 0.19, 0.06, CR.acc, 0.0015),
      tx(t, 0.6, 0.22, 0.33, 'Write the story of the photos here: where you were, who played, what the evening sounded like. A short paragraph is enough; the pictures do the rest.', { ff: 'cormorant', fs: 0.02, lh: 1.5 })];
    const end = [bg(), tx(t, 0.12, 0.3, 0.76, 'Thank you', { ff: 'playfair', fs: 0.06, al: 'center', i: 1 }), tx(t, 0.16, 0.4, 0.68, 'To everyone who played, listened, carried chairs and made tea.', { ff: 'cormorant', fs: 0.024, al: 'center', lh: 1.5, c: CR.soft }),
      ph(0.2, 0.55, 0.18, 0.13, { f: '#b9b2a6' }), ph(0.41, 0.55, 0.18, 0.13, { f: '#a8a196' }), ph(0.62, 0.55, 0.18, 0.13, { f: '#c4bdb1' })];
    return [cover, title, full, two, grid, story, end];
  };

  // ======================= a songbook =======================
  // each song: its number and title, who wrote it, its tune with the words under the notes, laid one
  // line under another (never on top of each other), and its verses
  const song = (t, n, num, name, credit, e, verses = '', note = '') => {
    const m = M(n), out = [bg(), ...head(t, n, 'Songs to sing and play'),
      tx(t, m.x, 0.09, 0.12, num, { ff: 'playfair', fs: 0.05, c: '#6f8068', lh: 1 }), tx(t, m.x + 0.12, 0.095, m.w - 0.12, name, { ff: 'playfair', fs: 0.036, lh: 1.1 }),
      tx(t, m.x + 0.12, 0.145, m.w - 0.12, credit, { ff: 'cormorant', fs: 0.017, i: 1, c: CR.soft })];
    let y = 0.2;
    for (const line of e.s.split(' / ')) { const it = ex(m.x, y, m.w, { ...e, s: line.trim(), ...(y > 0.2 ? { notime: 1, title: '' } : {}) }); out.push(it); y = musBottom(it) + 0.012; }
    if (verses) { const v = tx(t, m.x + 0.06, y + 0.02, m.w - 0.12, verses, { ff: 'cormorant', fs: 0.019, lh: 1.5, c: CR.ink }); out.push(v); y += 0.02 + v.h; }
    if (note) out.push(tx(t, m.x, Math.max(y + 0.02, 0.86), m.w, note, { ff: 'cormorant', fs: 0.016, i: 1, c: CR.soft, lh: 1.35 }));
    out.push(folio(t, n)); return out;
  };
  const songbook = () => {
    const t = T();
    const cover = [bg('#e3e8dc', 'grain'), box(0.07, 0.05, 0.86, 0.9, 'rgba(0,0,0,0)', { lc: '#38463a', lw: 0.0015 }),
      tx(t, 0.1, 0.14, 0.8, 'Songs', { ff: 'playfair', fs: 0.13, al: 'center', c: '#38463a', lh: 1 }), tx(t, 0.1, 0.27, 0.8, 'to sing and play', { ff: 'cormorant', fs: 0.04, i: 1, al: 'center', c: '#6f8068' }),
      ph(0.22, 0.36, 0.56, 0.4, { mask: 'circle', f: '#6f8068', look: { bw: 1, c: 0.1 } }), tx(t, 0.1, 0.84, 0.8, 'Collected and arranged by Your Name', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.2, al: 'center', b: 1, c: '#38463a' })];
    const toc = contents(t, [['1', 'Twinkle, twinkle, little star', '1'], ['2', 'Frère Jacques', '2'], ['3', 'Ode to Joy', '3'], ['4', 'A song of your own', '4']], 'Songs in this book');
    const twinkle = { kind: 'melody', clef: 'treble', key: 0, time: '4/4', ws: 72, s: 'C4/q{Twin-} C4/q{kle} G4/q{twin-} G4/q{kle} | A4/q{lit-} A4/q{tle} G4/h{star} | F4/q{How} F4/q{I} E4/q{won-} E4/q{der} | D4/q{what} D4/q{you} C4/h{are!} / G4/q{Up} G4/q{a-} F4/q{bove} F4/q{the} | E4/q{world} E4/q{so} D4/h{high} | G4/q{Like} G4/q{a} F4/q{dia-} F4/q{mond} | E4/q{in} E4/q{the} D4/h{sky.} / C4/q{Twin-} C4/q{kle} G4/q{twin-} G4/q{kle} | A4/q{lit-} A4/q{tle} G4/h{star} | F4/q{How} F4/q{I} E4/q{won-} E4/q{der} | D4/q{what} D4/q{you} C4/h{are!} |.' };
    const jacques = { kind: 'melody', clef: 'treble', key: -1, time: '4/4', ws: 72, s: 'F4/q{Frè-} G4/q{re} A4/q{Jac-} F4/q{ques} | F4/q{frè-} G4/q{re} A4/q{Jac-} F4/q{ques} | A4/q{dor-} Bb4/q{mez-} C5/h{vous?} | A4/q{dor-} Bb4/q{mez-} C5/h{vous?} / [C5/8{Son-} D5/8{nez} C5/8{les} Bb4/8]{ma-} A4/q{ti-} F4/q{nes} | [C5/8{son-} D5/8{nez} C5/8{les} Bb4/8]{ma-} A4/q{ti-} F4/q{nes} | F4/q{din} C4/q{dan} F4/h{don} | F4/q{din} C4/q{dan} F4/h{don} |.' };
    const ode = { kind: 'melody', clef: 'treble', key: 2, time: '4/4', ws: 72, s: 'F#4/q{Freu-} F#4/q{de} G4/q{schö-} A4/q{ner} | A4/q{Göt-} G4/q{ter-} F#4/q{fun-} E4/q{ken} | D4/q{Toch-} D4/q{ter} E4/q{aus} F#4/q{E-} | F#4/q.{ly-} E4/8{si-} E4/h{um} / F#4/q{Wir} F#4/q{be-} G4/q{tre-} A4/q{ten} | A4/q{feu-} G4/q{er-} F#4/q{trun-} E4/q{ken} | D4/q{Himm-} D4/q{li-} E4/q{sche} F#4/q{dein} | E4/q.{Hei-} D4/8{lig-} D4/h{tum} |.' };
    const own = [bg(), ...head(t, 4, 'Songs to sing and play'), tx(t, 0.12, 0.09, 0.12, '4', { ff: 'playfair', fs: 0.05, c: '#6f8068', lh: 1 }), tx(t, 0.24, 0.095, 0.62, 'A song of your own', { ff: 'playfair', fs: 0.036, lh: 1.1 }), tx(t, 0.24, 0.145, 0.62, 'Words and music by …', { ff: 'cormorant', fs: 0.017, i: 1, c: CR.soft })];
    { let y = 0.2; for (let i = 0; i < 6; i++) { const it = ex(0.12, y, 0.74, { kind: 'melody', clef: 'treble', key: 0, time: i ? null : '4/4', ws: 58, even: 1, s: 'x/w | x/w | x/w | x/w |' + (i === 5 ? '.' : '') }); own.push(it); y = musBottom(it) + 0.03; } }
    own.push(folio(t, 4));
    return [cover, toc,
      song(t, 1, '1', 'Twinkle, twinkle, little star', 'Words: Jane Taylor (1806) · Music: French traditional', twinkle, '', 'Sing it, then play it. On the cello it fits in first position on the G, D and A strings, an octave lower.'),
      song(t, 2, '2', 'Frère Jacques', 'French traditional · a round for up to four voices', jacques, 'Are you sleeping, are you sleeping,\nBrother John, Brother John?\nMorning bells are ringing, morning bells are ringing,\nDing, dang, dong. Ding, dang, dong.', 'A round: each voice begins when the one before it reaches the third bar.'),
      song(t, 3, '3', 'Ode to Joy', 'Words: Friedrich Schiller (1785) · Music: Ludwig van Beethoven, from the Ninth Symphony', ode, '', 'Play it slowly, with long bows, and let each phrase sing to its end.'),
      own];
  };

  return [
    set('bk-novel', 'Book · a novel, ten pages', novel),
    set('bk-method', 'Book · a method book with exercises, ten pages', method),
    set('bk-memoir', 'Book · a memoir and journal, ten pages', memoir),
    set('bk-photo', 'Book · a photo book, seven pages', photo),
    set('bk-songbook', 'Book · a songbook with words under the notes, six pages', songbook),
  ];
}
