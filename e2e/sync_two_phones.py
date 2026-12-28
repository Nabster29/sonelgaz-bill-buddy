"""End-to-end check: bills and the profile follow a signed-in person to a second phone.

Run from the project root while Quick view (port 8081) is up, right after the Lovable CLI's
auth-session command has made a temporary test user; its session is read from
~/.cache/lovable-auth/session.json.
Two separate browser contexts stand for two phones signed in to that account; a third,
signed out, checks that a guest sends nothing. The account is deleted through the app at
the end, which must also remove its online data.
"""
import asyncio, json, os, subprocess, time
from pathlib import Path
from playwright.async_api import async_playwright, expect

APP = os.environ.get("E2E_APP", "http://localhost:8081")
SHOTS = Path(os.environ.get("E2E_SHOTS", "/tmp/browser/sync-two-phones/screenshots"))
SHOTS.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

SESSION = json.load(open(os.path.expanduser("~/.cache/lovable-auth/session.json")))
USER = SESSION["session"]["user"]["id"]
PERIOD = f"T9 {2100 + int(time.time()) % 800}"  # a label no real bill carries
NAME = "Nadia Essai"


def query(sql: str):
    out = subprocess.run(["lovable", "supabase", "query", "--json", sql], capture_output=True, text=True, check=True).stdout
    return json.loads(out)["rows"]


# The address the phone calls serves the last saved version of the backend. With E2E_BACKEND set
# (http://localhost:8080), its calls go to the local backend instead, which runs the current code.
BACKEND = os.environ.get("E2E_BACKEND", "")
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}


async def to_local_backend(route):
    request = route.request
    if request.method == "OPTIONS":
        return await route.fulfill(status=204, headers=CORS)
    path = request.url.split("/api/public/", 1)[1]
    answer = await route.fetch(url=f"{BACKEND}/api/public/{path}")
    await route.fulfill(response=answer, headers={**answer.headers, **CORS})


def row(page, label):
    """A bill's row in Historique, found by its delete button (the chart repeats the label)."""
    return page.get_by_role("button", name=f"Supprimer {label}", exact=True)


def is_sync(r):
    return "/api/public/sync" in r.url and r.request.method == "POST"


async def phone(browser, signed_in=True):
    state = {"cookies": [], "origins": [{"origin": APP, "localStorage": [
        {"name": SESSION["storage_key"], "value": json.dumps(SESSION["session"])}]}]} if signed_in else None
    context = await browser.new_context(viewport={"width": 390, "height": 844}, storage_state=state)
    if BACKEND:
        await context.route("**/api/public/**", to_local_backend)
    page = await context.new_page()
    page.on("pageerror", lambda e: print("PAGEERROR:", e))
    page.sync_calls = []
    page.on("response", lambda r: is_sync(r) and page.sync_calls.append(r.status))
    await page.goto(APP, wait_until="domcontentloaded")
    await expect(page.get_by_role("tab", name="Historique")).to_be_visible()
    return page


async def synced(page):
    """Open Profil, ask for a sync and wait until the account card says it is done."""
    if await page.get_by_test_id("account").count() == 0:
        await page.get_by_role("button", name="Profil", exact=True).last.click()  # each open tab keeps its own top bar; the last is the one in front
    card = page.get_by_test_id("sync")
    await expect(card.get_by_text("Factures et profil synchronisés")).to_be_visible()
    async with page.expect_response(is_sync) as answer:
        await card.get_by_text("Synchroniser", exact=True).click()
    assert (await answer.value).status == 200, "sync was refused"
    await expect(card.get_by_text("Factures et profil synchronisés")).to_be_visible()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        current = None
        try:
            # 1. Phone A: add a bill and type a name; both reach the account.
            a = current = await phone(browser)
            await a.get_by_label("Période", exact=True).fill(PERIOD)
            async with a.expect_response(lambda r: is_sync(r) and PERIOD in (r.request.post_data or "")) as pushed:
                await a.get_by_text("Enregistrer dans l'historique", exact=True).click()
            assert (await pushed.value).status == 200
            await a.get_by_role("button", name="Profil", exact=True).last.click()  # each open tab keeps its own top bar; the last is the one in front
            await a.get_by_label("Nom", exact=True).fill(NAME)
            await expect(a.get_by_text("Ces informations sont synchronisées avec votre compte")).to_be_visible()
            await synced(a)
            await a.screenshot(path=str(SHOTS / "1_phone_a_profile.png"))
            rows = query(f"select label, deleted from public.bills where user_id = '{USER}' and label = '{PERIOD}'")
            assert rows == [{"label": PERIOD, "deleted": False}], rows
            assert query(f"select name from public.profiles where id = '{USER}'") == [{"name": NAME}]
            print("check 1 ok: phone A's new bill and name are saved to the account")

            # 2. Phone B, signed in to the same account, shows them without typing anything.
            b = current = await phone(browser)
            await b.get_by_role("tab", name="Historique").click()
            await expect(row(b, PERIOD)).to_be_visible()
            await b.screenshot(path=str(SHOTS / "2_phone_b_history.png"))
            await b.get_by_role("button", name="Profil", exact=True).last.click()  # each open tab keeps its own top bar; the last is the one in front
            await expect(b.get_by_label("Nom", exact=True)).to_have_value(NAME)
            print("check 2 ok: phone B shows the bill and the name")

            # 3. Phone B deletes that bill and one of the starting bills; both disappear from phone A.
            await b.go_back()
            for label in (PERIOD, "T1 2024"):
                await row(b, label).click()
                await expect(row(b, label)).to_have_count(0)
            await synced(b)
            current = a
            await synced(a)
            await a.go_back()
            await a.get_by_role("tab", name="Historique").click()
            await expect(row(a, "T4 2023")).to_be_visible()
            await expect(row(a, PERIOD)).to_have_count(0)
            await expect(row(a, "T1 2024")).to_have_count(0)
            await a.screenshot(path=str(SHOTS / "3_phone_a_after_delete.png"))
            print("check 3 ok: a deletion on phone B reaches phone A")

            # 4. A reload of phone A keeps the synced state (nothing comes back).
            await a.reload(wait_until="domcontentloaded")
            await a.get_by_role("tab", name="Historique").click()
            await expect(row(a, "T4 2023")).to_be_visible()
            await expect(row(a, "T1 2024")).to_have_count(0)
            print("check 4 ok: deleted bills stay deleted after reopening")

            # 5. A guest phone sends nothing and still has its bills.
            g = current = await phone(browser, signed_in=False)
            await g.get_by_role("tab", name="Historique").click()
            await expect(row(g, "T1 2024")).to_be_visible()
            await row(g, "T1 2024").click()
            await expect(row(g, "T1 2024")).to_have_count(0)
            await g.get_by_role("button", name="Profil", exact=True).last.click()  # each open tab keeps its own top bar; the last is the one in front
            await expect(g.get_by_text("Ces informations restent sur ce téléphone")).to_be_visible()
            assert g.sync_calls == [], f"guest phone called the sync: {g.sync_calls}"
            print("check 5 ok: without an account nothing is sent")

            # 6. Deleting the account removes its online data; the phone keeps its bills.
            current = a
            await a.get_by_role("button", name="Profil", exact=True).last.click()  # each open tab keeps its own top bar; the last is the one in front
            await a.get_by_text("Supprimer mon compte", exact=True).click()
            await a.get_by_text("Confirmer la suppression", exact=True).click()
            await expect(a.get_by_test_id("account").get_by_text("Créer un compte", exact=True)).to_be_visible()
            left = query(f"select (select count(*) from public.bills where user_id = '{USER}') as bills, "
                         f"(select count(*) from public.profiles where id = '{USER}') as profiles")
            assert left == [{"bills": 0, "profiles": 0}], left
            await a.go_back()
            await a.get_by_role("tab", name="Historique").click()
            await expect(row(a, "T4 2023")).to_be_visible()
            print("check 6 ok: account deletion removed the online data, the phone kept its bills")
        except Exception:
            if current:
                print("FAILED at", current.url)
                print((await current.locator("body").aria_snapshot())[:3000])
                await current.screenshot(path=str(SHOTS / "failure.png"))
            raise
        await browser.close()

asyncio.run(main())
