// Shows the meter-reading reminder as a system notification (Android's Chrome only accepts them from a worker).
// It has no fetch handler and caches nothing: pages always load from the network as before.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => (open.length ? open[0].focus() : self.clients.openWindow("/"))),
  );
});
