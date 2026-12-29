import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";

import type { Translate } from "./i18n";
import { EMPTY_OWN_AI, OwnAiError, type OwnAi } from "./own-ai-core";

// The person's own AI settings, key included, live in the phone's secure storage and never leave it
// except towards the service they chose. AsyncStorage stands in where secure storage is missing (the browser).
const KEY = "mfs.ownai";
const secure = requireOptionalNativeModule("ExpoSecureStore")
  ? (require("expo-secure-store") as typeof import("expo-secure-store"))
  : null;

type OwnAiState = { loaded: boolean; config: OwnAi };
let state: OwnAiState = { loaded: false, config: EMPTY_OWN_AI };
const listeners = new Set<() => void>();
const publish = (next: OwnAiState) => {
  state = next;
  listeners.forEach((l) => l());
};

async function read(): Promise<OwnAi> {
  try {
    const raw = secure ? await secure.getItemAsync(KEY) : await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY_OWN_AI;
    const saved = JSON.parse(raw) as Partial<OwnAi>;
    const provider = (["gemini", "openai", "claude", "custom"] as const).find((p) => p === saved.provider) ?? "gemini";
    return {
      provider,
      apiKey: typeof saved.apiKey === "string" ? saved.apiKey : "",
      model: typeof saved.model === "string" ? saved.model : "",
      endpoint: typeof saved.endpoint === "string" ? saved.endpoint : "",
    };
  } catch {
    return EMPTY_OWN_AI;
  }
}

read().then((config) => publish({ loaded: true, config }));

export function useOwnAi(): OwnAiState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => state,
    () => state,
  );
}

export async function saveOwnAi(config: OwnAi) {
  const raw = JSON.stringify(config);
  if (secure) await secure.setItemAsync(KEY, raw);
  else await AsyncStorage.setItem(KEY, raw);
  publish({ loaded: true, config });
}

export async function clearOwnAi() {
  if (secure) await secure.deleteItemAsync(KEY);
  else await AsyncStorage.removeItem(KEY);
  publish({ loaded: true, config: EMPTY_OWN_AI });
}

/** What went wrong with the person's own AI, in their language; the service's own message is shown as it came. */
export function ownAiProblem(t: Translate, error: unknown): string {
  if (error instanceof OwnAiError) {
    if (error.kind === "refused") return t("aiError", { e: error.detail });
    if (error.kind === "empty") return t("aiNoAnswer");
  }
  return t("aiUnreachable");
}
