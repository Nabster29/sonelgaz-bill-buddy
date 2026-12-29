import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { Reminder } from "./reminders";

export type Lang = "fr" | "ar";
/** Light, dark, or following the phone; kept on this phone only. */
export type AppearanceChoice = "light" | "dark" | "auto";
export type Profile = { name: string; clientNo: string; phone: string; email: string };
/** `updatedAt` is when this phone last changed the bill, in ms; bills from before syncing have none. */
/** A water bill carries `m3` (and no kWh or Th); an electricity and gas bill has no `m3`. */
export type SavedBill = { id: string; label: string; kwh: number; th: number; amount: number; m3?: number; sample?: boolean; updatedAt?: number };

export const isWaterBill = (bill: { m3?: number | null }) => typeof bill.m3 === "number";

export type AppState = {
  lang: Lang;
  appearance?: AppearanceChoice;
  /** The meter-reading reminder: kept on this phone only, never synced. */
  reminder?: Reminder;
  profile: Profile;
  /** When the profile was last edited on a phone, in ms; 0 while untouched. */
  profileAt: number;
  history: SavedBill[];
  /** Deleted bills by id with the time of deletion, so the deletion reaches the account's other phones. */
  removed: Record<string, number>;
  /** The account this phone's data was last synced with. */
  syncedUser: string | null;
  /** True once the owner's past water bills were added to this phone, so they are added only once. */
  waterSeeded?: boolean;
  hydrated: boolean;
};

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

// The owner's own past water bills, oldest first, shown until they clear them.
const WATER_SEED: SavedBill[] = [
  { id: "w1", label: "T1 2023", kwh: 0, th: 0, m3: 11, amount: 469.26 },
  { id: "w2", label: "T2 2023", kwh: 0, th: 0, m3: 26, amount: 685.61 },
  { id: "w3", label: "T3 2023", kwh: 0, th: 0, m3: 21, amount: 598.58 },
  { id: "w4", label: "T4 2023", kwh: 0, th: 0, m3: 32, amount: 897.33 },
  { id: "w5", label: "T1 2024", kwh: 0, th: 0, m3: 34, amount: 967.92 },
  { id: "w6", label: "T2 2024", kwh: 0, th: 0, m3: 36, amount: 1038.5 },
  { id: "w7", label: "T3 2024", kwh: 0, th: 0, m3: 24, amount: 637.39 },
  { id: "w8", label: "T4 2024", kwh: 0, th: 0, m3: 19, amount: 572.72 },
  { id: "w9", label: "T1 2025", kwh: 0, th: 0, m3: 20, amount: 585.65 },
  { id: "w10", label: "T2 2025", kwh: 0, th: 0, m3: 28, amount: 756.19 },
  { id: "w11", label: "T3 2025", kwh: 0, th: 0, m3: 13, amount: 495.13 },
  { id: "w12", label: "T4 2025", kwh: 0, th: 0, m3: 27, amount: 720.9 },
];

/** Adds the past water bills a phone does not hold yet, leaving out the ones the person deleted. */
export function withWaterSeed(history: SavedBill[], removed: Record<string, number>): SavedBill[] {
  const held = new Set(history.map((b) => b.id));
  return [...history, ...WATER_SEED.filter((b) => !held.has(b.id) && !(b.id in removed))];
}

const KEY = "mfs.state.v1";

let state: AppState = {
  lang: "fr",
  profile: { name: "", clientNo: "", phone: "", email: "" },
  profileAt: 0,
  history: [...SEED, ...WATER_SEED],
  removed: {},
  syncedUser: null,
  waterSeeded: true,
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

// Told when the person changes a bill or the profile on this phone, not when synced data is applied.
const editListeners = new Set<() => void>();
const edited = () => editListeners.forEach((l) => l());
export function onLocalEdit(l: () => void) {
  editListeners.add(l);
  return () => {
    editListeners.delete(l);
  };
}

/** Resolves once the saved state has been read from the phone. */
export function whenHydrated(): Promise<void> {
  if (state.hydrated) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = subscribe(() => {
      if (!state.hydrated) return;
      stop();
      resolve();
    });
  });
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<AppState>;
    state = { ...state, ...saved };
    // A phone that saved its state before water bills existed gets the past water bills once.
    if (!saved.waterSeeded) {
      state = { ...state, history: withWaterSeed(state.history, state.removed), waterSeeded: true };
      const { hydrated: _hydrated, ...kept } = state;
      AsyncStorage.setItem(KEY, JSON.stringify(kept)).catch(() => {});
    }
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

export function setProfile(profile: Profile) {
  setState({ profile, profileAt: Date.now() });
  edited();
}

export function addBill(bill: Omit<SavedBill, "id" | "updatedAt">): SavedBill {
  const saved = { ...bill, id: newId(), updatedAt: Date.now() };
  setState({ history: [...state.history, saved] });
  edited();
  return saved;
}

export function removeBill(id: string) {
  setState({ history: state.history.filter((b) => b.id !== id), removed: { ...state.removed, [id]: Date.now() } });
  edited();
}

/** Undo of a deletion: the bills that come back count as changed now, so they win over their deletion. */
export function restoreHistory(history: SavedBill[]) {
  const held = new Set(state.history.map((b) => b.id));
  const now = Date.now();
  const removed = { ...state.removed };
  for (const b of history) delete removed[b.id];
  setState({ history: history.map((b) => (held.has(b.id) ? b : { ...b, updatedAt: now })), removed });
  edited();
}

/** "T4 2026" for today's quarter. */
export function currentQuarterLabel(now = new Date()): string {
  return `T${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
}
