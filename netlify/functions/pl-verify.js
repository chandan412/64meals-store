// Authoritative payment status: asks Pine Labs directly for the order.
const { api, j } = require("./lib/pl");
exports.handler = async (event) => {
  const id = String((event.queryStringParameters || {}).order_id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  if (!id) return j(400, { error: "bad" });
  try {
    const r = await api("GET", "/api/pay/v1/orders/" + id);
    const d = (r.data && r.data.data) || {};
    if (r.status !== 200 || !d.order_id) return j(502, { error: "lookup_failed" });
    return j(200, { status: d.status, order_id: d.order_id, merchant_order_reference: d.merchant_order_reference, amount: d.order_amount && d.order_amount.value }, { "Cache-Control": "no-store" });
  } catch (e) { return j(e.code === "unconfigured" ? 503 : 502, { error: e.code || "unreachable" }); }
};
