// More theory papers, each with its answers: a third paper for Grades 2 and 4 and a second for Grades
// 6, 7 and 8 (laid out as the graded papers are); a paper in sections at Grades 3 and 5, as some boards
// set them (a short composing task among the questions: a rhythm or a melody to finish); a school
// exam paper on a score extract with chord symbols, cadences and questions on the music; an entrance
// test for a conservatory; and a sheet of chord symbols. Every question is written anew. Every note,
// chord (sevenths and chord symbols too), interval, key, rhythm and melody can be tapped and changed.
// The four-part harmony was worked out by a voice-leading search (no consecutive fifths or octaves,
// leading notes up, sevenths down) and checked again by the test of these pages.
import { gradeKit, note, iv, ch, ks, R, M, scaleEx, emptyBars, highest, lowest, countOf, sameRhythm, barsSay, transpose, keyMove, octave, stemsDown } from './edgrades.js';
import { SATB } from './edgradepapers.js';
const stemsUp = (s) => stemsDown(s).replace(/_/g, '^');

export function morePapers(H) {
  const K = gradeKit(H), { paper, Q, S, LINE, ROW, BLANK, TERMSB, LINES, MC, TEXT, WRITE, SCORE, MEL, keep, withAns, ans, TIMES, BARLINES, CAD } = K;
  const P = (grade, name, time, total, o = {}) => ({ kicker: o.kicker || 'Music theory · Grade ' + grade, title: o.title || 'Theory paper ' + name, time, total, foot: o.foot || 'Grade ' + grade + ' · paper ' + name });
  const mk = (k, grp, label, build) => ({ k, cat: 'theory', grp, label, make: () => build()[0], more: () => build().slice(1) });
  const SATBex = (name, key, time, v, chords) => { SATB[name] = { key, time, ...v, chords }; return v; };
  const blankLike = (s) => s.replace(/[A-G][#b]*\d(\+[A-G][#b]*\d)*\//g, 'x/').replace(/\{[^}]*\}/g, '');
  const openScore = (v) => [{ name: 'Soprano', clef: 'treble', s: v.S }, { name: 'Alto', clef: 'treble', s: v.A }, { name: 'Tenor', clef: 'treble8', s: v.T }, { name: 'Bass', clef: 'bass', s: v.B }];
  const SCOREANS = (v, key, time, ws, txt) => [txt, SCORE(openScore(v), { key, time, ws, x: 0.2, w: 0.7 })];

  // ======================= Grade 2, paper C =======================
  const g2cMel = 'G4/q B4/q D5/q | C5/h A4/q | B4/q G4/q E4/q | F#4/h. | / G4/q A4/q B4/q | E5/h C5/q | B4/q A4/q F#4/q | G4/h. |.';
  const G2C = () => paper(P(2, 'C', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('2/2', 'w | h q q | h h'), R('3/4', 'q. 8 q | 3[8 8 8] q q | h.'), R('2/4', '[16 16 16 16] q | [8 8] q | h')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('3/2', 'h h h | w h | h. q h | w.')], '(b)'),
    S('(c) The last bar of each rhythm is one beat short. Add one note to finish it.'),
    LINE(R('4/4', 'q q [8 8] q | h q'), 0.45, '(c) a crotchet (quarter note)'),
    LINE(R('3/4', 'h q | q'), 0.4, '(c) a minim (half note)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['B5', 'G3', 'D6', 'C4'].map((p) => note('treble', p)).concat(['A3', 'F2', 'D4', 'B1'].map((p) => note('bass', p))), { w: 0.075, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', 1, '3/4', 'G4/q A4/q B4/q | D5/h C5/q | B4/q A4/q F#4/q | G4/h. |.', { ws: 50 }), { ans: ['(b)', ans(M('bass', 1, '3/4', octave('G4/q A4/q B4/q | D5/h C5/q | B4/q A4/q F#4/q | G4/h. |.', -1), { ws: 50 }), 0.65)] }),
    BLANK('bass', ['', '', '', ''], { key: 1, time: '3/4', ws: 50 }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('bass', -3), ks('treble', 3), ks('bass', -2)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('treble', 0), ks('bass', 1), ks('treble', -1)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write one octave of the harmonic minor scale of D going down, in the bass clef, with its key signature.'),
    BLANK('bass', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 1, o: 3, type: 'harmonic', dir: 'down', clef: 'bass' }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval. The lower note is the key note.'),
    ROW([iv('treble', 'Bb4', 6, 'M'), iv('bass', 'A2', 3, 'm', { mel: 1 }), iv('treble', 'Eb4', 7, 'M'), iv('bass', 'D3', 4, 'P', { mel: 1 }), iv('treble', 'E4', 8, 'P')], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad (major or minor).'),
    ROW([ch('bass', 'Eb3', 'maj'), ch('treble', 'D4', 'min'), ch('bass', 'A2', 'maj'), ch('treble', 'E4', 'min'), ch('bass', 'Bb2', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of E minor in the treble clef, with its key signature.'),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('treble', 1, null, 'E4+G4+B4/w |.', { ws: 13 }), 0.13)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Largo', 'Vivace', 'cantabile', 'grazioso', 'sempre', 'molto', 'fp', 'decresc.', 'fine', 'Prestissimo']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 1, '3/4', g2cMel, { title: 'Andante grazioso', ws: 52 })),
    LINES([['(a) In which major key is the melody?', 'G major'], ['(b) How many crotchet beats are in each bar?', '3'], ['(c) Name the highest note.', () => highest(g2cMel).name],
      ['(d) Which other bar has the same rhythm as bar 1?', () => barsSay(sameRhythm(g2cMel, 1))], ['(e) How many times is the note B played?', () => String(countOf(g2cMel, 'B'))], ['(f) What does grazioso mean?', 'gracefully']]),
  ]);

  // ======================= Grade 4, paper C =======================
  const g4cMel = 'E4/8 | A4/q. C5/8 B4/q | A4/q E5/q. D5/8 | C5/q B4/8 A4/q G#4/8 | A4/h. |.';
  const g4cTr = 'D5/q F5/q A5/q | G5/h F5/q | E5/q C#5/q A4/q | D5/h. |.';
  const G4C = () => paper(P(4, 'C', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('12/8', 'q. q. q 8 q. | h. h.'), R('9/8', '[8 8 8] q. q 8 | h. q.'), R('3/8', '[16 16 16 16 8] | q.')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('6/8', 'q. [8 8 8] | q 8 q. | [8. 16 8] q. | h.')], '(b)'),
    S('(c) Finish this rhythm: add two more bars in the same time, ending on a long note.'),
    LINE(R('6/8', 'q 8 q 8 | q. q. | x/h. | x/h.'), 0.55, ['(c) For example:', ans(R('6/8', 'q 8 q 8 | q. q. | [8 8 8] q 8 | h.'))]),
    Q(2, 'Pitch and transposition', '10', '(a) Name these notes in the alto clef.'),
    ROW(['C4', 'F4', 'A3', 'D5', 'B3', 'G4'].map((p) => note('alto', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', -1, '3/4', g4cTr, { ws: 52 }), { ans: ['(b)', ans(M('bass', -1, '3/4', octave(g4cTr, -1), { ws: 52 }), 0.65)] }),
    BLANK('bass', ['', '', '', ''], { key: -1, time: '3/4', ws: 52 }),
    Q(3, 'Keys and intervals', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('alto', 4), ks('treble', -5), ks('bass', 5)], { w: 0.15, bw: 0.15, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name each interval: its type and number.'),
    ROW([iv('treble', 'F4', 4, 'A'), iv('alto', 'D4', 6, 'm'), iv('bass', 'C3', 7, 'd', { mel: 1 }), iv('treble', 'G4', 5, 'd'), iv('bass', 'E2', 3, 'M', { mel: 1 })], { w: 0.11, bw: 0.12, how: 'iv', p: '(b)' }),
    Q(4, 'Chords', '10', 'These chords are in A minor. Name each one (I, IV or V) and its position (a root, b first inversion, c second inversion).'),
    ROW([ch('treble', 'A4', 'min', 0, { key: 0 }), ch('bass', 'D3', 'min', 1, { key: 0 }), ch('treble', 'E4', 'maj', 0, { key: 0 }), ch('bass', 'A2', 'min', 2, { key: 0 })], { w: 0.11, how: 'rnm' }),
    Q(5, 'Scales and ornaments', '10', '(a) Write one octave of the melodic minor scale of A, going up then down, without a key signature. Add the sharps it needs.'),
    BLANK('treble', Array(15).fill(''), { ws: 120, ans: ['(a)', ans(scaleEx({ L: 5, o: 4, type: 'melodic', dir: 'updown', clef: 'treble', sig: false }), 0.82)] }),
    LINES([['(b) Name the ornament that plays the note above, the note, the note below and the note again.', 'turn'], ['(c) Name the ornament: a short note crushed in quickly before the main note.', 'acciaccatura']]),
    Q(6, 'Terms and instruments', '10'),
    TERMSB(['animato', 'deciso', 'marcato', 'pesante', 'risoluto', 'con brio', 'maestoso', 'subito']),
    LINES([['(a) Name a string instrument that plays the lowest notes of the orchestra.', 'double bass'], ['(b) Which brass instrument uses a slide?', 'trombone']]),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 0, '6/8', g4cMel, { title: 'Allegretto', ws: 52, pick: 1 })),
    LINES([['(a) In which key is the melody?', 'A minor'], ['(b) Which note shows it is a minor key, and why?', 'G♯: the raised seventh (leading note)'], ['(c) Name the interval between the first two notes.', 'perfect 4th (E–A)'],
      ['(d) Name the highest note.', () => highest(g4cMel).name], ['(e) What does Allegretto mean?', 'fairly quick']]),
  ]);

  // ======================= Grade 6, paper B =======================
  const g6b = SATBex('g6b-figured', 2, '4/4', {
    S: 'A4/q B4/q A4/q A4/q | B4/q B4/q C#5/q D5/q |.', A: 'D4/q D4/q C#4/q D4/q | D4/q E4/q E4/q D4/q |.',
    T: 'F#3/q G3/q E3/q F#3/q | F#3/q G3/q G3/q F#3/q |.', B: 'D3/q G2/q A2/q D3/q | B2/q G2/q{6} A2/q{7} D3/q |.' },
  ['I', 'IV', 'V', 'I', 'VI', 'IIb', 'V7', 'I']);
  const g6bMel = 'D5/q A4/q B4/q F#4/q | G4/q E4/q F#4/q D4/q | G4/q A4/q B4/q C#5/q | D5/w |.';
  const g6bRh = 'B4/q C5/q D5/q E5/q | D5/h C5/q B4/q | A4/q B4/q C5/q A4/q | B4/w | / G4/q A4/q B4/q C#5/q | D5/q E5/q F#5/h | E5/q D5/q C#5/q A4/q | D5/w |.';
  const g6bLh = 'G2+D3/h E3+G3/h{A} | B2+G3/h{B} D3+F#3/h | F#2+C3/h D3/h | G2+D3/w | / E3+G3/h E3+G3/h | D3+F#3/h D3+A3/h | A2+E3/h{C} A2+C#3/h | D3+F#3/w |.';
  const G6B = () => paper(P(6, 'B', '3 hours', 100), [
    Q(1, 'Figured bass', '20', 'Add the soprano, alto and tenor parts above this figured bass in D major, for four voices.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: blankLike(g6b.S) }, { name: 'T & B', clef: 'bass', s: stemsDown(g6b.B) }], { key: 2, time: '4/4', ws: 44, x: 0.2, w: 0.6, ans: SCOREANS(g6b, 2, '4/4', 44, 'One good answer (I IV V I | VI IIb V7 I), in open score:') }),
    Q(2, 'Chords for a melody', '15', 'Choose a chord for each crotchet of this melody (I, II, IV, V or VI) and write it under the note. End with a perfect cadence.'),
    LINE(M('treble', 2, '4/4', g6bMel, { ws: 54 }), 0.75, 'For example: I I VI VI | IV II Ib I | IV V IV V | I'),
    Q(3, 'Composing a melody', '20', 'Continue this opening to make a melody of eight bars for flute. Turn to the dominant at bar 4 and come home at the end. Add phrasing and dynamics.'),
    LINE(M('treble', -2, '3/4', 'Bb4/q D5/q F5/q | Eb5/h D5/q | ' + emptyBars('3/4', 2) + ' | / ' + emptyBars('3/4', 4) + ' |.', { ws: 62 }), 0.8,
      ['A model melody (other good answers are possible):', ans(M('treble', -2, '3/4', 'Bb4/q D5/q F5/q | Eb5/h D5/q | C5/q E5/q G5/q | F5/h. | / G5/q Eb5/q C5/q | D5/q Bb4/q G4/q | F4/q A4/q C5/q | Bb4/h. |.', { ws: 90 }), 0.85)]),
    Q(4, 'A piece to look at', '30', 'Look at this piece for piano, then answer the questions below.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: g6bRh, title: 'Moderato' }, { name: '', clef: 'bass', s: g6bLh }], { key: 1, time: '4/4', ws: 70, x: 0.14, w: 0.79 })),
    LINES([['(a) In which key does the piece begin?', 'G major'], ['(b) Name chords A and B.', 'A VI (E minor) · B Ib (G major, first inversion)'], ['(c) Which cadence ends bar 4?', 'perfect (V–I in G major)'],
      ['(d) To which key does the music move in the second half?', 'D major, the dominant'], ['(e) Name chord C in that key.', 'V (A major)'], ['(f) Name the interval between the two notes of the left hand in bar 3, first beat.', 'diminished 5th (F♯–C)']], { qw: 0.55 }),
    Q(5, 'Chords and terms', '15', '(a) Name these chords: the key, the chord (I, II, IV, V, VI, V7) and the position (a, b, c or d).'),
    ROW([ch('treble', 'A4', 'dom7', 1, { key: 2 }), ch('bass', 'E3', 'min', 1, { key: 2 }), ch('treble', 'D4', 'dom7', 0, { key: -2 }), ch('bass', 'C3', 'min', 2, { key: -2 })], { w: 0.12, how: 'chord', p: '(a)' }),
    withAns(TEXT('(b) What do these mean: ma non troppo · smorzando · ad libitum · l’istesso tempo?'), '(b) ma non troppo: but not too much · smorzando: dying away · ad libitum: freely, as the player wishes · l’istesso tempo: at the same speed'),
    WRITE(2),
  ]);

  // ======================= Grade 7, paper B =======================
  const g7b = SATBex('g7b-figured', 1, '3/4', {
    S: 'G4/q A4/q B4/q | B4/q C5/q C5/q | D#5/q E5/h |.', A: 'E4/q E4/q D#4/q | E4/q E4/q F#4/q | F#4/q G4/h |.',
    T: 'B3/q A3/q F#3/q | G3/q G3/q A3/q | A3/q G3/h |.', B: 'E3/q C3/q{6} B2/q{♯} | E3/q C3/q A2/q{6} | B2/q{7,♯} E3/h |.' },
  ['i', 'ivb', 'V', 'i', 'VI', 'IIb', 'V7', 'i']);
  const g7bMel = 'A3/q C4/q E4/q | A4/h G#4/q | F4/q D4/q B3/q | C4/h. | E4/q F4/q G#4/q | A4/q E4/q C4/q | D4/q B3/q G#3/q | A3/h. |.';
  const G7B = () => paper(P(7, 'B', '3 hours', 100), [
    Q(1, 'Figured bass', '20', 'Add the soprano, alto and tenor parts above this figured bass in E minor. (♯ under a note: its chord has a raised third.)'),
    SCORE([{ name: 'S & A', clef: 'treble', s: blankLike(g7b.S) }, { name: 'T & B', clef: 'bass', s: stemsDown(g7b.B) }], { key: 1, time: '3/4', ws: 40, x: 0.2, w: 0.6, ans: SCOREANS(g7b, 1, '3/4', 40, 'One good answer (i ivb V | i VI IIb | V7 i), in open score:') }),
    Q(2, 'Chords and their names', '15', 'Name these seventh chords: the root, the kind of seventh and the position.'),
    ROW([ch('treble', 'G4', 'dom7', 0), ch('treble', 'D4', 'min7', 1), ch('bass', 'B2', 'hdim7', 0), ch('treble', 'C#4', 'dim7', 0), ch('bass', 'F2', 'maj7', 0)], { w: 0.12, bw: 0.14, how: 'chord' }),
    Q(3, 'Composing a melody', '20', 'Continue this opening to make a melody of eight bars for viola, in A minor. Turn to the relative major at bar 4 and come home at the end. Add phrasing, dynamics and a tempo.'),
    LINE(M('alto', 0, '3/4', 'A3/q C4/q E4/q | A4/h G#4/q | ' + emptyBars('3/4', 2) + ' | / ' + emptyBars('3/4', 4) + ' |.', { ws: 60 }), 0.8, ['A model melody:', ans(M('alto', 0, '3/4', g7bMel, { ws: 90 }), 0.85)]),
    Q(4, 'A piece to look at', '30', 'Look at this chorale for four voices, then answer the questions below.'),
    keep(SCORE(openScore(SATB['g7b-figured']).map((p0, i) => (i ? p0 : { ...p0, title: 'Lento' })), { key: 1, time: '3/4', ws: 40, x: 0.2, w: 0.6 })),
    LINES([['(a) Name the key.', 'E minor'], ['(b) Name the chord at the start of bar 2.', 'i (E minor, root position)'], ['(c) Name the last two chords and the cadence they make.', 'V7–i: a perfect cadence'],
      ['(d) Which voice has the leading note in bar 1, and where does it go?', 'the alto: D♯ rises to E'], ['(e) Which voice has the 7th of chord V7, and how does it move?', 'the tenor: A falls to G']], { qw: 0.55 }),
    Q(5, 'Questions', '15'),
    LINES([['(a) Write the notes of V7c in G minor, from the bass up.', 'A, C, D, F♯ (the 5th, A, in the bass)'], ['(b) What is an appoggiatura?', 'a dissonant note on the beat that leans on the note a step away'], ['(c) Name two ways a composer can turn to a new key.', 'by a pivot chord, or straight away (a sudden change), or through a chromatic chord'],
      ['(d) What is a ground bass?', 'a bass line repeated again and again while the music above it changes'], ['(e) Name a Baroque dance in triple time.', 'minuet (or sarabande, courante)']], { qw: 0.5 }),
  ]);

  // ======================= Grade 8, paper B =======================
  const g8b = SATBex('g8b-chorale', -2, '4/4', {
    S: 'D5/q F5/q G5/q F5/q | D5/q Eb5/q D5/q Eb5/q | D5/w |.', A: 'Bb4/q Bb4/q Bb4/q A4/q | Bb4/q Bb4/q Bb4/q A4/q | Bb4/w |.',
    T: 'F4/q F4/q Eb4/q C4/q | Bb3/q C4/q Bb3/q C4/q | Bb3/w |.', B: 'Bb2/q D3/q{6} Eb3/q F2/q | G2/q Eb3/q{6,5} F2/q{6,4} F2/q{7} | Bb2/w |.' },
  ['I', 'Ib', 'IV', 'V', 'VI', 'II7b', 'Ic', 'V7', 'I']);
  const g8bRh = 'C5+E5/h B4+D5/h | A4+C5/h G#4+B4/h | A4+C5/h F4+A4+D5/h | G#4+B4+E5/w | / F5+A5/h E5+G5/h | D5+F5/h C5+E5/h | G#4+D5/h G#4+B4/h | A4+C5/w |.';
  const g8bLh = 'A2/h G2/h | F2/h E2/h{A} | A2/h D3/h{B} | E2/w | / D3/h C3/h | B2/h A2/h | E2/h{C} E2/h | A2/w |.';
  const G8B = () => paper(P(8, 'B', '3 hours', 100), [
    Q(1, 'Harmonising a chorale', '25', 'Add alto, tenor and bass parts below this melody in B♭ major, in the style of a four-part chorale. End with a perfect cadence.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: stemsUp(g8b.S) }, { name: 'T & B', clef: 'bass', s: blankLike(g8b.B) }], { key: -2, time: '4/4', ws: 52, x: 0.2, w: 0.7,
      ans: SCOREANS(g8b, -2, '4/4', 52, 'One good answer: I Ib IV V | VI II7b Ic V7 | I, in open score:') }),
    Q(2, 'A piece to look at', '25', 'Look at this piece for piano in A minor, then answer the questions below.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: g8bRh, title: 'Andante' }, { name: '', clef: 'bass', s: g8bLh }], { key: 0, time: '4/4', ws: 62, x: 0.14, w: 0.79 })),
    LINES([['(a) Describe the bass line of bars 1–4.', 'it falls step by step from A to E (a descending tetrachord, as in a lament)'], ['(b) Name the chord on the second half of bar 1.', 'G major (VII, a passing chord on the way down)'],
      ['(c) Name chord A.', 'V (E major) in root position'], ['(d) Name chord B.', 'IV (D minor)'], ['(e) Name chord C and the cadence it begins.', 'V7 (E7): a perfect cadence, V7–i'], ['(f) What kind of texture is this?', 'homophonic: a melody in thirds over a bass']], { qw: 0.55 }),
    Q(3, 'Chromatic chords', '15', 'Name each chord in A minor.'),
    ROW([ch('treble', 'Bb4', 'maj', 1, { key: 0 }), ch('treble', 'G#4', 'dim7', 0, { key: 0 }), ch('bass', 'B2', 'dom7', 0, { key: 0 })], { w: 0.13, bw: 0.22, how: 'chord' }),
    withAns(TEXT('Write which chord each one is (for example “the Neapolitan 6th”).'), 'B♭ major, first inversion: the Neapolitan 6th · the diminished 7th on the leading note (G♯) · B7: the dominant 7th of E (V7 of V)'),
    Q(4, 'Composing', '20', 'Write a melody of 12 to 16 bars for cello, in a major key of your choice, that turns to the dominant in the middle and comes home at the end. Mark the tempo, phrasing and dynamics.'),
    BLANK('bass', Array(4).fill(''), { ws: 70 }), BLANK('bass', Array(4).fill(''), { ws: 70 }), BLANK('bass', Array(4).fill(''), { ws: 70 }),
    withAns(TEXT('Marks for: a clear shape in phrases, a turn to the dominant and back, a good climax, and writing that suits the instrument.'), 'Answers will vary. Look for: phrases that balance, the dominant reached by its own dominant (a sharpened 4th), a high point about two thirds of the way through, a range and markings that suit the cello.'),
    Q(5, 'Questions', '15'),
    LINES([['(a) Name the chord made of the notes A♭, C, F♯ in C minor.', 'the Italian augmented 6th'], ['(b) What is a tierce de Picardie?', 'a major tonic chord ending a piece in a minor key'], ['(c) What is a hemiola?', 'two bars of triple time heard as three bars of duple time, often before a cadence'],
      ['(d) Name the sections of a rondo.', 'A B A C A (the first theme returns between episodes)'], ['(e) What do these mean: sul tasto · con sordino · tutti?', 'bow over the fingerboard · with a mute · everyone plays']], { qw: 0.55 }),
  ]);

  // ======================= papers in sections (Grades 3 and 5) =======================
  const SEC = (n, title, marks, s) => Q('ABCDEF'[n - 1], title, marks, s);   // (sections A to F)
  const s3Mel = 'C5/q B4/8 A4/8 G4/q E4/q | F4/q A4/q G4/h | ' + emptyBars('4/4', 2) + ' |.';
  const PS = (grade, time, total) => ({ kicker: 'Music theory · Grade ' + grade, title: 'Paper in sections', time, total, foot: 'Grade ' + grade + ' · paper in sections' });
  const G3S = () => paper(PS(3, '1½ hours', 100), [
    SEC(1, 'Rhythm and time', '15', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('6/8', 'q. q 8 | h.'), R('2/2', 'h q q | w'), R('3/8', '[8 8 8] | q 8 | q.')], '(a)'),
    S('(b) Write a rhythm of four bars in 3/4, using crotchets, quavers, minims and one dotted minim at the end.'),
    LINE(R('3/4', 'x/h. | x/h. | x/h. | x/h.'), 0.6, ['(b) For example:', ans(R('3/4', 'q [8 8] q | h q | [8 8] [8 8] q | h.'))]),
    SEC(2, 'Pitch', '15', '(a) Name these notes.'),
    ROW([note('treble', 'F#5'), note('treble', 'Bb3'), note('bass', 'Eb2'), note('bass', 'C#4'), note('treble', 'A5')], { w: 0.09, how: 'name', p: '(a)' }),
    S('(b) Give the type and number of each interval above the key note.'),
    ROW([iv('treble', 'Eb4', 6, 'M'), iv('bass', 'A2', 3, 'm'), iv('treble', 'B4', 5, 'P', { mel: 1 }), iv('bass', 'F2', 7, 'M')], { w: 0.11, bw: 0.11, how: 'iv', p: '(b)' }),
    SEC(3, 'Keys and scales', '20', '(a) Name the minor key of each key signature.'),
    ROW([ks('treble', 4), ks('bass', -4), ks('treble', 3)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(a)' }),
    S('(b) Write one octave of the scale of E♭ major going up, in the treble clef, with its key signature.'),
    BLANK('treble', Array(8).fill(''), { ans: ['(b)', ans(scaleEx({ L: 2, a: -1, o: 4, dir: 'up', clef: 'treble' }), 0.72)] }),
    SEC(4, 'Chords', '15', 'Name the key of each tonic triad, then write the tonic triad of B minor with its key signature.'),
    ROW([ch('treble', 'Ab4', 'maj'), ch('bass', 'F#2', 'min'), ch('treble', 'C5', 'min')], { w: 0.1, bw: 0.13, span: 0.5, how: 'tonic' }),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['B minor:', ans(M('treble', 2, null, 'B4+D5+F#5/w |.', { ws: 13 }), 0.13)] }),
    SEC(5, 'Composing', '15', 'Finish this melody: add two bars that end on the key note, C. Use only notes of C major.'),
    LINE(M('treble', 0, '4/4', s3Mel, { ws: 64 }), 0.75, ['For example:', ans(M('treble', 0, '4/4', 'C5/q B4/8 A4/8 G4/q E4/q | F4/q A4/q G4/h | E4/q G4/q D4/q F4/q | C4/w |.', { ws: 64 }), 0.75)]),
    SEC(6, 'Music in context', '20', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', -1, '6/8', 'C5/8 A4/8 F4/8 C5/q. | D5/q Bb4/8 G4/q. | A4/8 Bb4/8 C5/8 D5/q E5/8 | F5/h. |.', { title: 'Allegretto', ws: 56 })),
    LINES([['(a) Name the key.', 'F major'], ['(b) How many dotted-crotchet beats are in each bar?', '2'], ['(c) Name the last note and its time value.', 'F, a dotted minim'], ['(d) What does Allegretto mean?', 'fairly quick'], ['(e) Name the interval between the first two notes.', 'minor 3rd (C–A)']]),
  ]);
  const s5Rh = 'q. 8 q q | 3[8 8 8] q h | x/w | x/w';
  const G5S = () => paper(PS(5, '2 hours', 100), [
    SEC(1, 'Rhythm and time', '15', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('5/4', 'q q q h | h. h'), R('7/8', '[8 8] [8 8] [8 8 8] | q q q.'), R('12/8', 'q. q. q. q. | w.')], '(a)'),
    S('(b) Finish this rhythm with two more bars, in the same style.'),
    LINE(R('4/4', s5Rh), 0.6, ['(b) For example:', ans(R('4/4', 'q. 8 q q | 3[8 8 8] q h | q. 8 3[8 8 8] q | w'))]),
    SEC(2, 'Pitch and transposition', '15', '(a) Name these notes in the tenor clef.'),
    ROW(['D4', 'A3', 'F3', 'C4', 'G4'].map((p) => note('tenor', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) This melody is for clarinet in B♭, which sounds a major 2nd lower than written. Write it at concert pitch, with the new key signature.'),
    MEL(M('treble', 1, '4/4', 'G4/q B4/q D5/q B4/q | C5/h A4/h | B4/q A4/q G4/q F#4/q | G4/w |.', { ws: 56 }), { ans: ['(b) A major 2nd lower, in F major:', ans(M('treble', keyMove(1, 2, 'M', -1), '4/4', transpose('G4/q B4/q D5/q B4/q | C5/h A4/h | B4/q A4/q G4/q F#4/q | G4/w |.', 2, 'M', -1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { key: -1, time: '4/4', ws: 56 }),
    SEC(3, 'Keys and intervals', '15', '(a) Name each interval: its type and number (compound where it is wider than an octave).'),
    ROW([iv('treble', 'D4', 6, 'm', { c: 1 }), iv('bass', 'F2', 4, 'A'), iv('tenor', 'E3', 5, 'd'), iv('treble', 'Ab4', 7, 'M', { mel: 1 }), iv('bass', 'C3', 3, 'M', { c: 1 })], { w: 0.11, bw: 0.12, how: 'iv', p: '(a)' }),
    SEC(4, 'Chords and cadences', '20', '(a) These chords are in E♭ major. Name each one (I, II, IV or V) and its position (a, b or c).'),
    ROW([ch('treble', 'Eb4', 'maj', 1, { key: -3 }), ch('bass', 'F2', 'min', 0, { key: -3 }), ch('treble', 'Bb4', 'maj', 2, { key: -3 }), ch('bass', 'Ab2', 'maj', 0, { key: -3 })], { w: 0.12, how: 'rn' }),
    S('(b) Name each cadence in G major: perfect, imperfect or plagal.'),
    CAD([[['G4+B4+E5', 'C3'], ['G4+B4+D5', 'G2'], 'plagal'], [['A4+D5+F#5', 'D3'], ['G4+B4+G5', 'G2'], 'perfect'], [['G4+B4+D5', 'G2'], ['F#4+A4+D5', 'D3'], 'imperfect']], 1, '(b)'),
    SEC(5, 'Composing', '15', 'Write a melody of four bars for violin in D major, in 3/4, ending on the key note. Mark a tempo and dynamics.'),
    BLANK('treble', ['', '', '', ''], { key: 2, time: '3/4', ws: 60, ans: ['For example:', ans(M('treble', 2, '3/4', 'A4/q D5/q F#5/q | E5/h C#5/q | D5/q B4/q G4/q | D5/h. |.', { ws: 60 }), 0.7)] }),
    SEC(6, 'Music in context', '20', 'Look at this melody, then answer the questions.'),
    MEL(M('bass', -1, '3/4', 'F3/q A3/q C4/q | Bb3/h G3/q | A3/q C4/q F4/q | E4/h. | D4/q Bb3/q G3/q | C4/q A3/q F3/q | G3/q E3/q C3/q | F3/h. |.', { title: 'Andante cantabile', ws: 60 })),
    LINES([['(a) Name the key.', 'F major'], ['(b) Bar 4 ends the first phrase. Which cadence would suit it?', 'imperfect (on V, C major)'], ['(c) Name the interval between the first and the last note of bar 3.', 'perfect octave (F–F)'],
      ['(d) Give the technical name of the note E in bar 4.', 'leading note'], ['(e) What does Andante cantabile mean?', 'at a walking pace, in a singing style']]),
  ]);

  // ======================= a school exam on a score extract =======================
  const scRh = 'E5/q G5/q E5/q C5/q | D5/q F5/q D5/h | C5/q E5/q A5/q G5/q | F5/q E5/q D5/h | / E5/q G5/q C6/q B5/q | A5/q F5/q D5/q F5/q | E5/h D5/h | C5/w |.';
  const scLh = 'C3+G3/h A2+E3/h | G2+D3/h G2+B2/h | F2+C3/h C3+E3/h | D3+A3/h G2+B2/h | / C3+E3/h E3+G3/h | F3+A3/h D3+F3/h | G2+C3/h G2+B2/h | C3+E3/w |.';
  const PSch = { kicker: 'Music theory · school exam', title: 'Music: written paper', time: '1½ hours', total: 60, foot: 'School exam · written paper' };
  const SCHOOL = () => paper(PSch, [
    Q(1, 'The score', '20', 'Look at this extract for piano, then answer the questions.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: scRh, title: 'Andante' }, { name: '', clef: 'bass', s: scLh }], { key: 0, time: '4/4', ws: 70, x: 0.14, w: 0.79 })),
    LINES([['(a) Name the key.', 'C major'], ['(b) Write the chord symbol for each chord of bar 3.', 'F · C (or C/E)'], ['(c) Which cadence ends bar 4?', 'imperfect (ii–V: Dm–G)'], ['(d) Which cadence ends the extract?', 'perfect (G–C)'],
      ['(e) Describe the texture.', 'melody and accompaniment (homophonic)'], ['(f) Name the highest note of the right hand and its bar.', 'C, in bar 5'], ['(g) Is the melody mostly by step or by leap?', 'mostly by step, with leaps of a 3rd and a 4th']], { qw: 0.55 }),
    Q(2, 'Chord symbols', '15', '(a) Write the chord symbol for each chord (C, Am, G7, F/A …).'),
    ROW([ch('treble', 'F4', 'maj'), ch('treble', 'D4', 'min', 0), ch('bass', 'G2', 'dom7', 0), ch('treble', 'A4', 'min', 1), ch('treble', 'Bb4', 'maj7', 0)], { w: 0.12, bw: 0.12, how: 'sym', p: '(a)' }),
    S('(b) Write the notes of each chord symbol on the staff, as semibreves.'),
    ROW([ch('treble', 'D4', 'maj', 0, { sym: 1, hide: 1 }), ch('treble', 'E4', 'min7', 0, { sym: 1, hide: 1 }), ch('treble', 'C4', 'dom7', 0, { sym: 1, hide: 1 }), ch('treble', 'G4', 'maj', 1, { sym: 1, hide: 1 })], { w: 0.14, bw: 0.14, boxes: false, how: 'chord', p: '(b)' }),
    Q(3, 'Cadences', '10', 'Name each cadence in F major: perfect, imperfect, plagal or interrupted.'),
    CAD([[['A4+C5+F5', 'F3'], ['G4+C5+E5', 'C3'], 'imperfect'], [['G4+C5+E5', 'C3'], ['A4+D5+F5', 'D3'], 'interrupted'], [['Bb4+D5+F5', 'Bb2'], ['A4+C5+F5', 'F2'], 'plagal'], [['G4+Bb4+E5', 'C3'], ['A4+C5+F5', 'F2'], 'perfect']], -1, ''),
    Q(4, 'General knowledge', '15'),
    LINES([['(a) Name the period of music between about 1600 and 1750.', 'Baroque'], ['(b) Name the instrument that plays the bass line with the harpsichord in a continuo part.', 'cello (or bassoon, viola da gamba)'], ['(c) What is a riff?', 'a short pattern repeated again and again'],
      ['(d) Name the form A B A.', 'ternary form'], ['(e) What is syncopation?', 'accents off the beat'], ['(f) Name the family of instruments of the oboe and the clarinet.', 'woodwind']]),
  ]);

  // ======================= an entrance test for a conservatory =======================
  const enMel = 'G4/q. A4/8 B4/q G4/q | C5/q E5/q D5/h | B4/q. C5/8 D5/q G5/q | F#5/h G5/h |.';
  const PEn = { kicker: 'Conservatory entrance', title: 'Theory and harmony test', time: '2 hours', total: 100, foot: 'Entrance test · theory and harmony' };
  const g8e = SATBex('entr-melody', 1, '4/4', {
    S: 'B4/q A4/q G4/q D5/q | E5/q D5/q C5/q B4/q | A4/h G4/h |.', A: 'D4/q D4/q E4/q G4/q | G4/q F#4/q E4/q G4/q | F#4/h D4/h |.',
    T: 'G3/q A3/q B3/q D4/q | C4/q A3/q A3/q D4/q | C4/h B3/h |.', B: 'G2/q F#2/q{6} E2/q B2/q{6} | C3/q D3/q A2/q G2/q | D3/h{7} G2/h |.' },
  ['I', 'Vb', 'VI', 'Ib', 'IV', 'V', 'II', 'I', 'V7', 'I']);
  const ENT_CH = [ch('treble', 'E4', 'dom7', 2), ch('bass', 'F#2', 'hdim7', 1), ch('treble', 'Ab4', 'aug', 0), ch('treble', 'B3', 'dim7', 3), ch('bass', 'D3', 'maj7', 1)];
  const ENTR = () => paper(PEn, [
    Q(1, 'Intervals', '10', 'Name each interval: its type and number (compound where it is wider than an octave).'),
    ROW([iv('treble', 'Eb4', 4, 'A'), iv('alto', 'C#4', 7, 'd'), iv('bass', 'Bb2', 6, 'A', { c: 1 }), iv('tenor', 'D3', 2, 'm', { c: 1 }), iv('treble', 'G#4', 5, 'd', { mel: 1 }), iv('bass', 'Db3', 3, 'M')], { w: 0.11, bw: 0.12, how: 'iv' }),
    Q(2, 'Chords', '15', '(a) Name each chord: its root, its kind and its position.'),
    ROW(ENT_CH, { w: 0.12, bw: 0.15, how: 'chord', p: '(a)' }),
    S('(b) Write the chord symbol of each chord above.'),
    withAns(WRITE(1), () => '(b) ' + ENT_CH.map(symbolOf).join(' · ')),
    Q(3, 'Transposition', '15', 'Write this melody for horn in F (a perfect 5th higher than it sounds), without a key signature: write the sharps and flats by the notes.'),
    MEL(M('treble', 1, '4/4', enMel, { ws: 56 }), { ans: ['A perfect 5th higher:', ans(M('treble', null, '4/4', transpose(enMel, 5, 'P', 1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { time: '4/4', ws: 56 }),
    Q(4, 'Harmonising a melody', '25', 'Add alto, tenor and bass parts below this melody in G major, for four voices. End with a perfect cadence.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: stemsUp(g8e.S) }, { name: 'T & B', clef: 'bass', s: blankLike(g8e.B) }], { key: 1, time: '4/4', ws: 52, x: 0.2, w: 0.7, ans: SCOREANS(g8e, 1, '4/4', 52, 'One good answer (I Vb VI Ib | IV V II I | V7 I), in open score:') }),
    Q(5, 'Analysis', '20', 'Look at the melody of question 3, then answer.'),
    LINES([['(a) Name the key and the cadence at the end.', 'G major · it ends on V (D major), an imperfect cadence'], ['(b) What kind of phrase is it?', 'a four-bar phrase that asks a question: the answer would follow'], ['(c) Name the interval between the highest and the lowest note.', 'minor 7th (A–G)'],
      ['(d) Give the technical name of the F♯ in bar 4.', 'leading note'], ['(e) Suggest a chord for each bar.', 'I · IV–V · I–IV · V7–I (or V)']], { qw: 0.55 }),
    Q(6, 'Terms and history', '15'),
    TERMSB(['attacca', 'rubato', 'calando', 'con forza', 'agitato', 'scherzando']),
    LINES([['(a) Name a composer of the Classical period and one of his symphonies.', 'Haydn: the “Surprise” symphony (or Mozart: No. 40)'], ['(b) What is a fugue?', 'a piece in which a theme (the subject) enters in each voice in turn and is worked out in counterpoint']]),
  ]);

  // ======================= chord symbols (a worksheet) =======================
  const PCs = { kicker: 'Music theory · worksheet', title: 'Chord symbols', sub: 'For lead sheets, jazz and pop', foot: 'Worksheet · chord symbols' };
  const CHSYM = () => paper(PCs, [
    Q(1, 'Read the symbols', '', 'Write the notes of each chord symbol on the staff, as semibreves.'),
    ROW([ch('treble', 'C4', 'maj', 0, { sym: 1, hide: 1 }), ch('treble', 'A4', 'min', 0, { sym: 1, hide: 1 }), ch('treble', 'F4', 'maj7', 0, { sym: 1, hide: 1 }), ch('treble', 'G4', 'dom7', 0, { sym: 1, hide: 1 }), ch('treble', 'D4', 'min7', 0, { sym: 1, hide: 1 })], { w: 0.12, bw: 0.12, boxes: false, how: 'chord' }),
    ROW([ch('treble', 'Bb3', 'maj', 0, { sym: 1, hide: 1 }), ch('treble', 'E4', 'hdim7', 0, { sym: 1, hide: 1 }), ch('treble', 'B3', 'dim7', 0, { sym: 1, hide: 1 }), ch('treble', 'C4', 'maj', 1, { sym: 1, hide: 1 }), ch('treble', 'Eb4', 'aug', 0, { sym: 1, hide: 1 })], { w: 0.12, bw: 0.12, boxes: false, how: 'chord' }),
    Q(2, 'Name the chords', '', 'Write the chord symbol under each chord.'),
    ROW([ch('treble', 'G4', 'maj'), ch('treble', 'E4', 'min'), ch('treble', 'D4', 'dom7'), ch('treble', 'A4', 'maj7'), ch('treble', 'B3', 'min7')], { w: 0.12, bw: 0.12, how: 'sym' }),
    ROW([ch('treble', 'F4', 'maj', 1), ch('treble', 'C4', 'dom7', 1), ch('bass', 'G2', 'maj', 2), ch('treble', 'F#4', 'hdim7'), ch('treble', 'Ab4', 'maj7')], { w: 0.12, bw: 0.12, how: 'sym' }),
    Q(3, 'A lead sheet', '', 'Play or sing this tune. Its chords, one to a bar, are written above it in order. Under each bar, write the notes of its chord.'),
    LINE(M('treble', 0, '4/4', 'E5/q D5/q C5/h | D5/q E5/q F5/h | E5/q C5/q A4/h | B4/q C5/q D5/h |.', { title: 'C · Dm7 · Am · G7', ws: 60 }), 0.82, 'C: C E G · Dm7: D F A C · Am: A C E · G7: G B D F'),
    BLANK('bass', ['C', 'Dm7', 'Am', 'G7'], { ws: 60 }),
  ]);

  return [
    mk('th-g2c', 'Grade 2', 'Grade 2 · theory paper C', G2C), mk('th-g4c', 'Grade 4', 'Grade 4 · theory paper C', G4C),
    mk('th-g6b', 'Grade 6', 'Grade 6 · theory paper B', G6B), mk('th-g7b', 'Grade 7', 'Grade 7 · theory paper B', G7B), mk('th-g8b', 'Grade 8', 'Grade 8 · theory paper B', G8B),
    mk('th-g3s', 'Grade 3', 'Grade 3 · paper in sections', G3S), mk('th-g5s', 'Grade 5', 'Grade 5 · paper in sections', G5S),
    mk('th-school', 'School and entrance', 'School exam · music, written paper', SCHOOL), mk('th-entrance', 'School and entrance', 'Conservatory entrance · theory and harmony', ENTR),
    mk('th-chordsym', 'Worksheets', 'Chord symbols, read and write', CHSYM),
  ];
}
import { chordSymbol as symbolOf } from './exam.js';
