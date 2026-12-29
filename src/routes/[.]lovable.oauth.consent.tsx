import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  // The session lives in the browser: a server render would send signed-in people to sign in again.
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    authorization_id: typeof search["authorization_id"] === "string" ? search["authorization_id"] : "",
  }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("missing");
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login", search: { next: location.pathname + location.searchStr } });
    return { email: data.session.user.email ?? "" };
  },
  loaderDeps: ({ search }) => ({ id: search.authorization_id }),
  loader: async ({ deps, context }) => {
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(deps.id);
    if (error) throw error;
    // Already authorized: go straight back to the assistant.
    if (!("client" in data)) throw redirect({ href: data.redirect_url });
    return { client: data.client.name, email: context.email };
  },
  head: () => ({
    meta: [
      { title: "Autoriser un assistant — Facture DZ — Élec & Gaz" },
      { name: "description", content: "Autoriser un assistant à lire vos factures Facture DZ — Élec & Gaz." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Consent,
  errorComponent: () => (
    <main className="flex min-h-screen items-center justify-center bg-[#eaeff6] px-6 text-center text-[#1b2a4e]">
      <div className="max-w-md space-y-2">
        <h1 className="text-2xl font-semibold">Demande introuvable ou expirée</h1>
        <p className="text-[#56657b]">Relancez la connexion depuis votre assistant.</p>
        <p className="text-[#56657b]" lang="ar" dir="rtl">
          الطلب غير موجود أو انتهت صلاحيته. أعد الاتصال من مساعدك.
        </p>
      </div>
    </main>
  ),
});

function Consent() {
  const { client, email } = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = client || "Un assistant";

  async function decide(approve: boolean) {
    setBusy(true);
    setFailed(false);
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorization_id)
      : await supabase.auth.oauth.denyAuthorization(authorization_id);
    if (error || !data.redirect_url) {
      setBusy(false);
      setFailed(true);
      return;
    }
    window.location.href = data.redirect_url;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eaeff6] px-6 text-[#1b2a4e]">
      <div className="w-full max-w-md space-y-5 text-center">
        <h1 className="text-2xl font-semibold">Autoriser {name} ?</h1>
        {email && <p className="text-sm text-[#56657b]">Compte : {email}</p>}
        <p className="text-[#56657b]">
          {name} pourra lire les factures synchronisées de votre compte Facture DZ — Élec &amp; Gaz et faire des
          estimations. Il ne pourra rien modifier.
        </p>
        <p className="text-[#56657b]" lang="ar" dir="rtl">
          سيتمكن {client || "المساعد"} من قراءة فواتير حسابك المتزامنة وإجراء تقديرات، دون تعديل أي شيء.
        </p>
        {failed && (
          <p role="alert" className="text-sm text-[#b91c1c]">
            L'opération a échoué. Réessayez. <span lang="ar" dir="rtl">فشلت العملية. حاول مرة أخرى.</span>
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => decide(false)}
            className="min-h-11 flex-1 rounded-full border border-[#c9d4e3] bg-white px-6 font-bold disabled:opacity-60"
          >
            Refuser · رفض
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => decide(true)}
            className="min-h-11 flex-1 rounded-full bg-[#2563eb] px-6 font-bold text-white disabled:opacity-60"
          >
            Autoriser · سماح
          </button>
        </div>
      </div>
    </main>
  );
}
