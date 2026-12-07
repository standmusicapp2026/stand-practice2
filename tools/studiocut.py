# (studiocut) Studio following a recording that stops while the music goes on: the score chosen has
# more bars than were played (a take of the first half of a piece, the whole page chosen). The bars
# played must be lined up with the playing — not the whole page squeezed into the recording.
# Real recordings (MusicNet, violin and cello parts with their true bar times), cut at 55% of the music;
# run through Studio as a musician uses it (omreval/tools/realbench.py, set mntrcut).
#   WWW and PORT: the app to test (served by realbench if not up). ONLY: pieces (default three).
import json, os, subprocess, sys
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad'
D = '/home/claude/omreval/mntrcut'
if not os.path.exists(f'{D}/mntrcut.json'):
    # (made once from the mntr set: each recording cut at 55% of its music, the bars after it not scored)
    S = '/home/claude/omreval/mntr'; m = json.load(open(f'{S}/mntr.json')); out = {}; os.makedirs(D, exist_ok=True)
    for k, v in m.items():
        if v.get('bad') or not k.endswith('a'): continue
        T = v['T']; tt = [t for t in T if t is not None]; cut = tt[0] + 0.55 * (tt[-1] - tt[0])
        wav = v['wav'] if v['wav'].startswith('/') else f"{S}/{v['wav']}"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-t', f'{cut:.2f}', f'{D}/{k}.wav'], check=True)
        if not os.path.exists(f"{D}/{v['page']}"): os.symlink(f"{S}/{v['page']}", f"{D}/{v['page']}")
        nv = dict(v); nv['wav'] = f'{D}/{k}.wav'; nv['T'] = [t if (t is not None and t < cut - 0.3) else None for t in T]; out[k] = nv
    json.dump(out, open(f'{D}/mntrcut.json', 'w'))
only = os.environ.get('ONLY', '1788a,1807a,1918a,2112a')
outj = f'{SP}/studiocut_{os.getpid()}.json'
env = {**os.environ, 'ONLY': only, 'OUTJ': outj, 'PORT': os.environ.get('PORT', '8765')}
r = subprocess.run([sys.executable, '/home/claude/omreval/tools/realbench.py', 'mntrcut'], env=env, capture_output=True, text=True, timeout=3000)
print(r.stdout[-3000:]); print(r.stderr[-1500:])
R = [x for x in json.load(open(outj)) if x.get('miss') is not None]
fails = 0
for x in R:
    ok = x['miss'] <= max(1, round(0.25 * x['bars']))
    print(('ok   ' if ok else 'FAIL ') + f"{x['key']}: {x['miss']} of {x['bars']} bars played off")
    fails += not ok
tb = sum(x['bars'] for x in R); tm = sum(x['miss'] for x in R)
ok = len(R) == len(only.split(',')) and tm <= 0.2 * tb
print(('ok   ' if ok else 'FAIL ') + f'in all {tm} of {tb} bars off ({len(R)} recordings)')
fails += not ok
print('failed checks:', fails); sys.exit(1 if fails else 0)
