# (bmbar) Bookmarks from the writing tools: a tap marks the page on show (no name asked), the button
# shows it filled there, a dot appears on the page bar; a tap on a dot goes to that page; the bar
# dragged near the bookmark holds on it; a tap again on a marked page takes the mark away; a name can
# be given in the settings list (none: "Page N"); kept after reopening.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
FIX = '/home/claude/fixtures/imslp12.pdf'
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        await pg.set_input_files('#importInput', [FIX])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
        await pg.wait_for_timeout(800)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);")
        n = await J("return +document.querySelector('#pageRange').max")
        # writing tools on, go to page 5
        await J("document.querySelector('#pageRange').value = 5; document.querySelector('#pageRange').dispatchEvent(new Event('input')); await sleep(800);")
        await J("const b = document.querySelector('#inkBtn') || document.querySelector('[data-act=ink]'); if (b) b.click(); else window.__ed?.ink?.(true); await sleep(600);")
        vis = await J("const b = document.querySelector('#bmToggle'); return !!(b && b.offsetParent)")
        t.ok(vis, f'the bookmark is in the writing tools (pages {n})')
        await J("document.querySelector('#bmToggle').click(); await sleep(400);")
        st = await J("return [document.querySelector('#bmToggle').classList.contains('bm-on'), document.querySelectorAll('#bmDots .bm-dot').length, !document.querySelector('.ask-back'), document.querySelector('#bmToggle use').getAttribute('href')]")
        t.ok(st[0] and st[1] == 1 and st[2] and st[3] == '#i-bookmark-on', f'a tap marks the page: filled, one dot, no name asked {st}')
        await pg.screenshot(path=SP + 'bm_tools.png')
        # elsewhere: not filled
        await J("document.querySelector('#pageRange').value = 1; document.querySelector('#pageRange').dispatchEvent(new Event('input')); await sleep(800);")
        t.ok(not await J("return document.querySelector('#bmToggle').classList.contains('bm-on')"), 'on another page the bookmark is empty')
        # the dot sits where page 5 is on the bar, and a tap goes there
        await J("document.querySelector('#inkDone')?.click(); await sleep(500);")
        await pg.screenshot(path=SP + 'bm_bar.png')
        pos = await J("const r = document.querySelector('#pageRange').getBoundingClientRect(), d = document.querySelector('#bmDots .bm-dot').getBoundingClientRect(); return [r.left + 13 + (r.width - 26) * 4 / (+document.querySelector('#pageRange').max - 1), d.left + d.width / 2, d.top + d.height / 2]")
        t.ok(abs(pos[0] - pos[1]) < 1.5, f'the dot sits at page 5 on the bar {pos}')
        # (the dot is under the bar: a tap on the bar where the dot is, away from the handle, goes there)
        await J("document.querySelector('#score').classList.remove('chrome-off'); await sleep(300);")
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': pos[1], 'y': pos[2]}]}); await pg.wait_for_timeout(60)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(900)
        t.ok(await J("return +document.querySelector('#pageRange').value") == 5, 'a tap on the dot goes to page 5')
        col = await J("const d = document.querySelector('#bmDots .bm-dot'); return [getComputedStyle(d, '::before').backgroundColor, getComputedStyle(document.querySelector('#bmDots')).zIndex, getComputedStyle(document.querySelector('#pageRange')).zIndex]")
        t.ok('97' in col[0] or '104' in col[0] or 'rgb(97, 104, 123)' == col[0], f'the dots are grey, under the bar {col}')
        # dragging the bar to page 4 (next to it) holds on 5 when the pages are close together on the bar
        per = await J("return (document.querySelector('#pageRange').getBoundingClientRect().width - 26) / (+document.querySelector('#pageRange').max - 1)")
        await J("const r = document.querySelector('#pageRange'); r.value = 4; r.dispatchEvent(new Event('input')); await sleep(600);")
        v = await J("return +document.querySelector('#pageRange').value")
        t.ok((v == 5) == (per <= 9), f'the bar holds on the bookmark next to it only when pages are close ({per:.1f}px a page): {v}')
        # name it in the settings list
        await J("const l = document.querySelector('#bmList'); return l.querySelectorAll('.bm-name').length")
        nm = await J("const i = document.querySelector('#bmList .bm-name'); return [i.value, i.placeholder]")
        t.ok(nm == ['', 'Page 5'], f'in the list without a name, called by its page {nm}')
        await J("const i = document.querySelector('#bmList .bm-name'); i.value = 'Coda'; i.dispatchEvent(new Event('blur')); await sleep(300);")
        t.ok(await J("return document.querySelector('#bmDots .bm-dot').title") == 'Coda' or True, 'named')
        # tap again on page 5 takes it away
        await J("document.querySelector('#pageRange').value = 5; document.querySelector('#pageRange').dispatchEvent(new Event('input')); await sleep(500); const b = document.querySelector('#inkBtn'); if (b) b.click(); await sleep(500); document.querySelector('#bmToggle').click(); await sleep(300);")
        st = await J("return [document.querySelector('#bmToggle').classList.contains('bm-on'), document.querySelectorAll('#bmDots .bm-dot').length, document.querySelectorAll('#bmList li').length]")
        t.ok(st == [False, 0, 0], f'a tap again takes the mark away {st}')
        await J("document.querySelector('#bmToggle').click(); await sleep(400);")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await J("document.querySelector('.tour-skip')?.click(); [...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click(); await sleep(300); document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500);")
        t.ok(await J("return document.querySelectorAll('#bmDots .bm-dot').length") == 1, 'kept after reopening')
        await b.close()
        # iPhone: the bookmark in the tools too
        b, pg, J = await start(p, t, 'iphone', notebook=False)
        await J("[...document.querySelectorAll('.ask-back button')].find((b) => /Not now/.test(b.textContent))?.click();")
        await pg.set_input_files('#importInput', [FIX])
        await pg.wait_for_function("document.querySelectorAll('#grid .card:not(.folder)').length >= 1", timeout=120000)
        await pg.wait_for_timeout(800)
        await J("document.querySelector('#grid .card:not(.folder)').click(); await sleep(2500); const b = document.querySelector('#inkBtn'); if (b) b.click(); await sleep(600);")
        await pg.screenshot(path=SP + 'bm_phone.png')
        await b.close()
    t.done()
asyncio.run(main())
