import { GatewayError } from "@lovable.dev/ai-gateway";
import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { InvoiceReading, ScanPhoto } from "@/lib/api-schemas/scan";
import { readPhoto } from "@/lib/scan.server";

const EMPTY = { kwh: null, th: null, printedTotal: null, period: null };

export const Route = createFileRoute("/api/public/scan-invoice")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "scanInvoice",
        summary: "Reads the consumption and the printed total from a photo of a bill. Signed-in users only.",
        input: ScanPhoto,
        output: InvoiceReading,
        handler: async ({ input }) => {
          try {
            const parsed = InvoiceReading.safeParse(await readPhoto("invoice", input, input.provider));
            return parsed.success ? parsed.data : EMPTY;
          } catch (error) {
            if (error instanceof GatewayError) {
              console.error("scanInvoice gateway error", error.code, error.httpStatus, error.ids);
              throw apiError(error.httpStatus === 402 || error.httpStatus === 429 ? error.httpStatus : 502, "The photo could not be read");
            }
            throw error;
          }
        },
      }),
    ),
  },
});
