# Listening check of Compose playback: small scores rendered to WAV, measured (loudness, length, pitch)
import asyncio, json, os, sys, base64, numpy as np
from playwright.async_api import async_playwright
OUT = os.environ.get('WAVOUT', '/tmp/wavout'); os.makedirs(OUT, exist_ok=True)
JS = r"""
async (name) => {
  const M = await import('/js/compose/model.js'), P = await import('/js/compose/playback.js');
  globalThis.__noNorm = true; if (globalThis.__T_NOCOMP) globalThis.__noComp = true;
  const mk = (insts, bars, bpm = 120) => { const s = M.newScore({ title: name, insts, bars, bpm }); s.spans = s.spans || []; return s; };
  const N = (s, t = 4, x = {}) => ({ id: M.newId(), t, dots: 0, notes: (Array.isArray(s) ? s : [s]).map((q) => typeof q === 'object' ? q : { s: q, a: 0 }), ...x });
  const R = (t = 4) => ({ id: M.newId(), t, dots: 0, rest: true, notes: [] });
  const put = (S, pi, si, m, evs) => { const st = S.parts[pi].staves[si]; let pos = 0; for (const e of evs) { M.writeEvent(S, st, m, pos, e); pos += M.evTicks(e); } };
  let S; const _mk = mk;
  if (name === 'dyn') { S = mk(['cello'], 2); put(S, 0, 0, 0, [N(26, 2, { dyn: 'pp' }), N(26, 2, { dyn: 'p' })]); put(S, 0, 0, 1, [N(26, 2, { dyn: 'mf' }), N(26, 2, { dyn: 'ff' })]); }
  if (name === 'hairpin') { S = mk(['cello'], 3); put(S, 0, 0, 0, [26, 26, 26, 26].map((p, i) => N(p, 4, i ? {} : { dyn: 'p' }))); put(S, 0, 0, 1, [26, 26, 26, 26].map((p) => N(p, 4))); put(S, 0, 0, 2, [N(26, 1, { dyn: 'f' })]);
    S.spans.push({ id: M.newId(), kind: 'hairpin', st: S.parts[0].staves[0].id, v: 1, dir: '<', a: { m: 0, pos: 0 }, b: { m: 1, pos: 1440 } }); }
  if (name === 'long') { S = mk(['cello'], 2, 40); put(S, 0, 0, 0, [N(26, 1, { dyn: 'p' })]); put(S, 0, 0, 1, [N(26, 1, { dyn: 'f' })]); }
  if (name.startsWith('long_')) { S = mk([name.slice(5)], 2, 40); const p = name === 'long_trumpet' ? 32 : name === 'long_cellos' ? 26 : 33; put(S, 0, 0, 0, [N(p, 1, { dyn: 'p' })]); put(S, 0, 0, 1, [N(p, 1, { dyn: 'f' })]); }
  if (name === 'hpone') { S = mk(['cello'], 2); put(S, 0, 0, 0, [N(26, 1, { dyn: 'p' })]); put(S, 0, 0, 1, [N(26, 1, { dyn: 'f' })]);
    S.spans.push({ id: M.newId(), kind: 'hairpin', st: S.parts[0].staves[0].id, v: 1, dir: '<', a: { m: 0, pos: 0 }, b: { m: 0, pos: 1440 } }); }
  if (name === 'arts') { S = mk(['cello'], 2, 60); put(S, 0, 0, 0, [N(26, 4, { dyn: 'mf' }), R(4), N(26, 4, { art: ['stacc'] }), R(4)]); put(S, 0, 0, 1, [N(26, 4, { art: ['acc'] }), R(4), N(26, 4, { art: ['ten'] }), R(4)]); }
  if (name === 'pizz') { S = mk(['cello'], 2, 60); put(S, 0, 0, 0, [N(26, 4, { dyn: 'mf', txt: 'pizz.' }), R(4), N(26, 4), R(4)]); put(S, 0, 0, 1, [N(26, 4, { txt: 'arco' }), R(4), N(26, 4), R(4)]); }
  if (name === 'harm') { S = mk(['cello'], 2, 60);
    // artificial: A3 stopped, D4 touched (a 4th) sounds A5; then a 5th touched (E4) sounds E5
    put(S, 0, 0, 0, [N([{ s: 26, a: 0 }, { s: 29, a: 0, head: 'harm' }], 2, { dyn: 'mf' }), N([{ s: 26, a: 0 }, { s: 30, a: 0, head: 'harm' }], 2)]);
    // natural: A4 with the circle; a lone diamond D3 (the 5th of the G string: sounds D4)
    put(S, 0, 0, 1, [N(33, 2, { art: ['harm'] }), N({ s: 22, a: 0, head: 'harm' }, 2)]); }
  if (name === 'ped' || name === 'noped') { S = mk(['piano'], 2, 60); S.sound = { ...(S.sound || {}), style: 'straight' };
    put(S, 0, 0, 0, [N([28, 30, 32], 4, { dyn: 'mf', art: ['stacc'] }), R(4), R(2)]); put(S, 0, 0, 1, [N([28, 30, 32], 4, { art: ['stacc'] }), R(4), R(2)]);
    if (name === 'ped') S.spans.push({ id: M.newId(), kind: 'ped', st: S.parts[0].staves[0].id, v: 1, a: { m: 1, pos: 0 }, b: { m: 1, pos: 1440 } }); }
  const tl = P.buildTimeline(S, { from: 0, humanize: false });
  const blob = await P.renderAudio(S);
  const b = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return { wav: btoa(bin), notes: tl.notes.map((n) => ({ sid: n.sid, midi: n.midi, t: +n.t.toFixed(3), dur: +n.dur.toFixed(3), vel: +n.vel.toFixed(3), art: n.art, kind: n.kind, harm: n.harm || undefined, env: n.env || undefined })) };
}
"""
def readwav(path):
    d = open(path, 'rb').read(); i = 12; fmt = None
    while i < len(d):
        cid, sz = d[i:i+4], int.from_bytes(d[i+4:i+8], 'little')
        if cid == b'fmt ': ch, sr, bits = int.from_bytes(d[i+10:i+12],'little'), int.from_bytes(d[i+12:i+16],'little'), int.from_bytes(d[i+22:i+24],'little')
        if cid == b'data': raw = d[i+8:i+8+sz]; break
        i += 8 + sz + (sz & 1)
    if bits == 24:
        a = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3).astype(np.int32); x = (a[:,0] | (a[:,1] << 8) | (a[:,2] << 16)); x = np.where(x >= 1 << 23, x - (1 << 24), x) / float(1 << 23)
    else: x = np.frombuffer(raw, dtype=np.int16) / 32768.0
    return x.reshape(-1, ch).mean(axis=1), sr
def db(x): return 20 * np.log10(max(1e-9, x))
def rms(x, sr, t0, t1): a = x[int(t0*sr):int(t1*sr)]; return float(np.sqrt(np.mean(a*a))) if len(a) else 0
def env(x, sr, hop=0.01):
    n = int(hop*sr); m = len(x)//n; return np.sqrt((x[:m*n].reshape(m, n)**2).mean(axis=1))
def pitch(x, sr, t0, t1):
    a = x[int(t0*sr):int(t1*sr)]; a = a * np.hanning(len(a)); f = np.abs(np.fft.rfft(a, 1 << 17)); fr = np.fft.rfftfreq(1 << 17, 1/sr)
    lo = fr > 50; k = np.argmax(f * lo); return 69 + 12*np.log2(fr[k]/440)
def soundlen(e, k0, hop=0.01, below=20):
    # from onset k0: how long the envelope stays within `below` dB of its peak
    seg = e[k0:k0+int(1.5/hop)]; pk = seg.max(); thr = pk * 10**(-below/20); j = 0
    while j < len(seg) and (seg[j] >= thr or j < np.argmax(seg)): j += 1
    return j*hop
async def main():
    names = sys.argv[1:] or ['dyn', 'hairpin', 'hpone', 'arts', 'pizz', 'harm', 'ped', 'noped']
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width':1024,'height':1366})).new_page()
        await pg.add_init_script('window.__noTour = true;' + ('window.__T_NOCOMP = true;' if os.environ.get('NOCOMP') else ''))
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT','8838') + '/index.html'); await pg.wait_for_timeout(1500)
        for n in names:
            r = await pg.evaluate(JS, n); path = f'{OUT}/{n}.wav'; open(path, 'wb').write(base64.b64decode(r['wav'])); res[n] = (path, r['notes'])
            if n == 'harm': print(('ok   ' if sorted({q['midi'] for q in r['notes']}) == [62, 69, 76, 81] else 'FAIL ') + 'harmonics sound where a string player makes them: ' + str(sorted({q['midi'] for q in r['notes']})))
        print('page errors', errs[:3]); await b.close()
    off = 0.2
    for n, (path, notes) in res.items():
        x, sr = readwav(path); e = env(x, sr)
        print(f'== {n}  ({len(x)/sr:.1f}s)')
        seen = []
        for q in notes:
            if (q['t'], q['midi']) in seen: continue
            seen.append((q['t'], q['midi']))
            t0 = off + q['t']; k0 = int(t0/0.01)
            if k0 + 20 >= len(e) or q['dur'] < 0.02: print('  (skipped)', q); continue
            pk = db(e[k0:k0+int(min(q['dur'],1.0)/0.01)+1].max()); first = db(e[k0:k0+12].max()); ke = min(len(e), k0+int(q['dur']/0.01)); last = db(e[max(k0, ke-15):max(k0+1, ke)].max())
            ln = soundlen(e, k0); pt = pitch(x, sr, t0 + 0.08, t0 + min(q['dur'], 0.9))
            print(f"  t={q['t']:5.2f} midi={q['midi']:3d} sid={q['sid']:6s} kind={q['kind']} art={q['art']} vel={q['vel']:.2f} dur={q['dur']:.2f} | peak {pk:6.1f} dB  first {first:6.1f}  last {last:6.1f}  heard {ln:.2f}s  pitch {pt:5.1f}" + ('  env' + json.dumps(q['env']) if q.get('env') else ''))
if os.environ.get('ENVOF'):
    x, sr = readwav(os.environ['ENVOF']); e = env(x, sr, 0.1); print(' '.join(f'{db(v):.0f}' for v in e))
else:
    asyncio.run(main())
    if os.environ.get('CHECK'):
        W = OUT
        def lvl(n, t0, t1): x, sr = readwav(f'{W}/{n}.wav'); return db(rms(x, sr, 0.2 + t0, 0.2 + t1))
        ok = lambda c, m: print(('ok   ' if c else 'FAIL ') + m)
        ok(lvl('long', 4.0, 5.0) > lvl('long', 0.6, 1.2) - 6, f"a held p note on the cello keeps sounding (at 4-5 s {lvl('long', 4.0, 5.0):.1f} dB, at 1 s {lvl('long', 0.6, 1.2):.1f} dB)")
        d = [lvl('dyn', t + 0.3, t + 0.9) for t in (0, 1, 2, 3.02)]; ok(all(b > a + 1 for a, b in zip(d, d[1:])), f'pp < p < mf < ff {[round(v, 1) for v in d]}')
        h = [lvl('hairpin', t, t + 0.4) for t in (0, 1, 2, 3)]; ok(all(b > a for a, b in zip(h, h[1:])), f'a crescendo grows note by note {[round(v, 1) for v in h]}')
        ok(lvl('hpone', 1.1, 1.5) > lvl('hpone', 0.3, 0.7) + 4, f"a crescendo on one long note grows within it {lvl('hpone', 0.3, 0.7):.1f} -> {lvl('hpone', 1.1, 1.5):.1f}")
        ok(lvl('arts', 2.6, 3.0) < lvl('arts', 0.6, 0.9) - 8, 'a staccato note stops early')
        ok(lvl('pizz', 0.6, 0.9) < lvl('pizz', 0.0, 0.2) - 5 and lvl('pizz', 4.6, 4.9) > lvl('pizz', 0.6, 0.9) + 3, f"pizz. rings away, arco holds again {lvl('pizz', 0.0, 0.2):.1f} {lvl('pizz', 0.6, 0.9):.1f} {lvl('pizz', 4.6, 4.9):.1f}")
        ok(lvl('ped', 5.5, 6.5) > lvl('noped', 5.5, 6.5) + 10, 'a staccato chord under the pedal rings on')
