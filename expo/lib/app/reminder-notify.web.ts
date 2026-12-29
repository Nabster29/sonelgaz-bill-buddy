// The browser's side of the meter reminder: a local notification shown when the app is opened and a reminder is due.
// A browser cannot deliver a notification at a future date by itself, so nothing here runs while the app is closed.
import { defineNotifications } from "@/lib/os/notifications";

export type ReminderAccess = "granted" | "denied" | "unsupported";

export const meterNotifications = defineNotifications({ meter: { label: "Rappels de relevé du compteur" } });

export const deliversWhenClosed = false;

type Shown = { showNotification(title: string, options: { body: string; icon?: string; tag?: string }): Promise<void> };
type Web = {
  Notification?: { permission: string; requestPermission(): Promise<string>; new (title: string, options: { body: string; icon?: string; tag?: string }): unknown };
  localStorage?: { getItem(key: string): string | null; setItem(key: string, value: string): void };
  navigator?: { serviceWorker?: { register(url: string): Promise<Shown>; getRegistration(url?: string): Promise<Shown | undefined>; ready: Promise<Shown> } };
};
const web = globalThis as unknown as Web;

// The worker only shows notifications (Android's Chrome accepts them from a worker alone); it caches nothing.
const WORKER = "/reminder-sw.js";

export async function askReminderAccess(): Promise<ReminderAccess> {
  if (!web.Notification) return "unsupported";
  try {
    const answer = await web.Notification.requestPermission();
    if (answer !== "granted") return "denied";
    // Absent in the preview: the notification then comes from the page itself.
    await web.navigator?.serviceWorker?.register(WORKER).catch(() => undefined);
    return "granted";
  } catch {
    return "unsupported";
  }
}

/** Shows the reminder as a system notification; false when the browser cannot, so the app shows it itself. */
export async function showReminderNow(text: string, title: string): Promise<boolean> {
  if (!web.Notification || web.Notification.permission !== "granted") return false;
  const options = { body: text, icon: "/icon-192.png", tag: "meter-reminder" };
  try {
    const worker = await web.navigator?.serviceWorker?.getRegistration(WORKER);
    if (worker) {
      await worker.showNotification(title, options);
      return true;
    }
  } catch {
    // Falls through to the page's own notification.
  }
  try {
    new web.Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

// Read from the browser's storage each time, not from this window's memory: another tab or the installed app may
// have shown the same due reminder a moment ago.
const SHOWN = "mfs.reminder.shown";

/** The last time this browser showed the reminder, in ms; 0 when it never did. */
export function lastShownAt(): number {
  try {
    return Number(web.localStorage?.getItem(SHOWN)) || 0;
  } catch {
    return 0;
  }
}

export function markShown(at: number) {
  try {
    web.localStorage?.setItem(SHOWN, String(at));
  } catch {
    // Private mode: this window still moves its own date, so it does not repeat itself.
  }
}
