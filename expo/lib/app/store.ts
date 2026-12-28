import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export type Lang = "fr" | "ar";
export type Profile = { name: string; clientNo: string; phone: string; email: string };
export type SavedBill = { id: string; label: string; kwh: number; th: number; amount: number; sample?: boolean };

export type AppState = { lang: Lang; profile: Profile; history: SavedBill[]; hydrated: boolean };

// The owner's own past bills, shown until they clear them.
const SEED: SavedBill[] = [
  { id: "s1", label: "T4 2023", kwh: 634, th: 783, amount: 3619.1 },
  { id: "s2", label: "T1 2024", kwh: 558, th: 5742, amount: 5302.81 },
  { id: "s3", label: "T2 2024", kwh: 476, th: 4473, amount: 4214.42 },
  { id: "s4", label: "T3 2024", kwh: 762, th: 972, amount: 4394.71 },
  { id: "s5", label: "T1 2025", kwh: 420, th: 5724, amount: 4596.96 },
  { id: "s6", label: "T4 2026", kwh: 513, th: 405, amount: 3000.93 },
  { id: "s7", label: "T1 2026", kwh: 540, th: 6138, amount: 5541.41 },
];

const KEY = "mfs.state.v1";

let state: AppState = {
  lang: "fr",
  profile: { name: "", clientNo: "", phone: "", email: "" },
  history: SEED,
  hydrated: false,
};

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) state = { ...state, ...(JSON.parse(raw) as Partial<AppState>) };
  })
  .catch(() => {})
  .finally(() => {
    state = { ...state, hydrated: true };
    notify();
  });

export function setState(patch: Partial<Omit<AppState, "hydrated">>) {
  state = { ...state, ...patch };
  notify();
  const { hydrated: _hydrated, ...saved } = state;
  AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
}

export const getState = () => state;

export function useAppState<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  );
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.round(Math.random() * 1e6).toString(36)}`;
}

export function addBill(bill: Omit<SavedBill, "id">): SavedBill {
  const saved = { ...bill, id: newId() };
  setState({ history: [...state.history, saved] });
  return saved;
}

export function removeBill(id: string) {
  setState({ history: state.history.filter((b) => b.id !== id) });
}

export function restoreHistory(history: SavedBill[]) {
  setState({ history });
}

/** "T4 2026" for today's quarter. */
export function currentQuarterLabel(now = new Date()): string {
  return `T${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
}
