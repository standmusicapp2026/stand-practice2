// Academic papers and theses, set the way their style guides ask, on A4: APA 7 (a student paper and a
// professional paper), MLA 9, Chicago (notes and bibliography, as Turabian sets a student paper),
// Harvard (as most universities set it), and a thesis as European universities ask for one, with
// covers in several styles. Margins, type sizes, line spacing, headings, page numbers and the lists
// of references follow the rules: 12-point Times New Roman, double spacing and 1-inch margins for
// APA, MLA and Chicago; 1.5 spacing and 2.5 cm margins (3 cm at the binding) for Harvard and the
// thesis; a paragraph's first line set in by half an inch; references with a hanging indent of half
// an inch. Every word is a text box to type over; titles in italic are written between underscores
// and headings run into a paragraph between asterisks (set when the box is left).
const IN_W = 25.4 / 210, IN_H = 25.4 / 297, CM_W = 10 / 210, CM_H = 10 / 297;
const PT = (pt) => (pt * 25.4) / 72 / 210;     // a type size in points, as a part of the page's width
const INK = '#141414';
// line spacing, as a multiple of the type size: single (Times New Roman's own 1.15), one and a half, double
const SINGLE = 1.15, HALF = 1.725, DOUBLE = 2.3;

export function paperSets(H) {
  const { tbP, box, rule } = H;
  const T = () => tbP(false);
  // a text box: Times New Roman, 12 point, double spaced, unless asked otherwise
  const tx = (t, x, y, w, txt, o = {}) => t('body', x, y, txt, { w, ff: 'times', fs: PT(12), b: 0, i: 0, u: 0, caps: 0, ls: 0, lh: DOUBLE, al: 'left', c: INK, bg: '', list: '', ...o });
  // things one under another from y: [text, options] (a number: room to leave)
  const col = (t, x, y, w, parts, base = {}) => {
    const out = [];
    for (const p of parts) { if (typeof p === 'number') { y += p; continue; } const o = { ...base, ...(p[1] || {}) }, it = tx(t, o.x ?? x, y, o.w ?? w, p[0], o); out.push(it); y += it.h; }
    return { items: out, y };
  };
  const paper = () => ({ t: 'bg', c: '#ffffff', pat: '', a: 1 });
  const mk = (k, label, pages, extra = {}) => ({ k, cat: 'papers', label, make: () => pages()[0], more: () => pages().slice(1), ...extra });
  const one = (k, label, page) => ({ k, cat: 'papers', label, make: page });

  // ======================= APA 7 =======================
  // 1-inch margins, 12-point Times New Roman, double spaced, the page number at the top right of every
  // page (a professional paper adds a running head at the top left, in capitals); paragraphs set in
  // half an inch; headings: 1 centred bold, 2 flush left bold, 3 flush left bold italic, 4 set in,
  // bold, ending with a full stop, the text running on, 5 the same in bold italic.
  const L = IN_W, Wd = 1 - 2 * IN_W, TOP = IN_H, HEAD_Y = IN_H / 2 - 0.0135;
  const apaHead = (t, n, rh = '') => [paper(), tx(t, L, HEAD_Y, Wd, String(n), { al: 'right', lh: SINGLE }), ...(rh ? [tx(t, L, HEAD_Y, Wd * 0.75, rh, { lh: SINGLE })] : [])];
  const para = (txt, o = {}) => [txt, { pi: 0.5 * IN_W, ...o }];
  const H1 = (txt) => [txt, { al: 'center', b: 1 }], H2 = (txt) => [txt, { b: 1 }], H3 = (txt) => [txt, { b: 1, i: 1 }];
  const H4 = (head, txt) => ['*' + head + '* ' + txt, { pi: 0.5 * IN_W, md: 1 }], H5 = (head, txt) => ['*_' + head + '_* ' + txt, { pi: 0.5 * IN_W, md: 1 }];
  const APA_TITLE = 'Slow Practice and Accuracy in Intermediate Cello Students';
  const apaRefs = [
    'Author, A. A., & Author, B. B. (2024). Title of the article in sentence case: With the subtitle after a colon. _Title of the Journal in Title Case, 12_(3), 45–67. https://doi.org/10.0000/0000000',
    'Author, C. C. (2021). _Title of the book in italic and in sentence case_ (2nd ed.). Publisher Name.',
    'Author, D. D., & Author, E. E. (2019). Title of the chapter. In F. F. Editor (Ed.), _Title of the edited book_ (pp. 101–123). Publisher Name.',
    'Organisation Name. (2023, May 4). _Title of the web page_. Site Name. https://www.example.org/page',
    'Author, G. G. (2020). _Title of the thesis_ [Master’s thesis, University Name]. Repository Name. https://www.example.org/thesis',
  ];
  const refsPage = (t, n, rh = '') => [...apaHead(t, n, rh), ...col(t, L, TOP, Wd, [H1('References'), ...apaRefs.map((r) => [r, { hang: 0.5 * IN_W, md: 1 }])]).items];
  const apaStudent = () => {
    const t = T();
    const p1 = [...apaHead(t, 1), ...col(t, L, TOP + 3 * 0.0328, Wd, [[APA_TITLE, { al: 'center', b: 1 }], 0.0328,
      ['Your Name\nDepartment of Music, University Name\nMUS 2010: Psychology of Music Performance\nDr. Instructor Name\nMarch 3, 2027', { al: 'center' }]]).items];
    const p2 = [...apaHead(t, 2), ...col(t, L, TOP, Wd, [[APA_TITLE, { al: 'center', b: 1 }],
      para('Begin the introduction here, on the line after the title; it has no heading of its own. Say what the problem is and why it matters: many teachers ask students to practise slowly, yet few studies have measured what slow practice changes in the playing of students who are no longer beginners.'),
      para('Then review the research that came before, citing each source by its author and year (Author & Author, 2024), and show the gap your study fills. End the introduction with your question and what you expected to find.'),
      H1('Method'),
      H2('Participants'),
      para('Describe who took part, how they were found and what they agreed to. Give the numbers: for example, 24 students aged 12 to 17, who had played the cello for three to six years.'),
      H2('Materials and Procedure'),
      para('Describe each step in the order it happened, so that another researcher could repeat the study. Name the pieces played, the tempi, and how the recordings were made and scored.')]).items];
    const p3 = [...apaHead(t, 3), ...col(t, L, TOP, Wd, [H1('Results'),
      para('Report what you found, without explaining it yet. Each statistic is given with its test, for example a paired comparison of accuracy before and after two weeks of practice.'),
      H2('Accuracy of Intonation'),
      H3('Shifts Between Positions'),
      para('A third-level heading is flush left, bold and italic, in title case, with the text starting as a new paragraph under it.'),
      H4('Fourth-Level Heading.', 'A fourth-level heading is set in like a paragraph, bold, in title case, and ends with a full stop; the text runs on after it on the same line.'),
      H5('Fifth-Level Heading.', 'A fifth-level heading is the same in bold italic. Use the levels in order: a paper needs as many as its sections do, and many need only two.')]).items];
    const p4 = [...apaHead(t, 4), ...col(t, L, TOP, Wd, [H1('Discussion'),
      para('Begin with what the results mean for your question, then compare them with the studies you cited in the introduction. Say what the study could not show, and what a next study might do.'),
      para('End with the meaning of your findings for teachers and students. Keep the last paragraph short and clear; it is what the reader will remember.'),
      H2('Limitations'),
      para('Say honestly where the study falls short: the number of students, the length of the practice, or the way accuracy was measured.')]).items];
    return [p1, p2, p3, p4, refsPage(t, 5)];
  };
  const RH = 'SLOW PRACTICE AND ACCURACY';
  const apaPro = () => {
    const t = T();
    const p1 = [...apaHead(t, 1, RH), ...col(t, L, TOP + 3 * 0.0328, Wd, [[APA_TITLE, { al: 'center', b: 1 }], 0.0328,
      ['First Author¹ and Second Author²\n¹ Department of Music, University Name\n² School of Psychology, Other University', { al: 'center' }]]).items,
      ...col(t, L, 0.58, Wd, [['Author Note', { al: 'center', b: 1 }],
        para('First Author https://orcid.org/0000-0000-0000-0000'),
        para('We have no known conflict of interest to disclose. This study was supported by a grant from the name of the fund.'),
        para('Correspondence concerning this article should be addressed to First Author, Department of Music, University Name, Street Address, City, Postcode. Email: name@example.org')]).items];
    const p2 = [...apaHead(t, 2, RH), ...col(t, L, TOP, Wd, [['Abstract', { al: 'center', b: 1 }],
      ['The abstract is one paragraph, not set in, of no more than 250 words. It says in brief what the study asked, who took part, what was done, what was found and what it means. For example: twenty-four intermediate cello students practised two études for two weeks, one at a slow tempo and one at the performance tempo. Accuracy of intonation and rhythm was scored from recordings made before and after. Slow practice improved intonation in shifts more than practice at tempo, while rhythm improved in both. The findings support a common teaching habit and suggest how long slow practice should last before the tempo is raised.'],
      ['_Keywords:_ slow practice, intonation, cello, music education, deliberate practice', { pi: 0.5 * IN_W, md: 1 }]]).items];
    const p3 = [...apaHead(t, 3, RH), ...col(t, L, TOP, Wd, [[APA_TITLE, { al: 'center', b: 1 }],
      para('The introduction starts here, on the page after the abstract, under the full title. Present the problem, the studies before yours (Author, 2021; Author & Author, 2019) and your question.'),
      H1('Method'), H2('Participants'),
      para('Describe the participants and how they were found, and report that the study was approved by an ethics committee.'),
      H2('Measures'),
      para('Describe each measure and how it was scored, with its reliability.'),
      H1('Results'),
      para('Report the results in the order of your questions.')]).items];
    const p4 = [...apaHead(t, 4, RH), ...col(t, L, TOP, Wd, [H1('Discussion'),
      para('Explain what the results mean, how they agree with earlier work or not, and what they do not show.'),
      H2('Conclusion'),
      para('A short last section can draw the study together.')]).items];
    return [p1, p2, p3, p4, refsPage(t, 5, RH)];
  };

  // ======================= MLA 9 =======================
  // 1-inch margins, 12 point, double spaced throughout, no title page: the heading at the top left of
  // the first page, the title centred in plain type, the surname and page number at the top right of
  // every page, half an inch from the top; "Works Cited" centred, its entries with a hanging indent.
  const mlaHead = (t, n) => [paper(), tx(t, L, HEAD_Y, Wd, 'Surname ' + n, { al: 'right', lh: SINGLE })];
  const mla = () => {
    const t = T();
    const p1 = [...mlaHead(t, 1), ...col(t, L, TOP, Wd, [['Your Name\nProfessor Name\nMusic 2150: Music and Literature\n29 November 2026'],
      ['The Voice of the Cello in Romantic Song', { al: 'center' }],
      para('Begin the essay on the line after the title. Introduce the subject, then end the first paragraph with your claim, the thesis that the essay will argue. Every line is double spaced, with no extra space between paragraphs.'),
      para('Quote and paraphrase with a short citation in brackets: the author’s surname and the page, with no comma between them (Surname 45). When the author is named in the sentence, the page alone is enough (112). A work with no page numbers is cited by its author only.'),
      para('Quotations of more than four lines of prose are set as a block, half an inch in from the left margin, without quotation marks, the citation after the final full stop.')]).items];
    const p2 = [...mlaHead(t, 2), ...col(t, L, TOP, Wd, [
      para('Each paragraph after the first develops one part of the argument, with its evidence. The surname and page number stay at the top right of every page.'),
      ['The quotation set as a block, half an inch from the margin, keeps double spacing and has no quotation marks around it. The citation comes after the last full stop. (Surname 78)', { pi: 0, x: L + 0.5 * IN_W, w: Wd - 0.5 * IN_W }],
      para('The conclusion does more than repeat the claim: it shows why the argument matters, and where it might lead.')]).items];
    const p3 = [...mlaHead(t, 3), ...col(t, L, TOP, Wd, [['Works Cited', { al: 'center' }],
      ['Surname, First Name. _Title of the Book_. Publisher, 2021.', { hang: 0.5 * IN_W, md: 1 }],
      ['Surname, First Name, and First Name Surname. “Title of the Article.” _Title of the Journal_, vol. 12, no. 3, 2024, pp. 45–67. https://doi.org/10.0000/0000000.', { hang: 0.5 * IN_W, md: 1 }],
      ['Surname, First Name. “Title of the Chapter.” _Title of the Collection_, edited by First Name Surname, Publisher, 2019, pp. 101–23.', { hang: 0.5 * IN_W, md: 1 }],
      ['“Title of the Web Page.” _Name of the Site_, 4 May 2023, www.example.org/page.', { hang: 0.5 * IN_W, md: 1 }]]).items];
    return [p1, p2, p3];
  };

  // ======================= Chicago (notes and bibliography) =======================
  // A title page, the text double spaced in 12 point, footnotes at the foot of each page in 10 point,
  // single spaced with a blank line between notes, under a short rule; the bibliography single spaced,
  // a blank line between entries, with a hanging indent. Page numbers at the top right (none on the
  // title page).
  const chiNum = (t, n) => [paper(), tx(t, L, HEAD_Y, Wd, String(n), { al: 'right', lh: SINGLE })];
  const notes = (t, list) => {
    let y = 0.914; const its = list.map((n) => tx(t, L, 0, Wd, n, { fs: PT(10), lh: SINGLE, pi: 0.5 * IN_W, md: 1 }));
    const hTot = its.reduce((s, it) => s + it.h, 0) + (its.length - 1) * 0.008; y -= hTot;
    const out = [rule(L, y - 0.012, 2 * IN_W, INK, 0.0008)];
    its.forEach((it) => { out.push({ ...it, y: +y.toFixed(4) }); y += it.h + 0.008; });
    return out;
  };
  const chicago = () => {
    const t = T();
    const p1 = [paper(), ...col(t, L, 0.3, Wd, [['The Voice of the Cello in Romantic Song: Brahms, Schumann and the Art of the Obbligato', { al: 'center', lh: DOUBLE }]]).items,
      ...col(t, L, 0.62, Wd, [['Your Name\nMUS 3300: Nineteenth-Century Music\nProfessor Name\nNovember 29, 2026', { al: 'center' }]]).items];
    const p2 = [...chiNum(t, 2), ...col(t, L, TOP, Wd, [
      para('Begin the paper here. A source is cited with a raised note number at the end of the sentence or clause, after the punctuation.¹ The note itself sits at the foot of the same page.'),
      para('The first note for a source gives it in full; later notes give a short form, with the author’s surname, a short title and the page.² Number the notes in one sequence through the whole paper.³'),
      para('Every line of the text is double spaced; the notes and the bibliography are single spaced, with a blank line between them.')]).items,
      ...notes(t, ['1. First Name Surname, _Title of the Book_ (City: Publisher, 2021), 45.', '2. Surname, _Short Title_, 52.', '3. First Name Surname, “Title of the Article,” _Title of the Journal_ 12, no. 3 (2024): 47, https://doi.org/10.0000/0000000.'])];
    const p3 = [...chiNum(t, 3), ...col(t, L, TOP, Wd, [
      para('Continue the paper. A quotation of five lines or more is set as a block, single spaced and set in from the left margin, with its note number after it.'),
      ['The block quotation is single spaced and set in half an inch from the left margin, with a blank line before and after it, and no quotation marks.⁴', { x: L + 0.5 * IN_W, w: Wd - 0.5 * IN_W, lh: SINGLE }], 0.02,
      para('The conclusion draws the argument together.')]).items, ...notes(t, ['4. Surname, _Short Title_, 61.'])];
    const p4 = [...chiNum(t, 4), ...col(t, L, TOP, Wd, [['Bibliography', { al: 'center' }], 0.012,
      ['Surname, First Name. _Title of the Book_. City: Publisher, 2021.', { hang: 0.5 * IN_W, md: 1, lh: SINGLE }], 0.017,
      ['Surname, First Name. “Title of the Article.” _Title of the Journal_ 12, no. 3 (2024): 45–67. https://doi.org/10.0000/0000000.', { hang: 0.5 * IN_W, md: 1, lh: SINGLE }], 0.017,
      ['Surname, First Name, and First Name Surname. “Title of the Chapter.” In _Title of the Collection_, edited by First Name Surname, 101–23. City: Publisher, 2019.', { hang: 0.5 * IN_W, md: 1, lh: SINGLE }]]).items];
    return [p1, p2, p3, p4];
  };

  // ======================= Harvard =======================
  // As most universities set it: 2.5 cm margins, 12 point, 1.5 line spacing, the page number at the
  // foot; citations in the text by author and year (Surname, 2021, p. 45); a reference list in the
  // order of the authors' names, the year after the name, the title in italic.
  const HL = 2.5 * CM_W, HW = 1 - 2 * HL, HT = 2.5 * CM_H;
  const foot = (t, n) => tx(t, HL, 1 - HT + 0.012, HW, String(n), { al: 'center', lh: SINGLE });
  const harvard = () => {
    const t = T();
    const p1 = [paper(), ...col(t, HL, 0.2, HW, [['University Name\nSchool of Music', { al: 'center', lh: HALF }], 0.08,
      ['How Musicians Practise: Habits, Evidence and Advice', { al: 'center', b: 1, fs: PT(16), lh: HALF }], 0.06,
      ['Module: MUS5012 Research Methods in Music\nStudent number: 00000000\nWord count: 2,500\nSubmitted: 29 November 2026', { al: 'center', lh: HALF }]]).items];
    const p2 = [paper(), ...col(t, HL, HT, HW, [['1. Introduction', { b: 1, lh: HALF }],
      ['Begin the essay here. In the Harvard style a source is cited in the text by the author’s surname and the year, with the page when you quote: deliberate practice has been studied for many years (Surname, 2019), and one study found that ‘quotations carry the page number’ (Surname and Surname, 2024, p. 47).', { lh: HALF, pi: 1.27 * CM_W }],
      ['Paragraphs may be set in or separated by a line, as your department asks; keep to one or the other.', { lh: HALF, pi: 1.27 * CM_W }],
      ['2. Discussion', { b: 1, lh: HALF }],
      ['Develop the argument in sections with numbered headings. Three or more authors are cited with ‘et al.’ (Surname et al., 2022). Two works by one author in the same year take letters: (Surname, 2021a; 2021b).', { lh: HALF, pi: 1.27 * CM_W }],
      ['3. Conclusion', { b: 1, lh: HALF }],
      ['Draw the argument together and say what follows from it.', { lh: HALF, pi: 1.27 * CM_W }]]).items, foot(t, 2)];
    const p3 = [paper(), ...col(t, HL, HT, HW, [['Reference list', { b: 1, lh: HALF }],
      ['Surname, A. (2019) _Title of the book_. 2nd edn. City: Publisher.', { lh: HALF, hang: 1.27 * CM_W, md: 1 }],
      ['Surname, A. and Surname, B. (2024) ‘Title of the article’, _Title of the Journal_, 12(3), pp. 45–67. Available at: https://doi.org/10.0000/0000000 (Accessed: 29 November 2026).', { lh: HALF, hang: 1.27 * CM_W, md: 1 }],
      ['Surname, C. et al. (2022) ‘Title of the chapter’, in Surname, D. (ed.) _Title of the book_. City: Publisher, pp. 101–123.', { lh: HALF, hang: 1.27 * CM_W, md: 1 }],
      ['Organisation Name (2023) _Title of the web page_. Available at: https://www.example.org/page (Accessed: 29 November 2026).', { lh: HALF, hang: 1.27 * CM_W, md: 1 }]]).items, foot(t, 3)];
    return [p1, p2, p3];
  };

  // ======================= covers =======================
  const coverText = { uni: 'University Name', fac: 'Faculty of Music · Department of Performance', title: 'The Voice of the Cello', subtitle: 'Obbligato writing in the songs of Brahms and Schumann', degree: 'Master’s thesis submitted for the degree of\nMaster of Arts in Music Performance', who: 'Your Name', sup: 'Supervisor: Prof. Dr. Name Surname', when: 'City, June 2027' };
  const C = coverText;
  const covers = {
    classic: (t) => [{ t: 'bg', c: '#fbf8f1', pat: '', a: 1 },
      { t: 'img', id: null, x: 0.5, y: 0.13, w: 0.11, h: 0.11 / 1.414, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'circle', f: '#d9d2c3' },
      tx(t, 0.1, 0.19, 0.8, C.uni, { ff: 'cormorant', fs: 0.03, al: 'center', lh: 1.2, c: '#2a2a2a' }),
      tx(t, 0.1, 0.232, 0.8, C.fac, { ff: 'cormorant', fs: 0.016, al: 'center', lh: 1.3, caps: 1, ls: 0.12, c: '#555' }),
      rule(0.2, 0.3, 0.6, '#2a2a2a', 0.0012), rule(0.2, 0.305, 0.6, '#2a2a2a', 0.0005),
      tx(t, 0.08, 0.34, 0.84, C.title, { ff: 'cormorant', fs: 0.062, al: 'center', lh: 1.05, b: 1, c: '#1b1b1b' }),
      tx(t, 0.12, 0.43, 0.76, C.subtitle, { ff: 'cormorant', fs: 0.026, al: 'center', i: 1, lh: 1.3, c: '#333' }),
      rule(0.2, 0.52, 0.6, '#2a2a2a', 0.0005), rule(0.2, 0.525, 0.6, '#2a2a2a', 0.0012),
      tx(t, 0.12, 0.57, 0.76, C.degree, { ff: 'cormorant', fs: 0.019, al: 'center', lh: 1.45, c: '#333' }),
      tx(t, 0.12, 0.7, 0.76, 'by', { ff: 'cormorant', fs: 0.018, al: 'center', i: 1, c: '#555' }),
      tx(t, 0.12, 0.725, 0.76, C.who, { ff: 'cormorant', fs: 0.03, al: 'center', c: '#1b1b1b' }),
      tx(t, 0.12, 0.8, 0.76, C.sup, { ff: 'cormorant', fs: 0.017, al: 'center', c: '#444' }),
      tx(t, 0.12, 0.89, 0.76, C.when, { ff: 'cormorant', fs: 0.017, al: 'center', caps: 1, ls: 0.12, c: '#444' })],
    band: (t) => [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 1, 0.5, '#1f2c3b'),
      tx(t, 0.1, 0.07, 0.8, C.uni + ' · ' + C.fac, { ff: 'inter', fs: 0.0125, caps: 1, ls: 0.18, b: 1, lh: 1.5, c: '#bfd4df' }),
      tx(t, 0.1, 0.22, 0.8, C.title, { ff: 'playfair', fs: 0.07, lh: 1.02, c: '#ffffff' }),
      tx(t, 0.1, 0.36, 0.72, C.subtitle, { ff: 'playfair', fs: 0.022, i: 1, lh: 1.35, c: '#dfe7ec' }),
      box(0.1, 0.47, 0.12, 0.006, '#c7a24a'),
      tx(t, 0.1, 0.56, 0.6, C.degree, { ff: 'inter', fs: 0.0155, lh: 1.55, c: '#1f2c3b' }),
      tx(t, 0.1, 0.68, 0.6, C.who, { ff: 'playfair', fs: 0.032, c: '#1f2c3b' }),
      tx(t, 0.1, 0.73, 0.6, C.sup, { ff: 'inter', fs: 0.0145, c: '#5b6570' }),
      rule(0.1, 0.88, 0.8, '#cdd3d6', 0.001), tx(t, 0.1, 0.895, 0.8, C.when, { ff: 'inter', fs: 0.0125, caps: 1, ls: 0.16, b: 1, c: '#5b6570' })],
    minimal: (t) => [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0.1, 0.1, 0.004, 0.8, '#141414'),
      tx(t, 0.14, 0.1, 0.72, C.uni, { ff: 'inter', fs: 0.0135, b: 1, lh: 1.4, c: '#141414' }), tx(t, 0.14, 0.125, 0.72, C.fac, { ff: 'inter', fs: 0.0125, lh: 1.4, c: '#6b6b6b' }),
      tx(t, 0.14, 0.38, 0.76, C.title, { ff: 'inter', fs: 0.066, b: 1, lh: 1.02, ls: -0.01, c: '#141414' }),
      tx(t, 0.14, 0.53, 0.66, C.subtitle, { ff: 'inter', fs: 0.021, lh: 1.4, c: '#3c3c3c' }),
      tx(t, 0.14, 0.76, 0.72, C.degree, { ff: 'inter', fs: 0.0135, lh: 1.5, c: '#6b6b6b' }),
      tx(t, 0.14, 0.83, 0.72, C.who + '\n' + C.sup + '\n' + C.when, { ff: 'inter', fs: 0.0135, lh: 1.5, c: '#141414' })],
    photo: (t) => [{ t: 'bg', c: '#f4f1ea', pat: '', a: 1 },
      { t: 'img', id: null, x: 0.5, y: 0.25, w: 1, h: 0.5, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: '#b9b2a6', look: { bw: 1, c: 0.12 } },
      tx(t, 0.1, 0.55, 0.8, C.uni + ' · ' + C.fac, { ff: 'inter', fs: 0.0115, caps: 1, ls: 0.16, b: 1, lh: 1.5, c: '#7a6660' }),
      tx(t, 0.1, 0.59, 0.8, C.title, { ff: 'cormorant', fs: 0.064, b: 1, lh: 1.02, c: '#2a1a1a' }),
      tx(t, 0.1, 0.68, 0.74, C.subtitle, { ff: 'cormorant', fs: 0.025, i: 1, lh: 1.3, c: '#5b1a20' }),
      tx(t, 0.1, 0.8, 0.5, C.degree, { ff: 'inter', fs: 0.0125, lh: 1.55, c: '#4a3a36' }),
      tx(t, 0.6, 0.8, 0.3, C.who + '\n' + C.sup.replace('Supervisor: ', '') + '\n' + C.when, { ff: 'inter', fs: 0.0125, lh: 1.55, al: 'right', c: '#2a1a1a' })],
    dark: (t) => [{ t: 'bg', c: '#1d2b24', pat: 'grain', a: 1 }, box(0.06, 0.04, 0.88, 0.92, 'rgba(0,0,0,0)', { lc: '#c7a24a', lw: 0.0012 }), box(0.075, 0.05, 0.85, 0.9, 'rgba(0,0,0,0)', { lc: '#c7a24a', lw: 0.0006 }),
      tx(t, 0.12, 0.12, 0.76, C.uni, { ff: 'cormorant', fs: 0.026, al: 'center', caps: 1, ls: 0.14, c: '#e2c77e' }),
      tx(t, 0.12, 0.16, 0.76, C.fac, { ff: 'cormorant', fs: 0.015, al: 'center', i: 1, c: '#cdbf98' }),
      tx(t, 0.1, 0.33, 0.8, C.title, { ff: 'cormorant', fs: 0.064, al: 'center', b: 1, lh: 1.05, c: '#f2e8d0', fx: 'gold' }),
      tx(t, 0.14, 0.42, 0.72, C.subtitle, { ff: 'cormorant', fs: 0.024, al: 'center', i: 1, lh: 1.3, c: '#e9dfc4' }),
      rule(0.42, 0.52, 0.16, '#c7a24a', 0.0012),
      tx(t, 0.14, 0.57, 0.72, C.degree, { ff: 'cormorant', fs: 0.019, al: 'center', lh: 1.45, c: '#e9dfc4' }),
      tx(t, 0.14, 0.7, 0.72, C.who, { ff: 'cormorant', fs: 0.03, al: 'center', c: '#f2e8d0' }),
      tx(t, 0.14, 0.76, 0.72, C.sup, { ff: 'cormorant', fs: 0.017, al: 'center', c: '#cdbf98' }),
      tx(t, 0.14, 0.87, 0.72, C.when, { ff: 'cormorant', fs: 0.016, al: 'center', caps: 1, ls: 0.14, c: '#e2c77e' })],
  };

  // ======================= the thesis =======================
  // A4, 3 cm at the binding (left), 2.5 cm on the other sides, 12 point, 1.5 line spacing; the pages
  // before the first chapter numbered i, ii, iii … at the foot, the chapters from 1; chapters and
  // sections numbered (1, 1.1, 1.1.1); figures and tables numbered by chapter, with captions.
  const TL = 3 * CM_W, TW = 1 - TL - 2.5 * CM_W, TT = 2.5 * CM_H;
  const tfoot = (t, n) => tx(t, TL, 1 - TT + 0.012, TW, String(n), { al: 'center', lh: SINGLE, fs: PT(11) });
  const body = (txt, o = {}) => [txt, { lh: HALF, al: 'justify', pi: 0.6 * CM_W, ...o }];
  const thesis = () => {
    const t = T();
    const cover = covers.classic(t);
    const title = [paper(), ...col(t, TL, 0.16, TW, [[C.title, { al: 'center', b: 1, fs: PT(20), lh: 1.3 }], 0.012, [C.subtitle, { al: 'center', i: 1, fs: PT(14), lh: 1.4 }], 0.09,
      [C.degree.replace('\n', ' '), { al: 'center', lh: HALF }], 0.04, ['submitted by', { al: 'center', i: 1, lh: HALF }], [C.who, { al: 'center', b: 1, lh: HALF }], ['Student number 00-000-000', { al: 'center', lh: HALF }], 0.06,
      ['First examiner: Prof. Dr. Name Surname\nSecond examiner: Dr. Name Surname', { al: 'center', lh: HALF }], 0.1, [C.uni + '\n' + C.fac.split(' · ')[0] + '\n' + C.when, { al: 'center', lh: HALF }]]).items];
    const decl = [paper(), ...col(t, TL, TT, TW, [['Declaration of Authorship', { b: 1, fs: PT(16), lh: HALF }], 0.02,
      body('I hereby declare that I have written this thesis on my own, that I have used no sources or aids other than those named, and that every passage taken from other works, in their words or in substance, is marked as such. This thesis has not been submitted, in this or a similar form, for any other degree or examination.', { pi: 0 }),
      body('I agree that the thesis may be checked for plagiarism by electronic means.', { pi: 0 }), 0.08,
      ['City, date', { lh: HALF }], 0.06, ['………………………………………………\nSignature', { lh: HALF }]]).items, tfoot(t, 'i')];
    const abs = [paper(), ...col(t, TL, TT, TW, [['Abstract', { b: 1, fs: PT(16), lh: HALF }], 0.015,
      body('In one paragraph of 200 to 300 words, say what the thesis asks, why it matters, how you went about it and what you found. The abstract is read before anything else, often alone, so it must make sense without the thesis beside it. For example: this thesis studies the cello obbligato in the songs of Brahms and Schumann, where the instrument does not accompany the voice so much as sing beside it. Twelve songs are analysed for the way the two lines share the melody, and three are compared in historical recordings. The study finds that the cello is given the voice’s own phrases in answer, and that performers of the early twentieth century shaped them with a freedom of time that later recordings lost.', { pi: 0 }), 0.02,
      ['*Keywords:* cello, Lied, obbligato, Brahms, Schumann, performance practice', { lh: HALF, md: 1 }], 0.05,
      ['Zusammenfassung', { b: 1, fs: PT(16), lh: HALF }], 0.015,
      body('Many universities ask for the abstract in a second language as well; write it here.', { pi: 0 })]).items, tfoot(t, 'ii')];
    const ack = [paper(), ...col(t, TL, TT, TW, [['Acknowledgements', { b: 1, fs: PT(16), lh: HALF }], 0.015,
      body('Thank the people who helped: your supervisor, your teachers, the libraries and archives you used, your fellow students, your family. Keep it warm and short.', { pi: 0 })]).items, tfoot(t, 'iii')];
    const toc = [['1', 'Introduction', '1'], ['1.1', 'The question', '1'], ['1.2', 'Sources and method', '3'], ['2', 'The obbligato before Brahms', '6'], ['2.1', 'Schumann’s songs with cello', '7'], ['2.2', 'The voice and its partner', '11'], ['3', 'Brahms, Op. 91', '15'], ['3.1', 'Two songs for alto, viola and piano', '15'], ['3.2', 'Shared phrases', '19'], ['4', 'Early recordings', '24'], ['5', 'Conclusion', '31'], ['', 'Bibliography', '34'], ['A', 'Appendix A: List of songs studied', '37']];
    const contents = [paper(), tx(t, TL, TT, TW, 'Contents', { b: 1, fs: PT(16), lh: HALF })];
    { let y = TT + 0.05;
      for (const [n, h, p] of toc) {
        const top = !n.includes('.'), x = TL + (top ? 0 : 0.045);
        if (top) y += 0.008;
        contents.push(tx(t, x, y, 0.07, n, { b: top ? 1 : 0, lh: HALF }), tx(t, x + 0.07, y, TW - 0.15 - (x - TL), h, { b: top ? 1 : 0, lh: HALF }), tx(t, TL + TW - 0.08, y, 0.08, p, { al: 'right', b: top ? 1 : 0, lh: HALF }));
        y += 0.0315;
      } }
    contents.push(tfoot(t, 'iv'));
    const ch1 = [paper(), ...col(t, TL, 0.14, TW, [['Chapter 1', { fs: PT(14), lh: HALF, c: '#555' }], ['Introduction', { b: 1, fs: PT(24), lh: 1.4 }], 0.03,
      body('Each chapter starts on a new page, a little way down. Begin with a paragraph that leads the reader into the chapter and says what it will do. The text is justified or set flush left, as the faculty asks, in 12-point type with 1.5 line spacing.', { pi: 0 }),
      ['1.1  The question', { b: 1, fs: PT(13), lh: HALF }],
      body('State the question the thesis answers, and why it has not been answered before. Cite your sources as your department requires: by author and year (Surname 2021, 45), or in footnotes.'),
      ['1.2  Sources and method', { b: 1, fs: PT(13), lh: HALF }],
      body('Describe the music, the editions, the recordings and the documents you used, and how you studied them. A reader should be able to follow your steps and check them.')]).items, tfoot(t, 1)];
    // a figure (a photo place) and a table, each numbered and with its caption
    const tab = [];
    { const x = TL, y0 = 0.62, cw = [0.33, 0.2, 0.2], rows = [['Song', 'Year', 'Key'], ['Gestillte Sehnsucht, Op. 91 No. 1', '1884', 'D major'], ['Geistliches Wiegenlied, Op. 91 No. 2', '1864', 'F major'], ['A song of your choice', '0000', '—']];
      tab.push(tx(t, x, y0 - 0.042, TW, 'Table 1.1  Songs studied in chapter 3', { lh: SINGLE, fs: PT(11), b: 1 }), rule(x, y0, 0.73, INK, 0.0012));
      rows.forEach((r, i) => { let cx = x; r.forEach((c, j) => { tab.push(tx(t, cx, y0 + 0.008 + i * 0.03, cw[j] - 0.01, c, { lh: SINGLE, fs: PT(11), b: i ? 0 : 1 })); cx += cw[j]; }); if (!i) tab.push(rule(x, y0 + 0.034, 0.73, INK, 0.0006)); });
      tab.push(rule(x, y0 + 0.008 + rows.length * 0.03 + 0.004, 0.73, INK, 0.0012), tx(t, x, y0 + 0.02 + rows.length * 0.03, TW, 'Source: your own list, or the work it comes from.', { lh: SINGLE, fs: PT(10), i: 1 })); }
    const ch1b = [paper(), ...col(t, TL, TT, TW, [body('Continue the chapter. A figure is placed near the text that refers to it (see Figure 1.1), numbered by chapter, with its caption under it; a table has its title above it (Table 1.1).')]).items,
      { t: 'img', id: null, x: TL + TW / 2, y: 0.36, w: TW, h: 0.22, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: '', f: '#d9d4ca', look: { bw: 1 } },
      tx(t, TL, 0.48, TW, 'Figure 1.1  A caption says what the figure shows. Source: where it comes from.', { lh: SINGLE, fs: PT(11), i: 1 }), ...tab, tfoot(t, 2)];
    const bib = [paper(), ...col(t, TL, TT, TW, [['Bibliography', { b: 1, fs: PT(16), lh: HALF }], 0.015,
      ['Surname, First Name (2021): _Title of the Book_. City: Publisher.', { lh: HALF, hang: 1.25 * CM_W, md: 1 }],
      ['Surname, First Name and First Name Surname (2024): “Title of the Article”. In: _Title of the Journal_ 12/3, 45–67. https://doi.org/10.0000/0000000.', { lh: HALF, hang: 1.25 * CM_W, md: 1 }],
      ['Surname, First Name (2019): “Title of the Chapter”. In: First Name Surname (ed.): _Title of the Collection_. City: Publisher, 101–123.', { lh: HALF, hang: 1.25 * CM_W, md: 1 }], 0.02,
      ['Scores', { b: 1, fs: PT(13), lh: HALF }],
      ['Composer, First Name: _Title of the Work_, Op. 00. Edited by First Name Surname. City: Publisher, year.', { lh: HALF, hang: 1.25 * CM_W, md: 1 }], 0.02,
      ['Recordings', { b: 1, fs: PT(13), lh: HALF }],
      ['Performer, First Name (performer): _Title of the Recording_. Label, catalogue number, year.', { lh: HALF, hang: 1.25 * CM_W, md: 1 }]]).items, tfoot(t, 34)];
    const app = [paper(), ...col(t, TL, 0.14, TW, [['Appendix A', { fs: PT(14), lh: HALF, c: '#555' }], ['List of songs studied', { b: 1, fs: PT(24), lh: 1.4 }], 0.03,
      body('An appendix holds what supports the thesis but would interrupt it: complete lists, transcriptions, questionnaires, long tables. Number appendices A, B, C, and refer to each in the text.', { pi: 0 })]).items, tfoot(t, 37)];
    return [cover, title, decl, abs, ack, contents, ch1, ch1b, bib, app];
  };

  return [
    mk('pp-apa-student', 'APA 7 · student paper, five pages', apaStudent),
    mk('pp-apa-pro', 'APA 7 · professional paper, five pages', apaPro),
    mk('pp-mla', 'MLA 9 · paper with Works Cited, three pages', mla),
    mk('pp-chicago', 'Chicago · footnotes and bibliography, four pages', chicago),
    mk('pp-harvard', 'Harvard · essay with reference list, three pages', harvard),
    mk('pp-thesis', 'Thesis · European university, ten pages', thesis),
    one('pp-cover-classic', 'Thesis cover · classic', () => covers.classic(T())),
    one('pp-cover-band', 'Thesis cover · colour band', () => covers.band(T())),
    one('pp-cover-minimal', 'Thesis cover · minimal', () => covers.minimal(T())),
    one('pp-cover-photo', 'Thesis cover · photo', () => covers.photo(T())),
    one('pp-cover-dark', 'Thesis cover · dark and gold', () => covers.dark(T())),
  ];
}
