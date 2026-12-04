// Razorpay webhook: verifies the signature and records captured/failed payments by forwarding to the order inbox.
const crypto = require("crypto");
const https = require("https");
const ENDPOINT = "https://formspree.io/f/xojkvydz";
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "" };
  const sec = process.env.RAZORPAY_WEBHOOK_SECRET; if (!sec) return { statusCode: 503, body: "unavailable" };
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body || "";
  const sig = event.headers["x-razorpay-signature"] || "";
  const exp = crypto.createHmac("sha256", sec).update(raw).digest("hex");
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return { statusCode: 400, body: "bad signature" };
  let e; try { e = JSON.parse(raw); } catch { return { statusCode: 400, body: "bad" }; }
  if (e.event === "payment.captured" || e.event === "payment.failed") {
    const p = (e.payload && e.payload.payment && e.payload.payment.entity) || {};
    const body = JSON.stringify({ webhook_event: e.event, order_id: p.order_id, payment_id: p.id, amount_rs: (p.amount || 0) / 100, status: p.status, method: p.method, contact: p.contact, email: p.email, error: p.error_description || "" });
    await new Promise((res) => { const r = https.request(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", "Content-Length": Buffer.byteLength(body) } }, (x) => { x.resume(); x.on("end", res); }); r.on("error", res); r.write(body); r.end(); });
  }
  return { statusCode: 200, body: "ok" };
};
