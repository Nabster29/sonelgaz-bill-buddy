import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";

// The code lives in the phone's secure storage; AsyncStorage stands in where that is missing (the web preview).
const KEY = "mfs.pin";
const secure = requireOptionalNativeModule("ExpoSecureStore")
  ? (require("expo-secure-store") as typeof import("expo-secure-store"))
  : null;

async function read(): Promise<string | null> {
  try {
    return secure ? await secure.getItemAsync(KEY) : await AsyncStorage.getItem(KEY);
  } catch {
    return null;
  }
}

type PinState = { loaded: boolean; pin: string | null; locked: boolean };
let pinState: PinState = { loaded: false, pin: null, locked: false };
const listeners = new Set<() => void>();
const publish = (next: Partial<PinState>) => {
  pinState = { ...pinState, ...next };
  listeners.forEach((l) => l());
};

read().then((pin) => publish({ loaded: true, pin, locked: Boolean(pin) }));

export function usePin(): PinState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => pinState,
    () => pinState,
  );
}

export async function savePin(pin: string) {
  if (secure) await secure.setItemAsync(KEY, pin);
  else await AsyncStorage.setItem(KEY, pin);
  publish({ pin, locked: false });
}

export async function clearPin() {
  if (secure) await secure.deleteItemAsync(KEY);
  else await AsyncStorage.removeItem(KEY);
  publish({ pin: null, locked: false });
}

/** True when the code matches; the app then opens. */
export function unlock(attempt: string): boolean {
  if (attempt !== pinState.pin) return false;
  publish({ locked: false });
  return true;
}
