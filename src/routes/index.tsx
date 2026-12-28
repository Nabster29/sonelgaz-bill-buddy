import { createFileRoute } from "@tanstack/react-router";

import { phoneWebResponse } from "@/lib/phone-web.server";

// The published address opens the phone app's browser version (see src/lib/phone-web.server.ts).
export const Route = createFileRoute("/")({
  server: {
    handlers: {
      GET: async () => phoneWebResponse(),
    },
  },
});
