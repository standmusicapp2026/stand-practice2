# The notebook editor's design tools on each device (iPad sideways, upright, iPhone): smart guides
# while moving, resizing and turning (and where things land), and undo. More parts are added per
# feature (PARTS=guides,...). Pictures: /home/claude/shots/tools_<part>_<dev>*.png
import asyncio, os, math
from playwright.async_api import async_playwright
from edlib import new_page, Ed, PHOTO
SH = '/home/claude/shots/tools_'
R = []
def ok(name, cond, info=''):
    R.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name, '' if cond else info, flush=True)

async def guides(dev, pg, ed, kind):
    await ed.J("window.__ed.add([{ t: 'shape', k: 'rect', x: 0.25, y: 0.3, w: 0.2, h: 0.1, f: '#e8907a', a: 1, rot: 0 }, { t: 'shape', k: 'rect', x: 0.75, y: 0.3, w: 0.2, h: 0.1, f: '#6a8fb5', a: 1, rot: 0 }, { t: 'shape', k: 'circle', x: 0.47, y: 0.62, w: 0.16, h: 0.08, f: '#f3c54b', a: 1, rot: 0 }]); await sleep(300);")
    n = await ed.J("return window.__ed.items().length")
    await ed.J("window.__ed.select([arg]); await sleep(300);", n - 1)
    P = await ed.J("return window.__ed.page()")
    W, H = P['PS']; L, T = P['left'], P['top']
    c0 = await ed.J("const r = document.querySelector('.sel-box').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]")
    # towards the middle of the page, in line with the two boxes, a few pixels off
    tgt = (L + W * 0.5 + 3, T + H * 0.3 + 2)
    seen = {}
    async def shot():
        seen['lines'] = await ed.J("return document.querySelectorAll('.sguides .sg-line').length")
        seen['gaps'] = await ed.J("return [...document.querySelectorAll('.sguides .sg-num')].map(x => x.textContent)")
        seen['bar'] = await ed.J("return getComputedStyle(document.querySelector('.sel-bar')).opacity")
        await pg.screenshot(path=f'{SH}guides_{dev}_move.png')
    await ed.drag(Ed.line(c0, tgt, 24), kind, hold_shot=shot)
    it = (await ed.J("return window.__ed.items()"))[n - 1]
    dx, dy = (it['x'] - 0.5) * W, (it['y'] - 0.3) * H
    ok(f'{dev} move: centre lands on the page middle and in line ({dx:.2f}, {dy:.2f} px)', abs(dx) < 0.5 and abs(dy) < 0.5, it)
    ok(f'{dev} move: pink guides and equal gaps shown while dragging', seen.get('lines', 0) >= 2 and len(seen.get('gaps', [])) >= 2, seen)
    ok(f'{dev} move: the bar steps aside while dragging', seen.get('bar') == '0', seen.get('bar'))
    ok(f'{dev} guides gone after', await ed.J("const g = document.querySelector('.sguides'); return !g || g.hidden"))
    # resize from the bottom right corner until the bottom is nearly level with the boxes' bottom
    h = await ed.J("const r = document.querySelector('.sel-handle.se').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]")
    k = (0.35 - (it['y'] - it['h'] / 2)) / it['h']
    tgt = (h[0] + (k - 1) * it['w'] * W, h[1] + (k - 1) * it['h'] * H + 3)
    async def shot2():
        seen['rl'] = await ed.J("return document.querySelectorAll('.sguides .sg-line').length")
        await pg.screenshot(path=f'{SH}guides_{dev}_resize.png')
    await ed.drag(Ed.line(h, tgt, 16), kind, hold_shot=shot2)
    it2 = (await ed.J("return window.__ed.items()"))[n - 1]
    bot = (it2['y'] + it2['h'] / 2 - 0.35) * H
    ok(f'{dev} resize: bottom edge lands on the boxes\' bottom ({bot:.2f} px), guide shown', abs(bot) < 0.5 and seen.get('rl', 0) >= 1, (it2, seen.get('rl')))
    # turn by the top handle to nearly a quarter turn: held straight at 90°, the badge says so
    rh = await ed.J("const r = document.querySelector('.sel-rot').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]")
    bx = await ed.J("const r = document.querySelector('.sel-box').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]")
    rad = math.hypot(rh[0] - bx[0], rh[1] - bx[1])
    pts = [(bx[0] + rad * math.cos(-math.pi / 2 + a), bx[1] + rad * math.sin(-math.pi / 2 + a)) for a in [i * (math.pi / 2 + 0.03) / 20 for i in range(21)]]
    async def shot3():
        seen['ang'] = await ed.J("const a = document.querySelector('#selAngle'); return [a.textContent, a.classList.contains('snap'), !a.hidden]")
        await pg.screenshot(path=f'{SH}guides_{dev}_rotate.png')
    await ed.drag(pts, kind, hold_shot=shot3)
    it3 = (await ed.J("return window.__ed.items()"))[n - 1]
    ok(f'{dev} rotate: held at exactly 90° with a pink badge', abs(it3['rot'] - math.pi / 2) < 1e-3 and seen.get('ang') == ['90°', True, True], (it3.get('rot'), seen.get('ang')))
    u0 = await ed.J("return window.__ed.undoLen()")
    await ed.J("window.__ed.undo(); window.__ed.undo(); window.__ed.undo(); await sleep(300);")
    it4 = (await ed.J("return window.__ed.items()"))[n - 1]
    ok(f'{dev} undo: three steps back to where it was', abs(it4['x'] - 0.47) < 1e-6 and abs(it4['y'] - 0.62) < 1e-6 and not it4.get('rot'), it4)
    await ed.J("window.__ed.redo(); window.__ed.redo(); window.__ed.redo(); await sleep(200);")

async def tap_btn(ed, scope, label, kind='touch'):
    xy = await ed.J("const b = [...document.querySelectorAll(arg[0] + ' button')].find(x => (x.getAttribute('aria-label') || x.textContent).trim() === arg[1] && x.getBoundingClientRect().width > 0); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]", [scope, label])
    if not xy: raise Exception('no button ' + label + ' in ' + scope)
    await ed.tap(xy[0], xy[1], kind); await ed.pg.wait_for_timeout(250)
    return xy

async def arrange(dev, pg, ed, kind):
    await ed.J("const it = window.__ed.items(); window.__ed.clear && window.__ed.clear(); await sleep(100);")
    n0 = await ed.J("return window.__ed.items().length")
    await ed.J("window.__ed.add([{ t: 'shape', k: 'rect', x: 0.2, y: 0.55, w: 0.12, h: 0.06, f: '#e8907a', a: 1, rot: 0 }, { t: 'shape', k: 'star', x: 0.38, y: 0.6, w: 0.1, h: 0.07, f: '#f3c54b', a: 1, rot: 0 }, { t: 'shape', k: 'circle', x: 0.8, y: 0.66, w: 0.14, h: 0.08, f: '#6a8fb5', a: 1, rot: 0 }]); await sleep(300);")
    ix = [n0, n0 + 1, n0 + 2]
    await ed.J("window.__ed.select(arg); await sleep(300);", ix)
    labels = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => b.getAttribute('aria-label'))")
    sizes = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })")
    ok(f'{dev} several chosen: bar has Group, Position, Duplicate, Delete, no More', all(l in labels for l in ['Group', 'Position', 'Duplicate', 'Delete']) and 'More' not in labels, labels)
    ok(f'{dev} bar buttons at least 44 px', min(sizes) >= 44, sizes)
    await pg.screenshot(path=f'{SH}arrange_{dev}_bar.png')
    await tap_btn(ed, '.sel-bar', 'Position', kind)
    ok(f'{dev} Position panel opens', await ed.J("const p = document.querySelector('#posPop'); return !!p && !p.hidden"))
    await pg.screenshot(path=f'{SH}arrange_{dev}_position.png')
    await tap_btn(ed, '#posPop', 'Across', kind)
    its = (await ed.J("return window.__ed.items()"))[n0:n0 + 3]
    g1 = (its[1]['x'] - its[1]['w'] / 2) - (its[0]['x'] + its[0]['w'] / 2); g2 = (its[2]['x'] - its[2]['w'] / 2) - (its[1]['x'] + its[1]['w'] / 2)
    ok(f'{dev} even spacing across: equal gaps', abs(g1 - g2) < 1e-6, (g1, g2))
    await tap_btn(ed, '#posPop', 'Top', kind)
    its = (await ed.J("return window.__ed.items()"))[n0:n0 + 3]
    tops = [i['y'] - i['h'] / 2 for i in its]
    ok(f'{dev} align top: tops equal', max(tops) - min(tops) < 1e-6, tops)
    await ed.J("document.querySelector('#posPop').hidden = true")
    await tap_btn(ed, '.sel-bar', 'Group', kind)
    its = (await ed.J("return window.__ed.items()"))[n0:n0 + 3]
    ok(f'{dev} grouped', its[0].get('grp') and all(i.get('grp') == its[0]['grp'] for i in its), its)
    await ed.J("document.querySelector('#posPop').hidden = true; window.__ed.select([arg]); await sleep(250);", n0 + 1)
    sel = await ed.J("return window.__ed.sel().idx")
    ok(f'{dev} choosing one of a group chooses the group', sel == ix, sel)
    lab = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => b.getAttribute('aria-label'))")
    ok(f'{dev} a group shows Ungroup', 'Ungroup' in lab, lab)
    await tap_btn(ed, '.sel-bar', 'Duplicate', kind)
    its = await ed.J("return window.__ed.items()")
    ok(f'{dev} duplicate of a group is a new group', len(its) == n0 + 6 and its[-1].get('grp') and its[-1]['grp'] != its[n0]['grp'], [i.get('grp') for i in its[n0:]])
    await ed.J("window.__ed.undo(); await sleep(200); window.__ed.select([arg]); await sleep(200);", n0)
    await tap_btn(ed, '.sel-bar', 'Ungroup', kind)
    await ed.J("window.__ed.select([arg]); await sleep(200);", n0)
    await tap_btn(ed, '.sel-bar', 'Position', kind)
    await tap_btn(ed, '#posPop', 'To front', kind)
    its = await ed.J("return window.__ed.items()")
    ok(f'{dev} to front: the box is on top', its[-1]['k'] == 'rect' and not its[-1].get('grp'), [i.get('k') for i in its])
    await tap_btn(ed, '#posPop', 'Backward', kind)
    its = await ed.J("return window.__ed.items()")
    ok(f'{dev} one step back', its[-2]['k'] == 'rect', [i.get('k') for i in its])
    await tap_btn(ed, '#posPop', 'Lock', kind)
    lab = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => b.getAttribute('aria-label'))")
    ok(f'{dev} locked shows Unlock', lab == ['Unlock'], lab)
    await tap_btn(ed, '.sel-bar', 'Unlock', kind)
    # a photo's bar
    await pg.set_input_files('#insFile', PHOTO); await pg.wait_for_timeout(1800)
    lab = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => b.getAttribute('aria-label'))")
    ok(f'{dev} photo bar: Replace, Crop, Adjust, Style, Position, Duplicate, Delete', all(l in lab for l in ['Replace', 'Crop', 'Adjust', 'Style', 'Position', 'Duplicate', 'Delete']), lab)
    fits = await ed.J("const r = document.querySelector('.sel-bar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth")
    ok(f'{dev} photo bar fits the screen', fits)
    await pg.screenshot(path=f'{SH}arrange_{dev}_photobar.png')
    await ed.J("document.querySelector('#insertPop').hidden = true; window.__ed.undo(); await sleep(300);")

FACE = '/home/claude/fixtures/grade_face.jpg'
async def selbox(ed):
    return await ed.J("const r = document.querySelector('.sel-box').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]")
async def frames(dev, pg, ed, kind):
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true)")
    n0 = await ed.J("return window.__ed.items().length")
    await ed.J("window.__ed.add([{ t: 'img', id: null, x: 0.3, y: 0.25, w: 0.34, h: 0.34 / 1.414, rot: 0, cr: [0, 0, 1, 1], a: 1, fr: '', rr: 0, mask: 'circle', ol: '#ffffff', olw: 0.008 }]); await sleep(300);")
    await ed.J("window.__ed.select([]); document.querySelector('#inkInsert').click(); await sleep(200);")
    await pg.set_input_files('#insFile', FACE); await pg.wait_for_timeout(1800)
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true)")
    P = await ed.J("return window.__ed.page()"); W, H = P['PS']; L, T = P['left'], P['top']
    b = await selbox(ed)
    tgt = (L + W * 0.3, T + H * 0.25)
    async def shot(): await pg.screenshot(path=f'{SH}frames_{dev}_drop.png')
    await ed.drag(Ed.line(b, tgt, 24), kind, hold_shot=shot)
    its = await ed.J("return window.__ed.items()")
    fr = its[n0]
    ok(f'{dev} photo dropped into the circle frame fills it', len(its) == n0 + 1 and fr.get('id') and fr.get('mask') == 'circle' and abs(fr['x'] - 0.3) < 1e-9, [ (i.get('t'), i.get('mask'), bool(i.get('id'))) for i in its[n0:]])
    sel = await ed.J("return window.__ed.sel()")
    ok(f'{dev} the filled frame is chosen', sel and sel['idx'] == [n0], sel)
    await pg.screenshot(path=f'{SH}frames_{dev}_filled.png')
    # double tap: crop (move the photo inside the frame)
    b = await selbox(ed)
    await ed.tap(b[0], b[1], kind, wait=90); await ed.tap(b[0], b[1], kind)
    await pg.wait_for_timeout(300)
    sel = await ed.J("return window.__ed.sel()")
    ok(f'{dev} double tap starts cropping, with a zoom slider', sel and sel['crop'] and await ed.J("return !!document.querySelector('.sel-bar .sel-zoom input')"), sel)
    await pg.screenshot(path=f'{SH}frames_{dev}_crop.png')
    cr0 = fr['cr']
    b = await selbox(ed)
    await ed.drag(Ed.line((b[0], b[1]), (b[0], b[1] + 40), 10), kind)
    f2 = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} dragging moves the photo inside, the frame stays', f2['cr'][1] < cr0[1] - 0.01 and f2['x'] == fr['x'] and f2['y'] == fr['y'] and f2['w'] == fr['w'], (cr0, f2['cr']))
    await pg.screenshot(path=f'{SH}frames_{dev}_panned.png')
    # pinch out with two fingers on the frame: closer
    b = await selbox(ed); cx, cy = b[0], b[1]
    tp = lambda pts: [{'x': x, 'y': y, 'radiusX': 8, 'radiusY': 8, 'id': i + 1} for i, (x, y) in enumerate(pts)]
    await ed.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(cx - 15, cy)])})
    await ed.cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': tp([(cx - 15, cy), (cx + 15, cy)])})
    for i in range(1, 13):
        await ed.cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': tp([(cx - 15 - i * 2.5, cy), (cx + 15 + i * 2.5, cy)])}); await pg.wait_for_timeout(16)
    await ed.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(400)
    f3 = (await ed.J("return window.__ed.items()"))[n0]
    w2, w3 = f2['cr'][2] - f2['cr'][0], f3['cr'][2] - f3['cr'][0]
    ok(f'{dev} pinch zooms the photo inside its frame (x{w2 / w3:.2f})', w3 < w2 * 0.7 and f3['w'] == fr['w'], (f2['cr'], f3['cr']))
    await ed.J("const r = document.querySelector('.sel-zoom input'); r.value = 100; r.dispatchEvent(new Event('input')); await sleep(900);")
    f4 = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} zoom slider back to the whole photo', abs(max(f4['cr'][2] - f4['cr'][0], f4['cr'][3] - f4['cr'][1]) - 1) < 1e-3, f4['cr'])
    await ed.J("window.__ed.undo(); window.__ed.undo(); window.__ed.undo(); await sleep(300);")
    f5 = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} undo goes back through zoom and move', f5['cr'] == cr0, (f5['cr'], cr0))
    await ed.J("window.__ed.undo(); await sleep(300);")
    its = await ed.J("return window.__ed.items()")
    ok(f'{dev} undo the drop: the empty frame and the photo again', len(its) == n0 + 2 and not its[n0].get('id'), len(its))
    # a photo added while an empty frame is chosen goes into it
    await ed.J("window.__ed.select([arg]); await sleep(200);", n0)
    await pg.set_input_files('#insFile', PHOTO); await pg.wait_for_timeout(1800)
    its = await ed.J("return window.__ed.items()")
    ok(f'{dev} photo added with an empty frame chosen fills the frame', len(its) == n0 + 2 and its[n0].get('id'), len(its))
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); window.__ed.select([]);")

async def effects(dev, pg, ed, kind):
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); window.__ed.select([]);")
    n0 = await ed.J("return window.__ed.items().length")
    await ed.J("window.__ed.add([{ t: 'shape', k: 'rect', x: 0.7, y: 0.75, w: 0.3, h: 0.14, f: '#f3c54b', a: 1, rot: 0 }]); await sleep(200);")
    await pg.set_input_files('#insFile', FACE); await pg.wait_for_timeout(1800)
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); await sleep(100);")
    await pg.screenshot(path=f'{SH}effects_{dev}_bar.png')
    await tap_btn(ed, '.sel-bar', 'Effects', kind)
    ok(f'{dev} Effects opens on the photo', await ed.J("return !document.querySelector('#picPop').hidden && !document.querySelector('#picFx').hidden"))
    await tap_btn(ed, '#picShadow', 'Hard', kind)
    await ed.J("document.querySelector('#picOl button[aria-label=\"Outline #ffffff\"]').click(); await sleep(100); const r = document.querySelector('#picRound'); r.value = 30; r.dispatchEvent(new Event('input')); await sleep(900);")
    it = (await ed.J("return window.__ed.items()"))[-1]
    ok(f'{dev} photo: hard shadow, white outline, round corners', it.get('shd') == 'hard' and it.get('ol') == '#ffffff' and abs(it.get('rr', 0) - 0.3) < 1e-9, it)
    await pg.screenshot(path=f'{SH}effects_{dev}_photo.png')
    await ed.J("document.querySelector('#picPop').hidden = true; window.__ed.select([arg]); await sleep(200);", n0)
    await tap_btn(ed, '.sel-bar', 'Style', kind)
    await pg.screenshot(path=f'{SH}effects_{dev}_shapepop.png')
    await tap_btn(ed, '#spShadow', 'Soft', kind)
    await ed.J("const r = document.querySelector('#spRound'); r.value = 50; r.dispatchEvent(new Event('input')); await sleep(900);")
    sh = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} shape: soft shadow, rounded corners', sh.get('sh') == 1 and not sh.get('shd') and abs(sh.get('rr', 0) - 0.5) < 1e-9, sh)
    await tap_btn(ed, '#spShadow', 'Hard', kind)
    await ed.J("await sleep(900);")
    sh = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} shape: hard shadow', sh.get('sh') == 1 and sh.get('shd') == 'hard', sh)
    await ed.J("document.querySelector('#shapePop').hidden = true; window.__ed.select([]); await sleep(300);")
    await pg.screenshot(path=f'{SH}effects_{dev}_page.png')
    u = await ed.J("return window.__ed.undoLen()")
    await ed.J("window.__ed.undo(); window.__ed.undo(); await sleep(300);")
    sh = (await ed.J("return window.__ed.items()"))[n0]
    ok(f'{dev} undo the shape effects', not sh.get('sh') and not sh.get('rr'), sh)

async def popout(dev, pg, ed, kind):
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); window.__ed.select([]);")
    await pg.set_input_files('#insFile', FACE); await pg.wait_for_timeout(1800)
    await ed.J("document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); await sleep(100);")
    i = await ed.J("return window.__ed.items().length - 1")
    await tap_btn(ed, '.sel-bar', 'Cut out', kind)
    await tap_btn(ed, '#picPopOn', 'On', kind)
    lab = await ed.J("return [...document.querySelectorAll('.sel-bar button')].map(b => b.getAttribute('aria-label'))")
    ok(f'{dev} pop out on: painting starts (In front, Behind, Done on the bar)', lab == ['In front', 'Behind', 'Done'] and await ed.J("return !!document.querySelector('.sel-bar .sel-zoom input')"), lab)
    it = (await ed.J("return window.__ed.items()"))[i]
    ok(f'{dev} pop out puts the photo in a circle with room above', it.get('mask') == 'circle' and 0.15 <= it.get('pop', {}).get('t') <= 0.45, it.get('pop'))
    b = await selbox(ed)   # centre x, y, width, height on screen
    L, T, Wd, Hd = b[0] - b[2] / 2, b[1] - b[3] / 2, b[2], b[3]
    at = lambda fx, fy: (L + Wd * fx, T + Hd * fy)
    # over the head, as a person would: round and round inside its outline (an ellipse here)
    hx, hy, rx, ry = 0.49, 0.17, 0.12, 0.15
    path = [at(hx + rx * (k / 160) * math.cos(k * 0.25), hy + ry * (k / 160) * math.sin(k * 0.25)) for k in range(0, 161)]
    path += [at(hx + rx * math.cos(k * 0.2), hy + ry * math.sin(k * 0.2)) for k in range(0, 33)]
    async def shot(): await pg.screenshot(path=f'{SH}popout_{dev}_painting.png')
    await ed.drag(path, 'pen' if dev != 'phone' else kind, hold_shot=shot, step_ms=4)
    it = (await ed.J("return window.__ed.items()"))[i]
    st = it.get('pop', {}).get('st', [])
    ok(f'{dev} one stroke painted', len(st) == 1 and len(st[0]['p']) > 20, st and len(st[0]['p']))
    px = await ed.J("return window.__ed.pixels(arg[0], 1000, 1414, arg[1])", [it, [[it['x'], it['y'] - it['h'] * 0.395], [it['x'] - it['w'] * 0.45, it['y'] - it['h'] * 0.45]]])
    ok(f'{dev} painted part shows above the frame, the rest of the top stays clear', sum(px[0]) < 600 and px[1] == [255, 255, 255], px)
    # erase across the middle of what was painted
    await tap_btn(ed, '.sel-bar', 'Behind', kind)
    # (the brush starts at its smallest: made a little wider for a line across, as one would)
    await ed.J("const r = document.querySelector('.sel-bar input[type=range]'); if (r) { r.value = 2; r.dispatchEvent(new Event('input', { bubbles: true })); }")
    await ed.drag(Ed.line(at(0.25, 0.105), at(0.75, 0.105), 10), 'pen' if dev != 'phone' else kind)
    it2 = (await ed.J("return window.__ed.items()"))[i]
    px2 = await ed.J("return window.__ed.pixels(arg[0], 1000, 1414, arg[1])", [it2, [[it2['x'], it2['y'] - it2['h'] * 0.395]]])
    ok(f'{dev} erase takes the paint away', len(it2['pop']['st']) == 2 and it2['pop']['st'][1].get('e') == 1 and px2[0] == [255, 255, 255], (px2, len(it2['pop']['st'])))
    await ed.J("window.__ed.undo(); await sleep(300); window.__ed.select([arg]); await sleep(200);", i)
    it3 = (await ed.J("return window.__ed.items()"))[i]
    ok(f'{dev} undo the erase', len(it3['pop']['st']) == 1, len(it3['pop']['st']))
    await ed.J("window.__ed.select([]); document.querySelectorAll('.ink-pop').forEach(p => p.hidden = true); await sleep(400);")
    el = await ed.J("const it = window.__ed.items()[arg]; const p = window.__ed.page(); return [p.left + (it.x - it.w / 2 - 0.05) * p.PS[0], p.top + (it.y - it.h / 2 - 0.05) * p.PS[1], (it.w + 0.1) * p.PS[0], (it.h + 0.1) * p.PS[1]]", i)
    await pg.screenshot(path=f'{SH}popout_{dev}_result.png', clip={'x': max(0, el[0]), 'y': max(0, el[1]), 'width': el[2], 'height': el[3]})
    # a coloured frame behind: only the painted part of the photo shows
    await ed.J("window.__ed.select([arg]); await sleep(200);", i)
    await tap_btn(ed, '.sel-bar', 'Cut out', kind)
    await ed.J("document.querySelector('#picPopBg button[aria-label=\"Colour #f3c54b\"]').click(); await sleep(900); document.querySelector('#picPop').hidden = true; window.__ed.select([]); await sleep(300);")
    it4 = (await ed.J("return window.__ed.items()"))[i]
    ok(f'{dev} coloured frame behind the cut-out', it4['pop'].get('bg') == '#f3c54b', it4['pop'].get('bg'))
    await pg.screenshot(path=f'{SH}popout_{dev}_colour.png', clip={'x': max(0, el[0]), 'y': max(0, el[1]), 'width': el[2], 'height': el[3]})

PARTS = {'guides': guides, 'arrange': arrange, 'frames': frames, 'effects': effects, 'popout': popout}
async def run(p, dev):
    b, pg, ed, errs = await new_page(p, dev)
    await ed.open_notebook()
    kind = os.environ.get('KIND', 'touch')
    for part in os.environ.get('PARTS', ','.join(PARTS)).split(','):
        try: await PARTS[part](dev, pg, ed, kind)
        except Exception as e: ok(f'{dev} {part} ran', False, repr(e)[:300])
    ok(f'{dev} no page errors', not errs, errs[:3])
    await b.close()
async def main():
    async with async_playwright() as p:
        for dev in os.environ.get('ONLY', 'ipadland,ipadport,phone').split(','): await run(p, dev)
    print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
