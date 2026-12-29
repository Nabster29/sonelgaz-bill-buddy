import { createFileRoute } from "@tanstack/react-router";

const description =
  "Ce que l'application Facture DZ — Élec & Gaz et ce site enregistrent, et comment supprimer vos données.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Confidentialité — Facture DZ — Élec & Gaz" },
      { name: "description", content: description },
      { property: "og:title", content: "Confidentialité — Facture DZ — Élec & Gaz" },
      { property: "og:description", content: description },
    ],
  }),
  component: Privacy,
});

const fr: [string, string[]][] = [
  [
    "L'application sans compte",
    [
      "Vos factures, votre profil, la langue et le code PIN restent sur votre téléphone. Rien n'est envoyé.",
    ],
  ],
  [
    "L'application avec un compte",
    [
      "Votre adresse e-mail et votre mot de passe servent à vous connecter. Le mot de passe n'est jamais conservé en clair.",
      "Vos factures (période, kWh, thermies, m³ d'eau, montant) et votre profil (nom, numéro de client, téléphone, e-mail de contact) sont enregistrés en ligne pour vous suivre sur vos autres téléphones. Vous seul y avez accès. La langue et le code PIN ne quittent jamais le téléphone.",
    ],
  ],
  [
    "Photos de facture et de plaque",
    [
      "Une photo que vous choisissez de faire lire part directement de votre appareil vers le service d'intelligence artificielle que vous avez choisi dans Profil (Google, OpenAI, Anthropic ou un service personnalisé), avec votre propre clé, uniquement pour y lire les chiffres. Elle ne passe pas par nos serveurs et l'application ne la conserve pas. Le bouton « Analyse approfondie » des Conseils envoie, quand vous l'appuyez, votre historique de factures à ce même service. Votre clé reste sur l'appareil.",
    ],
  ],
  [
    "Supprimer vos données",
    [
      "Dans l'application, écran Profil, « Supprimer mon compte » efface le compte et toutes ses données en ligne. Désinstaller l'application supprime ce qui reste sur le téléphone.",
    ],
  ],
  ["Contact", ["Pour toute question sur vos données : nabster.13579@hotmail.fr"]],
  [
    "Publicité et revente",
    [
      "L'application ne contient aucune publicité et vos données ne sont ni vendues ni partagées à des fins commerciales.",
    ],
  ],
  [
    "Ce site",
    [
      "Nous comptons des statistiques de visite de base pour chaque visiteur : pages visitées, provenance, pays, navigateur, système et type d'appareil, temps passé, vitesse des pages et erreurs. Nous enregistrons aussi les clics pour chaque visiteur, sauf si votre navigateur envoie un signal Global Privacy Control. Cette mesure n'utilise aucun cookie, ne stocke rien sur votre appareil, ne conserve pas les adresses IP et ne vous identifie pas. Les données détaillées sont conservées 90 jours et les résumés quotidiens un an.",
      "Notre hébergeur dépose un seul cookie strictement nécessaire. Il garantit que chaque page chargée vient de la même version du site. Il ne contient aucune information sur vous et expire en 7 jours au plus.",
    ],
  ],
];

const ar: [string, string[]][] = [
  ["التطبيق بدون حساب", ["تبقى فواتيرك وملفك واللغة والرمز السري على هاتفك. لا يُرسل أي شيء."]],
  [
    "التطبيق مع حساب",
    [
      "يُستعمل بريدك الإلكتروني وكلمة المرور لتسجيل الدخول. لا تُحفظ كلمة المرور بشكل مقروء أبدًا.",
      "تُحفظ فواتيرك (الفترة، كيلوواط ساعة، الثيرمي، أمتار الماء المكعبة، المبلغ) وملفك (الاسم، رقم الزبون، الهاتف، بريد الاتصال) على الإنترنت لتجدها على هواتفك الأخرى. أنت وحدك من يصل إليها. اللغة والرمز السري لا يغادران الهاتف أبدًا.",
    ],
  ],
  [
    "صور الفاتورة ولوحة الجهاز",
    [
      "تُرسل الصورة التي تختار قراءتها مباشرة من جهازك إلى خدمة الذكاء الاصطناعي التي اخترتها في الملف الشخصي (Google أو OpenAI أو Anthropic أو خدمة مخصّصة)، بمفتاحك الخاص، لقراءة الأرقام فقط. لا تمرّ عبر خوادمنا والتطبيق لا يحتفظ بها. زر «تحليل معمّق» في النصائح يرسل، عند الضغط عليه، سجل فواتيرك إلى الخدمة نفسها. مفتاحك يبقى على الجهاز.",
    ],
  ],
  [
    "حذف بياناتك",
    [
      "في التطبيق، شاشة الملف الشخصي، «حذف حسابي» يمحو الحساب وكل بياناته على الإنترنت. حذف التطبيق يمحو ما بقي على الهاتف.",
    ],
  ],
  ["الاتصال", ["لأي سؤال عن بياناتك: nabster.13579@hotmail.fr"]],
  [
    "الإعلانات والبيع",
    ["لا يحتوي التطبيق على أي إعلانات، ولا تُباع بياناتك ولا تُشارك لأغراض تجارية."],
  ],
  [
    "هذا الموقع",
    [
      "نحسب إحصاءات زيارة أساسية لكل زائر: الصفحات المزارة، مصدر الزيارة، البلد، المتصفح، النظام ونوع الجهاز، مدة البقاء، سرعة الصفحات والأخطاء. نسجّل كذلك النقرات لكل زائر، إلا إذا أرسل متصفحك إشارة Global Privacy Control. هذا القياس لا يستعمل ملفات تعريف الارتباط، لا يخزّن شيئًا على جهازك، لا يحتفظ بعناوين IP ولا يحدّد هويتك. تُحفظ البيانات المفصّلة 90 يومًا والملخصات اليومية سنة واحدة.",
      "يضع مستضيف الموقع ملف تعريف ارتباط واحدًا ضروريًا فقط. يضمن أن كل صفحة تأتي من نفس نسخة الموقع. لا يحتوي على أي معلومة عنك وتنتهي صلاحيته خلال 7 أيام على الأكثر.",
    ],
  ],
];

function Sections({ sections }: { sections: [string, string[]][] }) {
  return (
    <>
      {sections.map(([title, paragraphs]) => (
        <section key={title} className="mt-8">
          <h2 className="text-foreground text-lg font-semibold">{title}</h2>
          {paragraphs.map((text) => (
            <p key={text} className="text-muted-foreground mt-2 leading-relaxed">
              {text}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}

function Privacy() {
  return (
    <main className="bg-background min-h-screen px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <article lang="fr">
          <h1 className="text-foreground text-3xl font-semibold">Politique de confidentialité</h1>
          <p className="text-muted-foreground mt-2">
            Facture DZ — Élec & Gaz · mise à jour le 28 décembre 2026
          </p>
          <Sections sections={fr} />
          <p className="text-muted-foreground mt-2 leading-relaxed">
            Lovable collecte ces données de visite pour nous.{" "}
            <a className="text-primary underline" href="https://lovable.dev/privacy">
              La politique de confidentialité de Lovable
            </a>{" "}
            explique comment elles sont traitées.
          </p>
        </article>
        <article lang="ar" dir="rtl" className="border-border mt-16 border-t pt-12">
          <h1 className="text-foreground text-3xl font-semibold">سياسة الخصوصية</h1>
          <Sections sections={ar} />
          <p className="text-muted-foreground mt-2 leading-relaxed">
            تجمع Lovable بيانات الزيارة هذه لصالحنا.{" "}
            <a className="text-primary underline" href="https://lovable.dev/privacy">
              سياسة خصوصية Lovable
            </a>{" "}
            تشرح كيف تُعالَج.
          </p>
        </article>
      </div>
    </main>
  );
}
