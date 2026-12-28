"""End-to-end check: create an account from Profil, confirm its email, sign in, delete it.

Run from the project root while Quick view (port 8081) is up:
    E2E_EMAIL=you@yourdomain.com python3 -u e2e/signup_confirm.py

E2E_EMAIL must be a real inbox: the backend refuses made-up domains. Each run creates
you+e2e-<time>@yourdomain.com, so it gets one confirmation email, and deletes the account
through the app at the end. The link is rebuilt from the token the backend stored for that
email, read with `lovable supabase query`, so nobody has to open the inbox.
Without E2E_EMAIL only the checks that send no email run, and the script exits with 2.
"""
import asyncio, json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright, expect

APP = os.environ.get("E2E_APP", "http://localhost:8081")
WEB = os.environ.get("E2E_WEB", "http://localhost:8080")  # the backend's web page, where email links land
SHOTS = Path(os.environ.get("E2E_SHOTS", "/tmp/browser/signup-confirm/screenshots"))
SHOTS.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20_000)

INBOX = os.environ.get("E2E_EMAIL", "")
EMAIL = INBOX.replace("@", f"+e2e-{int(time.time())}@", 1)
PASSWORD = "Facture-" + os.urandom(6).hex()


def env(name: str) -> str:
    for line in Path(".env").read_text().splitlines():
        if line.startswith(name + "="):
            return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit(f"{name} missing from .env")


def account():
    out = subprocess.run(
        ["lovable", "supabase", "query", "--json",
         "select confirmation_token, email_confirmed_at is not null as confirmed, "
         f"confirmation_sent_at is not null as sent from auth.users where email = '{EMAIL}'"],
        capture_output=True, text=True, check=True).stdout
    rows = json.loads(out)["rows"]
    return rows[0] if rows else None


async def open_email_link(context, link):
    """Follow the email link as the backend answers it, then show its landing page.

    The link confirms the address and redirects to the app's web address. Until the app is
    published that address sits behind the Lovable login, so the landing page is opened on
    the local copy with the same result in the address; a warning says when people would
    hit the login instead.
    """
    answer = await context.request.get(link, max_redirects=0)
    target = answer.headers.get("location", "")
    assert answer.status in (302, 303) and "#" in target, f"link did not redirect with a result: {answer.status}"
    origin, result = target.split("#", 1)
    public = await context.request.get(origin, max_redirects=0)
    if public.status != 200:
        print(f"WARNING: {origin} is not public yet (status {public.status}): people opening the email link "
              "see a Lovable login page until the app is published")
    landing = await context.new_page()
    await landing.goto(f"{WEB}/#{result}", wait_until="domcontentloaded")
    return landing


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 390, "height": 844})
        page = await context.new_page()
        page.on("pageerror", lambda e: print("PAGEERROR:", e))
        page.on("console", lambda m: m.type == "error" and print("CONSOLE ERROR:", m.text[:300]))
        current = page

        async def auth_errors(r):
            # Failed sign-in calls only: their bodies carry an error code, never a token.
            if "/auth/v1/" in r.url and r.status >= 400:
                print("AUTH", r.status, re.sub(r"\?.*", "", r.url).rsplit("/", 1)[-1], (await r.text())[:200])
        context.on("response", auth_errors)
        try:
            await page.goto(APP, wait_until="domcontentloaded")
            await page.get_by_role("button", name="Profil", exact=True).click()
            card = page.get_by_test_id("account")
            create = card.get_by_text("Créer un compte", exact=True)
            await expect(create).to_be_visible()

            # A. A made-up address is refused with a message about the address, not about signing in.
            await card.get_by_label("E-mail", exact=True).fill("personne@example.com")
            await card.get_by_label("Mot de passe", exact=True).fill(PASSWORD)
            await create.click()
            await expect(card.get_by_text("Cette adresse e-mail n'est pas acceptée")).to_be_visible()
            await card.screenshot(path=str(SHOTS / "A_refused.png"))
            print("check A ok: made-up address refused with its own message")

            # B. A link that expired or was already used lands on a page that says so.
            stale = await open_email_link(context, f"{env('SUPABASE_URL')}/auth/v1/verify?token=0000&type=signup")
            current = stale
            await expect(stale.get_by_text("Ce lien n'est plus valable")).to_be_visible()
            await expect(stale).not_to_have_url(re.compile("error"))
            await stale.screenshot(path=str(SHOTS / "B_stale_link.png"))
            print("check B ok: stale link explained")
            await stale.close()
            current = page

            if not INBOX:
                print("SKIPPED checks 1-5: set E2E_EMAIL to a real inbox to create and confirm an account")
                await browser.close()
                sys.exit(2)

            # 1. Create the account from Profil.
            await card.get_by_label("E-mail", exact=True).fill(EMAIL)
            await card.get_by_label("Mot de passe", exact=True).fill(PASSWORD)
            await create.click()
            await expect(page.get_by_text("Compte créé. Ouvrez le lien reçu par e-mail")).to_be_visible()
            await create.screenshot(path=str(SHOTS / "1_created.png"))
            await page.screenshot(path=str(SHOTS / "1_created_page.png"))
            row = account()
            assert row and not row["confirmed"], f"account should exist unconfirmed: {row}"
            assert row["sent"] and row["confirmation_token"], f"no confirmation email was issued: {row}"
            print("check 1 ok: account created, unconfirmed, confirmation email issued")

            # 2. Signing in before confirming is refused and says why.
            await card.get_by_label("Mot de passe", exact=True).fill(PASSWORD)
            await card.get_by_text("Se connecter", exact=True).click()
            await expect(page.get_by_text("Confirmez d'abord votre e-mail")).to_be_visible()
            await expect(page.get_by_text("Connecté :")).to_have_count(0)
            print("check 2 ok: unconfirmed sign-in refused with a clear message")

            # 3. Open the link from the email: it must land on a page that says what to do next.
            link = f"{env('SUPABASE_URL')}/auth/v1/verify?token={row['confirmation_token']}&type=signup"
            mail = await open_email_link(context, link)
            current = mail
            await expect(mail.get_by_text("E-mail confirmé")).to_be_visible()
            await mail.screenshot(path=str(SHOTS / "3_confirmed.png"))
            await expect(mail).not_to_have_url(re.compile("access_token"))
            assert account()["confirmed"], "the link did not confirm the email"
            print("check 3 ok: link confirms the email and lands on", re.sub(r"[#?].*", "", mail.url))
            await mail.close()
            current = page

            # 4. Back in the app, the same email and password now sign in.
            await card.get_by_label("Mot de passe", exact=True).fill(PASSWORD)
            await card.get_by_text("Se connecter", exact=True).click()
            await expect(page.get_by_text("Connecté :")).to_contain_text(EMAIL)
            await page.screenshot(path=str(SHOTS / "4_signed_in.png"))
            print("check 4 ok: confirmed account signs in")

            # 5. Delete the account through the app, which also cleans up.
            await page.get_by_text("Supprimer mon compte", exact=True).click()
            await page.get_by_text("Confirmer la suppression", exact=True).click()
            await expect(create).to_be_visible()
            assert account() is None, "account still exists after deletion"
            print("check 5 ok: account deleted")
        except Exception:
            print("FAILED at", re.sub(r"[#?].*", "", current.url))
            print((await current.locator("body").aria_snapshot())[:3000])
            await current.screenshot(path=str(SHOTS / "failure.png"))
            raise
        await browser.close()

asyncio.run(main())
