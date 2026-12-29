import { View } from "react-native";

import { Screen, T } from "@/components/app/ui";
import { useI18n, type StringKey } from "@/lib/app/i18n";

const SECTIONS: { title: StringKey; body: StringKey }[] = [
  { title: "privacyOnPhoneTitle", body: "privacyOnPhone" },
  { title: "privacyAccountTitle", body: "privacyAccount" },
  { title: "privacyPhotoTitle", body: "privacyPhoto" },
  { title: "privacyDeleteTitle", body: "privacyDelete" },
];

export default function PrivacyScreen() {
  const { t } = useI18n();
  return (
    <Screen tab={false}>
      {SECTIONS.map((section) => (
        <View key={section.title} className="gap-stack">
          <T className="text-[17px] font-extrabold">{t(section.title)}</T>
          <T className="text-[15px] leading-[22px] text-muted-foreground">{t(section.body)}</T>
        </View>
      ))}
      <T className="text-[15px] leading-[22px] text-muted-foreground">{t("privacyNoSale")}</T>
      <T className="text-[15px] leading-[22px] text-muted-foreground">{t("privacyContact")}</T>
    </Screen>
  );
}
