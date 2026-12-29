// Builds the phone app's browser version and places it where the published address serves it:
//   public/_expo (and public/assets) -> the app's scripts, styles, fonts and images
//   src/phone-web/index.html     -> the page every app address answers with (see src/lib/phone-web.server.ts)
//   src/phone-web/routes.json    -> the app's screen addresses
// Run `bun run phone:web` from the project root after every change under expo/, and commit the result.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const expo = join(root, "expo");

function fromDotEnv(name: string): string | undefined {
  const file = join(root, ".env");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.startsWith(`${name}=`));
  return line
    ?.slice(name.length + 1)
    .trim()
    .replace(/^"|"$/g, "");
}

function need(name: string, fallback: string): string {
  const value = process.env[name] ?? fromDotEnv(fallback);
  if (!value) throw new Error(`${name} is not set and .env has no ${fallback}`);
  return value;
}

// The browser version always talks to the published backend, like the store builds.
const env: Record<string, string | undefined> = {
  ...process.env,
  EXPO_PUBLIC_LOVABLE_API_URL:
    process.env["PHONE_WEB_API_URL"] ?? "https://sonelgaz-bill-buddy.lovable.app",
  EXPO_PUBLIC_SUPABASE_URL: need("EXPO_PUBLIC_SUPABASE_URL", "VITE_SUPABASE_URL"),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: need(
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "VITE_SUPABASE_PUBLISHABLE_KEY",
  ),
};
delete env["EXPO_PUBLIC_LOVABLE_BUILD_KIND"];

const out = mkdtempSync(join(tmpdir(), "phone-web-"));
const run = spawnSync("bunx", ["expo", "export", "--platform", "web", "--output-dir", out], {
  cwd: expo,
  env: env as NodeJS.ProcessEnv,
  stdio: "inherit",
});
if (run.status !== 0) throw new Error("expo export failed");

// Library images and fonts sit under assets/node_modules in the export. Hosting and git both skip
// folders with that name, so they move to _expo/lib and the scripts that name them follow.
const LIB_FROM = "/assets/node_modules/";
const LIB_TO = "/_expo/lib/";
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}
for (const dir of ["_expo", "assets"])
  rmSync(join(root, "public", dir), { recursive: true, force: true });
cpSync(join(out, "_expo"), join(root, "public/_expo"), { recursive: true });
for (const name of existsSync(join(out, "assets")) ? readdirSync(join(out, "assets")) : []) {
  const to =
    name === "node_modules" ? join(root, "public/_expo/lib") : join(root, "public/assets", name);
  cpSync(join(out, "assets", name), to, { recursive: true });
}
for (const file of files(join(root, "public/_expo/static"))) {
  const text = readFileSync(file, "utf8");
  if (text.includes(LIB_FROM)) writeFileSync(file, text.replaceAll(LIB_FROM, LIB_TO));
}

const description = "Estimez et suivez votre facture d'électricité et de gaz Sonelgaz en Algérie.";
const head = `
    <meta name="description" content="${description}" />
    <meta property="og:title" content="Facture DZ — Élec &amp; Gaz" />
    <meta property="og:description" content="${description}" />
    <meta property="og:type" content="website" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#e8eef6" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Facture DZ" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <style>
      html, body { background: #eaeff6; }
      html.dark, html.dark body { background: #1b1f27; }
      /* On a wide screen the app keeps a phone's width, centred. */
      @media (min-width: 600px) { #root { max-width: 520px; margin: 0 auto; } }
    </style>
    <script>
      // The saved light / dark choice colors the page before the app starts, so a dark app never opens on a light flash.
      try {
        var saved = JSON.parse(localStorage.getItem("mfs.state.v1") || "{}").appearance || "auto";
        if (saved === "dark" || (saved === "auto" && matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
      } catch (e) {}
    </script>
    <script>
      // The link in the account email lands here with its result after the #: show it on its own page.
      if (/[#&](access_token|error|error_code)=/.test(location.hash)) location.replace("/confirm" + location.hash);
    </script>
  `;
const html = readFileSync(join(out, "index.html"), "utf8")
  .replace('<html lang="en">', '<html lang="fr">')
  .replace("</head>", `${head}</head>`);
if (!html.includes("manifest.webmanifest"))
  throw new Error("could not add the head tags to index.html");
writeFileSync(join(root, "src/phone-web/index.html"), html);

// Every screen file under expo/app becomes an address; groups like (tabs) add no segment.
function screens(dir: string, prefix: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return screens(path, /^\(.*\)$/.test(name) ? prefix : `${prefix}/${name}`);
    const m = /^([^_+.][^.]*)(\.web)?\.tsx$/.exec(name);
    if (!m) return [];
    return [m[1] === "index" ? prefix || "/" : `${prefix}/${m[1]}`];
  });
}
const routes = [...new Set(screens(join(expo, "app"), ""))].sort();
writeFileSync(join(root, "src/phone-web/routes.json"), `${JSON.stringify(routes, null, 2)}\n`);

rmSync(out, { recursive: true, force: true });
console.log(`phone web build placed: ${routes.length} addresses`, routes.join(" "));
