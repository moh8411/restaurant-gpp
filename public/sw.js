// Navigation fallback only. No authenticated pages, reports or API data are stored.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.mode !== "navigate" ||
    new URL(request.url).origin !== self.location.origin
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GPP Restaurant</title><body style="background:#10253b;color:white;font:16px/1.6 system-ui;padding:12vmin"><h1>GPP Restaurant</h1><p>You are offline. Reconnect to view or save records.</p><a style="color:#ffca70" href="">Try again</a></body></html>',
          {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          },
        ),
    ),
  );
});
