import { useState } from "react";
import { View } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { deleteAccount } from "@/lib/api.gen";
import { authProblem } from "@/lib/app/auth-errors";
import { useI18n } from "@/lib/app/i18n";
import { ltr } from "@/lib/app/billing";
import { forgetSyncedAccount, syncNow, useSyncStatus } from "@/lib/app/sync";
import { signIn, signOut, signUp, useSession } from "@/lib/supabase-auth";

import { Field, Card, PrimaryButton, QuietButton, T } from "./ui";

/** The optional online account: sign in or create one, sign out, or delete it for good. */
export function Account() {
  const { t } = useI18n();
  const toast = useToast();
  const { session, loading } = useSession();
  const sync = useSyncStatus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const submit = async (mode: "in" | "up") => {
    if (password.length < 8) return setNote(t("passwordShort"));
    setBusy(true);
    setNote(null);
    try {
      if (mode === "in") await signIn(email.trim(), password);
      else {
        await signUp(email.trim(), password);
        setNote(t("checkEmail"));
      }
      setPassword("");
    } catch (error) {
      setNote(t(authProblem(mode, error)));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteAccount();
      forgetSyncedAccount();
      await signOut();
      setConfirming(false);
      toast.show({ message: t("accountDeleted") });
    } catch {
      toast.show({ message: t("deleteFailed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <View className="gap-item" testID="account">
        <View>
          <T className="text-[17px] font-extrabold">{t("account")}</T>
          <T className="text-[13px] text-muted-foreground">{t("accountDetail")}</T>
        </View>
        {loading ? (
          <View className="h-[48px] rounded-control bg-muted" />
        ) : session ? (
          <>
            <T>{t("signedInAs", { e: ltr(session.user.email ?? "") })}</T>
            <View className="gap-stack" testID="sync">
              <T className={sync === "failed" ? "text-[13px] font-semibold text-warn" : "text-[13px] text-muted-foreground"}>
                {t(sync === "failed" ? "syncFailed" : sync === "ok" ? "syncOk" : "syncing")}
              </T>
              {sync === "ok" || sync === "failed" ? (
                <View className="flex-row">
                  <QuietButton icon="arrow.triangle.2.circlepath" label={t(sync === "failed" ? "retry" : "syncNow")} onPress={() => void syncNow()} />
                </View>
              ) : null}
            </View>
            <View className="flex-row">
              <QuietButton icon="rectangle.portrait.and.arrow.right" label={t("signOut")} onPress={() => void signOut()} />
            </View>
            {confirming ? (
              <View className="gap-stack">
                <T className="text-[13px] text-muted-foreground">{t("deleteDetail")}</T>
                <View className="flex-row gap-item">
                  <QuietButton label={t("cancel")} onPress={() => setConfirming(false)} />
                  <QuietButton label={t("deleteConfirm")} onPress={() => (busy ? undefined : void remove())} destructive />
                </View>
              </View>
            ) : (
              <View className="flex-row">
                <QuietButton icon="trash" label={t("deleteAccount")} onPress={() => setConfirming(true)} destructive />
              </View>
            )}
          </>
        ) : (
          <>
            <Field label={t("email")} value={email} onChangeText={setEmail} keyboard="email-address" />
            <Field label={t("password")} value={password} onChangeText={setPassword} keyboard="default" secure />
            {note ? <T className="text-[13px] font-semibold text-warn">{note}</T> : null}
            <PrimaryButton label={t("signIn")} onPress={() => void submit("in")} disabled={busy || !email.includes("@")} />
            <View className="flex-row">
              <QuietButton label={t("signUp")} onPress={() => (busy || !email.includes("@") ? undefined : void submit("up"))} />
            </View>
          </>
        )}
      </View>
    </Card>
  );
}
