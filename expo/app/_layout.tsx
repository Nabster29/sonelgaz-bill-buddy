// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { navigationThemes, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";
import { PinGate } from "../components/app/PinGate";
import { ReminderSync } from "../components/app/Reminders";
import { ThemeVeil } from "../components/app/ThemeVeil";
import { ThemeToggle } from "../components/app/ui";
import { useAppState } from "../lib/app/store";
import { LovableApiGate } from "../components/lovable-api-gate";
import { useI18n } from "../lib/app/i18n";
import { useAccountSync } from "../lib/app/sync";
import { palette } from "../lib/theme";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};


// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const { t } = useI18n();
  useAccountSync();
  const hydrated = useAppState((s) => s.hydrated);
  const colors = palette[scheme];
  const subScreen = {
    headerShown: true,
    headerBackButtonDisplayMode: "minimal" as const,
    headerTintColor: colors.primary,
    headerTitleStyle: { color: colors.foreground },
    headerShadowVisible: false,
    headerRight: () => <ThemeToggle plain />,
    headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
    contentStyle: { backgroundColor: colors.background },
  };

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  // The saved state also holds the light / dark choice, applied by ThemeVeil before the first screen shows.
  if (!entranceReady || !hydrated) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                <ExpandHost>
                  <PinGate>
                    <LovableApiGate>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        ...platformStackOptions,
                      }}
                    >
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="profil" options={{ ...subScreen, title: t("profile") }} />
                      <Stack.Screen name="urgence" options={{ ...subScreen, title: t("emergency") }} />
                      <Stack.Screen name="confidentialite" options={{ ...subScreen, title: t("privacy") }} />
                      <Stack.Screen name="installer-android" options={{ ...subScreen, title: t("apkGuide") }} />
                    </Stack>
                  </LovableApiGate>
                  </PinGate>
                </ExpandHost>
                <ReminderSync />
                <ToastHost />
                <ThemeVeil />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
