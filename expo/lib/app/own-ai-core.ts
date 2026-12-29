// The person's own AI for the scan: which service to call, how to ask it, and how to read its answer.
// No React Native imports, so the rules stay testable. The key only ever goes to the chosen service.

export type OwnProvider = "gemini" | "openai" | "claude" | "custom";
export type OwnAi = { provider: OwnProvider; apiKey: string; model: string; endpoint: string };
export type OwnPhoto = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };

export const DEFAULT_MODELS: Record<OwnProvider, string> = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  claude: "claude-3-5-sonnet-latest",
  custom: "",
};

export const EMPTY_OWN_AI: OwnAi = { provider: "gemini", apiKey: "", model: DEFAULT_MODELS.gemini, endpoint: "" };

const TIMEOUT_MS = 45_000;

export const INVOICE_PROMPT = `You read a photo of a Sonelgaz (Algeria) electricity and gas bill.
Return only a JSON object, with no other text, of this shape:
{"kwh": number|null, "th": number|null, "printedTotal": number|null, "period": string|null}
- kwh: electricity consumption of the period in kWh.
- th: gas consumption of the period in thermies (Th).
- printedTotal: the total amount to pay printed on the bill, in DA, as a number with a dot for decimals.
- period: the billing quarter as "T1 2026" style text, when it can be read.
Use null for anything that cannot be read with confidence. Never guess.`;

export const WATER_PROMPT = `You read a photo of a water bill from Algeria (ADE, Algérienne des Eaux, or SEAAL).
Return only a JSON object, with no other text, of this shape:
{"m3": number|null, "printedTotal": number|null, "period": string|null}
- m3: water consumption of the period in cubic metres (new index minus old index).
- printedTotal: the total amount to pay printed on the bill, in DA, as a number with a dot for decimals.
- period: the billing quarter as "T1 2026" style text, when it can be read.
Use null for anything that cannot be read with confidence. Never guess.`;

export const PLATE_PROMPT = `You read a photo of the rating plate or label of a household appliance.
Return only a JSON object, with no other text, of this shape:
{"watts": number|null, "name": string|null}
- watts: the rated power in watts (convert kW to W).
- name: a short name of the appliance when it can be read.
Use null for anything that cannot be read with confidence. Never guess.`;

/** Asks for saving advice on the bills listed in `history`, answered in the app's language. */
export function advicePrompt(lang: "fr" | "ar", history: string): string {
  return `You advise an Algerian household on saving electricity, gas and water. Their quarterly bills, oldest first:
${history}
Prices rise by tier per quarter: electricity above 125 kWh and again above 250 kWh; gas above 1125 Th and again above 2500 Th; water above 25 m3.
Give 3 to 5 short, concrete tips that use their own figures (seasons, peaks, tiers). Plain text, no markdown, one tip per line, at most 150 words.
Answer in ${lang === "ar" ? "Arabic" : "French"}.`;
}

const TEST_PROMPT = "Reply with the single word OK.";

export function modelOf(config: OwnAi): string {
  return config.model.trim() || DEFAULT_MODELS[config.provider];
}

/** The address a custom service is called at: the typed one, completed with the chat path when it stops at the base. */
export function chatUrl(endpoint: string): string | null {
  const typed = endpoint.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/i.test(typed)) return null;
  return /\/chat\/completions$/i.test(typed) ? typed : `${typed}/chat/completions`;
}

/** True when the scan should use the person's own AI: a key for a known service, or an address and a model for a custom one. */
export function ownAiReady(config: OwnAi): boolean {
  if (config.provider === "custom") return chatUrl(config.endpoint) !== null && config.model.trim() !== "";
  return config.apiKey.trim() !== "";
}

type Call = { url: string; headers: Record<string, string>; body: unknown };

export function buildCall(config: OwnAi, prompt: string, photo?: OwnPhoto): Call {
  const key = config.apiKey.trim();
  const model = modelOf(config);
  if (config.provider === "gemini") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { "x-goog-api-key": key },
      body: {
        contents: [{ parts: [{ text: prompt }, ...(photo ? [{ inline_data: { mime_type: photo.mimeType, data: photo.imageBase64 } }] : [])] }],
      },
    };
  }
  if (config.provider === "claude") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: {
        model,
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              ...(photo ? [{ type: "image", source: { type: "base64", media_type: photo.mimeType, data: photo.imageBase64 } }] : []),
              { type: "text", text: prompt },
            ],
          },
        ],
      },
    };
  }
  return {
    url: config.provider === "openai" ? "https://api.openai.com/v1/chat/completions" : (chatUrl(config.endpoint) ?? ""),
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: {
      model,
      messages: [
        {
          role: "user",
          content: photo
            ? [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: `data:${photo.mimeType};base64,${photo.imageBase64}` } },
              ]
            : prompt,
        },
      ],
    },
  };
}

type Json = Record<string, unknown>;
const asObject = (value: unknown): Json | null => (value && typeof value === "object" ? (value as Json) : null);
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const textsOf = (parts: unknown): string =>
  asList(parts)
    .map((part) => asObject(part)?.["text"])
    .filter((text): text is string => typeof text === "string")
    .join("");

/** The text a service answered, whatever its answer format. */
export function answerText(provider: OwnProvider, json: unknown): string {
  const root = asObject(json);
  if (!root) return "";
  if (provider === "gemini") return textsOf(asObject(asObject(asList(root["candidates"])[0])?.["content"])?.["parts"]);
  if (provider === "claude") return textsOf(root["content"]);
  const content = asObject(asObject(asList(root["choices"])[0])?.["message"])?.["content"];
  return typeof content === "string" ? content : textsOf(content);
}

/** The service's own words for a refusal, with its status code, short enough to show. */
export function refusalText(status: number, body: string): string {
  let message = body;
  try {
    const root = asObject(JSON.parse(body));
    const error = root?.["error"];
    const inner = asObject(error)?.["message"] ?? (typeof error === "string" ? error : undefined) ?? root?.["message"];
    if (typeof inner === "string") message = inner;
  } catch {
    // Not JSON: the raw text is the message.
  }
  const short = message.replace(/\s+/g, " ").trim().slice(0, 200);
  return short ? `${status} · ${short}` : String(status);
}

export class OwnAiError extends Error {
  constructor(
    public kind: "unreachable" | "refused" | "empty",
    public detail = "",
  ) {
    super(kind);
  }
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}>;

async function ask(config: OwnAi, prompt: string, photo: OwnPhoto | undefined, send: Fetch): Promise<string> {
  const call = buildCall(config, prompt, photo);
  if (!call.url) throw new OwnAiError("unreachable");
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let status: number;
  let ok: boolean;
  let body: string;
  try {
    const response = await send(call.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...call.headers },
      body: JSON.stringify(call.body),
      signal: abort.signal,
    });
    status = response.status;
    ok = response.ok;
    body = await response.text();
  } catch {
    throw new OwnAiError("unreachable");
  } finally {
    clearTimeout(timer);
  }
  if (!ok) throw new OwnAiError("refused", refusalText(status, body));
  let json: unknown = null;
  try {
    json = JSON.parse(body);
  } catch {
    throw new OwnAiError("empty");
  }
  const text = answerText(config.provider, json);
  if (!text.trim()) throw new OwnAiError("empty");
  return text;
}

function jsonIn(text: string): Json | null {
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return null;
  try {
    return asObject(JSON.parse(match[0]));
  } catch {
    return null;
  }
}
const numberOrNull = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const stringOrNull = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

export type InvoiceReading = { kwh: number | null; th: number | null; printedTotal: number | null; period: string | null };
export type WaterReading = { m3: number | null; printedTotal: number | null; period: string | null };
export type PlateReading = { watts: number | null; name: string | null };

export function invoiceFrom(text: string): InvoiceReading {
  const o = jsonIn(text) ?? {};
  return { kwh: numberOrNull(o["kwh"]), th: numberOrNull(o["th"]), printedTotal: numberOrNull(o["printedTotal"]), period: stringOrNull(o["period"]) };
}

export function waterFrom(text: string): WaterReading {
  const o = jsonIn(text) ?? {};
  return { m3: numberOrNull(o["m3"]), printedTotal: numberOrNull(o["printedTotal"]), period: stringOrNull(o["period"]) };
}

export function plateFrom(text: string): PlateReading {
  const o = jsonIn(text) ?? {};
  return { watts: numberOrNull(o["watts"]), name: stringOrNull(o["name"]) };
}

const defaultSend: Fetch = (url, init) => fetch(url, init);

export async function readInvoiceWithOwnAi(config: OwnAi, photo: OwnPhoto, send: Fetch = defaultSend): Promise<InvoiceReading> {
  return invoiceFrom(await ask(config, INVOICE_PROMPT, photo, send));
}

export async function readWaterInvoiceWithOwnAi(config: OwnAi, photo: OwnPhoto, send: Fetch = defaultSend): Promise<WaterReading> {
  return waterFrom(await ask(config, WATER_PROMPT, photo, send));
}

export async function readPlateWithOwnAi(config: OwnAi, photo: OwnPhoto, send: Fetch = defaultSend): Promise<PlateReading> {
  return plateFrom(await ask(config, PLATE_PROMPT, photo, send));
}

/** Sends the advice request (text only) and returns the service's answer. */
export async function adviseWithOwnAi(config: OwnAi, prompt: string, send: Fetch = defaultSend): Promise<string> {
  return (await ask(config, prompt, undefined, send)).trim();
}

/** Sends a tiny text-only request: resolves when the service answers, throws an OwnAiError otherwise. */
export async function testOwnAi(config: OwnAi, send: Fetch = defaultSend): Promise<void> {
  await ask(config, TEST_PROMPT, undefined, send);
}
