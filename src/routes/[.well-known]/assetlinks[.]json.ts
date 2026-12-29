import { createFileRoute } from "@tanstack/react-router";

const ASSETLINKS = [
  {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "app.lovable.sonelgaz_bill_buddy.twa",
      sha256_cert_fingerprints: [
        "66:B7:00:50:C8:9B:D6:28:4E:8C:AB:15:C7:C8:16:BF:48:CD:68:8A:FC:A5:BF:60:FC:FC:74:5E:5E:D2:05:FB",
      ],
    },
  },
];

export const Route = createFileRoute("/.well-known/assetlinks.json")({
  server: {
    handlers: {
      GET: () =>
        new Response(JSON.stringify(ASSETLINKS, null, 2), {
          headers: { "content-type": "application/json" },
        }),
    },
  },
});
