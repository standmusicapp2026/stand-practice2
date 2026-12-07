# Intonation analysis, sixth round (pictures only): every note in one calm grid (octaves × the 12
# notes), how it has gone week by week, and a chosen note over time; then fix-first and the scale.
import asyncio
from playwright.async_api import async_playwright
src = open('/home/claude/tools/intomock5.py').read()
src = src[:src.index('v1 = page(')]
src = src.replace("<h3>Across your range</h3><p class=\"hint\">Each octave you play, on average. Tap one to see its notes.</p>{rangechart(d)}",
                  "{OVER}<h3>Every note</h3><p class=\"hint\">Each note you held, by octave. Coloured ones are out; tap one to follow it over time.</p>{grid(d, SEL)}{NOTE}")
src = src.replace('Last 4 weeks', 'Last 8 weeks'); exec(src)
WEEKS = ['Oct 12', 'Oct 19', 'Oct 26', 'Nov 2', 'Nov 9', 'Nov 16', 'Nov 23', 'Nov 30']
def shade(v):
    a = abs(v)
    if a <= 5.5: return '#eaf4ee', OK
    if v > 0: return ('#f9e1c8' if a < 10 else '#efa765'), '#7a3d00'
    return ('#d6e4f9' if a < 10 else '#89b0ec'), '#0f3a80'
def grid(d, sel, W=696):
    ms = sorted(d); octs = sorted({m // 12 for m in ms}); cw, ch, x0 = 47, 36, 76; o = ''
    for pc in range(12): o += f'<text x="{x0 + pc * (cw + 4) + cw / 2}" y="14" font-size="12.5" font-weight="600" fill="{MUTED}" text-anchor="middle">{NAMES[pc]}</text>'
    for r, oc in enumerate(octs[::-1]):
        y = 24 + r * (ch + 5)
        o += f'<text x="0" y="{y + ch / 2 + 5}" font-size="13.5" font-weight="700" fill="{INK}">Octave {oc - 1}</text>'
        for pc in range(12):
            m = (oc) * 12 + pc; x = x0 + pc * (cw + 4)
            if m not in d: o += f'<rect x="{x + .5}" y="{y + .5}" width="{cw - 1}" height="{ch - 1}" rx="9" fill="none" stroke="#eceef3" stroke-dasharray="3 3"/>'; continue
            v = d[m]; bg, fg = shade(v)
            o += f'<rect x="{x}" y="{y}" width="{cw}" height="{ch}" rx="9" fill="{bg}"/>'
            if abs(v) > 5.5: o += f'<text x="{x + cw / 2}" y="{y + ch / 2 + 5}" font-size="13" font-weight="700" fill="{fg}" text-anchor="middle">{sgn(v)}</text>'
            if m == sel: o += f'<rect x="{x - 3}" y="{y - 3}" width="{cw + 6}" height="{ch + 6}" rx="11" fill="none" stroke="#1f3a8f" stroke-width="2.5"/>'
    H = 24 + len(octs) * (ch + 5)
    leg = f'''<div class="legend" style="margin-top:4px"><span><i style="background:#89b0ec;border-radius:3px"></i>flat</span><span><i style="background:#eaf4ee;border-radius:3px;outline:1px solid #cfe5d7"></i>in tune (±5¢)</span><span><i style="background:#efa765;border-radius:3px"></i>sharp</span><span><i style="border:1px dashed #cfd3dc;border-radius:3px;width:8px;height:8px"></i>not played yet</span></div>'''
    return f'<svg width="{W}" height="{H}">{o}</svg>' + leg
def line(vals, lo, hi, fmt, band=None, W=696, H=150, colorf=None, ticks=None):
    x0, x1, top, bot = 44, W - 58, 12, H - 30; X = lambda i: x0 + i * (x1 - x0) / (len(vals) - 1); Y = lambda v: bot - (v - lo) / (hi - lo) * (bot - top)
    o = ''
    if band: o += f'<rect x="{x0 - 6}" y="{Y(band[1])}" width="{x1 - x0 + 12}" height="{Y(band[0]) - Y(band[1])}" rx="8" fill="#eef6f1"/>'
    for t in (ticks or (lo, (lo + hi) / 2, hi)): o += f'<text x="0" y="{Y(t) + 4}" font-size="11" fill="{MUTED}">{fmt(t)}</text><line x1="{x0 - 6}" x2="{x1 + 6}" y1="{Y(t)}" y2="{Y(t)}" stroke="#f0f1f5"/>' if not band else f'<text x="0" y="{Y(t) + 4}" font-size="11" fill="{MUTED}">{fmt(t)}</text>'
    o += '<path d="' + ' '.join(('M' if i == 0 else 'L') + f'{X(i):.1f},{Y(v):.1f}' for i, v in enumerate(vals)) + f'" fill="none" stroke="{INK if not colorf else "#9aa1af"}" stroke-width="2" stroke-linejoin="round"/>'
    for i, v in enumerate(vals):
        c = colorf(v) if colorf else INK
        o += f'<circle cx="{X(i)}" cy="{Y(v)}" r="{5.5 if i == len(vals) - 1 else 3.5}" fill="{c}" stroke="#fff" stroke-width="2"/>'
        if i % 2 == 1 or i == len(vals) - 1: o += f'<text x="{X(i)}" y="{H - 8}" font-size="11.5" fill="{MUTED}" text-anchor="middle">{WEEKS[i]}</text>'
    o += f'<text x="{X(len(vals) - 1) + 12}" y="{Y(vals[-1]) + 5}" font-size="14" font-weight="700" fill="{colorf(vals[-1]) if colorf else INK}">{fmt(vals[-1])}</text>'
    return f'<svg width="{W}" height="{H}">{o}</svg>'
def make(inst, d, pct, up, trends, keys, weekly, sel, selweeks, selnote):
    global OVER, SEL, NOTE
    OVER = f'<h3>Week by week</h3><p class="hint">How many of your held notes were in tune each week.</p>' + line(weekly, 40, 70, lambda v: f'{round(v)}%')
    SEL = sel
    NOTE = f'''<div style="margin-top:22px;border:1.5px solid #e6e8ee;border-radius:20px;padding:16px 18px 6px"><div style="display:flex;align-items:baseline;gap:10px"><b style="font-size:18px">{selnote}</b><span style="color:{MUTED};font-size:14px">over 8 weeks · {sgn(selweeks[0])}¢ → {sgn(selweeks[-1])}¢, getting closer</span></div>
{line(selweeks, -10, 20, lambda v: (sgn(v) + "¢") if round(v) else "0", band=(-5, 5), H=140, colorf=col, W=652, ticks=(-10, 0, 10, 20))}</div>'''
    return page(inst, d, pct, up, trends, keys)
v1 = make('Violin', VIOLIN, 61, 7, {6: 3, 10: 2}, [7, 2, 9, 0, 5, 10, 4], [48, 51, 50, 54, 55, 58, 57, 61], 78, [15, 14, 13, 13, 11, 10, 10, 10], 'F♯5')
v2 = make('Flute', FLUTE, 64, 4, {11: 2, 6: 1}, [0, 7, 5, 2, 10, 9, 4], [55, 57, 56, 59, 60, 60, 62, 64], 95, [19, 18, 18, 16, 17, 15, 15, 15], 'B6')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 820, 'height': 3600}, device_scale_factor=2)
        for k, body in (('violin', v1), ('flute', v2)):
            await pg.set_content(f'<html><head><style>{CSS5}</style></head><body>{body}</body></html>'); await pg.wait_for_timeout(300)
            h = await pg.evaluate('document.querySelector(".sheet").getBoundingClientRect().bottom + 24')
            await pg.screenshot(path=f'/home/claude/shots/into6_{k}.png', clip={'x': 0, 'y': 0, 'width': 820, 'height': h})
        await b.close()
asyncio.run(main())
