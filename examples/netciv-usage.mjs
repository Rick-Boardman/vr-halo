import { createUsageSession } from "../src/usage-session.js";
// NetCiv example transport; local copies, other sites and frames never send.
export function createNetCivExampleUsage(app, view = window) {
  const allowed = new Set(["https://dev.netciv.com", "https://netciv.com", "https://www.netciv.com"]);
  const path = view.location.pathname;
  if (view.top !== view || !allowed.has(view.location.origin) ||
      (path !== `/${app}/` && path !== `/${app}/index.html`)) return null;
  let stopped = false;
  const session = createUsageSession({
    app, document: view.document, mode: "flat", idleMs: 60_000,
    async send(record) {
      if (stopped) return;
      const response = await view.fetch("/api/usage/events", {
        method: "POST", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record), keepalive: true,
      });
      if ([404, 410].includes(response.status)) {
        stopped = true;
        session.dispose();
      } else if (response.status !== 204) throw new Error("Usage event rejected");
    },
  });
  return session;
}
