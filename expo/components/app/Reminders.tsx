import { useEffect, useRef, useState } from "react";
import { AppState as PhoneState, Linking, Platform, View } from "react-native";

import { Card, QuietButton, Segmented, T } from "@/components/app/ui";
import { Toggle } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/lib/app/i18n";
import { askReminderAccess, deliversWhenClosed, lastShownAt, markShown, meterNotifications, showReminderNow, type ReminderAccess } from "@/lib/app/reminder-notify";
import { firstDue, nextShownAt, onOpening, REMINDER_DEFAULT_MONTHS, upcoming, type ReminderMonths } from "@/lib/app/reminders";
import { getState, setState, useAppState } from "@/lib/app/store";

const APP_NAME = "Facture DZ — Élec & Gaz";
// Dates handed to the phone ahead of time, so reminders keep coming while the app stays closed.
const AHEAD = 6;
// Timers cannot wait months: the date on screen is looked at again at least this often.
const RECHECK_MS = 24 * 60 * 60 * 1000;

/** Mounted once for the whole app: hands the dates to the phone, and shows a due reminder when the app is opened. */
export function ReminderSync() {
  const { t } = useI18n();
  const toast = useToast();
  const reminder = useAppState((s) => s.reminder);
  const text = t("reminderText");
  const dates = reminder?.on ? upcoming(reminder.nextAt, reminder.months, AHEAD) : [];
  meterNotifications.useSchedule(dates.map((at) => ({ id: `meter-${at}`, kind: "meter" as const, title: text, at: new Date(at) })));

  const latest = useRef({ text, toast });
  latest.current = { text, toast };
  useEffect(() => {
    const check = async () => {
      const now = Date.now();
      const due = onOpening(getState().reminder, now, { systemDelivers: deliversWhenClosed, shownAt: lastShownAt() });
      if (!due) return;
      // Moved first, so a second opening never shows the same reminder twice.
      setState({ reminder: due.moved });
      // Already shown for this date: by the phone at its date, or by another window of the app.
      if (!due.show) return;
      markShown(now);
      const shown = await showReminderNow(latest.current.text, APP_NAME);
      // A browser that cannot notify gets the reminder inside the app.
      if (!shown) latest.current.toast.show({ message: latest.current.text });
    };
    check();
    const sub = PhoneState.addEventListener("change", (s) => {
      if (s === "active") check();
    });
    return () => sub.remove();
  }, []);
  return null;
}

/** Profil's « Rappels » section: the switch, the frequency and the next date. Local to this device. */
export function RemindersSection() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const reminder = useAppState((s) => s.reminder);
  const [access, setAccess] = useState<ReminderAccess | null>(null);
  const [busy, setBusy] = useState(false);
  const on = !!reminder?.on;
  const months = reminder?.months ?? REMINDER_DEFAULT_MONTHS;

  const turn = async (next: boolean) => {
    if (!next) {
      setState({ reminder: { on: false, months, nextAt: reminder?.nextAt ?? 0 } });
      setAccess(null);
      return;
    }
    setBusy(true);
    const answer = await askReminderAccess();
    setBusy(false);
    setAccess(answer);
    // Refused on the phone: nothing could arrive, so the switch stays off and says why.
    if (answer === "denied" && deliversWhenClosed) return;
    setState({ reminder: { on: true, months, nextAt: firstDue(Date.now(), months) } });
    toast.show({ message: t("reminderOn") });
  };

  // The date on screen moves on by itself when a due date passes while the app stays open; the stored date and the
  // phone's schedule are left alone until the next opening.
  const [now, setNow] = useState(() => Date.now());
  const nextAt = on && reminder ? nextShownAt(reminder, now) : null;
  useEffect(() => {
    if (nextAt === null) return;
    const id = setTimeout(() => setNow(Date.now()), Math.min(Math.max(nextAt - Date.now(), 0) + 500, RECHECK_MS));
    const sub = PhoneState.addEventListener("change", (s) => {
      if (s === "active") setNow(Date.now());
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [nextAt, now]);

  const next = nextAt !== null ? new Date(nextAt).toLocaleDateString(lang === "ar" ? "ar-DZ" : "fr-FR", { day: "numeric", month: "long", year: "numeric" }) : null;

  return (
    <Card>
      <View className="gap-item">
        <View>
          <T className="text-[17px] font-extrabold">{t("reminders")}</T>
          <T className="text-[13px] text-muted-foreground">{t(deliversWhenClosed ? "reminderDetail" : "reminderDetailWeb")}</T>
        </View>
        <Toggle label={t("reminderToggle")} value={on} onChange={turn} disabled={busy} />
        {on ? (
          <View className="gap-stack">
            <T className="text-[13px] text-muted-foreground">{t("reminderEvery")}</T>
            <Segmented<"1" | "2" | "3">
              options={[
                { label: t("reminderMonthly"), value: "1" },
                { label: t("reminderBimonthly"), value: "2" },
                { label: t("reminderQuarterly"), value: "3" },
              ]}
              value={String(months) as "1" | "2" | "3"}
              onChange={(value) => {
                const chosen = Number(value) as ReminderMonths;
                setState({ reminder: { on: true, months: chosen, nextAt: firstDue(Date.now(), chosen) } });
              }}
            />
            {next ? <T className="text-[13px] text-muted-foreground">{t("reminderNext", { date: next })}</T> : null}
          </View>
        ) : null}
        {access === "denied" ? (
          <View className="gap-stack">
            <T className="text-[13px] text-destructive">{t(deliversWhenClosed ? "reminderDenied" : "reminderDeniedWeb")}</T>
            {Platform.OS !== "web" ? (
              <View className="flex-row">
                <QuietButton icon="gearshape" label={t("openSettings")} onPress={() => Linking.openSettings()} />
              </View>
            ) : null}
          </View>
        ) : null}
        {access === "unsupported" ? <T className="text-[13px] text-muted-foreground">{t("reminderUnsupported")}</T> : null}
      </View>
    </Card>
  );
}
