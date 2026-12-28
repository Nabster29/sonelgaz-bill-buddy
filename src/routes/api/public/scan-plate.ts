import { GatewayError } from "@lovable.dev/ai-gateway";
import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { PlateReading, ScanPhoto } from "@/lib/api-schemas/scan";
import { readPhoto } from "@/lib/scan.server";

export const Route = createFileRoute("/api/public/scan-plate")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "scanPlate",
        summary: "Reads the rated power from a photo of an appliance's plate. Signed-in users only.",
        input: ScanPhoto,
        output: PlateReading,
        handler: async ({ input }) => {
          try {
            const parsed = PlateReading.safeParse(await readPhoto("plate", input, input.provider));
            return parsed.success ? parsed.data : { watts: null, name: null };
          } catch (error) {
            if (error instanceof GatewayError) {
              console.error("scanPlate gateway error", error.code, error.httpStatus, error.ids);
              throw apiError(error.httpStatus === 402 || error.httpStatus === 429 ? error.httpStatus : 502, "The photo could not be read");
            }
            throw error;
          }
        },
      }),
    ),
  },
});
