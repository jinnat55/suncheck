import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1.5)
        await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path="docs/gallery_1_hero.png")
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_selector("#workspace:not([hidden])", timeout=120000); await pg.wait_for_timeout(1200)
        await pg.click(".cam[data-i='0']"); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('#workspace').scrollIntoView()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path="docs/gallery_2_cam7.png")
        await pg.click(".cam[data-i='2']"); await pg.wait_for_timeout(500)
        await pg.evaluate("window.scrollTo(0, document.querySelector('#workspace').offsetTop - 70)"); await pg.wait_for_timeout(300)
        btn = pg.get_by_text("Break the clock"); await btn.click(); await pg.wait_for_timeout(900)
        await pg.screenshot(path="docs/gallery_3_break.png")
        await pg.click(".cam[data-i='0']"); await pg.wait_for_timeout(500)
        await pg.evaluate("window.scrollTo(0, document.querySelector('#by-month').getBoundingClientRect().top + scrollY - 260)"); await pg.wait_for_timeout(400)
        await pg.screenshot(path="docs/gallery_4_months.png")
        await pg.evaluate("document.querySelector('#finding, [id*=finding]').scrollIntoView()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path="docs/gallery_5_finding.png")
        await b.close()
asyncio.run(main())
