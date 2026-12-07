# Every button checked: in each screen (home, a score open, Compose, a notebook) every visible button,
# switch and slider is pressed once, from a fresh state each time, and what it did is noted: something
# changed on the screen (a panel, a toggle, a toast, a page turned), an error, or nothing at all.
# Buttons that do nothing or throw are listed. SIZE=ipadP|ipadL|iphone|iphoneL  BR=chromium|webkit
import asyncio, os, json, sys
from playwright.async_api import async_playwright
exec(open('/home/claude/tools/r5lib.py').read())
SIZE = os.environ.get('SIZE', 'ipadP'); STATES = os.environ.get('STATES', 'home,score,compose,notebook').split(',')
OUT = os.environ.get('OUT', f'/home/claude/work/btn_{SIZE}.json')
SKIP = r"delete|remove|clear|erase|reset|start over|sign|share|export|send|backup|back up|feedback|report|discard|restore|bring back|choose file|from files|import|scan|camera|record|film|print"
ENTER = {
  'home': "",
  'score': "const m = await import('/js/db.js'); const s = (await m.db.all('scores'))[0]; document.querySelector(`[data-id=\"${s.id}\"]`)?.click(); await sleep(1500); if (document.querySelector('#score').hidden) { document.querySelector('.card')?.click(); await sleep(1500); }",
  'compose': "document.querySelector('[data-tile=compose]')?.click(); await sleep(1800);",
  'notebook': "document.querySelector('#newNotebookBtn').click(); await sleep(1200); document.querySelector('#nbCreate')?.click(); await sleep(2000);",
}
# (each tool's panel, opened from inside a score: the controls inside it)
for _pn in ['settings', 'tuner', 'metronome', 'scales', 'reps', 'pomodoro', 'listen', 'study', 'passages', 'takes', 'goal', 'backup', 'app', 'record']:
    ENTER['panel:' + _pn] = ENTER['score'] + f" if (window.openPanel) openPanel('{_pn}'); else {{ const b = document.querySelector('[data-panel=\"{_pn}\"]'); b && b.click(); }} await sleep(1200);"

LIST = r"""(skip) => {
  const re = new RegExp(skip, 'i');
  const vis = (el) => { if (!el || el.disabled) return false; const r = el.getBoundingClientRect(); if (r.width < 6 || r.height < 6 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || +cs.opacity < 0.05) return false;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)); const top = document.elementFromPoint(x, y); return !!top && (top === el || el.contains(top) || top.contains(el)); };
  const panel = document.querySelector('.panel:not([hidden])');
  const all = [...(panel || document).querySelectorAll('button, [role=button], input[type=checkbox], select, .card')].filter(vis);
  return all.map((b, i) => { b.dataset.audit = String(i); const label = ((b.id ? '#' + b.id + ' ' : '') + (b.getAttribute('aria-label') || b.textContent || b.title || b.tagName)).replace(/\s+/g, ' ').trim().slice(0, 60);
    return { i, label, skip: re.test(label) }; });
}"""
PRESS = r"""async (i) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const b = document.querySelector(`[data-audit="${i}"]`); if (!b) return { gone: true };
  let n = 0; const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.target === b && m.attributeName === 'data-audit') continue; n++; } });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  const scroll = [...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0).length;
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  // a real tap where it shows (pointer events, then the click), as a finger does
  const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, x)), Math.min(innerHeight - 1, Math.max(0, y))) || b;
  for (const type of ['pointerdown', 'pointerup']) t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y }));
  if (b.tagName === 'SELECT') { if (b.options.length > 1) { b.selectedIndex = (b.selectedIndex + 1) % b.options.length; b.dispatchEvent(new Event('change', { bubbles: true })); } }
  else b.click();
  await sleep(700); mo.disconnect();
  const scroll2 = [...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0).length;
  return { n: n + Math.abs(scroll2 - scroll) };
}"""
async def main():
    res = {}
    async with async_playwright() as p:
        t = T(); b, pg, J = await start(p, t, SIZE, notebook=False)
        ctx = pg.context
        await pg.set_input_files('#importInput', ['/home/claude/fixtures/vector8.pdf', '/home/claude/fixtures/scan10.pdf']); await pg.wait_for_timeout(7000)
        for st in STATES:
            await pg.reload(); await pg.wait_for_timeout(1800); await J(ENTER[st])
            items = await pg.evaluate(LIST, SKIP)
            res[st] = []
            print(f'== {st}: {len(items)} controls', flush=True)
            for it in items:
                if it['skip']: res[st].append({**it, 'did': 'skipped'}); continue
                errs = len(t.errs)
                try: await pg.reload(); await pg.wait_for_timeout(1500); await J(ENTER[st])
                except Exception:
                    # (a control that reloads the app itself — the language — leaves the page gone: a new one)
                    pg = await ctx.new_page(); await pg.add_init_script('window.__noTour = true;'); pg.on('pageerror', lambda e: t.errs.append(str(e)[:300]))
                    await pg.goto('http://localhost:' + PORT + '/index.html'); await pg.wait_for_timeout(2500)
                    J = lambda js, a=None, pg=pg: pg.evaluate("async (a) => { const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); " + js + " }", a)
                    await J(ENTER[st])
                again = await pg.evaluate(LIST, SKIP)
                same = [a for a in again if a['label'] == it['label']]
                if not same: res[st].append({**it, 'did': 'not found again'}); continue
                try: r = await asyncio.wait_for(pg.evaluate(PRESS, same[0]['i']), 8)
                except Exception as e: r = {'n': 1} if 'navigation' in str(e) else {'err': str(e)[:120]}
                did = 'error: ' + t.errs[-1][:160] if len(t.errs) > errs else ('timeout/err ' + r['err'] if 'err' in r else ('NOTHING' if r.get('n', 0) == 0 else 'ok'))
                res[st].append({**it, 'did': did})
                if did != 'ok': print(f"  {did:10s} {it['label']}", flush=True)
        await b.close()
    json.dump(res, open(OUT, 'w'), indent=1)
    for st, rr in res.items():
        print(st, {k: sum(1 for x in rr if (x['did'] if not x['did'].startswith('error') else 'error') == k) for k in ('ok', 'NOTHING', 'error', 'skipped', 'not found again')})
asyncio.run(main())
