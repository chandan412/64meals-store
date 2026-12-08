// Server-side proxy for the InstantBot PayU checkout flag (InstantBot SaaS subscriptions only).
// ADMIN_KEY and INSTANTBOT_OPS_TOKEN come from Netlify env vars only (never in this public repo).
const crypto = require("crypto");
const j = (c, b) => ({ statusCode: c, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(b) });
const ok = (k) => {
  const want = process.env.ADMIN_KEY || "";
  if (!want || !k) return false;
  const a = Buffer.from(String(k)), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
exports.handler = async (event) => {
  if (!ok(event.headers["x-admin-key"])) return j(403, { error: "forbidden" });
  const opsToken = process.env.INSTANTBOT_OPS_TOKEN || "";
  if (!opsToken) return j(503, { error: "unconfigured" });
  const url = "https://instantbot.in/api/billing/payu-flag";
  try {
    if (event.httpMethod === "GET") {
      const r = await fetch(url, { headers: { Authorization: "Bearer " + opsToken } });
      return j(r.status, await r.json().catch(() => ({ error: "bad_response" })));
    }
    if (event.httpMethod === "POST") {
      const r = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + opsToken, "Content-Type": "application/json" }, body: event.body || "{}" });
      return j(r.status, await r.json().catch(() => ({ error: "bad_response" })));
    }
    return j(405, { error: "method" });
  } catch (e) { return j(502, { error: "unreachable" }); }
};
