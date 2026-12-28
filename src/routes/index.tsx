import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

// No og:image here, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Facture DZ — Élec & Gaz" },
      { name: "description", content: "Confirmation de l'e-mail du compte Facture DZ — Élec & Gaz." },
      { property: "og:title", content: "Facture DZ — Élec & Gaz" },
      { property: "og:description", content: "Confirmation de l'e-mail du compte Facture DZ — Élec & Gaz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Outcome = "none" | "confirmed" | "expired";

/** What the link in the account email brought back in the address, if anything. */
function readOutcome(hash: string): Outcome {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.has("error") || params.has("error_code")) return "expired";
  if (params.has("access_token")) return "confirmed";
  return "none";
}

const copy = {
  confirmed: {
    fr: ["E-mail confirmé", "Revenez dans l'application Facture DZ — Élec & Gaz et connectez-vous avec votre e-mail et votre mot de passe."],
    ar: ["تم تأكيد البريد الإلكتروني", "ارجع إلى تطبيق Facture DZ — Élec & Gaz وسجّل الدخول ببريدك وكلمة المرور."],
  },
  expired: {
    fr: ["Ce lien n'est plus valable", "Il a expiré ou a déjà servi. Essayez de vous connecter dans l'application ; sinon, créez de nouveau le compte pour recevoir un nouveau lien."],
    ar: ["هذا الرابط لم يعد صالحاً", "انتهت صلاحيته أو استُعمل من قبل. حاول تسجيل الدخول في التطبيق، وإلا أنشئ الحساب من جديد لتتلقى رابطاً جديداً."],
  },
} as const;

// The phone app's backend has no pages of its own (see ./README.md); the one thing
// people reach here is the link from the account confirmation email.
function Index() {
  const [outcome, setOutcome] = useState<Outcome>("none");

  useEffect(() => {
    const found = readOutcome(window.location.hash);
    if (found === "none") return;
    setOutcome(found);
    // The link carries a session for this page, which never signs anyone in: drop it.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-6">
      {outcome === "none" ? (
        <div className="max-w-md text-center">
          <h1 className="text-foreground text-xl font-semibold">Facture DZ — Élec & Gaz</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Cette adresse sert uniquement à l'application mobile. هذا العنوان خاص بتطبيق الهاتف فقط.
          </p>
        </div>
      ) : (
        <div className="max-w-md space-y-8 text-center">
          <div lang="fr">
            <h1 className="text-foreground text-2xl font-semibold">{copy[outcome].fr[0]}</h1>
            <p className="text-muted-foreground mt-2">{copy[outcome].fr[1]}</p>
          </div>
          <div lang="ar" dir="rtl">
            <h2 className="text-foreground text-2xl font-semibold">{copy[outcome].ar[0]}</h2>
            <p className="text-muted-foreground mt-2">{copy[outcome].ar[1]}</p>
          </div>
        </div>
      )}
    </main>
  );
}
