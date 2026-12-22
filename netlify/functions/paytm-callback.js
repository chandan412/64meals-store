// Customer lands here after a redirect-based Paytm payment (POST, form encoded, with CHECKSUMHASH).
// We verify the checksum so a forged callback cannot flip the page to "paid", then send the
// customer back to the store, which confirms the real status through paytm-status.
const { creds, verifySignature } = require("./lib/paytm");
exports.handler = async (event) => {
  let p = {};
  try { p = Object.fromEntries(new URLSearchParams(event.body || "")); } catch (_) {}
  const q = event.queryStringParameters || {};
  const oid = String(p.ORDERID || q.oid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  let signed = false;
  try { const c = creds(); signed = verifySignature(p, c.key, p.CHECKSUMHASH); } catch (_) { signed = false; }
  const ok = signed && String(p.STATUS || "").toUpperCase() === "TXN_SUCCESS";
  return { statusCode: 303, headers: { Location: "/?paytm=" + (ok ? "ok" : "fail") + "&oid=" + encodeURIComponent(oid), "Cache-Control": "no-store" }, body: "" };
};
