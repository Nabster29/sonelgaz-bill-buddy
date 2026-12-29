import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
import { useI18n } from "@/lib/app/i18n";
import { tabs } from "@/lib/app/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const { t } = useI18n();
  const c = useThemeColors();
  return (
    <NativeTabs {...options} tintColor={c.primary} indicatorColor={c.accentTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{t(tab.title)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
