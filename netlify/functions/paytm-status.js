// Authoritative payment status: asks Paytm directly (v3 order status) for the order.
// The store only trusts this, never the browser or the callback parameters.
const { creds, api, j } = require("./lib/paytm");
exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  let body = {};
  if (event.body) { try { body = JSON.parse(event.body); } catch (_) {} }
  const oid = String(q.orderId || body.orderId || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  if (!oid) return j(400, { error: "bad" });
  let c; try { c = creds(); } catch (e) { return j(503, { error: "unconfigured" }); }
  try {
    const { http, data } = await api("/v3/order/status", { body: { mid: c.mid, orderId: oid } }, c.key);
    const b = (data && data.body) || {};
    const ri = b.resultInfo || {};
    if (!ri.resultStatus) return j(502, { error: "lookup_failed", http });
    const amount = b.txnAmount ? Math.round(parseFloat(b.txnAmount) * 100) : 0;
    return j(200, { status: ri.resultStatus, code: ri.resultCode || "", message: ri.resultMsg || "", orderId: b.orderId || oid, txnId: b.txnId || "", amount, paymentMode: b.paymentMode || "" });
  } catch (e) { return j(502, { error: "unreachable" }); }
};
