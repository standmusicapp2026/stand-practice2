# The intonation analysis inside the app (pictures only): the way in on the tuner, then the analysis
# sheet over the app, on iPad and iPhone, with the cello example data the app already holds.
import asyncio, os, json, re
from playwright.async_api import async_playwright
src = open('/home/claude/tools/intomock6.py').read(); src = src[:src.index('v1 = make(')]; exec(src)
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad'
EX = json.load(open(SP + '/into_example.json'))
CELLO = {int(m): v['sum'] / v['n'] for m, v in EX.items() if v['n']}
SIZE = os.environ.get('SIZE', 'ipadP'); SIZES = {'ipadP': (820, 1180), 'iphone': (390, 844)}
PHONE = SIZE == 'iphone'
if PHONE:
    _line = line
    def line(vals, lo, hi, fmt, band=None, W=696, H=150, colorf=None, ticks=None): return _line(vals, lo, hi, fmt, band, 320, H - 10, colorf, ticks)
    def grid(d, sel, W=342):
        ms = sorted(d); octs = sorted({m // 12 for m in ms}); x0, gap = 18, 2.5; cw = (W - x0 - 11 * gap) / 12; ch = 30; o = ''
        for pc in range(12): o += f'<text x="{x0 + pc * (cw + gap) + cw / 2}" y="12" font-size="10" font-weight="600" fill="{MUTED}" text-anchor="middle">{NAMES[pc]}</text>'
        for r, oc in enumerate(octs[::-1]):
            y = 20 + r * (ch + 4); o += f'<text x="0" y="{y + ch / 2 + 4}" font-size="12" font-weight="700" fill="{INK}">{oc - 1}</text>'
            for pc in range(12):
                m = oc * 12 + pc; x = x0 + pc * (cw + gap)
                if m not in d: o += f'<rect x="{x + .5}" y="{y + .5}" width="{cw - 1}" height="{ch - 1}" rx="6" fill="none" stroke="#e6e8ee" stroke-dasharray="2 2"/>'; continue
                v = d[m]; bg, fg = shade(v); o += f'<rect x="{x}" y="{y}" width="{cw}" height="{ch}" rx="6" fill="{bg}"/>'
                if abs(v) > 5.5: o += f'<text x="{x + cw / 2}" y="{y + ch / 2 + 4}" font-size="10.5" font-weight="700" fill="{fg}" text-anchor="middle">{sgn(v)}</text>'
                if m == sel: o += f'<rect x="{x - 2}" y="{y - 2}" width="{cw + 4}" height="{ch + 4}" rx="8" fill="none" stroke="#1f3a8f" stroke-width="2"/>'
        return f'<svg width="{W}" height="{20 + len(octs) * (ch + 4)}">{o}</svg><div class="legend" style="flex-wrap:wrap;gap:10px"><span><i style="background:#89b0ec"></i>flat</span><span><i style="background:#eaf4ee;outline:1px solid #cfe5d7"></i>in tune</span><span><i style="background:#efa765"></i>sharp</span></div>'
body = make('Cello', CELLO, 58, 6, {6: 3, 4: 2}, [0, 7, 2, 9, 5, 10, 4], [46, 49, 48, 51, 53, 55, 54, 58], 54, [17, 16, 15, 15, 14, 13, 12, 12], 'F♯3')
css = CSS5 + "body{background:transparent;margin:0}.sheet{margin:0 auto;width:100%;box-shadow:none}"
if PHONE: css += """.sheet{border-radius:0;padding:58px 16px 30px}
.hero b{font-size:46px}.hero span{font-size:15px}.top .pill:nth-of-type(2){display:none}
.row{gap:10px;flex-wrap:wrap}.nn{width:30px;font-size:19px}.val{min-width:52px;font-size:13.5px}.what{font-size:14px;min-width:170px}.trend{width:100%;padding-left:40px;font-size:12.5px}
.scale{padding:18px 14px}.notes{gap:3px}.nt .c{width:36px;height:36px;font-size:14px}.nt span{font-size:10.5px}.go .btn{font-size:14.5px;padding:12px 14px}
.scale .k{flex-wrap:wrap;gap:4px 10px}"""
doc = f'<html><head><meta charset="utf-8"><style>{css}</style></head><body>{body}</body></html>'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); w, h = SIZES[SIZE]
        pg = await (await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)).new_page()
        await pg.add_init_script('window.__noTour = true;')
        await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(1500)
        J = lambda js, a=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
        await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click();")
        await J("const m = await import('/js/db.js'); const s = await m.getSetting('settings', {}); s.into2 = { notes: a, migrated: true }; s.instrument = 'cello'; await m.setSetting('settings', s);", EX)
        await pg.reload(); await pg.wait_for_timeout(2000)
        await J("document.querySelector('#welGo')?.click(); await sleep(300); document.querySelector('.tour-skip')?.click(); await sleep(300); document.querySelector('[data-panel=\"tuner\"][data-tab=\"tune\"]').click(); await sleep(1200);")
        await J("const r = document.querySelector('#intoDetail'); const b = document.createElement('button'); b.textContent = 'See analysis'; b.style.cssText = 'display:block;width:100%;margin-top:12px;background:#1f3a8f;color:#fff;border:0;border-radius:14px;padding:13px 14px;font:600 15px var(--font)'; r.after(b); await sleep(300); document.querySelector('#intoMap').scrollIntoView({ block: 'center' }); await sleep(500);")
        await pg.screenshot(path=f'/home/claude/shots/intoapp_entry_{SIZE}.png')
        await J("""const o = document.createElement('div'); o.className = 'ovl'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;background:' + (a[1] ? '#fff' : 'rgba(20,24,40,.38)');
          const f = document.createElement('iframe'); f.srcdoc = a[0]; f.style.cssText = 'display:block;border:0;background:#fff;' + (a[1] ? 'width:100%;' : 'width:min(760px,92vw);margin:40px auto;border-radius:28px;box-shadow:0 20px 60px rgba(0,0,0,.25)');
          o.append(f); document.body.append(o); await new Promise((r) => f.onload = r); await sleep(300); f.style.height = (f.contentDocument.body.scrollHeight + 4) + 'px'; await sleep(300);""", [doc, PHONE])
        await pg.screenshot(path=f'/home/claude/shots/intoapp_top_{SIZE}.png')
        await J("const o = document.querySelector('.ovl'); o.scrollTop = o.scrollHeight; await sleep(400);")
        await pg.screenshot(path=f'/home/claude/shots/intoapp_end_{SIZE}.png')
        await b.close()
asyncio.run(main())
