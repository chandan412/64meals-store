// Authoritative payment status: asks PayU directly (verify_payment) for the transaction.
const { INFO_URL, sha, creds, j } = require("./lib/payu");
exports.handler = async (event) => {
  const id = String((event.queryStringParameters || {}).txnid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  if (!id) return j(400, { error: "bad" });
  let c; try { c = creds(); } catch (e) { return j(503, { error: "unconfigured" }); }
  try {
    const body = new URLSearchParams({ key: c.key, command: "verify_payment", var1: id, hash: sha([c.key, "verify_payment", id, c.salt].join("|")) });
    const r = await fetch(INFO_URL(), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    const d = await r.json().catch(() => ({}));
    const t = d && d.transaction_details && d.transaction_details[id];
    if (!t) return j(502, { error: "lookup_failed" });
    return j(200, { status: t.status, txnid: t.txnid || id, amount: Math.round(parseFloat(t.amt || t.transaction_amount || "0") * 100), mihpayid: t.mihpayid }, { "Cache-Control": "no-store" });
  } catch (e) { return j(502, { error: "unreachable" }); }
};
