# (studiosub) Studio with FEWER bars chosen than are played: the whole recording, only some lines of the
# page chosen — the middle of the piece (<key>m) or its first lines (<key>h). The chosen bars must be
# lined up with the part of the playing they are, the rest of the playing left outside them — not the
# chosen bars stretched over the whole recording (as before: 429 of 521 bars off on the full set).
# Also the last lines chosen (<key>e), the recording ending a few seconds after them; and the ends of
# the chosen bars on their own: the first two bars, and the end of the last bar (not drawn out over the
# music after it, nor its start pulled into the music before).
# Real recordings (MusicNet, true bar times), the lines tapped in the picker as a musician does
# (omreval/tools/realbench.py, set mntrsub, made by omreval/tools/mksub.py).
#   WWW and PORT: the app to test (served by realbench if not up). ONLY: pieces (default six).
import json, os, subprocess, sys
SP = '/tmp/claude-0/-home-claude/03421858-f41d-50dc-b20d-e2cac84f0cae/scratchpad'
D = '/home/claude/omreval/mntrsub'
if not os.path.exists(f'{D}/mntrsub.json'):
    subprocess.run([sys.executable, '/home/claude/omreval/tools/mksub.py'], check=True)
    for f in os.listdir('/home/claude/omreval/mntr'):
        if f.endswith('.pdf') and not os.path.exists(f'{D}/{f}'): os.symlink(f'/home/claude/omreval/mntr/{f}', f'{D}/{f}')
only = os.environ.get('ONLY', '2112am,2283ah,1793am,2217ae,2202ae')
outj = f'{SP}/studiosub_{os.getpid()}.json'
env = {**os.environ, 'ONLY': only, 'OUTJ': outj, 'PORT': os.environ.get('PORT', '8765'), 'FRESH': '1'}
r = subprocess.run([sys.executable, '/home/claude/omreval/tools/realbench.py', 'mntrsub'], env=env, capture_output=True, text=True, timeout=3000)
print(r.stdout[-3000:]); print(r.stderr[-1500:])
R = [x for x in json.load(open(outj)) if x.get('miss') is not None]
fails = 0
for x in R:
    ok = x['miss'] <= max(1, round(0.25 * x['bars']))
    print(('ok   ' if ok else 'FAIL ') + f"{x['key']}: {x['miss']} of {x['bars']} chosen bars off")
    fails += not ok
M = json.load(open(f'{D}/mntrsub.json'))
f2 = f2n = en = enn = 0
for x in R:
    T = M[x['key']]['T']; nb = len(T) - 1; rel = x.get('rel') or []
    if len(rel) != nb: continue
    ok = [i for i in range(nb) if rel[i] is not None]; f2 += sum(rel[i] > 0.25 for i in ok[:2]); f2n += len(ok[:2])
    if T[nb] is not None and T[nb - 1] is not None:
        off = abs(x['times'][nb] - T[nb]) / max(0.3, T[nb] - T[nb - 1]); en += off > 0.25; enn += 1
        print(f"     {x['key']}: end of the last bar off by {off:.2f} of a bar")
ok = f2 <= max(1, 0.15 * f2n); print(('ok   ' if ok else 'FAIL ') + f'first two chosen bars: {f2} of {f2n} off'); fails += not ok
ok = en <= max(1, 0.2 * enn); print(('ok   ' if ok else 'FAIL ') + f'end of the last chosen bar: {en} of {enn} off'); fails += not ok
tb = sum(x['bars'] for x in R); tm = sum(x['miss'] for x in R)
ok = len(R) == len(only.split(',')) and tm <= 0.1 * tb
print(('ok   ' if ok else 'FAIL ') + f'in all {tm} of {tb} bars off ({len(R)} recordings)')
fails += not ok
print('failed checks:', fails); sys.exit(1 if fails else 0)
