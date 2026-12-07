# Theory pages: a melody and a rhythm changed by touch in their chooser — a note tapped, given another
# length, moved, sharpened, made a rest, a note added, a bar added; what comes out still reads and adds up.
import asyncio, os, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { document.querySelector('#welGo')?.click(); setTimeout(() => document.querySelector('.tour-skip')?.click(), 300); }"); await pg.wait_for_timeout(700)
        ok = True
        def chk(c, m):
            nonlocal ok; print(('ok   ' if c else 'FAIL ') + m); ok = ok and c
        await pg.evaluate("""async () => { const E = await import('/js/exam.js'); window.__E = E; window.__res = undefined;
          E.openExamDialog({ kind: 'melody', clef: 'treble', key: 0, time: '4/4', s: 'C4/q D4/q E4/q F4/q | G4/h G4/h |.' }).then((v) => { window.__res = v; }); }""")
        await pg.wait_for_timeout(600)
        # the canvas: tap the second note
        box = await pg.evaluate("(() => { const r = document.querySelector('.ex-dlg .sd-paper canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        sel0 = await pg.evaluate("[...document.querySelectorAll('.ex-tools .mus-b.on')].map(b => b.dataset.d).join()")
        chk(sel0 == 'h', f'the last note is chosen at first (a half: {sel0})')
        # find x of each note: tap across the canvas until the chosen length shows a quarter
        await pg.evaluate("document.querySelector('.ex-tools button[aria-label=\"Previous note\"]').click()")
        for _ in range(4): await pg.evaluate("document.querySelector('.ex-tools button[aria-label=\"Previous note\"]').click()")
        await pg.evaluate("document.querySelector('.ex-tools button[aria-label=\"Next note\"]').click()")   # the second note, D4
        await pg.evaluate("document.querySelector('.ex-tools .mus-b[data-d=\"8\"]').click()")
        s1 = await pg.evaluate("document.querySelector('.ex-melody').value")
        chk(s1.startswith('C4/q [D4/8') or 'D4/8' in s1, f'the second note made a quaver ({s1})')
        await pg.evaluate("document.querySelector('.ex-tools button[aria-label=\"Higher\"]').click()")
        await pg.evaluate("[...document.querySelectorAll('.ex-tools .acc')].find(b => b.dataset.acc === '1').click()")
        s2 = await pg.evaluate("document.querySelector('.ex-melody').value")
        chk('E#4/8' in s2, f'moved up a step and sharpened ({s2})')
        await pg.evaluate("[...document.querySelectorAll('.ex-tools button')].find(b => b.textContent === 'Add a note').click()")
        s3 = await pg.evaluate("document.querySelector('.ex-melody').value")
        chk('[E#4/8 E#4/8]' in s3, f'a note added after it, beamed with it ({s3})')
        bad = await pg.evaluate("document.querySelector('.ex-what').textContent")
        chk('Every bar adds up' in bad, f'the bar adds up again ({bad})')
        await pg.evaluate("[...document.querySelectorAll('.ex-tools button')].find(b => b.textContent === 'Add a bar').click()")
        s4 = await pg.evaluate("document.querySelector('.ex-melody').value")
        chk(s4.endswith('| r/w |.'), f'an empty bar added before the end ({s4})')
        # tap the staff on the chosen rest, higher: it becomes a note there
        await pg.evaluate("[...document.querySelectorAll('.ex-tools button')].find(b => b.getAttribute('aria-label') === 'Rest').click()")
        s5 = await pg.evaluate("document.querySelector('.ex-melody').value")
        chk(not s5.split('|')[-2].strip().startswith('r'), f'the rest made a note ({s5})')
        await pg.screenshot(path='/home/claude/shots/extouch_mel.png')
        # a tap on the canvas chooses the nearest note (the first one, at the left)
        await pg.mouse.click(box[0] + box[2] * 0.22, box[1] + box[3] * 0.5); await pg.wait_for_timeout(200)
        await pg.mouse.click(box[0] + box[2] * 0.22, box[1] + box[3] * 0.25); await pg.wait_for_timeout(200)
        s6 = await pg.evaluate("document.querySelector('.ex-melody').value")
        print('after taps', s6)
        chk(s6 != s5 and 'G5/' in s6, 'a note tapped, then tapped again higher: it moved there')
        keepOn = await pg.evaluate("!document.querySelector('.ask-row .btn.primary').disabled")
        chk(keepOn, 'Keep can be tapped')
        await pg.evaluate("document.querySelector('.ask-row .btn.primary').click()"); await pg.wait_for_timeout(300)
        res = await pg.evaluate("window.__res")
        chk(res and res['s'] == s6, 'Keep gives back the melody as changed')
        # a rhythm
        await pg.evaluate("""() => { window.__res = undefined; window.__E.openExamDialog({ kind: 'rhythm', time: '3/4', r: 'q q q | h q' }).then((v) => { window.__res = v; }); }""")
        await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.ex-tools .mus-b[data-d=\"8\"]').click()")
        r1 = await pg.evaluate("document.querySelector('.ex-rhythm').value")
        chk(r1 == 'q q q | h 8', f'the last note made a quaver ({r1})')
        await pg.evaluate("[...document.querySelectorAll('.ex-tools button')].find(b => b.textContent === 'Add a note').click()")
        r2 = await pg.evaluate("document.querySelector('.ex-rhythm').value")
        chk(r2 == 'q q q | h [8 8]', f'another, beamed ({r2})')
        await pg.evaluate("[...document.querySelectorAll('.ex-tools button')].find(b => b.textContent === 'Add a bar').click()")
        r3 = await pg.evaluate("document.querySelector('.ex-rhythm').value")
        chk(r3 == 'q q q | h [8 8] | rh.', f'an empty bar ({r3})')
        await pg.screenshot(path='/home/claude/shots/extouch_rh.png')
        await pg.evaluate("document.querySelector('.ask-row .btn.primary').click()"); await pg.wait_for_timeout(300)
        chk((await pg.evaluate("window.__res"))['r'] == r3, 'Keep gives back the rhythm')
        chk(not errs, f'no page errors {errs[:2]}')
        print('FAILS', 0 if ok else 1); await b.close()
asyncio.run(main())
