import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";

import { Account } from "@/components/app/Account";
import { RemindersSection } from "@/components/app/Reminders";
import { OwnAiSection } from "@/components/app/OwnAi";
import { Card, Field, PrimaryButton, QuietButton, Screen, Segmented, T } from "@/components/app/ui";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/lib/app/i18n";
import { clearPin, savePin, usePin } from "@/lib/app/pin";
import { setProfile, setState, useAppState, type AppearanceChoice, type Lang, type Profile } from "@/lib/app/store";
import { useSyncStatus } from "@/lib/app/sync";

export default function ProfileScreen() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const profile = useAppState((s) => s.profile);
  const appearance = useAppState((s) => s.appearance ?? "auto");
  const { pin } = usePin();
  const [code, setCode] = useState("");
  const edit = (key: keyof Profile) => (text: string) => setProfile({ ...profile, [key]: text });
  const synced = useSyncStatus() !== "off";

  return (
    <Screen tab={false}>
      <View className="gap-item">
        <Field label={t("name")} value={profile.name} onChangeText={edit("name")} keyboard="default" />
        <Field label={t("clientNo")} value={profile.clientNo} onChangeText={edit("clientNo")} keyboard="number-pad" />
        <Field label={t("phone")} value={profile.phone} onChangeText={edit("phone")} keyboard="phone-pad" />
        <Field label={t("email")} value={profile.email} onChangeText={edit("email")} keyboard="email-address" />
        <T className="text-[13px] text-muted-foreground">{t(synced ? "syncedInfo" : "localOnly")}</T>
      </View>

      <View className="gap-stack">
        <T className="text-[13px] text-muted-foreground">{t("language")}</T>
        <Segmented<Lang>
          options={[
            { label: "Français", value: "fr" },
            { label: "العربية", value: "ar" },
          ]}
          value={lang}
          onChange={(value) => setState({ lang: value })}
        />
      </View>

      <View className="gap-stack">
        <T className="text-[13px] text-muted-foreground">{t("appearance")}</T>
        <Segmented<AppearanceChoice>
          options={[
            { label: t("appearanceLight"), value: "light" },
            { label: t("appearanceDark"), value: "dark" },
            { label: t("appearanceAuto"), value: "auto" },
          ]}
          value={appearance}
          onChange={(value) => setState({ appearance: value })}
        />
      </View>

      <Card>
        <View className="gap-item">
          <View>
            <T className="text-[17px] font-extrabold">{t("pinTitle")}</T>
            <T className="text-[13px] text-muted-foreground">{t("pinDetail")}</T>
          </View>
          {pin ? (
            <View className="flex-row">
              <QuietButton
                icon="lock.open"
                label={t("pinRemove")}
                onPress={async () => {
                  await clearPin();
                  toast.show({ message: t("pinOff") });
                }}
              />
            </View>
          ) : (
            <>
              <Field
                label={t("pinNew")}
                value={code}
                onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, 4))}
                keyboard="number-pad"
                secure
                maxLength={4}
              />
              <PrimaryButton
                label={t("pinSave")}
                disabled={code.length !== 4}
                onPress={async () => {
                  await savePin(code);
                  setCode("");
                  toast.show({ message: t("pinOn") });
                }}
              />
            </>
          )}
        </View>
      </Card>

      <RemindersSection />

      <OwnAiSection />

      <Account />

      <View className="flex-row flex-wrap gap-item">
        <QuietButton icon="doc.text" label={t("privacy")} onPress={() => router.push("/confidentialite")} />
        {/* Apple refuses apps that mention another phone platform: the guide is not offered on iPhone. */}
        {Platform.OS !== "ios" ? (
          <QuietButton icon="arrow.down" label={t("apkGuide")} onPress={() => router.push("/installer-android")} />
        ) : null}
      </View>

      <T center className="text-[13px] text-muted-foreground">
        {t("independent")}
      </T>
    </Screen>
  );
}
