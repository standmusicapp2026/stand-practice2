# iPhone camera opened first, the iPad's camera panel later (and the other way): they meet within ~2 s
import asyncio, os, json
from playwright.async_api import async_playwright
NAT = '''window.__noTour = true; window.standCaps = { native: true, peer: 4 }; localStorage.setItem('standLnPrimed', '1'); window.__standRoomIp = null;
  window.webkit = { messageHandlers: new Proxy({}, { get: (t, k) => t[k] || (t[k] = { postMessage(m) { if (k === 'standPeer' && m && m.op === 'send') window.__out(m.data); if (k === 'standPeer' && m && m.op === 'start') setTimeout(() => window.standPeerState(1, ['other']), 300); } }) }) };'''
async def run(p, phoneFirst):
    b = await p.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    ctx = await b.new_context(permissions=['camera', 'microphone'])
    pads = {}
    for k in ('pad', 'phone'):
        pg = await ctx.new_page(); pads[k] = pg
        other = 'phone' if k == 'pad' else 'pad'
        async def fwd(data, other=other):
            try: await pads[other].evaluate('(d) => window.standPeerMessage && window.standPeerMessage(d)', data)
            except Exception: pass
        await pg.expose_function('__out', fwd)
        await pg.add_init_script(NAT)
        await pg.goto('http://localhost:' + os.environ.get('PORT', '8765') + '/index.html'); await pg.wait_for_timeout(800)
    start_pad = "async () => { const L = await import('/js/link.js'); window.H = new L.CameraHost(); window.H.start(); }"
    start_ph = "async () => { const L = await import('/js/link.js'); window.P = new L.CameraPhone(); window.P.find(); }"
    first, later = (('phone', start_ph), ('pad', start_pad)) if phoneFirst else (('pad', start_pad), ('phone', start_ph))
    await pads[first[0]].evaluate(first[1]); await pads[first[0]].wait_for_timeout(12000)
    await pads[later[0]].evaluate(later[1])
    t = 0
    while t < 8000:
        await pads['pad'].wait_for_timeout(250); t += 250
        a = await pads['pad'].evaluate('() => window.H && window.H.state'); c = await pads['phone'].evaluate('() => window.P && window.P.state')
        if a == 'linked' and c == 'linked': break
    await b.close()
    return a, c, t
async def main():
    async with async_playwright() as p:
        ok = True
        for pf in (True, False):
            a, c, t = await run(p, pf)
            good = a == 'linked' and c == 'linked' and t <= 2500
            ok = ok and good
            print('PASS' if good else 'FAIL', ('iPhone first' if pf else 'iPad first'), a, c, f'{t} ms', flush=True)
        print('PASS' if ok else 'FAIL', 'the two meet at once whichever opens first')
asyncio.run(main())
