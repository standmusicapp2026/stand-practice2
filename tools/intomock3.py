# Intonation analysis, third round (pictures only): calm, one big number, one main chart, a view that
# fits the instrument (strings drawn as strings; winds and voice by register), and notes together.
import math, random, asyncio
from playwright.async_api import async_playwright
NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']
FLAT, SHARP, OK, INK, MUTED, LINE = '#2a6fd6', '#d4730f', '#1f8a4c', '#1c1f26', '#7a8090', '#e6e8ee'
nm = lambda m: NAMES[m % 12] + str(m // 12 - 1)
sgn = lambda a: ('+' if round(a) > 0 else '−' if round(a) < 0 else '') + str(abs(round(a)))
col = lambda a: OK if abs(a) <= 5.5 else (SHARP if a > 0 else FLAT)
def example(lo, hi, seed, bias):
    R = random.Random(seed); return {m: bias.get(m % 12, 0) + R.gauss(0, 1.5) + (m - lo) * 0.05 for m in range(lo, hi + 1)}
VIOLIN = example(55, 88, 3, {6: 9, 1: 7, 11: 6, 10: -7, 3: -5, 4: 4})
FLUTE = {m: v + (6 if m >= 84 else 0) for m, v in example(60, 96, 5, {0: -3, 7: 4, 11: 8, 6: 3, 3: -6}).items()}
def pc_avg(d): return {pc: sum(v for m, v in d.items() if m % 12 == pc) / max(1, sum(1 for m in d if m % 12 == pc)) for pc in range(12)}

CSS = """*{box-sizing:border-box} body{margin:0;background:#eceef3;font-family:Inter,-apple-system,system-ui,sans-serif;color:#1c1f26}
.sheet{width:760px;margin:24px auto;background:#fff;border-radius:28px;padding:28px 32px 30px;box-shadow:0 10px 40px rgba(14,20,45,.10)}
.top{display:flex;align-items:center;gap:10px} h1{font-size:22px;margin:0;flex:1} .pill{font-size:13.5px;padding:6px 12px;border-radius:14px;background:#f2f3f7;color:#444a57;font-weight:600}
.x{width:34px;height:34px;border-radius:17px;background:#f2f3f7;display:grid;place-items:center;font-size:18px;color:#444}
.hero{display:flex;align-items:baseline;gap:14px;margin:26px 0 4px} .hero b{font-size:56px;letter-spacing:-1px;color:#1f8a4c;line-height:1} .hero span{font-size:17px;color:#444a57}
.chg{display:inline-block;margin-top:8px;font-size:14px;font-weight:600;color:#1f8a4c;background:#eaf5ee;border-radius:10px;padding:4px 10px}
h3{font-size:16px;margin:34px 0 2px} .hint{color:#7a8090;font-size:13.5px;margin:0 0 14px}
.one{display:flex;align-items:center;gap:14px;margin-top:30px;padding:14px 16px;border-radius:16px;background:#f6f7fa;font-size:15px;line-height:1.4}
.one .btn{margin-left:auto;background:#1f3a8f;color:#fff;border-radius:12px;padding:9px 14px;font-weight:600;font-size:14px;white-space:nowrap}
.chips{display:flex;gap:8px;margin:14px 0 4px} .chip{padding:7px 14px;border-radius:16px;border:1.5px solid #dcdfe6;font-weight:600;font-size:14.5px} .chip.on{border-color:#1f3a8f;color:#1f3a8f;background:#eef2fb}
.legend{display:flex;gap:18px;font-size:12.5px;color:#7a8090;margin-top:6px} .legend i{display:inline-block;width:9px;height:9px;border-radius:5px;margin-right:6px;vertical-align:0}
"""
LEG = f'<div class="legend"><span><i style="background:{FLAT}"></i>flat</span><span><i style="background:{OK}"></i>in tune (±5¢)</span><span><i style="background:{SHARP}"></i>sharp</span></div>'

# the twelve notes: a calm strip, one dot each, numbers only where it matters
def strip(d, W=696, H=170):
    a = pc_avg(d); cw = W / 12; mid = 72; k = 3.2
    o = f'<rect x="0" y="{mid - 5 * k}" width="{W}" height="{10 * k}" rx="{5 * k}" fill="#eef6f1"/>'
    for pc in range(12):
        x = cw * pc + cw / 2; v = max(-18, min(18, a[pc])); y = mid - v * k; c = col(v)
        out = abs(v) > 5.5
        if out: o += f'<line x1="{x}" x2="{x}" y1="{mid}" y2="{y}" stroke="{c}" stroke-width="3" stroke-linecap="round"/>'
        o += f'<circle cx="{x}" cy="{y}" r="{8 if out else 6}" fill="{c}" stroke="#fff" stroke-width="2.5"/>'
        if out: o += f'<text x="{x}" y="{y - 14 if v > 0 else y + 24}" font-size="13" font-weight="700" fill="{INK}" text-anchor="middle">{sgn(v)}</text>'
        o += f'<text x="{x}" y="{H - 14}" font-size="15" font-weight="{700 if out else 500}" fill="{INK if out else MUTED}" text-anchor="middle">{NAMES[pc]}</text>'
    return f'<svg width="{W}" height="{H}">{o}</svg>'

# strings drawn as strings: each note where it is played (first position: the first 7 half-steps)
def strings(d, opens, names, W=696):
    rows = list(zip(names, opens))[::-1]; rh = 44; top = 30; H = top + rh * len(rows) + 30; x0, x1 = 84, W - 20; seg = (x1 - x0) / 6.6
    o = f'<rect x="{x0 - 10}" y="{top - 14}" width="8" height="{rh * len(rows) + 4}" rx="3" fill="#cfd3dc"/>'   # (the nut)
    o += f'<text x="{x0 - 6}" y="{top - 22}" font-size="11.5" fill="{MUTED}" text-anchor="middle">open</text><text x="{x1}" y="{top - 22}" font-size="11.5" fill="{MUTED}" text-anchor="end">higher on the string →</text>'
    for r, (s, m0) in enumerate(rows):
        y = top + r * rh + rh / 2 - 8
        o += f'<line x1="{x0 - 4}" x2="{x1}" y1="{y}" y2="{y}" stroke="#c4c8d2" stroke-width="{1.2 + (len(rows) - r) * 0.5}"/>'
        o += f'<text x="{x0 - 34}" y="{y + 5}" font-size="14" font-weight="700" fill="{INK}" text-anchor="end">{s}</text>'
        for k in range(7):
            m = m0 + k; v = d.get(m)
            if v is None: continue
            x = x0 - 6 + k * seg
            out = abs(v) > 5.5
            o += f'<circle cx="{x}" cy="{y}" r="{11 if out else 5}" fill="{col(v) if out else "#cfe5d7"}" stroke="#fff" stroke-width="2"/>'
            if out: o += f'<text x="{x}" y="{y + 4.5}" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">{sgn(v)}</text><text x="{x}" y="{y + 26}" font-size="11" fill="{MUTED}" text-anchor="middle">{nm(m)}</text>'
    return f'<svg width="{W}" height="{H}">{o}</svg>'

# winds and voice: low, middle, high
def registers(d, W=696):
    ms = sorted(d); n = len(ms); parts = [('Low', ms[:n // 3]), ('Middle', ms[n // 3:2 * n // 3]), ('High', ms[2 * n // 3:])]
    o = ''; cw = W / 3
    for i, (lab, part) in enumerate(parts):
        a = sum(d[m] for m in part) / len(part); x = i * cw; c = col(a)
        worst = sorted(part, key=lambda m: -abs(d[m]))[:2]
        o += f'<rect x="{x + 6}" y="0" width="{cw - 12}" height="128" rx="18" fill="{"#eef6f1" if c == OK else ("#fdf1e5" if c == SHARP else "#eaf1fc")}"/>'
        o += f'<text x="{x + 24}" y="30" font-size="13.5" fill="{MUTED}" font-weight="600">{lab} · {nm(part[0])}–{nm(part[-1])}</text>'
        o += f'<text x="{x + 24}" y="72" font-size="34" font-weight="700" fill="{c}">{sgn(a)}¢</text>'
        o += f'<text x="{x + 24}" y="104" font-size="13" fill="{INK}">most out: {", ".join(nm(m) + " " + sgn(d[m]) for m in worst)}</text>'
    return f'<svg width="{W}" height="132">{o}</svg>'

def overview(inst, d, view, tip, btn, pct, up):
    return f"""<div class="sheet"><div class="top"><h1>Intonation</h1><span class="pill">{inst}</span><span class="pill">Last 4 weeks</span><div class="x">×</div></div>
<div class="hero"><b>{pct}%</b><span>of your held notes are in tune</span></div><span class="chg">▲ {up}% since the 4 weeks before</span>
<h3>Note by note</h3><p class="hint">Above the band sharp, below flat. Tap a note to see it over time.</p>{strip(d)}{LEG}
{view}
<div class="one"><span>{tip}</span><span class="btn">{btn}</span></div></div>"""
v1 = overview('Violin', VIOLIN, '<h3>On your strings</h3><p class="hint">First position: each note on the string where you play it. Small dots are in tune.</p>' + strings(VIOLIN, [55, 62, 69, 76], ['G', 'D', 'A', 'E']),
              'Your <b>F♯</b> is sharp on the D and E strings (+9¢): the 2nd finger is reaching too high.', 'Practise with drone', 61, 7)
v2 = overview('Flute', FLUTE, '<h3>Across your range</h3><p class="hint">Low, middle and high notes on average.</p>' + registers(FLUTE),
              'Your <b>high notes</b> run sharp, most of all B6 and F♯6: relax the air and keep the jaw low there.', 'Practise with drone', 64, 4)

# notes together: choose a chord or any notes; each against where it sounds pure
def together(W=696):
    rows = [('A4', 'root', 0.0, 0.4), ('C♯5', 'major 3rd', -13.7, -1.5), ('E5', 'fifth', 2.0, 1.2)]
    o = ''; x0, x1 = 120, W - 30; X = lambda c: x0 + (c + 20) / 40 * (x1 - x0); rh = 74
    o += f'<line x1="{X(0)}" x2="{X(0)}" y1="6" y2="{rh * 3 + 4}" stroke="{LINE}" stroke-width="1.5"/><text x="{X(0)}" y="{rh * 3 + 22}" font-size="11.5" fill="{MUTED}" text-anchor="middle">piano</text>'
    for c in (-20, -10, 10, 20): o += f'<text x="{X(c)}" y="{rh * 3 + 22}" font-size="11.5" fill="{MUTED}" text-anchor="middle">{"+" if c > 0 else "−"}{abs(c)}¢</text>'
    for i, (n, role, pure, you) in enumerate(rows):
        y = i * rh + 36; off = you - pure; c = OK if abs(off) < 5 else (SHARP if off > 0 else FLAT)
        o += f'<text x="0" y="{y - 4}" font-size="17" font-weight="700" fill="{INK}">{n}</text><text x="0" y="{y + 15}" font-size="12.5" fill="{MUTED}">{role}</text>'
        o += f'<line x1="{x0}" x2="{x1}" y1="{y}" y2="{y}" stroke="{LINE}" stroke-width="2"/>'
        o += f'<rect x="{X(pure - 5)}" y="{y - 13}" width="{X(pure + 5) - X(pure - 5)}" height="26" rx="13" fill="#eef6f1"/>'
        o += f'<line x1="{X(pure)}" x2="{X(pure)}" y1="{y - 13}" y2="{y + 13}" stroke="{OK}" stroke-width="2"/>'
        if abs(off) >= 2: o += f'<line x1="{X(pure)}" x2="{X(you)}" y1="{y}" y2="{y}" stroke="{c}" stroke-width="3"/>'
        o += f'<circle cx="{X(you)}" cy="{y}" r="9" fill="{c}" stroke="#fff" stroke-width="2.5"/>'
        o += f'<text x="{X(you)}" y="{y - 18}" font-size="12.5" font-weight="700" fill="{INK}" text-anchor="middle">{("in tune" if abs(off) < 5 else sgn(off) + "¢ " + ("too high" if off > 0 else "too low"))}</text>'
    return f'<svg width="{W}" height="{rh * 3 + 30}">{o}</svg>'
v3 = f"""<div class="sheet"><div class="top"><h1>Notes together</h1><span class="pill">Violin</span><div class="x">×</div></div>
<p class="hint" style="margin-top:14px;font-size:14.5px">Choose a chord, or any notes you play together. Each note is shown against where it sounds pure in that chord (the green line).</p>
<div class="chips"><span class="chip on">A major</span><span class="chip">D major</span><span class="chip">E minor</span><span class="chip">Any notes…</span></div>
<h3 style="margin-top:22px">A major chord</h3><p class="hint">Root, third and fifth, from what you played.</p>{together()}
<div class="one"><span>Your <b>C♯</b> is played at piano pitch: in an A major chord it sounds pure <b>about 12¢ lower</b>. Play it against the A drone until the beats stop.</span><span class="btn">A drone</span></div></div>"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 3000}, device_scale_factor=2)
        for k, body in (('violin', v1), ('flute', v2), ('together', v3)):
            await pg.set_content(f'<html><head><style>{CSS}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 24')
            await pg.screenshot(path=f'/home/claude/shots/into3_{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
