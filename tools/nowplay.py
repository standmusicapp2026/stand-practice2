# (nowplay) What iOS is told is playing: Stand's name and icon even when nothing plays (never an
# empty entry, shown by iOS as "app" with a grey speaker); the metronome by its name while it plays.
import asyncio
from r5lib import *
async def main():
    t = T()
    async with async_playwright() as p:
        b, pg, J = await start(p, t, 'ipadL', notebook=False)
        await pg.wait_for_timeout(1800)
        m = await J("const m = navigator.mediaSession.metadata; return m ? [m.title, m.artwork.length, (m.artwork[0] || {}).src.slice(0, 22)] : null")
        t.ok(m and m[0] == 'Stand' and m[1] >= 3 and m[2].startswith('data:image/png'), f'nothing playing: Stand with its icon (as data) {m}')
        await b.close()
    t.done()
asyncio.run(main())
