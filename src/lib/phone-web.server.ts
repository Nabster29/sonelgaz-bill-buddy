// The phone app's browser version: one page that every app address answers with.
// Both files are written by `bun run phone:web` (scripts/build-phone-web.ts).
import html from "../phone-web/index.html?raw";
import routes from "../phone-web/routes.json";

const appPaths = new Set<string>(routes);

export function isPhoneWebPath(pathname: string): boolean {
  return appPaths.has(pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);
}

export function phoneWebResponse(): Response {
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
  });
}

export function notFoundResponse(): Response {
  const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page introuvable — Facture DZ — Élec &amp; Gaz</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#06171a;color:#eaf7f4;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{color:#2dd4a8}</style></head><body><main><h1>Page introuvable</h1><p>Cette adresse n'existe pas. <span lang="ar" dir="rtl">هذا العنوان غير موجود.</span></p><p><a href="/">Ouvrir Facture DZ — Élec &amp; Gaz</a></p></main></body></html>`;
  return new Response(page, {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
