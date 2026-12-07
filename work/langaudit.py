# Text cut off on the home screen, in every language and size: python3 langaudit.py
import asyncio, os, json
from playwright.async_api import async_playwright
SIZES = {'ipadP': (820, 1180), 'iphone': (390, 844)}
LANGS = ['en', 'pt-PT', 'pt-BR', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'ru', 'ja', 'zh-Hans', 'ko']
JS = """() => { const out = []; for (const e of document.querySelectorAll('button, .tile, .tile *, a, .btn, .btn *, h1, h2, h3, label, .chip')) {
  const r = e.getBoundingClientRect(); if (!r.width || !e.offsetParent) continue; const cs = getComputedStyle(e);
  if (e.scrollWidth > e.clientWidth + 1 && (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap')) out.push((e.textContent || '').trim().slice(0, 40)); }
  return [...new Set(out)]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for size, (w, h) in SIZES.items():
            for lang in LANGS:
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=True, is_mobile=size == 'iphone')
                pg = await ctx.new_page(); await pg.add_init_script(f"window.__noTour = true; window.__lang = '{lang}';")
                await pg.goto('http://localhost:8836/index.html'); await pg.wait_for_timeout(1500)
                await pg.evaluate("() => { document.querySelector('#welGo')?.click(); document.querySelector('.tour-skip')?.click(); }"); await pg.wait_for_timeout(700)
                r = await pg.evaluate(JS)
                if r: print(size, lang, r)
                if lang in ('en', 'pt-PT', 'de'): await pg.screenshot(path=f'/home/claude/work/la_{size}_{lang}.png')
                await ctx.close()
        await b.close()
asyncio.run(main())
