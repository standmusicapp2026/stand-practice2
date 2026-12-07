# (popfit2) The notebook's top buttons (Designs, Text, Photo, Pages, Export, More…): whatever opens is wholly
# on the screen, iPad and iPhone, both ways round.
import asyncio
from r5lib import *
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
OFF = """const out = []; const W = innerWidth, H = innerHeight;
for (const e of document.querySelectorAll('.ink-pop, .sheet, .menu, .pop, .panel, [role=dialog], [role=menu], .ask-back > *, .nb-designs, .tpl-sheet')) {
  if (e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
  const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
  const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 40) continue;
  if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push([e.id || e.className.toString().slice(0, 40), Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
}
return out"""
async def main():
    t = T()
    async with async_playwright() as p:
        for size in ['ipadP', 'ipadL', 'iphone', 'iphoneL']:
            b, pg, J = await start(p, t, size)
            btns = await J("return [...document.querySelectorAll('#topbar button, .topbar button')].filter((x) => x.offsetParent && x.getBoundingClientRect().width).map((x) => [x.id, (x.textContent || x.getAttribute('aria-label') || '').trim().slice(0, 20)])")
            for bid, label in btns:
                if not bid or bid in ('backBtn', 'undoBtn', 'redoBtn') or 'ack' in label: continue
                await pg.keyboard.press('Escape'); await J("for (const x of document.querySelectorAll('.ink-pop')) x.hidden = true; return 1")
                ok = await J("const b = document.getElementById(a); if (!b || !b.offsetParent) return false; const r = b.getBoundingClientRect(); return r.width > 0", bid)
                if not ok: continue
                r = await J("const r = document.getElementById(a).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]", bid)
                await pg.mouse.click(*r); await pg.wait_for_timeout(600)
                off = await J(OFF)
                t.ok(not off, f'{size} {label or bid}: {off}')
                if off: await pg.screenshot(path=SP + f'popfit2_{size}_{bid}.png')
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
                # back to the notebook if a panel took the screen
                await J("for (const c of document.querySelectorAll('.panel:not([hidden]) .close, .sheet:not([hidden]) .close')) { c.click(); } return 1")
                await pg.wait_for_timeout(250)
            await b.close()
    t.done()
asyncio.run(main())
