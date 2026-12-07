# (popsel) A panel never covers the thing being changed: a text box being written, with its text panel
# (Styles, Fonts, Colour, Effects, Spacing) open — the panel beside, below or above the box, never on it;
# iPad and iPhone, both ways round, the box high, in the middle and low on the page.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
PROBE = """const vis = (e) => e && !e.hidden && e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none';
const pops = [...document.querySelectorAll('.ink-pop, #tbPop, .tb-pop')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.className, r.left, r.top, r.right, r.bottom]; });
const ta = window.__tb.edit && window.__tb.edit.ta; const b = ta ? ta.getBoundingClientRect() : null;
const sb = [...document.querySelectorAll('.sel-box')].map((e) => e.getBoundingClientRect()).find((x) => x.width);
const box = sb || b; return { pops, box: box ? [box.left, box.top, box.right, box.bottom] : null, H: innerHeight, W: innerWidth }"""
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadP', 'ipadL', 'iphone', 'iphoneL']:
            for yf in [0.2, 0.5, 0.8]:
                b, pg, J = await start(p, t, size)
                await J("window.__tb.add('body', ''); await sleep(500);")
                await pg.keyboard.type('UPGRADE', delay=20); await pg.wait_for_timeout(300)
                # the box moved to the height wanted on the screen, then its text panel opened
                # (the page scrolled so the box sits at that height on the screen)
                await J("const ta = window.__tb.edit.ta, r = ta.getBoundingClientRect(), sc = document.querySelector('#stage, .stage, #viewer'); if (sc) sc.scrollTop += r.top - innerHeight * a; return 1", yf); await pg.wait_for_timeout(400)
                st = await J("const b = document.getElementById('tbFx'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]")
                if st: await pg.mouse.click(*st); await pg.wait_for_timeout(500)
                pr = await J(PROBE)
                bx = pr['box']; ok = True; bad = []
                for name, l, tp, r, bt in pr['pops']:
                    if bx and tp < bx[3] - 1 and bt > bx[1] + 1 and l < bx[2] - 1 and r > bx[0] + 1: bad.append(name)
                    if tp < -1 or bt > pr['H'] + 1: bad.append(name + ' off screen')
                t.ok(not bad, f'{size} y{yf}: {len(pr["pops"])} panel(s) open, none over the box {bad} box={bx}')
                if bad or yf == 0.5: await pg.screenshot(path=SP + f'popsel_{size}_{yf}.png')
                await b.close()
    t.done()
asyncio.run(main())
