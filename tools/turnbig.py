import asyncio, os, sys, time, statistics
sys.argv=[sys.argv[0]]
src0 = 1
src = open('turnspeed.py').read().split('async def main')[0]
if os.environ.get('NOWAIT'): src = src.replace("timeout=120000)\n    await pg.wait_for_timeout(1500)", "timeout=120000)\n    await pg.wait_for_timeout(200)")
src = src.replace("set_input_files('#importInput', [fix])", "set_input_files('#importInput', fix if isinstance(fix, list) else [fix])")
src = src.replace("add_init_script('window.__noTour = true;')", "add_init_script('window.__noTour = true; window.__renderLog = []; window.__lt = [];')")
src = src.replace("        times.append(r[0])", "        times.append(r[0]); print('     turn', k, round(r[0]), r[1], 'at', round(await pg.evaluate('performance.now()')))")
src = src.replace("    await ctx.close()", "    if os.environ.get('LOG'): print('     renders', await pg.evaluate('JSON.stringify(window.__renderLog)'))\n    await ctx.close()")
exec(src)
async def main():
    async with async_playwright() as p:
        b = await getattr(p, BR).launch()
        for fix in os.environ.get('FIX','/home/claude/fixtures_big/imslp60.pdf,/home/claude/fixtures_big/scan50.pdf').split(','):
            for name, vw, vh in [x for x in [('ipad-land', 1180, 820), ('ipad-portrait', 820, 1180)] if os.environ.get('ONLYV','') in x[0]]:
                await run(b, f'{fix.split("/")[-1]} {name}', vw, vh, (sorted(__import__('glob').glob(fix + '/*.jpg')) if os.path.isdir(fix) else fix), int(os.environ.get('TURNS','12')))
        await b.close()
asyncio.run(main())
