// Worksheets on one subject each (rhythm, clefs, intervals, keys and scales, chords and cadences,
// transposition, terms, melody, four-part harmony, reading a score), with their answers on pages of
// their own at the end. Made from the same parts as the graded papers (edgrades.js), so every chord,
// interval, key, rhythm and melody on them can be tapped and changed.
import { gradeKit, note, iv, ch, ks, R, M, scaleEx, emptyBars, TERMS, transpose, keyMove, octave, stemsDown, N } from './edgrades.js';
import { SATB } from './edgradepapers.js';
import { above } from './exam.js';

const ACC_S = { '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' }, ps = (n) => 'CDEFGAB'[n.L] + ACC_S[n.a] + n.o;
const QN = { P: 'perfect', M: 'major', m: 'minor', A: 'augmented', d: 'diminished' };

export function theoryWorksheets(H) {
  const K = gradeKit(H), { paper, Q, S, LINE, ROW, BLANK, LINES, MC, TEXT, WRITE, SCORE, MEL, withAns, ans, TIMES, BARLINES, CAD } = K;
  const { TH, rule } = H;
  const P = (title, sub, foot) => ({ kicker: 'Music theory · Worksheet', title, sub, foot: 'Worksheet · ' + foot });
  const mk = (k, label, P0, blocks) => { const build = () => paper(P0, blocks()); return { k, cat: 'theory', grp: 'Worksheets', label, make: () => build()[0], more: () => build().slice(1) }; };
  const stemsUp = (s) => stemsDown(s).replace(/_/g, '^');
  const blankLike = (s) => s.replace(/[A-G][#b]*\d(\+[A-G][#b]*\d)*\//g, 'x/').replace(/\{[^}]*\}/g, '');
  const openScore = (v, names = ['Soprano', 'Alto', 'Tenor', 'Bass'], clefs = ['treble', 'treble', 'treble8', 'bass']) => 'SATB'.split('').map((x, i) => ({ name: names[i], clef: clefs[i], s: v[x] }));
  // a list of terms with their meanings, in two columns (for reading, not a question)
  const GLOSS = (title, words) => (t, y) => {
    const out = [t('heading', 0.07, y, title, { w: 0.86, fs: 0.0175, c: TH.acc, ff: 'avenir', b: 1 })], half = Math.ceil(words.length / 2);
    let bot = y + 0.03;
    words.forEach((w, i) => {
      const c = i < half ? 0 : 1, r = c ? i - half : i, x = 0.07 + c * 0.44, yy = y + 0.032 + r * 0.03;
      out.push(t('body', x, yy, w, { w: 0.16, fs: 0.0145, c: TH.ink, ff: 'baskerville', i: 1, b: 1 }), t('body', x + 0.165, yy, TERMS[w], { w: 0.27, fs: 0.0135, c: TH.ink, ff: 'avenir' }));
      bot = Math.max(bot, yy + 0.026);
    });
    out.push(rule(0.07, bot + 0.006, 0.86, TH.rule, 0.001));
    return { items: out, bottom: bot + 0.01 };
  };

  // ---------- rhythm ----------
  const rhythm1 = mk('ws-rhythm', 'Worksheet · time signatures and bar lines', P('Time signatures and bar lines', 'Simple and compound time, with the answers at the end', 'rhythm'), () => [
    Q(1, 'Which time signature?', '', 'Add the time signature at the start of each rhythm.'),
    TIMES([R('2/4', '[8 8] [8 8] | q. 8 | h'), R('3/4', 'q. 8 q | [8 8] [8 8] q | h.'), R('4/4', 'q q [8 8] q | h. q | w'), R('6/8', 'q 8 [8 8 8] | q. q.'), R('9/8', '[8 8 8] q. q 8 | h. q.'), R('12/8', 'q. q. q 8 q. | w.')], '1'),
    Q(2, 'Add the bar lines', '', 'Each rhythm has its time signature. Add the missing bar lines.'),
    BARLINES([R('3/4', 'q [8 8] q | h. | [8 8] q q | h.'), R('6/8', 'q 8 q. | [8 8 8] [8 8 8] | q. q.'), R('2/2', 'h q q | w | q q h')], '2'),
    Q(3, 'Simple or compound?', '', 'Describe each time: simple or compound, and duple, triple or quadruple.'),
    LINES([['(a) 3/4', 'simple triple'], ['(b) 6/8', 'compound duple'], ['(c) 12/8', 'compound quadruple'], ['(d) 2/2', 'simple duple'], ['(e) 9/8', 'compound triple'], ['(f) 4/4', 'simple quadruple']], { qw: 0.2 }),
  ]);
  const rhythm2 = mk('ws-rewrite', 'Worksheet · rewrite a rhythm in another time', P('One rhythm, two times', 'Write each rhythm again so that it sounds the same', 'rewriting rhythms'), () => [
    Q(1, 'From triplets to compound time', '', 'Write this rhythm again in 6/8, so that it sounds the same.'),
    LINE(R('2/4', '3[8 8 8] q | 3[8 8 8] 3[8 8 8] | q q | h'), 0.55, ['1', ans(R('6/8', '[8 8 8] q. | [8 8 8] [8 8 8] | q. q. | h.'))]), WRITE(1),
    Q(2, 'From triplets to compound triple time', '', 'Write this rhythm again in 9/8.'),
    LINE(R('3/4', 'q 3[8 8 8] q | 3[8 8 8] h | h.'), 0.55, ['2', ans(R('9/8', 'q. [8 8 8] q. | [8 8 8] h. | h. q.'))]), WRITE(1),
    Q(3, 'From compound to simple time', '', 'Write this rhythm again in 2/4, using triplets where you need them.'),
    LINE(R('6/8', '[8 8 8] [8 8 8] | [8 8 8] q. | h.'), 0.55, ['3 (each group of three quavers becomes a triplet):', ans(R('2/4', '3[8 8 8] 3[8 8 8] | 3[8 8 8] q | h'))]), WRITE(1),
    Q(4, 'Notes half as long', '', 'Write this rhythm again in 3/8, every note half as long.'),
    LINE(R('3/4', 'q q [8 8] | h q | h.'), 0.55, ['4', ans(R('3/8', '[8 8 16 16] | q 8 | q.'))]), WRITE(1),
  ]);

  // ---------- clefs ----------
  const clefs = mk('ws-clefs', 'Worksheet · the four clefs', P('The four clefs', 'Treble, bass, alto and tenor: the same notes, read four ways', 'clefs'), () => [
    Q(1, 'Treble clef', '', 'Name these notes.'),
    ROW(['E4', 'B4', 'F5', 'C4', 'A5', 'D4'].map((p) => note('treble', p)), { w: 0.08, bw: 0.08, how: 'name', p: '1' }),
    Q(2, 'Bass clef', '', 'Name these notes.'),
    ROW(['G2', 'D3', 'A3', 'E2', 'C4', 'F3'].map((p) => note('bass', p)), { w: 0.08, bw: 0.08, how: 'name', p: '2' }),
    Q(3, 'Alto clef', '', 'Name these notes. Middle C is on the middle line.'),
    ROW(['C4', 'F3', 'A3', 'E4', 'G4', 'B3'].map((p) => note('alto', p)), { w: 0.08, bw: 0.08, how: 'name', p: '3' }),
    Q(4, 'Tenor clef', '', 'Name these notes. Middle C is on the fourth line up.'),
    ROW(['C4', 'D3', 'A3', 'E4', 'F3', 'G4'].map((p) => note('tenor', p)), { w: 0.08, bw: 0.08, how: 'name', p: '4' }),
    Q(5, 'The same notes in another clef', '', 'Write these notes at the same pitch in the alto clef.'),
    LINE(M('treble', null, null, 'C4/w | E4/w | G4/w | D4/w | B3/w | F4/w |.', { ws: 60 }), 0.65, ['5', ans(M('alto', null, null, 'C4/w | E4/w | G4/w | D4/w | B3/w | F4/w |.', { ws: 60 }), 0.65)]),
    BLANK('alto', Array(6).fill(''), { w: 0.65, ws: 60 }),
    S('Now write these at the same pitch in the tenor clef.'),
    LINE(M('bass', null, null, 'D3/w | A3/w | F3/w | C4/w | E4/w | G3/w |.', { ws: 60 }), 0.65, ['', ans(M('tenor', null, null, 'D3/w | A3/w | F3/w | C4/w | E4/w | G3/w |.', { ws: 60 }), 0.65)]),
    BLANK('tenor', Array(6).fill(''), { w: 0.65, ws: 60 }),
  ]);

  // ---------- intervals ----------
  const write = [['C4', 3, 'm'], ['F4', 6, 'M'], ['D4', 5, 'd'], ['E4', 4, 'A'], ['Bb3', 7, 'm'], ['G4', 2, 'M']];
  const intervals = mk('ws-intervals', 'Worksheet · intervals, name and write', P('Intervals', 'Name them, then write them', 'intervals'), () => [
    Q(1, 'Major, minor and perfect', '', 'Name each interval: its type and number.'),
    ROW([iv('treble', 'D4', 3, 'M'), iv('treble', 'E4', 6, 'm'), iv('treble', 'G4', 4, 'P', { mel: 1 }), iv('treble', 'A4', 7, 'm'), iv('treble', 'F4', 5, 'P'), iv('treble', 'C5', 2, 'm', { mel: 1 })], { w: 0.1, bw: 0.11, how: 'iv', p: '1' }),
    Q(2, 'In the bass and alto clefs', '', 'Name each interval.'),
    ROW([iv('bass', 'G2', 6, 'M'), iv('bass', 'B2', 3, 'm', { mel: 1 }), iv('bass', 'E3', 7, 'M'), iv('alto', 'F3', 4, 'A'), iv('alto', 'D4', 5, 'd'), iv('alto', 'C4', 3, 'M')], { w: 0.1, bw: 0.11, how: 'iv', p: '2' }),
    Q(3, 'Wider than an octave', '', 'Name each compound interval (major 10th, or compound major 3rd).'),
    ROW([iv('treble', 'C4', 3, 'M', { c: 1 }), iv('bass', 'A2', 5, 'P', { c: 1, mel: 1 }), iv('treble', 'D4', 6, 'm', { c: 1 }), iv('bass', 'F2', 2, 'M', { c: 1 })], { w: 0.12, bw: 0.15, how: 'iv', p: '3' }),
    Q(4, 'Write the interval', '', 'Write a note above each given note to make the interval named under it.'),
    LINE(M('treble', null, null, write.map(([p, n, q]) => p + '/w{' + { P: 'perf.', M: 'maj.', m: 'min.', A: 'aug.', d: 'dim.' }[q] + '_' + n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th') + '}').join(' | ') + ' |.', { ws: 76 }), 0.8,
      () => ['4 ' + write.map(([p, n, q]) => { const t = above(N(p), n, q); return QN[q] + ' ' + n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th') + ' above ' + p.replace(/\d/, '').replace('b', '♭') + ': ' + 'CDEFGAB'[t.L] + { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[t.a]; }).join(' · '),
        ans(M('treble', null, null, write.map(([p, n, q]) => p + '+' + ps(above(N(p), n, q)) + '/w').join(' | ') + ' |.', { ws: 76 }), 0.8)]),
    Q(5, 'Turn them upside down', '', 'An interval turned upside down (inverted): give the new interval.'),
    LINES([['(a) a major 3rd becomes …', 'a minor 6th'], ['(b) a perfect 4th becomes …', 'a perfect 5th'], ['(c) a minor 7th becomes …', 'a major 2nd'], ['(d) an augmented 4th becomes …', 'a diminished 5th']], { qw: 0.4 }),
  ]);

  // ---------- keys and scales ----------
  const keys = mk('ws-keys', 'Worksheet · key signatures and scales', P('Keys and scales', 'Key signatures, then scales to write', 'keys and scales'), () => [
    Q(1, 'Name the key', '', 'Name the major key and the minor key of each key signature.'),
    ROW([ks('treble', 3), ks('bass', -4), ks('treble', 5), ks('bass', -2), ks('alto', 1)], { w: 0.13, bw: 0.14, how: 'maj', p: '1 major:' }),
    withAns(TEXT('Write the minor keys here: ……………………………………………………………', { fs: 0.0145, c: TH.soft }), '1 minor: ' + ['F♯ minor', 'F minor', 'G♯ minor', 'G minor', 'E minor'].join(' · ')),
    Q(2, 'Write the key signature', '', 'Write the key signature of each key, in the clef given.'),
    BLANK('treble', ['A major', 'E♭ major', 'F♯ minor', 'C minor'], { ws: 70, ans: ['2', ans({ kind: 'key', clef: 'treble', fifths: 3 }, 0.12), ans({ kind: 'key', clef: 'treble', fifths: -3 }, 0.12), ans({ kind: 'key', clef: 'treble', fifths: 3 }, 0.12), ans({ kind: 'key', clef: 'treble', fifths: -3 }, 0.12)] }),
    BLANK('bass', ['D major', 'B♭ minor', 'E major', 'G minor'], { ws: 70, ans: [ans({ kind: 'key', clef: 'bass', fifths: 2 }, 0.12), ans({ kind: 'key', clef: 'bass', fifths: -5 }, 0.14), ans({ kind: 'key', clef: 'bass', fifths: 4 }, 0.13), ans({ kind: 'key', clef: 'bass', fifths: -2 }, 0.12)] }),
    Q(3, 'Write the scales', '', '(a) A major, one octave going up, in the treble clef, with its key signature.'),
    BLANK('treble', Array(8).fill(''), { ans: ['3 (a)', ans(scaleEx({ L: 5, o: 4, dir: 'up', clef: 'treble' }), 0.72)] }),
    S('(b) C minor, harmonic, one octave going down, in the bass clef, with its key signature.'),
    BLANK('bass', Array(8).fill(''), { ans: ['(b)', ans(scaleEx({ L: 0, o: 2, type: 'harmonic', dir: 'down', clef: 'bass' }), 0.72)] }),
    S('(c) E minor, melodic, one octave going up and down, in the alto clef, without key signature: write the accidentals.'),
    BLANK('alto', Array(15).fill(''), { ws: 120, ans: ['(c)', ans({ ...scaleEx({ L: 2, o: 3, type: 'melodic', dir: 'updown', clef: 'alto', sig: false }), ws: 100 }, 0.84)] }),
  ]);

  // ---------- chords and cadences ----------
  const chords = mk('ws-chords', 'Worksheet · chords and cadences', P('Chords and cadences', 'Roman numerals, positions, and the four cadences', 'chords and cadences'), () => [
    Q(1, 'Chords in G major', '', 'Name each chord (I, II, IV, V or VI) and its position (a, b or c).'),
    ROW([ch('treble', 'G4', 'maj', 0, { key: 1 }), ch('treble', 'C5', 'maj', 1, { key: 1 }), ch('bass', 'D3', 'maj', 0, { key: 1 }), ch('bass', 'A2', 'min', 1, { key: 1 }), ch('treble', 'G4', 'maj', 2, { key: 1 }), ch('bass', 'E3', 'min', 0, { key: 1 })], { w: 0.1, bw: 0.1, how: 'rn', p: '1' }),
    Q(2, 'Chords in D minor', '', 'Name each chord and its position. (In a minor key the dominant chord has the raised 7th.)'),
    ROW([ch('treble', 'D4', 'min', 0, { key: -1 }), ch('bass', 'G2', 'min', 1, { key: -1 }), ch('treble', 'A4', 'maj', 0, { key: -1 }), ch('bass', 'E3', 'dim', 1, { key: -1 }), ch('treble', 'Bb4', 'maj', 0, { key: -1 })], { w: 0.11, bw: 0.11, how: 'rnm', p: '2' }),
    Q(3, 'Name the cadence', '', 'In C major: perfect, imperfect, plagal or interrupted?'),
    CAD([[['G4+B4+D5', 'G2'], ['G4+C5+E5', 'C3'], 'perfect'], [['D4+G4+B4', 'G2'], ['C4+E4+C5', 'A2'], 'interrupted'], [['A4+C5+F5', 'F2'], ['G4+C5+E5', 'C3'], 'plagal'], [['G4+C5+E5', 'C3'], ['G4+B4+D5', 'G2'], 'imperfect']], 0, '3'),
    Q(4, 'Remember', ''),
    TEXT('Perfect: V–I, the music comes home. Imperfect: ending on V, as a question. Plagal: IV–I, the “Amen”. Interrupted: V–VI, the surprise. A cadential 6/4 (Ic) often comes just before V.', { i: 1, c: TH.soft }),
  ]);

  // ---------- transposition ----------
  const tA = 'G4/q A4/q B4/q G4/q | C5/h B4/q A4/q | G4/q E4/q F#4/q A4/q | G4/w |.', tB = 'D5/q. C5/8 Bb4/q A4/q | G4/h F4/h | E4/q G4/q C5/q E4/q | F4/w |.';
  const trans = mk('ws-transpose', 'Worksheet · transposition', P('Transposition', 'By octave, by interval, and for transposing instruments', 'transposition'), () => [
    Q(1, 'An octave lower', '', 'Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', 1, '4/4', tA, { ws: 56 }), { w: 0.7, ans: ['1', ans(M('bass', 1, '4/4', octave(tA, -1), { ws: 56 }), 0.7)] }),
    BLANK('bass', ['', '', '', ''], { key: 1, time: '4/4', ws: 56, w: 0.7 }),
    Q(2, 'For clarinet in B♭', '', 'This melody sounds as written. Write it for clarinet in B♭, a major 2nd higher, with the new key signature.'),
    MEL(M('treble', -1, '4/4', tB, { ws: 56 }), { w: 0.7, ans: ['2 A major 2nd higher, in G major:', ans(M('treble', keyMove(-1, 2, 'M', 1), '4/4', transpose(tB, 2, 'M', 1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { key: null, time: '4/4', ws: 56, w: 0.7 }),
    Q(3, 'For horn in F', '', 'Write the same melody for horn in F, a perfect 5th higher, with the new key signature.'),
    withAns(BLANK('treble', ['', '', '', ''], { time: '4/4', ws: 56, w: 0.7 }), ['3 A perfect 5th higher, in C major:', ans(M('treble', keyMove(-1, 5, 'P', 1), '4/4', transpose(tB, 5, 'P', 1), { ws: 56 }), 0.7)]),
    Q(4, 'Up a minor 3rd', '', 'Write the first melody (question 1) a minor 3rd higher, with the new key signature.'),
    withAns(BLANK('treble', ['', '', '', ''], { time: '4/4', ws: 56, w: 0.7 }), ['4 A minor 3rd higher, in B♭ major:', ans(M('treble', keyMove(1, 3, 'm', 1), '4/4', transpose(tA, 3, 'm', 1), { ws: 56 }), 0.7)]),
  ]);

  // ---------- terms ----------
  const T1 = ['Grave', 'Largo', 'Lento', 'Adagio', 'Andante', 'Andantino', 'Moderato', 'Allegretto', 'Allegro', 'Vivace', 'Presto', 'Prestissimo'];
  const T2 = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz', 'fp', 'cresc.', 'dim.', 'morendo', 'calando'];
  const T3 = ['accel.', 'rit.', 'rall.', 'a tempo', 'allargando', 'stringendo', 'rubato', 'meno mosso', 'più mosso', 'l’istesso tempo', 'ad libitum', 'attacca'];
  const T4 = ['cantabile', 'dolce', 'espressivo', 'grazioso', 'giocoso', 'leggiero', 'maestoso', 'agitato', 'tranquillo', 'scherzando', 'pesante', 'sotto voce'];
  const T5 = ['lent', 'vif', 'doux', 'très', 'cédez', 'retenu', 'langsam', 'lebhaft', 'ruhig', 'mässig', 'sehr', 'mit Ausdruck'];
  const T6 = ['arco', 'pizz.', 'con sordino', 'sul ponticello', 'col legno', 'divisi', 'una corda', 'tre corde', 'tutti', 'sempre', 'poco a poco', 'molto'];
  const quiz = ['Adagio', 'Allegretto', 'rit.', 'cantabile', 'sfz', 'meno mosso', 'dolce', 'pizz.', 'sotto voce', 'stringendo', 'doux', 'langsam', 'tranquillo', 'a tempo', 'leggiero', 'attacca'];
  const terms = mk('ws-terms', 'Worksheet · terms and signs, with a test', P('Words in music', 'The words a player meets most: Italian, French and German, then a test', 'terms'), () => [
    GLOSS('Speed', T1), GLOSS('Loud and soft', T2), GLOSS('Changing the speed', T3), GLOSS('Character', T4), GLOSS('In French and German', T5), GLOSS('For the instruments', T6),
    Q(1, 'Test yourself', '', 'Cover the lists, then write what each word means.'),
    withAns((t, y) => {
      const out = []; quiz.forEach((w, i) => { const c = i % 2, r = Math.floor(i / 2), x = 0.125 + c * 0.41, yy = y + r * 0.046; out.push(t('body', x, yy, w, { w: 0.18, i: 1, b: 1, fs: 0.0165, c: TH.ink, ff: 'baskerville' }), rule(x + 0.185, yy + 0.027, 0.2, TH.line, 0.0012)); });
      return { items: out, bottom: y + Math.ceil(quiz.length / 2) * 0.046 };
    }, quiz.map((w) => w + ': ' + TERMS[w]).join(' · ')),
  ]);

  // ---------- melody ----------
  const melody = mk('ws-melody', 'Worksheet · answering phrases', P('Question and answer', 'Write an answering phrase to each opening', 'melody'), () => [
    Q(1, 'In C major', '', 'Write a two-bar answer that ends on the key note.'),
    LINE(M('treble', 0, '4/4', 'E4/q G4/q C5/q B4/q | A4/q F4/q D4/h | ' + emptyBars('4/4', 2) + ' |.', { ws: 70 }), 0.8, ['1 One good answer:', ans(M('treble', 0, '4/4', 'E4/q G4/q C5/q B4/q | A4/q F4/q D4/h | E4/q G4/q C5/q E5/q | D5/q B4/q C5/h |.', { ws: 70 }), 0.8)]),
    Q(2, 'In G major', '', 'Write a four-bar answer: start as the question starts, end on the key note.'),
    LINE(M('treble', 1, '3/4', 'G4/q B4/q D5/q | C5/h A4/q | B4/q G4/q E4/q | D4/h. | / ' + emptyBars('3/4', 4) + ' |.', { ws: 56 }), 0.8, ['2 One good answer:', ans(M('treble', 1, '3/4', 'G4/q B4/q D5/q | C5/h A4/q | B4/q G4/q E4/q | D4/h. | / G4/q B4/q D5/q | E5/h C5/q | B4/q A4/q F#4/q | G4/h. |.', { ws: 56 }), 0.8)]),
    Q(3, 'In D minor', '', 'Write a two-bar answer that ends on the key note. Use the raised 7th, C♯.'),
    LINE(M('treble', -1, '6/8', 'D4/q F4/8 A4/q F4/8 | E4/q. A3/q. | ' + emptyBars('6/8', 2) + ' |.', { ws: 64 }), 0.8, ['3 One good answer:', ans(M('treble', -1, '6/8', 'D4/q F4/8 A4/q F4/8 | E4/q. A3/q. | D4/q F4/8 A4/q Bb4/8 | A4/q C#4/8 D4/q. |.', { ws: 64 }), 0.8)]),
    Q(4, 'Your own', '', 'Write a four-bar question in F major, then a four-bar answer.'),
    BLANK('treble', ['', '', '', ''], { key: -1, time: '4/4', ws: 60 }), BLANK('treble', ['', '', '', ''], { key: -1, ws: 60 }),
  ]);

  // ---------- four-part harmony ----------
  // (the four voices of two of the graded papers' answers, moved to other keys: they keep every
  // quality of their voice leading)
  const mv = (v, num, q, dir) => Object.fromEntries('SATB'.split('').map((x) => [x, transpose(v[x], num, q, dir)]));
  const fig = mv(SATB['g6-figured'], 2, 'M', 1), cho = mv(SATB['g7-chorale'], 2, 'M', -1);
  SATB['ws-figured'] = { key: 3, time: '4/4', ...fig, chords: SATB['g6-figured'].chords };
  SATB['ws-chorale'] = { key: -1, time: '4/4', ...cho, chords: SATB['g7-chorale'].chords };
  const harmony = mk('ws-harmony', 'Worksheet · four-part harmony', P('Four-part harmony', 'A figured bass and a melody to harmonise, for soprano, alto, tenor and bass', 'harmony'), () => [
    Q(1, 'A figured bass in A major', '', 'Add the soprano, alto and tenor parts. Remember: double the root, keep the leading note moving up, and no consecutive fifths or octaves.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: blankLike(fig.S) }, { name: 'T & B', clef: 'bass', s: stemsDown(fig.B) }], { key: 3, time: '4/4', ws: 44, x: 0.2, w: 0.6, ans: ['1 One good answer:', SCORE(openScore(fig), { key: 3, time: '4/4', ws: 44, x: 0.2, w: 0.7 })] }),
    Q(2, 'A melody in F major', '', 'Add alto, tenor and bass parts. End with a perfect cadence (Ic–V7–I).'),
    SCORE([{ name: 'S & A', clef: 'treble', s: stemsUp(cho.S) }, { name: 'T & B', clef: 'bass', s: blankLike(cho.B) }], { key: -1, time: '4/4', ws: 40, x: 0.2, w: 0.6, ans: ['2 One good answer:', SCORE(openScore(cho), { key: -1, time: '4/4', ws: 40, x: 0.2, w: 0.7 })] }),
    Q(3, 'The rules, short', ''),
    TEXT('Spacing: no more than an octave between soprano and alto, or alto and tenor. Doubling: the root first, never the leading note. Movement: the 7th of a chord falls a step, the leading note rises to the key note. Avoid fifths and octaves moving in parallel between any two voices.', { i: 1, c: TH.soft }),
  ]);

  // ---------- reading a score ----------
  const q4 = SATB['g8-chorale'];
  const quartet = mk('ws-quartet', 'Worksheet · reading a string quartet', P('Reading a score', 'A chorale for string quartet, with questions', 'score reading'), () => [
    Q(1, 'The score', '', 'Look at this chorale arranged for string quartet, then answer the questions.'),
    SCORE([{ name: 'Violin I', clef: 'treble', s: q4.S }, { name: 'Violin II', clef: 'treble', s: q4.A }, { name: 'Viola', clef: 'alto', s: q4.T }, { name: 'Cello', clef: 'bass', s: q4.B.replace(/\{[^}]*\}/g, '') }], { key: 1, time: '4/4', ws: 66, x: 0.17, w: 0.76 }),
    LINES([['(a) Which clef does the viola read?', 'the alto clef'], ['(b) In which key does the chorale begin?', 'G major'], ['(c) Which instrument plays the lowest note of bar 1?', 'cello (F♯, beat 2)'],
      ['(d) Name the chord on beat 2 of bar 1.', 'Vb: D major in first inversion'], ['(e) Which cadence ends bar 2?', 'imperfect (Ic–V)'], ['(f) Which note shows the music turning to D major in bar 3?', 'C♯ (violin I)'],
      ['(g) Name the interval between viola and cello on the first beat.', 'compound perfect 5th (perfect 12th), G–D'], ['(h) Which cadence ends the chorale?', 'perfect, in D major']], { qw: 0.55 }),
  ]);

  return [rhythm1, rhythm2, clefs, intervals, keys, chords, trans, terms, melody, harmony, quartet];
}
