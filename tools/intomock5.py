# Intonation analysis, fifth round (pictures only): the whole range drawn note by note; what to fix
# first; a scale that makes sense (common key, the right octaves, why it helps against the drone).
import asyncio
from playwright.async_api import async_playwright
src = open('/home/claude/tools/intomock3.py').read(); exec(src[:src.index('def overview')])
VIOLIN = {m: v + (max(0, m - 76) * 0.8) for m, v in VIOLIN.items()}      # (example: the E string drifts sharp)
MAJ = [0, 2, 4, 5, 7, 9, 11]; DEG = ['root', '2nd', '3rd', '4th', '5th', '6th', '7th']
JUST = [0, 4, -14, -2, 2, -16, -12]                                          # pure against the drone, cents from piano
KEYS = {0: 'C D E F G A B', 7: 'G A B C D E F♯', 2: 'D E F♯ G A B C♯', 9: 'A B C♯ D E F♯ G♯', 4: 'E F♯ G♯ A B C♯ D♯', 5: 'F G A B♭ C D E', 10: 'B♭ C D E♭ F G A'}
def name_in(t, pc): sp = KEYS[t].split(); return sp[MAJ.index((pc - t) % 12)]

def rangechart(d, W=696):
    ms = sorted(d); octs = sorted({m // 12 for m in ms}); rows = []
    for o in octs:
        part = [m for m in ms if m // 12 == o]
        if len(part) < 4: continue
        rows.append((part, sum(d[m] for m in part) / len(part)))
    x0, x1 = 150, W - 150; X = lambda c: x0 + (max(-20, min(20, c)) + 20) / 40 * (x1 - x0); rh = 58; out = ''
    for r, (part, a) in enumerate(rows[::-1]):
        y = r * rh + 30; c = col(a); bad = abs(a) > 5.5
        out += f'<text x="0" y="{y - 3}" font-size="16" font-weight="700" fill="{INK}">{nm(part[0])} – {nm(part[-1])}</text>'
        out += f'<text x="0" y="{y + 15}" font-size="12.5" fill="{MUTED}">{["Low", "Middle", "High"][min(2, round((len(rows) - 1 - r) * 2 / max(1, len(rows) - 1)))] if len(rows) > 1 else ""}</text>'
        out += f'<rect x="{x0}" y="{y - 8}" width="{x1 - x0}" height="16" rx="8" fill="#f2f3f7"/>'
        out += f'<rect x="{X(-5)}" y="{y - 8}" width="{X(5) - X(-5)}" height="16" rx="8" fill="#dcefe3"/>'
        out += f'<circle cx="{X(a)}" cy="{y}" r="10" fill="{c}" stroke="#fff" stroke-width="3"/>'
        out += f'<text x="{W}" y="{y + 5}" font-size="15" font-weight="700" fill="{c if bad else OK}" text-anchor="end">{(sgn(a) + "¢ " + ("sharp" if a > 0 else "flat")) if bad else "in tune"}</text>'
    out += f'<text x="{x0}" y="{len(rows) * rh + 18}" font-size="12" fill="{MUTED}">flat</text><text x="{(x0 + x1) / 2}" y="{len(rows) * rh + 18}" font-size="12" fill="{MUTED}" text-anchor="middle">in tune</text><text x="{x1}" y="{len(rows) * rh + 18}" font-size="12" fill="{MUTED}" text-anchor="end">sharp</text>'
    return f'<svg width="{W}" height="{len(rows) * rh + 26}">{out}</svg>'

CSS5 = CSS + """
.row{display:flex;align-items:center;gap:16px;padding:13px 4px;border-bottom:1px solid #eef0f4} .row:last-child{border-bottom:0}
.nn{font-size:22px;font-weight:700;width:44px} .val{font-weight:700;font-size:15px;border-radius:10px;padding:4px 10px;min-width:62px;text-align:center}
.what{flex:1;font-size:15px} .what small{display:block;color:#7a8090;font-size:13px;margin-top:2px} .trend{font-size:13.5px;font-weight:600;white-space:nowrap}
.scale{margin-top:30px;border-radius:22px;background:#f3f6fd;padding:22px 22px 20px}
.scale .k{display:flex;align-items:baseline;gap:12px} .scale h4{margin:0;font-size:20px} .scale .oct{color:#444a57;font-size:14px;font-weight:600}
.scale p{margin:8px 0 0;color:#444a57;font-size:14.5px;line-height:1.5}
.notes{display:flex;gap:8px;margin:20px 0 16px}
.nt{flex:1;display:flex;flex-direction:column;align-items:center;gap:5px}
.nt .c{width:50px;height:50px;border-radius:25px;display:grid;place-items:center;font-weight:700;font-size:17px;background:#fff;color:#444a57;border:1.5px solid #dfe3ec}
.nt .c.s{background:#d4730f;color:#fff;border-color:#d4730f} .nt .c.f{background:#2a6fd6;color:#fff;border-color:#2a6fd6}
.nt span{font-size:12px;color:#7a8090;height:30px;text-align:center;line-height:1.25} .nt span b{color:#1c1f26}
.go{display:flex;align-items:center;gap:14px} .go .btn{background:#1f3a8f;color:#fff;border-radius:14px;padding:13px 18px;font-weight:600;font-size:15.5px}
.also{margin-top:14px;font-size:14px;color:#444a57} .also b{color:#1f3a8f}
"""
def page(inst, d, pct, up, trends, keys):
    a = pc_avg(d); bad = sorted([pc for pc in a if abs(a[pc]) > 5.5], key=lambda pc: -abs(a[pc]))[:3]
    rows = ''
    for pc in bad:
        v = a[pc]; s = v > 0; c = SHARP if s else FLAT; tr = trends.get(pc, 0)
        worst = sorted([m for m in d if m % 12 == pc], key=lambda m: -abs(d[m]))[:2]
        rows += f'''<div class="row"><span class="nn">{NAMES[pc]}</span><span class="val" style="color:{c};background:{"#fdf1e5" if s else "#eaf1fc"}">{sgn(v)}¢</span>
<span class="what">{"Sharp: aim a little lower" if s else "Flat: aim a little higher"}<small>Most out: {" and ".join(nm(m) + " (" + sgn(d[m]) + ")" for m in sorted(worst))}</small></span>
<span class="trend" style="color:{OK if tr > 0 else MUTED}">{("▲ " + str(tr) + "¢ better") if tr > 0 else "no change yet"}</span></div>'''
    t = max(keys, key=lambda t: (sum(abs(a[pc]) for pc in bad if (pc - t) % 12 in MAJ), -keys.index(t)))
    sp = KEYS[t].split(); hit = [pc for pc in bad if (pc - t) % 12 in MAJ]
    # the octaves to play: where the hit notes are worst, inside the range
    ws = [m for m in d if m % 12 in hit and abs(d[m]) > 5.5]
    cand = [(m, sp_) for sp_ in (24, 12) for m in d if m % 12 == t and m + sp_ <= max(d)]
    lo, span = max(cand, key=lambda c: (sum(abs(d[w]) for w in ws if c[0] <= w <= c[0] + c[1]) / (1 + c[1] / 48), c[1])); hi = lo + span
    cells = ''
    for i, st in enumerate(MAJ + [12]):
        pc = (t + st) % 12; v = a[pc]; on = pc in hit; deg = DEG[i % 7] if i < 7 else 'root'
        aim = JUST[i % 7]; delta = aim - v
        lab = (f'<b>{deg}</b><br>{"lower" if delta < 0 else "higher"} {abs(round(delta))}¢') if on else (deg if i in (0, 4) else '')
        cells += f'<div class="nt"><div class="c {("s" if v > 0 else "f") if on else ""}">{(sp + [sp[0]])[i]}</div><span>{lab}</span></div>'
    def one(pc):
        i = MAJ.index((pc - t) % 12); n = name_in(t, pc); j = JUST[i]
        if i == 0: return f'<b>{n}</b> is the root: match the drone exactly. You play it {sgn(a[pc])}¢.'
        return f'<b>{n}</b> is the {DEG[i]}: over the drone it rings pure at {sgn(j)}¢. You play it {sgn(a[pc])}¢.'
    why = 'Play it over a ' + sp[0] + ' drone and hold each coloured note until it stops beating.<br>' + '<br>'.join(one(pc) for pc in hit)
    left = [pc for pc in bad if pc not in hit]
    also = ''
    if left:
        t2 = max(keys, key=lambda k: (sum(abs(a[pc]) for pc in left if (pc - k) % 12 in MAJ), -keys.index(k)))
        also = f'<div class="also">For your {", ".join(NAMES[pc] for pc in left)}: <b>{KEYS[t2].split()[0]} major</b> next.</div>'
    return f"""<div class="sheet"><div class="top"><h1>Intonation</h1><span class="pill">{inst}</span><span class="pill">Last 4 weeks</span><div class="x">×</div></div>
<div class="hero"><b>{pct}%</b><span>of your held notes are in tune</span></div><span class="chg">▲ {up}% since the 4 weeks before</span>
<h3>Across your range</h3><p class="hint">Each octave you play, on average. Tap one to see its notes.</p>{rangechart(d)}
<h3>Fix these first</h3><p class="hint">The notes most often out, which way to move them, and where.</p><div>{rows}</div>
<div class="scale"><div class="k"><h4>{sp[0]} major</h4><span class="oct">{nm(lo).replace(NAMES[t], sp[0])} to {nm(hi).replace(NAMES[t], sp[0])} · {(hi - lo) // 12} octave{"s" if hi - lo > 12 else ""}, slowly</span></div>
<p>{why}</p><div class="notes">{cells}</div>
<div class="go"><span class="btn">Practise {sp[0]} major with drone</span></div>{also}</div></div>"""
v1 = page('Violin', VIOLIN, 61, 7, {6: 3, 10: 2}, [7, 2, 9, 0, 5, 10, 4])
v2 = page('Flute', FLUTE, 64, 4, {11: 2, 6: 1}, [0, 7, 5, 2, 10, 9, 4])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 3200}, device_scale_factor=2)
        for k, body in (('violin', v1), ('flute', v2)):
            await pg.set_content(f'<html><head><style>{CSS5}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 24')
            await pg.screenshot(path=f'/home/claude/shots/into5_{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
