import { useSyncExternalStore } from "react";

/** Which bill the screens work on: the electricity and gas bill, or the water bill. */
export type Service = "energy" | "water";

let service: Service = "energy";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function setService(next: Service) {
  service = next;
  listeners.forEach((l) => l());
}

/** The chosen service, shared by Calcul, Estimation, Historique and Scan so the choice follows the person between tabs. */
export function useService(): Service {
  return useSyncExternalStore(subscribe, () => service, () => service);
}
