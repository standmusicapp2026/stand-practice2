# The cut-out drawn round a subject, on its own: a synthetic photo (a figure on a busy background), a loose
# loop round it; the mask found must match the figure (IoU) and take nothing far outside.
import asyncio, os
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8836'); BR = os.environ.get('BR', 'chromium')
async def main():
    async with async_playwright() as p:
        b = await getattr(p, BR).launch(); pg = await b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print('LOG', m.text))
        await pg.goto(f'http://localhost:{PORT}/media.html')
        r = await pg.evaluate("""async () => {
          const { lassoMask } = await import('/js/lasso.js');
          const W = 640, H = 480, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
          let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
          for (let i = 0; i < 400; i++) { g.fillStyle = `hsl(${rnd()*360},40%,${40+rnd()*40}%)`; g.fillRect(rnd()*W, rnd()*H, 20+rnd()*80, 20+rnd()*80); }
          const fig = new Path2D(); fig.ellipse(320, 170, 55, 65, 0, 0, 7); fig.roundRect(240, 230, 160, 220, 40);
          g.fillStyle = '#2a3fa0'; g.fill(fig); g.fillStyle = '#e0b090'; g.beginPath(); g.ellipse(320, 170, 50, 60, 0, 0, 7); g.fill();
          const truth = document.createElement('canvas'); truth.width = W; truth.height = H; const tg = truth.getContext('2d'); tg.fill(fig);
          const T = tg.getImageData(0, 0, W, H).data;
          const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
          const poly = []; for (let a = 0; a < 6.283; a += 0.2) poly.push([(320 + Math.cos(a) * 125 * (1 + 0.08 * Math.sin(5 * a))) / W, (285 + Math.sin(a) * 190) / H]);
          const t0 = performance.now(); const m = await lassoMask(blob, poly); const ms = performance.now() - t0;
          const im = await createImageBitmap(m); const k = document.createElement('canvas'); k.width = W; k.height = H; const kg = k.getContext('2d'); kg.drawImage(im, 0, 0); const M = kg.getImageData(0, 0, W, H).data;
          let I = 0, U = 0; for (let i = 3; i < M.length; i += 4) { const a = M[i] > 127, t = T[i] > 127; if (a && t) I++; if (a || t) U++; }
          // system path: a mask of everything (two figures) kept to the loop
          const sys = async () => { const s = document.createElement('canvas'); s.width = W; s.height = H; const sg = s.getContext('2d'); sg.fill(fig); sg.fillRect(0, 0, 60, 60); return new Promise((r) => s.toBlob(r, 'image/png')); };
          const m2 = await lassoMask(blob, poly, sys); const im2 = await createImageBitmap(m2); kg.clearRect(0,0,W,H); kg.drawImage(im2, 0, 0); const M2 = kg.getImageData(0, 0, W, H).data;
          let I2 = 0, U2 = 0, far = 0; for (let i = 3; i < M2.length; i += 4) { const a = M2[i] > 127, t = T[i] > 127; if (a && t) I2++; if (a || t) U2++; const x = ((i - 3) / 4) % W, y = Math.floor((i - 3) / 4 / W); if (a && x < 60 && y < 60) far++; }
          window.__m = [k.toDataURL()]; kg.clearRect(0,0,W,H); kg.drawImage(c,0,0); kg.globalAlpha=0.6; kg.drawImage(im,0,0); kg.globalAlpha=1; window.__m.push(k.toDataURL());
          g.clearRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#c9b9a3'); gr.addColorStop(1, '#6f6558'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
          { const sm = document.createElement('canvas'); sm.width = 40; sm.height = 30; const q = sm.getContext('2d'); q.drawImage(c, 0, 0, 40, 30); for (let i = 0; i < 25; i++) { q.fillStyle = `hsla(${30 + rnd()*40},30%,${40+rnd()*40}%,.7)`; q.beginPath(); q.arc(rnd()*40, rnd()*30, 2+rnd()*4, 0, 7); q.fill(); } g.imageSmoothingQuality = 'high'; g.drawImage(sm, 0, 0, W, H); }
          g.fillStyle = '#7a2e2a'; g.fill(fig); g.fillStyle = '#e8c3a0'; g.beginPath(); g.ellipse(320, 170, 50, 60, 0, 0, 7); g.fill();
          const blob3 = await new Promise((r) => c.toBlob(r, 'image/png')); const m3 = await lassoMask(blob3, poly); const im3 = await createImageBitmap(m3); kg.clearRect(0,0,W,H); kg.drawImage(im3, 0, 0); const M3 = kg.getImageData(0, 0, W, H).data;
          let I3 = 0, U3 = 0; for (let i = 3; i < M3.length; i += 4) { const a = M3[i] > 127, t = T[i] > 127; if (a && t) I3++; if (a || t) U3++; }
          kg.clearRect(0,0,W,H); kg.drawImage(c,0,0); kg.globalAlpha=0.6; kg.drawImage(im3,0,0); kg.globalAlpha=1; kg.strokeStyle='#0f0'; kg.lineWidth=2; kg.beginPath(); poly.forEach(([u,v],i)=>kg[i?'lineTo':'moveTo'](u*W,v*H)); kg.closePath(); kg.stroke(); window.__m[1] = k.toDataURL();
          return { iou: I / U, ms, iou2: I2 / U2, far, iou3: I3 / U3 };
        }""")
        print(r); import base64; u = await pg.evaluate("window.__m[1]"); open("/home/claude/shots/lasso.png","wb").write(base64.b64decode(u.split(",")[1]))
        ok = r['iou'] > 0.82 and r['iou3'] > 0.87 and r['iou2'] > 0.95 and r['far'] == 0 and not errs
        print('errors', errs); print('PASS' if ok else 'FAIL'); await b.close()
asyncio.run(main())
