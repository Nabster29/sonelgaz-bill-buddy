import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/confirm")({
  head: () => ({
    meta: [
      { title: "Confirmation de l'e-mail — Facture DZ — Élec & Gaz" },
      {
        name: "description",
        content: "Confirmation de l'e-mail du compte Facture DZ — Élec & Gaz.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Confirm,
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
    fr: [
      "E-mail confirmé",
      "Revenez dans l'application Facture DZ — Élec & Gaz et connectez-vous avec votre e-mail et votre mot de passe.",
    ],
    ar: [
      "تم تأكيد البريد الإلكتروني",
      "ارجع إلى تطبيق Facture DZ — Élec & Gaz وسجّل الدخول ببريدك وكلمة المرور.",
    ],
  },
  expired: {
    fr: [
      "Ce lien n'est plus valable",
      "Il a expiré ou a déjà servi. Essayez de vous connecter dans l'application ; sinon, créez de nouveau le compte pour recevoir un nouveau lien.",
    ],
    ar: [
      "هذا الرابط لم يعد صالحاً",
      "انتهت صلاحيته أو استُعمل من قبل. حاول تسجيل الدخول في التطبيق، وإلا أنشئ الحساب من جديد لتتلقى رابطاً جديداً.",
    ],
  },
  none: {
    fr: [
      "Facture DZ — Élec & Gaz",
      "Cette page s'ouvre depuis le lien reçu par e-mail à la création d'un compte.",
    ],
    ar: ["Facture DZ — Élec & Gaz", "تُفتح هذه الصفحة من الرابط المرسل بالبريد عند إنشاء الحساب."],
  },
} as const;

// Where the link from the account confirmation email ends up: the app's page at / sends it here.
function Confirm() {
  const [outcome, setOutcome] = useState<Outcome>("none");

  useEffect(() => {
    const found = readOutcome(window.location.hash);
    if (found === "none") return;
    setOutcome(found);
    // The link carries a session for this page, which never signs anyone in: drop it.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#e8eef6] px-6 text-[#1e293b]">
      <div className="max-w-md space-y-8 text-center">
        <div lang="fr">
          <h1 className="text-2xl font-semibold">{copy[outcome].fr[0]}</h1>
          <p className="mt-2 text-[#56657b]">{copy[outcome].fr[1]}</p>
        </div>
        <div lang="ar" dir="rtl">
          <h2 className="text-2xl font-semibold">{copy[outcome].ar[0]}</h2>
          <p className="mt-2 text-[#56657b]">{copy[outcome].ar[1]}</p>
        </div>
        {/* A full page load: / is the phone app's page, not a page of this site's router. */}
        <a
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-linear-to-r from-[#2563eb] to-[#0d9488] px-6 font-bold text-white shadow-[0_8px_18px_rgba(37,99,235,0.3)]"
        >
          Ouvrir l'application · افتح التطبيق
        </a>
      </div>
    </main>
  );
}
