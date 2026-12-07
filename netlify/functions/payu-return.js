// Customer lands here after PayU checkout (POST). Nothing here is trusted:
// we just send the customer back to the store, which verifies the txn via payu-verify.
exports.handler = async (event) => {
  let p = {};
  try { p = Object.fromEntries(new URLSearchParams(event.body || "")); } catch (_) {}
  const q = event.queryStringParameters || {};
  const ref = String(p.txnid || q.ref || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  const s = q.s === "ok" ? "ok" : "fail";
  return { statusCode: 303, headers: { Location: "/?payu=" + s + "&oid=" + encodeURIComponent(ref), "Cache-Control": "no-store" }, body: "" };
};
