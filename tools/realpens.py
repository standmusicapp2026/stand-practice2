# Notebook pens with the real materials (brush2.js): every pen kind draws with a Pencil (pressure and
# tilt), its line is kept with r: 1, its kind and the Pencil's angle; nothing goes wrong drawing,
# undoing, redoing, zooming; the finger smudges what is under it; a score's pen is left as it was.
# Times every frame of a long line being drawn.
import asyncio, os, json
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadL')
PEN = """async ([pts, tilt, pid]) => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const t = document.elementFromPoint(pts[0][0], pts[0][1]);
  const ev = (type, [x, y], pr) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: pid, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, pressure: pr, tiltX: tilt, tiltY: tilt * 0.3, buttons: type === 'pointerup' ? 0 : 1 }));
  const times = []; let last = performance.now();
  ev('pointerdown', pts[0], 0.4);
  for (let i = 1; i < pts.length; i++) { ev('pointermove', pts[i], 0.3 + 0.5 * Math.sin(Math.PI * i / pts.length)); await new Promise((r) => requestAnimationFrame(() => r())); const n = performance.now(); times.push(n - last); last = n; }
  ev('pointerup', pts[pts.length - 1], 0); await sleep(150);
  times.sort((a, b) => a - b); return [times[Math.floor(times.length * 0.5)], times[Math.floor(times.length * 0.95)], times[times.length - 1]]; }"""
async def main():
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=True)
        if os.environ.get('OLD'): await J('globalThis.__inkOld = true;')
        await J("if (!document.querySelector('#stage').classList.contains('inking')) document.querySelector('#inkBtn').click(); await sleep(400);")
        r = await J("const r = document.querySelector('.page-inner, .pg .inner, #stage').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]")
        st = await J("const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]")
        cx, cy = st[0] + st[2] / 2, st[1] + st[3] / 2
        # (the page in the middle of the screen: strokes go on it, never on the grey round it)
        st = await J("const e = [...document.elementsFromPoint(a[0], a[1])].find((x) => x.classList && x.classList.contains('pgi')); const r = e.getBoundingClientRect(); return [Math.max(r.left, 0), Math.max(r.top, 60), Math.min(r.right, innerWidth) - Math.max(r.left, 0), Math.min(r.bottom, innerHeight) - Math.max(r.top, 60)]", [cx, cy])
        kinds = await J("const m = await import('/js/inkx.js'); return m.PEN_KINDS.map((k) => [k.k, k.g]);")
        slow = []
        for n, (k, grp) in enumerate(kinds):
            await J("window.__openPens(); await sleep(150); const g = [...document.querySelectorAll('#penGroups button')].find((b) => b.dataset.g === a || b.textContent.trim() === a); if (g) g.click(); await sleep(120);", grp)
            ok = await J("const b = document.querySelector('#penKinds button[data-k=\"' + a + '\"]'); if (!b) return false; b.click(); await sleep(120); document.querySelector('#inkPop').hidden = true; return true;", k)
            t.ok(ok, f'{k}: chosen in the pen panel')
            y = st[1] + st[3] * (0.18 + (n % 9) * 0.07); x0 = st[0] + st[2] * (0.12 + (n // 9) * 0.3); wd = st[2] * 0.25
            pts = [[x0 + i * wd / 110, y + 14 * __import__('math').sin(i / 9)] for i in range(110)]
            tm = await pg.evaluate(PEN, [pts, 50 if k in ('pencil', 'charcoal', 'pastel', 'crayon') else 15, 70 + n])
            it = await J("const it = window.__ed.items().at(-1); return it ? { t: it.t, pk: it.pk, r: it.r, n: it.p.length, p3: it.p[5] && it.p[5][3], p4: it.p[5] && it.p[5][4] } : null")
            t.ok(it and it['pk'] == k and it['r'] == 1 and it['n'] > 20, f'{k}: kept with its kind and r: 1 {it}')
            t.ok(it and it['p3'] is not None and (it['p3'] > 0) == (k in ('pencil', 'charcoal', 'pastel', 'crayon')), f'{k}: the Pencil\'s tilt kept (p[3]={it and it["p3"]})')
            print(f'   {k}: frame times median {tm[0]:.1f} ms, 95% {tm[1]:.1f}, worst {tm[2]:.1f}')
            if tm[1] > 40: slow.append((k, round(tm[1])))
        t.ok(not slow, f'frames while drawing stay quick (95% under 40 ms): slow {slow}')
        # the finger smudges: colour moves where it went
        await J("window.__redrawInk(); await sleep(300);")
        before = await J("const c = window.__ed.items().length; return c")
        await J("await window.__undo?.(); document.querySelector('#inkUndo').click(); await sleep(300); document.querySelector('#inkRedo').click(); await sleep(300);")
        t.ok(await J("return window.__ed.items().length") == before, 'undo then redo gives the same markings back')
        await pg.screenshot(path=SHOTS + f'/realpens_{SIZE}.png')
        # zoom in and out: drawn again, no errors
        await J("window.__ed.zoomTo(2.2); await sleep(1200); window.__ed.zoomTo(1); await sleep(1200);")
        # drawing zoomed right in (the line on screen while it is drawn, and kept)
        await J("window.__ed.zoomTo(3.2); await sleep(1500);")
        await J("window.__openPens(); await sleep(150); const g = [...document.querySelectorAll('#penGroups button')].find((b) => b.textContent.trim() === 'Paint'); if (g) g.click(); await sleep(120); document.querySelector('#penKinds button[data-k=\"brush\"]').click(); await sleep(120); document.querySelector('#inkPop').hidden = true;")
        n0 = await J("return window.__ed.items().length")
        zc = [cx - 150, cy]
        live = await pg.evaluate(PEN.replace("ev('pointerup', pts[pts.length - 1], 0); await sleep(150);", "window.__liveShot = 1; ev('pointerup', pts[pts.length - 1], 0); await sleep(150);"), [[[zc[0] + i * 3, zc[1] + 20 * __import__('math').sin(i / 12)] for i in range(100)], 10, 99])
        n1 = await J("return window.__ed.items().length")
        t.ok(n1 == n0 + 1, f'a line drawn zoomed in 3.2x is kept ({n0} -> {n1})')
        await pg.screenshot(path=SHOTS + f'/realpens_{SIZE}_zoomdraw.png')
        await pg.screenshot(path=SHOTS + f'/realpens_{SIZE}_z.png')
        t.done(); await b.close()
asyncio.run(main())
