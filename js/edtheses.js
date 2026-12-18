// Theses and academic papers that are whole from the first page to the last, set the way universities
// ask for them: A4, 3 cm margin at the binding and 2.5 cm on the other sides, 12-point type with 1.5
// line spacing, the text justified, each chapter on a new page, chapters and sections numbered
// decimally (1, 1.1, 1.1.1), tables numbered by chapter with the title above, figures with the
// caption below, the pages before the first chapter numbered i, ii, iii and the chapters from 1, and
// the references in APA 7 (the style most universities accept), with a hanging indent.
// The contents, the lists of figures and tables and every page number keep themselves up to date
// (main.js: autoPages): a heading is marked (hd 1, 2 or 3), a caption (cap 'fig' or 'tab'), a page
// number (pn) — change a heading, add a page or move one, and the contents follow.
// Every word is a text box to type over; titles in italic are written between underscores.
const CM_W = 10 / 210, CM_H = 10 / 297;
const PT = (pt) => (pt * 25.4) / 72 / 210;
const SINGLE = 1.15, HALF = 1.725;

export function thesisSets(H) {
  const { tbP, box, rule, vrule, autoFill } = H;
  const T = () => tbP(false);
  const fill = (pages) => (autoFill ? autoFill(pages) : pages);
  const mk = (k, label, build, extra = {}) => ({ k, cat: 'papers', grp: 'Theses', label, auto: 1, make: () => fill(build())[0], more: () => fill(build()).slice(1), ...extra });

  // ---------- the page ----------
  const L = 3 * CM_W, R = 2.5 * CM_W, W = 1 - L - R, TOP = 2.5 * CM_H, FOOT = 1 - 1.4 * CM_H;
  // a style: the type of the text and of the headings, and the colours
  const kit = (S) => {
    const t = T();
    const tx = (x, y, w, txt, o = {}) => t('body', x, y, txt, { w, ff: S.body, fs: PT(12), b: 0, i: 0, u: 0, caps: 0, ls: 0, lh: HALF, al: 'left', c: S.ink, bg: '', list: '', ...o });
    // things one under another from y: [text, options] (a number: room to leave)
    const col = (y, parts, base = {}) => {
      const out = [];
      for (const p of parts) { if (typeof p === 'number') { y += p; continue; } if (p && p.items) { out.push(...p.items); y = p.y; continue; } const o = { ...base, ...(p[1] || {}) }, it = tx(o.x ?? L, y, o.w ?? W, p[0], o); out.push(it); y += it.h + (o.after ?? 0); }
      return { items: out, y };
    };
    const paper = () => ({ t: 'bg', c: S.paper || '#ffffff', pat: '', a: 1 });
    // the paragraph of the text: justified, the first line set in (not after a heading)
    const P = (txt, o = {}) => [txt, { al: 'justify', pi: 1.25 * CM_W, after: 0.004, ...o }];
    const P0 = (txt, o = {}) => P(txt, { pi: 0, ...o });
    // the headings: a chapter's (on its own page), a section's, a subsection's — each one in the contents
    const H2 = (txt) => [txt, { ff: S.head, b: 1, fs: PT(S.h2 || 13), lh: 1.3, c: S.headC || S.ink, hd: 2, before: 0, after: 0.008 }];
    const H3 = (txt) => [txt, { ff: S.head, b: 1, i: S.h3i ? 1 : 0, fs: PT(12), lh: 1.3, c: S.headC || S.ink, hd: 3, after: 0.006 }];
    const num = (n, roman) => tx(L, FOOT, W, '', { al: 'center', lh: SINGLE, fs: PT(11), c: S.soft, pn: roman ? 'roman' : 'arabic', ...(n ? { pn0: n } : {}) });
    // a running head over the pages of a chapter after its first: the chapter, at the right
    const run = (txt) => [tx(L, TOP - 0.032, W, txt, { al: S.runAl || 'right', lh: SINGLE, fs: PT(9.5), i: S.runI ? 1 : 0, caps: S.runCaps ? 1 : 0, ls: S.runCaps ? 0.08 : 0, c: S.soft }), rule(L, TOP - 0.008, W, S.line, 0.0007)];
    // a front-matter heading (Abstract, Contents…): not numbered, at the top
    const FH = (txt, o = {}) => [txt, { ff: S.head, b: S.frontB ?? 1, fs: PT(S.front || 18), lh: 1.3, c: S.headC || S.ink, after: 0.02, ...o }];
    // a table: its number and title above, the rows, a rule above and below (as APA 7 sets it)
    const table = (y, cap, cols, rows, note = '') => {
      const out = [], capT = tx(L, y, W, cap, { lh: SINGLE, fs: PT(11), cap: 'tab', md: 1 }); out.push(capT);
      let yy = y + capT.h + 0.01; out.push(rule(L, yy, W, S.ink, 0.0011)); yy += 0.006;
      const row = (r, head) => { let x = L, h = 0; r.forEach((c, j) => { const it = tx(x, yy, cols[j] * W - 0.01, c, { lh: SINGLE, fs: PT(10.5), b: head ? 1 : 0, al: j && /^[0-9.,–\-]+%?$/.test(c) ? 'right' : 'left' }); out.push(it); h = Math.max(h, it.h); x += cols[j] * W; }); yy += h + 0.007; };
      row(rows[0], true); out.push(rule(L, yy - 0.002, W, S.ink, 0.0006)); yy += 0.004;
      rows.slice(1).forEach((r) => row(r, false));
      out.push(rule(L, yy, W, S.ink, 0.0011)); yy += 0.008;
      if (note) { const n = tx(L, yy, W, note, { lh: SINGLE, fs: PT(9.5), md: 1 }); out.push(n); yy += n.h; }
      return { items: out, y: yy + 0.012 };
    };
    // a figure: the picture (a place for one), its number and caption under it
    const figure = (y, h, cap) => {
      const img = { t: 'img', id: null, x: L + W / 2, y: y + h / 2, w: W * 0.86, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: S.figF || '#dcdad4', look: { bw: 1 } };
      const c = tx(L, y + h + 0.01, W, cap, { lh: SINGLE, fs: PT(10.5), cap: 'fig', md: 1 });
      return { items: [img, c], y: y + h + 0.01 + c.h + 0.014 };
    };
    // a quotation of 40 words or more: a block set in 1.27 cm, without quotation marks
    const block = (txt) => [txt, { x: L + 1.27 * CM_W, w: W - 1.27 * CM_W, al: 'justify', lh: SINGLE + 0.15, after: 0.012 }];
    const ref = (txt) => [txt, { hang: 1.27 * CM_W, md: 1, al: 'left', after: 0.004 }];
    return { t, tx, col, paper, P, P0, H2, H3, num, run, FH, table, figure, block, ref };
  };

  // ---------- what every thesis says, in its own words ----------
  const C = {
    uni: 'University Name', school: 'School of Music', dept: 'Department of Performance',
    title: 'Singing on the Cello', sub: 'Vocal models in the teaching of phrasing, from the nineteenth century to today',
    degree: 'Master of Arts in Music Performance', who: 'Your Name', sid: 'Student number 00000000',
    sup: 'Prof. Dr. Name Surname', sup2: 'Dr. Name Surname', when: 'City, June 2027',
  };
  const absText = 'In one paragraph of 150 to 300 words, say what the thesis asks, why it matters, how you went about it, what you found and what it means. The abstract is read before anything else, often on its own, so it must make sense without the thesis beside it: no references, no abbreviations left unexplained. For example: this thesis asks how cello teachers have used singing as a model for phrasing. Treatises and methods from 1840 to 1960 were read for what they say about the voice, and twelve teachers were interviewed about their teaching today. The writings point again and again to breath, words and the shape of a sung line; the teachers use the same images, but rarely know where they come from. The thesis proposes four exercises that bring the singer’s phrase back into the lesson, and tests them with six students.';
  const refsAPA = [
    'Surname, A. A. (2019). _Title of the book in italic, in sentence case: And its subtitle_ (2nd ed.). Publisher.',
    'Surname, A. A., & Surname, B. B. (2023). Title of the article in sentence case. _Title of the Journal in Title Case, 41_(2), 115–138. https://doi.org/10.0000/00000000',
    'Surname, C. C. (2021). Title of the chapter. In D. D. Editor & E. E. Editor (Eds.), _Title of the edited book_ (pp. 45–67). Publisher.',
    'Surname, D. D. (2018). _Title of the thesis_ [Doctoral dissertation, University Name]. Repository Name. https://www.example.org/handle/0000',
    'Composer, F. F. (2004). _Title of the work_ (G. G. Editor, Ed.) [Score]. Publisher. (Original work published 1885)',
    'Performer, H. H. (2016). _Title of the album_ [Album]. Label.',
    'Organisation Name. (2024, March 5). _Title of the web page_. Site Name. https://www.example.org/page',
  ];

  // ======================= 1. Master’s thesis · classic =======================
  const classicS = { body: 'times', head: 'times', ink: '#141414', soft: '#555555', line: '#9a9a9a', h2: 13, front: 18, runI: 1 };
  const classic = () => {
    const S = classicS, K = kit(S), { tx, col, paper, P, P0, H2, H3, num, run, FH, table, figure, block, ref } = K;
    const cover = [{ t: 'bg', c: '#fbf9f4', pat: '', a: 1 },
      box(0.07, 0.045, 0.86, 0.91, 'rgba(0,0,0,0)', { lc: '#1d1d1d', lw: 0.0011 }), box(0.078, 0.0505, 0.844, 0.899, 'rgba(0,0,0,0)', { lc: '#1d1d1d', lw: 0.0005 }),
      { t: 'img', id: null, x: 0.5, y: 0.125, w: 0.1, h: 0.1 / 1.414, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'circle', f: '#e3ddd0' },
      tx(0.12, 0.18, 0.76, C.uni, { ff: 'cormorant', fs: 0.03, al: 'center', lh: 1.2, c: '#1d1d1d' }),
      tx(0.12, 0.222, 0.76, C.school + ' · ' + C.dept, { ff: 'cormorant', fs: 0.0145, al: 'center', caps: 1, ls: 0.14, lh: 1.3, c: '#5a5a5a' }),
      rule(0.32, 0.31, 0.36, '#1d1d1d', 0.0008),
      tx(0.1, 0.345, 0.8, C.title, { ff: 'cormorant', fs: 0.066, al: 'center', lh: 1.02, b: 1, c: '#141414' }),
      tx(0.15, 0.44, 0.7, C.sub, { ff: 'cormorant', fs: 0.025, al: 'center', i: 1, lh: 1.3, c: '#3a3a3a' }),
      rule(0.32, 0.54, 0.36, '#1d1d1d', 0.0008),
      tx(0.15, 0.585, 0.7, 'A thesis submitted in partial fulfilment of the requirements for the degree of', { ff: 'cormorant', fs: 0.0175, al: 'center', i: 1, lh: 1.35, c: '#3a3a3a' }),
      tx(0.15, 0.635, 0.7, C.degree, { ff: 'cormorant', fs: 0.022, al: 'center', lh: 1.3, c: '#141414' }),
      tx(0.15, 0.73, 0.7, C.who, { ff: 'cormorant', fs: 0.032, al: 'center', c: '#141414' }),
      tx(0.15, 0.79, 0.7, 'Supervisor: ' + C.sup, { ff: 'cormorant', fs: 0.017, al: 'center', c: '#3a3a3a' }),
      tx(0.15, 0.885, 0.7, C.when, { ff: 'cormorant', fs: 0.0155, al: 'center', caps: 1, ls: 0.16, c: '#5a5a5a' })];
    const title = [paper(), ...col(0.15, [[C.title, { al: 'center', b: 1, fs: PT(20), lh: 1.25 }], 0.012, [C.sub, { al: 'center', i: 1, fs: PT(14), lh: 1.35 }], 0.08,
      ['A thesis submitted in partial fulfilment of the requirements for the degree of\n' + C.degree, { al: 'center' }], 0.05,
      ['by', { al: 'center', i: 1 }], [C.who, { al: 'center', b: 1, fs: PT(14) }], [C.sid, { al: 'center' }], 0.06,
      ['Supervisor: ' + C.sup + '\nSecond reader: ' + C.sup2, { al: 'center' }], 0.1,
      [C.uni + '\n' + C.school + '\n' + C.when, { al: 'center' }]]).items];
    const decl = [paper(), ...col(TOP, [FH('Declaration of Authorship'),
      P0('I hereby declare that I have written this thesis on my own, that I have used no sources or aids other than those named, and that every passage taken from other works, in their words or in substance, is marked as such. This thesis has not been submitted, in this or a similar form, for any other degree or examination.'), 0.008,
      P0('I agree that the thesis may be checked for plagiarism by electronic means, and that a copy may be kept in the library of the university.'), 0.09,
      ['City, date'], 0.07, ['……………………………………………\nSignature']]).items, num(2, true)];
    const abs = [paper(), ...col(TOP, [FH('Abstract'), P0(absText), 0.012,
      ['*Keywords:* cello, phrasing, singing, pedagogy, performance practice', { md: 1 }]]).items, num(0, true)];
    const abs2 = [paper(), ...col(TOP, [FH('Resumo'),
      P0('Many universities ask for the abstract in a second language too — the language of the country, or English when the thesis is written in another language. It says the same as the abstract, in the same length; write it here and give it the title of that language: Resumo, Résumé, Zusammenfassung, Riassunto.'), 0.012,
      ['*Palavras-chave:* violoncelo, fraseado, canto, pedagogia, prática interpretativa', { md: 1 }]]).items, num(0, true)];
    const ack = [paper(), ...col(TOP, [FH('Acknowledgements'),
      P0('Thank the people who helped: your supervisor first, then the teachers and the students who took part, the libraries and archives you worked in, the friends who read a chapter, your family. Keep it warm and short — a page at most — and name the grants or scholarships that made the work possible.')]).items, num(0, true)];
    const contents = [paper(), tx(L, TOP, W, 'Contents', { ff: S.head, b: 1, fs: PT(18), lh: 1.3, toc: { kind: 'contents', depth: 2, ff: 'times', fs: PT(12), gap: 0.03, numW: 0.06, space: 0.012, indent: 0.04 } }), num(0, true)];
    const lists = [paper(), tx(L, TOP, W, 'List of Figures', { ff: S.head, b: 1, fs: PT(18), lh: 1.3, toc: { kind: 'fig', ff: 'times', fs: PT(12), gap: 0.025, capW: 0.12, bottom: 0.4 } }),
      tx(L, 0.45, W, 'List of Tables', { ff: S.head, b: 1, fs: PT(18), lh: 1.3, toc: { kind: 'tab', ff: 'times', fs: PT(12), gap: 0.025, capW: 0.12, bottom: 0.85 } }), num(0, true)];
    const abbr = [paper(), tx(L, TOP, W, 'List of Abbreviations', { ff: S.head, b: 1, fs: PT(18), lh: 1.3 })];
    [['ABRSM', 'Associated Board of the Royal Schools of Music'], ['ed.', 'edition, editor'], ['m.', 'measure (bar)'], ['MS', 'manuscript'], ['n.d.', 'no date'], ['Op.', 'opus'], ['p., pp.', 'page, pages'], ['rev.', 'revised']]
      .forEach(([a, b], i) => abbr.push(tx(L, TOP + 0.065 + i * 0.033, 0.18, a, { b: 1 }), tx(L + 0.2, TOP + 0.065 + i * 0.033, W - 0.2, b)));
    abbr.push(tx(L, TOP + 0.065 + 8 * 0.033 + 0.02, W, 'In alphabetical order. Write an abbreviation out in full the first time it appears in the text, with the abbreviation in brackets after it.', { i: 1, fs: PT(11), c: S.soft, lh: SINGLE }), num(0, true));
    // the chapters
    // (the chapter's number above its title; the contents give both: "1  Introduction")
    const chap = (n, name) => [['Chapter ' + n, { fs: PT(12), caps: 1, ls: 0.12, c: S.soft, after: 0.006 }], [name, { ff: S.head, b: 1, fs: PT(22), lh: 1.2, hd: 1, hdNum: String(n), after: 0.034 }]];
    const ch1 = [paper(), ...col(0.16, [...chap(1, 'Introduction'),
      P0('The first chapter leads the reader into the subject. Begin with what is known, then what is not: the gap the thesis fills. Cello teachers have long asked their students to “sing” on the instrument, yet what they mean by it has hardly been studied. This thesis follows the image of the singing voice through the history of cello teaching, and asks what it can still offer a student today.'),
      H2('1.1  Background'),
      P0('Give the context the reader needs, and no more: the history, the people, the earlier work that the question rests on. Cite each source by its author and year, as APA 7 asks (Surname, 2019), and give the page when you quote: the voice was called “the model of every instrument” (Surname & Surname, 2023, p. 117).'),
      H2('1.2  Research questions'),
      P0('State the questions the thesis answers, as questions, numbered if there are several:'),
      ['(1) How do the cello treatises of 1840–1960 describe the voice as a model for phrasing?\n(2) How do teachers use singing in their lessons today?\n(3) Which exercises can bring the singer’s phrase into the cello lesson?', { x: L + 1.25 * CM_W, w: W - 1.25 * CM_W, after: 0.008 }]]).items, num(1, false)];
    const ch1b = [paper(), ...run('Chapter 1 · Introduction'), ...col(TOP + 0.01, [H2('1.3  Method and sources'),
      P0('Say in brief how the questions were answered — the full method has a chapter of its own — and which sources were used: treatises, methods, recordings, interviews.'),
      H2('1.4  Structure of the thesis'),
      P0('End the introduction with a map of what follows, a sentence or two for each chapter. Chapter 2 reviews what has been written on the voice as a model for instrumentalists. Chapter 3 describes the sources and the interviews. Chapter 4 presents what they show, and Chapter 5 discusses it, proposes four exercises and draws the thesis together.'),
      P('Keep the introduction to a tenth of the thesis or less. Write it last: only then do you know exactly what the thesis does.')]).items, num(0, false)];
    const ch2 = [paper(), ...col(0.16, [...chap(2, 'Literature Review'),
      P0('A literature review is not a list of summaries. Group the sources by the questions they answer, show where they agree and where they do not, and lead the reader to the gap that your thesis fills.'),
      H2('2.1  The voice in nineteenth-century treatises'),
      P0('Report what each author argues, in your own words, and cite them. When a quotation runs to 40 words or more, set it as a block, indented, without quotation marks, with its citation after the final full stop:'),
      block('The pupil who would phrase well must first learn to breathe as a singer breathes, for the bow is to the cellist what the breath is to the singer: it begins the phrase, carries it, and gives it its end. Without that breath the notes may be right, but the music is not there. (Surname, 2019, p. 54)'),
      H2('2.2  Twentieth-century methods'),
      P0('Compare the later methods with the earlier ones. Two or more sources making the same point are cited together, in alphabetical order, separated by a semicolon (Surname, 2021; Surname & Surname, 2023).'),
      H3('2.2.1  The influence of the voice teachers'),
      P0('A third level of heading is used only when a section has parts of its own.')]).items, num(0, false)];
    const ch3a = col(0.16, [...chap(3, 'Method'),
      P0('Describe what you did so exactly that another researcher could do it again, and why you did it that way.'),
      H2('3.1  Sources'),
      P0('Twenty-four treatises and methods were read in their first editions where these could be found (Table 3.1). Each passage on the voice, the breath or singing was copied out and coded.')]);
    const t31 = table(ch3a.y + 0.012, '*Table 3.1*\n_Treatises and Methods Read, by Period_', [0.4, 0.2, 0.2, 0.2], [['Period', 'Treatises', 'Methods', 'Passages'], ['1840–1879', '4', '3', '38'], ['1880–1919', '5', '4', '52'], ['1920–1960', '3', '5', '41'], ['Total', '12', '12', '131']], '_Note._ A treatise explains how to play; a method teaches it through exercises. Passages: those on the voice, breath or singing.');
    const ch3 = [paper(), ...ch3a.items, ...t31.items, ...col(t31.y, [H2('3.2  Interviews'),
      P0('Twelve teachers were interviewed for 40 to 60 minutes each. Say how they were chosen, what they were asked (Appendix A), how the interviews were recorded and analysed, and that they agreed to take part.')]).items, num(0, false)];
    const ch4a = col(0.16, [...chap(4, 'Results'),
      P0('Present what you found, in the order of your questions, without discussing it yet. Refer to every table and figure in the text before it appears (Figure 4.1).'),
      H2('4.1  The voice in the treatises')]);
    const f41 = figure(ch4a.y + 0.006, 0.17, '*Figure 4.1*\n_Passages on the Voice per Treatise, 1840–1960_');
    const ch4 = [paper(), ...ch4a.items, ...f41.items, ...col(f41.y, [P0('The image of the singer appears in every period, but its meaning changes: first the breath, then the words, then the shape of the line.'),
      H2('4.2  The voice in today’s lessons'),
      P0('Report what the teachers said, with short quotations that speak for the others. Name no one: call them Teacher A, Teacher B.')]).items, num(0, false)];
    const ch5 = [paper(), ...col(0.16, [...chap(5, 'Discussion and Conclusion'),
      P0('Answer the research questions one by one, and say what your findings mean in the light of the literature of Chapter 2: where they confirm it, where they go further, where they disagree.'),
      H2('5.1  Four exercises'),
      P0('Present what the thesis proposes, with the reasons for each part of it.'),
      H2('5.2  Limitations'),
      P0('Say honestly what the study could not show: twelve teachers in one country cannot speak for all; the treatises are those that could be found.'),
      H2('5.3  Conclusion'),
      P0('End with the answer to the main question in a few sentences, what it means for teachers and students, and what a next study might do. Bring in nothing new.')]).items, num(0, false)];
    const refs = [paper(), ...col(TOP, [['References', { ff: S.head, b: 1, fs: PT(18), lh: 1.3, hd: 1, after: 0.02 }], ...refsAPA.map(ref), 0.012,
      ['In alphabetical order of the first author’s surname, each entry with a hanging indent of 1.27 cm. Give the DOI of an article whenever it has one.', { i: 1, fs: PT(10.5), lh: SINGLE, c: S.soft }]]).items, num(0, false)];
    const appA = [paper(), ...col(0.16, [['Appendix A', { fs: PT(12), caps: 1, ls: 0.12, c: S.soft, after: 0.004 }], ['Interview Questions', { ff: S.head, b: 1, fs: PT(22), lh: 1.2, hd: 1, hdNum: 'Appendix A', after: 0.034 }],
      P0('An appendix holds what supports the thesis but would interrupt it: the questions of an interview, transcriptions, long tables, letters of consent. Number appendices A, B, C, refer to each in the text, and list them in the contents.'),
      ['1. How did you learn to phrase, and from whom?\n2. Do you ask your students to sing? When, and how?\n3. Which singers do you listen to, or ask your students to hear?\n4. What does a “singing” tone mean to you?', { after: 0.01 }]]).items, num(0, false)];
    return [cover, title, decl, abs, abs2, ack, contents, lists, abbr, ch1, ch1b, ch2, ch3, ch4, ch5, refs, appA];
  };

  // ======================= 2. Doctoral thesis · modern =======================
  // The same rules, set in a sans-serif for the headings with a serif text, an accent colour, and each
  // chapter opening with its number large.
  const modernS = { body: 'times', head: 'inter', ink: '#151a22', soft: '#5f6875', line: '#c4cbd4', headC: '#1c3557', h2: 12.5, front: 20, frontB: 1, runCaps: 1, runAl: 'left', figF: '#d7dde5' };
  const modern = () => {
    const S = modernS, K = kit(S), { tx, col, paper, P, P0, H2, H3, num, run, FH, table, figure, ref } = K, A = '#1c3557', ACC = '#c2873e';
    const cover = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 1, 0.62, A),
      tx(0.1, 0.075, 0.8, C.uni.toUpperCase() + '  ·  ' + C.school.toUpperCase(), { ff: 'inter', fs: 0.0115, ls: 0.16, b: 1, lh: 1.4, c: '#a9bad0' }),
      box(0.1, 0.25, 0.08, 0.005, ACC),
      tx(0.1, 0.28, 0.8, C.title, { ff: 'inter', fs: 0.064, b: 1, lh: 1.02, ls: -0.01, c: '#ffffff' }),
      tx(0.1, 0.43, 0.72, C.sub, { ff: 'times', fs: 0.024, i: 1, lh: 1.35, c: '#dbe3ee' }),
      tx(0.1, 0.68, 0.8, 'Doctoral thesis', { ff: 'inter', fs: 0.013, caps: 1, ls: 0.16, b: 1, c: ACC }),
      tx(0.1, 0.705, 0.8, 'submitted for the degree of Doctor of Musical Arts (DMA)', { ff: 'times', fs: 0.019, lh: 1.35, c: '#151a22' }),
      tx(0.1, 0.77, 0.8, C.who, { ff: 'inter', fs: 0.03, b: 1, c: A }),
      tx(0.1, 0.815, 0.8, 'Supervisors: ' + C.sup + ', ' + C.sup2, { ff: 'inter', fs: 0.0135, c: '#5f6875' }),
      rule(0.1, 0.9, 0.8, '#d4dae2', 0.001), tx(0.1, 0.912, 0.8, C.when, { ff: 'inter', fs: 0.012, caps: 1, ls: 0.16, b: 1, c: '#5f6875' })];
    const title = [paper(), ...col(0.14, [['Doctoral thesis', { ff: 'inter', fs: 0.012, caps: 1, ls: 0.16, b: 1, c: ACC, al: 'center' }], 0.02,
      [C.title, { ff: 'inter', al: 'center', b: 1, fs: PT(22), lh: 1.2, c: A }], 0.012, [C.sub, { al: 'center', i: 1, fs: PT(14), lh: 1.35 }], 0.08,
      ['submitted to the ' + C.school + ' of ' + C.uni + '\nin fulfilment of the requirements for the degree of\nDoctor of Musical Arts', { al: 'center' }], 0.05,
      [C.who, { al: 'center', b: 1, fs: PT(14) }], [C.sid, { al: 'center' }], 0.07,
      ['Supervisor: ' + C.sup + '\nCo-supervisor: ' + C.sup2 + '\nExternal examiner: Prof. Name Surname', { al: 'center' }], 0.08, [C.when, { al: 'center' }]]).items];
    const abs = [paper(), ...col(TOP, [FH('Abstract'), P0(absText), 0.012, ['*Keywords:* cello, phrasing, singing, pedagogy, performance practice', { md: 1 }], 0.03,
      FH('Declaration', { fs: PT(14) }),
      P0('I declare that this thesis is my own work, that it contains no material previously submitted for a degree at this or any other university, and that every source used is acknowledged.'), 0.04, ['Signed ……………………………     Date ………………']]).items, num(2, true)];
    const contents = [paper(), tx(L, TOP, W, 'Contents', { ff: 'inter', b: 1, fs: PT(20), lh: 1.3, c: A, toc: { kind: 'contents', depth: 3, ff: 'times', fs: PT(11.5), gap: 0.03, numW: 0.065, space: 0.014, indent: 0.035, cTop: A } }), num(0, true)];
    const lists = [paper(), tx(L, TOP, W, 'Figures', { ff: 'inter', b: 1, fs: PT(20), lh: 1.3, c: A, toc: { kind: 'fig', ff: 'times', fs: PT(11.5), gap: 0.025, capW: 0.11, bottom: 0.42 } }),
      tx(L, 0.47, W, 'Tables', { ff: 'inter', b: 1, fs: PT(20), lh: 1.3, c: A, toc: { kind: 'tab', ff: 'times', fs: PT(11.5), gap: 0.025, capW: 0.11, bottom: 0.85 } }), num(0, true)];
    const opener = (n, name, intro) => [paper(), tx(L, 0.12, 0.3, String(n).padStart(2, '0'), { ff: 'inter', fs: 0.095, b: 1, lh: 1, c: '#e3e8ef' }), box(L, 0.235, 0.06, 0.004, ACC),
      ...col(0.255, [[n + '  ' + name, { ff: 'inter', b: 1, fs: PT(22), lh: 1.2, c: A, hd: 1, after: 0.03 }], P0(intro)]).items];
    const ch1 = [...opener(1, 'Introduction', 'The first chapter leads the reader into the subject and ends with the questions the thesis answers. Begin with what is known, then what is not.'),
      ...col(0.45, [H2('1.1  Background'), P0('Give the context the reader needs, citing each source by author and year (Surname, 2019). A doctoral thesis says plainly what is new in it — its contribution to knowledge — already here.'),
        H2('1.2  Research questions'), P0('State the main question and the questions under it. Say what the thesis does not cover, and why.'),
        H2('1.3  Structure of the thesis'), P0('A sentence or two for each chapter that follows.')]).items, num(1, false)];
    const ch2 = [...opener(2, 'Sources and Method', 'Describe the sources and the way they were studied, so that another researcher could follow every step.'),
      ...col(0.42, [H2('2.1  The treatises'), P0('Which ones, in which editions, found where.'), H3('2.1.1  Selection'), P0('The rules by which a source was kept or left out.'), H3('2.1.2  Coding'), P0('How each passage was read and classed.')]).items];
    const t21 = table(0.69, '*Table 2.1*\n_Interviews, by Teacher’s Years of Experience_', [0.4, 0.2, 0.2, 0.2], [['Experience', 'Teachers', 'Women', 'Minutes'], ['5–14 years', '4', '2', '186'], ['15–29 years', '5', '3', '241'], ['30 years or more', '3', '1', '157']]);
    ch2.push(...t21.items, num(0, false));
    const ch3 = [...opener(3, 'Findings', 'Present the findings question by question. In a long thesis this part is often several chapters.'), ...col(0.4, [H2('3.1  Breath and bow')]).items];
    const f31 = figure(0.44, 0.17, '*Figure 3.1*\n_The Bow Divided Like a Breath: Four Teachers Compared_');
    ch3.push(...f31.items, ...col(f31.y, [H2('3.2  Words and phrase'), P0('Report what was found, illustrated with quotations from the teachers, and refer to the figures in the text.')]).items, num(0, false));
    const ch4 = [...opener(4, 'Conclusion', 'Answer the research questions, say what the thesis has added to what was known, and what should be studied next.'),
      ...col(0.42, [H2('4.1  Contribution'), P0('What is new, in a few clear sentences.'), H2('4.2  Further research'), P0('The questions the thesis leaves open.')]).items, num(0, false)];
    const refs = [paper(), ...col(TOP, [['References', { ff: 'inter', b: 1, fs: PT(20), lh: 1.3, c: A, hd: 1, after: 0.02 }], ...refsAPA.map(ref)]).items, num(0, false)];
    const app = [paper(), ...col(TOP, [['Appendix A  Consent Form', { ff: 'inter', b: 1, fs: PT(16), lh: 1.3, c: A, hd: 1, after: 0.02 }], P0('The form each teacher signed before the interview. Every appendix is listed in the contents.')]).items, num(0, false)];
    return [cover, title, abs, contents, lists, ch1, ch2, ch3, ch4, refs, app];
  };

  // ======================= 3. Bachelor’s thesis or term paper =======================
  // As most faculties ask for a shorter paper: a title page with the course and the student, the
  // contents, numbered chapters running on (not each on a new page), the references, the declaration.
  const termS = { body: 'times', head: 'times', ink: '#141414', soft: '#555555', line: '#9a9a9a', h2: 12.5, front: 16 };
  const term = () => {
    const S = termS, K = kit(S), { tx, col, paper, P, P0, H2, num, FH, ref } = K;
    const H1 = (txt) => [txt, { ff: S.head, b: 1, fs: PT(14), lh: 1.3, hd: 1, after: 0.012 }];
    const cover = [paper(), ...col(TOP, [[C.uni + '\n' + C.school + ' · ' + C.dept, { lh: SINGLE + 0.1 }], 0.012,
      ['Course: MUS 3420 Music and the Voice\nLecturer: Prof. Dr. Name Surname\nWinter semester 2026/27', { lh: SINGLE + 0.1, c: S.soft }]]).items,
      rule(L, 0.31, W, '#141414', 0.0012),
      ...col(0.34, [['Bachelor’s thesis', { caps: 1, ls: 0.12, fs: PT(11), c: S.soft, al: 'center' }], 0.01,
        [C.title, { al: 'center', b: 1, fs: PT(22), lh: 1.2 }], 0.012, [C.sub, { al: 'center', i: 1, fs: PT(13), lh: 1.35 }]]).items,
      rule(L, 0.52, W, '#141414', 0.0012),
      ...col(0.7, [['Submitted by', { c: S.soft, fs: PT(11) }], [C.who + '\n' + C.sid + '\nBachelor of Music, 6th semester\nname.surname@university.example', { lh: SINGLE + 0.1 }], 0.02, ['Submitted on 31 January 2027', { c: S.soft, fs: PT(11) }]]).items];
    const contents = [paper(), tx(L, TOP, W, 'Contents', { ff: S.head, b: 1, fs: PT(16), lh: 1.3, toc: { kind: 'contents', depth: 2, ff: 'times', fs: PT(12), gap: 0.028, numW: 0.055, space: 0.01, indent: 0.035 } }), num(0, true)];
    const p1 = [paper(), ...col(TOP, [H1('1  Introduction'),
      P0('Say what the paper is about and why the question is worth asking, then state the question itself. A term paper argues one clear point; say what it is here. End with a sentence on how the paper is built.'),
      P('Cite every source by its author and year (Surname, 2019, p. 54). Quotations of fewer than 40 words stay in the text, in quotation marks.'),
      H1('2  The voice as a model'),
      P0('The main part develops the argument in two to four sections. Each section makes one step of the argument, and the reader should always know why it comes where it does.'),
      H2('2.1  In the treatises'),
      P0('Present the evidence and discuss it: what the authors say, and what it means for your question (Surname & Surname, 2023).'),
      H2('2.2  In the lesson today'),
      P0('Compare the earlier sources with what teachers do now.')]).items, num(1, false)];
    const p2 = [paper(), ...col(TOP, [P('Continue the argument. Every paragraph begins with its point, and gives the evidence for it.'),
      H1('3  Conclusion'),
      P0('Answer the question of the introduction in a few sentences, and say what follows from it. Bring in no new material.'), 0.02,
      ['References', { ff: S.head, b: 1, fs: PT(14), lh: 1.3, hd: 1, after: 0.012 }], ...refsAPA.slice(0, 4).map(ref)]).items, num(0, false)];
    const decl = [paper(), ...col(TOP, [FH('Declaration'),
      P0('I hereby declare that I have written this paper on my own and have used no sources or aids other than those named. Every passage taken from other works, in their words or in substance, is marked as such. The paper has not been submitted for assessment in any other course.'), 0.08,
      ['City, date                                                  Signature']]).items];
    return [cover, contents, p1, p2, decl];
  };

  return [
    mk('thx-classic', 'Master’s thesis · classic, complete', classic),
    mk('thx-modern', 'Doctoral thesis · modern', modern),
    mk('thx-term', 'Bachelor’s thesis or term paper', term),
  ];
}
