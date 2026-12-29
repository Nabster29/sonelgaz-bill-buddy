import { NativeTabs } from "expo-router/native-tabs";
import { Platform, View } from "react-native";

import { PinnedAdBand } from "@/components/app/AdBand";
import { usePlatformTabsOptions } from "@/components/native";
import { useI18n } from "@/lib/app/i18n";
import { tabs } from "@/lib/app/tabs";
import { useThemeColors } from "@/lib/theme";

// Height of the system tab bar over the bottom safe area: the advertising band rests just above it.
const TAB_BAR = Platform.OS === "ios" ? 49 : 80;

export default function TabsLayout() {
  const options = usePlatformTabsOptions();
  const { t } = useI18n();
  const c = useThemeColors();
  return (
    <View style={{ flex: 1 }}>
      <NativeTabs {...options} tintColor={c.primary} indicatorColor={c.accentTint} labelVisibilityMode="labeled">
        {tabs.map((tab) => (
          <NativeTabs.Trigger key={tab.name} name={tab.name}>
            <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
            <NativeTabs.Trigger.Label>{t(tab.title)}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        ))}
      </NativeTabs>
      {/* Android content ends at its tab bar: the ground behind the band hides rows passing around it. iOS content runs under its glass bar. */}
      <PinnedAdBand above={TAB_BAR} backed={Platform.OS === "android"} />
    </View>
  );
}
