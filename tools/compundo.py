# Compose undo/redo stress: 200 random real edits (notes, pitches, values, transposing, copy and
# paste, cut, time and key changes, marks, hairpins, bars added), then undo every one (each step must
# give back exactly the score before it, the first the empty score), then redo every one (exactly the
# score after it); the time each undo and redo takes on a big score too.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8838'); N = int(os.environ.get('NEDITS', '200'))
JS = r"""async (N) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const E = await import('/js/compose/editor.js'), M = await import('/js/compose/model.js');
  await E.createComposition({ title: 'Undo', insts: ['violin', 'cello', 'piano'], time: [4, 4], bars: 12 }); await sleep(800);
  const C = window.__compose, T = window.__composeTest;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = (a) => a[Math.floor(rnd() * a.length)];
  const S = () => JSON.stringify(C.score);
  const states = [S()], ops = [], errs = [];
  const evs = () => { const out = []; for (const st of M.allStaves(C.score)) st.bars.forEach((b, m) => b.forEach((ev) => out.push({ st, m, ev }))); return out; };
  const notes = () => evs().filter((x) => !x.ev.rest && x.ev.notes && x.ev.notes.length);
  const sel1 = (x) => { C.selBars = null; C.sel.clear(); C.sel.add(x.ev.id); };
  let guard = 0;
  while (states.length <= N && guard++ < N * 6) {
    const k = pick(['write', 'write', 'write', 'semis', 'dur', 'transpose', 'paste', 'cut', 'time', 'key', 'art', 'dyn', 'hairpin', 'slur', 'bars', 'respell', 'text']);
    const before = C.undo.length;
    try {
      const sts = M.staffInfo(C.score); const si = pick(sts); const st = M.allStaves(C.score).find((x) => x.id === si.st);
      const nm = C.score.measures.length;
      if (k === 'write') { C.mode = 'write'; C.tool.dur = pick([2, 4, 4, 8]); C.tool.dots = 0; const m = Math.floor(rnd() * nm); const tot = M.barTicks(M.timeAt(C.score, m)); T.commitWrite({ staff: { st: si.st, inst: si.inst }, meas: { m }, t: Math.floor(rnd() * tot / 240) * 240, p: Math.floor(rnd() * 12) - 4 }); }
      else if (k === 'semis') { const x = pick(notes()); if (x) { sel1(x); T.moveSemis(pick([-2, -1, 1, 2])); } }
      else if (k === 'dur') { const x = pick(notes()); if (x) { sel1(x); T.setDuration(pick([1, 2, 4, 8, 16])); } }
      else if (k === 'transpose') { const m = Math.floor(rnd() * nm); T.selectBars(0, M.staffInfo(C.score).length - 1, m, Math.min(nm - 1, m + 1)); T.transpose(pick([-2, 1, 3]), null); }
      else if (k === 'paste') { const m = Math.floor(rnd() * (nm - 1)); T.selectBars(0, 0, m, m); T.copySel(); const c = window.__compose.clip; if (c) T.pasteClip(c, { st: M.allStaves(C.score)[0], m: Math.min(nm - 1, m + 1), pos: 0 }); }
      else if (k === 'cut') { const x = pick(notes()); if (x) { sel1(x); T.cutSel(); } }
      else if (k === 'time') { T.applySig('time', pick([[3, 4], [4, 4], [6, 8], [2, 4]]), st, Math.floor(rnd() * nm)); }
      else if (k === 'key') { T.applySig('key', pick([-3, -1, 0, 2, 4]), st, Math.floor(rnd() * nm)); }
      else if (k === 'art') { const x = pick(notes()); if (x) T.edit(() => { x.ev.art = [pick(['stacc', 'acc', 'ten', 'ferm', 'down', 'up', 'harm'])]; }); }
      else if (k === 'dyn') { const x = pick(notes()); if (x) T.edit(() => { x.ev.dyn = pick(['pp', 'p', 'mf', 'f', 'sfz']); }); }
      else if (k === 'text') { const x = pick(notes()); if (x) T.edit(() => { x.ev.txt = pick(['pizz.', 'arco', 'dolce', 'rit.']); x.ev.fing = pick(['1', '2', '4']); }); }
      else if (k === 'hairpin' || k === 'slur') { const ns = notes().filter((y) => y.st.id === si.st); if (ns.length > 1) { const a = pick(ns), b = pick(ns); const [p, q] = a.m < b.m || (a.m === b.m) ? [a, b] : [b, a]; T.edit(() => { C.score.spans = C.score.spans || []; C.score.spans.push({ id: M.newId(), kind: k, st: si.st, v: 1, dir: k === 'hairpin' ? pick(['<', '>']) : undefined, a: { m: p.m, pos: 0 }, b: { m: q.m, pos: 0 } }); }); } }
      else if (k === 'bars') { T.edit(() => M.addBars(C.score, Math.floor(rnd() * nm), 1)); }
      else if (k === 'respell') { const x = pick(notes()); if (x) { sel1(x); T.respell(); } }
    } catch (e) { errs.push(k + ': ' + e.message); }
    if (C.undo.length > before || (C.undo.length === before && before >= 150 && S() !== states[states.length - 1])) { states.push(S()); ops.push(k); }
    else if (S() !== states[states.length - 1]) { errs.push('changed without an undo step: ' + k); states.push(S()); ops.push(k + '!'); }
  }
  const steps = states.length - 1, final = S(), undoMs = [], bad = [];
  for (let i = steps; i > 0; i--) { const t0 = performance.now(); T.undo(); undoMs.push(performance.now() - t0); if (S() !== states[i - 1]) bad.push('undo to ' + (i - 1) + ' (' + ops[i - 1] + ')'); }
  const backToStart = S() === states[0];
  const redoMs = [], badR = [];
  for (let i = 1; i <= steps; i++) { const t0 = performance.now(); T.redo(); redoMs.push(performance.now() - t0); if (S() !== states[i]) badR.push('redo to ' + i + ' (' + ops[i - 1] + ')'); }
  const counts = {}; ops.forEach((o) => counts[o] = (counts[o] || 0) + 1);
  const mx = (a) => Math.round(Math.max(...a)), avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  return { steps, counts, backToStart, final: S() === final, bad: bad.slice(0, 5), nBad: bad.length, badR: badR.slice(0, 5), nBadR: badR.length, errs: errs.slice(0, 8), undoMs: [avg(undoMs), mx(undoMs)], redoMs: [avg(redoMs), mx(redoMs)], kb: Math.round(final.length / 1024) };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 1024, 'height': 1366}, has_touch=True)).new_page()
        await pg.add_init_script('window.__noTour = true;')
        perr = []; pg.on('pageerror', lambda e: perr.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); }"); await pg.wait_for_timeout(400)
        r = await pg.evaluate(JS, N)
        print(json.dumps(r))
        ok = lambda c, m: print(('ok   ' if c else 'FAIL ') + m)
        ok(r['steps'] >= N, f"{r['steps']} edits made")
        ok(r['nBad'] == 0, f"every undo gives back the score before that edit ({r['nBad']} wrong)")
        ok(r['backToStart'], 'undoing all of them gives back the empty score')
        ok(r['nBadR'] == 0 and r['final'], f"redoing all of them gives back every step and the last score ({r['nBadR']} wrong)")
        ok(not [e for e in r['errs'] if 'without an undo' in e], 'no edit changes the score without an undo step')
        ok(not perr, f'no page errors {perr[:3]}')
        await b.close()
asyncio.run(main())
