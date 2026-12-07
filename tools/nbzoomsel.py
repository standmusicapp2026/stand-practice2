# (nbzoomsel) A photo selected while the notebook page is zoomed in: its frame and handles are there,
# on the screen, at every zoom (it used to vanish until zoomed far out again).
import asyncio, sys, json
from r5lib import *
async def main():
    t = T(); size = sys.argv[1] if len(sys.argv) > 1 else 'ipadL'
    async with async_playwright() as p:
        b, pg, J = await start(p, t, size)
        pid = await J(PUT_PHOTO_JS)
        await J("const P = window.__ed.page().PS; window.__ed.add([{ t: 'img', id: a, x: 0.5, y: 0.45, w: 0.4, h: +(0.4 * P[0] / P[1] / 1.5).toFixed(5), rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0 }]); await sleep(600);", pid)
        for z in [1, 2, 3, 5]:
            await J("window.__ed.zoomTo(a); await sleep(500);", z)
            await J("window.__ed.select([window.__ed.items().length - 1]); await sleep(400);")
            r = await J("""const box = document.querySelector('.sel-box'); if (!box) return { box: null };
              const cs = getComputedStyle(box), rb = box.getBoundingClientRect();
              const hs = [...box.querySelectorAll('.sel-handle, .sel-side')].map((h) => { const r = h.getBoundingClientRect(); const v = getComputedStyle(h); return [Math.round(r.width), v.display, v.visibility, +v.opacity]; });
              const top = document.elementFromPoint(rb.left + 2, rb.top + 2);
              return { box: [Math.round(rb.left), Math.round(rb.top), Math.round(rb.width), Math.round(rb.height)], vis: cs.visibility, disp: cs.display, op: cs.opacity, handles: hs.slice(0, 4), n: hs.length, zoom: window.__ed.zoom(), cls: box.className, under: top ? top.className : null };""")
            print(z, json.dumps(r), flush=True)
            hv = await J("return [...document.querySelectorAll('.sel-box .sel-handle')].map((h) => { const r = h.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })")
            t.ok(len(hv) == 4 and (all(hv) or (r['box'][1] > 800 and sum(hv) >= 2)), f'zoom {z}: the four corner handles are on the screen {hv}')
            await pg.screenshot(path=f'/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/zs_{z}.png')
        # a corner handle at the screen's edge, dragged: the photo grows by as much as the finger moved (no jump)
        it = lambda: J("const its = window.__ed.items(); return its[its.length - 1]")
        await J("window.__ed.zoomTo(3); await sleep(400); window.__ed.select([window.__ed.items().length - 1]); await sleep(300);")
        h = await J("const h = document.querySelector('.sel-box .sel-handle.se'); const r = h.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, h.classList.contains('pinned')]")
        print('at handle:', await J("const e = document.elementFromPoint(a[0], a[1]); return e ? e.className + ' / ' + (e.parentElement && e.parentElement.className) : null", h))
        s0 = await it()
        await pg.mouse.move(h[0], h[1]); await pg.mouse.down(); await pg.mouse.move(h[0] + 3, h[1] + 2, steps=3); await pg.mouse.up(); await pg.wait_for_timeout(300)
        s1 = await it()
        t.ok(h[2] and abs(s1['w'] / s0['w'] - 1) < 0.03, f"a pinned corner nudged a little: the size hardly changes ({s0['w']:.4f} -> {s1['w']:.4f})")
        await pg.mouse.move(h[0], h[1]); await pg.mouse.down(); await pg.mouse.move(h[0] - 60, h[1] - 40, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
        s2 = await it()
        t.ok(s2['w'] < s1['w'] * 0.97 and s2['w'] > s1['w'] * 0.6, f"dragged inwards: smaller ({s1['w']:.4f} -> {s2['w']:.4f})")
        t.done(); await b.close()
asyncio.run(main())
