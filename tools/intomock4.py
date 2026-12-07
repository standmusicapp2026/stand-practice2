# Intonation analysis, fourth round (pictures only): no strings; what to fix first, and today's scale
# (the scale that holds the notes you most need) with its drone.
import asyncio
from playwright.async_api import async_playwright
src = open('/home/claude/tools/intomock3.py').read(); exec(src[:src.index('def overview')])
LONG = {'C': 'C', 'C♯': 'C♯', 'D': 'D', 'E♭': 'E♭', 'E': 'E', 'F': 'F', 'F♯': 'F♯', 'G': 'G', 'A♭': 'A♭', 'A': 'A', 'B♭': 'B♭', 'B': 'B'}
MAJ = [0, 2, 4, 5, 7, 9, 11]
SPELL = {0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B'}
KEYS = {0: 'C D E F G A B', 7: 'G A B C D E F♯', 2: 'D E F♯ G A B C♯', 9: 'A B C♯ D E F♯ G♯', 4: 'E F♯ G♯ A B C♯ D♯', 5: 'F G A B♭ C D E', 10: 'B♭ C D E♭ F G A'}
def best_scale(a, top):
    return max(KEYS, key=lambda t: (sum(abs(a[pc]) for pc in top if (pc - t) % 12 in MAJ), -abs(t - 2)))
CSS2 = CSS + """
.fix{display:flex;flex-direction:column;gap:2px;margin-top:6px}
.row{display:flex;align-items:center;gap:16px;padding:14px 4px;border-bottom:1px solid #eef0f4} .row:last-child{border-bottom:0}
.nn{font-size:22px;font-weight:700;width:48px} .val{font-weight:700;font-size:15px;border-radius:10px;padding:4px 10px;min-width:64px;text-align:center}
.what{flex:1;font-size:15px} .what small{display:block;color:#7a8090;font-size:13px;margin-top:2px}
.trend{font-size:13.5px;font-weight:600;white-space:nowrap}
.scale{margin-top:30px;border-radius:22px;background:#f3f6fd;padding:22px 22px 20px}
.scale h4{margin:0;font-size:19px} .scale p{margin:6px 0 0;color:#444a57;font-size:14.5px;line-height:1.45}
.notes{display:flex;gap:8px;margin:20px 0 18px}
.nt{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px}
.nt .c{width:52px;height:52px;border-radius:26px;display:grid;place-items:center;font-weight:700;font-size:17px;background:#fff;color:#444a57;border:1.5px solid #dfe3ec}
.nt .c.s{background:#d4730f;color:#fff;border-color:#d4730f} .nt .c.f{background:#2a6fd6;color:#fff;border-color:#2a6fd6}
.nt span{font-size:12.5px;color:#7a8090;height:16px} .nt span b{color:#1c1f26}
.go{display:flex;align-items:center;gap:12px} .go .btn{background:#1f3a8f;color:#fff;border-radius:14px;padding:13px 18px;font-weight:600;font-size:15.5px}
.go .alt{color:#1f3a8f;font-weight:600;font-size:14.5px}
"""
def page(inst, d, pct, up, trends, advice):
    a = pc_avg(d); bad = sorted([pc for pc in a if abs(a[pc]) > 5.5], key=lambda pc: -abs(a[pc]))[:3]
    rows = ''
    for pc in bad:
        v = a[pc]; s = v > 0; c = SHARP if s else FLAT; tr = trends.get(pc, 0)
        rows += f'''<div class="row"><span class="nn">{NAMES[pc]}</span><span class="val" style="color:{c};background:{"#fdf1e5" if s else "#eaf1fc"}">{sgn(v)}¢</span>
<span class="what">{"Sharp — aim a little lower" if s else "Flat — aim a little higher"}<small>{advice.get(pc, "")}</small></span>
<span class="trend" style="color:{OK if tr > 0 else MUTED}">{("▲ better by " + str(tr) + "¢") if tr > 0 else "no change yet"}</span></div>'''
    t = best_scale(a, bad); sp = KEYS[t].split() + [KEYS[t].split()[0]]; names = []
    for i, st in enumerate(MAJ + [12]):
        pc = (t + st) % 12; v = a[pc]; cls = ('s' if v > 0 else 'f') if pc in bad else ''
        names.append(f'<div class="nt"><div class="c {cls}">{sp[i]}</div><span>{("<b>" + ("↓ lower" if v > 0 else "↑ higher") + "</b>") if cls else ""}</span></div>')
    hits = [NAMES[pc] for pc in bad if (pc - t) % 12 in MAJ]
    key = sp[0] + ' major'
    return f"""<div class="sheet"><div class="top"><h1>Intonation</h1><span class="pill">{inst}</span><span class="pill">Last 4 weeks</span><div class="x">×</div></div>
<div class="hero"><b>{pct}%</b><span>of your held notes are in tune</span></div><span class="chg">▲ {up}% since the 4 weeks before</span>
<h3>Note by note</h3><p class="hint">Above the band sharp, below flat. Tap a note to see it over time.</p>{strip(d)}{LEG}
<h3>Fix these first</h3><p class="hint">The notes most often out, and which way to move them.</p><div class="fix">{rows}</div>
<div class="scale"><h4>Today’s scale: {key}</h4><p>It holds {", ".join(hits[:-1]) + " and " + hits[-1] if len(hits) > 1 else hits[0]} — the notes you need most. Play it slowly over a {sp[0]} drone and hold the coloured notes until they stop beating.</p>
<div class="notes">{''.join(names)}</div>
<div class="go"><span class="btn">Practise {key} with drone</span><span class="alt">Another scale</span></div></div></div>"""
v1 = page('Violin', VIOLIN, 61, 7, {6: 3, 1: 0, 10: 2}, {6: 'Out on the D and E strings', 1: 'Most of all C♯4 on the G string', 10: 'Mostly B♭4 and B♭5', 11: 'B3 and B4'})
v2 = page('Flute', FLUTE, 64, 4, {11: 2, 7: 0, 6: 1}, {11: 'Worst up high: B6', 7: 'G5 and G6', 6: 'Worst up high: F♯6'})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 3200}, device_scale_factor=2)
        for k, body in (('violin', v1), ('flute', v2)):
            await pg.set_content(f'<html><head><style>{CSS2}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 24')
            await pg.screenshot(path=f'/home/claude/shots/into4_{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
