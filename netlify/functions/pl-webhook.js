// Pine Labs webhook: verifies webhook-signature (HMAC-SHA256 over id.timestamp.rawBody)
// and emails a payment note to the merchant through Formspree.
const crypto = require("crypto");
const FORM = "https://formspree.io/f/xojkvydz";
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "method" };
  const sec = process.env.PINELABS_CLIENT_SECRET; if (!sec) return { statusCode: 503, body: "unavailable" };
  const h = {}; for (const k in event.headers || {}) h[k.toLowerCase()] = event.headers[k];
  const id = h["webhook-id"], ts = h["webhook-timestamp"], sig = h["webhook-signature"];
  const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "");
  if (!id || !ts || !sig) return { statusCode: 400, body: "bad" };
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 600) return { statusCode: 400, body: "stale" };
  const want = crypto.createHmac("sha256", Buffer.from(sec, "utf8")).update(id + "." + ts + "." + raw).digest("base64");
  const ok = String(sig).split(/\s+/).some((p) => { const v = p.replace(/^v1,/, ""); const a = Buffer.from(v), b = Buffer.from(want); return a.length === b.length && crypto.timingSafeEqual(a, b); });
  if (!ok) return { statusCode: 401, body: "signature" };
  let p = {}; try { p = JSON.parse(raw); } catch {}
  const d = p.data || p.payload || {};
  const ev = p.event_type || p.event || "";
  if (/ORDER_PROCESSED|PAYMENT_FAILED|ORDER_FAILED|ORDER_CANCELLED/.test(ev)) {
    try { await fetch(FORM, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ order_id: d.merchant_order_reference || "", pine_order_id: d.order_id || "", payment: "online (Pine Labs webhook)", payment_event: ev, payment_status: d.status || "", amount_paise: d.order_amount && d.order_amount.value, note: "Pine Labs webhook confirmation" }) }); } catch (e) { console.log("formspree fail"); }
  }
  return { statusCode: 200, body: "ok" };
};
