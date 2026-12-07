# The metronome counts in the score's own time signature: each page's lines read for their time
# (engraved and scanned pages from the corpus, against the true time); unknown is allowed, wrong is not.
import asyncio, os, json, random
from playwright.async_api import async_playwright
C='/home/claude/corpus/'
random.seed(4)
def pick(prefix, n, sub):
    ds=sorted(d for d in os.listdir(C+sub) if d.startswith(prefix) and '_cue' not in d and os.path.exists(C+sub+'/'+d+'/part.pdf') and os.path.exists(C+sub+'/'+d+'/truth.json'))
    return random.sample(ds, min(n, len(ds)))
JOBS=[('parts',d) for d in pick('', 14, 'parts')]+[('real',d) for d in pick('real', 10, 'real')]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={'width':1180,'height':820})).new_page()
        await pg.add_init_script('window.__noTour = true; window.__noTempo = true;')
        await pg.goto('http://localhost:'+os.environ.get('PORT','8765')+'/index.html'); await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { const w=document.querySelector('#welcome'); if (w && !w.hidden) document.querySelector('#welGo')?.click(); setTimeout(()=>{ document.querySelector('.tour-skip')?.click(); }, 300); }"); await pg.wait_for_timeout(700)
        right=wrong=unknown=0
        for sub,d in JOBS:
            truth=json.load(open(C+sub+'/'+d+'/truth.json'))
            tt=None
            def find(o):
                nonlocal tt
                if tt: return
                if isinstance(o,dict):
                    if 'time' in o and isinstance(o['time'],list) and len(o['time'])==2: tt=f"{o['time'][0]}/{o['time'][1]}"; return
                    for v in o.values(): find(v)
                elif isinstance(o,list):
                    for v in o: find(v)
            find(truth)
            n0=await pg.evaluate("document.querySelectorAll('#grid .card:not(.folder)').length")
            await pg.set_input_files('#importInput',[C+sub+'/'+d+'/part.pdf'])
            await pg.wait_for_function(f"document.querySelectorAll('#grid .card:not(.folder)').length > {n0}", timeout=60000); await pg.wait_for_timeout(800)
            await pg.evaluate("[...document.querySelectorAll('#grid .card:not(.folder)')].sort((a,b)=>0)[0].click()"); await pg.wait_for_timeout(1500)
            got=await pg.evaluate("async()=>{ const sc=await import('/js/db.js'); return await window.__tempo.timeAt(0, 0.02); }")
            await pg.evaluate("document.querySelector('#backBtn').click()"); await pg.wait_for_timeout(600)
            if got is None: unknown+=1; r='unknown'
            elif tt and got==tt: right+=1; r='right'
            elif tt is None: r='no truth'
            else: wrong+=1; r='WRONG'
            print(f'{r:8} {sub:5} {d[:58]:58} truth={tt} got={got}')
        print(f'right {right}  unknown {unknown}  wrong {wrong}')
        print('FAIL too many wrong' if wrong > max(1, (right+wrong+unknown)//10) else 'ok   wrong at most one in ten')
        await b.close()
asyncio.run(main())
