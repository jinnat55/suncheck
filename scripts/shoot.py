import sys, asyncio, json
from playwright.async_api import async_playwright
async def main(w=1440, h=900, out="docs/shot", pick=None):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": w, "height": h})
        errs = []; pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_selector("#workspace:not([hidden])", timeout=120000); await pg.wait_for_timeout(1500)
        for i in ([pick] if pick is not None else [0, 1, 2]):
            await pg.click(f".cam[data-i='{i}']"); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f"{out}_cam{i}.png", full_page=False)
        await pg.screenshot(path=f"{out}_full.png", full_page=True)
        print("console:", errs[:8])
        await b.close()
asyncio.run(main(*([int(sys.argv[1]), int(sys.argv[2])] if len(sys.argv) > 2 else [])))
