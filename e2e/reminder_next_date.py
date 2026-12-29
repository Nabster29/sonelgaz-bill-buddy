# « Prochain rappel » moves to the following date while the app stays open, and the stored date stays put. Run against Quick view.
import asyncio, json, time, datetime
from playwright.async_api import async_playwright, expect
URL="http://localhost:8081/"
MONTHS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"]
def fr(d): return f"{d.day} {MONTHS[d.month-1]} {d.year}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width":390,"height":844}, locale="fr-FR")
        page = await ctx.new_page(); await page.goto(URL)
        await expect(page.get_by_test_id("ad-band").filter(visible=True).last).to_be_visible()
        st = json.loads(await page.evaluate("localStorage.getItem('mfs.state.v1')") or "{}")
        due = int(time.time()*1000) + 12000
        st["reminder"] = {"on": True, "months": 2, "nextAt": due}
        await page.evaluate("s => localStorage.setItem('mfs.state.v1', s)", json.dumps(st))
        await page.goto(URL + "profil")
        today = datetime.date.today()
        m = today.month + 2; y = today.year + (m-1)//12; m = (m-1)%12 + 1
        import calendar
        later = datetime.date(y, m, min(today.day, calendar.monthrange(y, m)[1]))
        await expect(page.get_by_text(fr(today)).filter(visible=True)).to_be_visible()
        print("before:", fr(today))
        await expect(page.get_by_text(fr(later)).filter(visible=True)).to_be_visible(timeout=20000)
        stored = json.loads(await page.evaluate("localStorage.getItem('mfs.state.v1')"))["reminder"]["nextAt"]
        print("after:", fr(later), "| stored date untouched:", stored == due)
        assert stored == due
        await b.close()
asyncio.run(main())
