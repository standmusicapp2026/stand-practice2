# (studiomedia) A video brought in from Photos or Files the way the iPad app now does it (kept as a file
# of the app, /__media/…, with its sound taken out by iOS as a separate file), then Studio on it:
#  - the recording keeps only a note of where the video is, and its sound decoded for following, the
#    same sound as the same video brought in through the file box;
#  - Studio opens it from where it is, and choosing the score goes straight to the following (no screen
#    to look over first): the bars are lined up with the playing as well as for the video brought in
#    through the file box (MusicNet 1918, 25 bars with their true times);
#  - the score panel's "Check the bars and cleaning" opens the Bars | Clean screen for the line, and
#    Done keeps the times.
# The app's side (iOS) is played by the test: its files served from /__media/ and /__incoming/.
#   WWW served on PORT (ws2.sh). Media made from MusicNet audio outside the repo (see MEDIA below).
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
PORT = os.environ.get('PORT', '8765')
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad'
MEDIA = os.environ.get('MEDIA', f'{SP}/sf/media_' + os.environ.get('PIECE', '1918a'))
PIECE = os.environ.get('PIECE', '1918a')
META = json.load(open('/home/claude/omreval/mntr/mntr.json'))[PIECE]
WAV = META['wav']
TRUE = META['T']
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: fails.append(m)
def media():
    os.makedirs(MEDIA, exist_ok=True)
    v, a, pg = f'{MEDIA}/v.webm', f'{MEDIA}/a.wav', f'{MEDIA}/page.png'
    if not os.path.exists(v): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=5', '-i', WAV, '-shortest', '-c:v', 'libvpx', '-b:v', '20k', '-c:a', 'libopus', '-b:a', '96k', v], check=True)
    if not os.path.exists(a): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', WAV, '-ac', '1', '-ar', '44100', a], check=True)
    if not os.path.exists(pg):
        subprocess.run(['pdftoppm', '-r', '300', '-gray', '-f', '1', '-l', '1', '-png', '/home/claude/omreval/mntr/' + META['page'], f'{MEDIA}/p'], check=True)
        from PIL import Image
        src = [f for f in os.listdir(MEDIA) if f.startswith('p-') and f.endswith('.png')][0]
        im = Image.open(f'{MEDIA}/{src}'); k = 3400 / max(im.size); im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS).save(pg)
    return v, a, pg
MOCK = """
window.__posted = [];
const H = {};
window.webkit = { messageHandlers: new Proxy(H, { get: (t, k) => t[k] || (t[k] = { postMessage(m) { window.__posted.push([String(k), m]); } }) }) };
window.standCaps = Object.assign(window.standCaps || {}, { videoIn: 1 });
window.__noTour = true;
"""
def missed(times):
    nb = len(TRUE) - 1; got = times[:nb]; n = m = 0
    for i in range(nb):
        if TRUE[i] is None or TRUE[i + 1] is None: continue
        n += 1; L = max(0.3, TRUE[i + 1] - TRUE[i])
        if abs(got[i] - TRUE[i]) > 0.25 * L: m += 1
    return n, m
async def run(b, how):
    v, a, page = media()
    ctx = await b.new_context(viewport={'width': 1366, 'height': 1024})
    pg = await ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if how == 'media':
        await pg.add_init_script(MOCK)
        async def serve(route, path, ctype):
            await route.fulfill(path=path, headers={'Content-Type': ctype, 'Accept-Ranges': 'bytes'})
        await pg.route('**/__media/v-test.webm', lambda r: serve(r, v, 'video/webm'))
        await pg.route('**/__incoming/v-test.m4a', lambda r: serve(r, a, 'audio/mp4'))
    else:
        await pg.add_init_script('window.__noTour = true;')
    await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_timeout(1500)
    J = lambda js, arg=None: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", arg)
    async def until(js, secs):
        for _ in range(secs):
            if await J(js): return True
            await asyncio.sleep(1)
        return False
    await J("document.querySelector('#welGo')?.click(); await sleep(400); document.querySelector('.tour-skip')?.click(); await sleep(200); document.querySelector('.tile[data-tile=\"takes\"]')?.click(); await sleep(600);")
    if how == 'media':
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v], capture_output=True, text=True).stdout.strip())
        await J("window.standVideoInEvent({ type: 'done', media: 1, video: '/__media/v-test.webm', audio: '/__incoming/v-test.m4a', name: 'Cello.MOV', dur: a.dur, size: a.size, w: 64, h: 64 });", {'dur': dur, 'size': os.path.getsize(v)})
        await until("return !!window.__videoIn;", 120)
        vi = await J("return window.__videoIn;")
        check(bool(vi and vi.get('media') and vi.get('pcm')), f'media: brought in as a file of the app, with its sound ({vi})')
        rec = await J("const { db } = await import('/js/db.js'); const t = (await db.all('takes'))[0]; const vf = await db.get('files', 'video:' + t.id); const af = await db.get('files', 'audio:' + t.id); return { path: vf.path || null, blob: !!vf.data, sr: t.sr, dur: t.dur, n: af ? af.data.length : 0, done: window.__posted.filter((p) => p[0] === 'standDone').map((p) => p[1].path) };")
        check(rec['path'] == '/__media/v-test.webm' and not rec['blob'], f"media: only the video's place kept ({rec['path']}, blob {rec['blob']})")
        check(abs(rec['dur'] - dur) < 0.25, f"media: the sound as long as the video ({rec['dur']:.2f} vs {dur:.2f} s)")
        check('/__incoming/v-test.m4a' in rec['done'] and '/__media/v-test.webm' not in rec['done'], f"media: the sound file let go, the video kept ({rec['done']})")
    else:
        await pg.set_input_files('#takeImportFile', v)
        await until("const { db } = await import('/js/db.js'); const t = await db.all('takes'); return t.length > 0 && t[0].pcm;", 300)
    tid = await J("const { db } = await import('/js/db.js'); return (await db.all('takes'))[0].id;")
    sound = await J("const { db } = await import('/js/db.js'); const af = await db.get('files', 'audio:' + a); const d = af.data; let s = 0; for (let i = 0; i < d.length; i += 7) s += d[i] * d[i]; return { n: d.length, rms: Math.sqrt(s / (d.length / 7)) };", tid)
    await J("const S = await import('/js/studio.js'); await S.openStudio(a); await sleep(1500); document.querySelector('.tour-skip')?.click();", tid)
    ok = await until("const S = await import('/js/studio.js'); return !!(S._studio.pcm && S._studio.media && S._studio.media.readyState >= 1);", 60)
    st = await J("const S = await import('/js/studio.js'); const ST = S._studio; return { url: String(ST.url), dur: ST.dur, sr: ST.sr, n: ST.pcm ? ST.pcm.length : 0 };")
    check(ok and st['n'] > 0, f"{how}: Studio opens with the video and its sound ({st['url'][:40]}, {st['dur']:.1f} s)")
    if how == 'media': check(st['url'] == '/__media/v-test.webm', f"media: Studio plays the video where it is kept ({st['url']})")
    # the score chosen (a region of the page, as the picker gives it): straight on to the following
    with open(page, 'rb') as f: import base64; png = base64.b64encode(f.read()).decode()
    await J("""const img = new Image(); img.src = 'data:image/png;base64,' + a; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
      globalThis.__studioPick = async () => ({ canvas: c, page: 0, box: [0, 0, 1, 1], source: { title: 'Test', scoreId: null } });
      const S = await import('/js/studio.js'); window.__ad = S._addScore();""", png)
    reviewSeen = False
    for _ in range(900):
        r = await J("const S = await import('/js/studio.js'); const o = S._studio.P.overlays.find((q) => q.kind === 'score'); const e = document.querySelector('#stEraser'); return { rv: !!(e && !e.hidden), done: !!(o && o.syncInfo && o.synced !== 'even') };")
        if r['rv']:
            reviewSeen = True
            await J("const d = [...document.querySelectorAll('#stEraser button')].find((x) => x.textContent.trim() === 'Done'); d && d.click();")
        if r['done']: break
        await asyncio.sleep(1)
    check(not reviewSeen, f'{how}: no screen to look over before the following')
    res = await J("const S = await import('/js/studio.js'); const o = S._studio.P.overlays.find((q) => q.kind === 'score'); return { times: o.times, how: o.syncInfo && o.syncInfo.how, nb: o.layout.bars.length, reviewed: !!o.reviewed };")
    n, m = missed(res['times'])
    print(f'  {how}: {res["nb"]} bars read, {m}/{n} bars off ({res["how"]})', flush=True)
    check(res['nb'] == len(TRUE) - 1 and m <= 2, f'{how}: the bars lined up with the playing ({m} of {n} off)')
    out = {'sound': sound, 'missed': m, 'times': res['times']}
    if how == 'media':
        # the review, from inside Studio: the score panel's button
        await J("const S = await import('/js/studio.js'); S._studio.tab = 'score'; document.querySelector('#stCheckLine') || null;")
        t0 = res['times']
        has = await J("const b = document.querySelector('#stCheckLine'); if (!b) return false; b.click(); await sleep(2500); const e = document.querySelector('#stEraser'); return !!(e && !e.hidden && e.textContent.includes('Bars') && e.textContent.includes('Clean'));")
        check(has, "media: 'Check the bars and cleaning' opens Bars | Clean for the line")
        # Clean, then Done: back in Studio, the times as they were
        await J("const s = [...document.querySelectorAll('#stEraser .seg button, #stEraser button')].find((x) => x.textContent.trim() === 'Clean'); s && s.click(); await sleep(2500); const d = [...document.querySelectorAll('#stEraser button')].find((x) => x.textContent.trim() === 'Done'); d && d.click(); await sleep(800);")
        after = await J("const S = await import('/js/studio.js'); const o = S._studio.P.overlays.find((q) => q.kind === 'score'); const e = document.querySelector('#stEraser'); return { open: !!(e && !e.hidden), times: o.times };")
        same = all(abs((x or 0) - (y or 0)) < 1e-6 for x, y in zip(after['times'], t0))
        check(not after['open'] and same, f"media: Done goes back to Studio with the bars' times kept (open {after['open']}, same {same})")
    check(not errs, f'{how}: no page errors {errs[:2]}')
    await ctx.close()
    return out
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        web = await run(b, 'web')
        med = await run(b, 'media')
        await b.close()
    # the same sound, whichever way the video came in
    check(abs(web['sound']['n'] - med['sound']['n']) < 0.05 * web['sound']['n'] and abs(web['sound']['rms'] - med['sound']['rms']) < 0.25 * web['sound']['rms'],
          f"the same sound both ways ({web['sound']} / {med['sound']})")
    check(med['missed'] <= web['missed'] + 1, f"followed as well both ways (media {med['missed']}, file box {web['missed']} bars off)")
    print('failed checks:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
