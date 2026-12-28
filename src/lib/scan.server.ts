import { streamChatCompletion, streamMessage, streamResponse } from "@lovable.dev/ai-gateway";

export type ScanProvider = "gemini" | "openai" | "claude";
type Photo = { imageBase64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" };

const INVOICE_PROMPT = `You read a photo of a Sonelgaz (Algeria) electricity and gas bill.
Return only a JSON object, with no other text, of this shape:
{"kwh": number|null, "th": number|null, "printedTotal": number|null, "period": string|null}
- kwh: electricity consumption of the period in kWh.
- th: gas consumption of the period in thermies (Th).
- printedTotal: the total amount to pay printed on the bill, in DA, as a number with a dot for decimals.
- period: the billing quarter as "T1 2026" style text, when it can be read.
Use null for anything that cannot be read with confidence. Never guess.`;

const PLATE_PROMPT = `You read a photo of the rating plate or label of a household appliance.
Return only a JSON object, with no other text, of this shape:
{"watts": number|null, "name": string|null}
- watts: the rated power in watts (convert kW to W).
- name: a short name of the appliance when it can be read.
Use null for anything that cannot be read with confidence. Never guess.`;

async function askGemini(prompt: string, photo: Photo): Promise<string> {
  const stream = await streamChatCompletion({
    model: "google/gemini-3.8-flash",
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${photo.mimeType};base64,${photo.imageBase64}` } },
        ],
      },
    ],
  });
  let text = "";
  for await (const chunk of stream) text += chunk.choices?.[0]?.delta?.content ?? "";
  return text;
}

async function askOpenAI(prompt: string, photo: Photo): Promise<string> {
  const stream = await streamResponse({
    model: "openai/gpt-6.1-sol",
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text: prompt },
          { type: "input_image", image_url: `data:${photo.mimeType};base64,${photo.imageBase64}`, detail: "auto" },
        ],
      },
    ],
  });
  let text = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
    if (event.type === "response.completed") completed = true;
  }
  if (!completed) throw new Error("The reading did not complete");
  return text;
}

async function askClaude(prompt: string, photo: Photo): Promise<string> {
  const stream = await streamMessage({
    model: "anthropic/claude-sonnet-5-6",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: photo.mimeType, data: photo.imageBase64 } },
          { type: "text", text: prompt },
        ],
      },
    ],
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") text += event.delta.text;
  }
  return text;
}

/** Sends the photo to the chosen vision model and returns the JSON object it answered, or null when it gave none. */
export async function readPhoto(kind: "invoice" | "plate", photo: Photo, provider: ScanProvider = "gemini"): Promise<unknown> {
  const prompt = kind === "invoice" ? INVOICE_PROMPT : PLATE_PROMPT;
  const text =
    provider === "openai" ? await askOpenAI(prompt, photo) : provider === "claude" ? await askClaude(prompt, photo) : await askGemini(prompt, photo);
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
