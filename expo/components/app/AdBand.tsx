import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useI18n } from "@/lib/app/i18n";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

/** Height of the advertising band, and the gap kept between it and what sits under or over it. */
export const AD_HEIGHT = 55;
export const AD_GAP = 10;
/** Bottom space a screen's content needs so the band never covers it. */
export const AD_CLEARANCE = AD_HEIGHT + AD_GAP;

/** The placeholder band where an advertisement will go: neutral, rounded, the same in light and dark. */
export function AdBand() {
  const c = useThemeColors();
  const { t } = useI18n();
  return (
    <View
      testID="ad-band"
      accessibilityLabel={t("adSpace")}
      style={{
        height: AD_HEIGHT,
        width: "100%",
        maxWidth: 720,
        alignSelf: "center",
        borderRadius: 16,
        borderWidth: hairline,
        borderColor: c.border,
        backgroundColor: c.secondary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: c.mutedForeground, opacity: 0.75, fontSize: 13, fontWeight: "600", letterSpacing: 0.3 }}>{t("adSpace")}</Text>
    </View>
  );
}

/**
 * The band pinned over a screen's bottom edge, `above` points over the safe area (the height of a tab bar under it).
 * `backed` paints the ground behind it, so scrolled content never shows around the band.
 */
export function PinnedAdBand({ above = 0, backed = false }: { above?: number; backed?: boolean }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  // Toasts rise above the band instead of covering it.
  useToastClearance(above + AD_CLEARANCE);
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        // Stops at the top of whatever stands under it, so its backing never paints over a tab bar.
        bottom: above > 0 ? insets.bottom + above : 0,
        paddingTop: AD_GAP,
        paddingBottom: above > 0 ? AD_GAP : insets.bottom + AD_GAP,
        paddingHorizontal: space.margin,
        backgroundColor: backed ? c.background : undefined,
      }}
    >
      <AdBand />
    </View>
  );
}
