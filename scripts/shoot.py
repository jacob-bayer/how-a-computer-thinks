import asyncio, sys, json
from playwright.async_api import async_playwright
TIMES = json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
W = int(sys.argv[2]) if len(sys.argv)>2 else 820
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':W,'height':1200}, device_scale_factor=1)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        await pg.goto('http://localhost:8765/test.html')
        for _ in range(30):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate('typeof window.__seek')=='function': break
        await pg.wait_for_timeout(800)
        for i,ts in TIMES.items():
            for tm in ts:
                await pg.evaluate(f'window.__seek({i},{tm})')
                await pg.wait_for_timeout(150)
                await (await pg.query_selector('#stage')).screenshot(path=f'shots/s{int(i)+1:02d}_{tm}.png')
        print('\n'.join(errs[:20]))
        await b.close()
asyncio.run(main())
