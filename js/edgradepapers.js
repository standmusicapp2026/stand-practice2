// The graded papers themselves: two at each of Grades 1–5 (A and B; the older papers at levels 1, 3 and
// 5 are the third paper of their grades), one at each of Grades 6–8, each with its answers.
// The Grade 6–8 harmony is written as four voices that move the way the rules of harmony ask (no
// consecutive fifths or octaves, each chord complete or with its fifth left out, leading notes and
// sevenths resolved), and the test of these pages checks it again.
import { gradeKit, note, iv, ch, ks, R, M, scaleEx, emptyBars, highest, lowest, countOf, sameRhythm, barsSay, majKey, minKey, nn, N, transpose, keyMove, octave, stemsDown } from './edgrades.js';
const stemsUp = (s) => stemsDown(s).replace(/_/g, '^');

export const SATB = {};   // the four-part harmony on these pages, by name (for the test of the pages)

export function gradePaperSets(H) {
  const K = gradeKit(H), { paper, Q, S, LINE, ROW, BLANK, TERMSB, LINES, MC, TEXT, WRITE, SCORE, MEL, keep, withAns, ans, TIMES, BARLINES, CAD } = K;
  const P = (grade, name, time, total) => ({ kicker: 'Music theory · Grade ' + grade, title: 'Theory paper ' + name, time, total, foot: 'Grade ' + grade + ' · paper ' + name });
  const mk = (k, grade, name, label, build) => ({ k, cat: 'theory', grp: 'Grade ' + grade, label, make: () => build()[0], more: () => build().slice(1) });

  // ======================= Grade 1 =======================
  const g1aMel = 'F4/q G4/q A4/q F4/q | C5/h A4/h | Bb4/q A4/q G4/q F4/q | G4/w | / A4/q Bb4/q C5/q A4/q | D5/h C5/q Bb4/q | A4/q G4/q [F4/8 G4/8] E4/q | F4/w |.';
  const G1A = () => paper(P(1, 'A', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('2/4', 'q q | [8 8] q | h'), R('3/4', 'h q | q q q | h.'), R('4/4', 'q q h | [8 8] [8 8] q q | w')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('3/4', 'q q q | h q | [8 8] [8 8] q | h.'), R('2/4', 'q q | q. 8 | [8 8] [8 8] | h')], '(b)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['G4', 'D5', 'F4', 'B4', 'E5'].map((p) => note('treble', p)), { w: 0.08, how: 'name', p: '(a) treble clef:' }),
    ROW(['C3', 'G2', 'E3', 'A2', 'F3'].map((p) => note('bass', p)), { w: 0.08, how: 'name', p: '(a) bass clef:' }),
    S('(b) Write each note named as a semibreve (whole note), in the treble clef.'),
    BLANK('treble', ['C', 'A', 'E', 'F'], { ans: ['(b) In either octave, for example:', ans(M('treble', null, null, 'C5/w | A4/w | E5/w | F4/w |.', { ws: 60 }), 0.5)] }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 1), ks('bass', -1), ks('treble', 2)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Add the sharps needed to make this the scale of D major.'),
    LINE(M('treble', null, null, 'D4/w E4/w F4/w G4/w A4/w B4/w C5/w D5/w |.', { ws: 60 }), 0.7, '(b) F♯ (the third note) and C♯ (the seventh note).'),
    S('(c) Write one octave of the scale of F major going down, in the bass clef, with its key signature.'),
    BLANK('bass', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 3, o: 2, dir: 'down', clef: 'bass' }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval (2nd, 3rd, 4th …). The lower note is the key note.'),
    ROW([iv('treble', 'C4', 5, 'P'), iv('treble', 'G4', 3, 'M', { mel: 1 }), iv('bass', 'F2', 6, 'M'), iv('treble', 'D4', 4, 'P'), iv('bass', 'G2', 8, 'P', { mel: 1 })], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad.'),
    ROW([ch('treble', 'D4', 'maj'), ch('bass', 'G2', 'maj'), ch('treble', 'F4', 'maj'), ch('bass', 'C3', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of F major in the bass clef, with its key signature.'),
    BLANK('bass', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('bass', -1, null, 'F2+A2+C3/w |.', { ws: 14 }), 0.14)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Andante', 'Moderato', 'Allegro', 'rit.', 'cresc.', 'dim.', 'legato', 'staccato', 'mp', 'ff']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', -1, '4/4', g1aMel, { title: 'Allegretto', ws: 58 })),
    LINES([['(a) What does Allegretto mean?', 'fairly quick'], ['(b) How many crotchet (quarter-note) beats are in each bar?', '4'], ['(c) Name the highest note.', () => highest(g1aMel).name],
      ['(d) How many times is the note B♭ played?', () => String(countOf(g1aMel, 'B♭'))], ['(e) Give the time name of the last note.', 'semibreve (whole note)'], ['(f) Which other bars have the same rhythm as bar 1?', () => barsSay(sameRhythm(g1aMel, 1))]]),
  ]);
  const g1bMel = 'G2/q B2/q D3/q | G3/h D3/q | E3/q D3/q C3/q | B2/h. | / C3/q E3/q C3/q | B2/q D3/q B2/q | A2/q D3/q F#2/q | G2/h. |.';
  const G1B = () => paper(P(1, 'B', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('4/4', 'h. q | q q h | [8 8] q h | w'), R('3/4', 'q [8 8] q | h. | q q q | h.'), R('2/4', '[8 8] [8 8] | q q | h')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('4/4', 'q q q q | h h | q. 8 h | w'), R('3/4', 'h. | q h | [8 8] q q | h.')], '(b)'),
    MC('How many crotchet (quarter-note) beats is a minim (half note) worth? Tick one box.', ['1', '2', '3', '4'], 1, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['C5', 'A4', 'E4', 'C4', 'G5'].map((p) => note('treble', p)), { w: 0.08, how: 'name', p: '(a) treble clef:' }),
    ROW(['D3', 'B2', 'F2', 'A3', 'G3'].map((p) => note('bass', p)), { w: 0.08, how: 'name', p: '(a) bass clef:' }),
    S('(b) Write each note named as a minim (half note), in the bass clef.'),
    BLANK('bass', ['G', 'E', 'B', 'D'], { ans: ['(b) In either octave, for example:', ans(M('bass', null, null, 'G2/h x/h | E3/h x/h | B2/h x/h | D3/h x/h |.', { ws: 60 }), 0.5)] }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('bass', 1), ks('treble', -1), ks('bass', 2)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Add the sharp needed to make this the scale of G major.'),
    LINE(M('bass', null, null, 'G2/w A2/w B2/w C3/w D3/w E3/w F3/w G3/w |.', { ws: 60 }), 0.7, '(b) F♯ (the seventh note).'),
    S('(c) Write one octave of the scale of C major going up, in the treble clef.'),
    BLANK('treble', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 0, o: 4, dir: 'up', clef: 'treble' }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval. The lower note is the key note.'),
    ROW([iv('treble', 'G4', 6, 'M'), iv('bass', 'D3', 3, 'M', { mel: 1 }), iv('treble', 'F4', 2, 'M'), iv('bass', 'C3', 7, 'M'), iv('treble', 'D4', 5, 'P', { mel: 1 })], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad.'),
    ROW([ch('treble', 'G4', 'maj'), ch('bass', 'D3', 'maj'), ch('treble', 'C5', 'maj'), ch('bass', 'F2', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of D major in the treble clef, with its key signature.'),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('treble', 2, null, 'D4+F#4+A4/w |.', { ws: 15 }), 0.14)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Adagio', 'Allegretto', 'a tempo', 'rall.', 'D.C. al Fine', 'cantabile', 'poco', 'p', 'f', 'tenuto']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('bass', 1, '3/4', g1bMel, { title: 'Andante', ws: 50 })),
    LINES([['(a) In which major key is the melody?', 'G major'], ['(b) How many crotchet beats are in each bar?', '3'], ['(c) Name the lowest note.', () => lowest(g1bMel).name],
      ['(d) In which bar is the highest note?', () => barsSay(highest(g1bMel).bars)], ['(e) Which bars have a dotted minim?', () => 'bars 4 and 8'], ['(f) What does Andante mean?', 'at a walking pace']]),
  ]);

  // ======================= Grade 2 =======================
  const g2aMel = 'D4/q F4/q A4/q | D5/h A4/q | Bb4/q A4/q G4/q | A4/h. | / Bb4/q G4/q E4/q | A4/q F4/q D4/q | E4/q C#4/q E4/q | D4/h. |.';
  const g2aOct = 'F3/q G3/q A3/q Bb3/q | C4/h A3/h | G3/q F3/q E3/q G3/q | F3/w |.';
  const G2A = () => paper(P(2, 'A', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('2/2', 'h h | q q h | w'), R('3/2', 'h h h | w h | h. q h'), R('3/4', '3[8 8 8] q q | h q | 3[8 8 8] 3[8 8 8] q | h.')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('4/4', 'q 3[8 8 8] h | q. 8 q q | w')], '(b)'),
    MC('Which time signature means two minim (half-note) beats in a bar?', ['2/4', '2/2', '4/4', '3/2'], 1, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['A5', 'C6', 'B3', 'A3'].map((p) => note('treble', p)).concat(['E2', 'C2', 'C4', 'E4'].map((p) => note('bass', p))), { w: 0.075, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave higher, in the treble clef.'),
    MEL(M('bass', -1, '4/4', g2aOct, { ws: 56 }), { ans: ['(b)', ans(M('treble', -1, '4/4', octave(g2aOct, 1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { key: -1, time: '4/4', ws: 56 }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', -3), ks('bass', 3), ks('treble', -2)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('bass', 0), ks('treble', 1), ks('bass', -1)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write one octave of the harmonic minor scale of E going up, in the treble clef, with its key signature.'),
    BLANK('treble', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 2, o: 4, type: 'harmonic', dir: 'up', clef: 'treble' }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval. The lower note is the key note.'),
    ROW([iv('treble', 'A4', 3, 'm'), iv('bass', 'E2', 6, 'm', { mel: 1 }), iv('treble', 'Bb4', 4, 'P'), iv('treble', 'Eb4', 5, 'P', { mel: 1 }), iv('bass', 'A2', 2, 'M')], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad (major or minor).'),
    ROW([ch('treble', 'A4', 'maj'), ch('bass', 'D3', 'min'), ch('treble', 'E4', 'min'), ch('bass', 'Bb2', 'maj'), ch('treble', 'Eb4', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of A minor in the bass clef, with its key signature.'),
    BLANK('bass', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('bass', 0, null, 'A2+C3+E3/w |.', { ws: 12 }), 0.12)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Adagio', 'Vivace', 'Presto', 'dolce', 'espressivo', 'sempre', 'molto', 'mezzo', 'D.S.', 'accel.']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', -1, '3/4', g2aMel, { title: 'Moderato', ws: 50 })),
    LINES([['(a) In which minor key is the melody?', 'D minor'], ['(b) Which note has a sharp before it, and why?', 'C♯: the raised seventh (leading note) of D minor'], ['(c) How many times is the note A played?', () => String(countOf(g2aMel, 'A'))],
      ['(d) Name the highest note.', () => highest(g2aMel).name], ['(e) Give the number of the interval between the first two notes.', '3rd'], ['(f) What does Moderato mean?', 'at a moderate speed']]),
  ]);
  const g2bMel = 'E4/q G4/q B4/q G4/q | A4/h F#4/h | G4/q B4/q E5/q D#5/q | E5/w | / C5/q B4/q A4/q G4/q | F#4/q A4/q D#4/q F#4/q | G4/q F#4/q E4/q D#4/q | E4/w |.';
  const g2bOct = 'A4/q C#5/q E5/q C#5/q | B4/h A4/h | F#4/q A4/q G#4/q B4/q | A4/w |.';
  const G2B = () => paper(P(2, 'B', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('3/2', 'w h | h. q h | h h h'), R('2/4', '3[8 8 8] q | [8 8] [8 8] | h'), R('4/4', 'h q. 8 | 3[8 8 8] q h | w')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('2/2', 'h h | w | q q h | w')], '(b)'),
    MC('A triplet of three quavers (eighth notes) lasts as long as …', ['one crotchet', 'two crotchets', 'one minim', 'a dotted crotchet'], 0, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['B5', 'A3', 'D4', 'F5'].map((p) => note('treble', p)).concat(['D4', 'C2', 'F2', 'B3'].map((p) => note('bass', p))), { w: 0.075, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', 3, '4/4', g2bOct, { ws: 58 }), { ans: ['(b)', ans(M('bass', 3, '4/4', octave(g2bOct, -1), { ws: 58 }), 0.7)] }),
    BLANK('bass', ['', '', '', ''], { key: 3, time: '4/4', ws: 58 }),
    Q(3, 'Keys and scales', '10', '(a) Name the minor key of each key signature.'),
    ROW([ks('treble', 1), ks('bass', -1), ks('treble', 0)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(a)' }),
    S('(b) Name the major key of each key signature.'),
    ROW([ks('bass', -3), ks('treble', 3), ks('bass', -2)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(b)' }),
    S('(c) Write one octave of the scale of B♭ major going up, in the bass clef, without key signature: write the flats before the notes.'),
    BLANK('bass', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 6, a: -1, o: 2, dir: 'up', clef: 'bass', sig: false }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval. The lower note is the key note.'),
    ROW([iv('bass', 'Bb2', 3, 'M'), iv('treble', 'E4', 8, 'P'), iv('treble', 'A4', 6, 'M', { mel: 1 }), iv('bass', 'E3', 4, 'P'), iv('treble', 'Bb4', 2, 'M', { mel: 1 })], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad (major or minor).'),
    ROW([ch('bass', 'E3', 'min'), ch('treble', 'Bb4', 'maj'), ch('bass', 'A2', 'maj'), ch('treble', 'D5', 'min')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of E♭ major in the treble clef, with its key signature.'),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('treble', -3, null, 'Eb4+G4+Bb4/w |.', { ws: 15 }), 0.14)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Presto', 'Largo', 'cantabile', 'grazioso', 'con moto', 'mezzo', 'assai', 'fine', 'ritenuto', 'sfz']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 1, '4/4', g2bMel, { title: 'Andante', ws: 58 })),
    LINES([['(a) In which minor key is the melody?', 'E minor'], ['(b) Which note is raised by a sharp each time?', 'D (D♯), the leading note'], ['(c) Which bars end with a semibreve?', 'bars 4 and 8'],
      ['(d) Name the highest note, and the bars it is in.', () => highest(g2bMel).name + ', ' + barsSay(highest(g2bMel).bars)], ['(e) Give the number of the interval between the first two notes.', '3rd'], ['(f) What does Andante mean?', 'at a walking pace']]),
  ]);

  // ======================= Grade 3 =======================
  const g3aMel = 'E4/8 | A4/q B4/8 C#5/q A4/8 | E5/q. C#5/q B4/8 | A4/q F#4/8 E4/q D4/8 | C#4/q. r/q E4/8 | / A4/q B4/8 C#5/q D5/8 | E5/q F#5/8 E5/q C#5/8 | F#4/q D5/8 B4/q G#4/8 | A4/q. r/q |.';
  const g3aOct = 'E3/q B2/8 E3/q G3/8 | F#3/q. D#3/q. | E3/q G3/8 B3/q A3/8 | E3/h. |.';
  const G3A = () => paper(P(3, 'A', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('6/8', 'q 8 q 8 | q. q. | [8 8 8] q.'), R('9/8', 'q. q. q. | q 8 [8 8 8] q.'), R('12/8', 'q. q. q. q. | [8 8 8] q. q 8 q.')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('6/8', '[8 8 8] [8 8 8] | q. q 8 | h.'), R('3/4', '[8. 16] q q | h q | [16 16 16 16] q q | h.')], '(b)'),
    MC('How many dotted-crotchet beats are there in a bar of 9/8?', ['2', '3', '4', '9'], 1, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['E6', 'D6', 'F3'].map((p) => note('treble', p)).concat(['A1', 'G4', 'C2'].map((p) => note('bass', p))), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave higher, in the treble clef.'),
    MEL(M('bass', 1, '6/8', g3aOct, { ws: 50 }), { ans: ['(b)', ans(M('treble', 1, '6/8', octave(g3aOct, 1), { ws: 50 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { key: 1, time: '6/8', ws: 50 }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 4), ks('bass', -4), ks('treble', -1)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('bass', 4), ks('treble', -2), ks('bass', 3)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write one octave of the melodic minor scale of G, going up and then down, in the bass clef, with its key signature.'),
    BLANK('bass', Array(15).fill(''), { ws: 120, ans: ['(c)', ans({ ...scaleEx({ L: 4, o: 2, type: 'melodic', dir: 'updown', clef: 'bass' }), ws: 100 }, 0.83)] }),
    Q(4, 'Intervals', '10', 'Give the type and number of each interval (major 6th, perfect 5th …). The lower note is the key note.'),
    ROW([iv('treble', 'E4', 6, 'M'), iv('bass', 'A2', 3, 'm'), iv('treble', 'Ab4', 7, 'M', { mel: 1 }), iv('bass', 'F#2', 5, 'P'), iv('treble', 'B4', 6, 'm', { mel: 1 })], { w: 0.11, bw: 0.11, how: 'iv' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad.'),
    ROW([ch('treble', 'C#4', 'min'), ch('bass', 'Ab2', 'maj'), ch('treble', 'E4', 'maj'), ch('bass', 'F#2', 'min')], { w: 0.09, bw: 0.13, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of G minor in the treble clef, with its key signature.'),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('treble', -2, null, 'G4+Bb4+D5/w |.', { ws: 14 }), 0.14)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['Grave', 'Larghetto', 'Prestissimo', 'animato', 'deciso', 'grazioso', 'marcato', 'perdendosi', 'pesante', 'risoluto']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 3, '6/8', g3aMel, { title: 'Allegretto', ws: 56, pick: 1 })),
    LINES([['(a) In which key is the melody?', 'A major'], ['(b) How many quavers (eighth notes) are in each bar?', '6'], ['(c) What is the single note before the first bar line called?', 'an upbeat (anacrusis)'],
      ['(d) Name the interval between the first two notes of bar 6.', 'major 2nd (E–F♯)'], ['(e) Name the highest note.', () => highest(g3aMel).name], ['(f) Give the time name of the rest in bar 4.', 'crotchet (quarter-note) rest']]),
  ]);
  const g3bMel = 'Eb4/q G4/q Bb4/q | Eb5/h D5/q | C5/q Bb4/q Ab4/q | G4/h. | / Ab4/q C5/q Ab4/q | G4/q Bb4/q G4/q | F4/q [G4/8 F4/8] D4/q | Eb4/h. |.';
  const g3bOct = 'C5/q G4/q Ab4/q | F4/h G4/q | Eb4/q D4/q B3/q | C4/h. |.';
  const G3B = () => paper(P(3, 'B', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('9/8', 'q. [8 8 8] q 8 | h. q.'), R('6/8', '[8 8 8] q 8 | q. q.'), R('2/4', '[16 16 16 16] q | [8. 16] [8 8] | h')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('12/8', 'q. q 8 q. q. | [8 8 8] [8 8 8] h.')], '(b)'),
    MC('Which of these time signatures is compound triple time?', ['6/8', '9/8', '3/4', '12/8'], 1, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['G3', 'E6', 'B5'].map((p) => note('treble', p)).concat(['B1', 'F4', 'D4'].map((p) => note('bass', p))), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', -3, '3/4', g3bOct, { ws: 48 }), { ans: ['(b)', ans(M('bass', -3, '3/4', octave(g3bOct, -1), { ws: 48 }), 0.7)] }),
    BLANK('bass', ['', '', '', ''], { key: -3, time: '3/4', ws: 48 }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', -4), ks('bass', 4), ks('treble', 3)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('treble', 4), ks('bass', -3), ks('treble', -4)], { w: 0.13, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write one octave of the harmonic minor scale of F♯ going down, in the treble clef, with its key signature.'),
    BLANK('treble', Array(8).fill(''), { ans: ['(c)', ans(scaleEx({ L: 3, a: 1, o: 4, type: 'harmonic', dir: 'down', clef: 'treble' }), 0.72)] }),
    Q(4, 'Intervals', '10', 'Give the type and number of each interval. The lower note is the key note.'),
    ROW([iv('treble', 'F4', 3, 'm'), iv('bass', 'E2', 6, 'M', { mel: 1 }), iv('treble', 'Ab4', 5, 'P'), iv('bass', 'C#3', 6, 'm'), iv('treble', 'Bb4', 7, 'M', { mel: 1 })], { w: 0.11, bw: 0.11, how: 'iv' }),
    Q(5, 'Tonic triads', '10', '(a) Name the key of each tonic triad.'),
    ROW([ch('bass', 'F2', 'min'), ch('treble', 'E4', 'maj'), ch('bass', 'B2', 'min'), ch('treble', 'Ab4', 'maj'), ch('treble', 'C#5', 'min')], { w: 0.09, bw: 0.12, how: 'tonic', p: '(a)' }),
    S('(b) Write the tonic triad of E major in the bass clef, with its key signature.'),
    BLANK('bass', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('bass', 4, null, 'E3+G#3+B3/w |.', { ws: 16 }), 0.15)] }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['con brio', 'maestoso', 'mesto', 'semplice', 'sotto voce', 'tranquillo', 'vivo', 'alla marcia', 'senza', 'subito']),
    Q(7, 'Music in context', '15', 'Look at this minuet tune, then answer the questions.'),
    MEL(M('treble', -3, '3/4', g3bMel, { title: 'Tempo di minuetto', ws: 50 })),
    LINES([['(a) In which key is the tune?', 'E♭ major'], ['(b) Name the interval between the first and the last note of bar 1.', 'perfect 5th (E♭–B♭)'], ['(c) How many times is the key note E♭ played?', () => String(countOf(g3bMel, 'E♭'))],
      ['(d) Name the highest note, and its bar.', () => highest(g3bMel).name + ', ' + barsSay(highest(g3bMel).bars)], ['(e) Which bar uses only the notes of the tonic triad, going up?', 'bar 1'], ['(f) Which bars have the same rhythm as bar 1?', () => barsSay(sameRhythm(g3bMel, 1))]]),
  ]);

  // ======================= Grade 4 =======================
  const g4aMel = '[G4/8 Bb4/8] [D5/8 G5/8] | F#5/q G5/q | [Eb5/8 D5/8] [C5/8 Bb4/8] | A4/h | / [Bb4/8 C5/8] [D5/8 Bb4/8] | [C5/8 A4/8] [F#4/8 A4/8] | [Bb4/8 A4/8] [G4/8 F#4/8] | G4/h |.';
  const g4aAlto = 'F3/q A3/q C4/q A3/q | Bb3/h G3/h | A3/q Bb3/q G3/q E3/q | F3/w |.';
  const G4A = () => paper(P(4, 'A', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('3/8', '[8 8 8] | q 8 | [16 16 8 8] | q.'), R('2/2', 'q q h | w | h. q'), R('6/4', 'h. h. | h q h q | w h')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('4/4', '[8 8] 3[8 8 8] h | q. 8 3[8 8 8] q | w')], '(b)'),
    MC('How many semiquavers (sixteenth notes) are worth a dotted minim?', ['6', '8', '12', '16'], 2, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes in the alto clef.'),
    ROW(['C4', 'G4', 'A3', 'D4', 'F3'].map((p) => note('alto', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody at the same pitch in the alto clef.'),
    MEL(M('bass', -1, '4/4', g4aAlto, { ws: 56 }), { ans: ['(b)', ans(M('alto', -1, '4/4', g4aAlto, { ws: 56 }), 0.7)] }),
    BLANK('alto', ['', '', '', ''], { key: -1, time: '4/4', ws: 56 }),
    MC('Which note sounds the same as F♯ (its enharmonic equivalent)?', ['G♭', 'E♯', 'G♯', 'F♭'], 0, '(c)'),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 5), ks('alto', -5), ks('bass', -4)], { w: 0.15, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('treble', 5), ks('bass', -5), ks('alto', 4)], { w: 0.15, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write a chromatic scale going up from D for one octave, in the bass clef, in semibreves.'),
    BLANK('bass', Array(13).fill(''), { ws: 118, ans: ['(c) Sharps going up (each letter at most twice):', ans({ ...scaleEx({ L: 1, o: 2, type: 'chromatic', dir: 'up', clef: 'bass' }), ws: 96 }, 0.83)] }),
    LINES([['(d) In E♭ major, give the technical name of A♭.', 'subdominant'], ['(e) In E♭ major, give the technical name of D.', 'leading note'], ['(f) In E♭ major, give the technical name of C.', 'submediant']]),
    Q(4, 'Intervals', '10', 'Name each interval: its type and number.'),
    ROW([iv('treble', 'E4', 4, 'A'), iv('bass', 'D3', 5, 'd'), iv('treble', 'F#4', 3, 'm', { mel: 1 }), iv('alto', 'C4', 6, 'M'), iv('bass', 'G2', 7, 'm', { mel: 1 }), iv('treble', 'Bb4', 2, 'A')], { w: 0.1, bw: 0.11, how: 'iv' }),
    Q(5, 'Chords', '10', '(a) These chords are in B♭ major. Name each one I, IV or V.'),
    ROW([ch('treble', 'Bb4', 'maj', 0, { key: -2 }), ch('treble', 'Eb4', 'maj', 0, { key: -2 }), ch('bass', 'F2', 'maj', 0, { key: -2 }), ch('bass', 'Eb3', 'maj', 0, { key: -2 })], { w: 0.11, how: 'rn', p: '(a)' }),
    S('(b) Write the dominant triad of A major in the bass clef, with its key signature.'),
    BLANK('bass', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('bass', 3, null, 'E3+G#3+B3/w |.', { ws: 16 }), 0.15)] }),
    Q(6, 'Instruments and terms', '10'),
    LINES([['(a) Name a woodwind instrument played with a double reed.', 'oboe (or bassoon, cor anglais)'], ['(b) Which brass instrument changes its notes with a slide?', 'trombone'], ['(c) Which is the lowest string instrument of the orchestra?', 'double bass'], ['(d) Which string instrument reads the alto clef?', 'viola']]),
    TERMSB(['morendo', 'con forza', 'stringendo', 'calando']),
    Q(7, 'Music in context', '15', 'This melody is for violin. Look at it, then answer the questions.'),
    MEL(M('treble', -2, '2/4', g4aMel, { title: 'Allegro moderato', ws: 44 })),
    LINES([['(a) In which key is the melody?', 'G minor'], ['(b) Give the technical name of the note in bar 4.', 'supertonic (A)'], ['(c) Name the interval between the two notes of bar 2.', 'minor 2nd (F♯–G)'],
      ['(d) Bar 7 goes down B♭ A G F♯: from which kind of minor scale are these notes?', 'harmonic minor (the raised seventh, F♯)'], ['(e) Name the highest note.', () => highest(g4aMel).name], ['(f) What does Allegro moderato mean?', 'moderately quick']]),
  ]);
  const g4bMel = '[D5/8 F#5/8 A5/8] | G5/q E5/8 | [F#5/8 D5/8 A4/8] | B4/q. | / [G4/8 B4/8 D5/8] | C#5/q E5/8 | [B4/8 G4/8 C#5/8] | D5/q. |.';
  const g4bAlto = 'C4/q E4/q G4/q E4/q | F4/h D4/h | E4/q G4/q F4/q D4/q | C4/w |.';
  const G4B = () => paper(P(4, 'B', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('9/8', 'q. q. q. | h. q.'), R('2/2', 'h q q | 3[8 8 8] q h | w'), R('3/8', '[16 16 16 16 8] | q 8 | q.')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('6/8', 'q. [8 8 8] | q 8 [8 8 8] | h.')], '(b)'),
    MC('A breve is worth how many crotchets (quarter notes)?', ['4', '6', '8', '16'], 2, '(c)'),
    Q(2, 'Pitch', '10', '(a) Name these notes in the alto clef.'),
    ROW(['E4', 'B3', 'G3', 'D4', 'A4'].map((p) => note('alto', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody at the same pitch in the alto clef.'),
    MEL(M('treble', 0, '4/4', g4bAlto, { ws: 56 }), { ans: ['(b)', ans(M('alto', 0, '4/4', g4bAlto, { ws: 56 }), 0.7)] }),
    BLANK('alto', ['', '', '', ''], { key: 0, time: '4/4', ws: 56 }),
    MC('Which note sounds the same as B♭?', ['A♯', 'C♭', 'A♭', 'B♯'], 0, '(c)'),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('bass', 5), ks('treble', -5), ks('alto', -4)], { w: 0.15, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('treble', -5), ks('bass', 5), ks('alto', -3)], { w: 0.15, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Write one octave of the melodic minor scale of B going down, in the alto clef, with its key signature.'),
    BLANK('alto', Array(8).fill(''), { ans: ['(c) Going down, the melodic minor is the same as the natural minor:', ans(scaleEx({ L: 6, o: 3, type: 'melodic', dir: 'down', clef: 'alto' }), 0.72)] }),
    LINES([['(d) In D major, give the technical name of B.', 'submediant'], ['(e) In D major, give the technical name of C♯.', 'leading note'], ['(f) In D major, give the technical name of G.', 'subdominant']]),
    Q(4, 'Intervals', '10', 'Name each interval: its type and number.'),
    ROW([iv('treble', 'C4', 6, 'A'), iv('bass', 'F2', 4, 'A'), iv('alto', 'G3', 7, 'd'), iv('treble', 'Eb4', 3, 'M', { mel: 1 }), iv('bass', 'B2', 5, 'd', { mel: 1 }), iv('treble', 'D4', 2, 'm')], { w: 0.1, bw: 0.11, how: 'iv' }),
    Q(5, 'Chords', '10', '(a) These chords are in E major. Name each one I, IV or V.'),
    ROW([ch('treble', 'E4', 'maj', 0, { key: 4 }), ch('bass', 'A2', 'maj', 0, { key: 4 }), ch('treble', 'B4', 'maj', 0, { key: 4 }), ch('alto', 'B3', 'maj', 0, { key: 4 })], { w: 0.12, how: 'rn', p: '(a)' }),
    S('(b) Write the subdominant triad of F minor in the treble clef, with its key signature.'),
    BLANK('treble', [''], { w: 0.25, ws: 26, ans: ['(b)', ans(M('treble', -4, null, 'Bb4+Db5+F5/w |.', { ws: 16 }), 0.15)] }),
    Q(6, 'Instruments and terms', '10'),
    LINES([['(a) To which family does the cor anglais belong?', 'woodwind'], ['(b) Name a percussion instrument that plays notes of different pitch.', 'timpani (or xylophone, glockenspiel)'], ['(c) Which reads the tenor clef for its high notes: cello or flute?', 'cello'], ['(d) Which of these is not a brass instrument: horn, tuba, saxophone?', 'saxophone']]),
    TERMSB(['ad libitum', 'attacca', 'rubato', 'smorzando']),
    Q(7, 'Music in context', '15', 'This melody is for flute. Look at it, then answer the questions.'),
    MEL(M('treble', 2, '3/8', g4bMel, { title: 'Vivace', ws: 44 })),
    LINES([['(a) In which key is the melody?', 'D major'], ['(b) Give the technical name of the last note.', 'tonic'], ['(c) Name the interval between the first and the last note of bar 1.', 'perfect 5th (D–A)'],
      ['(d) How many semiquavers would fill one bar?', '6'], ['(e) Name the highest note.', () => highest(g4bMel).name], ['(f) What does Vivace mean?', 'lively, quick']]),
  ]);

  // ======================= Grade 5 =======================
  const g5aMel = 'B4/q C#5/8 D5/q E5/8 | F#5/q. B4/q. | G5/q F#5/8 E5/q D5/8 | C#5/h. | / D5/q E5/8 F#5/q B5/8 | A5/q G5/8 F#5/q E5/8 | D5/q C#5/8 A#4/q C#5/8 | B4/h. |.';
  const g5aCl = 'D5/q F#5/q A5/q F#5/q | G5/h E5/h | F#5/q D5/q E5/q C#5/q | D5/w |.';
  const G5A = () => paper(P(5, 'A', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('5/4', 'q q h q | q. 8 q h'), R('7/8', '[8 8] [8 8] [8 8 8] | q q q.'), R('5/8', '[8 8 8] [8 8] | q. q')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('7/4', 'h q q h. | q q q q h q')], '(b)'),
    S('(c) Write this rhythm again in 6/8, so that it sounds the same.'),
    LINE(R('2/4', '3[8 8 8] 3[8 8 8] | 3[8 8 8] q | q q | h'), 0.55, ['(c)', ans(R('6/8', '[8 8 8] [8 8 8] | [8 8 8] q. | q. q. | h.'))]),
    Q(2, 'Pitch and transposition', '10', '(a) Name these notes in the tenor clef.'),
    ROW(['A3', 'C4', 'E4', 'D3', 'G3', 'G4'].map((p) => note('tenor', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) This melody is for clarinet in B♭, which sounds a major 2nd lower than written. Write it as it sounds (at concert pitch), with the new key signature.'),
    MEL(M('treble', 2, '4/4', g5aCl, { ws: 56 }), { ans: ['(b) A major 2nd lower, in C major:', ans(M('treble', keyMove(2, 2, 'M', -1), '4/4', transpose(g5aCl, 2, 'M', -1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { time: '4/4', ws: 56 }),
    Q(3, 'Keys and intervals', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 6), ks('tenor', -6), ks('bass', 5)], { w: 0.16, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('alto', 6), ks('treble', -6), ks('tenor', 2)], { w: 0.16, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Name each interval: its type and number (compound where it is wider than an octave).'),
    ROW([iv('treble', 'C4', 3, 'M', { c: 1, mel: 1 }), iv('bass', 'A2', 5, 'P', { c: 1 }), iv('treble', 'F#4', 7, 'd'), iv('tenor', 'D3', 4, 'A'), iv('bass', 'E2', 6, 'm', { c: 1, mel: 1 })], { w: 0.12, bw: 0.13, how: 'iv', p: '(c)' }),
    Q(4, 'Chords', '10', 'These chords are in G minor. Name each one (I, II, IV or V) and its position (a root, b first inversion, c second inversion).'),
    ROW([ch('treble', 'D4', 'maj', 0, { key: -2 }), ch('bass', 'C3', 'min', 1, { key: -2 }), ch('bass', 'A2', 'dim', 1, { key: -2 }), ch('treble', 'G4', 'min', 2, { key: -2 })], { w: 0.11, how: 'rnm' }),
    Q(5, 'Cadences', '10', '(a) Name each cadence in F major: perfect, imperfect or plagal.'),
    CAD([[['A4+C5+F5', 'F3'], ['G4+C5+E5', 'C3'], 'imperfect'], [['Bb4+D5+F5', 'Bb2'], ['A4+C5+F5', 'F2'], 'plagal'], [['G4+C5+E5', 'C3'], ['A4+C5+F5', 'F2'], 'perfect']], -1, '(a)'),
    S('(b) Choose a chord for each note marked a, b, c and d, to make a cadence at the end (write I, II, IV or V).'),
    LINE(M('treble', -1, '4/4', 'F4/q A4/q C5/q A4/q | Bb4/q G4/q A4/h | C5/q Bb4/q{a} A4/q{b} G4/q{c} | F4/w{d} |.', { ws: 56 }), 0.7, '(b) a IV (or II) · b I (Ic) · c V · d I: a perfect cadence'),
    Q(6, 'Instruments and terms', '10'),
    LINES([['(a) Which sounds an octave lower than written: double bass, viola or flute?', 'double bass'], ['(b) Name a brass instrument that transposes, and its key.', 'horn in F (or trumpet in B♭)'], ['(c) Name an orchestral instrument that reads the tenor clef.', 'bassoon (or cello, trombone)'], ['(d) Name the voices of a choir, from the highest to the lowest.', 'soprano, alto, tenor, bass']]),
    TERMSB(['lent', 'vif', 'doux', 'très', 'langsam', 'lebhaft', 'ruhig', 'mässig']),
    Q(7, 'Music in context', '15', 'This melody is for violin. Look at it, then answer the questions.'),
    MEL(M('treble', 2, '6/8', g5aMel, { title: 'Andantino', ws: 56 })),
    LINES([['(a) In which key is the melody?', 'B minor'], ['(b) Name the interval between the lowest and the highest note.', () => 'minor 9th (compound minor 2nd), ' + lowest(g5aMel).name + '–' + highest(g5aMel).name], ['(c) Bar 4 ends the first phrase. Which cadence would suit it?', 'imperfect (on V, F♯ major)'],
      ['(d) Give the technical name of A♯ in bar 7.', 'leading note'], ['(e) Apart from bar 1, which bars have its rhythm?', () => barsSay(sameRhythm(g5aMel, 1))], ['(f) What does Andantino mean?', 'a little faster than andante']]),
  ]);
  const g5bMel = 'Eb3/q G3/q Bb3/q Eb4/q | D4/h. C4/q | Bb3/q Ab3/q G3/q F3/q | G3/w | / Ab3/q C4/q Eb4/q C4/q | Bb3/q G3/q Eb3/q G3/q | F3/q Ab3/q D3/q F3/q | Eb3/w |.';
  const g5bHn = 'G4/q C5/q E5/q C5/q | D5/h G4/h | A4/q B4/q C5/q D5/q | C5/w |.';
  const G5B = () => paper(P(5, 'B', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('5/8', '[8 8] [8 8 8] | q q.'), R('7/4', 'w h. | h h h q'), R('6/4', 'h. h. | h. q q q')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('5/4', 'q q q h | h. q q | h. h')], '(b)'),
    S('(c) Write this rhythm again in 9/8, so that it sounds the same.'),
    LINE(R('3/4', '3[8 8 8] 3[8 8 8] 3[8 8 8] | q q q | h q | h.'), 0.55, ['(c)', ans(R('9/8', '[8 8 8] [8 8 8] [8 8 8] | q. q. q. | h. q. | h. q.'))]),
    Q(2, 'Pitch and transposition', '10', '(a) Name these notes in the tenor clef.'),
    ROW(['B3', 'F3', 'D4', 'G4', 'E3', 'C3'].map((p) => note('tenor', p)), { w: 0.08, how: 'name', p: '(a)' }),
    S('(b) This melody is for horn in F, which sounds a perfect 5th lower than written. Write it at concert pitch, with the key signature of F major.'),
    MEL(M('treble', 0, '4/4', g5bHn, { ws: 56 }), { ans: ['(b) A perfect 5th lower:', ans(M('treble', keyMove(0, 5, 'P', -1), '4/4', transpose(g5bHn, 5, 'P', -1), { ws: 56 }), 0.7)] }),
    BLANK('treble', ['', '', '', ''], { key: -1, time: '4/4', ws: 56 }),
    Q(3, 'Keys and intervals', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('bass', 6), ks('alto', -6), ks('tenor', 5)], { w: 0.16, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name the minor key of each key signature.'),
    ROW([ks('treble', 6), ks('bass', -6), ks('tenor', -5)], { w: 0.16, bw: 0.16, span: 0.7, how: 'min', p: '(b)' }),
    S('(c) Name each interval: its type and number.'),
    ROW([iv('treble', 'E4', 6, 'M', { c: 1, mel: 1 }), iv('bass', 'G2', 4, 'P', { c: 1 }), iv('alto', 'C4', 5, 'A'), iv('tenor', 'D3', 3, 'm', { c: 1 }), iv('treble', 'B4', 7, 'd', { mel: 1 }), iv('bass', 'Bb2', 6, 'A')], { w: 0.11, bw: 0.12, how: 'iv', p: '(c)' }),
    Q(4, 'Chords', '10', 'These chords are in A major. Name each one (I, II, IV or V) and its position (a, b or c).'),
    ROW([ch('treble', 'A4', 'maj', 1, { key: 3 }), ch('bass', 'B2', 'min', 1, { key: 3 }), ch('bass', 'D3', 'maj', 0, { key: 3 }), ch('treble', 'E4', 'maj', 2, { key: 3 })], { w: 0.12, how: 'rn' }),
    Q(5, 'Cadences', '10', '(a) Name each cadence in D major: perfect, imperfect or plagal.'),
    CAD([[['B4+D5+G5', 'G2'], ['A4+D5+F#5', 'D3'], 'plagal'], [['A4+C#5+E5', 'A2'], ['A4+D5+F#5', 'D3'], 'perfect'], [['A4+D5+F#5', 'D3'], ['A4+C#5+E5', 'A2'], 'imperfect']], 2, '(a)'),
    S('(b) Choose a chord for each note marked a, b, c and d, to make a cadence at the end (write I, II, IV or V).'),
    LINE(M('treble', 2, '4/4', 'A4/q F#4/q D4/q F#4/q | G4/q B4/q A4/h | G4/q B4/q{a} A4/q{b} E4/q{c} | D4/w{d} |.', { ws: 56 }), 0.7, '(b) a IV (or II) · b I (Ic) · c V · d I: a perfect cadence'),
    Q(6, 'Instruments and terms', '10'),
    LINES([['(a) Which of these is played with a single reed: oboe, clarinet or bassoon?', 'clarinet'], ['(b) In which clef does the viola mostly read?', 'alto'], ['(c) Which of these is not a woodwind instrument: piccolo, cor anglais, cornet?', 'cornet'], ['(d) Name the ornament that moves quickly between the written note and the note above.', 'trill']]),
    TERMSB(['cédez', 'retenu', 'modéré', 'sans', 'sehr', 'zart', 'etwas', 'mit Ausdruck']),
    Q(7, 'Music in context', '15', 'This melody is for cello. Look at it, then answer the questions.'),
    MEL(M('tenor', -3, '4/4', g5bMel, { title: 'Lento', ws: 58 })),
    LINES([['(a) Name the clef.', 'tenor clef'], ['(b) In which key is the melody?', 'E♭ major'], ['(c) Name the interval between the first and the last note of bar 1.', 'perfect octave'],
      ['(d) Give the technical name of the first note of bar 2.', 'leading note (D)'], ['(e) Write the letter names of the dominant triad of this key.', 'B♭ D F'], ['(f) Name the lowest note.', () => lowest(g5bMel).name]]),
  ]);

  // ======================= Grade 6 =======================
  // four-part harmony, each voice a melody (S A T B); shown as an exercise (some voices left out)
  // and as the answer in open score
  const SATBex = (name, key, time, v, chords) => { SATB[name] = { key, time, ...v, chords }; return v; };
  const g6fig = SATBex('g6-figured', 1, '4/4', {
    S: 'D5/q E5/q D5/q B4/q | C5/q B4/q A4/q B4/q |.', A: 'G4/q G4/q F#4/q G4/q | E4/q D4/q D4/q D4/q |.',
    T: 'B3/q C4/q A3/q G3/q | G3/q G3/q F#3/q G3/q |.', B: 'G2/q C3/q D3/q E3/q | C3/q D3/q{6,4} D3/q{5,3} G2/q |.' },
  ['I', 'IV', 'V', 'VI', 'IV', 'Ic', 'V', 'I']);
  // (the tenor in the treble clef with the little 8 under it, which sounds an octave lower than the
  // treble clef: its notes are given as they sound)
  const tenorPart = (s) => ({ name: 'Tenor', clef: 'treble8', s });
  const openScore = (v) => [{ name: 'Soprano', clef: 'treble', s: v.S }, { name: 'Alto', clef: 'treble', s: v.A }, tenorPart(v.T), { name: 'Bass', clef: 'bass', s: v.B }];
  const blankLike = (s) => s.replace(/[A-G][#b]*\d(\+[A-G][#b]*\d)*\//g, 'x/').replace(/\{[^}]*\}/g, '');
  const SCOREANS = (v, key, time, ws, txt) => [txt, SCORE(openScore(v), { key, time, ws, x: 0.2, w: 0.7 })];
  const g6melo = 'C5/q A4/8 F4/q A4/8 | Bb4/q. G4/q. | A4/q C5/8 F5/q E5/8 | D5/q. C5/q. | D5/q B4/8 G4/q B4/8 | C5/q. r/q. | Bb4/q G4/8 E4/q G4/8 | F4/h. |.';
  const g6rh = 'D5/h B4/q G4/q | C5/q E5/q D5/q C5/q | B4/q A4/q G4/q F#4/q | A4/w | / B4/h D5/q B4/q | C#5/q E5/q D5/q C#5/q | B4/q G4/q A4/h | D5/w |.';
  const g6lh = 'G2+B2+D3/h G2+B2+D3/h | C3+E3+G3/h{A} D3+F#3+A3/h{B} | G2+B2+D3/h E3+G3+B3/h{C} | D3+F#3+A3/w | / G2+B2+D3/h E3+G3+B3/h | A2+C#3+E3/h{D} D3+F#3+A3/h | G2+B2+D3/h A2+C#3+E3/h | D3+F#3+A3/w |.';
  const G6A = () => paper(P(6, 'A', '3 hours', 100), [
    Q(1, 'Figured bass', '20', 'Add the soprano, alto and tenor parts above this figured bass, for four voices. (A root-position chord has no figures.)'),
    SCORE([{ name: 'S & A', clef: 'treble', s: blankLike(g6fig.S) }, { name: 'T & B', clef: 'bass', s: stemsDown(g6fig.B) }], { key: 1, time: '4/4', ws: 44, x: 0.2, w: 0.6, ans: SCOREANS(g6fig, 1, '4/4', 44, 'One good answer (I IV V VI | IV Ic V I), in open score:') }),
    Q(2, 'Chords for a melody', '15', 'Choose a chord for each note marked a to i: write its Roman numeral (I, II, IV, V, VI) under it. End with a perfect cadence.'),
    LINE(M('treble', 2, '3/4', 'D5/q{a} C#5/q{b} B4/q{c} | A4/q{d} G4/q{e} F#4/q{f} | G4/q{g} E4/q{h} C#4/q{i} | D4/h. |.', { ws: 50 }), 0.72, 'a I · b V · c VI (or IV) · d I (or V) · e IV · f I (or VI) · g IV (or II) · h II (or V) · i V · then I'),
    Q(3, 'Composing a melody', '20', 'Continue this opening to make a melody of eight bars for violin or flute. Modulate to the dominant (C major) in bar 6 and come home to F major at the end. Add phrasing and dynamics.'),
    LINE(M('treble', -1, '6/8', 'C5/q A4/8 F4/q A4/8 | Bb4/q. G4/q. | ' + emptyBars('6/8', 2) + ' | / ' + emptyBars('6/8', 4) + ' |.', { ws: 64 }), 0.8, ['A model melody (other good answers are possible):', ans(M('treble', -1, '6/8', g6melo, { ws: 90 }), 0.85)]),
    Q(4, 'A piece to look at', '30', 'Look at this piece for piano, then answer the questions below.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: g6rh, title: 'Andante' }, { name: '', clef: 'bass', s: g6lh }], { key: 1, time: '4/4', ws: 70, x: 0.14, w: 0.79 })),
    LINES([['(a) Name chords A, B and C in G major (I, II, IV, V or VI).', 'A IV · B V · C VI'], ['(b) Which cadence ends bar 4?', 'imperfect (I–V, on D major)'], ['(c) What kind of note is the A in the right hand, bar 3?', 'a passing note'],
      ['(d) To which key does the music turn in bars 6–8?', 'D major, the dominant'], ['(e) Which note shows that it has turned?', 'C♯'], ['(f) Name chord D in the new key.', 'V (A major)'], ['(g) Which cadence ends the piece?', 'perfect, in D major (IV–V–I)']], { qw: 0.55 }),
    Q(5, 'Chords and terms', '15', '(a) Write these chords for four voices, with key signatures, in minims.'),
    BLANK('treble', ['Ib of B♭ major', 'V7 in E minor', 'IIb in A major'], { ws: 66, gap: -0.01 }), BLANK('bass', ['', '', ''], { ws: 66 }),
    withAns(TEXT('(b) What do these mean: sotto voce · una corda · con sordino · attacca?'), '(a) Ib of B♭ major: D in the bass, then B♭, F, B♭ · V7 in E minor: B D♯ F♯ A · IIb in A major: D in the bass, then B, F♯, D\n(b) sotto voce: very quietly · una corda: with the soft pedal · con sordino: with a mute · attacca: go straight on'),
    WRITE(2),
  ]);

  // ======================= Grade 7 =======================
  const g7fig = SATBex('g7-figured', 0, '4/4', {
    S: 'C5/q D5/q D5/q C5/q | D5/q C5/q B4/q C5/q |.', A: 'E4/q F4/q E4/q A4/q | F4/q E4/q E4/q E4/q |.',
    T: 'A3/q A3/q G#3/q A3/q | B3/q A3/q G#3/q A3/q |.', B: 'A2/q D3/q E3/q{7,♯} F3/q | D3/q{6} E3/q{6,4} E3/q{5,♯} A2/q |.' },
  ['i', 'iv', 'V7', 'VI', 'IIb', 'Ic', 'V', 'i']);
  const g7cho = SATBex('g7-chorale', 1, '4/4', {
    S: 'B4/q C5/q D5/q E5/q | D5/q C5/q B4/h |.', A: 'G4/q G4/q G4/q G4/q | G4/q F#4/q G4/h |.',
    T: 'D4/q E4/q D4/q C4/q | B3/q A3/q G3/h |.', B: 'G2/q C3/q B2/q C3/q | D3/q D3/q G2/h |.' },
  ['I', 'IV', 'Ib', 'IV', 'Ic', 'V7', 'I']);
  const g7melo = 'D3/q F3/q A3/q | D4/h C#4/q | Bb3/q G3/q E3/q | F3/h. | A3/q Bb3/q C4/q | D4/q Bb3/q G3/q | A3/q E3/q C#3/q | D3/h. |.';
  const g7rh = 'E4+G4+C5/h F4+A4+C5/h | F4+Ab4+B4/h E4+G4+C5/h | E4+A4+C5/h D4+A4+C5/h | D4+G4+B4/h D4+F4+B4/h | / C4+E4+C5/h C4+E4+Bb4/h | C4+F4+A4/h C4+F#4+A4/h | B3+F4+G4/w | C4+E4+G4/w |.';
  const g7lh = 'C3/h F2/h | D3/h{A} C3/h | A2/h F2/h{B} | G2/h G2/h | / C3/h C3/h{C} | F2/h D3/h{D} | G2/w | C3/w |.';
  const G7A = () => paper(P(7, 'A', '3 hours', 100), [
    Q(1, 'Figured bass', '20', 'Add the soprano, alto and tenor parts above this figured bass in A minor. (♯ under a note: its chord has a raised third.)'),
    SCORE([{ name: 'S & A', clef: 'treble', s: blankLike(g7fig.S) }, { name: 'T & B', clef: 'bass', s: stemsDown(g7fig.B) }], { key: 0, time: '4/4', ws: 44, x: 0.2, w: 0.6, ans: SCOREANS(g7fig, 0, '4/4', 44, 'One good answer (i iv V7 VI | IIb Ic V i), in open score:') }),
    Q(2, 'Harmonising a melody', '20', 'Add alto, tenor and bass parts below this melody (a phrase of a hymn in G major). End with a perfect cadence.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: stemsUp(g7cho.S) }, { name: 'T & B', clef: 'bass', s: blankLike(g7cho.B) }], { key: 1, time: '4/4', ws: 40, x: 0.2, w: 0.6, ans: SCOREANS(g7cho, 1, '4/4', 40, 'One good answer (I IV Ib IV | Ic V7 I), in open score:') }),
    Q(3, 'Composing a melody', '20', 'Continue this opening to make a melody of eight bars for cello. Turn to the relative major (F major) at bar 4 and come home to D minor at the end. Add phrasing, dynamics and a tempo.'),
    LINE(M('bass', -1, '3/4', 'D3/q F3/q A3/q | D4/h C#4/q | ' + emptyBars('3/4', 2) + ' | / ' + emptyBars('3/4', 4) + ' |.', { ws: 60 }), 0.8, ['A model melody:', ans(M('bass', -1, '3/4', g7melo, { ws: 90 }), 0.85)]),
    Q(4, 'A piece to look at', '25', 'Look at this chorale for piano, then answer the questions below.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: g7rh, title: 'Lento' }, { name: '', clef: 'bass', s: g7lh }], { key: 0, time: '4/4', ws: 62, x: 0.14, w: 0.79 })),
    LINES([['(a) Name chord A (its notes are B D F A♭).', 'diminished 7th on the leading note, in first inversion (VIIb7, borrowed from C minor)'], ['(b) Name chord B.', 'II7b, the supertonic 7th in first inversion'], ['(c) Name chord C.', 'V7 of IV: the dominant 7th of F major (C E G B♭)'],
      ['(d) Name chord D.', 'V7 of V: the dominant 7th of G major (D F♯ A C)'], ['(e) Name the chromatic notes in bars 5–6.', 'B♭ and F♯'], ['(f) Which cadence ends the piece?', 'perfect (V7–I)'], ['(g) In bar 4 the 7th of chord V appears. How does it move next?', 'it falls a step, F to E']], { qw: 0.55 }),
    Q(5, 'Questions', '15'),
    LINES([['(a) Write the notes of V7d in D minor, from the bass up.', 'G, A, C♯, E (the 7th, G, in the bass)'], ['(b) Write the notes of the diminished 7th on C♯.', 'C♯ E G B♭'], ['(c) A melody for clarinet in A sounds a minor 3rd lower. Written in C major, in which key does it sound?', 'A major'],
      ['(d) Name the sections of a movement in sonata form.', 'exposition, development, recapitulation (and often a coda)'], ['(e) What is a tierce de Picardie?', 'a major tonic chord ending a piece in a minor key']], { qw: 0.5 }),
  ]);

  // ======================= Grade 8 =======================
  const g8 = SATBex('g8-chorale', 1, '4/4', {
    S: 'B4/q A4/q B4/q C5/q | B4/h A4/h | B4/q B4/q C#5/q D5/q | B4/q A4/q A4/h |.',
    A: 'G4/q D4/q D4/q E4/q | D4/h D4/h | D4/q E4/q E4/q F#4/q | D4/q C#4/q D4/h |.',
    T: 'D4/q A3/q G3/q G3/q | G3/h F#3/h | G3/q G3/q A3/q A3/q | G3/q G3/q F#3/h |.',
    B: 'G2/q F#2/q{6} G2/q C3/q | D3/h{6,4} D3/h{5,3} | G2/q E3/q A2/q{♯} D3/q | G2/q A2/q{7,♯} D3/h |.' },
  ['I', 'Vb', 'I', 'IV', 'Ic', 'V', 'I(=IV of D)', 'VI(=II of D)', 'V of D', 'I of D', 'IV', 'V7', 'I']);
  const g8rh = 'A4+C5+E5/h A4+D5+F5/h | G#4+B4+E5/h A4+C5+E5/h | A4+C5+F5/h Bb4+D5+F5/h | A4+C5+E5/h G#4+B4+E5/h | / A4+C5+E5/h A4+D5+F5/h | A4+C5+D#5/h A4+C5+E5/h | G#4+B4+D5/w | A4+C5/w |.';
  const g8lh = 'A2/h D3/h{A} | E3/h A2/h | F2/h D3/h{B} | E3/h{C} E3/h | / A2/h F2/h | F2/h{D} E2/h | E2/w{E} | A2/w |.';
  const ROW12 = ['B3', 'Bb3', 'D4', 'Eb4', 'G4', 'F#4', 'Ab4', 'E4', 'F4', 'C4', 'C#4', 'A4'];
  // the inversion of a row (each interval turned upside down, from the same first note), spelled
  // with the plainest names, and its retrograde
  const PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const midi = (p) => { const n = N(p); return 12 * (n.o + 1) + [0, 2, 4, 5, 7, 9, 11][n.L] + n.a; };
  const pname = (m) => PC[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const inv12 = () => { const m0 = midi(ROW12[0]); let out = []; ROW12.forEach((p) => { let m = m0 - (midi(p) - m0); while (m < 58) m += 12; while (m > 72) m -= 12; out.push(pname(m)); }); return out; };
  const G8A = () => paper(P(8, 'A', '3 hours', 100), [
    Q(1, 'Harmonising a chorale', '25', 'Add alto, tenor and bass parts below this melody, in the style of a four-part chorale. The first phrase ends with an imperfect cadence; the second turns to the dominant and ends with a perfect cadence there.'),
    SCORE([{ name: 'S & A', clef: 'treble', s: stemsUp(g8.S) }, { name: 'T & B', clef: 'bass', s: blankLike(g8.B) }], { key: 1, time: '4/4', ws: 66, x: 0.2, w: 0.72,
      ans: SCOREANS({ S: g8.S, A: g8.A, T: g8.T, B: g8.B }, 1, '4/4', 66, 'One good answer: I Vb I IV | Ic V ‖ I VI V I (in D) | IV V7 I (in D), in open score:') }),
    Q(2, 'A piece to look at', '25', 'Look at this piece for piano in A minor, then answer the questions below.'),
    keep(SCORE([{ name: 'Piano', clef: 'treble', s: g8rh, title: 'Adagio' }, { name: '', clef: 'bass', s: g8lh }], { key: 0, time: '4/4', ws: 62, x: 0.14, w: 0.79 })),
    LINES([['(a) Name chord A.', 'IV (iv): D minor, root position'], ['(b) Name chord B.', 'the Neapolitan 6th: B♭ major in first inversion (D F B♭)'], ['(c) Name chord C.', 'Ic, the cadential 6/4'],
      ['(d) Name chord D.', 'a German augmented 6th (F A C D♯)'], ['(e) Name the interval between the bass and the top note of chord D.', 'augmented 6th (compound: F–D♯)'], ['(f) Which cadences end bars 4 and 8?', 'bar 4 imperfect (Ic–V) · bar 8 perfect (V7–i)'], ['(g) In chord D, where does the D♯ go next?', 'up a step, to E']], { qw: 0.55 }),
    Q(3, 'A twelve-note row', '15', 'This is a twelve-note row. (a) Write it backwards (its retrograde). (b) Write its inversion, starting on B, each interval turned the other way.'),
    LINE(M('treble', null, null, ROW12.map((p) => p + '/w').join(' ') + ' |.', { ws: 84 }), 0.82,
      () => ['(a) The retrograde:', ans(M('treble', null, null, ROW12.slice().reverse().map((p) => p + '/w').join(' ') + ' |.', { ws: 84 }), 0.82), '(b) The inversion (in any octave):', ans(M('treble', null, null, inv12().map((p) => p + '/w').join(' ') + ' |.', { ws: 84 }), 0.82)]),
    BLANK('treble', Array(12).fill(''), { ws: 110 }), BLANK('treble', Array(12).fill(''), { ws: 110 }),
    Q(4, 'Composing', '20', 'Write a melody of 12 to 16 bars for oboe or violin, in a minor key of your choice, that turns to the relative major in the middle and comes home at the end. Mark the tempo, phrasing and dynamics.'),
    BLANK('treble', Array(4).fill(''), { ws: 70 }), BLANK('treble', Array(4).fill(''), { ws: 70 }), BLANK('treble', Array(4).fill(''), { ws: 70 }),
    withAns(TEXT('Marks for: a clear shape in phrases, a turn to the relative major and back, a good climax, and writing that suits the instrument.'), 'Answers will vary. Look for: phrases that balance (question and answer), the relative major reached by its dominant, a high point about two thirds of the way through, a range and markings that suit the instrument.'),
    Q(5, 'Questions', '15'),
    LINES([['(a) A cor anglais sounds a perfect 5th lower than written. Written in A major, in which key does it sound?', 'D major'], ['(b) Which chord is the Neapolitan 6th in E minor?', 'F major in first inversion (A C F)'], ['(c) Name the three augmented 6th chords.', 'Italian, French and German'],
      ['(d) What do these mean: col legno · sul ponticello · divisi?', 'with the wood of the bow · bow near the bridge · divided between the players'], ['(e) Name a Romantic composer who wrote nocturnes for piano.', 'Chopin (or Field, Fauré)']], { qw: 0.55 }),
  ]);

  // ======================= the third paper of Grades 1, 3 and 5 (the papers made first) =======================
  const g1cMel = 'D4/q G4/q A4/q | B4/h A4/q | G4/q E4/q F#4/q | G4/h. |.';
  const G1C = () => paper(P(1, 'C', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('3/4', 'q q q | h q | [8 8] q q | h.'), R('2/4', '[8 8] q | q q | h'), R('4/4', 'q [8 8] h | w')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('4/4', 'h q q | q. 8 h | w'), R('3/4', 'q q [8 8] | h. | q h')], '(b)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW(['G4', 'E5', 'C4', 'A4', 'F5'].map((p) => note('treble', p)), { w: 0.08, how: 'name', p: '(a) treble clef:' }),
    ROW(['F3', 'C3', 'A2', 'G3', 'E2'].map((p) => note('bass', p)), { w: 0.08, how: 'name', p: '(a) bass clef:' }),
    S('(b) Write each note named as a semibreve (whole note).'),
    BLANK('treble', ['D', 'B', 'F', 'A'], { ans: ['(b) In either octave, for example:', ans(M('treble', null, null, 'D5/w | B4/w | F4/w | A4/w |.', { ws: 60 }), 0.5)] }),
    Q(3, 'Keys and scales', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 1), ks('bass', 2), ks('treble', -1)], { w: 0.13, bw: 0.16, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Write one octave of the scale of G major going up, in the bass clef, with its key signature.'),
    BLANK('bass', Array(8).fill(''), { ans: ['(b)', ans(scaleEx({ L: 4, o: 2, dir: 'up', clef: 'bass' }), 0.7)] }),
    Q(4, 'Intervals', '10', 'Give the number of each interval above the key note (2nd, 3rd, 4th …).'),
    ROW([iv('treble', 'C4', 3, 'M'), iv('treble', 'G4', 5, 'P', { mel: 1 }), iv('bass', 'F2', 4, 'P'), iv('treble', 'D4', 6, 'M', { mel: 1 }), iv('bass', 'C3', 7, 'M')], { w: 0.11, how: 'num' }),
    Q(5, 'Tonic triads', '10', 'Name the key of each tonic triad.'),
    ROW([ch('treble', 'G4', 'maj'), ch('bass', 'F2', 'maj'), ch('treble', 'D4', 'maj'), ch('bass', 'C3', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic' }),
    Q(6, 'Terms and signs', '10', 'What do these words and signs mean?'),
    TERMSB(['Allegro', 'Andante', 'Lento', 'cresc.', 'dim.', 'staccato', 'legato', 'mf', 'pp', 'rit.']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 1, '3/4', g1cMel, { ws: 46 }), { w: 0.6 }),
    LINES([['(a) In which key is the melody?', 'G major'], ['(b) How many crotchet beats are in each bar?', '3'], ['(c) Name the highest note.', () => highest(g1cMel).name], ['(d) In which bar is there a dotted note?', 'bar 4']]),
  ]);
  const g3cMel = 'A4/q B4/8 A4/q. | F#4/q G4/8 A4/q F#4/8 | [E4/8 F#4/8 G4/8] A4/q. | D4/h. |.';
  const g3cOct = 'E5/q D5/q C5/h | D5/q E5/q F5/h | E5/q D5/q C5/q B4/q | C5/w |.';
  const G3C = () => paper(P(3, 'C', '1½ hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('6/8', '[8 8 8] q. | q 8 q.'), R('9/8', 'q. q. q. | [8 8 8] q 8 q.'), R('12/8', 'q. [8 8 8] q. q 8 | h. h.')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('6/8', 'q 8 q 8 | q. [8 8 8] | h.')], '(b)'),
    Q(2, 'Pitch', '10', '(a) Name these notes.'),
    ROW([note('treble', 'A5'), note('treble', 'C6'), note('treble', 'B3'), note('treble', 'G5'), note('bass', 'C4'), note('bass', 'E4'), note('bass', 'C2')], { w: 0.08, bw: 0.08, how: 'name', p: '(a)' }),
    S('(b) Write this melody an octave lower, in the bass clef.'),
    MEL(M('treble', 0, '4/4', g3cOct, { ws: 54 }), { ans: ['(b)', ans(M('bass', 0, '4/4', octave(g3cOct, -1), { ws: 54 }), 0.7)] }),
    BLANK('bass', ['', '', '', ''], { time: '4/4', ws: 54 }),
    Q(3, 'Keys and scales', '10', '(a) Name the minor key of each key signature.'),
    ROW([ks('treble', -3), ks('bass', 4), ks('treble', -4), ks('bass', 3)], { w: 0.13, bw: 0.14, how: 'min', p: '(a)' }),
    S('(b) Write one octave of the harmonic minor scale of B, going down, with its key signature.'),
    BLANK('treble', Array(8).fill(''), { ans: ['(b)', ans(scaleEx({ L: 6, o: 4, type: 'harmonic', dir: 'down', clef: 'treble' }), 0.72)] }),
    Q(4, 'Intervals', '10', 'Give the type and number of each interval above the key note (major 3rd, perfect 5th …).'),
    ROW([iv('treble', 'E4', 3, 'M'), iv('treble', 'Ab4', 6, 'M'), iv('bass', 'C3', 3, 'm'), iv('bass', 'B2', 6, 'm', { mel: 1 }), iv('treble', 'C#4', 7, 'M')], { w: 0.11, bw: 0.11, how: 'iv' }),
    Q(5, 'Tonic triads', '10', 'Name the key of each tonic triad (major or minor).'),
    ROW([ch('bass', 'G2', 'min'), ch('treble', 'B4', 'min'), ch('treble', 'F4', 'min'), ch('bass', 'E3', 'maj')], { w: 0.09, bw: 0.12, how: 'tonic' }),
    Q(6, 'Terms and signs', '10', 'What do these words mean?'),
    TERMSB(['con moto', 'sostenuto', 'sempre', 'poco a poco', 'tenuto', 'sfz', 'meno mosso', 'più mosso', 'allargando', 'simile']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', 2, '6/8', g3cMel, { ws: 46 }), { w: 0.6 }),
    LINES([['(a) How many dotted-crotchet beats are in each bar?', '2'], ['(b) Name the key of the melody.', 'D major'], ['(c) Name the interval between the first two notes.', 'major 2nd (A–B)'], ['(d) In which bar is the lowest note?', () => barsSay(lowest(g3cMel).bars)]]),
  ]);
  const g5cMel = 'Bb4/q D5/q F5/q D5/q | Eb5/h. D5/q | C5/q [Bb4/8 C5/8] D5/q C5/q | Bb4/w |.';
  const g5cFl = 'F4/q A4/q C5/q | Bb4/h A4/q | G4/q C5/q E4/q | F4/h. |.';
  const G5C = () => paper(P(5, 'C', '2 hours', 75), [
    Q(1, 'Rhythm', '10', '(a) Add the time signature at the start of each rhythm.'),
    TIMES([R('5/4', '[8 8] q h q | q. 8 h q'), R('7/8', '[8 8] [8 8 8] [8 8] | q. q q'), R('3/4', '3[8 8 8] q q | h 3[8 8 8]')], '(a)'),
    S('(b) Add the missing bar lines.'),
    BARLINES([R('5/8', '[8 8] [8 8 8] | q q. | [8 8 8] [8 8]')], '(b)'),
    Q(2, 'Pitch and transposition', '10', '(a) Name these notes in the alto and tenor clefs.'),
    ROW([note('alto', 'G4'), note('alto', 'B3'), note('alto', 'E4'), note('tenor', 'D4'), note('tenor', 'A3'), note('tenor', 'F4'), note('tenor', 'C4')], { w: 0.08, bw: 0.08, how: 'name', p: '(a)' }),
    S('(b) This melody is for the flute. Write it for clarinet in B♭, a major 2nd higher, with the new key signature.'),
    MEL(M('treble', -1, '3/4', g5cFl, { ws: 46 }), { ans: ['(b) A major 2nd higher, in G major:', ans(M('treble', keyMove(-1, 2, 'M', 1), '3/4', transpose(g5cFl, 2, 'M', 1), { ws: 46 }), 0.6)] }),
    BLANK('treble', ['', '', '', ''], { time: '3/4', ws: 46 }),
    Q(3, 'Keys and intervals', '10', '(a) Name the major key of each key signature.'),
    ROW([ks('treble', 6), ks('bass', -6), ks('alto', 5)], { w: 0.15, bw: 0.15, span: 0.7, how: 'maj', p: '(a)' }),
    S('(b) Name each interval: its type and number (compound where it is wider than an octave).'),
    ROW([iv('treble', 'E4', 4, 'A'), iv('treble', 'F4', 5, 'd'), iv('bass', 'G#2', 7, 'd'), iv('bass', 'Bb2', 7, 'm', { mel: 1 }), iv('treble', 'D4', 3, 'M', { c: 1, mel: 1 })], { w: 0.11, bw: 0.11, how: 'iv', p: '(b)' }),
    Q(4, 'Chords', '10', 'In D major: name each chord I, II, IV or V, and its position (a root, b first inversion, c second inversion).'),
    ROW([ch('treble', 'A4', 'maj', 0, { key: 2 }), ch('treble', 'G4', 'maj', 1, { key: 2 }), ch('bass', 'E3', 'min', 0, { key: 2 }), ch('bass', 'D3', 'maj', 2, { key: 2 })], { w: 0.11, how: 'rn' }),
    Q(5, 'Cadences', '10', 'In C major: name each cadence (perfect, imperfect or plagal).'),
    CAD([[['G4+C5+E5', 'C3'], ['G4+B4+D5', 'G2'], 'imperfect'], [['G4+B4+D5', 'G2'], ['G4+C5+E5', 'C3'], 'perfect'], [['A4+C5+F5', 'F2'], ['G4+C5+E5', 'C3'], 'plagal']], 0, ''),
    Q(6, 'Instruments and terms', '10'),
    LINES([['(a) Which string instrument reads the alto clef?', 'viola'], ['(b) Name a woodwind instrument that reads the bass clef.', 'bassoon'], ['(c) Which sounds an octave lower than written: viola, double bass or flute?', 'double bass']]),
    TERMSB(['morendo', 'giocoso', 'leggiero', 'stringendo', 'tranquillo', 'senza']),
    Q(7, 'Music in context', '15', 'Look at this melody, then answer the questions.'),
    MEL(M('treble', -2, '4/4', g5cMel, { ws: 54 }), { w: 0.7 }),
    LINES([['(a) Name the key.', 'B♭ major'], ['(b) Name the interval between the first two notes.', 'major 3rd (B♭–D)'], ['(c) Write the notes of the dominant triad of this key.', 'F A C']]),
  ]);

  return [
    mk('th-g1a', 1, 'A', 'Grade 1 · theory paper A', G1A), mk('th-g1b', 1, 'B', 'Grade 1 · theory paper B', G1B),
    mk('th-g2a', 2, 'A', 'Grade 2 · theory paper A', G2A), mk('th-g2b', 2, 'B', 'Grade 2 · theory paper B', G2B),
    mk('th-g3a', 3, 'A', 'Grade 3 · theory paper A', G3A), mk('th-g3b', 3, 'B', 'Grade 3 · theory paper B', G3B),
    mk('th-g4a', 4, 'A', 'Grade 4 · theory paper A', G4A), mk('th-g4b', 4, 'B', 'Grade 4 · theory paper B', G4B),
    mk('th-g5a', 5, 'A', 'Grade 5 · theory paper A', G5A), mk('th-g5b', 5, 'B', 'Grade 5 · theory paper B', G5B),
    mk('th-paper1', 1, 'C', 'Grade 1 · theory paper C', G1C), mk('th-paper3', 3, 'C', 'Grade 3 · theory paper C', G3C), mk('th-paper5', 5, 'C', 'Grade 5 · theory paper C', G5C),
    mk('th-g6a', 6, 'A', 'Grade 6 · theory paper', G6A), mk('th-g7a', 7, 'A', 'Grade 7 · theory paper', G7A), mk('th-g8a', 8, 'A', 'Grade 8 · theory paper', G8A),
  ];
}
