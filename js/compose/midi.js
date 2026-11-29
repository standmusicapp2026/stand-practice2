// Standard MIDI file (type 1) of a score: one track for each instrument, played as Stand plays it
// (repeats, endings, D.C., dynamics, articulations, ornaments written out, rit. and accel.).
// The notes are placed in musical time (beats and bars, as Sibelius, Dorico and MuseScore write MIDI),
// with a tempo on every beat taken from how Stand plays it, so rit., accel. and fermatas still sound
// in a DAW while the notes stay on the beat; time signatures where they change, a pickup bar as a
// short first bar.
import { buildTimeline } from './playback.js';
import { timeAt, barTicks, pickupOf, expandBarRepeats } from './model.js';

// the General MIDI program for each of Stand's sounds
const PROGRAM = {
  piano: 0, epiano: 4, harpsichord: 6, celesta: 8, organ: 19, accordion: 21,
  guitar: 24, steelguitar: 25, eguitar: 27, ebass: 33, jazzbass: 32, banjo: 105,
  violin: 40, viola: 41, cello: 42, bass: 43, violins: 48, violas: 48, cellos: 48, basses: 48, tremolo: 44, pizz: 45, harp: 46, timpani: 47, strings: 48,
  choir: 52, oohs: 53, trumpet: 56, trombone: 57, tuba: 58, horn: 60, brass: 61,
  sopsax: 64, altosax: 65, tenorsax: 66, barisax: 67, oboe: 68, englishhorn: 69, bassoon: 70, clarinet: 71,
  piccolo: 72, flute: 73, recorder: 74,
  glockenspiel: 9, vibraphone: 11, marimba: 12, xylophone: 13, bells: 14, woodblock: 115, drum: 118, snare: 118, bassdrum: 118, toms: 118, cymbals: 120, suspcymbal: 120, tambourine: 118, bongos: 118, triangle: 113, 
};
const PPQ = 480;
const vlq = (n) => { n = Math.max(0, Math.round(n)); const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
const str = (s) => [...new TextEncoder().encode(s)];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [(n >>> 8) & 255, n & 255];
function chunk(type, data) { return [...str(type), ...u32(data.length), ...data]; }
function track(events) {
  // events: [tick, order, bytes]; note-offs before note-ons at the same moment
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const data = []; let last = 0;
  for (const [t, , bytes] of events) { data.push(...vlq(t - last), ...bytes); last = t; }
  data.push(0, 0xff, 0x2f, 0);
  return chunk('MTrk', data);
}

export function toMidi(score0) {
  const score = expandBarRepeats(score0);
  const tl = buildTimeline(score, { humanize: false });
  const order = tl.order, bs = tl.barStart, tAt = tl.tAt;
  // the played bars, one after another, in ticks (480 to the quarter, as in the score)
  const kTick = [0]; for (let k = 0; k < order.length; k++) kTick.push(kTick[k] + barTicks(timeAt(score, order[k])));
  // which time through a bar a note belongs to: the pass whose start is nearest before it
  const passOf = (n) => { let best = -1; for (let k = 0; k < order.length; k++) { if (order[k] !== n.m) continue; if (bs[k] <= n.t + 0.25) best = k; else if (best < 0) best = k; } return best; };
  // seconds a tick at a place of the music (the speed there, from the time map)
  const secPerTick = (k, pos) => { const L = barTicks(timeAt(score, order[k])); const a = Math.max(0, Math.min(pos, L - 60)), b = Math.min(L, a + 120); const d = tAt(k, b) - tAt(k, a); return d > 0 ? d / (b - a) : 60 / (96 * 480); };
  const tickOf = (n) => {
    const k = passOf(n); if (k < 0) return { on: Math.round(n.t / (60 / (96 * 480))), off: 0 };
    const pos = n.pos || 0, on0 = kTick[k] + pos, spt = secPerTick(k, pos);
    const on = Math.max(0, Math.round(on0 + (n.t - tAt(k, pos)) / spt));   // (a grace note: a little before or on the beat)
    // (no note runs past the end of the piece: the file ends at the final barline)
    return { on, off: Math.min(kTick[order.length], on + Math.max(10, Math.round(Math.max(0.02, n.dur) / spt))) };
  };
  const tracks = [];
  const meta = [[0, 0, [0xff, 0x03, ...vlq(str(score.title || 'Score').length), ...str(score.title || 'Score')]]];
  // time signatures: where they change, the pickup as a bar of its own length
  let lastSig = '';
  order.forEach((m, k) => {
    const t = timeAt(score, m), len = barTicks(t);
    let num = t[0], den = t[1];
    if (len !== barTicks(t.slice(0, 2))) { for (const d of [den, 8, 16, 32]) { const u = 1920 / d; if (len % u === 0) { num = len / u; den = d; break; } } }
    const sig = num + '/' + den;
    if (sig !== lastSig) { meta.push([kTick[k], 0, [0xff, 0x58, 4, num, Math.round(Math.log2(den)), 24, 8]]); lastSig = sig; }
  });
  // a tempo on every beat (only where it changes)
  let lastUs = -1;
  order.forEach((m, k) => {
    const t = timeAt(score, m), len = barTicks(t), beat = 1920 / t[1] * (t[1] === 8 && t[0] % 3 === 0 && t[0] > 3 ? 3 : 1);
    for (let p = 0; p < len; p += beat) {
      const d = tAt(k, Math.min(len, p + beat)) - tAt(k, p), ticks = Math.min(len, p + beat) - p;
      const us = Math.max(1, Math.round((d / ticks) * 480 * 1e6));
      if (!(Math.abs(us - lastUs) <= lastUs * 0.01)) { meta.push([kTick[k] + p, 0, [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]]); lastUs = us; }
    }
  });
  if (!meta.some((e) => e[2][1] === 0x51)) meta.push([0, 0, [0xff, 0x51, 3, 0x09, 0x89, 0x68]]);
  tracks.push(track(meta));
  // one track per instrument, each on its own channel (10 is kept for drums)
  let ch = 0;
  score.parts.forEach((p) => {
    const mine = tl.notes.filter((n) => n.part === p.id);
    const unpitched = mine.length && /drum|woodblock/.test(mine[0].sid);
    const c = unpitched ? 9 : ch;
    if (!unpitched) { ch++; if (ch === 9) ch++; if (ch > 15) ch = 15; }
    const ev = [];
    const name = p.name || 'Part';
    ev.push([0, 0, [0xff, 0x03, ...vlq(str(name).length), ...str(name)]]);
    // the sound may change along the way (pizz. and arco): a program change each time
    let prog = -1;
    const lastOff = new Map();   // key → its note-off, moved earlier when the same key sounds again
    for (const n of mine.slice().sort((a, b) => a.t - b.t)) {
      const pr = n.kind === 'pizz' ? PROGRAM.pizz : n.kind === 'trem' ? PROGRAM.tremolo : PROGRAM[n.sid] ?? 0;
      const { on, off } = tickOf(n);
      if (pr !== prog && !unpitched) { ev.push([on, 1, [0xc0 | c, pr]]); prog = pr; }
      const key = Math.max(0, Math.min(127, Math.round(n.midi)));
      const vel = Math.max(1, Math.min(127, Math.round(20 + (n.vel || 0.6) * 107)));
      const prev = lastOff.get(key);
      if (prev && prev[0] > on) prev[0] = on;
      const offEv = [Math.max(on + 1, off), 0, [0x80 | c, key, 0]];
      ev.push([on, 2, [0x90 | c, key, vel]], offEv);
      lastOff.set(key, offEv);
    }
    if (prog < 0 && !unpitched) ev.push([0, 1, [0xc0 | c, 0]]);
    tracks.push(track(ev));
  });
  const head = chunk('MThd', [...u16(1), ...u16(tracks.length), ...u16(PPQ)]);
  return new Blob([new Uint8Array([...head, ...tracks.flat()])], { type: 'audio/midi' });
}
