# The new layouts (games, cards, children's pages…) put on a real notebook page, on each device:
# iPad sideways 1180×820, iPad upright 820×1180 and iPhone 390×844; the gallery on each; a few in
# Night and Terracotta. Pictures in /home/claude/shots/canva/dev_*. ONLY=ipadland,ipadport,phone KS=a,b
import asyncio, os, json
from playwright.async_api import async_playwright
from canvadev import FONTS
OUT = '/home/claude/shots/canva/'
PORT = os.environ.get('PORT', '8850')
IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
DEVICES = {'ipadland': dict(viewport={'width': 1180, 'height': 820}, device_scale_factor=2, has_touch=True),
           'ipadport': dict(viewport={'width': 820, 'height': 1180}, device_scale_factor=2, has_touch=True),
           'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPHONE_UA)}
THEMES = [('night', ['g-character', 'k-feelings', 'e-quartet']), ('terracotta', ['g-bingo', 'k-parts-cello'])]
R = []
def ok(name, cond, info=''):
    R.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name, '' if cond else info)
async def run(p, dev):
    b = await p.chromium.launch()
    ctx = await b.new_context(**DEVICES[dev]); pg = await ctx.new_page()
    await pg.add_init_script('window.__noTour = true;'); await pg.add_init_script(FONTS)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'peerjs' not in m.text and 'ERR_' not in m.text else None)
    await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
    J = lambda js, arg=None: pg.evaluate("async (arg) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", arg)
    await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
    await J("document.querySelector('#newNotebookBtn').click(); await sleep(1500); document.querySelector('#nbCreate').click(); await sleep(2500); document.querySelector('.tour-skip')?.click(); await sleep(300);")
    opengal = "const b = document.querySelector('#nbLayoutsBtn'); if (b && b.getBoundingClientRect().width > 0) b.click(); else window.__layGallery(); await sleep(1200);"
    await J(opengal)
    ok(dev + ' gallery opens', await J("return !document.querySelector('#layGal').hidden"))
    await pg.screenshot(path=OUT + f'dev_{dev}_gallery.png')
    await J("[...document.querySelectorAll('#lgCats button')].find(b => b.dataset.cat === 'games').click(); await sleep(2500); document.querySelector('#lgMain').scrollTop = 0; await sleep(800);")
    await pg.screenshot(path=OUT + f'dev_{dev}_gallery_games.png')
    # (the gallery on the phone: no card wider than the screen)
    wide = await J("return [...document.querySelectorAll('#lgGrid .lg-card')].filter(c => c.getBoundingClientRect().right > innerWidth + 1).length")
    ok(dev + ' gallery cards fit', wide == 0, wide)
    await J("[...document.querySelectorAll('#lgCats button')].find(b => b.dataset.cat === 'all').click(); await sleep(600); document.querySelector('#lgClose').click();")
    ks = os.environ.get('KS') or ','.join(await J("return window.__layouts.filter(L => /^(g|k|p|e|c)-|th-detective/.test(L.k)).map(L => L.k)"))
    async def use(k, pal=None):
        await J(opengal)
        if pal: await J("[...document.querySelectorAll('#lgPals button')].find(b => b.dataset.k === arg).click(); await sleep(300);", pal)
        await J("""document.querySelector('#lgSearch').value = ''; { const c = [...document.querySelectorAll('#lgGrid .lg-card')].find(x => x.querySelector('canvas').dataset.k === arg); c.scrollIntoView(); c.click(); } await sleep(900);
          document.querySelector('#lgUse').click(); await sleep(2600);""", k)
        n = await J("const ps = [...document.querySelectorAll('.pgi')]; return ps.length")
        name = f'dev_{dev}_{k}' + (f'_{pal}' if pal else '')
        await pg.screenshot(path=OUT + name + '.png')
        # the page itself, whole (the contact sheets)
        el = await pg.evaluate_handle("() => { const ps = [...document.querySelectorAll('.pgi')]; const c = innerHeight / 2; return ps.sort((a, b) => Math.abs((a.getBoundingClientRect().top + a.getBoundingClientRect().bottom) / 2 - c) - Math.abs((b.getBoundingClientRect().top + b.getBoundingClientRect().bottom) / 2 - c))[0]; }")
        try: await el.as_element().screenshot(path=OUT + name + '_page.png')
        except Exception as e: print('  page shot', k, str(e)[:80])
        items = await J("const s = window.__nbCount().split(' , '); return s[s.length - 1]")
        ok(f'{dev} {k}{" " + pal if pal else ""} on a page', items and items not in ('-', '?'), items[:60])
    for k in ks.split(','): await use(k)
    if dev == 'ipadland':
        for pal, lst in THEMES:
            for k in lst: await use(k, pal)
        await J(opengal); await J("[...document.querySelectorAll('#lgPals button')].find(b => b.dataset.k === 'cream').click(); await sleep(300); document.querySelector('#lgClose').click();")
    ok(dev + ' no page errors', not errs, errs[:3])
    await b.close()
async def main():
    async with async_playwright() as p:
        for dev in os.environ.get('ONLY', 'ipadland,ipadport,phone').split(','): await run(p, dev)
    print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
