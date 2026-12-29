<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The product is the phone app in `expo/`; the web app at the root only serves as its backend. Why: the owner asked for an iPhone and Android app.
- The root web app also serves the phone app's browser version at `/` and at each screen address, installable from the browser through `public/manifest.webmanifest`. The only service worker is `public/reminder-sw.js`, which shows the meter reminder notification and must never get a fetch handler or a cache. It is a committed copy (`public/_expo`, `src/phone-web/`) answered by `src/lib/phone-web.server.ts`: after every change under `expo/`, run `bun run phone:web` from the root and commit the result. Why: the owner wants the published address to open the app itself, and the publish build cannot build the phone app.
- Bills, profile, language and PIN live on the phone (`expo/lib/app/store.ts`, `pin.ts`) and the app works without an account; when signed in, bills (with deletion traces) and profile are merged with the account through the single `syncData` operation (`expo/lib/app/sync.ts`, pure merge rules in `sync-merge.ts` with tests), newest change winning per item. Language, PIN, the light/dark choice and the meter reminder never leave the phone. Why: the owner wants a guest-usable app whose data follows a signed-in person to other phones.
- All tariff maths lives in `expo/lib/app/billing.ts`, with no React Native imports, covered by `billing.test.ts` (`bun test lib/app` from `expo/`). Why: the figures are fixed by the owner and must stay testable.
- The Conseils tab's analysis lives in `expo/lib/app/insights.ts`, pure and covered by `insights.test.ts`: it reads only the saved bills and prices with `billing.ts`, never a network call. Why: the owner wants the advice to work offline without a key; only the optional « Analyse approfondie » button calls the person's own AI.
- Every visible string goes through `expo/lib/app/i18n.ts` in French and Arabic; screens mirror with `direction` and the `T` text component. Why: the app is bilingual with right-to-left Arabic.
- Photo reading runs on the phone with the person's own AI key: `expo/lib/app/own-ai-core.ts` (pure, tested: providers, calls, answer parsing) calls the chosen provider directly, and `own-ai.ts` keeps the settings in secure storage on the device only. The backend has no photo-reading operation: the owner had the server scan removed, do not add one back. Why: the owner wants the scan to work without the backend and without sign-in, each person paying their own AI.
- Sign-in is email and password through the phone helpers in `expo/lib/supabase-auth.ts`; the app stays usable without an account and only syncing between phones needs one. Why: the owner chose email sign-in and a guest path is required by the stores.
- End-to-end checks of the phone app live in `e2e/` as Python Playwright scripts run against Quick view from the project root; they read backend state with `lovable supabase query` and clean up through the app. Why: the sandbox ships Python Playwright only, and account flows need the backend's view. The backend address the phone calls serves the last saved version, so a check of a new or changed operation sets `E2E_BACKEND=http://localhost:8080` to send the phone's calls to the local backend.
