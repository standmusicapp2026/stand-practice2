# Contact sheets of designs: every page of the layouts chosen (CAT=books, or KEYS=a,b, or PRE=ed3-),
# drawn as the gallery draws them, N per sheet, saved as /home/claude/shots/sheet_<name>_<i>.png
import asyncio, os, sys, base64, io
from r5lib import *
from PIL import Image, ImageDraw
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL')
        sel = await J("const C = a.cat, K = a.keys ? a.keys.split(',') : null, P = a.pre; return globalThis.__layouts.filter((L) => (C ? L.cat === C : true) && (K ? K.includes(L.k) : true) && (P ? L.k.startsWith(P) : true) && (!a.grp || L.grp === a.grp)).map((L) => L.k)", {'cat': os.environ.get('CAT'), 'keys': os.environ.get('KEYS'), 'pre': os.environ.get('PRE'), 'grp': os.environ.get('GRP')})
        print(len(sel), 'layouts')
        tiles = []
        for k in sel:
            n = 1; i = 0
            while i < n:
                r = await J("const r = await globalThis.__layShot(a[0], a[1], 420); return [r.n, r.url]", [k, i])
                n = r[0]; im = Image.open(io.BytesIO(base64.b64decode(r[1].split(',')[1]))).convert('RGB')
                im.thumbnail((300, 300)); tiles.append((k + ' ' + str(i + 1), im)); i += 1
        per = int(os.environ.get('N', '24')); cols = 6; name = os.environ.get('NAME', 'x')
        for s in range(0, len(tiles), per):
            ch = tiles[s:s + per]; rows = (len(ch) + cols - 1) // cols
            sheet = Image.new('RGB', (cols * 310, rows * 330), '#888')
            d = ImageDraw.Draw(sheet)
            for j, (lab, im) in enumerate(ch):
                x, y = (j % cols) * 310 + 5, (j // cols) * 330 + 5
                sheet.paste(im, (x, y)); d.text((x, y + 305), lab, fill='white')
            sheet.save(f'{SHOTS}/sheet_{name}_{s // per}.png')
        t.done(); await b.close()
asyncio.run(main())
