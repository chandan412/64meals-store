const crypto = require("crypto");
const j = (c, b) => ({ statusCode: c, headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  const sec = process.env.RAZORPAY_KEY_SECRET; if (!sec) return j(503, { error: "unavailable" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return j(400, { error: "bad" }); }
  const sig = crypto.createHmac("sha256", sec).update(b.order_id + "|" + b.payment_id).digest("hex");
  const ok = typeof b.signature === "string" && b.signature.length === sig.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(b.signature));
  return j(ok ? 200 : 400, { verified: ok });
};
