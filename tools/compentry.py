# Compose note input, the way a player writes:
#  - keyboard: a rest tapped, then 5 C D E F G 4 A B C: the notes start on that rest (Sibelius' keys)
#  - Pencil: quarters, eighths and sixteenths written note after note, the pen landing a little off
#    sideways (0.6 of a space): every note at its intended place and pitch
import asyncio, os, json, random, sys
from playwright.async_api import async_playwright
async def J(pg, js, arg=None): return await pg.evaluate("async (arg) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); " + js + " }", arg)
async def open_app(p, _):
    b = await p.chromium.launch(); pg = await (await b.new_context(viewport={'width': 1366, 'height': 1024})).new_page()
    await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
    await J(pg, "document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); const w = document.querySelector('#welcome'); if (w) w.hidden = true;")
    return b, pg, errs
async def new_comp(pg, insts, bars=8):
    await J(pg, "const E = await import('/js/compose/editor.js'); await E.createComposition({ insts: arg.insts, time: [4, 4], bars: arg.bars }); await sleep(900); document.querySelectorAll('.tour').forEach((t) => t.remove());", {'insts': insts, 'bars': bars})
async def main():
    rnd = random.Random(11)
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, 'land')
        await new_comp(pg, ['cello'], bars=8)
        await J(pg, "const C = window.__compose; const st = C.score.parts[0].staves[0]; C.sel.clear(); C.sel.add(st.bars[0][0].id); window.__composeTest.syncSelBar();")
        for k in ['5', 'c', 'd', 'e', 'f', 'g', '4', 'a', 'b', 'c']: await pg.keyboard.press(k); await pg.wait_for_timeout(50)
        r = await J(pg, "const C = window.__compose; const N = ['C','D','E','F','G','A','B']; return C.score.parts[0].staves[0].bars.slice(0, 2).map((bar) => bar.map((e) => e.rest ? 'r' + e.t : N[e.notes[0].s % 7] + Math.floor(e.notes[0].s / 7) + '/' + e.t).join(' '))")
        print('ok  ' if r == ['C3/4 D3/4 E3/4 F3/4', 'G3/4 A3/8 B3/8 C4/8 r8 r4'] else 'FAIL', 'keyboard from a tapped rest', r)
        await J(pg, "document.querySelector('#cpPal').classList.add('folded'); window.__composeRelayout(); await sleep(300); window.__compose.lastTyped = null;")
        for dur, m0 in [(4, 3), (8, 4), (16, 6)]:
            await J(pg, "const C = window.__compose; C.tool.dur = arg; C.tool.dots = 0; C.tool.rest = false; C.mode = 'write'; C.lastPen = null;", dur)
            ok = tot = 0
            for m in [m0, m0 + 1] if dur == 16 else [m0]:
                for i in range(dur):
                    want = rnd.randint(18, 30)
                    info = await J(pg, """const C = window.__compose; const [m, i, dur] = arg; const tick = i * 1920 / dur;
                      for (let pi = 0; pi < C.hits.length; pi++) { const h = C.hits[pi]; const s = h.staves.find((q) => q.measures.some((x) => x.m === m)); const mm = s && s.measures.find((q) => q.m === m); if (!mm) continue;
                        const r = C.pages[pi].pg.getBoundingClientRect(), k = C.pages[pi].k; const on = mm.onsets.find((o) => o.t === tick); const ext = [...mm.onsets, { t: mm.total, x: mm.x1 - 1 }].sort((a, b) => a.t - b.t);
                        let x = on ? on.x : null; if (x === null) { for (let j = 0; j < ext.length - 1; j++) if (tick >= ext[j].t && tick < ext[j + 1].t) x = ext[j].x + (tick - ext[j].t) / (ext[j + 1].t - ext[j].t) * (ext[j + 1].x - ext[j].x); }
                        return { left: r.left, top: r.top, k, x: x + 0.6, y0: s.y }; } return null;""", [m, i, dur])
                    x = info['x'] + rnd.gauss(0, 0.6); y = info['y0'] + 4 - (want - 18) / 2
                    await pg.mouse.move(info['left'] + x * info['k'], info['top'] + y * info['k']); await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(50)
                    got = await J(pg, "const C = window.__compose, M = await import('/js/compose/model.js'); const [m, i, dur] = arg; const bar = C.score.parts[0].staves[0].bars[m]; const t = M.timeAt(C.score, m); let pos = 0; for (const e of bar) { if (pos === i * 1920 / dur) return e.rest ? null : [e.notes[0].s, e.t]; pos += M.ticksOf(e, t); } return null;", [m, i, dur])
                    tot += 1; ok += 1 if got == [want, dur] else 0
            print('ok  ' if ok == tot else 'FAIL', f'Pencil, 1/{dur} notes one after another: {ok} of {tot} where meant')
        print('FAIL page errors' if errs else 'ok   no page errors', errs[:3]); await b.close()
asyncio.run(main())
