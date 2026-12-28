import { z } from "zod/v4";

// A photo as base64, capped near 6 MB so one call cannot carry an oversized upload.
export const ScanPhoto = z.object({
  imageBase64: z.string().min(100).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  provider: z.enum(["gemini", "openai", "claude"]).optional(),
});

export const InvoiceReading = z.object({
  kwh: z.number().nullable(),
  th: z.number().nullable(),
  printedTotal: z.number().nullable(),
  period: z.string().nullable(),
});

export const PlateReading = z.object({
  watts: z.number().nullable(),
  name: z.string().nullable(),
});
