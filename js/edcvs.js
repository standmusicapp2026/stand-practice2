// CVs for musicians, one page each, in five looks: a classic academic CV with a column of dates, a
// tabular CV with a photo as Swiss and German schools and orchestras ask for it (Lebenslauf), an
// elegant one with a monogram, a modern one with a coloured side column, and a minimal one on a grid.
// What a musician's CV holds, in the order panels read it: name and instrument, contact, a short
// profile, education (newest first), performing, teaching, prizes, masterclasses, languages.
// Every word is a text box to type over; the photo places take a photo.
export function cvSets(H) {
  const { tbP, box, rule, vrule } = H;
  const T = () => tbP(false);
  const photo = (x, y, w, h, mask = '', f = '#cfc8bd') => ({ t: 'img', id: null, x, y, w, h, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask, f });
  const mk = (k, label, make) => ({ k, cat: 'career', grp: 'CV and résumé', label, make });
  const ED = [['2025–2027', 'Master of Arts in Music Performance', 'University of Music · Class of Prof. Name Surname'], ['2021–2025', 'Bachelor of Arts in Music', 'Conservatory · Class of Name Surname'], ['2014–2021', 'Pre-college programme', 'Music school · Teacher Name']];
  const PERF = [['2026', 'Soloist, Elgar Cello Concerto', 'Youth Symphony Orchestra · Concert Hall'], ['since 2024', 'String quartet, cellist', 'Concerts in Switzerland and Portugal'], ['2024–2025', 'Academy member, symphony orchestra', 'Principal cello in four programmes']];
  const TEACH = [['since 2023', 'Cello teacher', 'Music school · pupils aged 6 to 18, chamber groups'], ['summers', 'Orchestra camp', 'Tutor and conductor of the children’s orchestra']];
  const PRIZE = [['2025', 'First prize', 'National chamber music competition'], ['2023', 'Scholarship', 'Foundation for young musicians']];

  // ======================= 1. classic academic =======================
  const academic = () => {
    const t = T(), INK = '#1b1b1b', SOFT = '#666', ACC = '#7a1f2b', out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
    out.push(t('body', 0.1, 0.07, 'Your Name', { w: 0.8, ff: 'cormorant', fs: 0.06, b: 1, lh: 1, c: INK }),
      t('body', 0.1, 0.135, 'Cellist · Teacher', { w: 0.5, ff: 'cormorant', fs: 0.022, i: 1, c: ACC }),
      t('body', 0.5, 0.085, 'Street 12, 8000 City\n+41 00 000 00 00\nname@email.com\nyourname.com', { w: 0.4, ff: 'times', fs: 0.0135, lh: 1.45, al: 'right', c: SOFT }),
      rule(0.1, 0.18, 0.8, INK, 0.0014), rule(0.1, 0.184, 0.8, INK, 0.0005));
    let y = 0.205;
    const sec = (name) => { out.push(t('body', 0.1, y, name, { w: 0.8, ff: 'cormorant', fs: 0.0145, b: 1, caps: 1, ls: 0.16, c: ACC })); y += 0.03; };
    const rows = (list) => { for (const [d, a, b] of list) { out.push(t('body', 0.1, y, d, { w: 0.16, ff: 'times', fs: 0.0138, c: SOFT }), t('body', 0.27, y, a, { w: 0.63, ff: 'times', fs: 0.0148, b: 1, c: INK }), t('body', 0.27, y + 0.0205, b, { w: 0.63, ff: 'times', fs: 0.0135, i: 1, c: SOFT })); y += 0.0445; } y += 0.01; };
    sec('Profile'); { const it = t('body', 0.1, y, 'Cellist and teacher, at home in solo, chamber and orchestral music. Two years with the same string quartet; a teacher of children and teenagers who brings chamber music into every lesson.', { w: 0.8, ff: 'times', fs: 0.0148, lh: 1.45, c: INK }); out.push(it); y += it.h + 0.025; }
    sec('Education'); rows(ED);
    sec('Performing'); rows(PERF);
    sec('Teaching'); rows(TEACH);
    sec('Prizes and scholarships'); rows(PRIZE);
    sec('Languages');
    out.push(t('body', 0.1, y, 'Portuguese (native) · English (fluent) · German (good) · French (basic)', { w: 0.8, ff: 'times', fs: 0.0145, c: INK }));
    return out;
  };

  // ======================= 2. tabular, with a photo (Lebenslauf) =======================
  const tabular = () => {
    const t = T(), INK = '#1d232b', SOFT = '#6b7480', ACC = '#2c5d7c', LINE = '#d5dbe1', out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
    out.push(t('body', 0.08, 0.06, 'Curriculum Vitae', { w: 0.5, ff: 'inter', fs: 0.013, caps: 1, ls: 0.18, b: 1, c: ACC }),
      t('body', 0.08, 0.085, 'Your Name', { w: 0.6, ff: 'inter', fs: 0.045, b: 1, lh: 1.05, ls: -0.01, c: INK }),
      t('body', 0.08, 0.145, 'Cellist and cello teacher', { w: 0.6, ff: 'inter', fs: 0.018, c: SOFT }),
      photo(0.82, 0.12, 0.16, 0.16 * 1.25 / 1.414, '', '#cdd5dc'), rule(0.08, 0.215, 0.84, INK, 0.0015));
    let y = 0.24;
    const sec = (name) => { out.push(t('body', 0.08, y, name, { w: 0.84, ff: 'inter', fs: 0.0155, b: 1, c: ACC }), rule(0.08, y + 0.026, 0.84, LINE, 0.001)); y += 0.038; };
    const row = (a, b, c = '') => { out.push(t('body', 0.08, y, a, { w: 0.2, ff: 'inter', fs: 0.0128, c: SOFT })); const it = t('body', 0.3, y, b, { w: 0.62, ff: 'inter', fs: 0.0132, b: c ? 1 : 0, c: INK }); out.push(it); let h = it.h; if (c) { const it2 = t('body', 0.3, y + it.h + 0.002, c, { w: 0.62, ff: 'inter', fs: 0.0124, c: SOFT }); out.push(it2); h += it2.h + 0.002; } y += h + 0.0085; };
    sec('Personal details');
    for (const [a, b] of [['Date of birth', '1 January 2000'], ['Nationality', 'Portuguese'], ['Address', 'Street 12, 8000 City'], ['Phone', '+41 00 000 00 00'], ['Email', 'name@email.com']]) row(a, b);
    y += 0.008; sec('Education'); ED.forEach(([a, b, c]) => row(a, b, c));
    y += 0.008; sec('Experience'); [...PERF.slice(0, 2), ...TEACH.slice(0, 1)].forEach(([a, b, c]) => row(a, b, c));
    y += 0.008; sec('Prizes'); PRIZE.forEach(([a, b, c]) => row(a, b, c));
    y += 0.008; sec('Languages and skills');
    row('Languages', 'Portuguese (native), English (C2), German (B2), French (A2)'); row('Skills', 'Chamber music coaching, orchestral leadership, sight-reading, Baroque cello');
    out.push(t('body', 0.08, Math.max(y + 0.01, 0.935), 'City, date', { w: 0.4, ff: 'inter', fs: 0.0128, c: SOFT }), rule(0.62, Math.max(y + 0.025, 0.95), 0.3, INK, 0.0009), t('body', 0.62, Math.max(y + 0.03, 0.955), 'Signature', { w: 0.3, ff: 'inter', fs: 0.011, c: SOFT }));
    return out;
  };

  // ======================= 3. elegant, with a monogram =======================
  const monogram = () => {
    const t = T(), INK = '#2a2622', SOFT = '#7c7266', GOLD = '#a8834a', out = [{ t: 'bg', c: '#fbf8f2', pat: '', a: 1 }];
    out.push({ t: 'shape', k: 'circle', x: 0.5, y: 0.085, w: 0.1, h: 0.1 / 1.414, f: 'rgba(0,0,0,0)', lc: GOLD, lw: 0.0012, a: 1, rot: 0 },
      t('body', 0.4, 0.062, 'YN', { w: 0.2, ff: 'cormorant', fs: 0.03, al: 'center', ls: 0.06, c: GOLD }),
      t('body', 0.1, 0.135, 'Your Name', { w: 0.8, ff: 'cormorant', fs: 0.05, al: 'center', lh: 1, c: INK }),
      t('body', 0.1, 0.19, 'Cellist  ·  Chamber musician  ·  Teacher', { w: 0.8, ff: 'cormorant', fs: 0.0135, al: 'center', caps: 1, ls: 0.2, c: SOFT }),
      t('body', 0.1, 0.22, 'name@email.com   ·   +41 00 000 00 00   ·   yourname.com   ·   City', { w: 0.8, ff: 'cormorant', fs: 0.0145, al: 'center', i: 1, c: SOFT }),
      rule(0.42, 0.258, 0.16, GOLD, 0.0012));
    const colm = (x, w, secs, y0) => {
      let y = y0;
      for (const [name, list] of secs) {
        out.push(t('body', x, y, name, { w, ff: 'cormorant', fs: 0.0135, caps: 1, ls: 0.2, b: 1, c: GOLD })); y += 0.03;
        for (const [d, a, b] of list) {
          const A = t('body', x, y, a, { w, ff: 'cormorant', fs: 0.019, b: 1, lh: 1.15, c: INK }); out.push(A);
          const B = t('body', x, y + A.h, (d ? d + '  ·  ' : '') + b, { w, ff: 'cormorant', fs: 0.0155, i: 1, lh: 1.3, c: SOFT }); out.push(B);
          y += A.h + B.h + 0.014;
        }
        y += 0.018;
      }
    };
    out.push(vrule(0.5, 0.29, 0.62, '#e2d8c6'));
    colm(0.1, 0.36, [['Education', ED], ['Prizes', PRIZE], ['Masterclasses', [['2025', 'Prof. Name Surname', 'Summer festival'], ['2024', 'Name Surname', 'International academy']]], ['Languages', [['', 'Portuguese, English, German', 'and some French']]]], 0.295);
    colm(0.55, 0.35, [['Performing', PERF], ['Teaching', TEACH], ['Repertoire', [['', 'Bach, Haydn, Elgar', 'the six suites · two concertos'], ['', 'Beethoven, Brahms, Shostakovich', 'the sonatas']]]], 0.295);
    out.push(t('body', 0.1, 0.94, '“To play the cello is to sing with the whole body.”', { w: 0.8, ff: 'cormorant', fs: 0.016, i: 1, al: 'center', c: SOFT }));
    return out;
  };

  // ======================= 4. modern, a coloured side column =======================
  const side = () => {
    const t = T(), INK = '#16202b', SOFT = '#6a7684', ACC = '#3f6f5c', out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }, box(0, 0, 0.33, 1, '#eef3f0')];
    out.push(photo(0.165, 0.13, 0.18, 0.18 / 1.414, 'circle', '#c9d6cf'),
      t('body', 0.04, 0.215, 'Your\nName', { w: 0.25, ff: 'playfair', fs: 0.04, lh: 1.02, al: 'center', c: INK }),
      t('body', 0.04, 0.315, 'Cellist · Teacher', { w: 0.25, ff: 'inter', fs: 0.0115, caps: 1, ls: 0.16, b: 1, al: 'center', c: ACC }));
    let ys = 0.37;
    const sideSec = (name, txt) => { out.push(t('body', 0.04, ys, name, { w: 0.25, ff: 'inter', fs: 0.0105, caps: 1, ls: 0.16, b: 1, c: ACC }), rule(0.04, ys + 0.022, 0.25, '#c9d6cf', 0.001)); const it = t('body', 0.04, ys + 0.03, txt, { w: 0.25, ff: 'inter', fs: 0.0122, lh: 1.5, c: INK }); out.push(it); ys += 0.03 + it.h + 0.03; };
    sideSec('Contact', 'name@email.com\n+41 00 000 00 00\nyourname.com\nCity, Country');
    sideSec('Languages', 'Portuguese — native\nEnglish — fluent\nGerman — good\nFrench — basic');
    sideSec('Repertoire', 'Bach · six suites\nHaydn · C major concerto\nElgar · concerto\nBrahms · two sonatas\nShostakovich · sonata');
    sideSec('Teachers', 'Prof. Name Surname\nName Surname');
    let y = 0.07;
    const sec = (name) => { out.push(t('body', 0.39, y, name, { w: 0.55, ff: 'playfair', fs: 0.024, c: INK }), box(0.39, y + 0.04, 0.05, 0.003, ACC)); y += 0.06; };
    const item = (d, a, b) => { out.push(t('body', 0.39, y, d, { w: 0.55, ff: 'inter', fs: 0.0112, b: 1, caps: 1, ls: 0.1, c: ACC })); const A = t('body', 0.39, y + 0.02, a, { w: 0.55, ff: 'inter', fs: 0.0148, b: 1, c: INK }); out.push(A); const B = t('body', 0.39, y + 0.02 + A.h, b, { w: 0.55, ff: 'inter', fs: 0.0128, lh: 1.4, c: SOFT }); out.push(B); y += 0.02 + A.h + B.h + 0.018; };
    sec('Profile'); { const it = t('body', 0.39, y, 'A cellist who loves chamber music and teaching. I play in a string quartet, teach children and teenagers, and conduct the children’s orchestra of a summer camp.', { w: 0.55, ff: 'inter', fs: 0.0135, lh: 1.55, c: INK }); out.push(it); y += it.h + 0.03; }
    sec('Education'); ED.slice(0, 2).forEach((r) => item(...r)); y += 0.01;
    sec('Performing'); PERF.forEach((r) => item(...r)); y += 0.01;
    sec('Teaching'); TEACH.slice(0, 1).forEach((r) => item(...r));
    return out;
  };

  // ======================= 5. minimal, on a grid =======================
  const grid = () => {
    const t = T(), INK = '#111111', SOFT = '#7a7a7a', RED = '#d23c2c', out = [{ t: 'bg', c: '#ffffff', pat: '', a: 1 }];
    out.push(t('body', 0.08, 0.07, 'Your\nName', { w: 0.5, ff: 'inter', fs: 0.07, b: 1, lh: 0.95, ls: -0.02, c: INK }),
      box(0.08, 0.215, 0.025, 0.025 / 1.414 * 1.414, RED),
      t('body', 0.55, 0.075, 'Cellist\nTeacher\nChamber musician', { w: 0.37, ff: 'inter', fs: 0.0145, lh: 1.45, c: INK }),
      t('body', 0.55, 0.15, 'name@email.com\n+41 00 000 00 00\nyourname.com', { w: 0.37, ff: 'inter', fs: 0.0135, lh: 1.45, c: SOFT }),
      rule(0.08, 0.26, 0.84, INK, 0.0016));
    let y = 0.285;
    const block = (name, list) => {
      out.push(t('body', 0.08, y, name, { w: 0.2, ff: 'inter', fs: 0.0125, b: 1, c: INK }));
      let yy = y;
      for (const [d, a, b] of list) {
        out.push(t('body', 0.3, yy, d, { w: 0.15, ff: 'inter', fs: 0.0125, c: SOFT }));
        const A = t('body', 0.46, yy, a, { w: 0.46, ff: 'inter', fs: 0.0132, b: 1, c: INK }); out.push(A);
        const B = t('body', 0.46, yy + A.h, b, { w: 0.46, ff: 'inter', fs: 0.0122, c: SOFT }); out.push(B);
        yy += A.h + B.h + 0.016;
      }
      y = yy + 0.012; out.push(rule(0.08, y - 0.012, 0.84, '#e4e4e4', 0.001)); y += 0.008;
    };
    block('Education', ED); block('Performing', PERF); block('Teaching', TEACH); block('Prizes', PRIZE);
    block('Languages', [['', 'Portuguese, English, German, French', 'native · fluent · good · basic']]);
    return out;
  };

  return [
    mk('cvx-academic', 'CV · classic, with a column of dates', academic),
    mk('cvx-tabular', 'CV · tabular, with photo (Lebenslauf)', tabular),
    mk('cvx-monogram', 'CV · elegant, with a monogram', monogram),
    mk('cvx-side', 'CV · modern, coloured side column', side),
    mk('cvx-grid', 'CV · minimal, on a grid', grid),
  ];
}
