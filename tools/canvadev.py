# Draw the new layouts as their pages will look (fast loop while designing). KS=a,b PAL=night
import asyncio, os, base64
from playwright.async_api import async_playwright
OUT = '/home/claude/shots/canva/'
# (the iPad's typefaces are not on this machine: near stand-ins, for the pictures only)
FONTS = '''(() => { const m = { 'Avenir Next': 'Montserrat', 'Avenir': 'Montserrat', 'Futura': 'Montserrat', 'ui-rounded': 'Montserrat', 'SF Pro Rounded': 'Montserrat', 'Arial Rounded MT Bold': 'Montserrat',
  'Didot': 'Lora', 'Bodoni 72': 'Lora', 'Baskerville': 'GFS Baskerville', 'Gill Sans': 'Gillius ADF', 'Avenir Next Condensed': 'Anton', 'Iowan Old Style': 'Gelasio', 'Hoefler Text': 'Crimson Text',
  'Savoye LET': 'Lora', 'Snell Roundhand': 'Lora', 'Bradley Hand': 'Comic Relief', 'Noteworthy': 'Comic Relief', 'Marker Felt': 'Comic Relief', 'Snell': 'Lora' };
  const st = document.createElement('style'); st.textContent = Object.entries(m).map(([a, b]) => [400, 700].map((w) => `@font-face { font-family: "${a}"; src: local("${b}"); font-weight: ${w}; }`).join('\\n')).join('\\n');
  document.addEventListener('DOMContentLoaded', () => document.head.append(st)); })();'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1200, 'height': 900})
        await pg.add_init_script('window.__noTour = true;'); await pg.add_init_script(FONTS)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8850') + '/index.html'); await pg.wait_for_timeout(1500)
        ks = os.environ.get('KS') or ','.join(await pg.evaluate("() => window.__layouts.filter(L => /^(g|k|p|e|c)-|th-detective/.test(L.k)).map(L => L.k)"))
        pal = os.environ.get('PAL', 'cream'); font = os.environ.get('FONT', 'design')
        for k in ks.split(','):
            d = await pg.evaluate("""async ([k, pal, font]) => { const c = document.createElement('canvas'); c.width = 1000; c.height = 1414; await window.__layDraw(c, k, pal, font); await new Promise(r => setTimeout(r, 300)); await window.__layDraw(c, k, pal, font); return c.toDataURL('image/png'); }""", [k, pal, font])
            open(OUT + k + ('' if pal == 'cream' else '_' + pal) + ('' if font == 'design' else '_' + font) + '.png', 'wb').write(base64.b64decode(d.split(',')[1]))
        print('done', ks, 'errors', errs[:5]); await b.close()
if __name__ == "__main__": asyncio.run(main())
