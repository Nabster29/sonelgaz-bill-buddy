import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";
import { oauthReturnPath } from "@/lib/oauth-return-path";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { next?: string } => {
    const next = search["next"];
    return typeof next === "string" ? { next } : {};
  },
  head: () => ({
    meta: [
      { title: "Connexion — Facture DZ — Élec & Gaz" },
      { name: "description", content: "Connexion au compte Facture DZ — Élec & Gaz pour autoriser un assistant." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Login,
});

// Sign-in for someone an assistant sent here: the account is created in the app itself.
function Login() {
  const { next } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailed(false);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setBusy(false);
      setFailed(true);
      return;
    }
    // A full page load: the return address may be the app's page, outside this site's router.
    window.location.assign(oauthReturnPath(next));
  }

  const field =
    "min-h-11 w-full rounded-xl border border-[#c9d4e3] bg-white px-4 text-[#1b2a4e] outline-hidden focus:border-[#2563eb]";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eaeff6] px-6 text-[#1b2a4e]">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Connexion</h1>
          <p className="mt-1 text-xl font-semibold" lang="ar" dir="rtl">
            تسجيل الدخول
          </p>
          <p className="mt-2 text-sm text-[#56657b]">Facture DZ — Élec &amp; Gaz</p>
        </div>
        <label className="block space-y-1 text-sm font-medium">
          <span>E-mail · البريد الإلكتروني</span>
          <input
            className={field}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>Mot de passe · كلمة المرور</span>
          <input
            className={field}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {failed && (
          <p role="alert" className="text-sm text-[#b91c1c]">
            E-mail ou mot de passe incorrect. <span lang="ar" dir="rtl">البريد أو كلمة المرور غير صحيحة.</span>
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 w-full rounded-full bg-[#2563eb] px-6 font-bold text-white disabled:opacity-60"
        >
          Se connecter · دخول
        </button>
        <p className="text-center text-sm text-[#56657b]">
          Pas encore de compte ? Créez-le dans l'application, onglet Profil.{" "}
          <span lang="ar" dir="rtl">
            لا تملك حساباً؟ أنشئه في التطبيق من «الملف الشخصي».
          </span>{" "}
          <a href="/profil" className="font-semibold text-[#2563eb] underline">
            Ouvrir l'application
          </a>
        </p>
      </form>
    </main>
  );
}
