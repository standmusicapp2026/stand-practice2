# (tempo3) "(72 = ♩)": the number before "=" and the note after it, as French editions print it —
# read as a mark, and on a scan the note drawn after "=" is looked at (half, quarter, eighth, dotted).
import asyncio, json, os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await (await b.new_context()).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
        r = await pg.evaluate("""async () => {
          const T = await import('/js/tempo.js');
          const draw = (kind) => {
            const c = document.createElement('canvas'); c.width = 600; c.height = 200; const g = c.getContext('2d');
            g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 600, 200); g.fillStyle = '#222'; g.strokeStyle = '#222';
            g.font = '44px serif'; g.fillText('(72', 60, 135); g.fillText('=', 150, 135);
            const hx = 215, hy = 120;
            g.save(); g.translate(hx, hy); g.rotate(-0.4); g.beginPath(); g.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
            if (kind.startsWith('half')) { g.lineWidth = 3.5; g.stroke(); } else g.fill(); g.restore();
            g.fillRect(hx + 10, hy - 62, 3, 62);
            if (kind === 'eighth') { g.beginPath(); g.moveTo(hx + 13, hy - 62); g.quadraticCurveTo(hx + 34, hy - 38, hx + 30, hy - 18); g.lineWidth = 4; g.stroke(); }
            if (kind.endsWith('dot')) { g.beginPath(); g.arc(hx + 26, hy, 4, 0, Math.PI * 2); g.fill(); }
            g.fillText(')', 255, 135);
            return c;
          };
          const pm = T.parseTempo('Animé (72 = J)');
          const m = { x: 60 / 600, y: 95 / 200, w: (270 - 60) / 600, h: 45 / 200, text: '(72 = J)', exact: true, bpm: 72, after: true };
          const seen = {}; for (const k of ['half', 'quarter', 'eighth', 'quarter-dot']) seen[k] = T.noteOfMark(draw(k), m);
          const marks = T.findMarks([{ s: 'Lent', x: 0.1, y: 0.1, w: 0.05, h: 0.02 }, { s: '(48', x: 0.16, y: 0.1, w: 0.03, h: 0.02 }, { s: 'à', x: 0.2, y: 0.1, w: 0.01, h: 0.02 }, { s: '54', x: 0.22, y: 0.1, w: 0.02, h: 0.02 }, { s: '=', x: 0.25, y: 0.1, w: 0.01, h: 0.02 }, { s: 'J)', x: 0.27, y: 0.1, w: 0.02, h: 0.02 }]);
          return { pm, seen, marks };
        }""")
        print(json.dumps(r, ensure_ascii=False))
        ok = r['pm']['bpm'] == 72 and r['pm']['exact'] and r['seen'] == {'half': 2, 'quarter': 1, 'eighth': 0.5, 'quarter-dot': 1.5} and len(r['marks']) == 1 and r['marks'][0]['bpm'] == 51
        print('PASS' if ok and not errs else 'FAIL', 'tempo marks with the number first: "(72 = ♩)", "(48 à 54 = ♩)"', errs[:2])
        await b.close()
asyncio.run(main())
