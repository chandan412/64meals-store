// Server-to-server payment notification from Paytm.
// The signature is verified here, so the endpoint can be registered safely, but no order is
// credited from it: this store keeps orders in the browser and Formspree, and the authoritative
// check is paytm-status. When the store gets a server-side order store, credit the order here.
const { creds, verifySignature } = require("./lib/paytm");
const j = (c, b) => ({ statusCode: c, headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  let p = {};
  try { p = Object.fromEntries(new URLSearchParams(event.body || "")); } catch (_) {}
  let signed = false;
  try { const c = creds(); signed = verifySignature(p, c.key, p.CHECKSUMHASH); } catch (_) { signed = false; }
  if (!signed) return j(401, { error: "bad signature" });
  return j(200, { received: true, orderId: String(p.ORDERID || ""), status: String(p.STATUS || "") });
};
