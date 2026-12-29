import { colorScheme } from "nativewind";
import { Appearance, Platform } from "react-native";
// NativeWind keeps the scheme its classes and `useColorScheme` read in this store, and only refreshes it when the phone
// reports an appearance change. Android does not always report one after an in-app choice, so the screen stayed light.
import { systemColorScheme } from "react-native-css-interop/dist/runtime/native/appearance-observables";

import type { AppearanceChoice } from "./store";

let pinned: "light" | "dark" | null = null;
let watching = false;

function push(choice: AppearanceChoice) {
  colorScheme.set(choice === "auto" ? "system" : choice);
  if (Platform.OS !== "android") return;
  // "auto": what the phone itself is set to; a later change of the phone's setting arrives through NativeWind's listener.
  systemColorScheme.set(choice === "auto" ? (Appearance.getColorScheme() === "dark" ? "dark" : "light") : choice);
}

/** Applies Clair / Sombre / Automatique to the whole app, on the phone. */
export function applyAppearance(choice: AppearanceChoice) {
  pinned = choice === "auto" ? null : choice;
  push(choice);
  if (Platform.OS !== "android" || watching) return;
  watching = true;
  // Registered after NativeWind's own listener: when the phone's setting changes while Clair or Sombre is chosen,
  // the choice wins again.
  Appearance.addChangeListener(({ colorScheme: reported }) => {
    if (pinned && reported !== pinned) push(pinned);
  });
}
