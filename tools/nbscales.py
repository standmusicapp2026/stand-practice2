# Engraved scales in a notebook: the chooser, the page, and each scale drawn big to check note by note.
import asyncio, os, json
from playwright.async_api import async_playwright
OUT = '/home/claude/shots/'
CASES = [
    # name, instrument, letter (0=C), acc, type, clef, octaves
    ('c_major_bass_2', 'cello', 0, 0, 'major', 'bass', 2),
    ('fs_major_treble', 'violin', 3, 1, 'major', 'treble', 1),
    ('d_harmonic_minor', 'violin', 1, 0, 'harmonic', 'treble', 1),
    ('eb_major_tenor_cello', 'cello', 2, -1, 'major', 'tenor', 2),
    ('d_melodic_minor_alto', 'viola', 1, 0, 'melodic', 'alto', 1),
]
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1366, 'height': 1024}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.add_init_script('window.__noTour = true;')
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'peerjs' not in m.text and 'ERR_' not in m.text else None)
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js: pg.evaluate("async () => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }")
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
        # the button in Insert › Elements
        btn = await J("const b = document.querySelector('#insScale'); return !!b")
        print('insert button', btn)
        n0 = await J("return window.__nbCount()")
        for i, (name, inst, L, a, typ, clef, octs) in enumerate(CASES):
            await J("window.__insertScale(); await sleep(400);")
            await J(f"""const d = document.querySelector('.scale-dlg');
              const sel = d.querySelectorAll('select');
              sel[1].value = '{inst}'; sel[1].dispatchEvent(new Event('change'));
              sel[0].value = '{typ}'; sel[0].dispatchEvent(new Event('change'));
              d.querySelector('.sd-letters button[data-v="{L}"]').click();
              d.querySelector('.sd-accs button[data-v="{a}"]').click();
              d.querySelector('.sd-clefs button[data-v="{clef}"]').click();
              [...d.querySelectorAll('.seg button')].find(x => x.dataset.v === '{octs}' && !x.closest('.sd-letters') && !x.closest('.sd-accs')).click();
              await sleep(300);""")
            if i == 0:
                await pg.screenshot(path=OUT + 'nbscales_dialog.png')
            start = await J("return document.querySelector('.sd-start b').textContent")
            print(name, 'starts on', start)
            await J("[...document.querySelectorAll('.scale-dlg .ask-row button')].pop().click(); await sleep(500);")
        n1 = await J("return window.__nbCount()")
        print('items before', n0, 'after', n1)
        await J("document.querySelector('.sel-box') && document.body.click(); await sleep(300);")
        await pg.screenshot(path=OUT + 'nbscales_page.png')
        # each scale big, from what is on the page
        items = await J("const e = window.__layouts; return null")
        for name, inst, L, a, typ, clef, octs in CASES:
            await J(f"""const E = await import('./js/engrave.js'); const S = await import('./js/scaledlg.js');
              await document.fonts.load('40px Bravura');
              const sc = {{ L: {L}, a: {a}, type: '{typ}', clef: '{clef}', octaves: {octs}, dir: 'updown', ks: true, names: true, title: true, inst: '{inst}' }};
              sc.o = S.autoOctave(sc);
              const m = S.scaleItemMusic(sc, 'en'), Lr = E.engrave(m);
              let c = document.getElementById('bigmus'); if (!c) {{ c = document.createElement('canvas'); c.id = 'bigmus'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;background:#fff'; document.body.append(c); }}
              const W = 1300, H = Math.round(W * Lr.hs / Lr.ws) + 20; c.width = W * 2; c.height = H * 2; c.style.width = W + 'px'; c.style.height = H + 'px';
              const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); E.drawMusic(g, m, W - 30, H - 20, '#000');""")
            await pg.locator('#bigmus').screenshot(path=OUT + 'nbscales_' + name + '.png')
        await J("document.getElementById('bigmus').remove()")
        print('errors', errs[:5]); await b.close()
asyncio.run(main())
