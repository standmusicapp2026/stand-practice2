# Intonation analysis, second round of mockups (pictures only): clean, every chart answering one
# question, from the example data (per note: held time, average cents, spread, each day's average).
import json, math, datetime, asyncio
from playwright.async_api import async_playwright
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/'
N = json.load(open(SP + 'into_example.json'))
NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
today = datetime.date.today()
FLAT, SHARP, OK, INK, MUTED, GRID = '#2a6fd6', '#d4730f', '#1f8a4c', '#1c1f26', '#6b7180', '#e4e6ec'
nm = lambda m: NAMES[m % 12] + str(m // 12 - 1)
def stats(ms):
    n = sum(N[str(m)]['n'] for m in ms); s = sum(N[str(m)]['sum'] for m in ms); sq = sum(N[str(m)]['sq'] for m in ms)
    a = s / n; return a, math.sqrt(max(0, sq / n - a * a)), n
def weekly(ms, absval=True):
    out = []
    for w in range(6):
        k = s = 0
        for m in ms:
            for d, (c, cs) in N[str(m)]['days'].items():
                dd = (today - datetime.date.fromisoformat(d)).days
                if 7 * (5 - w) <= dd < 7 * (6 - w): k += c; s += abs(cs) if absval else cs
        out.append(s / k if k else None)
    return out
def trend(ms):
    w = weekly(ms, False); a = [x for x in w[:3] if x is not None]; b = [x for x in w[3:] if x is not None]
    return (abs(sum(a) / len(a)) - abs(sum(b) / len(b))) if a and b else 0
ALL = list(range(36, 72))
tot = sum(N[str(m)]['n'] for m in ALL)
inTune = sum(N[str(m)]['n'] for m in ALL if abs(round(stats([m])[0])) < 5) / tot
wk = weekly(ALL)
col = lambda a: OK if abs(round(a)) < 5 else (SHARP if a > 0 else FLAT)
sgn = lambda a: ('+' if a >= 0.5 else '−' if a <= -0.5 else '±') + str(abs(round(a)))

# ---------- 1. the twelve notes: a diverging bar each, its usual variation, its trend ----------
def notes_chart(W=700):
    rows = []
    for pc in range(12):
        ms = [m for m in ALL if m % 12 == pc]; a, sp, n = stats(ms); rows.append((pc, a, sp, trend(ms)))
    RH, top = 30, 26; H = top + RH * 12 + 10; X0, X1 = 70, W - 120; cx = (X0 + X1) / 2; k = (X1 - X0) / 2 / 20
    X = lambda c: cx + max(-20, min(20, c)) * k
    o = f'<rect x="{X(-5)}" y="{top - 6}" width="{X(5) - X(-5)}" height="{RH * 12 + 4}" fill="#e7f3ec" rx="6"/>'
    o += f'<text x="{X(-5) + (X(5) - X(-5)) / 2}" y="{top - 10}" font-size="11.5" fill="{OK}" text-anchor="middle" font-weight="600">in tune (±5¢)</text>'
    o += f'<text x="{X0}" y="{top - 10}" font-size="11.5" fill="{FLAT}" font-weight="600">← flat</text><text x="{X1}" y="{top - 10}" font-size="11.5" fill="{SHARP}" text-anchor="end" font-weight="600">sharp →</text>'
    for c in (-20, -10, 10, 20): o += f'<line x1="{X(c)}" x2="{X(c)}" y1="{top - 4}" y2="{top + RH * 12}" stroke="{GRID}"/><text x="{X(c)}" y="{top + RH * 12 + 12}" font-size="10.5" fill="{MUTED}" text-anchor="middle">{"+" if c > 0 else "−"}{abs(c)}</text>'
    o += f'<line x1="{cx}" x2="{cx}" y1="{top - 4}" y2="{top + RH * 12}" stroke="#9fb7a8" stroke-width="1.5"/>'
    for i, (pc, a, sp, tr) in enumerate(rows):
        y = top + i * RH + RH / 2
        o += f'<text x="{X0 - 50}" y="{y + 5}" font-size="15" font-weight="700" fill="{INK}">{NAMES[pc]}</text>'
        o += f'<line x1="{X(a - sp)}" x2="{X(a + sp)}" y1="{y}" y2="{y}" stroke="{col(a)}" stroke-opacity=".28" stroke-width="10" stroke-linecap="round"/>'
        x2 = X(a); x1 = cx
        if abs(x2 - x1) > 2: o += f'<rect x="{min(x1, x2)}" y="{y - 5}" width="{abs(x2 - x1)}" height="10" rx="4" fill="{col(a)}"/>'
        o += f'<circle cx="{x2}" cy="{y}" r="5" fill="{col(a)}" stroke="#fff" stroke-width="2"/>'
        o += f'<text x="{X1 + 16}" y="{y + 5}" font-size="14" font-weight="700" fill="{INK}">{sgn(a)}¢</text>'
        t = '' if abs(tr) < 1 else (f'<tspan fill="{OK}">▼ {abs(tr):.0f}</tspan>' if tr > 0 else f'<tspan fill="{SHARP}">▲ {abs(tr):.0f}</tspan>')
        o += f'<text x="{X1 + 64}" y="{y + 5}" font-size="12.5" font-weight="600">{t}</text>'
    o += f'<text x="{X1 + 16}" y="{top - 10}" font-size="11" fill="{MUTED}">avg</text><text x="{X1 + 64}" y="{top - 10}" font-size="11" fill="{MUTED}">3 wk</text>'
    return f'<svg width="{W}" height="{H + 14}">{o}</svg>'

# ---------- 2. the fingerboard in first position: each string, each finger ----------
STR = [('A', 57), ('D', 50), ('G', 43), ('C', 36)]
FING = [(0, 'open'), (1, 'back ext.'), (2, '1st'), (3, '2nd'), (4, '3rd'), (5, '4th')]
def board(W=700, pick=None):
    cw, rh, x0, top = 92, 46, 64, 30; H = top + rh * 4 + 8
    o = ''.join(f'<text x="{x0 + i * cw + cw / 2}" y="{top - 10}" font-size="12" fill="{MUTED}" text-anchor="middle" font-weight="600">{l}</text>' for i, (_, l) in enumerate(FING))
    for r, (s, m0) in enumerate(STR):
        y = top + r * rh + rh / 2
        o += f'<line x1="{x0}" x2="{x0 + cw * 6}" y1="{y}" y2="{y}" stroke="#c9ccd6" stroke-width="{1.5 + r * 0.6}"/>'
        o += f'<text x="{x0 - 30}" y="{y + 5}" font-size="14" font-weight="700" fill="{INK}">{s}</text>'
        for i, (k, _) in enumerate(FING):
            m = m0 + k; a = stats([m])[0]; cxp = x0 + i * cw + cw / 2
            sel = m == pick
            o += f'<rect x="{cxp - 34}" y="{y - 16}" width="68" height="32" rx="16" fill="{col(a)}" fill-opacity="{0.14 if abs(round(a)) < 5 else min(0.9, 0.25 + abs(a) / 18)}" stroke="{"#1c1f26" if sel else "none"}" stroke-width="2.5"/>'
            o += f'<text x="{cxp}" y="{y + 5}" font-size="13.5" font-weight="700" text-anchor="middle" fill="{OK if abs(round(a)) < 5 else ("#fff" if abs(a) > 9 else INK)}">{sgn(a)}</text>'
            o += f'<text x="{cxp + 30}" y="{y - 18}" font-size="10" fill="{MUTED}" text-anchor="end">{nm(m)}</text>'
    return f'<svg width="{W}" height="{H}">{o}</svg>'
def finger_pattern():
    out = []
    for i, (k, l) in enumerate(FING):
        if k == 0: continue
        vals = [stats([m0 + k])[0] for _, m0 in STR]
        same = sum(1 for v in vals if v > 4) >= 3 or sum(1 for v in vals if v < -4) >= 3
        if same: out.append((l, sum(vals) / 4))
    return out

# ---------- 3. over time ----------
def over_time(vals, W=700, H=150, color=INK, absval=True, label='typical miss'):
    pts = [(i, v) for i, v in enumerate(vals) if v is not None]
    lo = 0 if absval else min(-12, min(v for _, v in pts) - 2); hi = max(10, max(v for _, v in pts) + 2)
    X = lambda i: 50 + i * (W - 90) / 5; Y = lambda v: 12 + (hi - v) / (hi - lo) * (H - 42)
    o = f'<rect x="50" y="{Y(5)}" width="{W - 90}" height="{Y(0 if absval else -5) - Y(5)}" fill="#e7f3ec" rx="5"/>'
    for v in ([0, 5, 10] if absval else [-10, 0, 10]): o += f'<text x="40" y="{Y(v) + 4}" font-size="11" fill="{MUTED}" text-anchor="end">{v}¢</text>'
    path = ' '.join(f'{"M" if j == 0 else "L"}{X(i):.1f},{Y(v):.1f}' for j, (i, v) in enumerate(pts))
    o += f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2.5" stroke-linejoin="round"/>' + ''.join(f'<circle cx="{X(i):.1f}" cy="{Y(v):.1f}" r="4.5" fill="{color}" stroke="#fff" stroke-width="2"/>' for i, v in pts)
    li, lv = pts[-1]; o += f'<text x="{X(li) - 8}" y="{Y(lv) - 10}" font-size="12.5" font-weight="700" fill="{INK}" text-anchor="end">{lv:.1f}¢ now</text>'
    o += ''.join(f'<text x="{X(i)}" y="{H - 8}" font-size="11.5" fill="{MUTED}" text-anchor="middle">{"this week" if i == 5 else str(5 - i) + " wk ago"}</text>' for i in range(6))
    return f'<svg width="{W}" height="{H}">{o}</svg>'

# ---------- 4. one note: every day it was played ----------
def days_chart(m, W=700, H=170):
    d = sorted((datetime.date.fromisoformat(k), c, cs / c) for k, (c, cs) in N[str(m)]['days'].items())
    X = lambda dd: 50 + (41 - (today - dd).days) * (W - 80) / 41; Y = lambda v: 14 + (20 - max(-20, min(20, v))) / 40 * (H - 44)
    o = f'<rect x="50" y="{Y(5)}" width="{W - 80}" height="{Y(-5) - Y(5)}" fill="#e7f3ec" rx="5"/><line x1="50" x2="{W - 30}" y1="{Y(0)}" y2="{Y(0)}" stroke="#9fb7a8" stroke-width="1.5"/>'
    for v in (-20, -10, 0, 10, 20): o += f'<text x="40" y="{Y(v) + 4}" font-size="11" fill="{MUTED}" text-anchor="end">{"+" if v > 0 else ""}{v}</text>'
    for dd, c, a in d: o += f'<circle cx="{X(dd):.1f}" cy="{Y(a):.1f}" r="{3 + min(5, c / 8):.1f}" fill="{col(a)}" fill-opacity=".85" stroke="#fff" stroke-width="1.5"/>'
    # a straight line through them (least squares, weighted by time held)
    sw = sum(c for _, c, _ in d); mx = sum(c * (41 - (today - dd).days) for dd, c, _ in d) / sw; my = sum(c * a for _, c, a in d) / sw
    b = sum(c * ((41 - (today - dd).days) - mx) * (a - my) for dd, c, a in d) / max(1e-9, sum(c * ((41 - (today - dd).days) - mx) ** 2 for dd, c, _ in d))
    xa, xb = 0, 41; ya, yb = my + b * (xa - mx), my + b * (xb - mx)
    Xd = lambda t: 50 + t * (W - 80) / 41
    o += f'<line x1="{Xd(xa)}" x2="{Xd(xb)}" y1="{Y(ya)}" y2="{Y(yb)}" stroke="{INK}" stroke-width="2" stroke-dasharray="6 5"/>'
    o += f'<text x="{Xd(xb) - 4}" y="{Y(yb) - 10}" font-size="12.5" font-weight="700" fill="{INK}" text-anchor="end">now {sgn(yb)}¢</text>'
    for wbk in range(0, 6): o += f'<text x="{Xd(41 - 7 * wbk)}" y="{H - 8}" font-size="11.5" fill="{MUTED}" text-anchor="middle">{"today" if wbk == 0 else str(wbk) + " wk ago"}</text>'
    return f'<svg width="{W}" height="{H}">{o}</svg>', yb, b

# ---------- 5. an interval: equal, pure, yours on one ruler ----------
def interval_ruler(a, b, name, et, pure, W=700):
    yours = et + stats([b])[0] - stats([a])[0]
    lo, hi = min(pure, et, yours) - 8, max(pure, et, yours) + 8; X = lambda v: 30 + (v - lo) / (hi - lo) * (W - 60)
    o = f'<line x1="30" x2="{W - 30}" y1="46" y2="46" stroke="#c9ccd6" stroke-width="2"/>'
    for v in range(int(lo) + 1, int(hi)):
        if v % 5 == 0: o += f'<line x1="{X(v)}" x2="{X(v)}" y1="41" y2="51" stroke="#c9ccd6"/>'
    for v, lab, c, up in ((pure, f'pure {pure:.0f}¢', OK, True), (et, f'piano {et}¢', MUTED, False), (yours, f'you {yours:.0f}¢', SHARP if yours > pure + 4 else FLAT if yours < pure - 4 else OK, True)):
        o += f'<circle cx="{X(v)}" cy="46" r="{8 if lab.startswith("you") else 6}" fill="{c}" stroke="#fff" stroke-width="2"/>'
        o += f'<text x="{X(v)}" y="{22 if up else 76}" font-size="12.5" font-weight="700" fill="{c if c != MUTED else INK}" text-anchor="middle">{lab}</text>'
    return f'<div class="iv"><div class="ivh"><b>{nm(a)} → {nm(b)}</b> · {name}</div><svg width="{W}" height="86">{o}</svg></div>', yours - pure

CSS = """*{box-sizing:border-box} body{margin:0;background:#e9ebf1;font-family:Inter,-apple-system,system-ui,sans-serif;color:#1c1f26}
.sheet{width:780px;margin:20px auto;background:#fff;border-radius:28px;padding:26px 28px 28px;box-shadow:0 10px 40px rgba(14,20,45,.12)}
.top{display:flex;justify-content:space-between;align-items:flex-start} h1{font-size:25px;margin:0} .sub{color:#6b7180;font-size:14.5px;margin-top:4px}
.x{width:38px;height:38px;border-radius:19px;background:#f1f2f6;display:grid;place-items:center;font-size:20px;color:#444}
.lead{font-size:17px;line-height:1.45;margin:16px 0 4px} .lead b.s{color:#b35f08} .lead b.f{color:#2a6fd6}
.kpis{display:flex;gap:10px;margin:14px 0 4px} .kpi{flex:1;background:#f4f5f8;border-radius:16px;padding:12px 15px} .kpi b{font-size:26px;display:block} .kpi span{color:#6b7180;font-size:13px}
.card{border-top:1px solid #eceef2;padding:18px 0 4px;margin-top:14px} .card h3{margin:0;font-size:17px} .card p{margin:3px 0 12px;color:#6b7180;font-size:13.5px}
.tip{display:flex;gap:12px;align-items:center;background:#f4f5f8;border-radius:14px;padding:11px 14px;margin-top:8px;font-size:14px;line-height:1.35}
.tip .btn{margin-left:auto;background:#1f3a8f;color:#fff;border-radius:11px;padding:8px 12px;font-weight:600;font-size:13px;white-space:nowrap}
.chips{display:flex;gap:8px;margin:2px 0 6px} .chip{padding:6px 12px;border-radius:15px;border:1.5px solid #d9dce4;font-weight:600;font-size:13.5px} .chip.on{border-color:#1f3a8f;color:#1f3a8f;background:#eef2fb}
.iv{background:#f8f9fb;border-radius:14px;padding:10px 12px 2px;margin-top:8px} .ivh{font-size:14px}
"""
a_all, sp_all, _ = stats(ALL)
notes12 = sorted(((pc, stats([m for m in ALL if m % 12 == pc])[0]) for pc in range(12)), key=lambda x: -abs(x[1]))
worst = [x for x in notes12 if abs(round(x[1])) >= 5][:3]
fp = finger_pattern()
tips = ''
for l, v in fp[:2]: tips += f'<div class="tip"><span>Your <b>{(l + " finger") if l != "back ext." else "back extension"}</b> is {sgn(v)}¢ {"sharp" if v > 0 else "flat"} on almost every string: the hand, not one note.</span><span class="btn">{"Scale, slow, with drone" }</span></div>'
for pc, v in worst[:2]: tips += f'<div class="tip"><span><b>{NAMES[pc]}</b> is {sgn(v)}¢ {"sharp" if v > 0 else "flat"} wherever you play it.</span><span class="btn">Drone on {NAMES[pc]}</span></div>'
lead = f'You are in tune <b>{inTune * 100:.0f}%</b> of the time, and better than 5 weeks ago. Most out: ' + ', '.join(f'<b class="{"s" if v > 0 else "f"}">{NAMES[pc]}</b> ({sgn(v)}¢)' for pc, v in worst) + ' — mostly your 3rd finger.'
page1 = f"""<div class="sheet"><div class="top"><div><h1>Your intonation</h1><div class="sub">Cello · last 6 weeks · {tot / 600:.0f} min of held notes</div></div><div class="x">×</div></div>
<p class="lead">{lead}</p>
<div class="kpis"><div class="kpi"><b style="color:#1f8a4c">{inTune * 100:.0f}%</b><span>of held notes within ±5¢</span></div><div class="kpi"><b>{wk[-1]:.1f}¢</b><span>typical miss this week</span></div><div class="kpi"><b style="color:#1f8a4c">{wk[0] - wk[-1]:.1f}¢ better</b><span>than 5 weeks ago</span></div></div>
<div class="card"><h3>Each note</h3><p>How far each note sits from true on average; the pale band how much it moves. ▼ better / ▲ worse than 3 weeks ago.</p>{notes_chart()}</div>
<div class="card"><h3>On the fingerboard · first position</h3><p>The same, string by string and finger by finger: a whole column one colour means it is the finger, not the note.</p>{board()}</div>
<div class="card"><h3>Week by week</h3><p>Your typical miss, all notes together. The green band is in tune.</p>{over_time(wk)}</div>
<div class="card"><h3>To practise</h3>{tips}</div></div>"""
F3 = 54; a3, sp3, n3 = stats([F3]); dch, head, slope = days_chart(F3); per_wk = -slope * 7; wks_left = max(0, (head - 5) / per_wk) if per_wk > 0 else 0
iv1, d1 = interval_ruler(50, 54, 'major third', 400, 386.3); iv2, d2 = interval_ruler(50, 57, 'fifth', 700, 702.0)
page2 = f"""<div class="sheet"><div class="top"><div><h1>F♯3</h1><div class="sub">D string · 3rd finger, first position · played on {len(N[str(F3)]['days'])} days</div></div><div class="x">×</div></div>
<p class="lead">On average <b class="s">{sgn(a3)}¢ sharp</b>, moving about ±{sp3:.0f}¢ — and coming down {per_wk:.1f}¢ a week: at this rate it is in tune in about {wks_left:.0f} weeks.</p>
<div class="kpis"><div class="kpi"><b style="color:#b35f08">{sgn(a3)}¢</b><span>on average</span></div><div class="kpi"><b>±{sp3:.0f}¢</b><span>how much it moves</span></div><div class="kpi"><b>{sgn(head)}¢</b><span>where it is now, by the trend</span></div></div>
<div class="card"><h3>Every day you played it</h3><p>Each dot one day (bigger: held longer). The dashed line is where it is going.</p>{dch}</div>
<div class="card"><h3>In chords and intervals</h3><p>Choose the notes it sits with. Pure is how it sounds best in a chord; piano is equal tuning.</p>
<div class="chips"><span class="chip on">D3</span><span class="chip">G3</span><span class="chip">A3</span><span class="chip">B3</span><span class="chip">+ note</span></div>{iv1}{iv2}
<div class="tip"><span>In a D major chord your F♯ is <b>{d1:.0f}¢ above pure</b>: play it lower, against a D drone, until the beats stop.</span><span class="btn">Drone on D</span></div></div></div>"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 3200}, device_scale_factor=2)
        for k, body in (('1', page1), ('2', page2)):
            await pg.set_content(f'<html><head><style>{CSS}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 20')
            await pg.screenshot(path=f'/home/claude/shots/into2_mock{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
