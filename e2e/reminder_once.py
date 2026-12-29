# A due meter reminder appears once: two open windows, a reopened app, then the following date. Run against Quick view.
import asyncio, json, time
from playwright.async_api import async_playwright, expect
URL="http://localhost:8081/"
INIT = """window.__notes=[]; const N = window.Notification; if (N) { const W = function(t,o){ window.__notes.push([t,o&&o.body]); return new N(t,o); }; W.requestPermission = N.requestPermission.bind(N); Object.defineProperty(W,'permission',{get(){return N.permission}}); window.Notification = W; }"""
WAKE = "document.dispatchEvent(new Event('visibilitychange'))"
TEXT = "⚡💧 N'oubliez pas de relever votre compteur !"
async def ready(page):
    await expect(page.get_by_test_id("ad-band").filter(visible=True).last).to_be_visible()
async def seed(ctx, delay):
    page = await ctx.new_page(); await page.goto(URL); await ready(page)
    st = json.loads(await page.evaluate("localStorage.getItem('mfs.state.v1')") or "{}")
    due = int(time.time()*1000) + delay
    st["reminder"] = {"on": True, "months": 2, "nextAt": due}
    await page.evaluate("s => { localStorage.setItem('mfs.state.v1', s); localStorage.removeItem('mfs.reminder.shown'); }", json.dumps(st))
    await page.close(); return due
async def nextAt(page):
    return json.loads(await page.evaluate("localStorage.getItem('mfs.state.v1')"))["reminder"]["nextAt"]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        # 1. notifications allowed, two windows open before the date
        ctx = await b.new_context(viewport={"width":390,"height":844})
        await ctx.grant_permissions(["notifications"], origin="http://localhost:8081")
        await ctx.add_init_script(INIT)
        due = await seed(ctx, 6000)
        A = await ctx.new_page(); await A.goto(URL); await ready(A)
        B = await ctx.new_page(); await B.goto(URL); await ready(B)
        assert await A.evaluate("window.__notes.length") == 0 and await B.evaluate("window.__notes.length") == 0, "shown before its date"
        await B.wait_for_function(f"Date.now() > {due}")
        await B.evaluate(WAKE); await B.wait_for_function("window.__notes.length === 1")
        print("B notes", await B.evaluate("window.__notes"))
        await A.evaluate(WAKE)
        await A.wait_for_function(f"JSON.parse(localStorage.getItem('mfs.state.v1')).reminder.nextAt > {due}")
        await B.evaluate(WAKE); await A.evaluate(WAKE)
        C = await ctx.new_page(); await C.goto(URL); await ready(C)   # app closed then reopened
        await C.evaluate(WAKE)
        counts = [await x.evaluate("window.__notes.length") for x in (A,B,C)]
        print("allowed: counts A,B,C =", counts, "moved:", await nextAt(A) > time.time()*1000)
        assert counts == [0,1,0], counts
        await ctx.close()
        # 2. notifications not allowed: the reminder shows inside the app, once
        ctx = await b.new_context(viewport={"width":390,"height":844})
        due = await seed(ctx, 6000)
        A = await ctx.new_page(); await A.goto(URL); await ready(A)
        B = await ctx.new_page(); await B.goto(URL); await ready(B)
        await B.wait_for_function(f"Date.now() > {due}")
        await B.evaluate(WAKE); await expect(B.get_by_text(TEXT)).to_be_visible()
        await A.evaluate(WAKE)
        await A.wait_for_function(f"JSON.parse(localStorage.getItem('mfs.state.v1')).reminder.nextAt > {due}")
        await expect(A.get_by_text(TEXT)).to_have_count(0)
        print("in-app: B shown once, A count", await A.get_by_text(TEXT).count())
        # 3. the following date is shown again
        st = json.loads(await A.evaluate("localStorage.getItem('mfs.state.v1')")); due2 = int(time.time()*1000) + 4000; st["reminder"]["nextAt"] = due2
        await A.evaluate("s => localStorage.setItem('mfs.state.v1', s)", json.dumps(st))
        D = await ctx.new_page(); await D.goto(URL); await ready(D); await D.wait_for_function(f"Date.now() > {due2}"); await D.evaluate(WAKE); await expect(D.get_by_text(TEXT)).to_be_visible()
        print("next date shown again: ok")
        await b.close()
asyncio.run(main())
