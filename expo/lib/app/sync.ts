import { useEffect, useSyncExternalStore } from "react";
import { AppState as PhoneState } from "react-native";

import { syncData } from "@/lib/api.gen";
import { useSession } from "@/lib/supabase-auth";

import { getState, onLocalEdit, setState, whenHydrated } from "./store";
import { fromRecords, mergeBills, mergeProfile, toRecords, type ProfileRecord } from "./sync-merge";

export type SyncStatus = "off" | "syncing" | "ok" | "failed";

let status: SyncStatus = "off";
const listeners = new Set<() => void>();
const setStatus = (next: SyncStatus) => {
  status = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, () => status, () => status);
}

const BLANK: ProfileRecord = { name: "", clientNo: "", phone: "", email: "", updatedAt: 0 };
const iso = (ms: number) => new Date(ms).toISOString();

let user: string | null = null;
let running = false;
let again = false;

/** Sends this phone's bills and profile to the signed-in account and takes back the merged result. */
export async function syncNow(): Promise<void> {
  const userId = user;
  if (!userId) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  setStatus("syncing");
  try {
    await whenHydrated();
    const before = getState();
    // Data last synced with another account stays with that account: this one starts from its own.
    const other = before.syncedUser !== null && before.syncedUser !== userId;
    const sentProfile: ProfileRecord = other ? BLANK : { ...before.profile, updatedAt: before.profileAt };
    const sentBills = other ? [] : toRecords(before.history, before.removed);
    const answer = await syncData({
      profile: { ...sentProfile, updatedAt: iso(sentProfile.updatedAt) },
      bills: sentBills.map((b) => ({ ...b, updatedAt: iso(b.updatedAt) })),
    });
    if (user !== userId) return;
    const remoteProfile = { ...answer.profile, updatedAt: Date.parse(answer.profile.updatedAt) };
    const remoteBills = answer.bills.map((b) => ({ ...b, updatedAt: Date.parse(b.updatedAt) }));
    // The person may have changed something while the request was on its way: merge once more.
    const now = getState();
    const { updatedAt: profileAt, ...profile } = other ? remoteProfile : mergeProfile(remoteProfile, { ...now.profile, updatedAt: now.profileAt });
    const merged = other ? remoteBills : mergeBills(remoteBills, toRecords(now.history, now.removed));
    setState({ profile, profileAt, ...fromRecords(merged, now.history.map((b) => b.id)), syncedUser: userId });
    setStatus("ok");
  } catch {
    if (user === userId) setStatus("failed");
  } finally {
    running = false;
    if (again) {
      again = false;
      void syncNow();
    }
  }
}

/** After the account is deleted, the phone's data belongs to no account and stays usable. */
export function forgetSyncedAccount() {
  setState({ syncedUser: null });
}

/** Mounted once: syncs on sign-in, when the app comes back to the front, and shortly after each change. */
export function useAccountSync() {
  const { session } = useSession();
  const userId = session?.user.id ?? null;

  useEffect(() => {
    user = userId;
    if (!userId) {
      setStatus("off");
      return;
    }
    void syncNow();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopEdits = onLocalEdit(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void syncNow(), 1200);
    });
    const front = PhoneState.addEventListener("change", (next) => {
      if (next === "active") void syncNow();
    });
    return () => {
      if (timer) clearTimeout(timer);
      stopEdits();
      front.remove();
    };
  }, [userId]);
}
