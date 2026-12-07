# The words of the designs chosen (PRE=ed3-, or KEYS=a,b) that have no translation yet in the template
# lists (js/lang/tpl/<lang>.json), as tpltext.js looks them up: whole texts, lines, and parts of lines
# between " · " or " / " (numbers as {0}); names stay as they are, so a few listed may need none.
import asyncio, os, json, sys
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        segs = await J("""const P = a.pre, K = a.keys ? a.keys.split(',') : null; const out = new Set();
          const PRE = /^(\\(?[a-z]\\)\\s+|\\(?[ivx]{1,4}\\)\\s+|\\d{1,2}[.)]?\\s{1,3}|[•–]\\s+)(?=\\S)/;
          for (const L of globalThis.__layouts) { if ((P && !L.k.startsWith(P)) || (K && !K.includes(L.k))) continue;
            for (const items of [L.make(), ...(L.more ? L.more() : [])]) for (const it of items) { if (it.t !== 'tb' || !it.txt) continue;
              out.add('\\u0001' + it.txt.trim());
              for (const l of it.txt.split('\\n')) { const core = l.trim(); if (!core) continue; out.add('\\u0002' + core); const m = core.match(PRE), rest = m ? core.slice(m[0].length) : core; if (/ · | \\/ /.test(rest)) for (const part of rest.split(/ · | \\/ /)) out.add(part.trim()); else out.add(rest); } }
            out.add('\\u0003' + L.label); }
          return [...out];""", {'pre': os.environ.get('PRE'), 'keys': os.environ.get('KEYS')})
        lang = os.environ.get('LANG2', 'de')
        D = json.load(open(os.environ['WWW'] + f'/js/lang/tpl/{lang}.json'))
        U = json.load(open(os.environ['WWW'] + f'/js/lang/{lang}.json'))
        import re
        whole = {s[1:] for s in segs if s.startswith('\u0001')}; lines = {s[1:] for s in segs if s.startswith('\u0002')}; labels = {s[1:] for s in segs if s.startswith('\u0003')}
        parts = {s for s in segs if s[0] not in '\u0001\u0002\u0003'}
        miss = []
        for s in sorted(parts):
            if not re.search('[A-Za-z]{2}', s): continue
            k = re.sub(r'\d+(?:[.,:]\d+)*', lambda m, c=[0]: '{%d}' % 0, s) if re.search(r'\d', s) else s
            if s in D or k in D: continue
            # (a whole text or line that has a translation as a whole is fine)
            if any(s in w and (w in D) for w in whole | lines): continue
            miss.append(s)
        out = {'tpl': miss, 'ui': sorted(l for l in labels if l not in U)}
        json.dump(out, open(os.environ.get('OUTF', '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad/missing.json'), 'w'), ensure_ascii=False, indent=0)
        print(len(miss), 'template words missing;', len(out['ui']), 'labels missing'); t.done(); await b.close()
asyncio.run(main())
