import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Card, Field, PrimaryButton, QuietButton, T, Well } from "@/components/app/ui";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/lib/app/i18n";
import { clearOwnAi, ownAiProblem, saveOwnAi, useOwnAi } from "@/lib/app/own-ai";
import { DEFAULT_MODELS, ownAiReady, testOwnAi, type OwnAi, type OwnProvider } from "@/lib/app/own-ai-core";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const PROVIDERS: OwnProvider[] = ["gemini", "openai", "claude", "custom"];
const NAMES: Record<Exclude<OwnProvider, "custom">, string> = { gemini: "Google Gemini", openai: "OpenAI", claude: "Claude (Anthropic)" };

type Test = { kind: "idle" } | { kind: "busy" } | { kind: "ok" } | { kind: "failed"; message: string };

/** Profil's section where a person sets the AI the scan calls: provider, key, model, and a connection test. */
export function OwnAiSection() {
  const { loaded, config } = useOwnAi();
  // The form starts from what the phone holds, so it waits for it.
  return loaded ? <OwnAiForm saved={config} /> : null;
}

function OwnAiForm({ saved }: { saved: OwnAi }) {
  const c = useThemeColors();
  const { t } = useI18n();
  const toast = useToast();
  const [draft, setDraft] = useState<OwnAi>(saved);
  const [test, setTest] = useState<Test>({ kind: "idle" });
  const name = (p: OwnProvider) => (p === "custom" ? t("aiCustom") : NAMES[p]);
  const change = (next: Partial<OwnAi>) => {
    setDraft({ ...draft, ...next });
    setTest({ kind: "idle" });
  };
  const choose = (provider: OwnProvider) => {
    if (provider === draft.provider) return;
    tick();
    // The model follows the provider unless the person typed one of their own.
    const typed = draft.model.trim() !== "" && draft.model !== DEFAULT_MODELS[draft.provider];
    change({ provider, model: typed ? draft.model : DEFAULT_MODELS[provider] });
  };
  const ready = ownAiReady(draft);
  const active = ownAiReady(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const run = async () => {
    if (test.kind === "busy") return;
    setTest({ kind: "busy" });
    try {
      await testOwnAi(draft);
      setTest({ kind: "ok" });
    } catch (error) {
      setTest({ kind: "failed", message: ownAiProblem(t, error) });
    }
  };

  return (
    <Card>
      <View className="gap-item" testID="own-ai">
        <View>
          <T className="text-[17px] font-extrabold">{t("aiTitle")}</T>
          <T className="text-[13px] text-muted-foreground">{t("aiDetail")}</T>
        </View>

        <View className="gap-inline">
          <T className="text-[13px] font-semibold text-muted-foreground">{t("aiProvider")}</T>
          <Well className="px-3 py-1">
            <View accessibilityRole="radiogroup" accessibilityLabel={t("aiProvider")}>
              {PROVIDERS.map((p) => {
                const selected = p === draft.provider;
                return (
                  <Pressable
                    key={p}
                    accessibilityRole="radio"
                    accessibilityLabel={name(p)}
                    accessibilityState={{ checked: selected }}
                    aria-checked={selected}
                    onPress={() => choose(p)}
                    className="min-h-[44px] flex-row items-center gap-stack active:opacity-70"
                  >
                    <T className={selected ? "flex-1 text-[15px] font-bold" : "flex-1 text-[15px] text-muted-foreground"}>{name(p)}</T>
                    {selected ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Well>
        </View>

        {draft.provider === "custom" ? (
          <View className="gap-inline">
            <Field label={t("aiEndpoint")} value={draft.endpoint} onChangeText={(endpoint) => change({ endpoint })} keyboard="url" placeholder="https://…/v1" />
            <T className="text-[13px] text-muted-foreground">{t("aiEndpointHint")}</T>
          </View>
        ) : null}
        <Field label={t("aiKey")} value={draft.apiKey} onChangeText={(apiKey) => change({ apiKey: apiKey.trim() })} keyboard="code" secure />
        <Field
          label={t("aiModelName")}
          value={draft.model}
          onChangeText={(model) => change({ model })}
          keyboard="code"
          placeholder={DEFAULT_MODELS[draft.provider] || undefined}
        />

        {test.kind !== "idle" ? (
          <Well className="min-h-[44px] flex-row items-center gap-stack px-3 py-2">
            {test.kind === "busy" ? null : (
              <SymbolView
                {...symbolProps(test.kind === "ok" ? "checkmark.circle.fill" : "exclamationmark.triangle.fill")}
                size={18}
                tintColor={test.kind === "ok" ? c.primary : c.warn}
              />
            )}
            <T className="flex-1 text-[13px]" testID="own-ai-test">
              {test.kind === "busy" ? t("aiTesting") : test.kind === "ok" ? t("aiTestOk") : test.message}
            </T>
          </Well>
        ) : null}

        <View className="flex-row">
          <QuietButton icon="bolt.fill" label={t("aiTest")} onPress={() => (ready ? void run() : toast.show({ message: t("aiIncomplete") }))} />
        </View>
        <PrimaryButton
          label={t("aiSave")}
          disabled={!ready || !dirty}
          onPress={async () => {
            await saveOwnAi({ ...draft, model: draft.model.trim(), endpoint: draft.endpoint.trim() });
            toast.show({ message: t("aiSaved") });
          }}
        />
        {active ? (
          <View className="flex-row">
            <QuietButton
              icon="trash"
              destructive
              label={t("aiRemove")}
              onPress={async () => {
                const before = saved;
                await clearOwnAi();
                setDraft({ ...before, apiKey: "" });
                setTest({ kind: "idle" });
                toast.show({ message: t("aiRemoved"), action: { label: t("undo"), onPress: () => void saveOwnAi(before).then(() => setDraft(before)) } });
              }}
            />
          </View>
        ) : null}

        <T className="text-[13px] text-muted-foreground">{active ? t("aiUsingOwn", { n: name(saved.provider) }) : t("aiUsingNone")}</T>
        <T className="text-[13px] text-muted-foreground">{t("aiKeyStays")}</T>
      </View>
    </Card>
  );
}
