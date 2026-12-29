import { colorScheme } from "nativewind";

import type { AppearanceChoice } from "./store";

/** Applies Clair / Sombre / Automatique to the whole app, in the browser. */
export function applyAppearance(choice: AppearanceChoice) {
  colorScheme.set(choice === "auto" ? "system" : choice);
}
