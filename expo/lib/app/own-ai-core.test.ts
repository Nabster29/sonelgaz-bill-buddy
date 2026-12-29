import { describe, expect, test } from "bun:test";

import { answerText, buildCall, chatUrl, invoiceFrom, OwnAiError, ownAiReady, readInvoiceWithOwnAi, refusalText, testOwnAi, type OwnAi } from "./own-ai-core";

const base: OwnAi = { provider: "gemini", apiKey: "", model: "", endpoint: "" };
const photo = { imageBase64: "AAAA", mimeType: "image/jpeg" as const };

describe("own AI", () => {
  test("without a key the scan stays on the app's own AI; with a key it uses the person's", () => {
    expect(ownAiReady(base)).toBe(false);
    expect(ownAiReady({ ...base, apiKey: "  " })).toBe(false);
    expect(ownAiReady({ ...base, apiKey: "k" })).toBe(true);
    expect(ownAiReady({ ...base, provider: "custom", apiKey: "k" })).toBe(false);
    expect(ownAiReady({ ...base, provider: "custom", endpoint: "https://ai.example/v1", model: "m" })).toBe(true);
  });

  test("each provider has a default model", () => {
    expect((buildCall({ ...base, apiKey: "k" }, "p").url)).toContain("/models/gemini-2.0-flash:generateContent");
    expect((buildCall({ ...base, provider: "openai", apiKey: "k" }, "p").body as { model: string }).model).toBe("gpt-4o-mini");
    expect((buildCall({ ...base, provider: "claude", apiKey: "k" }, "p").body as { model: string }).model).toBe("claude-3-5-sonnet-latest");
  });

  test("the key goes only to the chosen provider, in a header and never in the address", () => {
    for (const provider of ["gemini", "openai", "claude"] as const) {
      const call = buildCall({ ...base, provider, apiKey: "SECRET" }, "p", photo);
      expect(call.url).not.toContain("SECRET");
      expect(JSON.stringify(call.body)).not.toContain("SECRET");
      expect(Object.values(call.headers).join(" ")).toContain("SECRET");
    }
    expect(new URL(buildCall({ ...base, provider: "openai", apiKey: "k" }, "p").url).host).toBe("api.openai.com");
    expect(new URL(buildCall({ ...base, provider: "claude", apiKey: "k" }, "p").url).host).toBe("api.anthropic.com");
    expect(new URL(buildCall({ ...base, apiKey: "k" }, "p").url).host).toBe("generativelanguage.googleapis.com");
  });

  test("a custom address is completed with the chat path", () => {
    expect(chatUrl("https://ai.example/v1/")).toBe("https://ai.example/v1/chat/completions");
    expect(chatUrl("https://ai.example/v1/chat/completions")).toBe("https://ai.example/v1/chat/completions");
    expect(chatUrl("ai.example")).toBeNull();
  });

  test("answers are read in each provider's format", () => {
    expect(answerText("gemini", { candidates: [{ content: { parts: [{ text: "a" }, { text: "b" }] } }] })).toBe("ab");
    expect(answerText("claude", { content: [{ type: "text", text: "ok" }] })).toBe("ok");
    expect(answerText("openai", { choices: [{ message: { content: "ok" } }] })).toBe("ok");
    expect(answerText("custom", {})).toBe("");
  });

  test("a bill answer keeps only readable figures", () => {
    expect(invoiceFrom('```json\n{"kwh": 513, "th": 405, "printedTotal": 3000.93, "period": "T1 2026"}\n```')).toEqual({
      kwh: 513,
      th: 405,
      printedTotal: 3000.93,
      period: "T1 2026",
    });
    expect(invoiceFrom("sorry")).toEqual({ kwh: null, th: null, printedTotal: null, period: null });
    expect(invoiceFrom('{"kwh":"513"}').kwh).toBeNull();
  });

  test("the test reports OK, the provider's error, or an unreachable service", async () => {
    const config = { ...base, provider: "openai" as const, apiKey: "k" };
    await testOwnAi(config, async () => ({ ok: true, status: 200, text: async () => '{"choices":[{"message":{"content":"OK"}}]}' }));
    const refused = await testOwnAi(config, async () => ({ ok: false, status: 401, text: async () => '{"error":{"message":"Incorrect API key"}}' })).catch((e) => e);
    expect(refused).toBeInstanceOf(OwnAiError);
    expect(refused.kind).toBe("refused");
    expect(refused.detail).toBe("401 · Incorrect API key");
    const down = await testOwnAi(config, async () => {
      throw new Error("network");
    }).catch((e) => e);
    expect(down.kind).toBe("unreachable");
    expect(refusalText(500, "")).toBe("500");
  });

  test("a photo is read through the person's own service", async () => {
    let sent = "";
    const reading = await readInvoiceWithOwnAi({ ...base, provider: "custom", endpoint: "https://ai.example/v1", model: "m" }, photo, async (url, init) => {
      sent = `${url} ${init.body}`;
      return { ok: true, status: 200, text: async () => '{"choices":[{"message":{"content":"{\\"kwh\\":540,\\"th\\":6138,\\"printedTotal\\":null,\\"period\\":null}"}}]}' };
    });
    expect(sent).toContain("https://ai.example/v1/chat/completions");
    expect(sent).toContain("data:image/jpeg;base64,AAAA");
    expect(reading.kwh).toBe(540);
    expect(reading.th).toBe(6138);
  });
});

import { waterFrom } from "./own-ai-core";

test("a water bill answer gives the m3, the printed total and the period", () => {
  expect(waterFrom('```json\n{"m3": 40, "printedTotal": 1191.65, "period": "T1 2026"}\n```')).toEqual({ m3: 40, printedTotal: 1191.65, period: "T1 2026" });
  expect(waterFrom("no figures")).toEqual({ m3: null, printedTotal: null, period: null });
});
