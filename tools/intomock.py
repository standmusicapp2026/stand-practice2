# Mockups of an intonation analysis screen (pictures only), from the example data of intolook.py.
import json, math, datetime, asyncio
from playwright.async_api import async_playwright
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
N = json.load(open(SP + 'into_example.json'))
NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
today = datetime.date.today()
def avg(m): e = N[str(m)]; return e['sum'] / e['n'] if e['n'] else None
def spread(m): e = N[str(m)]; a = avg(m); return math.sqrt(max(0, e['sq'] / e['n'] - a * a))
def weekly(ms):
    out = []
    for w in range(6):
        k = s = 0
        for m in ms:
            for d, (c, cs) in N[str(m)]['days'].items():
                dd = (today - datetime.date.fromisoformat(d)).days
                if 7 * (5 - w) <= dd < 7 * (6 - w): k += c; s += abs(cs)
        out.append(s / k if k else None)
    return out
nm = lambda m: NAMES[m % 12] + str(m // 12 - 1)
ms = list(range(36, 72))
wk = weekly(ms)
inTune = sum(N[str(m)]['n'] for m in ms if abs(avg(m)) < 5) / sum(N[str(m)]['n'] for m in ms)
CSS = """
*{box-sizing:border-box} body{margin:0;background:#e9ebf1;font-family:Inter,-apple-system,system-ui,sans-serif;color:#1c1f26}
.sheet{width:780px;margin:20px auto;background:#fff;border-radius:28px;padding:26px 28px 30px;box-shadow:0 10px 40px rgba(14,20,45,.12)}
h1{font-size:25px;margin:0} .sub{color:#6b7180;font-size:15px;margin-top:4px}
.top{display:flex;justify-content:space-between;align-items:flex-start}
.x{width:38px;height:38px;border-radius:19px;background:#f1f2f6;display:grid;place-items:center;font-size:20px;color:#444}
.kpis{display:flex;gap:12px;margin:20px 0 6px}
.kpi{flex:1;background:#f4f5f8;border-radius:18px;padding:14px 16px} .kpi b{font-size:28px;display:block} .kpi span{color:#6b7180;font-size:13.5px}
.kpi.good b{color:#1f8a4c}
.card{background:#f4f5f8;border-radius:20px;padding:16px 18px;margin-top:14px}
.card h3{margin:0 0 2px;font-size:17px} .card p{margin:0 0 10px;color:#6b7180;font-size:14px}
.seg{display:inline-flex;background:#e6e8ee;border-radius:12px;padding:3px;font-size:13.5px;margin-bottom:10px}
.seg span{padding:6px 12px;border-radius:9px} .seg .on{background:#fff;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px} .chip{padding:7px 13px;border-radius:16px;background:#fff;border:1.5px solid #d9dce4;font-weight:600;font-size:14px}
.chip.on{border-color:#1f3a8f;color:#1f3a8f;background:#eef2fb}
.row{display:flex;gap:12px} .row .card{flex:1;min-width:0;overflow:hidden}
.tip{display:flex;gap:12px;align-items:center;background:#fff;border-radius:14px;padding:12px 14px;margin-top:8px;font-size:14.5px}
.tip .btn{margin-left:auto;background:#1f3a8f;color:#fff;border-radius:12px;padding:8px 13px;font-weight:600;font-size:13.5px;white-space:nowrap}
.dot{width:10px;height:10px;border-radius:5px;flex:none}
.big{font-size:20px;font-weight:700;margin:4px 0}
"""
def svg_line(vals, W=700, H=150, color='#1f3a8f'):
    pts = [(i, v) for i, v in enumerate(vals) if v is not None]; mx = max(v for _, v in pts) * 1.25
    X = lambda i: 40 + i * (W - 70) / 5; Y = lambda v: 15 + (1 - v / mx) * (H - 45)
    g = ''.join(f'<line x1="40" x2="{W-20}" y1="{Y(v)}" y2="{Y(v)}" stroke="#e2e4ea"/><text x="8" y="{Y(v)+4}" font-size="11" fill="#8a8f9c">{v}¢</text>' for v in (0, 5, 10) if v <= mx)
    path = ' '.join(f'{"M" if k == 0 else "L"}{X(i):.1f},{Y(v):.1f}' for k, (i, v) in enumerate(pts))
    dots = ''.join(f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="5" fill="{color}"/>' for i, v in pts)
    lab = ''.join(f'<text x="{X(i):.1f}" y="{H-6}" font-size="12" fill="#8a8f9c" text-anchor="middle">{("now" if i == 5 else "−" + str(5 - i) + "w") if W < 500 else ("this week" if i == 5 else str(5 - i) + " wk ago")}</text>' for i in range(6))
    return f'<svg width="{W}" height="{H}">{g}<path d="{path}" fill="none" stroke="{color}" stroke-width="3" stroke-linejoin="round"/>{dots}{lab}</svg>'
def svg_range(W=700, H=210, pick=None):
    X = lambda m: 30 + (m - 36) * (W - 50) / 35; Y = lambda c: 95 - c * 3.4
    out = f'<rect x="20" y="{Y(5)}" width="{W-30}" height="{Y(-5)-Y(5)}" fill="#e3f1e8" rx="6"/>'
    out += f'<line x1="20" x2="{W-10}" y1="{Y(0)}" y2="{Y(0)}" stroke="#9fc8ad" stroke-width="1.5"/>'
    out += ''.join(f'<text x="2" y="{Y(c)+4}" font-size="11" fill="#8a8f9c">{"+" if c > 0 else ""}{c}</text>' for c in (20, 0, -20))
    for s, m0 in (('C string', 36), ('G string', 43), ('D string', 50), ('A string', 57)):
        out += f'<line x1="{X(m0)-6}" x2="{X(m0)-6}" y1="14" y2="{H-38}" stroke="#d8dbe3" stroke-dasharray="3 3"/><text x="{X(m0)-2}" y="14" font-size="11" fill="#8a8f9c">{s}</text>'
    for m in range(36, 72):
        a, sp = avg(m), spread(m); col = '#1f8a4c' if abs(a) < 5 else '#d08a10'
        out += f'<line x1="{X(m)}" x2="{X(m)}" y1="{Y(a+sp)}" y2="{Y(a-sp)}" stroke="{col}" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>'
        out += f'<circle cx="{X(m)}" cy="{Y(a)}" r="{6.5 if m == pick else 4.5}" fill="{col}" {"stroke=\"#1f3a8f\" stroke-width=\"3\"" if m == pick else ""}/>'
        if (NAMES[m % 12] in ('C', 'G', 'D', 'A') and abs(m - (pick or -9)) > 1) or m == pick: out += f'<text x="{X(m)}" y="{H-20}" font-size="11.5" fill="{"#1f3a8f" if m == pick else "#5d6270"}" text-anchor="middle" font-weight="{700 if m == pick else 500}">{nm(m)}</text>'
    return f'<svg width="{W}" height="{H}">{out}</svg>'
def svg_note_hist(m, W=300, H=120):
    a, sp = avg(m), spread(m); X = lambda c: 20 + (c + 30) * (W - 40) / 60
    pts = ' '.join(f'{X(c):.1f},{H-25-80*math.exp(-((c-a)/sp)**2/2):.1f}' for c in range(-30, 31))
    return (f'<svg width="{W}" height="{H}"><rect x="{X(-5)}" y="5" width="{X(5)-X(-5)}" height="{H-30}" fill="#e3f1e8" rx="5"/>'
            f'<polyline points="{pts}" fill="none" stroke="#d08a10" stroke-width="3"/><line x1="{X(0)}" x2="{X(0)}" y1="5" y2="{H-25}" stroke="#1f8a4c" stroke-width="1.5"/>'
            + ''.join(f'<text x="{X(c)}" y="{H-8}" font-size="11" fill="#8a8f9c" text-anchor="middle">{"+" if c > 0 else ""}{c}¢</text>' for c in (-20, 0, 20)) + '</svg>')
def iv_card(a, b, name, cents_eq):
    d = avg(b) - avg(a); w = 'wide' if d > 0 else 'narrow'
    col = '#1f8a4c' if abs(d) < 5 else '#d08a10'
    return f'<div class="tip"><span class="dot" style="background:{col}"></span><span><b>{nm(a)} → {nm(b)}</b> · {name}: <b>{abs(d):.0f}¢ {w}</b></span></div>'
F3 = 54
page1 = f"""<div class="sheet"><div class="top"><div><h1>Intonation analysis</h1><div class="sub">Cello · last 6 weeks · 4 h 20 min of held notes</div></div><div class="x">×</div></div>
<div class="kpis"><div class="kpi good"><b>{inTune*100:.0f}%</b><span>of the time within ±5¢</span></div><div class="kpi"><b>{wk[-1]:.1f}¢</b><span>typical miss this week</span></div><div class="kpi good"><b>−{wk[0]-wk[-1]:.1f}¢</b><span>better than 5 weeks ago</span></div></div>
<div class="card"><h3>Over time</h3><p>How far from the note you usually are, week by week (lower is better).</p>{svg_line([round(v,1) if v else None for v in wk])}</div>
<div class="card"><h3>Across your range</h3><p>Each dot a note: above the line sharp, below flat; the light bar how much it varies. Tap a note.</p><div class="seg"><span class="on">All</span><span>In first position</span><span>Shifts up</span></div>{svg_range(pick=F3)}</div>
<div class="card"><h3>What to practise</h3>
<div class="tip"><span class="dot" style="background:#d08a10"></span><span><b>F♯</b> is sharp on every string (+11¢): your 3rd finger in first position.</span><span class="btn">Drone on D</span></div>
<div class="tip"><span class="dot" style="background:#d08a10"></span><span><b>B♭</b> is flat (−8¢), most of all on the A string.</span><span class="btn">Scale: B♭ major</span></div>
<div class="tip"><span class="dot" style="background:#1f8a4c"></span><span><b>G, A, D</b>: very steady and in tune. Lovely.</span></div></div></div>"""
page2 = f"""<div class="sheet"><div class="top"><div><h1>F♯3</h1><div class="sub">D string, 3rd finger · 1 h 05 min held</div></div><div class="x">×</div></div>
<div class="kpis"><div class="kpi"><b style="color:#d08a10">+{avg(F3):.0f}¢</b><span>sharp on average</span></div><div class="kpi"><b>±{spread(F3):.0f}¢</b><span>how much it varies</span></div><div class="kpi good"><b>−3¢</b><span>better than a month ago</span></div></div>
<div class="row"><div class="card"><h3>Where it lands</h3><p>Every time you held it, as a curve.</p>{svg_note_hist(F3)}</div>
<div class="card"><h3>Week by week</h3><p>Average, sharp or flat.</p>{svg_line([round(v,1) if v else None for v in weekly([F3])], W=300, H=120, color='#d08a10')}</div></div>
<div class="card"><h3>Between notes</h3><p>Choose two notes: how the step between them sits.</p>
<div class="chips"><span class="chip">D3</span><span class="chip on">F♯3</span><span class="chip on">A3</span><span class="chip">B3</span><span class="chip">+ note</span></div>
{iv_card(50, 54, 'major third', 400)}{iv_card(54, 57, 'minor third', 300)}{iv_card(50, 57, 'fifth', 700)}
<div class="tip" style="background:#eef2fb"><span>Your major third D–F♯ is wide: in a D major chord the F♯ wants to be about <b>14¢ lower</b> than on a piano.</span><span class="btn">Hear it</span></div></div></div>"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 1180}, device_scale_factor=2)
        for k, body in (('1', page1), ('2', page2)):
            await pg.set_content(f'<html><head><style>{CSS}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 20')
            await pg.screenshot(path=f'/home/claude/shots/into_mock{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
