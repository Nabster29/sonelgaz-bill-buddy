import { View } from "react-native";

import { Card, Screen, T } from "@/components/app/ui";
import { useI18n, type StringKey } from "@/lib/app/i18n";

const STEPS: StringKey[] = ["apkStep1", "apkStep2", "apkStep3", "apkStep4", "apkStep5"];
const LIMITS: { title: StringKey; body: StringKey }[] = [
  { title: "apkLimitAndroidTitle", body: "apkLimitAndroid" },
  { title: "apkLimitUpdateTitle", body: "apkLimitUpdate" },
  { title: "apkLimitDataTitle", body: "apkLimitData" },
  { title: "apkLimitOtherTitle", body: "apkLimitOther" },
  { title: "apkLimitTrustTitle", body: "apkLimitTrust" },
];

/** How to install the app from an APK file, and what that way of installing does not do. */
export default function InstallAndroidScreen() {
  const { t } = useI18n();
  return (
    <Screen tab={false}>
      <T className="text-[15px] leading-[22px] text-muted-foreground">{t("apkIntro")}</T>

      <View className="gap-item">
        <T className="text-[17px] font-extrabold">{t("apkStepsTitle")}</T>
        <Card>
          <View className="gap-inset p-inset">
            {STEPS.map((step, i) => (
              <View key={step} className="flex-row gap-item">
                <View className="min-h-[28px] min-w-[28px] items-center justify-center self-start rounded-full bg-primary">
                  <T className="text-[15px] font-extrabold text-primary-foreground">{i + 1}</T>
                </View>
                <T className="flex-1 text-[15px] leading-[22px]">{t(step)}</T>
              </View>
            ))}
          </View>
        </Card>
        <T className="text-[13px] leading-[18px] text-muted-foreground">{t("apkNames")}</T>
      </View>

      <View className="gap-item">
        <T className="text-[17px] font-extrabold">{t("apkLimitsTitle")}</T>
        {LIMITS.map((limit) => (
          <View key={limit.title} className="gap-inline">
            <T className="text-[15px] font-extrabold">{t(limit.title)}</T>
            <T className="text-[15px] leading-[22px] text-muted-foreground">{t(limit.body)}</T>
          </View>
        ))}
      </View>
    </Screen>
  );
}
