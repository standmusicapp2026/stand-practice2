import asyncio, base64
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        u = await J("""const { SHAPES, SHAPE_ASPECT, drawShape } = await import('/js/inkx.js'); const c = document.createElement('canvas'); c.width = 1400; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,1400,1000);
          SHAPES.forEach(([k, l], i) => { const col = i % 10, row = Math.floor(i / 10); const ar = SHAPE_ASPECT[k] || 1; const w = 100, h = w * ar > 150 ? 150 : w * ar; g.save(); drawShape(g, { t: 'shape', k, x: (70 + col * 135) / 1400, y: (90 + row * 190) / 1000, w: w / 1400, h: h / 1000, f: '#2b6fd6', lc: '#111', lw: 2 / 1400, a: 1, rot: 0 }, 1400, 1000); g.restore(); g.fillStyle = '#000'; g.font = '13px sans-serif'; g.fillText(l, 20 + col * 135, 180 + row * 190); });
          return c.toDataURL();""")
        open(SHOTS + '/shapes_all.png', 'wb').write(base64.b64decode(u.split(',')[1])); t.done(); await b.close()
asyncio.run(main())
