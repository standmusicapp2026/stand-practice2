// Arranging: a score (piano, orchestra, anything) written again for another ensemble, the way an
// arranger does it by hand:
//  - the tune (the top line, or the part the person names) goes to the first instrument, in the
//    octave where it sits best for it, whole phrases moved together, never note by note;
//  - the bass (the lowest line, with broken-chord figures of a left hand read as the one bass note
//    they stand for) goes to the lowest instrument;
//  - the instruments between fill in the harmony: the notes of the chord that are missing first,
//    each moving as little as it can, no crossing, no unisons with the tune, sensible spacing, and
//    no parallel fifths or octaves with the outer voices where another note will do;
//  - every note inside what the instrument plays comfortably; transposing instruments written in
//    their own key (the score is kept at concert pitch, as everywhere in Compose);
//  - cello, bassoon, trombone and viola get tenor or treble clef where their line sits high.
// The result is a new score: same title, time, key, tempo, repeats and endings, dynamics, the tune's
// articulations, slurs and words.
import { INST } from './instruments.js';
import * as M from './model.js';

const T = (x) => (globalThis.__tr ? globalThis.__tr(x) : x);
const WHOLE_ = 1920;

// Roles: 'mel' the tune, 'in' a voice of the harmony, 'bass' the bass, 'bass8' the bass an octave
// lower (double bass with the cellos), 'pno' a piano that accompanies (harmony in the right hand,
// bass in the left), 'solo' a piano that plays everything (tune and harmony in the right hand).
export const ARRANGE_FOR = [
  { id: 'stringquartet', name: 'String Quartet', group: 'Strings', insts: ['violin', 'violin', 'viola', 'cello'], roles: ['mel', 'in', 'in', 'bass'] },
  { id: 'stringtrio', name: 'String Trio', group: 'Strings', insts: ['violin', 'viola', 'cello'], roles: ['mel', 'in', 'bass'] },
  { id: 'stringquintet', name: 'String Quintet', group: 'Strings', insts: ['violin', 'violin', 'viola', 'viola', 'cello'], roles: ['mel', 'in', 'in', 'in', 'bass'] },
  { id: 'stringorch', name: 'String Orchestra', group: 'Strings', insts: ['violin1', 'violin2', 'violas', 'cellos', 'contrabasses'], roles: ['mel', 'in', 'in', 'bass', 'bass8'] },
  { id: 'cellos2', name: 'Two Cellos', group: 'Cellos', insts: ['cello', 'cello'], roles: ['mel', 'bass'] },
  { id: 'cellos3', name: 'Three Cellos', group: 'Cellos', insts: ['cello', 'cello', 'cello'], roles: ['mel', 'in', 'bass'] },
  { id: 'cellos4', name: 'Four Cellos', group: 'Cellos', insts: ['cello', 'cello', 'cello', 'cello'], roles: ['mel', 'in', 'in', 'bass'] },
  { id: 'cellopiano', name: 'Cello and Piano', group: 'With piano', insts: ['cello', 'piano'], roles: ['mel', 'pno'] },
  { id: 'violinpiano', name: 'Violin and Piano', group: 'With piano', insts: ['violin', 'piano'], roles: ['mel', 'pno'] },
  { id: 'violapiano', name: 'Viola and Piano', group: 'With piano', insts: ['viola', 'piano'], roles: ['mel', 'pno'] },
  { id: 'flutepiano', name: 'Flute and Piano', group: 'With piano', insts: ['flute', 'piano'], roles: ['mel', 'pno'] },
  { id: 'clarinetpiano', name: 'Clarinet and Piano', group: 'With piano', insts: ['clarinet', 'piano'], roles: ['mel', 'pno'] },
  { id: 'voicepiano', name: 'Voice and Piano', group: 'With piano', insts: ['voice', 'piano'], roles: ['mel', 'pno'] },
  { id: 'pianotrio', name: 'Piano Trio', group: 'With piano', insts: ['violin', 'cello', 'piano'], roles: ['mel', 'bass', 'pno'] },
  { id: 'piano', name: 'Piano', group: 'Keyboards', insts: ['piano'], roles: ['solo'] },
  { id: 'windquintet', name: 'Wind Quintet', group: 'Winds and brass', insts: ['flute', 'oboe', 'clarinet', 'horn', 'bassoon'], roles: ['mel', 'in', 'in', 'in', 'bass'] },
  { id: 'clarinetquartet', name: 'Clarinet Quartet', group: 'Winds and brass', insts: ['clarinet', 'clarinet', 'clarinet', 'bassclarinet'], roles: ['mel', 'in', 'in', 'bass'] },
  { id: 'saxquartet', name: 'Saxophone Quartet', group: 'Winds and brass', insts: ['sopsax', 'altosax', 'tenorsax', 'barisax'], roles: ['mel', 'in', 'in', 'bass'] },
  { id: 'brassquintet', name: 'Brass Quintet', group: 'Winds and brass', insts: ['trumpet', 'trumpet', 'horn', 'trombone', 'tuba'], roles: ['mel', 'in', 'in', 'in', 'bass'] },
  { id: 'satb', name: 'Choir SATB', group: 'Voices', insts: ['soprano', 'alto', 'tenor', 'bass'], roles: ['mel', 'in', 'in', 'bass'] },
];

// What each instrument plays comfortably in an arrangement (concert pitch, MIDI), by role: a
// professional arranger keeps well inside the extreme range. [low, high] for the tune; the harmony
// and the bass use the lower part of it.
const COMF = {
  violin: [55, 93], violin1: [55, 93], violin2: [55, 88], viola: [48, 81], violas: [48, 81], cello: [36, 81], cellos: [36, 76],
  contrabass: [28, 55], contrabasses: [28, 55], flute: [60, 93], oboe: [58, 86], clarinet: [50, 86], bassclarinet: [36, 70],
  horn: [41, 72], bassoon: [34, 67], trumpet: [55, 81], trombone: [40, 67], tuba: [29, 55], sopsax: [56, 85], altosax: [49, 77],
  tenorsax: [44, 72], barisax: [36, 65], soprano: [60, 79], alto: [53, 72], tenor: [48, 67], bass: [41, 62], voice: [57, 77],
};
const INNER_TOP = { violin: 81, violin2: 81, viola: 74, violas: 74, cello: 67, cellos: 67, clarinet: 79, horn: 69, sopsax: 79, altosax: 72, tenorsax: 67, trumpet: 76 };
function comfort(id, role) {
  const inst = INST[id] || INST.piano;
  let [lo, hi] = COMF[id] || [inst.range[0], inst.range[1] - Math.round((inst.range[1] - inst.range[0]) * 0.15)];
  if (role === 'in' && INNER_TOP[id]) hi = Math.min(hi, INNER_TOP[id]);
  if (role === 'bass' || role === 'bass8') hi = Math.min(hi, lo + 26);
  return [lo, hi];
}
const isPitched = (inst) => inst && !inst.unpitched && !(inst.clefs || []).includes('perc');

// ---------------------------------------------------------------------------------------------
// Reading the source: every sounding note with its start and end (ties joined), in ticks from the
// start of the piece, plus what goes with it (tuplets, dynamics, fermatas, chord symbols).
function readSource(score) {
  const src = M.expandBarRepeats(score);
  const n = src.measures.length;
  const start = [0], len = [];
  for (let m = 0; m < n; m++) { len[m] = M.barTicks(M.timeAt(src, m)); start[m + 1] = start[m] + len[m]; }
  const notes = [], tups = [], dyns = [], ferms = [], chords = [], parts = [];
  src.parts.forEach((part, pi) => {
    parts.push({ pi, name: part.name, notes: 0 });
    part.staves.forEach((st, si) => {
      for (const [v, bars] of M.voiceBarsOf(st)) {
        let open = new Map();   // midi -> the note a tie carries on
        for (let m = 0; m < n; m++) {
          const inst = M.instAt(part, m); if (!isPitched(inst)) { open = new Map(); continue; }
          const time = M.timeAt(src, m), bar = bars[m] || [];
          let pos = 0;
          for (let i = 0; i < bar.length; i++) {
            const ev = bar[i], d = M.ticksOf(ev, time), a = start[m] + pos;
            if (ev.tup && (ev.tup.i === 0 || ev.tup.i === undefined) && !(i > 0 && bar[i - 1].tup && bar[i - 1].tup.n === ev.tup.n && bar[i - 1].tup.i !== undefined && bar[i - 1].tup.i < ev.tup.n - 1)) {
              let j = i, sum = 0; while (j < bar.length && bar[j].tup && bar[j].tup.n === ev.tup.n && (j === i || bar[j].tup.i !== 0)) { sum += M.ticksOf(bar[j], time); j++; }
              if (j - i === ev.tup.n) tups.push({ a, e: a + sum, n: ev.tup.n, mm: ev.tup.m || 2 });
            }
            if (ev.dyn) dyns.push({ a, dyn: ev.dyn, pi });
            if (ev.art && ev.art.includes('ferm')) ferms.push(a);
            if (ev.chord) chords.push({ a, chord: ev.chord });
            const next = new Map();
            if (ev.notes && !ev.rest) {
              for (const nt of ev.notes) {
                const midi = M.midiOf(nt.s, nt.a || 0);
                const was = open.get(midi);
                let note;
                if (was && was.e === a) { was.e = a + d; note = was; }
                else { note = { a, e: a + d, midi, s: nt.s, acc: nt.a || 0, pi, si, v, ev, m, pos, chordSize: ev.notes.length }; notes.push(note); parts[pi].notes++; }
                if (nt.tie) next.set(midi, note);
              }
            }
            open = next;
            pos += d;
          }
        }
      }
    });
  });
  notes.sort((x, y) => x.a - y.a || y.midi - x.midi);
  // (for speed: the notes that sound in each bar)
  const byBar = Array.from({ length: n }, () => []);
  for (const nt of notes) { let m = 0, lo = 0, hi = n - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (start[mid] <= nt.a) lo = mid; else hi = mid - 1; } m = lo; for (let k = m; k < n && start[k] < nt.e; k++) byBar[k].push(nt); }
  return { byBar, src, n, start, len, notes, tups, dyns, ferms, chords, parts, end: start[n] };
}
const barOf = (S, t) => { let lo = 0, hi = S.n - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (S.start[mid] <= t) lo = mid; else hi = mid - 1; } return lo; };
// the window a broken chord is heard over: half a 4/4 bar, a whole bar of 3/4, 2/4 or 6/8
function windowLen(S, m) { const L = S.len[m]; return L > 1440 ? L / 2 : L; }
function strongBeat(S, t) { const m = barOf(S, t), w = windowLen(S, m); return (t - S.start[m]) % w === 0; }

// ---------------------------------------------------------------------------------------------
// The tune. Each line of the music (a staff, or a voice of it) is weighed bar by bar for how much it
// sounds like the tune: notes that differ and move by step, single notes rather than chords, not the
// same note struck again and again, higher rather than lower, doubled by other instruments (an
// orchestra doubles its tune). The tune follows the best line, changing line only when another is
// clearly the tune now; inside the line, its top notes.
function melodyLine(S, onlyPart) {
  const voiceOf = (n) => n.pi + ':' + n.si + ':' + n.v;
  const lines = new Map();
  for (const n of S.notes) { if (onlyPart !== undefined && onlyPart !== null && n.pi !== onlyPart) continue; const k = voiceOf(n); if (!lines.has(k)) lines.set(k, []); lines.get(k).push(n); }
  const keys = [...lines.keys()];
  if (!keys.length) return [];
  // per bar: the onsets of each line (its top note at each onset)
  const tops = keys.map((k) => { const by = new Map(); for (const n of lines.get(k)) { const o = by.get(n.a); if (!o || n.midi > o.midi) by.set(n.a, n); } return [...by.values()].sort((x, y) => x.a - y.a); });
  const chordy = keys.map((k) => { const by = new Map(); for (const n of lines.get(k)) by.set(n.a, (by.get(n.a) || 0) + 1); return by; });
  const sig = (lst) => lst.map((q) => (q.a % 100000) + ':' + (q.midi % 12)).join(',');
  const score = keys.map(() => new Array(S.n).fill(0));
  for (let m = 0; m < S.n; m++) {
    const a0 = S.start[m], a1 = S.start[m + 1];
    const inBar = tops.map((t) => t.filter((q) => q.a >= a0 && q.a < a1));
    const sigs = inBar.map(sig);
    // (the top line is most often the tune and the lowest the bass: a chorale's bass moves in
    // quavers under a soprano in crotchets, and is still the bass)
    const means = inBar.map((q) => (q.length ? q.reduce((a, x) => a + x.midi, 0) / q.length : null));
    const act = means.map((v, i) => [v, i]).filter(([v]) => v !== null).sort((a, b) => b[0] - a[0]);
    const topLi = act.length ? act[0][1] : -1, lowLi = act.length >= 3 ? act[act.length - 1][1] : -1;
    keys.forEach((k, li) => {
      const q = inBar[li];
      if (!q.length) { score[li][m] = tops[li].some((x) => x.a < a0 && x.e > a0) ? 0.3 : -4; return; }
      const n = q.length, distinct = new Set(q.map((x) => x.midi)).size;
      let rep = 0, step = 0, leaps = 0; for (let i = 1; i < n; i++) { const d = Math.abs(q[i].midi - q[i - 1].midi); if (d === 0) rep++; else if (d <= 2) step++; else if (d > 7) leaps++; }
      const chords = q.filter((x) => (chordy[li].get(x.a) || 1) >= 2).length / n;
      const mean = q.reduce((a, x) => a + x.midi, 0) / n;
      let dbl = 0; sigs.forEach((sg, j) => { if (j !== li && sg && sg === sigs[li]) dbl++; });
      // (long notes, few of them: the tune holds a note too, so they are not counted against it)
      score[li][m] = (n > 1 ? distinct / n : 0.6) - 1.3 * (n > 1 ? rep / (n - 1) : 0) + 0.9 * (n > 1 ? step / (n - 1) : 0) - 0.5 * (n > 1 ? leaps / (n - 1) : 0)
        - 1.6 * chords + 0.035 * (mean - 60) + 0.25 * Math.min(n, 8) / 8 + 0.35 * Math.min(dbl, 3)
        + (li === topLi ? 0.45 : 0) - (li === lowLi ? 0.9 : 0);
    });
  }
  // the best path through the bars, keeping to a line unless another is clearly better
  const L = keys.length, SW = 0.9;
  let D = score.map((sc) => sc[0]); const back = [];
  for (let m = 1; m < S.n; m++) {
    const best = Math.max(...D), bi = D.indexOf(best);
    back.push(D.map((d, i) => (d >= best - SW ? i : bi)));
    D = D.map((d, i) => Math.max(d, best - SW) + score[i][m]);
  }
  const pick = new Array(S.n); pick[S.n - 1] = D.indexOf(Math.max(...D));
  for (let m = S.n - 1; m > 0; m--) pick[m - 1] = back[m - 1][pick[m]];
  // the notes of the chosen line in each bar (a note held into the bar from the line before ends there)
  const out = [];
  for (let m = 0; m < S.n; m++) {
    const a0 = S.start[m], a1 = S.start[m + 1];
    const li = pick[m]; if (score[li][m] <= -4) continue;
    let q = tops[li].filter((x) => x.a >= a0 && x.a < a1);
    const held = tops[li].find((x) => x.a < a0 && x.e > a0);
    if (held && (m === 0 || pick[m - 1] !== li)) q = [{ ...held, a: a0, cut: true }, ...q];
    for (const x of q) out.push({ a: x.a, e: x.e, midi: x.midi, s: x.s, acc: x.acc, src: x.cut ? null : x, srcAny: x });
  }
  out.sort((x, y) => x.a - y.a);
  for (let i = 0; i < out.length - 1; i++) if (out[i].e > out[i + 1].a) out[i].e = out[i + 1].a;
  // (a held note continued from the same line in the bar before is one note, tied)
  return out.filter((q) => q.e > q.a);
}
// The bass: the lowest note at each attack. A higher note after the bass note has stopped is a new
// bass note when the bass line simply moves on; but in a broken-chord left hand (Alberti, the
// rocking figures of a nocturne) the one bass note is held for what it stands for, and chords struck
// above a bass note that has stopped (the "pah" of oom-pah-pah) leave the bass resting.
function tuneDoubles(S, mel) {
  const set = new Set(mel.map((q) => q.src || q.srcAny));
  const byA = new Map(mel.map((q) => [q.a, q]));
  for (const n of S.notes) { const q = byA.get(n.a); if (q && n.midi % 12 === q.midi % 12 && n.e - n.a === q.e - q.a) set.add(n); }
  return set;
}
function bassLine(S, mel) {
  const melSrc = tuneDoubles(S, mel);
  const byStart = new Map();
  for (const n of S.notes) { if (melSrc.has(n) && (S.byBar[barOf(S, n.a)] || []).some((q) => q !== n && q.a < n.e && q.e > n.a && q.midi < n.midi) === false) continue; if (!byStart.has(n.a)) byStart.set(n.a, []); byStart.get(n.a).push(n); }
  const starts = [...byStart.keys()].sort((a, b) => a - b);
  const out = []; let cur = null;
  const voiceOf = (n) => n.pi + ':' + n.si + ':' + n.v;
  // single notes of one voice, one after another, coming back to the same pitches: a figure
  const figure = (low, t) => {
    const w = windowLen(S, barOf(S, t)), from = cur ? cur.a : t;
    const same = [...(S.byBar[barOf(S, from)] || []), ...(S.byBar[barOf(S, from) + 1] || [])].filter((q) => voiceOf(q) === voiceOf(low) && q.chordSize === 1 && q.a >= from && q.a < from + w + 1);
    if (same.length < 3) return false;
    const cnt = {}; for (const q of same) cnt[q.midi] = (cnt[q.midi] || 0) + 1;
    return Object.values(cnt).some((c) => c >= 2);
  };
  const take = (low, t) => { if (cur && cur.e > t) cur.e = t; cur = { a: t, e: low.e, midi: low.midi, s: low.s, acc: low.acc, src: low }; out.push(cur); };
  for (const t of starts) {
    const cands = byStart.get(t).filter((n) => !melSrc.has(n));
    if (!cands.length) continue;
    const low = cands.reduce((a, b) => (b.midi < a.midi ? b : a));
    // (a note above the tune is not the bass)
    const mq = at(mel, t); if (mq && low.midi > mq.midi) continue;
    if (!cur) { take(low, t); continue; }
    if (low.midi <= cur.midi + 2) { take(low, t); continue; }
    if (cur.e > t) continue;   // (the bass still sounds under a higher note)
    if (cands.filter((n) => n.a === t).length >= 2 && low.chordSize >= 2) continue;   // (chords over a bass at rest)
    if (figure(low, t) && t - cur.a < windowLen(S, barOf(S, t)) * 1.01 && !(strongBeat(S, t) && t > cur.a)) { cur.e = Math.max(cur.e, Math.min(low.e, cur.a + windowLen(S, barOf(S, cur.a)))); continue; }
    if (figure(low, t) && strongBeat(S, t) === false) { cur.e = Math.max(cur.e, low.e); continue; }
    take(low, t);
  }
  for (let i = 0; i < out.length - 1; i++) if (out[i].e > out[i + 1].a) out[i].e = out[i + 1].a;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Octaves: the line moved by whole octaves so that it lies best for the instrument, choosing for
// all of it at once (Viterbi): a change of octave costs most in the middle of a phrase and little
// after a rest, so phrases move together and a line is never broken up note by note.
function placeOctaves(S, line, lo, hi, prefer, hard) {
  if (!line.length) return line;
  const fold = (q) => { if (!hard) return; while (q.midi < hard[0] && q.midi + 12 <= hard[1]) { q.midi += 12; q.s += 7; } while (q.midi > hard[1] && q.midi - 12 >= hard[0]) { q.midi -= 12; q.s -= 7; } };
  const mid = prefer !== undefined ? prefer : (lo + hi) / 2;
  const KS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const cost = (q, k) => { const p = q.midi + 12 * k, w = 1 + (q.e - q.a) / 960; return (p < lo ? (lo - p) * 12 * w : 0) + (p > hi ? (p - hi) * 12 * w : 0) + Math.abs(p - mid) * 0.25 + Math.abs(k) * 0.3; };
  let D = KS.map((k) => cost(line[0], k)); const back = [];
  for (let i = 1; i < line.length; i++) {
    const gap = line[i].a - line[i - 1].e, newBar = barOf(S, line[i].a) !== barOf(S, line[i - 1].a);
    const sw = gap >= 960 ? 1.5 : gap >= 480 ? 3 : newBar ? 9 : 16;
    const nd = [], bk = [];
    KS.forEach((k, ki) => { let bv = Infinity, bj = 0; KS.forEach((k2, kj) => { const v = D[kj] + (k2 === k ? 0 : sw * Math.abs(k2 - k)); if (v < bv) { bv = v; bj = kj; } }); nd.push(bv + cost(line[i], k)); bk.push(bj); });
    D = nd; back.push(bk);
  }
  let ki = D.indexOf(Math.min(...D));
  for (let i = line.length - 1; i >= 0; i--) { const k = KS[ki]; line[i].midi += 12 * k; line[i].s += 7 * k; fold(line[i]); if (i > 0) ki = back[i - 1][ki]; }
  return line;
}

// ---------------------------------------------------------------------------------------------
// The harmony between the outer voices.
function sliceTimes(S, extra) {
  const set = new Set([0, S.end]);
  for (const n of S.notes) { set.add(n.a); set.add(n.e); }
  for (let m = 0; m < S.n; m++) set.add(S.start[m]);
  for (const l of extra) for (const q of l) { set.add(q.a); set.add(q.e); }
  return [...set].filter((t) => t >= 0 && t <= S.end).sort((a, b) => a - b);
}
const at = (line, t) => { for (const q of line) { if (q.a <= t && q.e > t) return q; if (q.a > t) break; } return null; };
function harmonyAt(S, t, t1, outerSrc) {
  const near = S.byBar[barOf(S, t)] || [];
  const sounding = near.filter((n) => n.a < t1 && n.e > t);
  const pcs = new Set(sounding.map((n) => n.midi % 12));
  // a broken chord: the notes of it heard one after another in this window count too, except the
  // ones a step from what sounds now (passing notes)
  const m = barOf(S, t), w = windowLen(S, m), w0 = S.start[m] + Math.floor((t - S.start[m]) / w) * w;
  const figs = near.filter((n) => n.a >= w0 && n.a < w0 + w && n.chordSize === 1 && !(n.a < t1 && n.e > t) && !(outerSrc && outerSrc.has(n)));
  let figAdded = 0;
  for (const f of figs) { const pc = f.midi % 12; if (!pcs.has(pc) && ![...pcs].some((p) => { const d = Math.abs(p - pc) % 12; return d === 1 || d === 2 || d === 10 || d === 11; })) { pcs.add(pc); figAdded++; } }
  // the notes between the outer voices that really sound now (or are heard in a figure)
  const inner = sounding.filter((n) => !(outerSrc && outerSrc.has(n))).length + figAdded;
  const struck = near.filter((n) => n.a === t);
  const chordAttack = struck.length >= 2;
  const spell = new Map(); for (const n of [...sounding, ...figs]) if (!spell.has(n.midi % 12)) spell.set(n.midi % 12, n);
  return { pcs, chordAttack, inner, count: new Set(sounding.map((n) => n.midi)).size, spell, attackedPcs: new Set(struck.map((n) => n.midi % 12)), soundMidi: new Set(sounding.map((n) => n.midi)), voicesAt: (() => { const v = new Map(); for (const n of sounding) { const k = n.pi + ':' + n.si + ':' + n.v; if (!v.has(n.midi)) v.set(n.midi, new Set()); v.get(n.midi).add(k); } return v; })(), struckMidi: new Set(struck.map((n) => n.midi)), struckChord: struck.some((n) => n.chordSize > 1) };
}
// K voices of harmony between bass and tune, chosen slice by slice with voice leading.
function innerVoices(S, mel, bass, ranges, { free = false, close = false, sustain = false } = {}) {
  const K = ranges.length; const lines = ranges.map(() => []);
  if (!K) return lines;
  const times = sliceTimes(S, [mel, bass]);
  let prev = ranges.map(() => null), prevMel = null, prevBass = null;
  let follow = ranges.map(() => null);   // (the real voice of the music each harmony voice is following)
  const outerSrc = new Set([...tuneDoubles(S, mel), ...bass.map((q) => q.src || q.srcAny).filter(Boolean)]);
  // how many voices the music has room for in each bar (a thin texture leaves inner voices resting)
  const active = [];
  for (let m = 0; m < S.n; m++) {
    let most = 0; const a0 = S.start[m], a1 = S.start[m + 1];
    for (let i = 0; i < times.length - 1; i++) {
      const t = times[i]; if (t < a0 || t >= a1) continue;
      const h = harmonyAt(S, t, times[i + 1], outerSrc);
      const outer = (at(mel, t) ? 1 : 0) + (at(bass, t) ? 1 : 0);
      most = Math.max(most, h.inner + outer);
    }
    // (three or more parts in the music: every voice plays, doubling where it must; thinner: fewer)
    active[m] = free ? (most > 0 ? K : 0) : most >= 3 ? K : Math.max(0, Math.min(K, most - 2));
  }
  for (let i = 0; i < times.length - 1; i++) {
    const t = times[i], t1 = times[i + 1]; if (t1 <= t) continue;
    const m = barOf(S, t);
    const h = harmonyAt(S, t, t1, outerSrc);
    const mq = at(mel, t), bq = at(bass, t);
    const tm = M.timeAt(S.src, m), onBeat = (t - S.start[m]) % (WHOLE_ / tm[1] * (tm[1] === 8 && tm[0] % 3 === 0 ? 3 : 1)) === 0;
    if (bq) h.pcs.add(bq.midi % 12);
    const nAct = active[m];
    if (!h.pcs.size || !nAct || h.inner <= 0) { prev = prev.map(() => null); push(lines, ranges.map(() => null), t, t1, h, prev); continue; }
    const ceil = free ? 200 : (mq ? mq.midi : Math.max(...ranges.map((r) => r[1])) + 1);
    const floor = bq ? bq.midi : -1;
    const used = new Set(); if (mq) used.add(mq.midi % 12); if (bq) used.add(bq.midi % 12);
    const missing = [...h.pcs].filter((p) => !used.has(p));
    const want = nAct;
    // candidates for each voice that plays
    const cand = ranges.map((r, k) => {
      if (k >= want) return [null];
      const c = [];
      for (let p = r[0]; p <= r[1]; p++) if (h.pcs.has(p % 12) && p < ceil && p > floor && !(mq && p === mq.midi)) c.push(p);
      const ref = prev[k] !== null ? prev[k] : (r[0] + r[1]) / 2;
      c.sort((x, y) => Math.abs(x - ref) - Math.abs(y - ref));
      return c.length ? c.slice(0, 6) : [null];
    });
    let best = null;
    const pick = new Array(K).fill(null);
    const score = () => {
      let cost = 0; const pcsNow = new Set(used); const all = [];
      for (let k = 0; k < K; k++) {
        const p = pick[k]; if (p === null) { if (k < want) cost += 9; continue; }
        if (k > 0 && pick[k - 1] !== null && p >= pick[k - 1]) return Infinity;   // (no crossing, no unison)
        const pp = prev[k];
        cost += pp === null ? Math.abs(p - (ranges[k][0] + ranges[k][1]) / 2) * 0.15 : p === pp ? -1.2 : 1.0 + Math.min(Math.abs(p - pp), 9) * (Math.abs(p - pp) <= 2 ? 0.6 : 1) + (Math.abs(p - pp) > 7 ? 3 : 0);
        if (pcsNow.has(p % 12)) cost += 2.2; pcsNow.add(p % 12); all.push(p);
        // (a voice moves when the music moves it: to a note struck now, or off a note that no
        // longer belongs; never chasing passing notes on its own) — and real voices' notes are best
        if (pp !== null && p !== pp && h.pcs.has(pp % 12) && !h.attackedPcs.has(p % 12)) cost += 6;
        // (an accompanying piano changes its chord on the beat, holding it through the quavers between)
        if (sustain === 'beat' && pp !== null && p !== pp && h.pcs.has(pp % 12) && !onBeat) cost += 5;
        if (h.soundMidi.has(p)) cost -= 0.8; if (h.struckMidi.has(p)) cost -= 0.5;
        // (in music of many voices: keep following the same real voice; hopping from one voice to
        // another is what makes an inner part jump about)
        if (follow[k] && h.voicesAt.has(p)) cost += h.voicesAt.get(p).has(follow[k]) ? -1.6 : 1.2;
        // (a piano's chord: no two neighbouring notes a second apart, they blur)
        if (close && k > 0 && pick[k - 1] !== null && pick[k - 1] - p <= 2) cost += 5;
        if (close && k === 0 && !free && mq && mq.midi - p <= 2) cost += 5;
        // (spacing: upper voices within an octave of each other)
        const above = k === 0 ? (mq && !free ? mq.midi : null) : pick[k - 1];
        if (above !== null && above - p > 12) cost += (above - p - 12) * (close ? 2 : 0.8);
        // (no parallel fifths or octaves against the tune or the bass)
        if (pp !== null && pp !== p) {
          for (const [o0, o1] of [[prevMel, mq && mq.midi], [prevBass, bq && bq.midi]]) {
            if (o0 === null || o1 === null || o1 === undefined || o0 === o1) continue;
            const i0 = Math.abs(pp - o0) % 12, i1 = Math.abs(p - o1) % 12;
            if (i0 === i1 && (i1 === 0 || i1 === 7) && Math.sign(p - pp) === Math.sign(o1 - o0)) cost += 5;
          }
        }
      }
      for (const pc of missing) if (!pcsNow.has(pc)) cost += missing.length > want ? 2.5 : 6;
      return cost;
    };
    const rec = (k) => {
      if (k === K) { const c = score(); if (!best || c < best.c) best = { c, p: pick.slice() }; return; }
      for (const p of cand[k]) { pick[k] = p; if (k > 0 && p !== null && pick[k - 1] !== null && p >= pick[k - 1]) continue; rec(k + 1); }
      pick[k] = null;
    };
    rec(0);
    const chosen = best ? best.p : new Array(K).fill(null);
    push(lines, chosen, t, t1, h, prev);
    prev = chosen.map((p, k) => (p === null ? (prev[k] !== null && k < nAct ? prev[k] : null) : p));
    follow = chosen.map((p, k) => { if (p === null || !h.voicesAt.has(p)) return follow[k]; const vs = h.voicesAt.get(p); return follow[k] && vs.has(follow[k]) ? follow[k] : [...vs][0]; });
    prevMel = mq ? mq.midi : null; prevBass = bq ? bq.midi : null;
  }
  // (a harmony note shorter than a sixteenth between two of the same: held instead)
  for (const l of lines) for (let i = 1; i < l.length - 1; i++) {
    const q = l[i];
    if (q.e - q.a < 120 && l[i - 1].e === q.a && l[i + 1].a === q.e && l[i - 1].midi === l[i + 1].midi) { l[i - 1].e = l[i + 1].e; l.splice(i, 2); i--; }
  }
  return lines;
  function push(ls, chosen, t, t1, h, before) {
    chosen.forEach((p, k) => {
      const l = ls[k];
      if (p === null) return;
      const last = l[l.length - 1];
      // the same note goes on (tied) unless the music strikes it again here
      // (a voice that only fills in — a horn added to a quartet's lines — holds its note while the
      // harmony stays, striking it again only at the start of a bar)
      const beatLen = WHOLE_ / M.timeAt(S.src, barOf(S, t))[1] * (M.timeAt(S.src, barOf(S, t))[1] === 8 && M.timeAt(S.src, barOf(S, t))[0] % 3 === 0 ? 3 : 1);
      const again = sustain === 'beat' ? ((t - S.start[barOf(S, t)]) % beatLen === 0 && h.attackedPcs.has(p % 12)) : sustain ? (t - S.start[barOf(S, t)] === 0 && h.attackedPcs.has(p % 12)) : h.chordAttack && h.attackedPcs.has(p % 12) || (strongBeat(S, t) && h.attackedPcs.has(p % 12) && h.struckChord);
      if (last && last.midi === p && last.e === t && !again) { last.e = t1; return; }
      const sp = h.spell.get(p % 12);
      let s, acc;
      if (sp) { const oct = Math.round((p - sp.midi) / 12); s = sp.s + 7 * oct; acc = sp.acc; if (M.midiOf(s, acc) !== p) ({ s, a: acc } = M.spell(p, M.keyAt(S.src, barOf(S, t)))); }
      else ({ s, a: acc } = M.spell(p, M.keyAt(S.src, barOf(S, t))));
      l.push({ a: t, e: t1, midi: p, s, acc });
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Writing a line into bars of events: notes cut at the barlines (tied), values that follow the beat,
// the source's tuplets kept where the line needs them.
function writeLine(S, st, line, opts = {}) {
  const key = opts.voiceKey || 'bars';
  const bars = [];
  for (let m = 0; m < S.n; m++) {
    const time = M.timeAt(S.src, m), a0 = S.start[m], a1 = S.start[m + 1];
    const items = [];
    for (const q of line) {
      if (q.e <= a0 || q.a >= a1) continue;
      items.push({ a: Math.max(q.a, a0) - a0, e: Math.min(q.e, a1) - a0, q, cont: q.a < a0, more: q.e > a1 });
    }
    const tups = S.tups.filter((t) => t.a >= a0 && t.e <= a1).map((t) => ({ ...t, a: t.a - a0, e: t.e - a0 }));
    bars.push(barEvents(items, time, a1 - a0, tups, opts));
  }
  if (key === 'bars') st.bars = bars; else st[key] = bars;
}
function barEvents(items, time, L, tups, opts) {
  if (!items.length) return M.restBar(time);
  const out = [];
  const grid = (x) => x % 30 === 0;
  let p = 0;
  // (tie: true for every note, 'held' for the notes of a chord that go on into the next one)
  const noteEv = (it, t, dots, tie, extra = {}) => ({ id: M.newId(), t, dots, notes: (it.q.chord || [it.q]).map((q) => ({ s: q.s, a: q.acc, ...(tie === true || (tie === 'held' && q.held) ? { tie: true } : {}) })), art: [], ...extra });
  const writePlain = (from, to) => {
    // the stretch [from, to) without tuplets: rests where nothing sounds
    let x = from;
    const inside = items.filter((it) => it.e > from && it.a < to).sort((u, v) => u.a - v.a);
    for (const it of inside) {
      const a = Math.max(it.a, from), e = Math.min(it.e, to);
      const ga = Math.round(a / 30) * 30, ge = Math.round(e / 30) * 30;
      if (ga > x) { for (const r of M.restsFor(x, ga - x, time)) out.push(r); x = ga; }
      if (ge <= x) continue;
      const pieces = M.decompose(x, ge - x, time, false);
      const lastTie = e < it.e || it.more, attack = a === it.a && !it.cont && x === ga;
      pieces.forEach((pc, i) => {
        const last = i === pieces.length - 1;
        out.push(noteEv(it, pc.t, pc.dots, last ? (lastTie ? true : 'held') : true, i === 0 && attack ? { first: it } : {}));
      });
      x = ge;
    }
    if (x < to) for (const r of M.restsFor(x, to - x, time)) out.push(r);
  };
  const tps = tups.slice().sort((u, v) => u.a - v.a);
  for (const tp of tps) {
    if (tp.a < p) continue;
    const inner = items.filter((it) => it.e > tp.a && it.a < tp.e);
    const needs = inner.some((it) => (it.a > tp.a && it.a < tp.e && !grid(it.a)) || (it.e > tp.a && it.e < tp.e && !grid(it.e)));
    if (!needs) continue;
    const slot = (tp.e - tp.a) / tp.n, base = M.valueOf(Math.round((slot * tp.n) / tp.mm));
    if (!base || base.dots) continue;
    writePlain(p, tp.a);
    for (let i = 0; i < tp.n; i++) {
      const s0 = tp.a + i * slot;
      const it = items.find((q) => q.a <= s0 + 1 && q.e > s0 + 1);
      const tup = { n: tp.n, m: tp.mm, i };
      if (!it) { out.push({ id: M.newId(), rest: true, t: base.t, dots: 0, tup, keep: true }); continue; }
      const endsHere = it.e <= s0 + slot + 1;
      const tie = !endsHere || it.more;
      const isFirst = Math.abs(it.a - s0) < 2 && !it.cont;
      out.push(noteEv(it, base.t, 0, tie, { tup, ...(isFirst ? { first: it } : {}) }));
    }
    p = tp.e;
  }
  writePlain(p, L);
  const bar = M.tidyBar(out, time);
  const sum = bar.reduce((a, e) => a + M.ticksOf(e, time), 0);
  return sum === M.barTicks(time) ? bar : M.fitBar(bar, time);
}

// ---------------------------------------------------------------------------------------------
// Clefs where the line sits high or low: fewest ledger lines, few changes (cello: bass, tenor,
// treble; viola: alto, treble; bassoon and trombone: bass, tenor).
const CLEF_SETS = { cello: ['bass', 'tenor', 'treble'], cellos: ['bass', 'tenor', 'treble'], bassoon: ['bass', 'tenor'], trombone: ['bass', 'tenor'], euphonium: ['bass', 'tenor'], viola: ['alto', 'treble'], violas: ['alto', 'treble'] };
function chooseClefs(score, st, instId) {
  const set = CLEF_SETS[instId]; if (!set) return;
  const n = st.bars.length;
  const ledg = (s, c) => { const p = s - M.CLEFS[c].bottom; return p < -1 ? Math.ceil((-p - 1) / 2) : p > 9 ? Math.ceil((p - 9) / 2) : 0; };
  const cost = st.bars.map((bar) => set.map((c, ci) => { let x = ci * 0.6; for (const ev of bar) if (ev.notes) for (const nt of ev.notes) { const l = ledg(nt.s, c); x += l * l * 1.2; } return x; }));
  // (Viterbi over the bars: a change costs as much as a few ledger lines; changing in rests is free)
  const D = [set.map((_, c) => cost[0][c] + (c ? 3 : 0))], B = [];
  for (let m = 1; m < n; m++) {
    const empty = st.bars[m].every((e) => e.rest);
    D.push([]); B.push([]);
    for (let c = 0; c < set.length; c++) {
      let bv = Infinity, bk = 0;
      for (let k = 0; k < set.length; k++) { const v = D[m - 1][k] + (k === c ? 0 : empty ? 0.5 : 7); if (v < bv) { bv = v; bk = k; } }
      D[m].push(bv + cost[m][c]); B[m - 1].push(bk);
    }
  }
  let c = D[n - 1].indexOf(Math.min(...D[n - 1]));
  const pick = new Array(n); pick[n - 1] = c;
  for (let m = n - 1; m > 0; m--) { c = B[m - 1][c]; pick[m - 1] = c; }
  st.clef = set[pick[0]];
  const ch = {};
  for (let m = 1; m < n; m++) if (pick[m] !== pick[m - 1]) ch[m] = set[pick[m]];
  if (Object.keys(ch).length) st.clefs = ch; else delete st.clefs;
}

// ---------------------------------------------------------------------------------------------
const STRING_IDS = new Set(['violin', 'violin1', 'violin2', 'viola', 'violas', 'cello', 'cellos', 'contrabass', 'contrabasses']);
const KEEP_ART = ['stacc', 'stacciss', 'staccW', 'staccS', 'ten', 'port', 'acc', 'marc', 'stress', 'unstress', 'softAcc', 'accStacc', 'accTen', 'marcStacc', 'marcTen', 'ferm', 'fermS', 'fermL', 'fermVS', 'fermVL', 'fermHS', 'fermHL', 'trill', 'mord', 'prall', 'turn', 'turnInv', 'turnSlash', 'mordLong', 'prallLong', 'schleifer', 'breath', 'breathTick', 'caes', 'caesThick', 'caesShort', 'caesCurved', 'caesSingle'];

// The arrangement. opts: { ensemble: id (or { insts, roles }), melodyPart: part index or null }
export function arrangeScore(score, opts = {}) {
  const ens = typeof opts.ensemble === 'object' ? opts.ensemble : ARRANGE_FOR.find((e) => e.id === opts.ensemble) || ARRANGE_FOR[0];
  const S = readSource(score);
  if (!S.notes.length) throw new Error('There are no notes to arrange yet.');
  const out = M.newScore({ title: score.title || 'Untitled', composer: score.composer || '', insts: ens.insts, bars: S.n, time: M.timeAt(S.src, 0).slice(0, 2), key: M.keyAt(S.src, 0) });
  // (named for its ensemble, so it never looks like the original in the library)
  out.title = (score.title || T('Untitled')) + ' – ' + T(ens.name);
  out.subtitle = score.subtitle || '';
  // (the source's own arranger is not the arranger of this: the Arranger field sets it)
  if (score.lyricist) out.lyricist = score.lyricist;
  // the bars: time, key, tempo, repeats, endings, jumps and marks as they were (no line breaks)
  out.measures = S.src.measures.map((ms) => { const c = M.clone(ms); delete c.brk; return c; });
  out.spans = (S.src.spans || []).filter((sp) => sp.kind === 'volta').map((sp) => ({ ...M.clone(sp), id: M.newId() }));
  out.layout.page = (score.layout && score.layout.page) || 'A4';
  if (score.sound) out.sound = M.clone(score.sound);

  const mel = melodyLine(S, opts.melodyPart);
  const bass = bassLine(S, mel);
  const roles = ens.roles;
  const melIdx = roles.indexOf('mel');
  const bassIdx = roles.indexOf('bass');
  const pnoIdx = roles.findIndex((r) => r === 'pno' || r === 'solo');
  const lines = new Array(roles.length).fill(null);

  // the tune and the bass in their instruments' octaves
  const cp = (l) => l.map((q) => ({ ...q }));
  let melL = null, bassL = null;
  if (melIdx >= 0) { const [lo, hi] = comfort(ens.insts[melIdx], 'mel'); melL = placeOctaves(S, cp(mel), lo, hi, lo + (hi - lo) * 0.55, INST[ens.insts[melIdx]].range); }
  else if (pnoIdx >= 0) melL = placeOctaves(S, cp(mel), 62, 93, 76);
  if (bassIdx >= 0) { const [lo, hi] = comfort(ens.insts[bassIdx], 'bass'); bassL = placeOctaves(S, cp(bass), lo, hi, lo + (hi - lo) * 0.35, INST[ens.insts[bassIdx]].range); }
  else if (pnoIdx >= 0) bassL = placeOctaves(S, cp(bass), 31, 57, 41);
  // (the bass never above the tune)
  const bassLow = bassIdx >= 0 ? INST[ens.insts[bassIdx]].range[0] : 24;
  if (melL && bassL) for (const b of bassL) { const mq = at(melL, b.a); while (mq && b.midi >= mq.midi && b.midi - 12 >= bassLow) { b.midi -= 12; b.s -= 7; } }
  if (melIdx >= 0) lines[melIdx] = melL;
  if (bassIdx >= 0) lines[bassIdx] = bassL;
  roles.forEach((r, i) => { if (r === 'bass8') { const [lo] = comfort(ens.insts[i], 'bass'); lines[i] = (bassL || []).map((q) => (q.midi - 12 >= lo ? { ...q, midi: q.midi - 12, s: q.s - 7 } : { ...q })); } });

  // the harmony
  const innerIdx = roles.map((r, i) => (r === 'in' ? i : -1)).filter((i) => i >= 0);
  // music of independent single lines (a fugue, a chorale, a quartet) with enough instruments for
  // them: each line to the instrument of its register, as an arranger does; instruments left over
  // fill in the harmony
  const real = pnoIdx < 0 && opts.melodyPart == null ? polyLines(S) : null;
  const slots = roles.map((r, i) => (r === 'mel' || r === 'in' || r === 'bass' ? i : -1)).filter((i) => i >= 0);
  if (real && real.length >= 2 && real.length <= slots.length) {
    const use = real.length === slots.length ? slots : [slots[0], ...slots.slice(1, real.length - 1), slots[slots.length - 1]];
    real.forEach((ln, k) => {
      const i = use[k], role = k === 0 ? 'mel' : k === real.length - 1 ? 'bass' : 'in';
      // (a real part keeps its own register wherever the instrument has it comfortably)
      const [lo, hi] = comfort(ens.insts[i], 'mel');
      const mean = ln.reduce((a, q) => a + q.midi, 0) / ln.length;
      lines[i] = placeOctaves(S, ln.map((q) => ({ ...q })), lo, hi, Math.min(hi - 4, Math.max(lo + 4, mean)), INST[ens.insts[i]].range);
    });
    melL = lines[use[0]]; bassL = lines[use[use.length - 1]];
    const spare = slots.filter((i) => !use.includes(i));
    if (spare.length) {
      const inner = innerVoices(S, melL, bassL, spare.map((i) => comfort(ens.insts[i], 'in')), { sustain: true });
      spare.forEach((i, k) => { lines[i] = inner[k]; });
    }
    roles.forEach((r, i) => { if (r === 'bass8') { const [lo] = comfort(ens.insts[i], 'bass'); lines[i] = (bassL || []).map((q) => (q.midi - 12 >= lo ? { ...q, midi: q.midi - 12, s: q.s - 7 } : { ...q })); } });
  } else if (innerIdx.length) {
    const ranges = innerIdx.map((i) => comfort(ens.insts[i], 'in'));
    // (each voice a little lower than the one above, so they keep their order)
    for (let k = 1; k < ranges.length; k++) ranges[k] = [ranges[k][0], Math.min(ranges[k][1], ranges[k - 1][1] - 3)];
    const inner = innerVoices(S, melL || [], bassL || [], ranges);
    innerIdx.forEach((i, k) => { lines[i] = inner[k]; });
  }
  // a piano that accompanies: three voices of harmony in the right hand, the bass in the left; a
  // piano alone: the tune on top in the right hand, two voices of harmony under it
  let pnoRH = null, pnoRH2 = null, pnoLH = null;
  if (pnoIdx >= 0) {
    const solo = roles[pnoIdx] === 'solo';
    const lh = bassIdx >= 0 ? placeOctaves(S, cp(bass), 31, 57, 41) : bassL;
    if (solo) {
      const inner = innerVoices(S, melL, lh, [[55, 81], [52, 76]], { close: true });
      pnoRH = melL; pnoRH2 = chordLine(inner); pnoLH = lh;
    } else {
      // (a pianist accompanying holds the harmony and strikes it again on the beat, never in a
      // mechanical patter of every quaver the other parts play)
      const inner = innerVoices(S, [], lh, [[60, 81], [55, 76], [52, 72]], { free: true, close: true, sustain: 'beat' });
      pnoRH = beatChords(S, inner); pnoLH = lh;
    }
  }

  // write each part
  const S2 = { ...S, src: out };
  out.parts.forEach((part, i) => {
    const role = roles[i];
    if (role === 'pno' || role === 'solo') {
      const [rh, lh] = part.staves;
      writeLine(S2, rh, pnoRH || []);
      if (pnoRH2) writeLine(S2, rh, pnoRH2, { voiceKey: 'v2' });
      writeLine(S2, lh, pnoLH || []);
      return;
    }
    const st = part.staves[0];
    writeLine(S2, st, lines[i] || []);
    chooseClefs(out, st, ens.insts[i]);
  });

  // marks: articulations, words and chord symbols of the tune; dynamics and fermatas for everyone
  const instIds = ens.insts;
  out.parts.forEach((part, i) => {
    const role = roles[i], strings = STRING_IDS.has(instIds[i]);
    for (const st of part.staves) for (const [v, bars] of M.voiceBarsOf(st)) {
      bars.forEach((bar, m) => {
        let pos = 0; const time = M.timeAt(out, m);
        for (const ev of bar) {
          const a = S.start[m] + pos; pos += M.ticksOf(ev, time);
          const f = ev.first; delete ev.first;
          if (f && f.q && f.q.src && (role === 'mel' || role === 'bass' || (role === 'solo' && v === 1 && st === part.staves[0]))) {
            const se = f.q.src.ev;
            ev.art = (se.art || []).filter((x) => KEEP_ART.includes(x) || (strings && STRING_IDS.has((score.parts[f.q.src.pi] || {}).inst) && (x === 'up' || x === 'down')));
            if ((role === 'mel' || role === 'solo') && INST[instIds[i]] && INST[instIds[i]].voice) { if (se.lyric) ev.lyric = se.lyric; if (se.lyricV) ev.lyricV = M.clone(se.lyricV); }
          }
          if (!ev.rest && S.ferms.includes(a) && !(ev.art || []).includes('ferm')) ev.art = [...(ev.art || []), 'ferm'];
          if (v === 1 && i === 0 && st === part.staves[0]) { const ch = S.chords.find((c) => c.a === a); if (ch) ev.chord = ch.chord; }
          if (v === 1 && (st === part.staves[0]) && !ev.rest) {
            const ds = S.dyns.filter((d) => d.a === a);
            if (ds.length) {
              const fromMel = f && f.q && f.q.src ? ds.find((d) => d.pi === f.q.src.pi) : null;
              const count = {}; for (const d of ds) count[d.dyn] = (count[d.dyn] || 0) + 1;
              ev.dyn = fromMel ? fromMel.dyn : Object.keys(count).sort((x, y) => count[y] - count[x])[0];
            }
          }
        }
      });
    }
  });
  // a dynamic that falls in a rest of a part, or inside a held note, goes on its next note
  out.parts.forEach((part) => {
    const st = part.staves[0];
    const have = new Set(); let pos0 = 0;
    st.bars.forEach((bar, m) => { let pos = 0; const time = M.timeAt(out, m); for (const ev of bar) { if (ev.dyn) have.add(S.start[m] + pos); pos += M.ticksOf(ev, time); } pos0 += pos; });
    for (const d of S.dyns) {
      if ([...have].some((h) => Math.abs(h - d.a) < 1)) continue;
      // the first note of this part at or after the dynamic, within the bar or the next
      const m0 = barOf(S, d.a);
      let done = false;
      for (let m = m0; m < Math.min(S.n, m0 + 2) && !done; m++) {
        let pos = 0; const time = M.timeAt(out, m);
        for (const ev of st.bars[m]) { const a = S.start[m] + pos; pos += M.ticksOf(ev, time); if (a >= d.a && ev.notes && !ev.rest && !ev.dyn) { ev.dyn = d.dyn; have.add(a); done = true; break; } }
      }
    }
  });
  // (a dynamic already in force is not written again)
  for (const part of out.parts) for (const st of part.staves) {
    let last = null;
    for (const bar of st.bars) for (const ev of bar) if (ev.dyn) { if (ev.dyn === last) delete ev.dyn; else last = ev.dyn; }
  }
  // slurs and hairpins of the tune's own part go with the tune
  if (melIdx >= 0) {
    const melSt = out.parts[melIdx].staves[0];
    const owner = (t) => { const q = at(mel, t); const r = q && (q.src || q.srcAny); return r ? r.pi + ':' + r.si : null; };
    for (const sp of S.src.spans || []) {
      if (sp.kind !== 'slur' && sp.kind !== 'hairpin') continue;
      const part = S.src.parts.findIndex((p) => p.staves.some((st) => st.id === sp.st)); if (part < 0) continue;
      const si = S.src.parts[part].staves.findIndex((st) => st.id === sp.st);
      const a = S.start[sp.a.m] + sp.a.pos, b = S.start[sp.b.m] + sp.b.pos;
      if (sp.kind === 'slur' && (owner(a) !== part + ':' + si || owner(b) !== part + ':' + si)) continue;
      if (sp.kind === 'hairpin' && owner(a) !== part + ':' + si) continue;
      out.spans.push({ id: M.newId(), kind: sp.kind, st: melSt.id, v: 1, a: { ...sp.a }, b: { ...sp.b }, ...(sp.dir ? { dir: sp.dir } : {}) });
    }
  }
  // (and the hairpins of the music go to every other part too, where they have notes)
  const hp = (S.src.spans || []).filter((sp) => sp.kind === 'hairpin');
  const seenHp = new Set();
  for (const sp of hp) {
    const k = sp.a.m + ':' + sp.a.pos + ':' + sp.b.m + ':' + sp.dir; if (seenHp.has(k)) continue; seenHp.add(k);
    out.parts.forEach((part, i) => { if (i === melIdx) return; const st = part.staves[part.staves.length > 1 ? 1 : 0]; if (!st.bars.slice(sp.a.m, sp.b.m + 1).some((b) => b.some((e) => !e.rest))) return; out.spans.push({ id: M.newId(), kind: 'hairpin', st: st.id, v: 1, a: { ...sp.a }, b: { ...sp.b }, dir: sp.dir }); });
  }
  // pickup bar, its length kept
  if (M.pickupOf(S.src)) out.measures[0].pickup = M.pickupOf(S.src);
  out.measures[out.measures.length - 1].bar = out.measures[out.measures.length - 1].bar || 'final';
  M.repairScore(out);
  return out;
}

// The music's own lines when it is made of single lines that each go their way (every staff or
// voice almost always one note at a time), from the highest to the lowest; null otherwise.
function polyLines(S) {
  const by = new Map();
  for (const n of S.notes) { const k = n.pi + ':' + n.si + ':' + n.v; if (!by.has(k)) by.set(k, []); by.get(k).push(n); }
  const total = S.notes.length; const out = [];
  for (const ns of by.values()) {
    if (ns.length < total * 0.04) continue;
    const at = new Map(); for (const n of ns) at.set(n.a, (at.get(n.a) || 0) + 1);
    if ([...at.values()].filter((c) => c > 1).length > at.size * 0.12) return null;
    // (one note at a time: the top one where there are two)
    const line = []; for (const n of ns.slice().sort((x, y) => x.a - y.a || y.midi - x.midi)) { const last = line[line.length - 1]; if (last && last.a === n.a) continue; if (last && last.e > n.a) last.e = n.a; line.push({ a: n.a, e: n.e, midi: n.midi, s: n.s, acc: n.acc, src: n }); }
    out.push({ line, mean: ns.reduce((a, n) => a + n.midi, 0) / ns.length });
  }
  // (two lines doubling each other are one line)
  return out.length ? out.sort((x, y) => y.mean - x.mean).map((x) => x.line) : null;
}
// The harmony of an accompanying piano as one chord a beat: what sounds on the beat, held through
// it; a chord the same as the one before is held on (struck again at a new bar), as a pianist
// accompanying plays it.
function beatChords(S, lines) {
  const out = [];
  for (let m = 0; m < S.n; m++) {
    const tm = M.timeAt(S.src, m), beat = (WHOLE_ / tm[1]) * (tm[1] === 8 && tm[0] % 3 === 0 ? 3 : 1);
    for (let t = S.start[m]; t < S.start[m + 1]; t += beat) {
      const t1 = Math.min(S.start[m + 1], t + beat);
      const now = lines.map((l) => l.find((q) => q.a <= t && q.e > t) || l.find((q) => q.a > t && q.a < t1)).filter(Boolean);
      const ms = [...new Set(now.map((q) => q.midi))].sort((a, b) => a - b);
      const last = out[out.length - 1];
      if (!ms.length) continue;
      if (last && last.e === t && t !== S.start[m] && last.chord.map((q) => q.midi).join() === ms.join()) { last.e = t1; continue; }
      const chord = ms.map((md) => { const q = now.find((x) => x.midi === md); return { midi: md, s: q.s, acc: q.acc }; });
      out.push({ a: t, e: t1, midi: chord[chord.length - 1].midi, s: chord[chord.length - 1].s, acc: chord[chord.length - 1].acc, chord });
    }
  }
  return out;
}
// Several lines of harmony as one line of chords (a piano's right hand): a new chord wherever any
// voice moves or strikes again.
function chordLine(lines) {
  const times = new Set(); for (const l of lines) for (const q of l) { times.add(q.a); times.add(q.e); }
  const ts = [...times].sort((a, b) => a - b), out = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const t = ts[i], t1 = ts[i + 1];
    const now = lines.map((l) => l.find((q) => q.a <= t && q.e > t)).filter(Boolean);
    if (!now.length) continue;
    const struck = now.some((q) => q.a === t);
    const last = out[out.length - 1];
    const same = last && last.e === t && last.chord.length === now.length && last.chord.every((q, k) => q.midi === now.slice().sort((x, y) => x.midi - y.midi)[k].midi);
    if (same && !struck) { last.e = t1; continue; }
    const chord = now.slice().sort((x, y) => x.midi - y.midi).map((q) => ({ ...q, line: q }));
    out.push({ a: t, e: t1, midi: chord[chord.length - 1].midi, s: chord[chord.length - 1].s, acc: chord[chord.length - 1].acc, chord });
  }
  // (a note of a voice that goes on through the next chord, not struck again: tied into it)
  for (let i = 0; i < out.length - 1; i++) {
    const q = out[i], nx = out[i + 1]; if (q.e !== nx.a) continue;
    for (const n of q.chord) if (nx.chord.some((x) => x.line === n.line && n.line.a < nx.a)) n.held = true;
  }
  for (const q of out) for (const n of q.chord) delete n.line;
  return out;
}
export const _test = { readSource, melodyLine, bassLine, innerVoices, placeOctaves, comfort };
