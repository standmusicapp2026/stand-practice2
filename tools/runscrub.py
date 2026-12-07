# In a set the page bar is the whole set: a dot where each piece begins, not the score's bookmarks;
# dragged within the piece it turns pages, let go on another piece it opens it; the set ended, the
# score's own bookmarks are back. The bar never overlaps the set's pill.
import asyncio, os
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP')
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/imslp12.pdf', '/home/claude/fixtures/scan10.pdf']); await pg.wait_for_timeout(9000)
        ids = await J("const m = await import('/js/db.js'); const all = await m.db.all('scores'); const s = all.find((x) => /Cello/.test(x.title)) || all[0]; s.bookmarks = [{ name: 'A', page: 5 }, { name: 'B', page: 7 }]; await m.db.put('scores', s); return all.map((x) => x.id);")
        items = [{'sid': ids[0], 'a': 1, 'b': 2}, {'sid': ids[1], 'a': 1, 'b': 3}, {'sid': ids[2], 'a': 2, 'b': 3}]
        await J("window.__run.startRun('set', 'Concert', a); await sleep(3500);", items)
        st = await J("const r = document.querySelector('#pageRange'), d = [...document.querySelectorAll('#bmDots .bm-dot')].map((x) => +x.style.getPropertyValue('--f')); return { max: +r.max, v: +r.value, dots: d, hidden: document.querySelector('#pageScrub').hidden };")
        t.ok(st['max'] == 7 and st['v'] == 1 and len(st['dots']) == 3 and not st['hidden'], f'the bar is the whole set (7 pages), a dot at each piece, no bookmarks {st}')
        # drag within the first piece: its second page
        await J("const r = document.querySelector('#pageRange'); r.value = 2; r.dispatchEvent(new Event('input')); await sleep(600); r.dispatchEvent(new Event('change')); await sleep(800);")
        s2 = await J("return { idx: window.__run.RUN.idx, label: document.querySelector('#pageLabel')?.textContent }")
        t.ok(s2['idx'] == 0, f'dragged within the piece: still the first piece {s2}')
        # let go on the third piece
        await J("const r = document.querySelector('#pageRange'); r.value = 6; r.dispatchEvent(new Event('input')); await sleep(200); r.dispatchEvent(new Event('change')); await sleep(4000);")
        s3 = await J("const r = document.querySelector('#pageRange'); return { idx: window.__run.RUN.idx, v: +r.value, sid: window.__ed ? null : null }")
        t.ok(s3['idx'] == 2 and s3['v'] == 6, f'let go on the third piece: it opens, the bar stays there {s3}')
        lab = await J("return document.querySelector('#pageLabel').textContent")
        t.ok(lab.replace('–', '-').split(' / ')[-1] == '7' and lab.startswith('6'), f'the page number counts the set as the bar does {lab}')
        # a practice session: a dot for each passage, even from one score
        await J("window.__run.endRun(); await sleep(800); window.__run.startRun('study', 'Practice session', a); await sleep(3000);", [{'sid': items[0]['sid'], 'orig': 0, 'name': 'A'}, {'sid': items[0]['sid'], 'orig': 1, 'name': 'B'}, {'sid': items[0]['sid'], 'orig': 2, 'name': 'C'}])
        sd = await J("return [...document.querySelectorAll('#bmDots .bm-dot')].length")
        t.ok(sd == 3, f'a dot for each passage {sd}')
        await J("window.__run.endRun(); await sleep(600); window.__run.startRun('set', 'Concert', a); await sleep(3000); const r = document.querySelector('#pageRange'); r.value = 6; r.dispatchEvent(new Event('input')); await sleep(200); r.dispatchEvent(new Event('change')); await sleep(4000);", items)
        # the bar and the pill do not overlap
        ov = await J("const q = document.querySelector('#pageScrub').getBoundingClientRect(), w = document.querySelector('#runBar').getBoundingClientRect(); return [q.right, w.left, q.bottom, w.top, !(q.right <= w.left || q.left >= w.right || q.bottom <= w.top || q.top >= w.bottom)];")
        t.ok(not ov[4], f'the page bar is clear of the pill {ov}')
        await J("document.querySelector('#score').classList.remove('chrome-off'); await sleep(400);")
        await pg.screenshot(path=SHOTS + f'/runscrub_{SIZE}.png')
        # the set ended: the first score with its own bookmarks again
        await J("window.__run.endRun(); await sleep(800); window.__run.startRun('set', 'x', [a]); await sleep(3000); window.__run.endRun(); await sleep(1000);", items[0])
        st = await J("const r = document.querySelector('#pageRange'), d = [...document.querySelectorAll('#bmDots .bm-dot')]; return { max: +r.max, dots: d.length }")
        t.ok(st['dots'] == 2 and st['max'] == 8, f'after the set: the own bar and bookmarks {st}')
        lab = await J("return document.querySelector('#pageLabel').textContent")
        t.ok(lab.endswith('/ 8'), f'after the set: the page number is the score own again {lab}')
        t.done(); await b.close()
asyncio.run(main())
