import { createFileRoute } from "@tanstack/react-router";

import { isPhoneWebPath, notFoundResponse, phoneWebResponse } from "@/lib/phone-web.server";

// The phone app's other screens (/scan, /profil, ...) answer with the same page, so a reload or a
// shared link opens the right screen; any other unknown address is a 404.
export const Route = createFileRoute("/$")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        isPhoneWebPath(new URL(request.url).pathname) ? phoneWebResponse() : notFoundResponse(),
    },
  },
});
